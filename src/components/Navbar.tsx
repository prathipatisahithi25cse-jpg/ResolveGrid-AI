import { Menu, X } from 'lucide-react';
import { useState } from 'react';

export type AppRoute = 'home' | 'submit' | 'track' | 'admin';

interface NavbarProps {
  activeRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
}

const NAV_LINKS: Array<{ route: AppRoute; label: string }> = [
  { route: 'home', label: 'Overview' },
  { route: 'submit', label: 'Submit' },
  { route: 'track', label: 'Track' },
  { route: 'admin', label: 'Admin' },
];

export function BrandCrest({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect x="2" y="2" width="32" height="32" rx="4" fill="#184D47" />
      <rect x="5" y="5" width="26" height="26" rx="2" stroke="#F5F1E8" strokeOpacity="0.45" strokeWidth="1" />
      <path d="M10 14H26M10 22H26M14 10V26M22 10V26" stroke="#F5F1E8" strokeWidth="1.5" strokeLinecap="square" />
      <rect x="14" y="14" width="8" height="8" fill="#C4512D" />
      <circle cx="18" cy="18" r="2" fill="#FAF7F0" />
    </svg>
  );
}

export function Navbar({ activeRoute, onNavigate }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (route: AppRoute) => {
    setMobileOpen(false);
    onNavigate(route);
  };

  return (
    <header className="sticky top-0 z-40">
      {/* Slim municipal civic topbar */}
      <div className="bg-[#184D47] text-[#F5F1E8] border-b border-[#123B36]">
        <div className="mx-auto flex h-7 max-w-7xl items-center justify-between px-4 text-[11px] tracking-wide sm:px-6 lg:px-8">
          <span className="font-mono uppercase truncate">
            Civic Infrastructure &amp; Public Grievance Desk
          </span>
          <span className="hidden sm:inline font-mono text-[#D5E3DC] uppercase whitespace-nowrap">
            Direct Department Routing · Open Audit Log
          </span>
        </div>
      </div>

      {/* Main editorial navigation bar */}
      <div className="border-b-2 border-[#1C1F1D] bg-[#FAF7F0]">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
          {/* Zone 1: Civic crest + serif wordmark */}
          <button
            type="button"
            onClick={() => handleNav('home')}
            className="flex items-center gap-3 whitespace-nowrap shrink-0 cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#184D47] rounded"
          >
            <BrandCrest className="h-8 w-8 shrink-0 transition-transform group-hover:-rotate-3" />
            <div className="text-left leading-none">
              <span className="block font-display text-lg font-bold tracking-tight text-[#1C1F1D]">
                ResolveGrid
              </span>
              <span className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#555B54] mt-0.5">
                Public Registry
              </span>
            </div>
          </button>

          {/* Zone 2: Primary navigation */}
          <nav aria-label="Primary" className="hidden md:flex items-center gap-7">
            {NAV_LINKS.map((link) => {
              const isActive = activeRoute === link.route;
              return (
                <button
                  key={link.route}
                  type="button"
                  onClick={() => handleNav(link.route)}
                  className={`relative py-1 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#184D47] rounded ${
                    isActive ? 'text-[#184D47]' : 'text-[#555B54] hover:text-[#1C1F1D]'
                  }`}
                >
                  {link.label}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 -bottom-[19px] h-[3px] bg-[#C4512D]"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Tactile offset CTA */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => handleNav('submit')}
              className="hidden sm:inline-flex items-center justify-center rounded-sm border border-[#1C1F1D] bg-[#C4512D] px-4 py-2 text-sm font-semibold text-[#FFFDF9] whitespace-nowrap shrink-0 cursor-pointer shadow-[2px_2px_0_0_#1C1F1D] hover:bg-[#A63F20] hover:-translate-y-0.5 active:translate-y-0 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#184D47] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAF7F0]"
            >
              File Grievance
            </button>

            <button
              type="button"
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen((prev) => !prev)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-sm border border-[#B9AE9A] bg-[#FFFDF9] text-[#1C1F1D] md:hidden hover:bg-[#EBE4D6] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#184D47]"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="border-t border-[#D6CEBE] bg-[#FAF7F0] px-4 py-4 md:hidden">
            <nav className="flex flex-col gap-1" aria-label="Mobile">
              {NAV_LINKS.map((link) => {
                const isActive = activeRoute === link.route;
                return (
                  <button
                    key={link.route}
                    type="button"
                    onClick={() => handleNav(link.route)}
                    className={`flex h-11 items-center justify-between rounded-sm px-3 text-left text-sm font-semibold transition-colors ${
                      isActive
                        ? 'bg-[#E4EEE9] text-[#184D47] border-l-4 border-[#C4512D]'
                        : 'text-[#3A3F3B] hover:bg-[#EBE4D6]'
                    }`}
                  >
                    {link.label}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => handleNav('submit')}
                className="mt-2 flex h-11 items-center justify-center rounded-sm border border-[#1C1F1D] bg-[#C4512D] px-4 text-sm font-semibold text-[#FFFDF9] shadow-[2px_2px_0_0_#1C1F1D] hover:bg-[#A63F20] transition-colors"
              >
                File Grievance
              </button>
            </nav>
          </div>
        )}
      </div>
    </header>
  );
}
