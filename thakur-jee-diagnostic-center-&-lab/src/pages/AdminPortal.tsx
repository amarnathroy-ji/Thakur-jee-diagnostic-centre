import React, { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  CalendarCheck,
  Download,
  ExternalLink,
  FileText,
  LayoutDashboard,
  Loader2,
  LogOut,
  MapPin,
  Pencil,
  Plus,
  Save,
  Search,
  Settings,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { auth, authFetch, logOut, signInWithEmail, signInWithGoogle } from '../lib/firebase';
import {
  attachReportToAppointmentAdmin,
  authorizeStaffAdminOwner,
  bulkDeleteAppointmentsAdmin,
  createTestCategoryAdmin,
  deactivateStaffAdminOwner,
  deleteAppointmentAdmin,
  deleteOrArchiveTestCategoryAdmin,
  ensureInitialFirestoreSeed,
  formatFriendlyFirestoreError,
  removeReportFromAppointmentAdmin,
  saveBusinessSettingsAdmin,
  subscribeAllTestCategoriesAdmin,
  subscribeAppointmentsAdmin,
  subscribeBusinessSettings,
  subscribeStaffAdminsOwner,
  updateAppointmentStatusAdmin,
  updateTestCategoryAdmin,
  verifyAdminProfile,
} from '../lib/firestoreService';
import { prepareReportFile } from '../lib/reportUtils';
import type {
  AdminUser,
  Appointment,
  AppointmentStatus,
  BusinessSettings,
  DashboardSummary,
  TestCategory,
} from '../types';

interface AdminPortalProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  onPublicDataChanged: () => void;
}

const STATUS_STYLES: Record<AppointmentStatus, string> = {
  PENDING: 'text-[#B8551B] font-semibold',
  CONFIRMED: 'text-[#1B6B4A] font-semibold',
  COMPLETED: 'text-stone-800 font-semibold',
  CANCELLED: 'text-red-700 font-semibold',
};

function buildGoogleMapsLocationUrl(appointment: Appointment): string {
  const queryTarget = appointment.homeCollectionCoords?.trim() || appointment.homeCollectionAddress?.trim();
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(queryTarget)}`;
}

function mapAdminAuthError(err: unknown): string {
  if (err && typeof err === 'object' && 'code' in err) {
    const code = String((err as { code?: unknown }).code ?? '');
    if (code === 'auth/operation-not-allowed') {
      return 'Email/Password sign-in is not enabled in Firebase Console yet. Use Google Sign-In below or enable Email/Password in Firebase Authentication.';
    }
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
      return 'Invalid administrator email or password.';
    }
    if (code === 'auth/popup-closed-by-user') {
      return 'Sign-in window was closed before completing.';
    }
  }
  return formatFriendlyFirestoreError(
    err,
    'Access denied. Only owner-authorized diagnostic center accounts may sign in.'
  );
}

export default function AdminPortal({
  currentPath,
  onNavigate,
  onPublicDataChanged,
}: AdminPortalProps) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [user, setUser] = useState<AdminUser | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  // Admin Email/Password login state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Live Firestore Data states
  const [allAppointments, setAllAppointments] = useState<Appointment[]>([]);
  const [categories, setCategories] = useState<TestCategory[]>([]);
  const [settings, setSettings] = useState<BusinessSettings | null>(null);
  const [staffAdmins, setStaffAdmins] = useState<AdminUser[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);
  const [seedingCatalog, setSeedingCatalog] = useState(false);
  const [busyAppointmentId, setBusyAppointmentId] = useState<string | null>(null);
  const [attachingAppointmentId, setAttachingAppointmentId] = useState<string | null>(null);
  const [uploadTargetAppointment, setUploadTargetAppointment] = useState<Appointment | null>(null);
  const reportAttachInputRef = useRef<HTMLInputElement | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deleteTargetId, setDeleteTargetId] = useState('');
  const [confirmSectionDelete, setConfirmSectionDelete] = useState<
    null | 'SINGLE' | 'CANCELLED' | 'COMPLETED'
  >(null);
  const [bulkDeleting, setBulkDeleting] = useState(false);

  // Inline admin notes draft per appointment ID
  const [notesDrafts, setNotesDrafts] = useState<Record<string, string>>({});

  // Appointment filters
  const [filterSearch, setFilterSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterDate, setFilterDate] = useState('');
  const [filterCollectionType, setFilterCollectionType] = useState('');

  // TestCategory CRUD form state
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [catName, setCatName] = useState('');
  const [catDept, setCatDept] = useState('');
  const [catSample, setCatSample] = useState('');
  const [catTurnaround, setCatTurnaround] = useState('');
  const [catPrep, setCatPrep] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catOrder, setCatOrder] = useState('0');
  const [catActive, setCatActive] = useState(true);
  const [catMessage, setCatMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Settings form feedback
  const [settingsFeedback, setSettingsFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Owner staff authorization form
  const [newAdminFullName, setNewAdminFullName] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [staffFeedback, setStaffFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Keep latest path/navigate in refs so auth listener subscribes once on mount
  const pathRef = useRef(currentPath);
  const navigateRef = useRef(onNavigate);
  pathRef.current = currentPath;
  navigateRef.current = onNavigate;

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      if (!fbUser) {
        setUser(null);
        setCheckingAuth(false);
        return;
      }
      try {
        setAuthError(null);
        const profile = await verifyAdminProfile(fbUser);
        setUser(profile);
        if (pathRef.current === '/admin/login' || pathRef.current === '/admin') {
          navigateRef.current('/admin/dashboard');
        }
      } catch (err) {
        setUser(null);
        setAuthError(mapAdminAuthError(err));
        await logOut().catch(() => {});
      } finally {
        setCheckingAuth(false);
      }
    });
    return () => unsubscribe();
  }, []);

  // Live real-time Firestore subscriptions (strictly gated on authenticated admin)
  const adminUserId = user?.id ?? null;
  const adminUserRole = user?.role ?? null;

  useEffect(() => {
    if (!adminUserId || !adminUserRole) {
      setAllAppointments([]);
      setCategories([]);
      setStaffAdmins([]);
      return;
    }

    setLoadError(null);
    const onErr = (err: unknown) =>
      setLoadError(formatFriendlyFirestoreError(err, 'Unable to sync live data from Firestore.'));

    const unsubAppointments = subscribeAppointmentsAdmin(setAllAppointments, onErr);
    const unsubCategories = subscribeAllTestCategoriesAdmin((cats) => {
      setCategories(cats);
    }, onErr);
    const unsubSettings = subscribeBusinessSettings((s) => {
      setSettings((prev) => prev ?? s);
    }, onErr);

    let unsubStaff: (() => void) | null = null;
    if (adminUserRole === 'OWNER') {
      unsubStaff = subscribeStaffAdminsOwner(setStaffAdmins, onErr);
    }

    return () => {
      unsubAppointments();
      unsubCategories();
      unsubSettings();
      if (unsubStaff) unsubStaff();
    };
  }, [adminUserId, adminUserRole]);

  // Live computed Dashboard KPI summary
  const summary: DashboardSummary = useMemo(() => {
    const todayStr = new Date().toISOString().split('T')[0];
    let pendingCount = 0;
    let confirmedCount = 0;
    let completedCount = 0;
    let cancelledCount = 0;
    let todayCount = 0;

    for (const a of allAppointments) {
      if (a.status === 'PENDING') pendingCount++;
      else if (a.status === 'CONFIRMED') confirmedCount++;
      else if (a.status === 'COMPLETED') completedCount++;
      else if (a.status === 'CANCELLED') cancelledCount++;
      if (a.appointmentDate === todayStr) todayCount++;
    }

    return {
      totalAppointments: allAppointments.length,
      pendingCount,
      confirmedCount,
      completedCount,
      cancelledCount,
      todayCount,
      activeCategoriesCount: categories.filter((c) => c.active).length,
      recentAppointments: allAppointments.slice(0, 8),
    };
  }, [allAppointments, categories]);

  // Live filtered Appointments list (instant client-side filtering over live snapshot)
  const filteredAppointments = useMemo(() => {
    return allAppointments.filter((a) => {
      if (filterStatus && a.status !== filterStatus) return false;
      if (filterDate && a.appointmentDate !== filterDate) return false;
      if (filterCollectionType && a.collectionType !== filterCollectionType) return false;
      if (filterSearch.trim()) {
        const q = filterSearch.trim().toLowerCase();
        const match =
          a.patientName.toLowerCase().includes(q) ||
          a.mobileNumber.toLowerCase().includes(q) ||
          a.email.toLowerCase().includes(q) ||
          a.bookingReference.toLowerCase().includes(q) ||
          a.testCategoryName.toLowerCase().includes(q) ||
          a.selectedCategoryNames.some((n) => n.toLowerCase().includes(q)) ||
          a.aiDetectedTests.some((t) => t.toLowerCase().includes(q)) ||
          a.homeCollectionAddress.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [allAppointments, filterStatus, filterDate, filterCollectionType, filterSearch]);

  const completeOwnerSetupIfNeeded = async (fbUser: User, profile: AdminUser) => {
    if (profile.role === 'OWNER') {
      const seeded = await ensureInitialFirestoreSeed(fbUser).catch(() => false);
      if (seeded) {
        onPublicDataChanged();
      }
    }
  };

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setAuthSubmitting(true);
    try {
      const cred = await signInWithGoogle();
      const profile = await verifyAdminProfile(cred.user);
      await completeOwnerSetupIfNeeded(cred.user, profile);
    } catch (err) {
      setAuthError(mapAdminAuthError(err));
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleEmailSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSubmitting(true);
    try {
      const cred = await signInWithEmail(loginEmail, loginPassword);
      const profile = await verifyAdminProfile(cred.user);
      await completeOwnerSetupIfNeeded(cred.user, profile);
      setLoginPassword('');
    } catch (err) {
      setAuthError(mapAdminAuthError(err));
      await logOut().catch(() => {});
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleInitializeDefaultCatalog = async () => {
    if (!firebaseUser) return;
    setSeedingCatalog(true);
    setCatMessage(null);
    try {
      await ensureInitialFirestoreSeed(firebaseUser);
      onPublicDataChanged();
      setCatMessage({
        type: 'ok',
        text: 'Default diagnostic categories and center settings have been saved to Firestore.',
      });
    } catch (err) {
      setCatMessage({
        type: 'err',
        text: formatFriendlyFirestoreError(err, 'Unable to initialize default catalog.'),
      });
    } finally {
      setSeedingCatalog(false);
    }
  };

  const handleLogout = async () => {
    await logOut().catch(() => {});
    setUser(null);
    onNavigate('/admin/login');
  };

  const handleStatusUpdate = async (appointment: Appointment, status: AppointmentStatus) => {
    if (!user) return;
    setBusyAppointmentId(appointment.id);
    setLoadError(null);
    setActionFeedback(null);
    try {
      const noteValue = notesDrafts[appointment.id] ?? appointment.adminNotes;
      await updateAppointmentStatusAdmin(appointment.id, status, user.email, noteValue);
      setActionFeedback(
        `Appointment ${appointment.bookingReference} updated to ${status}.`
      );
    } catch (err) {
      setLoadError(formatFriendlyFirestoreError(err, 'Unable to update appointment status.'));
    } finally {
      setBusyAppointmentId(null);
    }
  };

  const handleSaveNotes = async (appointment: Appointment) => {
    if (!user) return;
    setBusyAppointmentId(appointment.id);
    setLoadError(null);
    setActionFeedback(null);
    try {
      const noteValue = notesDrafts[appointment.id] ?? appointment.adminNotes;
      await updateAppointmentStatusAdmin(
        appointment.id,
        appointment.status,
        user.email,
        noteValue
      );
      setActionFeedback(`Staff notes saved for ${appointment.bookingReference}.`);
    } catch (err) {
      setLoadError(formatFriendlyFirestoreError(err, 'Unable to save staff notes.'));
    } finally {
      setBusyAppointmentId(null);
    }
  };

  const handleDeleteAppointment = async (appointment: Appointment) => {
    if (!user) return;
    setBusyAppointmentId(appointment.id);
    setLoadError(null);
    setActionFeedback(null);
    try {
      await deleteAppointmentAdmin(appointment.id);
      setConfirmDeleteId(null);
      if (deleteTargetId === appointment.id) {
        setDeleteTargetId('');
        setConfirmSectionDelete(null);
      }
      setActionFeedback(
        `Appointment ${appointment.bookingReference} (${appointment.patientName}) permanently deleted.`
      );
    } catch (err) {
      setLoadError(formatFriendlyFirestoreError(err, 'Unable to delete appointment.'));
    } finally {
      setBusyAppointmentId(null);
    }
  };

  const handleBulkDeleteByStatus = async (status: 'CANCELLED' | 'COMPLETED') => {
    if (!user) return;
    const targets = allAppointments.filter((a) => a.status === status).map((a) => a.id);
    if (targets.length === 0) {
      setConfirmSectionDelete(null);
      return;
    }
    setBulkDeleting(true);
    setLoadError(null);
    setActionFeedback(null);
    try {
      const deletedCount = await bulkDeleteAppointmentsAdmin(targets);
      setConfirmSectionDelete(null);
      setActionFeedback(
        `Deleted ${deletedCount} ${status.toLowerCase()} appointment ${deletedCount === 1 ? 'record' : 'records'}.`
      );
    } catch (err) {
      setLoadError(formatFriendlyFirestoreError(err, 'Unable to delete selected appointment records.'));
    } finally {
      setBulkDeleting(false);
    }
  };

  const handleDownloadReport = async (appointment: Appointment) => {
    if (!appointment.hasReport) return;
    setLoadError(null);
    try {
      const res = await authFetch(`/api/admin/reports/${encodeURIComponent(appointment.id)}`);
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setLoadError(body.error || 'Could not download attached report.');
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = appointment.reportOriginalName || `report-${appointment.bookingReference}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setLoadError(formatFriendlyFirestoreError(err, 'Could not download attached report.'));
    }
  };

  const triggerAttachReport = (appointment: Appointment) => {
    setLoadError(null);
    setActionFeedback(null);
    setUploadTargetAppointment(appointment);
    if (reportAttachInputRef.current) {
      reportAttachInputRef.current.value = '';
      reportAttachInputRef.current.click();
    }
  };

  const handleAttachReportFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    const target = uploadTargetAppointment;
    if (reportAttachInputRef.current) reportAttachInputRef.current.value = '';
    setUploadTargetAppointment(null);

    if (!file || !target || !user) return;

    setAttachingAppointmentId(target.id);
    setLoadError(null);
    setActionFeedback(null);
    try {
      const prepared = await prepareReportFile(file);
      const res = await authFetch(`/api/admin/reports/${encodeURIComponent(target.id)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileName: prepared.fileName,
          contentType: prepared.contentType,
          dataBase64: prepared.dataBase64,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        reportKey?: string;
        originalName?: string;
        contentType?: string;
        sizeBytes?: number;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(body.error || 'Could not upload the report file to the server.');
      }

      await attachReportToAppointmentAdmin(
        target.id,
        {
          reportKey: String(body.reportKey ?? ''),
          originalName: String(body.originalName ?? prepared.fileName),
          contentType: String(body.contentType ?? prepared.contentType),
          sizeBytes: Number(body.sizeBytes ?? prepared.sizeBytes),
        },
        user.email
      );

      setActionFeedback(
        `Report "${body.originalName ?? prepared.fileName}" attached to ${target.bookingReference}.`
      );
    } catch (err) {
      setLoadError(formatFriendlyFirestoreError(err, 'Unable to attach report to this appointment.'));
    } finally {
      setAttachingAppointmentId(null);
    }
  };

  const handleRemoveReport = async (appointment: Appointment) => {
    if (!user) return;
    setAttachingAppointmentId(appointment.id);
    setLoadError(null);
    setActionFeedback(null);
    try {
      await removeReportFromAppointmentAdmin(appointment.id, user.email);
      setActionFeedback(`Attached report removed from ${appointment.bookingReference}.`);
    } catch (err) {
      setLoadError(formatFriendlyFirestoreError(err, 'Unable to remove attached report.'));
    } finally {
      setAttachingAppointmentId(null);
    }
  };

  const resetCategoryForm = () => {
    setEditingCatId(null);
    setCatName('');
    setCatDept('');
    setCatSample('');
    setCatTurnaround('');
    setCatPrep('');
    setCatDesc('');
    setCatOrder('0');
    setCatActive(true);
  };

  const startEditCategory = (cat: TestCategory) => {
    setEditingCatId(cat.id);
    setCatName(cat.name);
    setCatDept(cat.department);
    setCatSample(cat.sampleType);
    setCatTurnaround(cat.reportTurnaround);
    setCatPrep(cat.preparationNote || '');
    setCatDesc(cat.description);
    setCatOrder(String(cat.displayOrder));
    setCatActive(cat.active);
    setCatMessage(null);
  };

  const handleCategorySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCatMessage(null);
    const payload = {
      name: catName,
      department: catDept,
      sampleType: catSample,
      reportTurnaround: catTurnaround,
      preparationNote: catPrep,
      description: catDesc,
      displayOrder: Number(catOrder) || 0,
      active: catActive,
    };

    try {
      if (editingCatId) {
        await updateTestCategoryAdmin(editingCatId, payload);
        setCatMessage({ type: 'ok', text: 'Test category updated successfully.' });
      } else {
        await createTestCategoryAdmin(payload);
        setCatMessage({ type: 'ok', text: 'New test category added successfully.' });
      }
      resetCategoryForm();
      onPublicDataChanged();
    } catch (err) {
      setCatMessage({
        type: 'err',
        text: formatFriendlyFirestoreError(err, 'Unable to save test category.'),
      });
    }
  };

  const handleDeleteCategory = async (id: string) => {
    setCatMessage(null);
    try {
      const res = await deleteOrArchiveTestCategoryAdmin(id);
      setCatMessage({ type: 'ok', text: res.message });
      if (editingCatId === id) resetCategoryForm();
      onPublicDataChanged();
    } catch (err) {
      setCatMessage({
        type: 'err',
        text: formatFriendlyFirestoreError(err, 'Unable to delete test category.'),
      });
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setSettingsFeedback(null);
    try {
      const updated = await saveBusinessSettingsAdmin(settings);
      setSettings(updated);
      onPublicDataChanged();
      setSettingsFeedback({ type: 'ok', text: 'Working hours and center settings saved.' });
    } catch (err) {
      setSettingsFeedback({
        type: 'err',
        text: formatFriendlyFirestoreError(err, 'Could not update settings.'),
      });
    }
  };

  const handleCreateStaffAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setStaffFeedback(null);
    try {
      await authorizeStaffAdminOwner(newAdminFullName, newAdminEmail);
      setNewAdminFullName('');
      setNewAdminEmail('');
      setStaffFeedback({
        type: 'ok',
        text: 'Staff administrator authorized. They can now sign in to this management console.',
      });
    } catch (err) {
      setStaffFeedback({
        type: 'err',
        text: formatFriendlyFirestoreError(err, 'Could not authorize staff account.'),
      });
    }
  };

  const handleDeactivateStaff = async (id: string) => {
    setStaffFeedback(null);
    try {
      await deactivateStaffAdminOwner(id);
      setStaffFeedback({ type: 'ok', text: 'Staff administrator access deactivated.' });
    } catch (err) {
      setStaffFeedback({
        type: 'err',
        text: formatFriendlyFirestoreError(err, 'Could not deactivate staff account.'),
      });
    }
  };

  if (checkingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#18070D] text-sm text-stone-300">
        Verifying restricted management session...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#18070D] px-4 py-12">
        <div className="w-full max-w-[440px] bg-[#240B13] border border-white/15 rounded-xl p-8 shadow-2xl space-y-6">
          <div className="flex items-center gap-3 pb-5 border-b border-white/10">
            <img
              src="/src/assets/images/thakur_jee_logo_icon.png"
              alt="THAKUR JEE Logo"
              referrerPolicy="no-referrer"
              className="h-11 w-auto rounded-md object-contain bg-white px-2 py-1 shrink-0"
            />
            <div>
              <p className="text-[11px] font-mono-tabular uppercase tracking-wider text-[#F29C50]">
                Private Management Console
              </p>
              <h1 className="font-display font-bold text-lg text-white leading-tight mt-0.5">
                THAKUR JEE Admin Portal
              </h1>
            </div>
          </div>

          {authError && (
            <div
              role="alert"
              className="p-3.5 text-sm text-red-100 bg-red-950/70 border border-red-400/40 rounded-md"
            >
              {authError}
            </div>
          )}

          <button
            type="button"
            disabled={authSubmitting}
            onClick={handleGoogleSignIn}
            className="w-full py-3 px-4 text-sm font-semibold text-white bg-[#D96B27] hover:bg-[#B8551B] disabled:opacity-60 rounded-md transition-colors cursor-pointer"
          >
            {authSubmitting ? 'Verifying Staff Access...' : 'Sign In with Authorized Google Account'}
          </button>

          <div className="relative flex items-center">
            <div className="flex-1 border-t border-white/10" />
            <span className="px-3 text-xs text-stone-400">or staff email</span>
            <div className="flex-1 border-t border-white/10" />
          </div>

          <form onSubmit={handleEmailSignIn} className="space-y-3.5">
            <div>
              <label htmlFor="adminEmail" className="block text-xs font-medium text-stone-300 mb-1">
                Staff Email
              </label>
              <input
                id="adminEmail"
                type="email"
                required
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="authorized-staff@example.com"
                className="w-full px-3.5 py-2.5 text-sm text-white bg-[#18070D] border border-white/20 rounded-md placeholder:text-stone-500 focus:outline-none focus:border-[#F29C50]"
              />
            </div>
            <div>
              <label htmlFor="adminPassword" className="block text-xs font-medium text-stone-300 mb-1">
                Password
              </label>
              <input
                id="adminPassword"
                type="password"
                required
                minLength={6}
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="Enter staff password"
                className="w-full px-3.5 py-2.5 text-sm text-white bg-[#18070D] border border-white/20 rounded-md placeholder:text-stone-500 focus:outline-none focus:border-[#F29C50]"
              />
            </div>
            <button
              type="submit"
              disabled={authSubmitting}
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-white/10 hover:bg-white/20 border border-white/20 disabled:opacity-60 rounded-md transition-colors cursor-pointer"
            >
              Sign In with Staff Email
            </button>
          </form>

          <p className="pt-4 border-t border-white/10 text-xs text-stone-400 text-center">
            Owner-authorized personnel only. Public registration is disabled.
          </p>
        </div>
      </div>
    );
  }

  const activeTab =
    currentPath === '/admin/appointments'
      ? 'appointments'
      : currentPath === '/admin/settings'
      ? 'settings'
      : 'dashboard';

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-[250px_1fr] bg-[#FAFAFA]">
      <aside className="bg-[#240B13] text-stone-200 p-6 flex flex-col justify-between">
        <div>
          <div className="flex items-center gap-2.5 mb-8">
            <img
              src="/src/assets/images/thakur_jee_logo_icon.png"
              alt="THAKUR JEE Logo"
              referrerPolicy="no-referrer"
              className="h-8 w-auto rounded-md object-contain bg-white px-1.5 py-0.5"
            />
            <span className="font-display font-bold text-sm text-white">THAKUR JEE Admin</span>
          </div>

          <nav className="space-y-1.5" aria-label="Admin portal navigation">
            <button
              type="button"
              onClick={() => onNavigate('/admin/dashboard')}
              className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 text-sm font-medium rounded-md transition-colors cursor-pointer ${
                activeTab === 'dashboard'
                  ? 'bg-white/15 text-white'
                  : 'text-stone-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              <LayoutDashboard className="w-4 h-4" />
              Dashboard
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/admin/appointments')}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 text-sm font-medium rounded-md transition-colors cursor-pointer ${
                activeTab === 'appointments'
                  ? 'bg-white/15 text-white'
                  : 'text-stone-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              <span className="inline-flex items-center gap-2.5">
                <CalendarCheck className="w-4 h-4" />
                Appointments
              </span>
              {summary.pendingCount > 0 && (
                <span className="font-mono-tabular text-xs font-semibold px-1.5 py-0.5 rounded bg-[#D96B27] text-white">
                  {summary.pendingCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/admin/settings')}
              className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 text-sm font-medium rounded-md transition-colors cursor-pointer ${
                activeTab === 'settings'
                  ? 'bg-white/15 text-white'
                  : 'text-stone-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Settings className="w-4 h-4" />
              Settings &amp; Staff
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-sm font-medium text-stone-300 hover:bg-white/10 hover:text-white rounded-md transition-colors cursor-pointer"
            >
              <ExternalLink className="w-4 h-4" />
              View Public Site
            </button>
          </nav>
        </div>

        <div className="pt-6 border-t border-white/15 mt-8">
          <p className="text-xs text-stone-400 mb-1">Signed in as</p>
          <p className="text-sm font-semibold text-white truncate">{user.fullName}</p>
          <p className="text-xs text-stone-400 truncate">
            {user.email} · {user.role}
          </p>
          <button
            type="button"
            onClick={handleLogout}
            className="mt-3 w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-white border border-white/25 hover:bg-white/10 rounded-md cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      <main className="p-6 lg:p-10 max-w-[1200px] w-full">
        {loadError && (
          <div role="alert" className="mb-6 p-4 text-sm text-red-800 bg-red-50 border border-red-200 rounded-md">
            {loadError}
          </div>
        )}

        {actionFeedback && (
          <div role="status" className="mb-6 p-4 text-sm text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-md">
            {actionFeedback}
          </div>
        )}

        {activeTab === 'dashboard' && (
          <div className="space-y-10">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-xs text-stone-500 mb-1">Admin Portal / Dashboard</p>
                <h1 className="font-display font-bold text-2xl text-[#1C1917]">Operations Overview</h1>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('/admin/appointments')}
                className="px-4 py-2 text-sm font-semibold text-white bg-[#7A1C33] hover:bg-[#5B1224] rounded-md whitespace-nowrap self-start sm:self-auto cursor-pointer"
              >
                Manage Appointments
              </button>
            </div>

            {user.role === 'OWNER' && categories.length === 0 && (
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="font-display font-bold text-sm text-[#1C1917]">
                    Initialize Default Diagnostic Catalog
                  </h2>
                  <p className="text-xs text-stone-600 mt-1">
                    Save the 8 standard diagnostic test categories and THAKUR JEE clinic settings into Firestore so you can customize them here.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={seedingCatalog}
                  onClick={handleInitializeDefaultCatalog}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#1B6B4A] hover:bg-[#145338] disabled:opacity-60 rounded-md whitespace-nowrap cursor-pointer"
                >
                  {seedingCatalog ? 'Initializing...' : 'Initialize Catalog & Settings'}
                </button>
              </div>
            )}

            <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
              {[
                { label: 'Total Bookings', value: summary.totalAppointments, tone: 'text-[#7A1C33]' },
                { label: 'Pending Review', value: summary.pendingCount, tone: 'text-[#D96B27]' },
                { label: 'Confirmed', value: summary.confirmedCount, tone: 'text-[#1B6B4A]' },
                { label: 'Completed', value: summary.completedCount, tone: 'text-[#1C1917]' },
                { label: 'Scheduled Today', value: summary.todayCount, tone: 'text-[#1C1917]' },
                { label: 'Active Categories', value: summary.activeCategoriesCount, tone: 'text-[#1B6B4A]' },
              ].map((stat) => (
                <div key={stat.label} className="bg-white border border-stone-200 rounded-lg p-4">
                  <p className="text-xs text-stone-500">{stat.label}</p>
                  <p className={`font-mono-tabular font-bold text-2xl mt-1 ${stat.tone}`}>{stat.value}</p>
                </div>
              ))}
            </div>

            <section>
              <h2 className="font-display font-bold text-lg text-[#1C1917] mb-3">Recent Appointment Requests</h2>
              <div className="overflow-x-auto bg-white border border-stone-200 rounded-lg">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-stone-50 border-b border-stone-200 text-xs text-stone-600">
                      <th className="py-3 px-4 font-semibold">Reference</th>
                      <th className="py-3 px-4 font-semibold">Patient</th>
                      <th className="py-3 px-4 font-semibold">Test Category</th>
                      <th className="py-3 px-4 font-semibold">Date &amp; Slot</th>
                      <th className="py-3 px-4 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-200">
                    {summary.recentAppointments.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-stone-500 text-sm">
                          No appointments booked yet. New bookings submitted on the website appear here automatically.
                        </td>
                      </tr>
                    ) : (
                      summary.recentAppointments.map((a) => (
                        <tr key={a.id} className="hover:bg-stone-50/70">
                          <td className="py-3 px-4 font-mono-tabular text-xs font-semibold text-[#7A1C33]">
                            {a.bookingReference}
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-medium text-[#1C1917]">{a.patientName}</div>
                            <div className="text-xs text-stone-500 font-mono-tabular">{a.mobileNumber}</div>
                            {a.collectionType === 'HOME_COLLECTION' && a.homeCollectionAddress && (
                              <a
                                href={buildGoogleMapsLocationUrl(a)}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="Open patient doorstep location in Google Maps"
                                className="mt-1 inline-flex items-start gap-1 text-xs text-[#1B6B4A] hover:text-[#145338] hover:underline max-w-xs group"
                              >
                                <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                                <span>
                                  {a.homeCollectionAddress}
                                  <span className="ml-1 inline-flex items-center gap-0.5 font-semibold text-[#7A1C33]">
                                    (Open Map
                                    <ExternalLink className="w-3 h-3" />)
                                  </span>
                                </span>
                              </a>
                            )}
                          </td>
                          <td className="py-3 px-4 text-stone-700">
                            <div className="space-y-0.5">
                              {a.selectedCategoryNames.map((catName, idx) => (
                                <div key={`${a.id}-dash-cat-${idx}`}>
                                  {a.selectedCategoryNames.length > 1 ? `${idx + 1}. ` : ''}
                                  {catName}
                                </div>
                              ))}
                            </div>
                            <div className="text-xs text-stone-500 mt-0.5">
                              {a.selectedCategoryNames.length > 1
                                ? `${a.selectedCategoryNames.length} Tests · `
                                : ''}
                              {a.collectionType === 'HOME_COLLECTION' ? 'Home Collection' : 'Center Visit'}
                            </div>
                          </td>
                          <td className="py-3 px-4 font-mono-tabular text-xs text-stone-700">
                            {a.appointmentDate} · {a.preferredTime}
                          </td>
                          <td className={`py-3 px-4 text-xs ${STATUS_STYLES[a.status]}`}>{a.status}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            {/* TestCategory Add, Edit & Delete Manager */}
            <section>
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h2 className="font-display font-bold text-lg text-[#1C1917]">Manage Test Categories</h2>
                  <p className="text-xs text-stone-500">
                    Add, edit, or delete diagnostic categories visible on the public website and appointment booking form.
                  </p>
                </div>
                {editingCatId && (
                  <button
                    type="button"
                    onClick={resetCategoryForm}
                    className="text-xs font-semibold text-stone-600 hover:text-[#7A1C33] cursor-pointer"
                  >
                    Cancel Edit
                  </button>
                )}
              </div>

              {catMessage && (
                <div
                  role="status"
                  className={`mb-4 p-3.5 text-sm rounded-md border ${
                    catMessage.type === 'ok'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-red-50 border-red-200 text-red-800'
                  }`}
                >
                  {catMessage.text}
                </div>
              )}

              <form
                onSubmit={handleCategorySubmit}
                className="bg-white border border-stone-200 rounded-lg p-6 mb-5 space-y-4"
              >
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">Category Name *</label>
                    <input
                      type="text"
                      required
                      minLength={2}
                      maxLength={120}
                      value={catName}
                      onChange={(e) => setCatName(e.target.value)}
                      placeholder="e.g. Diabetes Monitoring Panel"
                      className="w-full px-3 py-2 text-sm border border-stone-300 rounded-md focus:outline-none focus:border-[#7A1C33]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">Department *</label>
                    <input
                      type="text"
                      required
                      minLength={2}
                      maxLength={80}
                      value={catDept}
                      onChange={(e) => setCatDept(e.target.value)}
                      placeholder="e.g. Biochemistry"
                      className="w-full px-3 py-2 text-sm border border-stone-300 rounded-md focus:outline-none focus:border-[#7A1C33]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">Sample Type *</label>
                    <input
                      type="text"
                      required
                      minLength={2}
                      maxLength={80}
                      value={catSample}
                      onChange={(e) => setCatSample(e.target.value)}
                      placeholder="e.g. EDTA Blood / Serum"
                      className="w-full px-3 py-2 text-sm border border-stone-300 rounded-md focus:outline-none focus:border-[#7A1C33]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">Report Turnaround *</label>
                    <input
                      type="text"
                      required
                      minLength={2}
                      maxLength={80}
                      value={catTurnaround}
                      onChange={(e) => setCatTurnaround(e.target.value)}
                      placeholder="e.g. Same Day (6 hrs)"
                      className="w-full px-3 py-2 text-sm border border-stone-300 rounded-md focus:outline-none focus:border-[#7A1C33]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">Preparation Note</label>
                    <input
                      type="text"
                      maxLength={300}
                      value={catPrep}
                      onChange={(e) => setCatPrep(e.target.value)}
                      placeholder="Optional fasting guidance"
                      className="w-full px-3 py-2 text-sm border border-stone-300 rounded-md focus:outline-none focus:border-[#7A1C33]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">Display Order</label>
                    <input
                      type="number"
                      min={0}
                      max={10000}
                      value={catOrder}
                      onChange={(e) => setCatOrder(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-mono-tabular border border-stone-300 rounded-md focus:outline-none focus:border-[#7A1C33]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Description *</label>
                  <textarea
                    rows={2}
                    required
                    minLength={5}
                    maxLength={500}
                    value={catDesc}
                    onChange={(e) => setCatDesc(e.target.value)}
                    placeholder="Summarize the tests covered in this category (never include prices or fees)"
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded-md focus:outline-none focus:border-[#7A1C33]"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4">
                  <label className="inline-flex items-center gap-2 text-sm text-stone-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={catActive}
                      onChange={(e) => setCatActive(e.target.checked)}
                      className="accent-[#7A1C33]"
                    />
                    Active and available for public appointment booking
                  </label>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-[#7A1C33] hover:bg-[#5B1224] rounded-md cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    {editingCatId ? 'Update Test Category' : 'Add Test Category'}
                  </button>
                </div>
              </form>

              <div className="overflow-x-auto bg-white border border-stone-200 rounded-lg">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-stone-50 border-b border-stone-200 text-xs text-stone-600">
                      <th className="py-3 px-4 font-semibold">Category Name</th>
                      <th className="py-3 px-4 font-semibold">Department</th>
                      <th className="py-3 px-4 font-semibold">Sample &amp; Turnaround</th>
                      <th className="py-3 px-4 font-semibold">Status</th>
                      <th className="py-3 px-4 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-200">
                    {categories.map((c) => (
                      <tr key={c.id} className="hover:bg-stone-50/70">
                        <td className="py-3 px-4 font-medium text-[#1C1917]">{c.name}</td>
                        <td className="py-3 px-4 text-stone-600">{c.department}</td>
                        <td className="py-3 px-4 text-xs text-stone-600">
                          {c.sampleType} · {c.reportTurnaround}
                        </td>
                        <td className="py-3 px-4 text-xs font-semibold">
                          <span className={c.active ? 'text-[#1B6B4A]' : 'text-stone-400'}>
                            {c.active ? 'Active' : 'Archived'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                          <button
                            type="button"
                            onClick={() => startEditCategory(c)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-stone-700 border border-stone-300 hover:border-[#7A1C33] hover:text-[#7A1C33] rounded cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteCategory(c.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-red-700 border border-stone-300 hover:border-red-600 rounded cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {activeTab === 'appointments' && (
          <div className="space-y-6">
            <input
              ref={reportAttachInputRef}
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,.webp"
              onChange={(e) => void handleAttachReportFileSelected(e)}
              className="hidden"
            />
            <div>
              <p className="text-xs text-stone-500 mb-1">Admin Portal / Appointments</p>
              <h1 className="font-display font-bold text-2xl text-[#1C1917]">Appointment Management</h1>
            </div>

            <div className="bg-white border border-stone-200 rounded-lg p-4 flex flex-wrap items-center gap-3">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={filterSearch}
                  onChange={(e) => setFilterSearch(e.target.value)}
                  placeholder="Search patient name, mobile, email, address, or reference..."
                  className="w-full pl-9 pr-3 py-2 text-sm border border-stone-300 rounded-md focus:outline-none focus:border-[#7A1C33]"
                />
              </div>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="px-3 py-2 text-sm bg-white border border-stone-300 rounded-md focus:outline-none focus:border-[#7A1C33]"
              >
                <option value="">All Statuses</option>
                <option value="PENDING">Pending</option>
                <option value="CONFIRMED">Confirmed</option>
                <option value="COMPLETED">Completed</option>
                <option value="CANCELLED">Cancelled</option>
              </select>
              <select
                value={filterCollectionType}
                onChange={(e) => setFilterCollectionType(e.target.value)}
                className="px-3 py-2 text-sm bg-white border border-stone-300 rounded-md focus:outline-none focus:border-[#7A1C33]"
              >
                <option value="">All Collection Modes</option>
                <option value="HOME_COLLECTION">Home Collection</option>
                <option value="CENTER_VISIT">Center Visit</option>
              </select>
              <input
                type="date"
                value={filterDate}
                onChange={(e) => setFilterDate(e.target.value)}
                className="px-3 py-2 text-sm font-mono-tabular border border-stone-300 rounded-md focus:outline-none focus:border-[#7A1C33]"
              />
              {(filterSearch || filterStatus || filterDate || filterCollectionType) && (
                <button
                  type="button"
                  onClick={() => {
                    setFilterSearch('');
                    setFilterStatus('');
                    setFilterDate('');
                    setFilterCollectionType('');
                  }}
                  className="px-3 py-2 text-xs font-semibold text-stone-600 hover:text-[#7A1C33] cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>

            <div className="overflow-x-auto bg-white border border-stone-200 rounded-lg">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-stone-50 border-b border-stone-200 text-xs text-stone-600">
                    <th className="py-3 px-4 font-semibold">Reference</th>
                    <th className="py-3 px-4 font-semibold">Patient &amp; Contact</th>
                    <th className="py-3 px-4 font-semibold">Test Category</th>
                    <th className="py-3 px-4 font-semibold">Schedule</th>
                    <th className="py-3 px-4 font-semibold">Status &amp; Notes</th>
                    <th className="py-3 px-4 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-200">
                  {filteredAppointments.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-stone-500 text-sm">
                        No appointments match your current filter.
                      </td>
                    </tr>
                  ) : (
                    filteredAppointments.map((a) => {
                      const noteValue = notesDrafts[a.id] ?? a.adminNotes;
                      const isBusy = busyAppointmentId === a.id;
                      return (
                        <tr key={a.id} className="hover:bg-stone-50/70 align-top">
                          <td className="py-3.5 px-4 font-mono-tabular text-xs font-semibold text-[#7A1C33]">
                            {a.bookingReference}
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="font-medium text-[#1C1917]">{a.patientName}</div>
                            <div className="text-xs text-stone-500 font-mono-tabular">
                              {a.mobileNumber}
                              {a.email ? ` · ${a.email}` : ''}
                            </div>
                            {a.collectionType === 'HOME_COLLECTION' && a.homeCollectionAddress && (
                              <a
                                href={buildGoogleMapsLocationUrl(a)}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="Click to open user location directly in Google Maps"
                                className="mt-1.5 block p-2 rounded bg-[#1B6B4A]/[0.06] hover:bg-[#1B6B4A]/[0.12] border border-[#1B6B4A]/25 hover:border-[#1B6B4A] text-xs text-[#1C1917] max-w-xs transition-colors"
                              >
                                <div className="flex items-center justify-between gap-2 font-semibold text-[#1B6B4A] mb-0.5">
                                  <span className="inline-flex items-center gap-1">
                                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                                    <span>Home Collection Location</span>
                                  </span>
                                  <span className="inline-flex items-center gap-0.5 text-[11px] text-[#7A1C33] whitespace-nowrap">
                                    Open Map
                                    <ExternalLink className="w-3 h-3" />
                                  </span>
                                </div>
                                <p className="text-stone-700 leading-snug">{a.homeCollectionAddress}</p>
                                {a.homeCollectionCoords && (
                                  <p className="text-[10px] font-mono-tabular text-stone-500 mt-0.5">
                                    GPS: {a.homeCollectionCoords}
                                  </p>
                                )}
                              </a>
                            )}
                            {a.message && <p className="text-xs text-stone-500 mt-1 max-w-xs">{a.message}</p>}
                            <div className="mt-2 space-y-1.5">
                              {a.hasReport ? (
                                <div className="flex flex-wrap items-center gap-2 text-xs">
                                  <button
                                    type="button"
                                    onClick={() => handleDownloadReport(a)}
                                    className="inline-flex items-center gap-1 font-semibold text-[#1B6B4A] hover:underline cursor-pointer"
                                  >
                                    <Download className="w-3.5 h-3.5 shrink-0" />
                                    <span className="truncate max-w-[180px]">
                                      {a.reportOriginalName || 'Download Attached Report'}
                                    </span>
                                  </button>
                                  <button
                                    type="button"
                                    disabled={attachingAppointmentId === a.id}
                                    onClick={() => triggerAttachReport(a)}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold text-[#7A1C33] bg-[#7A1C33]/[0.05] border border-[#7A1C33]/30 hover:bg-[#7A1C33]/10 disabled:opacity-50 rounded cursor-pointer"
                                  >
                                    {attachingAppointmentId === a.id ? (
                                      <Loader2 className="w-3 h-3 animate-spin" />
                                    ) : (
                                      <Upload className="w-3 h-3" />
                                    )}
                                    {attachingAppointmentId === a.id ? 'Uploading...' : 'Replace'}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={attachingAppointmentId === a.id}
                                    onClick={() => void handleRemoveReport(a)}
                                    title="Remove attached report"
                                    className="inline-flex items-center text-stone-400 hover:text-red-700 disabled:opacity-50 cursor-pointer"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  disabled={attachingAppointmentId === a.id}
                                  onClick={() => triggerAttachReport(a)}
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-[#1B6B4A] bg-[#1B6B4A]/[0.05] border border-[#1B6B4A]/30 hover:bg-[#1B6B4A]/10 disabled:opacity-50 rounded cursor-pointer"
                                >
                                  {attachingAppointmentId === a.id ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  ) : (
                                    <FileText className="w-3.5 h-3.5" />
                                  )}
                                  {attachingAppointmentId === a.id ? 'Attaching report...' : 'Attach Report'}
                                </button>
                              )}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-stone-700">
                            <div className="space-y-0.5">
                              {a.selectedCategoryNames.map((catName, idx) => (
                                <div key={`${a.id}-mgmt-cat-${idx}`} className="font-medium text-[#1C1917]">
                                  {a.selectedCategoryNames.length > 1 ? `${idx + 1}. ` : ''}
                                  {catName}
                                </div>
                              ))}
                            </div>
                            {a.aiDetectedTests.length > 0 && (
                              <div className="text-[11px] text-[#7A1C33] mt-1 max-w-xs">
                                AI Detected: {a.aiDetectedTests.join(', ')}
                              </div>
                            )}
                            <div className="text-xs text-stone-500 mt-0.5">
                              {a.selectedCategoryNames.length > 1
                                ? `${a.selectedCategoryNames.length} Tests · `
                                : ''}
                              {a.collectionType === 'HOME_COLLECTION' ? 'Home Collection' : 'Center Visit'}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 font-mono-tabular text-xs text-stone-700 whitespace-nowrap">
                            <div>{a.appointmentDate}</div>
                            <div className="text-stone-500">{a.preferredTime}</div>
                          </td>
                          <td className="py-3.5 px-4 min-w-[200px]">
                            <div className={`text-xs mb-1.5 ${STATUS_STYLES[a.status]}`}>{a.status}</div>
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                maxLength={500}
                                value={noteValue}
                                onChange={(e) =>
                                  setNotesDrafts((prev) => ({ ...prev, [a.id]: e.target.value }))
                                }
                                placeholder="Add clinic note..."
                                className="w-full px-2 py-1 text-xs border border-stone-300 rounded focus:outline-none focus:border-[#7A1C33]"
                              />
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleSaveNotes(a)}
                                title="Save staff note"
                                className="p-1.5 text-stone-600 border border-stone-300 hover:border-[#7A1C33] hover:text-[#7A1C33] disabled:opacity-50 rounded cursor-pointer"
                              >
                                <Save className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex flex-wrap justify-end items-center gap-1.5">
                              {a.status !== 'CONFIRMED' && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleStatusUpdate(a, 'CONFIRMED')}
                                  className="px-2.5 py-1 text-xs font-semibold text-white bg-[#1B6B4A] hover:bg-[#145338] disabled:opacity-50 rounded cursor-pointer"
                                >
                                  Confirm
                                </button>
                              )}
                              {a.status !== 'COMPLETED' && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleStatusUpdate(a, 'COMPLETED')}
                                  className="px-2.5 py-1 text-xs font-semibold text-white bg-[#7A1C33] hover:bg-[#5B1224] disabled:opacity-50 rounded cursor-pointer"
                                >
                                  Complete
                                </button>
                              )}
                              {a.status !== 'CANCELLED' && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleStatusUpdate(a, 'CANCELLED')}
                                  className="px-2.5 py-1 text-xs font-semibold text-stone-700 border border-stone-300 hover:border-amber-600 hover:text-amber-800 disabled:opacity-50 rounded cursor-pointer"
                                >
                                  Cancel
                                </button>
                              )}
                              {confirmDeleteId === a.id ? (
                                <span className="inline-flex items-center gap-1 bg-red-50 border border-red-200 rounded px-1.5 py-0.5">
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => handleDeleteAppointment(a)}
                                    className="px-2 py-0.5 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 disabled:opacity-50 rounded cursor-pointer"
                                  >
                                    {isBusy ? 'Deleting...' : 'Confirm'}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => setConfirmDeleteId(null)}
                                    className="px-1.5 py-0.5 text-xs font-medium text-stone-600 hover:text-stone-900 cursor-pointer"
                                  >
                                    No
                                  </button>
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => setConfirmDeleteId(a.id)}
                                  title="Delete appointment"
                                  className="inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold text-red-700 border border-red-200 hover:bg-red-50 hover:border-red-400 disabled:opacity-50 rounded cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  Delete
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Dedicated Delete Appointments Section */}
            <section className="bg-white border border-red-200/80 rounded-lg p-6 space-y-5">
              <div className="flex items-start gap-2.5">
                <Trash2 className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
                <div>
                  <h2 className="font-display font-bold text-base text-[#1C1917]">
                    Delete Appointments
                  </h2>
                  <p className="text-xs text-stone-600 mt-0.5">
                    Permanently remove an individual appointment record or clear cancelled and completed bookings from the database.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 pt-2 border-t border-stone-200">
                {/* Delete specific appointment */}
                <div className="space-y-3">
                  <label
                    htmlFor="deleteAppointmentSelect"
                    className="block text-xs font-semibold text-stone-700"
                  >
                    Delete Specific Appointment
                  </label>
                  <select
                    id="deleteAppointmentSelect"
                    value={deleteTargetId}
                    onChange={(e) => {
                      setDeleteTargetId(e.target.value);
                      setConfirmSectionDelete(null);
                    }}
                    className="w-full px-3 py-2 text-sm bg-white border border-stone-300 rounded-md focus:outline-none focus:border-red-600"
                  >
                    <option value="">Select an appointment to delete...</option>
                    {allAppointments.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.bookingReference} — {a.patientName} ({a.appointmentDate} · {a.status})
                      </option>
                    ))}
                  </select>

                  {deleteTargetId && (() => {
                    const selectedAppt = allAppointments.find((a) => a.id === deleteTargetId);
                    if (!selectedAppt) return null;
                    return confirmSectionDelete === 'SINGLE' ? (
                      <div className="flex flex-wrap items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-md text-xs">
                        <span className="text-red-900 font-medium">
                          Permanently delete {selectedAppt.bookingReference} ({selectedAppt.patientName})?
                        </span>
                        <button
                          type="button"
                          disabled={busyAppointmentId === selectedAppt.id}
                          onClick={() => handleDeleteAppointment(selectedAppt)}
                          className="px-3 py-1.5 font-semibold text-white bg-red-700 hover:bg-red-800 disabled:opacity-50 rounded cursor-pointer"
                        >
                          {busyAppointmentId === selectedAppt.id ? 'Deleting...' : 'Yes, Delete'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmSectionDelete(null)}
                          className="px-2.5 py-1.5 font-semibold text-stone-700 bg-white border border-stone-300 rounded cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmSectionDelete('SINGLE')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-md cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Delete Selected Appointment
                      </button>
                    );
                  })()}
                </div>

                {/* Bulk cleanup by status */}
                <div className="space-y-3">
                  <p className="text-xs font-semibold text-stone-700">
                    Bulk Cleanup by Status
                  </p>
                  <div className="flex flex-wrap gap-2.5">
                    <button
                      type="button"
                      disabled={bulkDeleting || summary.cancelledCount === 0}
                      onClick={() => setConfirmSectionDelete('CANCELLED')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-red-700 bg-red-50 border border-red-200 hover:bg-red-100 disabled:opacity-50 rounded-md cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete All Cancelled ({summary.cancelledCount})
                    </button>
                    <button
                      type="button"
                      disabled={bulkDeleting || summary.completedCount === 0}
                      onClick={() => setConfirmSectionDelete('COMPLETED')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-stone-700 bg-stone-50 border border-stone-300 hover:border-red-400 hover:text-red-700 disabled:opacity-50 rounded-md cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete All Completed ({summary.completedCount})
                    </button>
                  </div>

                  {(confirmSectionDelete === 'CANCELLED' || confirmSectionDelete === 'COMPLETED') && (
                    <div className="flex flex-wrap items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-md text-xs">
                      <span className="text-red-900 font-medium">
                        Permanently delete all {confirmSectionDelete.toLowerCase()} appointments? This cannot be undone.
                      </span>
                      <button
                        type="button"
                        disabled={bulkDeleting}
                        onClick={() => handleBulkDeleteByStatus(confirmSectionDelete)}
                        className="px-3 py-1.5 font-semibold text-white bg-red-700 hover:bg-red-800 disabled:opacity-50 rounded cursor-pointer"
                      >
                        {bulkDeleting ? 'Deleting...' : 'Confirm Bulk Delete'}
                      </button>
                      <button
                        type="button"
                        disabled={bulkDeleting}
                        onClick={() => setConfirmSectionDelete(null)}
                        className="px-2.5 py-1.5 font-semibold text-stone-700 bg-white border border-stone-300 rounded cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </section>
          </div>
        )}

        {activeTab === 'settings' && (
          <div className="space-y-10">
            <div>
              <p className="text-xs text-stone-500 mb-1">Admin Portal / Settings</p>
              <h1 className="font-display font-bold text-2xl text-[#1C1917]">
                Working Hours, Center Profile &amp; Staff Accounts
              </h1>
            </div>

            {settings && (
              <section>
                <h2 className="font-display font-bold text-lg text-[#1C1917] mb-3">
                  Working Hours &amp; Contact Information
                </h2>
                {settingsFeedback && (
                  <div
                    className={`mb-4 p-3.5 text-sm rounded-md border ${
                      settingsFeedback.type === 'ok'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        : 'bg-red-50 border-red-200 text-red-800'
                    }`}
                  >
                    {settingsFeedback.text}
                  </div>
                )}
                <form
                  onSubmit={handleSaveSettings}
                  className="bg-white border border-stone-200 rounded-lg p-6 space-y-4"
                >
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">Business Name</label>
                      <input
                        type="text"
                        required
                        maxLength={160}
                        value={settings.businessName}
                        onChange={(e) => setSettings({ ...settings, businessName: e.target.value })}
                        className="w-full px-3 py-2 text-sm border border-stone-300 rounded-md"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">Contact Email</label>
                      <input
                        type="email"
                        required
                        maxLength={160}
                        value={settings.email}
                        onChange={(e) => setSettings({ ...settings, email: e.target.value })}
                        className="w-full px-3 py-2 text-sm border border-stone-300 rounded-md"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-xs font-semibold text-stone-700 mb-1">Clinic Address</label>
                      <input
                        type="text"
                        required
                        maxLength={300}
                        value={settings.address}
                        onChange={(e) => setSettings({ ...settings, address: e.target.value })}
                        className="w-full px-3 py-2 text-sm border border-stone-300 rounded-md"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">Primary Phone</label>
                      <input
                        type="text"
                        required
                        maxLength={30}
                        value={settings.phonePrimary}
                        onChange={(e) => setSettings({ ...settings, phonePrimary: e.target.value })}
                        className="w-full px-3 py-2 text-sm font-mono-tabular border border-stone-300 rounded-md"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">Secondary Phone</label>
                      <input
                        type="text"
                        maxLength={30}
                        value={settings.phoneSecondary}
                        onChange={(e) => setSettings({ ...settings, phoneSecondary: e.target.value })}
                        className="w-full px-3 py-2 text-sm font-mono-tabular border border-stone-300 rounded-md"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">Weekday Hours</label>
                      <input
                        type="text"
                        required
                        maxLength={120}
                        value={settings.weekdayHours}
                        onChange={(e) => setSettings({ ...settings, weekdayHours: e.target.value })}
                        className="w-full px-3 py-2 text-sm border border-stone-300 rounded-md"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">Saturday Hours</label>
                      <input
                        type="text"
                        required
                        maxLength={120}
                        value={settings.saturdayHours}
                        onChange={(e) => setSettings({ ...settings, saturdayHours: e.target.value })}
                        className="w-full px-3 py-2 text-sm border border-stone-300 rounded-md"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">Sunday Hours</label>
                      <input
                        type="text"
                        required
                        maxLength={120}
                        value={settings.sundayHours}
                        onChange={(e) => setSettings({ ...settings, sundayHours: e.target.value })}
                        className="w-full px-3 py-2 text-sm border border-stone-300 rounded-md"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">Home Collection Hours</label>
                      <input
                        type="text"
                        required
                        maxLength={120}
                        value={settings.homeCollectionHours}
                        onChange={(e) => setSettings({ ...settings, homeCollectionHours: e.target.value })}
                        className="w-full px-3 py-2 text-sm border border-stone-300 rounded-md"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-xs font-semibold text-stone-700 mb-1">Patient Notice</label>
                      <input
                        type="text"
                        maxLength={300}
                        value={settings.emergencyNotice}
                        onChange={(e) => setSettings({ ...settings, emergencyNotice: e.target.value })}
                        className="w-full px-3 py-2 text-sm border border-stone-300 rounded-md"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    className="px-5 py-2.5 text-sm font-semibold text-white bg-[#7A1C33] hover:bg-[#5B1224] rounded-md cursor-pointer"
                  >
                    Save Working Hours &amp; Settings
                  </button>
                </form>
              </section>
            )}

            {user.role === 'OWNER' && (
              <section>
                <div className="flex items-center gap-2 mb-3">
                  <ShieldCheck className="w-5 h-5 text-[#1B6B4A]" />
                  <h2 className="font-display font-bold text-lg text-[#1C1917]">
                    Owner-Controlled Admin Accounts
                  </h2>
                </div>
                <p className="text-xs text-stone-500 mb-4">
                  Authorize staff members by their Google or verified staff email address. Only accounts listed below can sign in to the Admin Portal.
                </p>

                {staffFeedback && (
                  <div
                    className={`mb-4 p-3.5 text-sm rounded-md border ${
                      staffFeedback.type === 'ok'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        : 'bg-red-50 border-red-200 text-red-800'
                    }`}
                  >
                    {staffFeedback.text}
                  </div>
                )}

                <form
                  onSubmit={handleCreateStaffAdmin}
                  className="bg-white border border-stone-200 rounded-lg p-6 mb-5 space-y-4"
                >
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">Staff Full Name *</label>
                      <input
                        type="text"
                        required
                        minLength={2}
                        maxLength={120}
                        value={newAdminFullName}
                        onChange={(e) => setNewAdminFullName(e.target.value)}
                        placeholder="e.g. Lab Receptionist"
                        className="w-full px-3 py-2 text-sm border border-stone-300 rounded-md"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">
                        Staff Email Address *
                      </label>
                      <input
                        type="email"
                        required
                        maxLength={160}
                        value={newAdminEmail}
                        onChange={(e) => setNewAdminEmail(e.target.value)}
                        placeholder="staff@gmail.com"
                        className="w-full px-3 py-2 text-sm border border-stone-300 rounded-md"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    className="px-5 py-2.5 text-sm font-semibold text-white bg-[#1B6B4A] hover:bg-[#145338] rounded-md cursor-pointer"
                  >
                    Authorize Staff Admin
                  </button>
                </form>

                <div className="overflow-x-auto bg-white border border-stone-200 rounded-lg">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="bg-stone-50 border-b border-stone-200 text-xs text-stone-600">
                        <th className="py-3 px-4 font-semibold">Full Name</th>
                        <th className="py-3 px-4 font-semibold">Email</th>
                        <th className="py-3 px-4 font-semibold">Role</th>
                        <th className="py-3 px-4 font-semibold">Status</th>
                        <th className="py-3 px-4 font-semibold text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-200">
                      {staffAdmins.map((u) => (
                        <tr key={u.id}>
                          <td className="py-3 px-4 font-medium">{u.fullName}</td>
                          <td className="py-3 px-4 text-stone-600">{u.email}</td>
                          <td className="py-3 px-4 text-xs font-semibold text-[#7A1C33]">{u.role}</td>
                          <td className="py-3 px-4 text-xs">{u.active ? 'Active' : 'Inactive'}</td>
                          <td className="py-3 px-4 text-right">
                            {u.role !== 'OWNER' && u.active && (
                              <button
                                type="button"
                                onClick={() => handleDeactivateStaff(u.id)}
                                className="text-xs font-semibold text-red-700 hover:underline cursor-pointer"
                              >
                                Deactivate
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
