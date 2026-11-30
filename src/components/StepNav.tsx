import { Link, useLocation } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  FileSearch,
  FolderLock,
  ScrollText,
  ShieldCheck,
} from 'lucide-react';

const STEPS = [
  { to: '/workbench', label: 'Workbench', icon: FileSearch },
  { to: '/vault', label: 'Vault', icon: FolderLock },
  { to: '/compliance', label: 'Compliance', icon: ShieldCheck },
  { to: '/logs', label: 'Audit Logs', icon: ScrollText },
] as const;

export default function StepNav() {
  const { pathname } = useLocation();
  const activeIndex = STEPS.findIndex((step) => pathname.startsWith(step.to));
  const safeIndex = activeIndex === -1 ? 0 : activeIndex;
  const prev = STEPS[safeIndex - 1];
  const next = STEPS[(safeIndex + 1) % STEPS.length];

  return (
    <nav
      aria-label="Workspace step navigation"
      className="gv-step-nav mt-8 animate-fade-in"
    >
      <div className="flex flex-wrap items-center gap-1.5">
        {STEPS.map((step, index) => {
          const Icon = step.icon;
          const isActive = index === safeIndex;
          return (
            <Link
              key={step.to}
              to={step.to}
              aria-current={isActive ? 'step' : undefined}
              className={[
                'inline-flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition-all duration-300',
                isActive
                  ? 'bg-gradient-to-r from-gv-accent-500/20 to-gv-accent-600/15 text-gv-accent-300 ring-1 ring-gv-accent-500/50 shadow-[0_0_22px_-8px_rgba(111,156,235,0.8)]'
                  : 'text-gv-text-tertiary hover:bg-gv-bg-tertiary hover:text-gv-text-primary',
              ].join(' ')}
            >
              <span className="font-mono text-[10px] tracking-widest opacity-70">
                0{index + 1}
              </span>
              <Icon className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{step.label}</span>
            </Link>
          );
        })}
      </div>

      <div className="flex items-center gap-2 sm:justify-end">
        {prev && (
          <Link
            to={prev.to}
            className="gv-btn-ghost gv-btn-sm gap-1.5 text-gv-text-tertiary"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{prev.label}</span>
          </Link>
        )}
        <Link to={next.to} className="gv-btn-primary gv-btn-sm gap-1.5">
          {safeIndex === STEPS.length - 1 ? 'Restart flow' : `Next: ${next.label}`}
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </nav>
  );
}
