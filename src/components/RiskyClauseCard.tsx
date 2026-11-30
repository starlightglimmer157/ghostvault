import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { RiskyClause } from '../lib/hybridAi';

interface RiskyClauseCardProps {
  clause: RiskyClause;
  index?: number;
}

const SEVERITY_CONFIG: Record<
  RiskyClause['severity'],
  { label: string; badge: string; borderColor: string }
> = {
  High: {
    label: 'High Risk',
    badge: 'gv-badge-dot gv-badge-dot-danger',
    borderColor: 'border-l-gv-danger-500',
  },
  Medium: {
    label: 'Moderate',
    badge: 'gv-badge-dot gv-badge-dot-warning',
    borderColor: 'border-l-gv-warning-500',
  },
  Low: {
    label: 'Standard',
    badge: 'gv-badge-dot gv-badge-dot-success',
    borderColor: 'border-l-gv-success-500',
  },
};

export default function RiskyClauseCard({ clause, index = 0 }: RiskyClauseCardProps) {
  const [expanded, setExpanded] = useState(false);
  const cfg = SEVERITY_CONFIG[clause.severity] ?? SEVERITY_CONFIG.Medium;
  const clauseId = `CL-${String(index + 1).padStart(2, '0')}`;

  return (
    <div
      onClick={() => setExpanded((prev) => !prev)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          setExpanded((prev) => !prev);
        }
      }}
      aria-expanded={expanded}
      className={`gv-card p-4 flex flex-col gap-2 border-l-4 ${cfg.borderColor} cursor-pointer transition-all duration-200 hover-lift`}
    >
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 min-w-0">
          <span className="gv-badge gv-badge-secondary px-2 py-0.5 text-[10px] font-mono font-semibold shrink-0">
            {clauseId}
          </span>
          <h4 className="gv-body-sm font-semibold text-gv-text-primary truncate">
            {clause.title}
          </h4>
        </div>
        <span className={`gv-badge ${cfg.badge} shrink-0`}>
          {cfg.label}
        </span>
      </div>

      {!expanded ? (
        <>
          <p className="gv-body-sm text-gv-text-secondary leading-relaxed line-clamp-2">
            {clause.explanation}
          </p>
          <div className="flex items-center gap-1 text-xs font-medium text-gv-accent-400">
            <span>View exact clause</span>
            <ChevronDown className="w-3.5 h-3.5" />
          </div>
        </>
      ) : (
        <>
          <blockquote className="gv-body-xs text-gv-text-secondary font-mono gv-card p-3 border-gv-border-primary bg-gv-bg-tertiary leading-relaxed">
            &ldquo;{clause.excerpt}&rdquo;
          </blockquote>

          <p className="gv-body-sm text-gv-text-primary leading-relaxed">
            {clause.explanation}
          </p>

          <div className="flex items-center gap-1 text-xs font-medium text-gv-accent-400">
            <span>Hide exact clause</span>
            <ChevronDown className="w-3.5 h-3.5 rotate-180 transition-transform" />
          </div>
        </>
      )}
    </div>
  );
}