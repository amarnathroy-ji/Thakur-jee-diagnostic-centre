import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  type Unsubscribe,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import type {
  AdminRole,
  AdminUser,
  Appointment,
  AppointmentStatus,
  BusinessSettings,
  CollectionType,
  DashboardSummary,
  TestCategory,
} from '../types';

export const BOOTSTRAPPED_OWNER_EMAIL = 'amarnathkumarbgp1818@gmail.com';

// Verbatim blueprint validation regexes & volumetric limits
export const MOBILE_REGEX = /^(\+91[-\s]?)?[6-9][0-9]{9}$/;
export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const DATE_REGEX = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
export const REPORT_KEY_REGEX = /^(|rep_[a-f0-9]{32})$/;
export const ALLOWED_REPORT_CONTENT_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
]);
export const MAX_REPORT_BYTES = 5 * 1024 * 1024;

export const DEFAULT_BUSINESS_SETTINGS: BusinessSettings = {
  id: 'main',
  businessName: 'THAKUR JEE Diagnostic Center & Lab',
  address: '6VPF+M44, NH 33, Bhaunathpur, Bihar 812004, India',
  phonePrimary: '+91 94310 00000',
  phoneSecondary: '+91 94310 00001',
  email: 'care@thakurjeediagnostic.in',
  weekdayHours: 'Monday – Friday: 7:00 AM – 8:00 PM',
  saturdayHours: 'Saturday: 7:00 AM – 7:00 PM',
  sundayHours: 'Sunday: 7:30 AM – 2:00 PM',
  homeCollectionHours: 'Daily Home Sample Collection: 6:30 AM – 11:30 AM',
  emergencyNotice:
    'Fasting blood sample collection starts at 7:00 AM daily. Same-day digital and printed reports available for routine panels.',
};

export const DEFAULT_TEST_CATEGORIES: Omit<TestCategory, 'createdAt' | 'updatedAt'>[] = [
  {
    id: 'cat_cbc',
    name: 'Complete Blood Count (CBC) & Hematology',
    department: 'Pathology',
    description:
      'Hemoglobin, total & differential WBC, RBC indices, platelet count, ESR, blood grouping, and peripheral smear evaluation.',
    sampleType: 'EDTA Whole Blood',
    reportTurnaround: 'Same Day (4–6 hrs)',
    preparationNote: 'No fasting required.',
    active: true,
    displayOrder: 1,
  },
  {
    id: 'cat_biochemistry',
    name: 'Clinical Biochemistry (LFT, KFT & Lipid Profile)',
    department: 'Biochemistry',
    description:
      'Comprehensive Liver Function (LFT), Kidney Function (KFT), Serum Electrolytes, Uric Acid, and Lipid Profile panels.',
    sampleType: 'Serum (Venous Blood)',
    reportTurnaround: 'Same Day (6 hrs)',
    preparationNote: '8–12 hours overnight fasting recommended for Lipid Profile.',
    active: true,
    displayOrder: 2,
  },
  {
    id: 'cat_thyroid',
    name: 'Thyroid & Hormonal Assays',
    department: 'Endocrinology',
    description:
      'TSH, Free T3, Free T4, Total T3/T4, Prolactin, LH, FSH, Vitamin D (25-OH), Vitamin B12, and Ferritin studies.',
    sampleType: 'Serum (Venous Blood)',
    reportTurnaround: 'Same Day / Next Morning',
    preparationNote: 'Morning sample preferred before thyroid medication if advised by doctor.',
    active: true,
    displayOrder: 3,
  },
  {
    id: 'cat_diabetes',
    name: 'Diabetes & Glycemic Monitoring (HbA1c)',
    department: 'Biochemistry',
    description:
      'Fasting Blood Sugar (FBS), Post-Prandial Blood Sugar (PPBS), Random Glucose, and NGSP-certified HbA1c.',
    sampleType: 'Fluoride Plasma / EDTA Blood',
    reportTurnaround: 'Same Day (4 hrs)',
    preparationNote: '8–10 hours fasting required for FBS; PPBS drawn 2 hours after meal.',
    active: true,
    displayOrder: 4,
  },
  {
    id: 'cat_microbiology',
    name: 'Microbiology, Serology & Fever Panel',
    department: 'Microbiology',
    description:
      'Widal, Dengue NS1/IgM/IgG, Malaria antigen, Urine Routine & Culture, Stool examination, CRP, and RA Factor.',
    sampleType: 'Blood / Sterile Urine',
    reportTurnaround: 'Same Day (Cultures: 48–72 hrs)',
    preparationNote: 'Collect mid-stream urine in sterile container provided by the lab.',
    active: true,
    displayOrder: 5,
  },
  {
    id: 'cat_cardiac_ecg',
    name: 'Digital 12-Lead ECG & Cardiac Screening',
    department: 'Cardiology',
    description:
      'Resting 12-lead digital Electrocardiogram (ECG), Troponin-I rapid assay, CK-MB, and hs-CRP evaluation.',
    sampleType: 'Non-Invasive / Serum',
    reportTurnaround: 'Immediate (ECG: 15 mins)',
    preparationNote: 'Avoid caffeine or heavy exertion 30 minutes prior to ECG.',
    active: true,
    displayOrder: 6,
  },
  {
    id: 'cat_ultrasound',
    name: 'Diagnostic Ultrasound & Imaging',
    department: 'Imaging',
    description:
      'Whole abdomen, KUB, pelvic, thyroid, and obstetric ultrasound evaluations performed with clinical supervision.',
    sampleType: 'Non-Invasive Imaging',
    reportTurnaround: 'Same Day (1–2 hrs)',
    preparationNote: 'Full bladder or 6-hour fasting may be required depending on scan type.',
    active: true,
    displayOrder: 7,
  },
  {
    id: 'cat_preventive',
    name: 'Preventive Full-Body Health Checkup Panels',
    department: 'Preventive Medicine',
    description:
      'Curated routine screening combinations covering blood counts, metabolic, liver, kidney, thyroid, and urine profiles.',
    sampleType: 'Blood & Urine',
    reportTurnaround: 'Same Day Evening',
    preparationNote: '10–12 hours overnight fasting required; plain water is permitted.',
    active: true,
    displayOrder: 8,
  },
];

export function adminDocId(email: string): string {
  return email.trim().toLowerCase().replace(/[^a-z0-9]/g, '_');
}

function generateSafeId(prefix: string): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${prefix}_${Date.now()}_${hex}`;
}

function generateBookingReference(dateStr: string): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(4);
  crypto.getRandomValues(bytes);
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += chars[bytes[i] % chars.length];
  }
  return `TJ-${dateStr.replace(/-/g, '')}-${suffix}`;
}

function formatTimestamp(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

export function formatFriendlyFirestoreError(err: unknown, fallback: string): string {
  if (!(err instanceof Error)) return fallback;
  try {
    const parsed = JSON.parse(err.message) as { error?: string };
    if (parsed && typeof parsed.error === 'string') {
      if (parsed.error.includes('Quota exceeded')) {
        return 'Daily Firestore free-tier quota exceeded. Quota resets tomorrow at midnight Pacific.';
      }
      if (parsed.error.toLowerCase().includes('permission')) {
        return 'Access denied. Please sign in with an owner-authorized administrator account.';
      }
      return parsed.error;
    }
  } catch {
    // Plain user-facing error message
  }
  return err.message || fallback;
}

// =============================================================================
// PUBLIC READ & BOOKING OPERATIONS
// =============================================================================

export async function fetchPublicSettings(): Promise<{
  settings: BusinessSettings;
  isInitialized: boolean;
}> {
  const path = 'business_settings/main';
  try {
    const snap = await getDoc(doc(db, 'business_settings', 'main'));
    if (!snap.exists()) {
      return { settings: DEFAULT_BUSINESS_SETTINGS, isInitialized: false };
    }
    const d = snap.data();
    return {
      isInitialized: true,
      settings: {
        id: snap.id,
        businessName: String(d.businessName ?? DEFAULT_BUSINESS_SETTINGS.businessName),
        address: String(d.address ?? DEFAULT_BUSINESS_SETTINGS.address),
        phonePrimary: String(d.phonePrimary ?? DEFAULT_BUSINESS_SETTINGS.phonePrimary),
        phoneSecondary: String(d.phoneSecondary ?? ''),
        email: String(d.email ?? DEFAULT_BUSINESS_SETTINGS.email),
        weekdayHours: String(d.weekdayHours ?? DEFAULT_BUSINESS_SETTINGS.weekdayHours),
        saturdayHours: String(d.saturdayHours ?? DEFAULT_BUSINESS_SETTINGS.saturdayHours),
        sundayHours: String(d.sundayHours ?? DEFAULT_BUSINESS_SETTINGS.sundayHours),
        homeCollectionHours: String(
          d.homeCollectionHours ?? DEFAULT_BUSINESS_SETTINGS.homeCollectionHours
        ),
        emergencyNotice: String(d.emergencyNotice ?? ''),
      },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchActiveTestCategories(): Promise<{
  categories: TestCategory[];
  fromFirestore: boolean;
}> {
  const path = 'test_categories';
  try {
    const q = query(collection(db, path), where('active', '==', true), limit(50));
    const snap = await getDocs(q);
    if (snap.empty) {
      return {
        fromFirestore: false,
        categories: DEFAULT_TEST_CATEGORIES.map((c) => ({ ...c })),
      };
    }
    const list: TestCategory[] = snap.docs
      .map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          name: String(d.name ?? ''),
          department: String(d.department ?? ''),
          description: String(d.description ?? ''),
          sampleType: String(d.sampleType ?? ''),
          reportTurnaround: String(d.reportTurnaround ?? ''),
          preparationNote: String(d.preparationNote ?? ''),
          active: Boolean(d.active),
          displayOrder: Number(d.displayOrder ?? 0),
          createdAt: formatTimestamp(d.createdAt),
          updatedAt: formatTimestamp(d.updatedAt),
        };
      })
      .sort((a, b) => a.displayOrder - b.displayOrder || a.name.localeCompare(b.name));
    return { fromFirestore: true, categories: list };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export interface CreateAppointmentInput {
  patientName: string;
  mobileNumber: string;
  email: string;
  categories: TestCategory[];
  aiDetectedTests?: string[];
  appointmentDate: string;
  preferredTime: string;
  collectionType: CollectionType;
  homeCollectionAddress: string;
  homeCollectionCoords?: string;
  message: string;
  reportAttachment?: {
    fileName: string;
    contentType: string;
    dataBase64: string;
  };
}

const COORDS_REGEX = /^-?[0-9]{1,2}(\.[0-9]{1,7})?,-?[0-9]{1,3}(\.[0-9]{1,7})?$/;

export async function createPublicAppointment(input: CreateAppointmentInput): Promise<Appointment> {
  const patientName = input.patientName.trim().slice(0, 120);
  const mobileNumber = input.mobileNumber.trim().slice(0, 15);
  const email = input.email.trim().slice(0, 160);
  const appointmentDate = input.appointmentDate.trim();
  const preferredTime = input.preferredTime.trim().slice(0, 40);
  const collectionType: CollectionType =
    input.collectionType === 'HOME_COLLECTION' ? 'HOME_COLLECTION' : 'CENTER_VISIT';
  const homeCollectionAddress =
    collectionType === 'HOME_COLLECTION'
      ? input.homeCollectionAddress.trim().slice(0, 350)
      : '';
  const rawCoords = (input.homeCollectionCoords ?? '').trim().slice(0, 40);
  const homeCollectionCoords =
    collectionType === 'HOME_COLLECTION' && COORDS_REGEX.test(rawCoords) ? rawCoords : '';
  const message = input.message.trim().slice(0, 600);
  const todayStr = new Date().toISOString().split('T')[0];

  // Deduplicate and bound selected categories (1..10)
  const seenCatIds = new Set<string>();
  const cleanCategories: TestCategory[] = [];
  for (const cat of input.categories ?? []) {
    if (cat?.id && !seenCatIds.has(cat.id) && cleanCategories.length < 10) {
      seenCatIds.add(cat.id);
      cleanCategories.push(cat);
    }
  }

  if (patientName.length < 2 || patientName.length > 120) {
    throw new Error('Patient name must be between 2 and 120 characters.');
  }
  if (!MOBILE_REGEX.test(mobileNumber)) {
    throw new Error('Enter a valid 10-digit Indian mobile number.');
  }
  if (email && !EMAIL_REGEX.test(email)) {
    throw new Error('Enter a valid email address.');
  }
  if (!DATE_REGEX.test(appointmentDate) || appointmentDate < todayStr) {
    throw new Error('Please select today or a future appointment date.');
  }
  if (preferredTime.length < 3 || preferredTime.length > 40) {
    throw new Error('Please select a preferred time slot.');
  }
  if (collectionType === 'HOME_COLLECTION' && homeCollectionAddress.length < 10) {
    throw new Error('Please enter a complete home collection address (at least 10 characters).');
  }
  if (cleanCategories.length === 0) {
    throw new Error('Please select at least one active test category.');
  }

  const primaryCategory = cleanCategories[0];
  const selectedCategoryIds = cleanCategories.map((c) => c.id);
  const selectedCategoryNames = cleanCategories.map((c) => c.name.slice(0, 120));
  const aiDetectedTests = Array.from(
    new Set(
      (input.aiDetectedTests ?? [])
        .map((t) => String(t ?? '').trim().slice(0, 80))
        .filter(Boolean)
    )
  ).slice(0, 20);

  // Optional report upload to server file storage (returns compact metadata, no blobs in Firestore)
  let reportKey = '';
  let reportOriginalName = '';
  let reportContentType = '';
  let reportSizeBytes = 0;

  if (input.reportAttachment) {
    const res = await fetch('/api/public/reports', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input.reportAttachment),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || 'Could not upload the attached report file.');
    }
    reportKey = String(data.reportKey ?? '');
    reportOriginalName = String(data.originalName ?? '').slice(0, 180);
    reportContentType = String(data.contentType ?? '');
    reportSizeBytes = Math.floor(Number(data.sizeBytes ?? 0));

    if (
      !REPORT_KEY_REGEX.test(reportKey) ||
      !reportKey ||
      !ALLOWED_REPORT_CONTENT_TYPES.has(reportContentType) ||
      reportSizeBytes <= 0 ||
      reportSizeBytes > MAX_REPORT_BYTES
    ) {
      throw new Error('Uploaded report metadata failed validation.');
    }
  }

  const appointmentId = generateSafeId('appt');
  const bookingReference = generateBookingReference(appointmentDate);
  const currentUser = auth.currentUser;
  const patientUid =
    currentUser && currentUser.emailVerified && currentUser.uid ? currentUser.uid : '';
  const hasReport = Boolean(reportKey);
  const nowIso = new Date().toISOString();
  const path = `appointments/${appointmentId}`;

  const payload = {
    bookingReference,
    patientUid,
    patientName,
    mobileNumber,
    email,
    testCategoryId: primaryCategory.id,
    testCategoryName: primaryCategory.name.slice(0, 120),
    selectedCategoryIds,
    selectedCategoryNames,
    aiDetectedTests,
    department: primaryCategory.department.slice(0, 80),
    appointmentDate,
    preferredTime,
    collectionType,
    homeCollectionAddress,
    homeCollectionCoords,
    message,
    hasReport,
    reportKey,
    reportOriginalName,
    reportContentType,
    reportSizeBytes,
    status: 'PENDING' as AppointmentStatus,
    adminNotes: '',
    updatedByEmail: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'appointments', appointmentId), payload);
    return {
      id: appointmentId,
      bookingReference,
      patientUid,
      patientName,
      mobileNumber,
      email,
      testCategoryId: primaryCategory.id,
      testCategoryName: primaryCategory.name,
      selectedCategoryIds,
      selectedCategoryNames,
      aiDetectedTests,
      department: primaryCategory.department,
      appointmentDate,
      preferredTime,
      collectionType,
      homeCollectionAddress,
      homeCollectionCoords,
      message,
      hasReport,
      reportKey,
      reportOriginalName,
      reportContentType,
      reportSizeBytes,
      status: 'PENDING',
      adminNotes: '',
      updatedByEmail: '',
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// =============================================================================
// ADMIN AUTH, ONE-TIME SEEDING & MANAGEMENT OPERATIONS
// =============================================================================

export async function verifyAdminProfile(firebaseUser: User): Promise<AdminUser> {
  const email = firebaseUser.email?.trim().toLowerCase();
  if (!email || !firebaseUser.emailVerified) {
    throw new Error('A verified Google email address is required to access the Admin Portal.');
  }

  const docId = adminDocId(email);
  const path = `admins/${docId}`;
  try {
    const snap = await getDoc(doc(db, 'admins', docId));
    if (snap.exists()) {
      const d = snap.data();
      if (d.active !== true || String(d.email).toLowerCase() !== email) {
        throw new Error('This administrator account is currently deactivated.');
      }
      return {
        id: snap.id,
        email: String(d.email),
        fullName: String(d.fullName || firebaseUser.displayName || 'Center Administrator'),
        role: (d.role === 'OWNER' ? 'OWNER' : 'ADMIN') as AdminRole,
        active: true,
        createdAt: formatTimestamp(d.createdAt),
      };
    }

    if (email === BOOTSTRAPPED_OWNER_EMAIL) {
      return {
        id: docId,
        email,
        fullName: firebaseUser.displayName?.trim() || 'Center Owner',
        role: 'OWNER',
        active: true,
      };
    }

    throw new Error(
      'Access denied. Only owner-authorized diagnostic center accounts may sign in.'
    );
  } catch (error) {
    if (error instanceof Error && (error.message.startsWith('Access denied') || error.message.includes('deactivated'))) {
      throw error;
    }
    handleFirestoreError(error, OperationType.GET, path);
  }
}

/**
 * Guarded one-time initialization (<= 10 docs) triggered strictly by explicit owner action
 * (Sign-In click or Dashboard "Initialize Catalog" click) when /business_settings/main does not exist yet.
 */
export async function ensureInitialFirestoreSeed(ownerUser: User): Promise<boolean> {
  const email = ownerUser.email?.trim().toLowerCase();
  if (!email || !ownerUser.emailVerified) return false;

  const settingsRef = doc(db, 'business_settings', 'main');
  const existingSettings = await getDoc(settingsRef).catch((error) =>
    handleFirestoreError(error, OperationType.GET, 'business_settings/main')
  );

  const ownerId = adminDocId(email);
  const ownerRef = doc(db, 'admins', ownerId);
  const existingOwner = await getDoc(ownerRef).catch((error) =>
    handleFirestoreError(error, OperationType.GET, `admins/${ownerId}`)
  );

  const existingCats = await getDocs(query(collection(db, 'test_categories'), limit(1))).catch(
    (error) => handleFirestoreError(error, OperationType.LIST, 'test_categories')
  );

  if (existingSettings.exists() && existingOwner.exists() && !existingCats.empty) {
    return false;
  }

  const batch = writeBatch(db);

  if (!existingOwner.exists() && email === BOOTSTRAPPED_OWNER_EMAIL) {
    batch.set(ownerRef, {
      email,
      fullName: (ownerUser.displayName?.trim() || 'Center Owner').slice(0, 120),
      role: 'OWNER',
      active: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  if (!existingSettings.exists()) {
    const { id: _ignored, ...settingsFields } = DEFAULT_BUSINESS_SETTINGS;
    batch.set(settingsRef, {
      ...settingsFields,
      updatedAt: serverTimestamp(),
    });
  }

  if (existingCats.empty) {
    for (const cat of DEFAULT_TEST_CATEGORIES) {
      const { id, ...fields } = cat;
      batch.set(doc(db, 'test_categories', id), {
        ...fields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  }

  try {
    await batch.commit();
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'batch_initial_seed');
  }
}

export async function fetchAllTestCategoriesAdmin(): Promise<TestCategory[]> {
  const path = 'test_categories';
  try {
    const snap = await getDocs(query(collection(db, path), limit(100)));
    return snap.docs
      .map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          name: String(d.name ?? ''),
          department: String(d.department ?? ''),
          description: String(d.description ?? ''),
          sampleType: String(d.sampleType ?? ''),
          reportTurnaround: String(d.reportTurnaround ?? ''),
          preparationNote: String(d.preparationNote ?? ''),
          active: Boolean(d.active),
          displayOrder: Number(d.displayOrder ?? 0),
          createdAt: formatTimestamp(d.createdAt),
          updatedAt: formatTimestamp(d.updatedAt),
        };
      })
      .sort((a, b) => a.displayOrder - b.displayOrder || a.name.localeCompare(b.name));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export interface CategoryPayloadInput {
  name: string;
  department: string;
  description: string;
  sampleType: string;
  reportTurnaround: string;
  preparationNote: string;
  active: boolean;
  displayOrder: number;
}

function sanitizeCategoryPayload(input: CategoryPayloadInput) {
  const name = input.name.trim().slice(0, 120);
  const department = input.department.trim().slice(0, 80);
  const description = input.description.trim().slice(0, 500);
  const sampleType = input.sampleType.trim().slice(0, 80);
  const reportTurnaround = input.reportTurnaround.trim().slice(0, 80);
  const preparationNote = input.preparationNote.trim().slice(0, 300);
  const displayOrder = Math.min(10000, Math.max(0, Math.floor(Number(input.displayOrder) || 0)));

  if (name.length < 2) throw new Error('Category name must be at least 2 characters.');
  if (department.length < 2) throw new Error('Department is required.');
  if (description.length < 5) throw new Error('Description must be at least 5 characters.');
  if (sampleType.length < 2) throw new Error('Sample type is required.');
  if (reportTurnaround.length < 2) throw new Error('Report turnaround is required.');

  return {
    name,
    department,
    description,
    sampleType,
    reportTurnaround,
    preparationNote,
    active: Boolean(input.active),
    displayOrder,
  };
}

export async function createTestCategoryAdmin(input: CategoryPayloadInput): Promise<void> {
  const clean = sanitizeCategoryPayload(input);
  const categoryId = generateSafeId('cat');
  const path = `test_categories/${categoryId}`;
  try {
    await setDoc(doc(db, 'test_categories', categoryId), {
      ...clean,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateTestCategoryAdmin(
  categoryId: string,
  input: CategoryPayloadInput
): Promise<void> {
  const clean = sanitizeCategoryPayload(input);
  const path = `test_categories/${categoryId}`;
  try {
    await updateDoc(doc(db, 'test_categories', categoryId), {
      ...clean,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteOrArchiveTestCategoryAdmin(
  categoryId: string
): Promise<{ deleted: boolean; archived: boolean; message: string }> {
  const apptCheck = await getDocs(
    query(collection(db, 'appointments'), where('testCategoryId', '==', categoryId), limit(1))
  ).catch((error) => handleFirestoreError(error, OperationType.LIST, 'appointments'));

  const path = `test_categories/${categoryId}`;
  if (!apptCheck.empty) {
    try {
      await updateDoc(doc(db, 'test_categories', categoryId), {
        active: false,
        updatedAt: serverTimestamp(),
      });
      return {
        deleted: false,
        archived: true,
        message: 'Test category archived because existing appointments reference it.',
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  try {
    await deleteDoc(doc(db, 'test_categories', categoryId));
    return {
      deleted: true,
      archived: false,
      message: 'Test category permanently removed.',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

function mapAppointmentDoc(docSnap: { id: string; data: () => Record<string, unknown> }): Appointment {
  const d = docSnap.data();
  const primaryId = String(d.testCategoryId ?? '');
  const primaryName = String(d.testCategoryName ?? '');
  const selectedCategoryIds =
    Array.isArray(d.selectedCategoryIds) && d.selectedCategoryIds.length > 0
      ? d.selectedCategoryIds.map((x) => String(x ?? '')).filter(Boolean)
      : primaryId
      ? [primaryId]
      : [];
  const selectedCategoryNames =
    Array.isArray(d.selectedCategoryNames) && d.selectedCategoryNames.length > 0
      ? d.selectedCategoryNames.map((x) => String(x ?? '')).filter(Boolean)
      : primaryName
      ? [primaryName]
      : [];
  const aiDetectedTests = Array.isArray(d.aiDetectedTests)
    ? d.aiDetectedTests.map((x) => String(x ?? '')).filter(Boolean)
    : [];

  return {
    id: docSnap.id,
    bookingReference: String(d.bookingReference ?? ''),
    patientUid: String(d.patientUid ?? ''),
    patientName: String(d.patientName ?? ''),
    mobileNumber: String(d.mobileNumber ?? ''),
    email: String(d.email ?? ''),
    testCategoryId: primaryId,
    testCategoryName: primaryName,
    selectedCategoryIds,
    selectedCategoryNames,
    aiDetectedTests,
    department: String(d.department ?? ''),
    appointmentDate: String(d.appointmentDate ?? ''),
    preferredTime: String(d.preferredTime ?? ''),
    collectionType: d.collectionType === 'HOME_COLLECTION' ? 'HOME_COLLECTION' : 'CENTER_VISIT',
    homeCollectionAddress: String(d.homeCollectionAddress ?? ''),
    homeCollectionCoords: String(d.homeCollectionCoords ?? ''),
    message: String(d.message ?? ''),
    hasReport: Boolean(d.hasReport),
    reportKey: String(d.reportKey ?? ''),
    reportOriginalName: String(d.reportOriginalName ?? ''),
    reportContentType: String(d.reportContentType ?? ''),
    reportSizeBytes: Number(d.reportSizeBytes ?? 0),
    status: (d.status as AppointmentStatus) || 'PENDING',
    adminNotes: String(d.adminNotes ?? ''),
    updatedByEmail: String(d.updatedByEmail ?? ''),
    createdAt: formatTimestamp(d.createdAt),
    updatedAt: formatTimestamp(d.updatedAt),
  };
}

export async function fetchPatientAppointments(uid: string): Promise<Appointment[]> {
  const path = 'appointments';
  try {
    const snap = await getDocs(
      query(collection(db, path), where('patientUid', '==', uid), limit(50))
    );
    return snap.docs
      .map((docSnap) => mapAppointmentDoc(docSnap))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAppointmentsAdmin(filters: {
  status?: string;
  date?: string;
  search?: string;
}): Promise<Appointment[]> {
  const path = 'appointments';
  try {
    const snap = await getDocs(
      query(collection(db, path), orderBy('createdAt', 'desc'), limit(200))
    );
    let rows = snap.docs.map((docSnap) => mapAppointmentDoc(docSnap));

    if (filters.status) {
      rows = rows.filter((r) => r.status === filters.status);
    }
    if (filters.date) {
      rows = rows.filter((r) => r.appointmentDate === filters.date);
    }
    if (filters.search?.trim()) {
      const q = filters.search.trim().toLowerCase();
      rows = rows.filter(
        (r) =>
          r.patientName.toLowerCase().includes(q) ||
          r.mobileNumber.toLowerCase().includes(q) ||
          r.email.toLowerCase().includes(q) ||
          r.bookingReference.toLowerCase().includes(q) ||
          r.testCategoryName.toLowerCase().includes(q) ||
          r.selectedCategoryNames.some((n) => n.toLowerCase().includes(q)) ||
          r.aiDetectedTests.some((t) => t.toLowerCase().includes(q)) ||
          r.homeCollectionAddress.toLowerCase().includes(q)
      );
    }
    return rows;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribeAppointmentsAdmin(
  onData: (appointments: Appointment[]) => void,
  onError: (err: unknown) => void
): Unsubscribe {
  const path = 'appointments';
  const liveQuery = query(collection(db, path), orderBy('createdAt', 'desc'), limit(200));
  return onSnapshot(
    liveQuery,
    (snapshot) => {
      onData(snapshot.docs.map((docSnap) => mapAppointmentDoc(docSnap)));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped);
      }
    }
  );
}

export function subscribeAllTestCategoriesAdmin(
  onData: (categories: TestCategory[]) => void,
  onError: (err: unknown) => void
): Unsubscribe {
  const path = 'test_categories';
  const liveQuery = query(collection(db, path), limit(100));
  return onSnapshot(
    liveQuery,
    (snapshot) => {
      const list = snapshot.docs
        .map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            name: String(d.name ?? ''),
            department: String(d.department ?? ''),
            description: String(d.description ?? ''),
            sampleType: String(d.sampleType ?? ''),
            reportTurnaround: String(d.reportTurnaround ?? ''),
            preparationNote: String(d.preparationNote ?? ''),
            active: Boolean(d.active),
            displayOrder: Number(d.displayOrder ?? 0),
            createdAt: formatTimestamp(d.createdAt),
            updatedAt: formatTimestamp(d.updatedAt),
          };
        })
        .sort((a, b) => a.displayOrder - b.displayOrder || a.name.localeCompare(b.name));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped);
      }
    }
  );
}

export function subscribeBusinessSettings(
  onData: (settings: BusinessSettings) => void,
  onError: (err: unknown) => void
): Unsubscribe {
  const path = 'business_settings/main';
  return onSnapshot(
    doc(db, 'business_settings', 'main'),
    (snap) => {
      if (!snap.exists()) {
        onData(DEFAULT_BUSINESS_SETTINGS);
        return;
      }
      const d = snap.data();
      onData({
        id: snap.id,
        businessName: String(d.businessName ?? DEFAULT_BUSINESS_SETTINGS.businessName),
        address: String(d.address ?? DEFAULT_BUSINESS_SETTINGS.address),
        phonePrimary: String(d.phonePrimary ?? DEFAULT_BUSINESS_SETTINGS.phonePrimary),
        phoneSecondary: String(d.phoneSecondary ?? ''),
        email: String(d.email ?? DEFAULT_BUSINESS_SETTINGS.email),
        weekdayHours: String(d.weekdayHours ?? DEFAULT_BUSINESS_SETTINGS.weekdayHours),
        saturdayHours: String(d.saturdayHours ?? DEFAULT_BUSINESS_SETTINGS.saturdayHours),
        sundayHours: String(d.sundayHours ?? DEFAULT_BUSINESS_SETTINGS.sundayHours),
        homeCollectionHours: String(
          d.homeCollectionHours ?? DEFAULT_BUSINESS_SETTINGS.homeCollectionHours
        ),
        emergencyNotice: String(d.emergencyNotice ?? ''),
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError(wrapped);
      }
    }
  );
}

export function subscribeStaffAdminsOwner(
  onData: (admins: AdminUser[]) => void,
  onError: (err: unknown) => void
): Unsubscribe {
  const path = 'admins';
  const liveQuery = query(collection(db, path), limit(100));
  return onSnapshot(
    liveQuery,
    (snapshot) => {
      const list = snapshot.docs
        .map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            email: String(d.email ?? ''),
            fullName: String(d.fullName ?? ''),
            role: (d.role === 'OWNER' ? 'OWNER' : 'ADMIN') as AdminRole,
            active: Boolean(d.active),
            createdAt: formatTimestamp(d.createdAt),
          };
        })
        .sort((a, b) =>
          a.role === 'OWNER' ? -1 : b.role === 'OWNER' ? 1 : a.fullName.localeCompare(b.fullName)
        );
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped);
      }
    }
  );
}

export async function fetchDashboardSummaryAdmin(): Promise<{
  summary: DashboardSummary;
  categories: TestCategory[];
}> {
  const todayStr = new Date().toISOString().split('T')[0];
  const [appointments, categories] = await Promise.all([
    fetchAppointmentsAdmin({}),
    fetchAllTestCategoriesAdmin(),
  ]);

  let pendingCount = 0;
  let confirmedCount = 0;
  let completedCount = 0;
  let cancelledCount = 0;
  let todayCount = 0;

  for (const a of appointments) {
    if (a.status === 'PENDING') pendingCount++;
    else if (a.status === 'CONFIRMED') confirmedCount++;
    else if (a.status === 'COMPLETED') completedCount++;
    else if (a.status === 'CANCELLED') cancelledCount++;
    if (a.appointmentDate === todayStr) todayCount++;
  }

  return {
    categories,
    summary: {
      totalAppointments: appointments.length,
      pendingCount,
      confirmedCount,
      completedCount,
      cancelledCount,
      todayCount,
      activeCategoriesCount: categories.filter((c) => c.active).length,
      recentAppointments: appointments.slice(0, 8),
    },
  };
}

export async function updateAppointmentStatusAdmin(
  appointmentId: string,
  status: AppointmentStatus,
  adminEmail: string,
  adminNotes?: string
): Promise<void> {
  const path = `appointments/${appointmentId}`;
  const actorEmail = (auth.currentUser?.email || adminEmail).trim().toLowerCase();
  const updatePayload: Record<string, unknown> = {
    status,
    updatedByEmail: actorEmail,
    updatedAt: serverTimestamp(),
  };
  if (adminNotes !== undefined) {
    updatePayload.adminNotes = adminNotes.trim().slice(0, 500);
  }
  try {
    await updateDoc(doc(db, 'appointments', appointmentId), updatePayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function attachReportToAppointmentAdmin(
  appointmentId: string,
  report: {
    reportKey: string;
    originalName: string;
    contentType: string;
    sizeBytes: number;
  },
  adminEmail: string
): Promise<void> {
  const reportKey = String(report.reportKey ?? '').trim();
  const reportOriginalName = String(report.originalName ?? 'diagnostic-report').trim().slice(0, 180);
  const reportContentType = String(report.contentType ?? '').trim().toLowerCase();
  const reportSizeBytes = Math.floor(Number(report.sizeBytes ?? 0));

  if (
    !REPORT_KEY_REGEX.test(reportKey) ||
    !reportKey ||
    !ALLOWED_REPORT_CONTENT_TYPES.has(reportContentType) ||
    reportSizeBytes <= 0 ||
    reportSizeBytes > MAX_REPORT_BYTES
  ) {
    throw new Error('Attached report metadata failed validation.');
  }

  const path = `appointments/${appointmentId}`;
  const actorEmail = (auth.currentUser?.email || adminEmail).trim().toLowerCase();
  try {
    await updateDoc(doc(db, 'appointments', appointmentId), {
      hasReport: true,
      reportKey,
      reportOriginalName,
      reportContentType,
      reportSizeBytes,
      updatedByEmail: actorEmail,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeReportFromAppointmentAdmin(
  appointmentId: string,
  adminEmail: string
): Promise<void> {
  const path = `appointments/${appointmentId}`;
  const actorEmail = (auth.currentUser?.email || adminEmail).trim().toLowerCase();
  try {
    await updateDoc(doc(db, 'appointments', appointmentId), {
      hasReport: false,
      reportKey: '',
      reportOriginalName: '',
      reportContentType: '',
      reportSizeBytes: 0,
      updatedByEmail: actorEmail,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteAppointmentAdmin(appointmentId: string): Promise<void> {
  const path = `appointments/${appointmentId}`;
  try {
    await deleteDoc(doc(db, 'appointments', appointmentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function bulkDeleteAppointmentsAdmin(appointmentIds: string[]): Promise<number> {
  const uniqueIds = Array.from(new Set(appointmentIds.filter(Boolean))).slice(0, 100);
  if (uniqueIds.length === 0) return 0;
  const batch = writeBatch(db);
  for (const id of uniqueIds) {
    batch.delete(doc(db, 'appointments', id));
  }
  try {
    await batch.commit();
    return uniqueIds.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'appointments_bulk_delete');
  }
}

export async function saveBusinessSettingsAdmin(
  input: BusinessSettings
): Promise<BusinessSettings> {
  const businessName = input.businessName.trim().slice(0, 160);
  const address = input.address.trim().slice(0, 300);
  const phonePrimary = input.phonePrimary.trim().slice(0, 30);
  const phoneSecondary = input.phoneSecondary.trim().slice(0, 30);
  const email = input.email.trim().slice(0, 160);
  const weekdayHours = input.weekdayHours.trim().slice(0, 120);
  const saturdayHours = input.saturdayHours.trim().slice(0, 120);
  const sundayHours = input.sundayHours.trim().slice(0, 120);
  const homeCollectionHours = input.homeCollectionHours.trim().slice(0, 120);
  const emergencyNotice = input.emergencyNotice.trim().slice(0, 300);

  if (businessName.length < 2 || address.length < 5 || phonePrimary.length < 6 || !EMAIL_REGEX.test(email)) {
    throw new Error('Business name, address, primary phone, and valid email are required.');
  }

  const path = 'business_settings/main';
  const ref = doc(db, 'business_settings', 'main');
  const fields = {
    businessName,
    address,
    phonePrimary,
    phoneSecondary,
    email,
    weekdayHours: weekdayHours || DEFAULT_BUSINESS_SETTINGS.weekdayHours,
    saturdayHours: saturdayHours || DEFAULT_BUSINESS_SETTINGS.saturdayHours,
    sundayHours: sundayHours || DEFAULT_BUSINESS_SETTINGS.sundayHours,
    homeCollectionHours: homeCollectionHours || DEFAULT_BUSINESS_SETTINGS.homeCollectionHours,
    emergencyNotice,
    updatedAt: serverTimestamp(),
  };

  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, fields);
    } else {
      await setDoc(ref, fields);
    }
    return {
      id: 'main',
      businessName,
      address,
      phonePrimary,
      phoneSecondary,
      email,
      weekdayHours: fields.weekdayHours,
      saturdayHours: fields.saturdayHours,
      sundayHours: fields.sundayHours,
      homeCollectionHours: fields.homeCollectionHours,
      emergencyNotice,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchStaffAdminsOwner(): Promise<AdminUser[]> {
  const path = 'admins';
  try {
    const snap = await getDocs(query(collection(db, path), limit(100)));
    return snap.docs
      .map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          email: String(d.email ?? ''),
          fullName: String(d.fullName ?? ''),
          role: (d.role === 'OWNER' ? 'OWNER' : 'ADMIN') as AdminRole,
          active: Boolean(d.active),
          createdAt: formatTimestamp(d.createdAt),
        };
      })
      .sort((a, b) => (a.role === 'OWNER' ? -1 : b.role === 'OWNER' ? 1 : a.fullName.localeCompare(b.fullName)));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function authorizeStaffAdminOwner(fullNameRaw: string, emailRaw: string): Promise<void> {
  const fullName = fullNameRaw.trim().slice(0, 120);
  const email = emailRaw.trim().toLowerCase().slice(0, 160);

  if (fullName.length < 2) {
    throw new Error('Staff full name must be at least 2 characters.');
  }
  if (!EMAIL_REGEX.test(email)) {
    throw new Error('A valid Google account email address is required.');
  }

  const docId = adminDocId(email);
  const path = `admins/${docId}`;
  const ref = doc(db, 'admins', docId);

  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      const d = existing.data();
      if (d.role === 'OWNER') {
        throw new Error('This email is already the center owner account.');
      }
      if (d.active === true) {
        throw new Error('This email is already an active administrator.');
      }
      await updateDoc(ref, {
        fullName,
        active: true,
        updatedAt: serverTimestamp(),
      });
      return;
    }

    await setDoc(ref, {
      email,
      fullName,
      role: 'ADMIN',
      active: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    if (error instanceof Error && error.message.includes('already')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deactivateStaffAdminOwner(adminId: string): Promise<void> {
  const path = `admins/${adminId}`;
  try {
    await updateDoc(doc(db, 'admins', adminId), {
      active: false,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
