import React, { useCallback, useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  ArrowRight,
  Download,
  FileText,
  LogOut,
  MailCheck,
  MapPin,
  RefreshCw,
} from 'lucide-react';
import {
  authFetch,
  logOut,
  resendVerificationEmail,
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail,
} from '../lib/firebase';
import {
  fetchPatientAppointments,
  formatFriendlyFirestoreError,
} from '../lib/firestoreService';
import type { Appointment, AppointmentStatus } from '../types';

interface LoginPortalPageProps {
  currentUser: User | null;
  authReady: boolean;
  onNavigate: (path: string) => void;
}

const STATUS_STYLES: Record<AppointmentStatus, string> = {
  PENDING: 'text-[#B8551B] font-semibold',
  CONFIRMED: 'text-[#1B6B4A] font-semibold',
  COMPLETED: 'text-stone-800 font-semibold',
  CANCELLED: 'text-red-700 font-semibold',
};

function mapAuthError(err: unknown): string {
  if (err && typeof err === 'object' && 'code' in err) {
    const code = String((err as { code?: unknown }).code ?? '');
    if (code === 'auth/operation-not-allowed') {
      return 'Email/Password sign-in is not enabled yet in Firebase Authentication. Enable the Email/Password provider in Firebase Console, or continue with Google below.';
    }
    if (code === 'auth/email-already-in-use') {
      return 'An account with this email already exists. Switch to Sign In instead.';
    }
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
      return 'Incorrect email or password. Please check your credentials and try again.';
    }
    if (code === 'auth/weak-password') {
      return 'Password must be at least 6 characters long.';
    }
    if (code === 'auth/invalid-email') {
      return 'Please enter a valid email address.';
    }
    if (code === 'auth/popup-closed-by-user') {
      return 'Google sign-in popup was closed before completing.';
    }
  }
  return formatFriendlyFirestoreError(err, 'Authentication failed. Please try again.');
}

export default function LoginPortalPage({
  currentUser,
  authReady,
  onNavigate,
}: LoginPortalPageProps) {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoNotice, setInfoNotice] = useState<string | null>(null);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loadingAppointments, setLoadingAppointments] = useState(false);
  const [verifyingRefresh, setVerifyingRefresh] = useState(false);

  const loadMyAppointments = useCallback(async (uid: string) => {
    setLoadingAppointments(true);
    setError(null);
    try {
      const list = await fetchPatientAppointments(uid);
      setAppointments(list);
    } catch (err) {
      setError(formatFriendlyFirestoreError(err, 'Unable to load your appointments.'));
    } finally {
      setLoadingAppointments(false);
    }
  }, []);

  useEffect(() => {
    if (!authReady || !currentUser || !currentUser.emailVerified) {
      setAppointments([]);
      return;
    }
    loadMyAppointments(currentUser.uid);
  }, [authReady, currentUser, loadMyAppointments]);

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoNotice(null);

    if (mode === 'signup') {
      if (fullName.trim().length < 2) {
        setError('Please enter your full name (at least 2 characters).');
        return;
      }
      if (password.length < 6) {
        setError('Password must be at least 6 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (mode === 'signin') {
        await signInWithEmail(email, password);
      } else {
        await signUpWithEmail(fullName, email, password);
        setInfoNotice(
          'Account created. A verification link has been sent to your email address—please verify your email to book and view appointments.'
        );
      }
      setPassword('');
      setConfirmPassword('');
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleAuth = async () => {
    setError(null);
    setInfoNotice(null);
    setSubmitting(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendVerification = async () => {
    if (!currentUser) return;
    setError(null);
    try {
      await resendVerificationEmail(currentUser);
      setInfoNotice('Verification email sent again. Please check your inbox and spam folder.');
    } catch (err) {
      setError(mapAuthError(err));
    }
  };

  const handleRefreshVerification = async () => {
    if (!currentUser) return;
    setVerifyingRefresh(true);
    setError(null);
    try {
      await currentUser.reload();
      if (currentUser.emailVerified) {
        setInfoNotice('Email verified successfully.');
        await loadMyAppointments(currentUser.uid);
      } else {
        setInfoNotice('Email is not verified yet. Please click the verification link in your inbox.');
      }
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setVerifyingRefresh(false);
    }
  };

  const handleSignOut = async () => {
    await logOut().catch(() => {});
    setAppointments([]);
    setError(null);
    setInfoNotice(null);
  };

  const handleDownloadReport = async (appointment: Appointment) => {
    if (!appointment.hasReport) return;
    setError(null);
    try {
      const res = await authFetch(`/api/reports/${encodeURIComponent(appointment.id)}`);
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body.error || 'Could not download your attached report.');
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
      setError(formatFriendlyFirestoreError(err, 'Could not download your attached report.'));
    }
  };

  if (!authReady) {
    return (
      <div className="max-w-[960px] mx-auto px-6 py-20 text-center text-sm text-stone-600">
        Checking sign-in status...
      </div>
    );
  }

  if (currentUser) {
    const upcomingCount = appointments.filter(
      (a) => a.status === 'PENDING' || a.status === 'CONFIRMED'
    ).length;
    const completedCount = appointments.filter((a) => a.status === 'COMPLETED').length;

    return (
      <div className="max-w-[1100px] mx-auto px-6 py-12 space-y-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-stone-200">
          <div>
            <p className="text-sm font-medium text-[#1B6B4A] mb-1">My Account</p>
            <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-[#1C1917]">
              Welcome, {currentUser.displayName || currentUser.email}
            </h1>
            <p className="text-sm text-stone-500 mt-1">{currentUser.email}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('/book-appointment')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold text-white bg-[#7A1C33] hover:bg-[#5B1224] rounded-md cursor-pointer"
            >
              Book New Appointment
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-sm font-semibold text-stone-700 bg-white border border-stone-300 hover:border-[#7A1C33] hover:text-[#7A1C33] rounded-md cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </button>
          </div>
        </div>

        {infoNotice && (
          <div role="status" className="p-4 text-sm text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-md">
            {infoNotice}
          </div>
        )}

        {error && (
          <div role="alert" className="p-4 text-sm text-red-800 bg-red-50 border border-red-200 rounded-md">
            {error}
          </div>
        )}

        {!currentUser.emailVerified ? (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-2.5 text-amber-900">
              <MailCheck className="w-5 h-5 shrink-0" />
              <h2 className="font-display font-bold text-base">Verify Your Email Address</h2>
            </div>
            <p className="text-sm text-amber-900/90 leading-relaxed">
              We sent a verification link to <strong>{currentUser.email}</strong>. Please open the link in your inbox to activate appointment booking and view your appointment history.
            </p>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                disabled={verifyingRefresh}
                onClick={handleRefreshVerification}
                className="px-4 py-2 text-sm font-semibold text-white bg-[#1B6B4A] hover:bg-[#145338] disabled:opacity-60 rounded-md cursor-pointer"
              >
                {verifyingRefresh ? 'Checking...' : "I've Verified — Refresh"}
              </button>
              <button
                type="button"
                onClick={handleResendVerification}
                className="px-4 py-2 text-sm font-semibold text-stone-800 bg-white border border-stone-300 hover:border-[#7A1C33] rounded-md cursor-pointer"
              >
                Resend Verification Email
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white border border-stone-200 rounded-lg p-5">
                <p className="text-xs text-stone-500">Total Bookings</p>
                <p className="font-mono-tabular font-bold text-2xl text-[#7A1C33] mt-1">
                  {appointments.length}
                </p>
              </div>
              <div className="bg-white border border-stone-200 rounded-lg p-5">
                <p className="text-xs text-stone-500">Pending / Confirmed</p>
                <p className="font-mono-tabular font-bold text-2xl text-[#D96B27] mt-1">
                  {upcomingCount}
                </p>
              </div>
              <div className="bg-white border border-stone-200 rounded-lg p-5">
                <p className="text-xs text-stone-500">Completed Visits</p>
                <p className="font-mono-tabular font-bold text-2xl text-[#1B6B4A] mt-1">
                  {completedCount}
                </p>
              </div>
            </div>

            <section>
              <div className="flex items-center justify-between gap-4 mb-4">
                <div>
                  <h2 className="font-display font-bold text-lg text-[#1C1917]">My Appointments</h2>
                  <p className="text-xs text-stone-500">
                    Track your scheduled diagnostic tests and live confirmation status.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => loadMyAppointments(currentUser.uid)}
                  disabled={loadingAppointments}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-stone-700 bg-white border border-stone-300 hover:border-[#7A1C33] hover:text-[#7A1C33] rounded-md cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingAppointments ? 'animate-spin' : ''}`} />
                  Refresh
                </button>
              </div>

              <div className="overflow-x-auto bg-white border border-stone-200 rounded-xl">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-stone-50 border-b border-stone-200 text-xs text-stone-600">
                      <th className="py-3 px-4 font-semibold">Reference</th>
                      <th className="py-3 px-4 font-semibold">Test Category</th>
                      <th className="py-3 px-4 font-semibold">Date &amp; Preferred Slot</th>
                      <th className="py-3 px-4 font-semibold">Attached Report</th>
                      <th className="py-3 px-4 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-200">
                    {loadingAppointments ? (
                      <tr>
                        <td colSpan={5} className="py-10 text-center text-stone-500 text-sm">
                          Loading your appointments...
                        </td>
                      </tr>
                    ) : appointments.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-10 px-4 text-center">
                          <p className="text-sm text-stone-600 mb-4">
                            You have no booked appointments yet.
                          </p>
                          <button
                            type="button"
                            onClick={() => onNavigate('/book-appointment')}
                            className="px-4 py-2 text-sm font-semibold text-white bg-[#7A1C33] hover:bg-[#5B1224] rounded-md cursor-pointer"
                          >
                            Book Your First Appointment
                          </button>
                        </td>
                      </tr>
                    ) : (
                      appointments.map((a) => (
                        <tr key={a.id} className="hover:bg-stone-50/70">
                          <td className="py-3.5 px-4 font-mono-tabular text-xs font-semibold text-[#7A1C33]">
                            {a.bookingReference}
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="space-y-0.5">
                              {a.selectedCategoryNames.map((catName, idx) => (
                                <div key={`${a.id}-cat-${idx}`} className="font-medium text-[#1C1917]">
                                  {a.selectedCategoryNames.length > 1 ? `${idx + 1}. ` : ''}
                                  {catName}
                                </div>
                              ))}
                            </div>
                            {a.aiDetectedTests.length > 0 && (
                              <div className="text-[11px] text-[#7A1C33] mt-1">
                                AI Detected: {a.aiDetectedTests.join(', ')}
                              </div>
                            )}
                            <div className="text-xs text-stone-500 mt-0.5">
                              {a.selectedCategoryNames.length > 1
                                ? `${a.selectedCategoryNames.length} Tests`
                                : a.department}{' '}
                              ·{' '}
                              <span
                                className={
                                  a.collectionType === 'HOME_COLLECTION'
                                    ? 'text-[#1B6B4A] font-medium'
                                    : 'text-stone-500'
                                }
                              >
                                {a.collectionType === 'HOME_COLLECTION'
                                  ? 'Home Collection'
                                  : 'Center Visit'}
                              </span>
                            </div>
                            {a.collectionType === 'HOME_COLLECTION' && a.homeCollectionAddress && (
                              <div className="mt-1 inline-flex items-start gap-1 text-xs text-stone-600 max-w-xs">
                                <MapPin className="w-3.5 h-3.5 text-[#1B6B4A] shrink-0 mt-0.5" />
                                <span>{a.homeCollectionAddress}</span>
                              </div>
                            )}
                          </td>
                          <td className="py-3.5 px-4 font-mono-tabular text-xs text-stone-700 whitespace-nowrap">
                            <div>{a.appointmentDate}</div>
                            <div className="text-stone-500">{a.preferredTime}</div>
                          </td>
                          <td className="py-3.5 px-4 text-xs text-stone-600">
                            {a.hasReport && a.reportOriginalName ? (
                              <button
                                type="button"
                                onClick={() => void handleDownloadReport(a)}
                                className="inline-flex items-center gap-1.5 text-[#1B6B4A] font-semibold hover:underline cursor-pointer"
                              >
                                <Download className="w-3.5 h-3.5 shrink-0" />
                                <span className="truncate max-w-[180px]">{a.reportOriginalName}</span>
                              </button>
                            ) : (
                              <span className="text-stone-400 inline-flex items-center gap-1">
                                <FileText className="w-3.5 h-3.5 shrink-0" />
                                Pending
                              </span>
                            )}
                          </td>
                          <td className={`py-3.5 px-4 text-xs ${STATUS_STYLES[a.status]}`}>
                            {a.status}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="max-w-[920px] mx-auto px-6 py-14">
      <div className="max-w-[460px] mx-auto">
        <div className="text-center mb-8">
          <img
            src="/src/assets/images/thakur_jee_logo_icon.png"
            alt="THAKUR JEE Diagnostic Center Logo"
            referrerPolicy="no-referrer"
            className="h-14 w-auto object-contain mx-auto mb-4"
          />
          <p className="text-sm font-medium text-[#1B6B4A] mb-1">
            THAKUR JEE Diagnostic Center &amp; Lab
          </p>
          <h1 className="font-display font-extrabold text-3xl text-[#1C1917]">
            {mode === 'signin' ? 'Sign In' : 'Create Account'}
          </h1>
          <p className="text-sm text-stone-600 mt-2">
            {mode === 'signin'
              ? 'Sign in to book diagnostic tests and track your appointment status.'
              : 'Sign up to schedule diagnostic tests and manage your bookings.'}
          </p>
        </div>

        <div className="bg-white border border-stone-200 rounded-xl p-6 sm:p-8 space-y-6">
          {/* Sign In / Sign Up Tabs */}
          <div className="grid grid-cols-2 gap-1.5 bg-stone-100 p-1 rounded-lg">
            <button
              type="button"
              onClick={() => {
                setMode('signin');
                setError(null);
                setInfoNotice(null);
              }}
              className={`py-2 px-3 text-sm font-semibold rounded-md transition-colors cursor-pointer ${
                mode === 'signin'
                  ? 'bg-white text-[#7A1C33] shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setError(null);
                setInfoNotice(null);
              }}
              className={`py-2 px-3 text-sm font-semibold rounded-md transition-colors cursor-pointer ${
                mode === 'signup'
                  ? 'bg-white text-[#7A1C33] shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              Sign Up
            </button>
          </div>

          {infoNotice && (
            <div role="status" className="p-3.5 text-sm text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-md">
              {infoNotice}
            </div>
          )}

          {error && (
            <div role="alert" className="p-3.5 text-sm text-red-800 bg-red-50 border border-red-200 rounded-md">
              {error}
            </div>
          )}

          <form onSubmit={handleEmailSubmit} className="space-y-4">
            {mode === 'signup' && (
              <div>
                <label htmlFor="authFullName" className="block text-xs font-semibold text-stone-700 mb-1">
                  Full Name *
                </label>
                <input
                  id="authFullName"
                  type="text"
                  required
                  minLength={2}
                  maxLength={120}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter your full name"
                  className="w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7A1C33]/25 focus:border-[#7A1C33]"
                />
              </div>
            )}

            <div>
              <label htmlFor="authEmail" className="block text-xs font-semibold text-stone-700 mb-1">
                Email Address *
              </label>
              <input
                id="authEmail"
                type="email"
                required
                maxLength={160}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7A1C33]/25 focus:border-[#7A1C33]"
              />
            </div>

            <div>
              <label htmlFor="authPassword" className="block text-xs font-semibold text-stone-700 mb-1">
                Password *
              </label>
              <input
                id="authPassword"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'signup' ? 'Create a password (min 6 characters)' : 'Enter your password'}
                className="w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7A1C33]/25 focus:border-[#7A1C33]"
              />
            </div>

            {mode === 'signup' && (
              <div>
                <label htmlFor="authConfirmPassword" className="block text-xs font-semibold text-stone-700 mb-1">
                  Confirm Password *
                </label>
                <input
                  id="authConfirmPassword"
                  type="password"
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your password"
                  className="w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7A1C33]/25 focus:border-[#7A1C33]"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#7A1C33] hover:bg-[#5B1224] disabled:opacity-60 rounded-md transition-colors cursor-pointer"
            >
              {submitting
                ? mode === 'signin'
                  ? 'Signing In...'
                  : 'Creating Account...'
                : mode === 'signin'
                ? 'Sign In'
                : 'Sign Up'}
            </button>
          </form>

          <div className="relative flex items-center">
            <div className="flex-1 border-t border-stone-200" />
            <span className="px-3 text-xs text-stone-400">or</span>
            <div className="flex-1 border-t border-stone-200" />
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={handleGoogleAuth}
            className="w-full py-2.5 px-4 text-sm font-semibold text-stone-800 bg-white border border-stone-300 hover:border-[#7A1C33] hover:text-[#7A1C33] disabled:opacity-60 rounded-md transition-colors cursor-pointer"
          >
            {mode === 'signin' ? 'Sign In with Google' : 'Sign Up with Google'}
          </button>
        </div>
      </div>
    </div>
  );
}
