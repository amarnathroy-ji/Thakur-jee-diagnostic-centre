import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  FileText,
  Home,
  Loader2,
  MapPin,
  RotateCcw,
  Search,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import LocationDetectorMap, { type DetectedLocation } from '../components/LocationDetectorMap';
import { authFetch } from '../lib/firebase';
import {
  createPublicAppointment,
  formatFriendlyFirestoreError,
} from '../lib/firestoreService';
import type {
  Appointment,
  BusinessSettings,
  CollectionType,
  ReportAiAnalysisResult,
  TestCategory,
} from '../types';

function buildWhatsAppUrl(phoneRaw?: string, text?: string): string {
  const digitsOnly = (phoneRaw || '+919431000000').replace(/[^0-9]/g, '');
  const normalized =
    digitsOnly.length === 10
      ? `91${digitsOnly}`
      : digitsOnly.length >= 11
      ? digitsOnly
      : '919431000000';
  const query = text ? `?text=${encodeURIComponent(text)}` : '';
  return `https://wa.me/${normalized}${query}`;
}

function WhatsAppIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M20.52 3.48A11.82 11.82 0 0 0 12.06 0C5.49 0 .14 5.34.14 11.91c0 2.1.55 4.15 1.6 5.95L0 24l6.33-1.66a11.86 11.86 0 0 0 5.73 1.46h.01c6.57 0 11.92-5.34 11.92-11.91 0-3.18-1.24-6.17-3.47-8.41ZM12.07 21.8h-.01a9.9 9.9 0 0 1-5.05-1.38l-.36-.21-3.76.99 1-3.66-.24-.38a9.88 9.88 0 0 1-1.51-5.25c0-5.46 4.45-9.9 9.92-9.9 2.65 0 5.14 1.03 7.01 2.91a9.83 9.83 0 0 1 2.9 7c0 5.46-4.45 9.88-9.9 9.88Zm5.43-7.41c-.3-.15-1.76-.87-2.04-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.22 3.08.15.2 2.1 3.21 5.09 4.5.71.31 1.27.49 1.7.63.72.23 1.37.2 1.88.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35Z" />
    </svg>
  );
}

const HERO_IMAGE = '/src/assets/images/hero_thakur_jee_1797278860226.jpg';
const PATHOLOGY_IMAGE = '/src/assets/images/pathology_biochemistry_1797272620342.jpg';
const IMAGING_IMAGE = '/src/assets/images/imaging_ultrasound_suite_1797272620371.jpg';
const COLLECTION_IMAGE = '/src/assets/images/sample_collection_lounge_1797272620978.jpg';

const TIME_SLOTS = [
  '07:00 AM – 08:30 AM',
  '08:30 AM – 10:00 AM',
  '10:00 AM – 12:00 PM',
  '12:00 PM – 02:00 PM',
  '04:00 PM – 06:00 PM',
  '06:00 PM – 07:30 PM',
];

function MediaFrame({ src, alt, className = '' }: { src: string; alt: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  return (
    <div className={`relative overflow-hidden rounded-xl border border-stone-200 bg-stone-100 ${className}`}>
      {!failed ? (
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <div className="w-full h-full min-h-[260px] flex items-center justify-center p-6 bg-gradient-to-br from-[#7A1C33]/10 to-[#1B6B4A]/10 text-center">
          <span className="text-sm font-medium text-stone-600">{alt}</span>
        </div>
      )}
    </div>
  );
}

interface PageProps {
  categories: TestCategory[];
  settings: BusinessSettings | null;
  onNavigate: (path: string, presetCategoryId?: string) => void;
  presetCategoryId?: string | null;
  presetHomeLocation?: DetectedLocation | null;
  onSelectHomeLocation?: (loc: DetectedLocation | null) => void;
  currentUser?: User | null;
}

export function HomePage({
  categories,
  settings,
  onNavigate,
}: PageProps) {
  const heroWhatsAppUrl = buildWhatsAppUrl(
    settings?.phonePrimary,
    'Hello THAKUR JEE Diagnostic Center & Lab, I would like to inquire about diagnostic tests and home sample collection.'
  );

  return (
    <>
      {/* Balanced 2-Column Hero */}
      <section className="max-w-[1200px] mx-auto px-6 pt-12 pb-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center py-2">
            <p className="text-sm font-medium text-[#1B6B4A] mb-3">
              Pathology · Biochemistry · Microbiology · ECG &amp; Imaging · Bhaunathpur, Bihar
            </p>
            <h1 className="font-display font-extrabold text-[clamp(2.25rem,3.8vw,3.35rem)] leading-[1.12] tracking-tight text-[#1C1917] mb-5">
              Accurate diagnostics built on clinical precision and patient care.
            </h1>
            <p className="text-base text-stone-600 leading-relaxed max-w-[58ch] mb-8">
              THAKUR JEE Diagnostic Center &amp; Lab delivers standardized blood testing, biochemistry panels,
              hormonal assays, microbiology, and diagnostic imaging along NH 33 in Bhaunathpur with verified same-day reporting.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('/book-appointment')}
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#7A1C33] hover:bg-[#5B1224] rounded-md transition-colors duration-150 whitespace-nowrap cursor-pointer"
              >
                Schedule an Appointment
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/test-categories')}
                className="inline-flex items-center px-5 py-3 text-sm font-semibold text-stone-800 bg-white border border-stone-300 hover:border-[#7A1C33] hover:text-[#7A1C33] rounded-md transition-colors duration-150 whitespace-nowrap cursor-pointer"
              >
                Explore Test Categories
              </button>
              <a
                href={heroWhatsAppUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#128C7E] hover:bg-[#0D6E63] rounded-md transition-colors duration-150 whitespace-nowrap"
              >
                <WhatsAppIcon className="w-4 h-4 shrink-0" />
                WhatsApp Direct
              </a>
            </div>
          </div>

          <div className="lg:col-span-6">
            <MediaFrame
              src={HERO_IMAGE}
              alt="THAKUR JEE Diagnostic Center reception and automated pathology laboratory"
              className="h-full min-h-[320px] lg:min-h-[420px]"
            />
          </div>
        </div>

        {/* Full-Width 4-Column Clinic Proof Strip */}
        <div className="mt-12 pt-8 border-t border-stone-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <div>
            <p className="font-display font-bold text-lg text-[#7A1C33]">Same-Day Reporting</p>
            <p className="text-sm text-stone-600 mt-1">Verified clinical reports for routine hematology and biochemistry panels.</p>
          </div>
          <div>
            <p className="font-display font-bold text-lg text-[#1B6B4A]">Calibrated Analyzers</p>
            <p className="text-sm text-stone-600 mt-1">Daily internal quality control checks before processing patient samples.</p>
          </div>
          <div>
            <p className="font-display font-bold text-lg text-[#7A1C33]">Home Collection</p>
            <p className="text-sm text-stone-600 mt-1">
              {settings?.homeCollectionHours ?? 'Daily Home Sample Collection: 6:30 AM – 11:30 AM'}
            </p>
          </div>
          <div>
            <p className="font-display font-bold text-lg text-[#1B6B4A]">NH 33, Bhaunathpur</p>
            <p className="text-sm text-stone-600 mt-1">Ground-floor center with sterile phlebotomy and senior-friendly seating.</p>
          </div>
        </div>
      </section>

      {/* Featured Diagnostic Categories (Zero Prices) */}
      <section className="bg-white border-y border-stone-200 py-16">
        <div className="max-w-[1200px] mx-auto px-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-sm font-medium text-[#1B6B4A] mb-2">Diagnostic Departments</p>
              <h2 className="font-display font-bold text-3xl text-[#1C1917]">
                Comprehensive testing under one roof
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/test-categories')}
              className="text-sm font-semibold text-[#7A1C33] hover:text-[#5B1224] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              View all categories
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {categories.slice(0, 6).map((cat) => (
              <article
                key={cat.id}
                className="bg-[#FAFAFA] border border-stone-200 rounded-xl p-6 flex flex-col justify-between hover:border-[#7A1C33]/40 transition-colors duration-150"
              >
                <div>
                  <p className="text-xs text-stone-500 mb-2">
                    {cat.department} <span aria-hidden="true">·</span> {cat.sampleType}{' '}
                    <span aria-hidden="true">·</span> {cat.reportTurnaround}
                  </p>
                  <h3 className="font-display font-bold text-lg text-[#1C1917] mb-2">{cat.name}</h3>
                  <p className="text-sm text-stone-600 leading-relaxed mb-5">{cat.description}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('/book-appointment', cat.id)}
                  className="text-sm font-semibold text-[#7A1C33] hover:text-[#5B1224] inline-flex items-center gap-1.5 self-start cursor-pointer"
                >
                  Schedule this category
                  <ArrowRight className="w-4 h-4" />
                </button>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Clinical Workflow & Proof */}
      <section className="max-w-[1200px] mx-auto px-6 py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-sm font-medium text-[#1B6B4A] mb-2">Patient-First Process</p>
            <h2 className="font-display font-bold text-3xl text-[#1C1917] mb-6">
              From sample collection to verified report in three clear steps
            </h2>
            <div className="space-y-6">
              <div className="pb-5 border-b border-stone-200">
                <h3 className="font-display font-semibold text-base text-[#1C1917]">
                  01. Upload Prescription or Select Multiple Tests
                </h3>
                <p className="text-sm text-stone-600 mt-1">
                  Upload your doctor&apos;s prescription or previous report for automatic AI test category selection, or pick multiple diagnostic tests in one booking.
                </p>
              </div>
              <div className="pb-5 border-b border-stone-200">
                <h3 className="font-display font-semibold text-base text-[#1C1917]">
                  02. Hygienic Sample Collection
                </h3>
                <p className="text-sm text-stone-600 mt-1">
                  Single-use sterile vacutainers and barcoded tubes handled by experienced phlebotomists at our NH 33 lounge or your doorstep.
                </p>
              </div>
              <div>
                <h3 className="font-display font-semibold text-base text-[#1C1917]">
                  03. Verified Clinical Reporting
                </h3>
                <p className="text-sm text-stone-600 mt-1">
                  Every result undergoes instrument quality checks and clinical sign-off before release to you and your referring physician.
                </p>
              </div>
            </div>
            <div className="mt-8">
              <button
                type="button"
                onClick={() => onNavigate('/book-appointment')}
                className="px-5 py-3 text-sm font-semibold text-white bg-[#1B6B4A] hover:bg-[#145338] rounded-md transition-colors duration-150 cursor-pointer"
              >
                Book Appointment Now
              </button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <MediaFrame
              src={PATHOLOGY_IMAGE}
              alt="Medical laboratory technologist analyzing clinical biochemistry samples"
              className="h-full min-h-[320px]"
            />
          </div>
        </div>
      </section>
    </>
  );
}

export function AboutPage({ settings, onNavigate }: PageProps) {
  return (
    <div className="max-w-[1200px] mx-auto px-6 py-14">
      <p className="text-sm font-medium text-[#1B6B4A] mb-2">About THAKUR JEE Diagnostic Center &amp; Lab</p>
      <h1 className="font-display font-extrabold text-[clamp(2rem,3.5vw,3rem)] leading-tight text-[#1C1917] max-w-2xl mb-4">
        Dependable clinical testing for families and physicians in Bhaunathpur.
      </h1>
      <p className="text-base text-stone-600 max-w-3xl leading-relaxed mb-12">
        Located along NH 33 in Bhaunathpur, Bihar, THAKUR JEE Diagnostic Center &amp; Lab brings calibrated laboratory automation,
        clean sample handling, and timely reporting closer to patients across the region.
      </p>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch mb-14">
        <div className="lg:col-span-6">
          <MediaFrame
            src={COLLECTION_IMAGE}
            alt="Spotless phlebotomy and patient sample collection lounge"
            className="h-full min-h-[320px]"
          />
        </div>
        <div className="lg:col-span-6 bg-white border border-stone-200 rounded-xl p-8 flex flex-col justify-center space-y-5">
          <h2 className="font-display font-bold text-2xl text-[#1C1917]">Clinical Rigor, Every Day</h2>
          <p className="text-sm text-stone-600 leading-relaxed">
            Accurate diagnosis begins before a specimen ever reaches the analyzer. Each sample at THAKUR JEE Diagnostic Center
            is labeled immediately at collection, processed under controlled temperatures, and validated against daily control standards.
          </p>
          <p className="text-sm text-stone-600 leading-relaxed">
            Our team works directly with local physicians and specialists so patients do not have to travel hours for reliable
            blood profiles, thyroid panels, microbiology cultures, or ECG screening.
          </p>
          <div className="pt-4 border-t border-stone-200 text-sm text-stone-700">
            <span className="font-semibold text-[#7A1C33]">Address: </span>
            {settings?.address ?? '6VPF+M44, NH 33, Bhaunathpur, Bihar 812004, India'}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white border border-stone-200 rounded-xl p-6">
          <h3 className="font-display font-bold text-lg text-[#1C1917] mb-2">01. Sample Integrity</h3>
          <p className="text-sm text-stone-600 leading-relaxed">
            Single-use sterile needles, closed vacuum collection tubes, and strict barcode identification for every patient.
          </p>
        </div>
        <div className="bg-white border border-stone-200 rounded-xl p-6">
          <h3 className="font-display font-bold text-lg text-[#1C1917] mb-2">02. Daily Quality Calibration</h3>
          <p className="text-sm text-stone-600 leading-relaxed">
            Routine control verification across hematology and biochemistry analyzers before patient samples are reported.
          </p>
        </div>
        <div className="bg-white border border-stone-200 rounded-xl p-6">
          <h3 className="font-display font-bold text-lg text-[#1C1917] mb-2">03. Calm Patient Experience</h3>
          <p className="text-sm text-stone-600 leading-relaxed">
            Respectful staff, gentle pediatric and elderly blood draws, and clear preparation guidance ahead of your visit.
          </p>
        </div>
      </div>

      <div className="mt-12 bg-white border border-stone-200 rounded-xl p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div>
          <h2 className="font-display font-bold text-xl text-[#1C1917]">Ready to visit our NH 33 center?</h2>
          <p className="text-sm text-stone-600 mt-1">
            Reserve a convenient morning or afternoon slot online with zero waiting line.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('/book-appointment')}
          className="px-5 py-3 text-sm font-semibold text-white bg-[#7A1C33] hover:bg-[#5B1224] rounded-md whitespace-nowrap cursor-pointer"
        >
          Book Appointment
        </button>
      </div>
    </div>
  );
}

export function ServicesPage({ settings, onNavigate }: PageProps) {
  const pillars = [
    {
      num: '01',
      department: 'Core Laboratory',
      title: 'Automated Pathology & Biochemistry',
      desc: 'Complete blood counts, ESR, liver function (LFT), kidney function (KFT), lipid profile, HbA1c, fasting/PP blood glucose, and serum electrolytes.',
    },
    {
      num: '02',
      department: 'Endocrinology & Nutrition',
      title: 'Thyroid, Hormone & Vitamin Assays',
      desc: 'TSH, Free T3, Free T4, Vitamin D, Vitamin B12, iron & ferritin studies, and maternal/reproductive hormonal evaluations.',
    },
    {
      num: '03',
      department: 'Cardiology & Imaging',
      title: 'Digital 12-Lead ECG & Ultrasound',
      desc: 'Immediate resting ECG assessments alongside abdominal, pelvic, thyroid, and obstetric diagnostic ultrasound imaging.',
    },
    {
      num: '04',
      department: 'Patient Convenience',
      title: 'Morning Home Sample Collection',
      desc: `${settings?.homeCollectionHours ?? 'Daily 6:30 AM – 11:30 AM'}. Trained phlebotomists visit homes across Bhaunathpur and nearby NH 33 neighborhoods.`,
    },
  ];

  return (
    <div className="max-w-[1200px] mx-auto px-6 py-14">
      <p className="text-sm font-medium text-[#1B6B4A] mb-2">Diagnostic Services</p>
      <h1 className="font-display font-extrabold text-[clamp(2rem,3.5vw,3rem)] leading-tight text-[#1C1917] max-w-2xl mb-4">
        Coordinated laboratory and imaging services under medical supervision.
      </h1>
      <p className="text-base text-stone-600 max-w-3xl leading-relaxed mb-12">
        From routine preventive checkups to specialized physician-prescribed investigations, our departments follow standardized
        protocols for accurate results and clear clinical reporting.
      </p>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-14">
        {pillars.map((item) => (
          <article key={item.num} className="bg-white border border-stone-200 rounded-xl p-7">
            <p className="text-xs text-stone-500 mb-2">
              {item.num} <span aria-hidden="true">·</span> {item.department}
            </p>
            <h2 className="font-display font-bold text-xl text-[#1C1917] mb-2">{item.title}</h2>
            <p className="text-sm text-stone-600 leading-relaxed">{item.desc}</p>
          </article>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
        <div className="lg:col-span-6">
          <MediaFrame
            src={IMAGING_IMAGE}
            alt="Diagnostic ultrasound and ECG suite"
            className="h-full min-h-[320px]"
          />
        </div>
        <div className="lg:col-span-6 flex flex-col justify-center">
          <p className="text-sm font-medium text-[#1B6B4A] mb-2">Preparation &amp; Scheduling</p>
          <h2 className="font-display font-bold text-2xl text-[#1C1917] mb-4">
            Not sure how to prepare before your lab visit?
          </h2>
          <p className="text-sm text-stone-600 leading-relaxed mb-6">
            Browse our full directory of diagnostic test categories to check fasting instructions, sample types,
            and expected report turnaround times—or contact our reception desk for assistance with your doctor&apos;s prescription.
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onNavigate('/test-categories')}
              className="px-5 py-2.5 text-sm font-semibold text-stone-800 bg-white border border-stone-300 hover:border-[#7A1C33] hover:text-[#7A1C33] rounded-md cursor-pointer"
            >
              Browse Test Categories
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/book-appointment')}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[#7A1C33] hover:bg-[#5B1224] rounded-md cursor-pointer"
            >
              Schedule Appointment
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

const QUICK_TEST_KEYWORDS = [
  { label: 'CBC', query: 'CBC' },
  { label: 'Thyroid / TSH', query: 'Thyroid' },
  { label: 'Liver (LFT)', query: 'Liver' },
  { label: 'Kidney (KFT)', query: 'Kidney' },
  { label: 'HbA1c / Diabetes', query: 'HbA1c' },
  { label: 'Dengue / Fever', query: 'Dengue' },
  { label: 'ECG', query: 'ECG' },
  { label: 'Ultrasound', query: 'Ultrasound' },
];

export function TestCategoriesPage({ categories, onNavigate }: PageProps) {
  const [search, setSearch] = useState('');
  const [selectedDept, setSelectedDept] = useState('ALL');

  const departments = useMemo(() => {
    const set = new Set(categories.map((c) => c.department));
    return ['ALL', ...Array.from(set)];
  }, [categories]);

  const filtered = useMemo(() => {
    const tokens = search
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);

    return categories.filter((c) => {
      const deptMatch = selectedDept === 'ALL' || c.department === selectedDept;
      if (!deptMatch) return false;
      if (tokens.length === 0) return true;
      const haystack = [
        c.name,
        c.department,
        c.description,
        c.sampleType,
        c.reportTurnaround,
        c.preparationNote,
      ]
        .join(' ')
        .toLowerCase();
      return tokens.every((tok) => haystack.includes(tok));
    });
  }, [categories, search, selectedDept]);

  return (
    <div className="max-w-[1200px] mx-auto px-6 py-14">
      <p className="text-sm font-medium text-[#1B6B4A] mb-2">Diagnostic Directory</p>
      <h1 className="font-display font-extrabold text-[clamp(2rem,3.5vw,3rem)] text-[#1C1917] mb-3">
        Test Categories
      </h1>
      <p className="text-base text-stone-600 max-w-3xl mb-8">
        Search in real time for specific pathology, biochemistry, cardiac, or imaging tests by keyword.
        Review sample requirements and turnaround times, then schedule directly online.
      </p>

      {/* Real-time Search + Quick Keywords + Department Filter Controls */}
      <div className="bg-white border border-stone-200 rounded-xl p-5 mb-8 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search pathology or imaging tests"
              placeholder="Search pathology or imaging tests (e.g., CBC, LFT, Thyroid, HbA1c, ECG, Ultrasound)..."
              className="w-full pl-10 pr-10 py-2.5 text-sm bg-white border border-stone-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7A1C33]/25 focus:border-[#7A1C33]"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-stone-400 hover:text-stone-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <span className="text-xs font-mono-tabular text-stone-500 whitespace-nowrap">
            Showing {filtered.length} of {categories.length} categories
          </span>
        </div>

        {/* Quick Interactive Keyword Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-stone-500 mr-1">Common tests:</span>
          {QUICK_TEST_KEYWORDS.map((item) => {
            const active = search.trim().toLowerCase() === item.query.toLowerCase();
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => setSearch(active ? '' : item.query)}
                className={`px-2.5 py-1 text-xs font-medium rounded border transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#7A1C33] text-white border-[#7A1C33]'
                    : 'bg-[#FAFAFA] text-stone-700 border-stone-200 hover:border-[#7A1C33] hover:text-[#7A1C33]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Department Segmented Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 bg-stone-100 p-1 rounded-lg">
          {departments.map((dept) => (
            <button
              key={dept}
              type="button"
              onClick={() => setSelectedDept(dept)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                selectedDept === dept
                  ? 'bg-white text-[#7A1C33] shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              {dept === 'ALL' ? 'All Departments' : dept}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-stone-200 rounded-xl p-10 text-center">
          <p className="text-sm text-stone-600 mb-4">
            No pathology or imaging test categories matched &ldquo;{search}&rdquo;.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setSelectedDept('ALL');
            }}
            className="px-4 py-2 text-sm font-semibold text-[#7A1C33] border border-stone-300 rounded-md hover:border-[#7A1C33] cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filtered.map((cat) => (
            <article
              key={cat.id}
              className="bg-white border border-stone-200 rounded-xl p-6 flex flex-col justify-between"
            >
              <div>
                <p className="text-xs text-stone-500 mb-2">
                  {cat.department} <span aria-hidden="true">·</span> {cat.sampleType}{' '}
                  <span aria-hidden="true">·</span> {cat.reportTurnaround}
                </p>
                <h2 className="font-display font-bold text-xl text-[#1C1917] mb-2">{cat.name}</h2>
                <p className="text-sm text-stone-600 leading-relaxed mb-3">{cat.description}</p>
                {cat.preparationNote && (
                  <p className="text-xs font-medium text-[#1B6B4A] mb-5">
                    Preparation: {cat.preparationNote}
                  </p>
                )}
              </div>
              <div className="pt-4 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => onNavigate('/book-appointment', cat.id)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-[#7A1C33] bg-white border border-stone-300 hover:border-[#7A1C33] hover:bg-[#7A1C33] hover:text-white rounded-md transition-colors duration-150 cursor-pointer"
                >
                  Schedule Appointment
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

const MAX_REPORT_BYTES = 5 * 1024 * 1024;
const ALLOWED_REPORT_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Could not read the selected report file.'));
    reader.readAsDataURL(file);
  });
}

export function BookAppointmentPage({
  categories,
  settings,
  presetCategoryId,
  presetHomeLocation,
  onSelectHomeLocation,
  currentUser,
  onNavigate,
}: PageProps) {
  const today = new Date().toISOString().split('T')[0];
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [patientName, setPatientName] = useState(() => currentUser?.displayName || '');
  const [mobileNumber, setMobileNumber] = useState('');
  const [email, setEmail] = useState(() => currentUser?.email || '');
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<string[]>(() =>
    presetCategoryId ? [presetCategoryId] : []
  );
  const [appointmentDate, setAppointmentDate] = useState(today);
  const [preferredTime, setPreferredTime] = useState(TIME_SLOTS[0]);
  const [collectionType, setCollectionType] = useState<CollectionType>(() =>
    presetHomeLocation ? 'HOME_COLLECTION' : 'CENTER_VISIT'
  );
  const [homeStreet, setHomeStreet] = useState(
    () => presetHomeLocation?.street || presetHomeLocation?.formattedAddress || ''
  );
  const [homeLandmark, setHomeLandmark] = useState(() => presetHomeLocation?.landmark || '');
  const [homeCity, setHomeCity] = useState(() => presetHomeLocation?.city || 'Bhaunathpur');
  const [homePincode, setHomePincode] = useState(() => presetHomeLocation?.pincode || '');
  const [detectedMapLoc, setDetectedMapLoc] = useState<DetectedLocation | null>(
    presetHomeLocation ?? null
  );
  const [message, setMessage] = useState('');
  const [reportFile, setReportFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);

  // AI Report / Prescription Auto-Detector states
  const [aiAnalyzing, setAiAnalyzing] = useState(false);
  const [aiResult, setAiResult] = useState<ReportAiAnalysisResult | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiMatchedIds, setAiMatchedIds] = useState<string[]>([]);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<Appointment | null>(null);

  useEffect(() => {
    if (!presetCategoryId) return;
    setSelectedCategoryIds((prev) =>
      prev.includes(presetCategoryId) ? prev : [presetCategoryId, ...prev].slice(0, 10)
    );
  }, [presetCategoryId]);

  const selectedCategories = useMemo(
    () =>
      selectedCategoryIds
        .map((id) => categories.find((c) => c.id === id))
        .filter((c): c is TestCategory => Boolean(c)),
    [selectedCategoryIds, categories]
  );

  const toggleCategory = useCallback((catId: string) => {
    setError(null);
    setSelectedCategoryIds((prev) => {
      if (prev.includes(catId)) {
        return prev.filter((id) => id !== catId);
      }
      if (prev.length >= 10) {
        setError('You can select up to 10 test categories in a single appointment.');
        return prev;
      }
      return [...prev, catId];
    });
  }, []);

  const applyDetectedLocation = useCallback(
    (loc: DetectedLocation) => {
      setDetectedMapLoc(loc);
      onSelectHomeLocation?.(loc);
      if (loc.street) {
        setHomeStreet(loc.street);
      } else if (loc.formattedAddress) {
        setHomeStreet(loc.formattedAddress.slice(0, 180));
      }
      if (loc.landmark) setHomeLandmark(loc.landmark);
      if (loc.city) setHomeCity(loc.city);
      if (loc.pincode) setHomePincode(loc.pincode);
    },
    [onSelectHomeLocation]
  );

  useEffect(() => {
    if (!presetHomeLocation) return;
    setCollectionType('HOME_COLLECTION');
    setDetectedMapLoc(presetHomeLocation);
    if (presetHomeLocation.street) {
      setHomeStreet(presetHomeLocation.street);
    } else if (presetHomeLocation.formattedAddress) {
      setHomeStreet(presetHomeLocation.formattedAddress.slice(0, 180));
    }
    if (presetHomeLocation.landmark) setHomeLandmark(presetHomeLocation.landmark);
    if (presetHomeLocation.city) setHomeCity(presetHomeLocation.city);
    if (presetHomeLocation.pincode) setHomePincode(presetHomeLocation.pincode);
  }, [presetHomeLocation?.lat, presetHomeLocation?.lng, presetHomeLocation?.formattedAddress]);

  const analyzeReportWithAi = useCallback(
    async (file: File) => {
      if (categories.length === 0) return;
      setAiAnalyzing(true);
      setAiError(null);
      setAiResult(null);

      try {
        const dataBase64 = await readFileAsBase64(file);
        const res = await authFetch('/api/ai/analyze-report', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contentType: file.type,
            dataBase64,
            categories: categories.map((c) => ({
              id: c.id,
              name: c.name,
              department: c.department,
              description: c.description,
            })),
          }),
        });

        const data = (await res.json().catch(() => ({}))) as Partial<ReportAiAnalysisResult> & {
          error?: string;
        };

        if (!res.ok) {
          setAiError(
            data.error ||
              'Unable to scan this document automatically. You can select your test categories manually below.'
          );
          return;
        }

        const matchedIds = Array.isArray(data.matchedCategoryIds)
          ? data.matchedCategoryIds.filter((id) => categories.some((c) => c.id === id))
          : [];
        const detectedTests = Array.isArray(data.detectedTests) ? data.detectedTests : [];

        const result: ReportAiAnalysisResult = {
          matchedCategoryIds: matchedIds,
          detectedTests,
          extractedPatientName: String(data.extractedPatientName ?? '').trim(),
          clinicalNotes: String(data.clinicalNotes ?? '').trim(),
          summary: String(data.summary ?? '').trim(),
        };

        setAiResult(result);
        setAiMatchedIds(matchedIds);

        if (matchedIds.length > 0) {
          setSelectedCategoryIds((prev) => {
            const merged = Array.from(new Set([...matchedIds, ...prev])).slice(0, 10);
            return merged;
          });
        }

        if (result.extractedPatientName && !patientName.trim()) {
          setPatientName(result.extractedPatientName);
        }

        if (!message.trim() && (detectedTests.length > 0 || result.clinicalNotes)) {
          const noteParts: string[] = [];
          if (detectedTests.length > 0) {
            noteParts.push(`Tests from uploaded report: ${detectedTests.join(', ')}`);
          }
          if (result.clinicalNotes) {
            noteParts.push(result.clinicalNotes);
          }
          setMessage(noteParts.join('. ').slice(0, 600));
        }
      } catch {
        setAiError(
          'Could not reach AI report scanner right now. Your file is still attached—please select test categories manually below.'
        );
      } finally {
        setAiAnalyzing(false);
      }
    },
    [categories, patientName, message]
  );

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFileError(null);
    setAiError(null);
    setAiResult(null);
    setAiMatchedIds([]);
    const file = e.target.files?.[0] ?? null;
    if (!file) {
      setReportFile(null);
      return;
    }
    if (!ALLOWED_REPORT_TYPES.includes(file.type)) {
      setFileError('Only PDF, JPG, PNG, or WebP files are accepted.');
      setReportFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }
    if (file.size > MAX_REPORT_BYTES) {
      setFileError('Attached report must be 5 MB or smaller.');
      setReportFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }
    setReportFile(file);
    void analyzeReportWithAi(file);
  };

  const clearReportFile = () => {
    setReportFile(null);
    setFileError(null);
    setAiResult(null);
    setAiError(null);
    setAiMatchedIds([]);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (selectedCategories.length === 0) {
      setError('Please select at least one diagnostic test category (or upload a report for AI auto-selection).');
      return;
    }

    let homeCollectionAddress = '';
    if (collectionType === 'HOME_COLLECTION') {
      const street = homeStreet.trim();
      const landmark = homeLandmark.trim();
      const city = homeCity.trim();
      const pincode = homePincode.trim();

      if (street.length < 5) {
        setError('Please enter your house/flat number, street, and locality for home collection.');
        return;
      }
      if (city.length < 2) {
        setError('Please enter your city or village name for home collection.');
        return;
      }
      if (!/^[1-9][0-9]{5}$/.test(pincode)) {
        setError('Please enter a valid 6-digit PIN code for home collection.');
        return;
      }
      const addressParts = [street];
      if (landmark) addressParts.push(`Near ${landmark}`);
      addressParts.push(`${city} - ${pincode}`);
      homeCollectionAddress = addressParts.join(', ').slice(0, 350);
    }

    setSubmitting(true);

    try {
      let reportAttachment:
        | { fileName: string; contentType: string; dataBase64: string }
        | undefined;

      if (reportFile) {
        const dataBase64 = await readFileAsBase64(reportFile);
        reportAttachment = {
          fileName: reportFile.name,
          contentType: reportFile.type,
          dataBase64,
        };
      }

      const created = await createPublicAppointment({
        patientName,
        mobileNumber,
        email,
        categories: selectedCategories,
        aiDetectedTests: aiResult?.detectedTests ?? [],
        appointmentDate,
        preferredTime,
        collectionType,
        homeCollectionAddress,
        homeCollectionCoords:
          collectionType === 'HOME_COLLECTION' && detectedMapLoc
            ? `${detectedMapLoc.lat.toFixed(6)},${detectedMapLoc.lng.toFixed(6)}`
            : '',
        message,
        reportAttachment,
      });
      setConfirmation(created);
      clearReportFile();
    } catch (err) {
      setError(formatFriendlyFirestoreError(err, 'Unable to submit appointment request.'));
    } finally {
      setSubmitting(false);
    }
  };

  if (!currentUser) {
    return (
      <div className="max-w-[720px] mx-auto px-6 py-16">
        <div className="bg-white border border-stone-200 rounded-xl p-8 sm:p-10 text-center space-y-5">
          <p className="text-sm font-medium text-[#1B6B4A]">Appointment Scheduling</p>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-[#1C1917]">
            Sign In Required to Book an Appointment
          </h1>
          <p className="text-sm text-stone-600 max-w-md mx-auto leading-relaxed">
            Please sign in or create an account to schedule multiple diagnostic tests, scan reports with AI, and track live confirmation status.
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={() => onNavigate('/login')}
              className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#7A1C33] hover:bg-[#5B1224] rounded-md transition-colors cursor-pointer"
            >
              Sign In / Sign Up
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!currentUser.emailVerified) {
    return (
      <div className="max-w-[720px] mx-auto px-6 py-16">
        <div className="bg-white border border-amber-200 rounded-xl p-8 sm:p-10 text-center space-y-5">
          <p className="text-sm font-medium text-[#D96B27]">Email Verification Required</p>
          <h1 className="font-display font-extrabold text-2xl text-[#1C1917]">
            Verify Your Email Before Booking
          </h1>
          <p className="text-sm text-stone-600 max-w-md mx-auto leading-relaxed">
            Please verify your email address ({currentUser.email}) from your account page to confirm your appointment booking.
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={() => onNavigate('/login')}
              className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#1B6B4A] hover:bg-[#145338] rounded-md transition-colors cursor-pointer"
            >
              Go to My Account
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  const fastingNotes = selectedCategories
    .map((c) => c.preparationNote)
    .filter((note) => Boolean(note) && /fasting|bladder|morning/i.test(note));

  return (
    <div className="max-w-[900px] mx-auto px-6 py-14">
      <p className="text-sm font-medium text-[#1B6B4A] mb-2">Appointment Scheduling</p>
      <h1 className="font-display font-extrabold text-[clamp(2rem,3.5vw,2.75rem)] text-[#1C1917] mb-3">
        Book a Diagnostic Appointment
      </h1>
      <p className="text-base text-stone-600 mb-8">
        Upload your prescription or previous lab report for automatic AI test category selection, or select multiple diagnostic tests directly below.
      </p>

      {confirmation ? (
        <div className="bg-white border border-emerald-200 rounded-xl p-8">
          <div className="flex items-center gap-3 text-[#1B6B4A] mb-3">
            <CheckCircle2 className="w-6 h-6 shrink-0" />
            <span className="text-sm font-semibold">Appointment Booking Confirmed</span>
          </div>
          <h2 className="font-display font-bold text-2xl text-[#1C1917] mb-2">
            Thank you, {confirmation.patientName}. Your appointment request is saved.
          </h2>
          <p className="text-sm text-stone-600 mb-6">
            Please keep your booking reference number ready when visiting the clinic or speaking with our reception desk.
          </p>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-y-4 gap-x-8 py-5 border-y border-stone-200 text-sm mb-6">
            <div>
              <dt className="text-stone-500">Booking Reference</dt>
              <dd className="font-mono-tabular font-semibold text-base text-[#7A1C33] mt-0.5">
                {confirmation.bookingReference}
              </dd>
            </div>
            <div>
              <dt className="text-stone-500">Requested Date &amp; Time</dt>
              <dd className="font-mono-tabular font-medium text-[#1C1917] mt-0.5">
                {confirmation.appointmentDate} · {confirmation.preferredTime}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-stone-500">
                Selected Test {confirmation.selectedCategoryNames.length > 1 ? `Categories (${confirmation.selectedCategoryNames.length})` : 'Category'}
              </dt>
              <dd className="mt-1.5 space-y-1">
                {confirmation.selectedCategoryNames.map((name, idx) => (
                  <div key={`${name}-${idx}`} className="flex items-center gap-2 font-medium text-[#1C1917]">
                    <Check className="w-4 h-4 text-[#1B6B4A] shrink-0" />
                    <span>{name}</span>
                  </div>
                ))}
              </dd>
            </div>
            {confirmation.aiDetectedTests.length > 0 && (
              <div className="sm:col-span-2">
                <dt className="text-stone-500">AI-Detected Tests from Report</dt>
                <dd className="text-xs text-stone-700 mt-1">
                  {confirmation.aiDetectedTests.join(' · ')}
                </dd>
              </div>
            )}
            <div>
              <dt className="text-stone-500">Contact Number</dt>
              <dd className="font-mono-tabular font-medium text-[#1C1917] mt-0.5">
                {confirmation.mobileNumber}
              </dd>
            </div>
            <div>
              <dt className="text-stone-500">Sample Collection Mode</dt>
              <dd className="font-medium text-[#1C1917] mt-0.5">
                {confirmation.collectionType === 'HOME_COLLECTION'
                  ? 'Home Sample Collection'
                  : 'Diagnostic Center Visit'}
              </dd>
            </div>
            {confirmation.collectionType === 'HOME_COLLECTION' && confirmation.homeCollectionAddress && (
              <div className="sm:col-span-2">
                <dt className="text-stone-500">Home Collection Address</dt>
                <dd className="font-medium text-[#1B6B4A] mt-0.5 inline-flex items-start gap-1.5">
                  <MapPin className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{confirmation.homeCollectionAddress}</span>
                </dd>
              </div>
            )}
            {confirmation.hasReport && confirmation.reportOriginalName && (
              <div className="sm:col-span-2">
                <dt className="text-stone-500">Attached Report / Prescription</dt>
                <dd className="font-medium text-[#1B6B4A] mt-0.5 inline-flex items-center gap-1.5">
                  <FileText className="w-4 h-4 shrink-0" />
                  <span>{confirmation.reportOriginalName}</span>
                </dd>
              </div>
            )}
          </dl>

          <div className="flex flex-wrap gap-3">
            {currentUser && (
              <button
                type="button"
                onClick={() => onNavigate('/login')}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-[#1B6B4A] hover:bg-[#145338] rounded-md cursor-pointer"
              >
                View My Appointments
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setConfirmation(null);
                setPatientName(currentUser?.displayName || '');
                setMobileNumber('');
                setEmail(currentUser?.email || '');
                setSelectedCategoryIds([]);
                setCollectionType('CENTER_VISIT');
                setHomeStreet('');
                setHomeLandmark('');
                setHomeCity('Bhaunathpur');
                setHomePincode('');
                setMessage('');
              }}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[#7A1C33] hover:bg-[#5B1224] rounded-md cursor-pointer"
            >
              Book Another Appointment
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="px-5 py-2.5 text-sm font-semibold text-stone-700 bg-white border border-stone-300 hover:border-[#7A1C33] rounded-md cursor-pointer"
            >
              Return Home
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="bg-white border border-stone-200 rounded-xl p-6 sm:p-8 space-y-7">
          {error && (
            <div role="alert" className="p-4 text-sm text-red-800 bg-red-50 border border-red-200 rounded-md">
              {error}
            </div>
          )}

          {/* Step 1: AI Report / Prescription Upload & Auto Category Selector */}
          <div className="bg-[#7A1C33]/[0.03] border border-[#7A1C33]/25 rounded-xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <Sparkles className="w-5 h-5 text-[#7A1C33] shrink-0 mt-0.5" />
                <div>
                  <h2 className="text-sm font-bold text-[#1C1917]">
                    AI Report &amp; Prescription Auto-Select (Optional)
                  </h2>
                  <p className="text-xs text-stone-600 mt-0.5 leading-relaxed">
                    Upload a photo or PDF of your doctor&apos;s prescription or previous lab report—AI will read the tests and automatically select all matching test categories for you.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <input
                  ref={fileInputRef}
                  id="reportFile"
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,.webp"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={aiAnalyzing}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#7A1C33] hover:bg-[#5B1224] disabled:opacity-60 rounded-md whitespace-nowrap cursor-pointer"
                >
                  {aiAnalyzing ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Upload className="w-3.5 h-3.5" />
                  )}
                  {reportFile ? 'Upload Different File' : 'Upload Report / Prescription'}
                </button>
                {reportFile && !aiAnalyzing && (
                  <>
                    <button
                      type="button"
                      onClick={() => void analyzeReportWithAi(reportFile)}
                      className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-semibold text-[#1B6B4A] bg-white border border-[#1B6B4A]/35 hover:border-[#1B6B4A] rounded-md whitespace-nowrap cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Re-Scan
                    </button>
                    <button
                      type="button"
                      onClick={clearReportFile}
                      className="px-2 py-2 text-xs font-semibold text-red-700 hover:underline cursor-pointer"
                    >
                      Remove
                    </button>
                  </>
                )}
              </div>
            </div>

            {reportFile && (
              <div className="flex items-center gap-2 text-xs text-stone-700 bg-white border border-stone-200 rounded-md px-3 py-2">
                <FileText className="w-4 h-4 text-[#1B6B4A] shrink-0" />
                <span className="font-medium text-[#1C1917] truncate">{reportFile.name}</span>
                <span className="font-mono-tabular text-stone-500 shrink-0">
                  ({(reportFile.size / 1024).toFixed(0)} KB)
                </span>
                {aiAnalyzing && (
                  <span className="ml-auto inline-flex items-center gap-1.5 font-medium text-[#7A1C33]">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    AI analyzing tests...
                  </span>
                )}
              </div>
            )}

            {fileError && <p className="text-xs text-red-700">{fileError}</p>}

            {aiError && (
              <div role="alert" className="p-3 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-md">
                {aiError}
              </div>
            )}

            {aiResult && !aiAnalyzing && (
              <div className="bg-white border border-[#1B6B4A]/30 rounded-lg p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold text-[#1B6B4A] inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    {aiResult.matchedCategoryIds.length > 0
                      ? `AI Auto-Selected ${aiResult.matchedCategoryIds.length} Test ${
                          aiResult.matchedCategoryIds.length === 1 ? 'Category' : 'Categories'
                        }`
                      : 'AI Scan Complete — Review & Select Categories Below'}
                  </p>
                  <span className="text-[11px] text-stone-500">
                    You can add or uncheck any category below
                  </span>
                </div>
                {aiResult.summary && (
                  <p className="text-xs text-stone-700 leading-relaxed">{aiResult.summary}</p>
                )}
                {aiResult.detectedTests.length > 0 && (
                  <div className="pt-1">
                    <p className="text-[11px] font-semibold text-stone-500 mb-1.5">
                      Tests identified in uploaded document:
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {aiResult.detectedTests.map((testName, idx) => (
                        <span
                          key={`${testName}-${idx}`}
                          className="px-2 py-0.5 text-xs font-medium text-[#1C1917] bg-stone-100 border border-stone-200 rounded"
                        >
                          {testName}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Step 2: Multi-Test Category Selection Grid */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="block text-sm font-semibold text-stone-800">
                  Select Diagnostic Test Categories *{' '}
                  <span className="font-normal text-stone-500">(Select one or multiple tests)</span>
                </span>
              </div>
              <div className="flex items-center gap-3 text-xs">
                <span className="font-mono-tabular font-semibold text-[#7A1C33]">
                  {selectedCategoryIds.length} selected
                </span>
                {selectedCategoryIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedCategoryIds([])}
                    className="text-stone-500 hover:text-red-700 underline cursor-pointer"
                  >
                    Clear all
                  </button>
                )}
              </div>
            </div>

            {selectedCategories.length > 0 && (
              <div className="flex flex-wrap gap-2 p-3 bg-stone-50 border border-stone-200 rounded-lg">
                {selectedCategories.map((cat) => (
                  <span
                    key={cat.id}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-[#7A1C33] bg-white border border-[#7A1C33]/35 rounded-md"
                  >
                    <span>{cat.name}</span>
                    <button
                      type="button"
                      onClick={() => toggleCategory(cat.id)}
                      aria-label={`Remove ${cat.name}`}
                      className="text-stone-400 hover:text-red-700 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {categories.map((cat) => {
                const isSelected = selectedCategoryIds.includes(cat.id);
                const isAiMatched = aiMatchedIds.includes(cat.id);
                return (
                  <button
                    key={cat.id}
                    type="button"
                    role="checkbox"
                    aria-checked={isSelected}
                    onClick={() => toggleCategory(cat.id)}
                    className={`text-left p-4 rounded-lg border transition-colors cursor-pointer flex items-start gap-3 ${
                      isSelected
                        ? 'border-[#7A1C33] bg-[#7A1C33]/[0.04]'
                        : 'border-stone-200 bg-white hover:border-stone-300'
                    }`}
                  >
                    <span
                      className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                        isSelected
                          ? 'bg-[#7A1C33] border-[#7A1C33] text-white'
                          : 'bg-white border-stone-300'
                      }`}
                    >
                      {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span className="text-sm font-semibold text-[#1C1917] leading-snug">
                          {cat.name}
                        </span>
                      </div>
                      <p className="text-[11px] text-stone-500 mt-0.5">
                        {cat.department} · {cat.sampleType} · {cat.reportTurnaround}
                      </p>
                      {isAiMatched && (
                        <p className="text-[11px] font-semibold text-[#1B6B4A] mt-1 inline-flex items-center gap-1">
                          <Sparkles className="w-3 h-3 shrink-0" />
                          Auto-selected by AI from your report
                        </p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {fastingNotes.length > 0 && (
              <div className="p-3 bg-[#1B6B4A]/[0.05] border border-[#1B6B4A]/25 rounded-md text-xs text-[#1B6B4A]">
                <span className="font-semibold">Preparation Guidance: </span>
                {Array.from(new Set(fastingNotes)).join(' · ')}
              </div>
            )}
          </div>

          {/* Step 3: Patient Details & Schedule */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2 border-t border-stone-200">
            <div>
              <label htmlFor="patientName" className="block text-sm font-semibold text-stone-800 mb-1.5">
                Patient Full Name *
              </label>
              <input
                id="patientName"
                type="text"
                required
                minLength={2}
                maxLength={120}
                value={patientName}
                onChange={(e) => setPatientName(e.target.value)}
                placeholder="Enter patient's full name"
                className="w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7A1C33]/25 focus:border-[#7A1C33]"
              />
            </div>

            <div>
              <label htmlFor="mobileNumber" className="block text-sm font-semibold text-stone-800 mb-1.5">
                Mobile Number *
              </label>
              <input
                id="mobileNumber"
                type="tel"
                required
                value={mobileNumber}
                onChange={(e) => setMobileNumber(e.target.value)}
                placeholder="10-digit Indian mobile number"
                className="w-full px-3.5 py-2.5 text-sm font-mono-tabular border border-stone-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7A1C33]/25 focus:border-[#7A1C33]"
              />
            </div>

            <div>
              <label htmlFor="email" className="block text-sm font-semibold text-stone-800 mb-1.5">
                Email Address (Optional)
              </label>
              <input
                id="email"
                type="email"
                maxLength={160}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="patient@example.com"
                className="w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7A1C33]/25 focus:border-[#7A1C33]"
              />
            </div>

            <div>
              <label htmlFor="appointmentDate" className="block text-sm font-semibold text-stone-800 mb-1.5">
                Appointment Date *
              </label>
              <input
                id="appointmentDate"
                type="date"
                required
                min={today}
                value={appointmentDate}
                onChange={(e) => setAppointmentDate(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm font-mono-tabular border border-stone-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7A1C33]/25 focus:border-[#7A1C33]"
              />
            </div>

            <div className="md:col-span-2">
              <label htmlFor="preferredTime" className="block text-sm font-semibold text-stone-800 mb-1.5">
                Preferred Time Slot *
              </label>
              <select
                id="preferredTime"
                required
                value={preferredTime}
                onChange={(e) => setPreferredTime(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-stone-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7A1C33]/25 focus:border-[#7A1C33]"
              >
                {TIME_SLOTS.map((slot) => (
                  <option key={slot} value={slot}>
                    {slot}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Sample Collection Mode & Home Collection Address Section */}
          <div className="space-y-4">
            <div>
              <span className="block text-sm font-semibold text-stone-800 mb-2">
                Sample Collection Mode *
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setCollectionType('CENTER_VISIT')}
                  aria-pressed={collectionType === 'CENTER_VISIT'}
                  className={`text-left p-4 rounded-lg border transition-colors cursor-pointer ${
                    collectionType === 'CENTER_VISIT'
                      ? 'border-[#7A1C33] bg-[#7A1C33]/[0.04]'
                      : 'border-stone-200 bg-white hover:border-stone-300'
                  }`}
                >
                  <div className="flex items-center gap-2 font-semibold text-sm text-[#1C1917]">
                    <Building2
                      className={`w-4 h-4 shrink-0 ${
                        collectionType === 'CENTER_VISIT' ? 'text-[#7A1C33]' : 'text-stone-400'
                      }`}
                    />
                    <span>Diagnostic Center Visit</span>
                  </div>
                  <p className="text-xs text-stone-600 mt-1">
                    Visit THAKUR JEE Lab at NH 33, Bhaunathpur.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setCollectionType('HOME_COLLECTION')}
                  aria-pressed={collectionType === 'HOME_COLLECTION'}
                  className={`text-left p-4 rounded-lg border transition-colors cursor-pointer ${
                    collectionType === 'HOME_COLLECTION'
                      ? 'border-[#1B6B4A] bg-[#1B6B4A]/[0.05]'
                      : 'border-stone-200 bg-white hover:border-stone-300'
                  }`}
                >
                  <div className="flex items-center gap-2 font-semibold text-sm text-[#1C1917]">
                    <Home
                      className={`w-4 h-4 shrink-0 ${
                        collectionType === 'HOME_COLLECTION' ? 'text-[#1B6B4A]' : 'text-stone-400'
                      }`}
                    />
                    <span>Home Sample Collection</span>
                  </div>
                  <p className="text-xs text-stone-600 mt-1">
                    {settings?.homeCollectionHours ?? 'Daily 6:30 AM – 11:30 AM'} · Detect location on Google Maps &amp; enter doorstep address.
                  </p>
                </button>
              </div>
            </div>

            {collectionType === 'HOME_COLLECTION' && (
              <div className="bg-[#1B6B4A]/[0.03] border border-[#1B6B4A]/30 rounded-lg p-5 space-y-5">
                <div className="flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-[#1B6B4A] shrink-0 mt-0.5" />
                  <div>
                    <h2 className="text-sm font-bold text-[#1C1917]">Home Collection Address &amp; Google Maps Location</h2>
                    <p className="text-xs text-stone-600 mt-0.5">
                      Use Google Maps &ldquo;Detect My Location&rdquo;, search your locality, or drag the pin to auto-fill your residential address below.
                    </p>
                  </div>
                </div>

                {/* Interactive Google Maps Detect My Location Picker */}
                <LocationDetectorMap
                  compact={false}
                  initialLocation={detectedMapLoc}
                  onLocationDetected={applyDetectedLocation}
                  heightClass="h-[340px]"
                />

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-[#1B6B4A]/15">
                  <div className="md:col-span-2">
                    <label htmlFor="homeStreet" className="block text-xs font-semibold text-stone-800 mb-1.5">
                      House / Flat No., Street &amp; Locality *
                    </label>
                    <input
                      id="homeStreet"
                      type="text"
                      required
                      minLength={5}
                      maxLength={180}
                      value={homeStreet}
                      onChange={(e) => setHomeStreet(e.target.value)}
                      placeholder="e.g. House No. 14, Ward 5, Main Road, Bhaunathpur"
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-stone-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#1B6B4A]/25 focus:border-[#1B6B4A]"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label htmlFor="homeLandmark" className="block text-xs font-semibold text-stone-800 mb-1.5">
                      Nearby Landmark (Optional)
                    </label>
                    <input
                      id="homeLandmark"
                      type="text"
                      maxLength={80}
                      value={homeLandmark}
                      onChange={(e) => setHomeLandmark(e.target.value)}
                      placeholder="e.g. Near NH 33 Petrol Pump / Durga Mandir"
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-stone-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#1B6B4A]/25 focus:border-[#1B6B4A]"
                    />
                  </div>

                  <div>
                    <label htmlFor="homeCity" className="block text-xs font-semibold text-stone-800 mb-1.5">
                      City / Village *
                    </label>
                    <input
                      id="homeCity"
                      type="text"
                      required
                      minLength={2}
                      maxLength={60}
                      value={homeCity}
                      onChange={(e) => setHomeCity(e.target.value)}
                      placeholder="e.g. Bhaunathpur"
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-stone-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#1B6B4A]/25 focus:border-[#1B6B4A]"
                    />
                  </div>

                  <div>
                    <label htmlFor="homePincode" className="block text-xs font-semibold text-stone-800 mb-1.5">
                      PIN Code *
                    </label>
                    <input
                      id="homePincode"
                      type="text"
                      inputMode="numeric"
                      required
                      pattern="[1-9][0-9]{5}"
                      maxLength={6}
                      value={homePincode}
                      onChange={(e) => setHomePincode(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))}
                      placeholder="e.g. 812004"
                      className="w-full px-3.5 py-2.5 text-sm font-mono-tabular bg-white border border-stone-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#1B6B4A]/25 focus:border-[#1B6B4A]"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          <div>
            <label htmlFor="message" className="block text-sm font-semibold text-stone-800 mb-1.5">
              Message or Doctor&apos;s Instructions (Optional)
            </label>
            <textarea
              id="message"
              rows={3}
              maxLength={600}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Share fasting status, home sample collection preference, or specific tests noted on your prescription"
              className="w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7A1C33]/25 focus:border-[#7A1C33]"
            />
          </div>

          <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="text-xs text-stone-500">
              Attached reports are visible strictly to authorized diagnostic center staff.
            </p>
            <button
              type="submit"
              disabled={submitting || aiAnalyzing}
              className="px-6 py-3 text-sm font-semibold text-white bg-[#7A1C33] hover:bg-[#5B1224] disabled:opacity-60 rounded-md transition-colors duration-150 whitespace-nowrap cursor-pointer"
            >
              {submitting
                ? 'Submitting Request...'
                : selectedCategoryIds.length > 1
                ? `Submit Appointment (${selectedCategoryIds.length} Tests)`
                : 'Confirm Appointment Request'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

export function ContactPage({ settings, onNavigate }: PageProps) {
  return (
    <div className="max-w-[1200px] mx-auto px-6 py-14">
      <p className="text-sm font-medium text-[#1B6B4A] mb-2">Visit &amp; Contact</p>
      <h1 className="font-display font-extrabold text-[clamp(2rem,3.5vw,3rem)] text-[#1C1917] mb-10">
        Contact THAKUR JEE Diagnostic Center &amp; Lab
      </h1>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-6 bg-white border border-stone-200 rounded-xl p-8 space-y-6">
          <div>
            <h2 className="font-display font-bold text-lg text-[#1C1917] mb-1">Center Address</h2>
            <p className="text-sm text-stone-600 leading-relaxed">
              {settings?.address ?? '6VPF+M44, NH 33, Bhaunathpur, Bihar 812004, India'}
            </p>
          </div>

          <div className="pt-5 border-t border-stone-200">
            <h2 className="font-display font-bold text-lg text-[#1C1917] mb-1">Phone &amp; Email</h2>
            <p className="text-sm text-stone-700 font-mono-tabular">
              Primary: {settings?.phonePrimary ?? '+91 94310 00000'}
            </p>
            {settings?.phoneSecondary && (
              <p className="text-sm text-stone-700 font-mono-tabular mt-1">
                Reception Desk: {settings.phoneSecondary}
              </p>
            )}
            <p className="text-sm text-stone-700 mt-1">
              Email: {settings?.email ?? 'care@thakurjeediagnostic.in'}
            </p>
          </div>

          <div className="pt-5 border-t border-stone-200">
            <h2 className="font-display font-bold text-lg text-[#1C1917] mb-2">Working Hours</h2>
            <div className="space-y-1.5 text-sm text-stone-600">
              <p>{settings?.weekdayHours ?? 'Monday – Friday: 7:00 AM – 8:00 PM'}</p>
              <p>{settings?.saturdayHours ?? 'Saturday: 7:00 AM – 7:00 PM'}</p>
              <p>{settings?.sundayHours ?? 'Sunday: 7:30 AM – 2:00 PM'}</p>
              <p className="text-[#1B6B4A] font-medium pt-1">
                {settings?.homeCollectionHours ?? 'Daily Home Sample Collection: 6:30 AM – 11:30 AM'}
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6 bg-white border border-stone-200 rounded-xl p-8 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <h2 className="font-display font-bold text-xl text-[#1C1917]">
              Finding Us on NH 33, Bhaunathpur
            </h2>
            <p className="text-sm text-stone-600 leading-relaxed">
              Our diagnostic center sits directly along National Highway 33 in Bhaunathpur (PIN 812004, Bihar),
              offering easy access for patients arriving from surrounding villages and Bhagalpur road corridors.
            </p>
            <p className="text-sm text-stone-600 leading-relaxed">
              Ground-floor entrance with dedicated morning fasting sample collection counters from 7:00 AM onwards.
            </p>
            {settings?.emergencyNotice && (
              <div className="p-4 bg-[#7A1C33]/5 border border-[#7A1C33]/20 rounded-md text-sm text-[#7A1C33]">
                {settings.emergencyNotice}
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-stone-200 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onNavigate('/book-appointment')}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[#7A1C33] hover:bg-[#5B1224] rounded-md cursor-pointer"
            >
              Book an Appointment
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/test-categories')}
              className="px-5 py-2.5 text-sm font-semibold text-stone-800 bg-white border border-stone-300 hover:border-[#7A1C33] rounded-md cursor-pointer"
            >
              View Test Categories
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
