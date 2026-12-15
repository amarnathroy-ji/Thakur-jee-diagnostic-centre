export type AppointmentStatus = 'PENDING' | 'CONFIRMED' | 'COMPLETED' | 'CANCELLED';
export type AdminRole = 'OWNER' | 'ADMIN';
export type CollectionType = 'CENTER_VISIT' | 'HOME_COLLECTION';

export interface TestCategory {
  id: string;
  name: string;
  department: string;
  description: string;
  sampleType: string;
  reportTurnaround: string;
  preparationNote: string;
  active: boolean;
  displayOrder: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface ReportAiAnalysisResult {
  matchedCategoryIds: string[];
  detectedTests: string[];
  extractedPatientName: string;
  clinicalNotes: string;
  summary: string;
}

export interface Appointment {
  id: string;
  bookingReference: string;
  patientUid: string;
  patientName: string;
  mobileNumber: string;
  email: string;
  testCategoryId: string;
  testCategoryName: string;
  selectedCategoryIds: string[];
  selectedCategoryNames: string[];
  aiDetectedTests: string[];
  department: string;
  appointmentDate: string;
  preferredTime: string;
  collectionType: CollectionType;
  homeCollectionAddress: string;
  homeCollectionCoords: string;
  message: string;
  hasReport: boolean;
  reportKey: string;
  reportOriginalName: string;
  reportContentType: string;
  reportSizeBytes: number;
  status: AppointmentStatus;
  adminNotes: string;
  updatedByEmail: string;
  createdAt: string;
  updatedAt: string;
}

export interface BusinessSettings {
  id: string;
  businessName: string;
  address: string;
  phonePrimary: string;
  phoneSecondary: string;
  email: string;
  weekdayHours: string;
  saturdayHours: string;
  sundayHours: string;
  homeCollectionHours: string;
  emergencyNotice: string;
}

export interface AdminUser {
  id: string;
  email: string;
  fullName: string;
  role: AdminRole;
  active: boolean;
  createdAt?: string;
}

export interface DashboardSummary {
  totalAppointments: number;
  pendingCount: number;
  confirmedCount: number;
  completedCount: number;
  cancelledCount: number;
  todayCount: number;
  activeCategoriesCount: number;
  recentAppointments: Appointment[];
}
