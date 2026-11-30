import { CheckCircle2 } from 'lucide-react';

interface NegotiationTipsProps {
  tips: string[];
}

export default function NegotiationTips({ tips }: NegotiationTipsProps) {
  if (tips.length === 0) {
    return (
      <p className="gv-body-sm text-gv-text-tertiary italic gv-card p-3 border-dashed border-gv-border-primary/60">
        No negotiation redlines suggested.
      </p>
    );
  }

  return (
    <ul className="space-y-2">
      {tips.map((tip, i) => (
        <li
          key={i}
          className="flex items-start gap-2.5 p-3 gv-card border-gv-border-primary hover-lift"
        >
          <CheckCircle2 className="w-4 h-4 text-gv-success-400 shrink-0 mt-0.5" />
          <span className="gv-body-sm text-gv-text-primary leading-relaxed">{tip}</span>
        </li>
      ))}
    </ul>
  );
}