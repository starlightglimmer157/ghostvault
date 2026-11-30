import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Menu, Sparkles, ShieldCheck, X } from 'lucide-react';
import ghostvaultLogo from '../../assets/ghostvault-logo.png';

interface NavbarProps {
  onLoadSample: () => void;
  piiCount: number;
  isOnline: boolean;
}

const NAV_LINKS = [
  { to: '/workbench', label: 'Workbench' },
  { to: '/vault', label: 'Vault' },
  { to: '/compliance', label: 'Compliance' },
  { to: '/logs', label: 'Audit Logs' },
];

const linkClass = ({ isActive }: { isActive: boolean }) =>
  [
    'nav-link-glow rounded-full px-3 py-2 text-sm font-semibold transition-all duration-300 lg:px-4',
    isActive
      ? 'nav-link-glow-active bg-gv-accent-500/15 text-gv-accent-300 shadow-[0_0_18px_-6px_rgba(111,156,235,0.7)]'
      : 'text-gv-text-secondary hover:bg-gv-bg-tertiary hover:text-gv-text-primary',
  ].join(' ');

export default function Navbar({ onLoadSample, piiCount, isOnline }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 border-b border-gv-border-primary/40 bg-gv-bg-primary/85 backdrop-blur-xl">
      <div className="relative mx-auto flex h-24 max-w-[1600px] items-center justify-between gap-4 px-4 sm:px-6 lg:gap-6 lg:px-8">
        {/* Blue/indigo gradient wordmark */}
        <Link
          to="/"
          onClick={() => setMobileOpen(false)}
          className="group flex shrink-0 items-center gap-3"
          aria-label="GhostVault home"
        >
          <span className="h-9 w-9 shrink-0">
            <img
              src={ghostvaultLogo}
              alt=""
              aria-hidden="true"
              className="h-9 w-9 object-contain mix-blend-screen"
            />
          </span>
          <span className="font-harry text-2xl tracking-wider">
            <span className="text-white">Ghost</span>
            <span className="bg-gradient-to-r from-[#98B9F2] via-[#6F9CEB] to-[#918EF4] bg-clip-text text-transparent">
              Vault
            </span>
          </span>
        </Link>

        {/* Desktop navigation — centered across the viewport */}
        <nav
          className="hidden items-center gap-0.5 md:flex md:absolute md:left-1/2 md:-translate-x-1/2"
          aria-label="Primary navigation"
        >
          {NAV_LINKS.map((link) => (
            <NavLink key={link.to} to={link.to} className={linkClass}>
              {link.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-2 sm:gap-3">
          <span
            className="hidden items-center gap-2 rounded-full border border-gv-border-primary/40 bg-gv-bg-tertiary px-3 py-1.5 text-xs font-medium text-gv-text-secondary xl:inline-flex"
            title="All PII detection and tokenization runs locally in your browser."
          >
            <ShieldCheck className="h-3.5 w-3.5 text-gv-accent-500" />
            <span className={isOnline ? 'text-gv-success-400' : 'text-gv-warning-400'}>
              {isOnline ? 'Local-first' : 'Offline mode'}
            </span>
            {piiCount > 0 && (
              <span className="font-mono text-[11px] text-gv-accent-500">{piiCount} PII</span>
            )}
          </span>

          <button
            type="button"
            onClick={onLoadSample}
            className="gv-btn-primary hidden lg:inline-flex"
          >
            <Sparkles className="h-4 w-4" />
            Load Sample Audit
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((open) => !open)}
            className="gv-icon-btn border border-gv-border-primary/40 md:hidden"
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation */}
      {mobileOpen && (
        <div className="border-t border-gv-border-primary/40 bg-gv-bg-primary/95 px-4 pb-6 pt-4 backdrop-blur-xl md:hidden">
          <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
            {NAV_LINKS.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  [
                    'rounded-xl px-4 py-3 text-sm font-semibold transition-all duration-300',
                    isActive
                      ? 'bg-gv-accent-500/10 text-gv-accent-500'
                      : 'text-gv-text-secondary hover:bg-gv-bg-tertiary hover:text-gv-text-primary',
                  ].join(' ')
                }
              >
                {link.label}
              </NavLink>
            ))}
          </nav>
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onLoadSample();
            }}
            className="gv-btn-primary mt-4 w-full"
          >
            <Sparkles className="h-4 w-4" />
            Load Sample Audit
          </button>
        </div>
      )}
    </header>
  );
}
