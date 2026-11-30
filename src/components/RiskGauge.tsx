interface RiskGaugeProps {
  riskScore: number;
}

export default function RiskGauge({ riskScore }: RiskGaugeProps) {
  const clampedScore = Math.min(100, Math.max(0, Math.round(riskScore)));

  const isHigh = clampedScore >= 70;
  const isModerate = clampedScore >= 40 && clampedScore < 70;

  const badgeStyle = isHigh
    ? 'gv-badge-dot gv-badge-dot-danger'
    : isModerate
    ? 'gv-badge-dot gv-badge-dot-warning'
    : 'gv-badge-dot gv-badge-dot-success';

  const barColor = 'gv-risk-bar';

  const scoreColor = isHigh
    ? 'text-gv-danger-400'
    : isModerate
    ? 'text-gv-warning-400'
    : 'text-gv-success-400';

  const severityLabel = isHigh
    ? 'High Exposure'
    : isModerate
    ? 'Moderate Risk'
    : 'Standard / Low Risk';

  return (
    <div className="gv-card p-4 flex items-center justify-between gap-4 animate-slide-in-from-top hover-lift">
      <div className="flex flex-col gap-1.5 min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="gv-caption text-gv-text-tertiary uppercase tracking-wider">
            Contract Risk Index
          </span>
          <span className={`gv-badge ${badgeStyle}`}>
            {severityLabel}
          </span>
        </div>

        <div className="gv-risk-track">
          <div
            className={barColor}
            style={{ width: `${clampedScore}%` }}
          />
        </div>
        <div className="flex justify-between gv-caption font-mono text-gv-text-tertiary mt-1">
          <span>0 (Safe)</span>
          <span>50 (Review)</span>
          <span>100 (Critical)</span>
        </div>
      </div>

      <div className="min-w-[80px] px-3 py-2 flex flex-col items-center justify-center shrink-0 rounded-xl gv-card border-gv-border-primary gpu-accelerated">
        <span
          className={`text-2xl font-bold font-mono leading-tight tabular-nums ${scoreColor}`}
        >
          {clampedScore}
        </span>
        <span className="gv-caption font-mono text-gv-text-tertiary leading-tight">/ 100</span>
      </div>
    </div>
  );
}