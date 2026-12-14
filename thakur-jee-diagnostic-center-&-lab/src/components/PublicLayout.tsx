import React, { useState } from 'react';
import type { User } from 'firebase/auth';
import { LogIn, Menu, UserCheck, X } from 'lucide-react';
import type { BusinessSettings } from '../types';

interface PublicLayoutProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  settings: BusinessSettings | null;
  currentUser?: User | null;
  children: React.ReactNode;
}

const NAV_ITEMS = [
  { label: 'Home', path: '/' },
  { label: 'About Us', path: '/about' },
  { label: 'Services', path: '/services' },
  { label: 'Test Categories', path: '/test-categories' },
  { label: 'Contact Us', path: '/contact' },
];

export default function PublicLayout({
  currentPath,
  onNavigate,
  settings,
  currentUser,
  children,
}: PublicLayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLink = (e: React.MouseEvent, path: string) => {
    e.preventDefault();
    setMobileOpen(false);
    onNavigate(path);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAFA] text-[#1C1917]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-stone-200">
        <div className="max-w-[1200px] mx-auto px-6 h-[72px] flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <a
            href="/"
            onClick={(e) => handleLink(e, '/')}
            className="flex items-center gap-2.5 text-[#7A1C33] font-display font-bold text-[15px] sm:text-base tracking-tight whitespace-nowrap shrink-0"
          >
            <img
              src="/src/assets/images/thakur_jee_logo_icon.png"
              alt="THAKUR JEE Diagnostic Center Logo"
              referrerPolicy="no-referrer"
              className="h-10 w-auto object-contain shrink-0"
            />
            <span>THAKUR JEE Diagnostic Center &amp; Lab</span>
          </a>

          {/* Zone 2: 5 Concise Single-Line Navigation Links */}
          <nav className="hidden lg:flex items-center gap-7" aria-label="Primary navigation">
            {NAV_ITEMS.map((item) => {
              const active = currentPath === item.path;
              return (
                <a
                  key={item.path}
                  href={item.path}
                  onClick={(e) => handleLink(e, item.path)}
                  className={`text-sm font-medium whitespace-nowrap shrink-0 pb-1 border-b-2 transition-colors duration-150 ${
                    active
                      ? 'text-[#7A1C33] border-[#7A1C33]'
                      : 'text-stone-600 border-transparent hover:text-[#7A1C33]'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          {/* Zone 3: Login Portal + Primary Action */}
          <div className="flex items-center gap-2.5 shrink-0">
            <a
              href="/login"
              onClick={(e) => handleLink(e, '/login')}
              className={`hidden sm:inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-sm font-semibold rounded-md border transition-colors duration-150 whitespace-nowrap shrink-0 ${
                currentPath === '/login' || currentPath === '/portal'
                  ? 'border-[#7A1C33] text-[#7A1C33] bg-[#7A1C33]/5'
                  : 'border-stone-300 text-stone-700 bg-white hover:border-[#7A1C33] hover:text-[#7A1C33]'
              }`}
            >
              {currentUser ? <UserCheck className="w-4 h-4" /> : <LogIn className="w-4 h-4" />}
              {currentUser ? 'My Account' : 'Login'}
            </a>
            <a
              href="/book-appointment"
              onClick={(e) => handleLink(e, '/book-appointment')}
              className="hidden sm:inline-flex items-center justify-center px-4 py-2.5 text-sm font-semibold text-white bg-[#D96B27] hover:bg-[#B8551B] rounded-md transition-colors duration-150 whitespace-nowrap shrink-0"
            >
              Book Appointment
            </a>
            <button
              type="button"
              onClick={() => setMobileOpen((o) => !o)}
              aria-label="Toggle navigation menu"
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-md border border-stone-200 text-stone-700 hover:border-[#7A1C33] hover:text-[#7A1C33]"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="lg:hidden bg-white border-t border-stone-200 px-6 py-4 space-y-2">
            {NAV_ITEMS.map((item) => (
              <a
                key={item.path}
                href={item.path}
                onClick={(e) => handleLink(e, item.path)}
                className={`block py-2 text-sm font-medium ${
                  currentPath === item.path ? 'text-[#7A1C33]' : 'text-stone-700'
                }`}
              >
                {item.label}
              </a>
            ))}
            <div className="pt-2 flex flex-col gap-2">
              <a
                href="/login"
                onClick={(e) => handleLink(e, '/login')}
                className="block w-full text-center px-4 py-2.5 text-sm font-semibold text-[#7A1C33] border border-[#7A1C33] rounded-md"
              >
                {currentUser ? 'My Account' : 'Login'}
              </a>
              <a
                href="/book-appointment"
                onClick={(e) => handleLink(e, '/book-appointment')}
                className="block w-full text-center px-4 py-2.5 text-sm font-semibold text-white bg-[#D96B27] rounded-md"
              >
                Book Appointment
              </a>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      {/* Quiet, Structured Footer */}
      <footer className="bg-[#1C1917] text-stone-300 border-t border-stone-800">
        <div className="max-w-[1200px] mx-auto px-6 py-14">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10 pb-10 border-b border-stone-800">
            <div className="space-y-3">
              <div className="flex items-center gap-2.5">
                <img
                  src="/src/assets/images/thakur_jee_logo_icon.png"
                  alt="THAKUR JEE Logo"
                  referrerPolicy="no-referrer"
                  className="h-9 w-auto rounded-md object-contain bg-white px-2 py-1"
                />
                <span className="font-display font-bold text-white text-sm">
                  {settings?.businessName ?? 'THAKUR JEE Diagnostic Center & Lab'}
                </span>
              </div>
              <p className="text-sm text-stone-400 leading-relaxed">
                {settings?.address ?? '6VPF+M44, NH 33, Bhaunathpur, Bihar 812004, India'}
              </p>
              <p className="text-sm text-stone-300 font-mono-tabular">
                {settings?.phonePrimary ?? '+91 94310 00000'}
              </p>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-white mb-4">Patient Information</h3>
              <ul className="space-y-2.5 text-sm text-stone-400">
                <li>
                  <a href="/" onClick={(e) => handleLink(e, '/')} className="hover:text-white transition-colors">
                    Home
                  </a>
                </li>
                <li>
                  <a href="/about" onClick={(e) => handleLink(e, '/about')} className="hover:text-white transition-colors">
                    About Us
                  </a>
                </li>
                <li>
                  <a href="/services" onClick={(e) => handleLink(e, '/services')} className="hover:text-white transition-colors">
                    Diagnostic Services
                  </a>
                </li>
                <li>
                  <a href="/test-categories" onClick={(e) => handleLink(e, '/test-categories')} className="hover:text-white transition-colors">
                    Test Categories
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-white mb-4">Appointments &amp; Access</h3>
              <ul className="space-y-2.5 text-sm text-stone-400">
                <li>
                  <a href="/book-appointment" onClick={(e) => handleLink(e, '/book-appointment')} className="hover:text-white transition-colors">
                    Book Appointment
                  </a>
                </li>
                <li>
                  <a href="/contact" onClick={(e) => handleLink(e, '/contact')} className="hover:text-white transition-colors">
                    Contact &amp; Directions
                  </a>
                </li>
                <li>
                  <a href="/login" onClick={(e) => handleLink(e, '/login')} className="hover:text-white transition-colors">
                    Login / Sign Up
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-white mb-4">Working Hours</h3>
              <div className="space-y-2 text-sm text-stone-400">
                <p>{settings?.weekdayHours ?? 'Monday – Friday: 7:00 AM – 8:00 PM'}</p>
                <p>{settings?.saturdayHours ?? 'Saturday: 7:00 AM – 7:00 PM'}</p>
                <p>{settings?.sundayHours ?? 'Sunday: 7:30 AM – 2:00 PM'}</p>
                <p className="text-[#4ADE80] pt-1">
                  {settings?.homeCollectionHours ?? 'Daily Home Sample Collection: 6:30 AM – 11:30 AM'}
                </p>
              </div>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-stone-400">
            <span>&copy; {new Date().getFullYear()} THAKUR JEE Diagnostic Center &amp; Lab. All rights reserved.</span>
            <span>6VPF+M44, NH 33, Bhaunathpur, Bihar 812004, India</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
