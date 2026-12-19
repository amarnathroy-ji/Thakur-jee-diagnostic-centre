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
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M20.52 3.48A11.82 11.82 0 0 0 12.06 0C5.49 0 .14 5.34.14 11.91c0 2.1.55 4.15 1.6 5.95L0 24l6.33-1.66a11.86 11.86 0 0 0 5.73 1.46h.01c6.57 0 11.92-5.34 11.92-11.91 0-3.18-1.24-6.17-3.47-8.41ZM12.07 21.8h-.01a9.9 9.9 0 0 1-5.05-1.38l-.36-.21-3.76.99 1-3.66-.24-.38a9.88 9.88 0 0 1-1.51-5.25c0-5.46 4.45-9.9 9.92-9.9 2.65 0 5.14 1.03 7.01 2.91a9.83 9.83 0 0 1 2.9 7c0 5.46-4.45 9.88-9.9 9.88Zm5.43-7.41c-.3-.15-1.76-.87-2.04-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.22 3.08.15.2 2.1 3.21 5.09 4.5.71.31 1.27.49 1.7.63.72.23 1.37.2 1.88.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35Z" />
    </svg>
  );
}

export default function PublicLayout({
  currentPath,
  onNavigate,
  settings,
  currentUser,
  children,
}: PublicLayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const whatsAppUrl = buildWhatsAppUrl(
    settings?.phonePrimary,
    'Hello THAKUR JEE Diagnostic Center & Lab, I would like to inquire about diagnostic tests and home sample collection.'
  );

  const handleLink = (e: React.MouseEvent, path: string) => {
    e.preventDefault();
    setMobileOpen(false);
    onNavigate(path);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAFA] text-[#1C1917]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-stone-200">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-[72px] flex items-center justify-between gap-4 lg:gap-6">
          {/* Zone 1: Single-line Brand Wordmark */}
          <a
            href="/"
            onClick={(e) => handleLink(e, '/')}
            className="flex items-center gap-2 text-[#7A1C33] font-display font-bold text-sm sm:text-[15px] tracking-tight whitespace-nowrap shrink-0"
          >
            <img
              src="/src/assets/images/thakur_jee_logo_icon.png"
              alt="THAKUR JEE Diagnostic Center Logo"
              referrerPolicy="no-referrer"
              className="h-9 sm:h-10 w-auto object-contain shrink-0"
            />
            <span className="hidden sm:inline">THAKUR JEE Diagnostic Center &amp; Lab</span>
            <span className="sm:hidden">THAKUR JEE Lab</span>
          </a>

          {/* Zone 2: 5 Concise Single-Line Navigation Links */}
          <nav className="hidden lg:flex items-center gap-5 xl:gap-6" aria-label="Primary navigation">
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

          {/* Zone 3: Compact WhatsApp + Login Portal + Primary Action */}
          <div className="flex items-center gap-2 shrink-0">
            <a
              href={whatsAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Connect on WhatsApp"
              title="Connect on WhatsApp"
              className="inline-flex items-center justify-center gap-1.5 h-9 px-2.5 text-xs font-semibold text-white bg-[#128C7E] hover:bg-[#0D6E63] rounded-md transition-colors duration-150 whitespace-nowrap shrink-0"
            >
              <WhatsAppIcon className="w-4 h-4 shrink-0" />
              <span className="hidden xl:inline">WhatsApp</span>
            </a>
            <a
              href="/login"
              onClick={(e) => handleLink(e, '/login')}
              className={`hidden sm:inline-flex items-center justify-center gap-1.5 h-9 px-3 text-sm font-semibold rounded-md border transition-colors duration-150 whitespace-nowrap shrink-0 ${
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
              className="hidden sm:inline-flex items-center justify-center h-9 px-3.5 text-sm font-semibold text-white bg-[#D96B27] hover:bg-[#B8551B] rounded-md transition-colors duration-150 whitespace-nowrap shrink-0"
            >
              Book Appointment
            </a>
            <button
              type="button"
              onClick={() => setMobileOpen((o) => !o)}
              aria-label="Toggle navigation menu"
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-md border border-stone-200 text-stone-700 hover:border-[#7A1C33] hover:text-[#7A1C33]"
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
                href={whatsAppUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#128C7E] hover:bg-[#0D6E63] rounded-md"
              >
                <WhatsAppIcon className="w-4 h-4 shrink-0" />
                WhatsApp Direct
              </a>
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
          <div className="grid grid-cols-1 md:grid-cols-3 gap-10 pb-10 border-b border-stone-800">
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
                <li>
                  <a href="/contact" onClick={(e) => handleLink(e, '/contact')} className="hover:text-white transition-colors">
                    Contact Us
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
