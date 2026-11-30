import { AlertTriangle } from 'lucide-react';
import type { HiddenTrap } from '../lib/hybridAi';

interface HiddenTrapsListProps {
  traps: HiddenTrap[];
}

export default function HiddenTrapsList({ traps }: HiddenTrapsListProps) {
  if (traps.length === 0) {
    return (
      <p className="gv-body-sm text-gv-text-tertiary italic gv-card p-3 border-dashed border-gv-border-primary/60">
        No hidden traps flagged.
      </p>
    );
  }

  return (
    <ul className="space-y-2">
      {traps.map((trap, i) => (
        <li
          key={i}
          className="flex items-start gap-2.5 p-3 gv-card border-gv-warning-500/30 bg-gv-warning-950/20 rounded-lg hover-lift"
        >
          <AlertTriangle className="w-4 h-4 text-gv-warning-400 shrink-0 mt-0.5" />
          <div className="flex flex-col gap-0.5 min-w-0">
            <span className="gv-body-sm font-semibold text-gv-text-primary">
              {trap.type}
            </span>
            <span className="gv-body-sm text-gv-text-secondary leading-relaxed">
              {trap.detail}
            </span>
          </div>
        </li>
      ))}
    </ul>
  );
}