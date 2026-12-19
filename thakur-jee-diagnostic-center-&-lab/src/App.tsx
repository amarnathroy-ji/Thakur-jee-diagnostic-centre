import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import PublicLayout from './components/PublicLayout';
import type { DetectedLocation } from './components/LocationDetectorMap';
import AdminPortal from './pages/AdminPortal';
import LoginPortalPage from './pages/LoginPortalPage';
import {
  AboutPage,
  BookAppointmentPage,
  ContactPage,
  HomePage,
  ServicesPage,
  TestCategoriesPage,
} from './pages/PublicPages';
import { auth } from './lib/firebase';
import {
  DEFAULT_BUSINESS_SETTINGS,
  DEFAULT_TEST_CATEGORIES,
  fetchActiveTestCategories,
  fetchPublicSettings,
} from './lib/firestoreService';
import type { BusinessSettings, TestCategory } from './types';

function normalizePath(pathname: string): string {
  const cleaned = pathname.replace(/\/+$/, '') || '/';
  return cleaned;
}

export default function App() {
  const [path, setPath] = useState<string>(() => normalizePath(window.location.pathname));
  const [presetCategoryId, setPresetCategoryId] = useState<string | null>(null);
  const [presetHomeLocation, setPresetHomeLocation] = useState<DetectedLocation | null>(null);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);
  const [categories, setCategories] = useState<TestCategory[]>(() =>
    DEFAULT_TEST_CATEGORIES.map((c) => ({ ...c }))
  );
  const [settings, setSettings] = useState<BusinessSettings>(DEFAULT_BUSINESS_SETTINGS);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const loadPublicData = useCallback(async () => {
    try {
      const [catResult, settingsResult] = await Promise.all([
        fetchActiveTestCategories(),
        fetchPublicSettings(),
      ]);
      setCategories(catResult.categories);
      setSettings(settingsResult.settings);
    } catch {
      // Keep graceful UI defaults if network is temporarily unavailable
    }
  }, []);

  useEffect(() => {
    loadPublicData();
  }, [loadPublicData]);

  useEffect(() => {
    const onQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setPath(normalizePath(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((nextPath: string, categoryId?: string) => {
    const normalized = normalizePath(nextPath);
    if (categoryId !== undefined) {
      setPresetCategoryId(categoryId);
    } else if (normalized !== '/book-appointment') {
      setPresetCategoryId(null);
    }
    if (window.location.pathname !== normalized) {
      window.history.pushState({}, '', normalized);
    }
    setPath(normalized);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const quotaBanner = mapsQuotaExceeded ? (
    <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
      <span>
        Google Maps Platform quota reached. If you are the app owner, visit{' '}
        <a
          href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
          target="_blank"
          rel="noopener noreferrer"
          className="underline font-semibold text-amber-950 hover:text-amber-800"
        >
          maps developer site
        </a>{' '}
        for instructions to update your account.
      </span>
    </div>
  ) : null;

  const isAdminHost =
    typeof window !== 'undefined' && window.location.hostname.toLowerCase().startsWith('admin.');

  if (isAdminHost || path.startsWith('/admin')) {
    const adminPath = path.startsWith('/admin') ? path : `/admin${path === '/' ? '/login' : path}`;
    return (
      <>
        {quotaBanner}
        <AdminPortal
          currentPath={adminPath}
          onNavigate={(p) => navigate(p)}
          onPublicDataChanged={loadPublicData}
        />
      </>
    );
  }

  const pageProps = {
    categories,
    settings,
    onNavigate: navigate,
    presetCategoryId,
    presetHomeLocation,
    onSelectHomeLocation: setPresetHomeLocation,
    currentUser,
  };

  let content = <HomePage {...pageProps} />;
  if (path === '/about') content = <AboutPage {...pageProps} />;
  else if (path === '/services') content = <ServicesPage {...pageProps} />;
  else if (path === '/test-categories') content = <TestCategoriesPage {...pageProps} />;
  else if (path === '/book-appointment') content = <BookAppointmentPage {...pageProps} />;
  else if (path === '/contact') content = <ContactPage {...pageProps} />;
  else if (path === '/login' || path === '/portal') {
    content = (
      <LoginPortalPage
        currentUser={currentUser}
        authReady={authReady}
        onNavigate={(p) => navigate(p)}
      />
    );
  }

  return (
    <>
      {quotaBanner}
      <PublicLayout
        currentPath={path}
        onNavigate={(p) => navigate(p)}
        settings={settings}
        currentUser={currentUser}
      >
        {content}
      </PublicLayout>
    </>
  );
}
