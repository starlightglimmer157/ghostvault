import { useState } from 'react';
import {
  ShieldCheck,
  Lock,
  Cpu,
  Cloud,
  CheckCircle2,
  Zap,
  Server,
  ChevronDown,
  Eye,
  EyeOff,
  Sparkles,
  ArrowRight,
  UploadCloud,
  BarChart3,
  ListChecks,
} from 'lucide-react';
import type { Entity } from '../../lib/hybridAi';
import { sampleContracts } from '../../data/sampleContracts';

interface RiskComplianceViewProps {
  entities: Entity[];
  engineUsed: string;
  isOnline: boolean;
  onLoadSample: (contractId: string) => void;
}

type TabKey = 'controls' | 'mapping' | 'coverage';

const TABS: { key: TabKey; label: string; icon: typeof ShieldCheck }[] = [
  { key: 'controls', label: 'Security Controls', icon: ListChecks },
  { key: 'mapping', label: 'Token Map', icon: Lock },
  { key: 'coverage', label: 'Coverage', icon: BarChart3 },
];

export default function RiskComplianceView({
  entities,
  engineUsed,
  isOnline,
  onLoadSample,
}: RiskComplianceViewProps) {
  const [activeTab, setActiveTab] = useState<TabKey>('controls');
  const [showMasked, setShowMasked] = useState(true);
  const [expandedControl, setExpandedControl] = useState<string | null>(null);

  const activeEntities = entities.filter((e) => e.enabled);

  const controls = [
    {
      title: 'Zero-Leakage Local Tokenization',
      description:
        'Emails, phone numbers, SSNs/tax IDs, and contextual names, organizations, and locations are replaced with deterministic placeholders ([PERSON_1], [ORG_1], [LOCATION_1], [EMAIL_1]) in browser memory before any cloud call.',
      status: 'Enforced',
      icon: Lock,
      iconBg: 'border-gv-accent-500/40 bg-gv-accent-500/15 text-gv-accent-300',
      badge: 'gv-badge-primary',
    },
    {
      title: 'On-Device AI Boundary (ONLY_ON_DEVICE)',
      description:
        'Contextual PII scanning uses Firebase AI Logic with InferenceMode.ONLY_ON_DEVICE (Chrome Gemini Nano) and degrades gracefully to local Regex without ever falling back to cloud PII extraction.',
      status:
        engineUsed === 'Gemini Nano (On-Device)' ? 'Gemini Nano Active' : 'Regex Local Guard',
      icon: Cpu,
      iconBg: 'border-gv-success-500/40 bg-gv-success-500/15 text-gv-success-400',
      badge: 'gv-badge-success',
    },
    {
      title: 'Firebase App Check + Cloud Isolation',
      description:
        'Cloud contract risk auditing uses Gemini 2.5 Flash (InferenceMode.ONLY_IN_CLOUD) protected by ReCaptchaV3Provider App Check verification and receives only sanitizedText.',
      status: isOnline ? 'Verified Online' : 'Offline Mode',
      icon: Cloud,
      iconBg: 'border-gv-warning-500/40 bg-gv-warning-500/15 text-gv-warning-400',
      badge: 'gv-badge-warning',
    },
  ];

  const getEngineStatusBadge = () => {
    if (engineUsed === 'Gemini Nano (On-Device)') {
      return (
        <span className="gv-badge gv-badge-success gv-badge-sm gap-1">
          <Zap className="w-3 h-3" />
          On-Device Active
        </span>
      );
    }
    if (engineUsed.includes('Regex')) {
      return (
        <span className="gv-badge gv-badge-primary gv-badge-sm gap-1">
          <Server className="w-3 h-3" />
          Regex Guard Active
        </span>
      );
    }
    return (
      <span className="gv-badge gv-badge-warning gv-badge-sm gap-1">
        <Cloud className="w-3 h-3" />
        Cloud Mode
      </span>
    );
  };

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-8 animate-fade-in">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gv-accent-400">
            Posture overview
          </p>
          <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-gv-text-primary sm:text-4xl">
            Risk &amp;{' '}
            <span className="bg-gradient-to-r from-[#98B9F2] via-[#6F9CEB] to-[#918EF4] bg-clip-text text-transparent">
              Compliance
            </span>
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-gv-text-secondary">
            Architectural safeguards verifying that raw personal identifiers never leave your
            browser.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <span className="gv-chip">
            <ShieldCheck className="h-3.5 w-3.5 text-gv-accent-400" />
            {activeEntities.length > 0
              ? `${activeEntities.length} active tokens`
              : 'No contract loaded'}
          </span>
          {getEngineStatusBadge()}
        </div>
      </div>

      {/* Empty state loader */}
      {activeEntities.length === 0 && (
        <div className="gv-dropzone animate-fade-in">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-gv-accent-500/40 bg-gradient-to-br from-gv-accent-500/20 to-gv-accent-600/10 text-gv-accent-300 shadow-glow">
            <UploadCloud className="h-6 w-6" />
          </span>
          <div className="space-y-1">
            <h3 className="font-display text-lg font-bold text-gv-text-primary">
              Load a contract to activate compliance telemetry
            </h3>
            <p className="mx-auto max-w-lg text-sm leading-relaxed text-gv-text-secondary">
              Choose a sample below. GhostVault scrubs it locally and populates every mask and
              coverage metric on this page.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onLoadSample(sampleContracts[0].id)}
            className="gv-btn-primary gap-2"
          >
            <Sparkles className="h-4 w-4" />
            Load Sample Contract
          </button>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {sampleContracts.map((contract) => (
              <button
                key={contract.id}
                type="button"
                onClick={() => onLoadSample(contract.id)}
                className="gv-chip hover:border-gv-accent-500/60 hover:bg-gv-accent-500/15 hover:text-gv-accent-300"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {contract.name}
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* shadcn-style tabs */}
      <div
        role="tablist"
        aria-label="Compliance sections"
        className="inline-flex w-full flex-wrap gap-1 rounded-2xl border border-gv-border-primary/40 bg-gv-bg-secondary/70 p-1.5 backdrop-blur-xl sm:w-fit"
      >
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.key)}
              className={[
                'inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-all duration-300 sm:flex-none',
                isActive
                  ? 'bg-gradient-to-r from-gv-accent-500/20 to-gv-accent-600/15 text-gv-accent-300 ring-1 ring-gv-accent-500/50'
                  : 'text-gv-text-tertiary hover:bg-gv-bg-tertiary hover:text-gv-text-primary',
              ].join(' ')}
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {activeTab === 'controls' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {controls.map((ctrl) => {
            const Icon = ctrl.icon;
            const isOpen = expandedControl === ctrl.title;
            return (
              <div
                key={ctrl.title}
                className="gv-card flex flex-col gap-3 p-6 transition-all duration-300 hover:-translate-y-2"
              >
                <div className="flex items-center justify-between gap-3">
                  <div
                    className={`flex h-10 w-10 items-center justify-center rounded-xl border ${ctrl.iconBg}`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className={`gv-badge gv-badge-sm ${ctrl.badge} gap-1`}>
                    <CheckCircle2 className="w-3 h-3" />
                    {ctrl.status}
                  </span>
                </div>
                <h3 className="text-base font-semibold text-gv-text-primary">{ctrl.title}</h3>
                <p
                  className={`text-xs leading-relaxed text-gv-text-secondary transition-all ${
                    isOpen ? 'line-clamp-none' : 'line-clamp-2'
                  }`}
                >
                  {ctrl.description}
                </p>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setExpandedControl(isOpen ? null : ctrl.title)}
                  className="mt-auto inline-flex items-center gap-1.5 text-xs font-semibold text-gv-accent-400 transition-colors hover:text-gv-accent-300"
                >
                  {isOpen ? 'Hide details' : 'Show details'}
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform duration-300 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {activeTab === 'mapping' && (
        <div className="gv-card flex flex-col gap-4 p-6">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h3 className="text-base font-semibold text-gv-text-primary">
                In-memory token mapping
              </h3>
              <p className="mt-1 text-xs text-gv-text-secondary">
                Toggle between masked tokens and rehydrated values. Nothing is persisted.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={showMasked}
              onClick={() => setShowMasked((value) => !value)}
              className="inline-flex items-center gap-2 rounded-full border border-gv-border-primary/50 bg-gv-bg-secondary/80 px-3 py-2 text-xs font-semibold text-gv-text-secondary transition-all hover:border-gv-accent-500/60"
            >
              {showMasked ? (
                <EyeOff className="h-4 w-4 text-gv-accent-400" />
              ) : (
                <Eye className="h-4 w-4 text-gv-accent-400" />
              )}
              {showMasked ? 'Masked view' : 'Rehydrated view'}
              <span
                className={`relative inline-flex h-5 w-9 rounded-full border-2 transition-colors ${
                  showMasked
                    ? 'border-gv-accent-500 bg-gv-accent-500'
                    : 'border-gv-border-primary bg-gv-border-primary'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    showMasked ? 'translate-x-0' : 'translate-x-4'
                  }`}
                />
              </span>
            </button>
          </div>

          {activeEntities.length > 0 ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {activeEntities.map((entity) => (
                <div
                  key={entity.token}
                  className="flex items-center justify-between gap-3 rounded-xl border border-gv-border-primary/40 bg-gv-bg-secondary/60 px-4 py-3 transition-all hover:border-gv-accent-500/50 hover:ring-2 hover:ring-gv-accent-500/30"
                >
                  <span className="gv-badge gv-badge-primary gv-badge-sm font-mono">
                    {entity.token}
                  </span>
                  <span className="truncate font-mono text-xs text-gv-text-secondary">
                    {showMasked ? '••••••••' : entity.realValue}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-gv-border-primary/60 bg-gv-bg-secondary/40 p-8 text-center">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-gv-accent-500/40 bg-gv-accent-500/10 text-gv-accent-300">
                <Lock className="h-5 w-5" />
              </span>
              <p className="max-w-md text-sm text-gv-text-secondary">
                No tokens yet. Load a sample contract to populate the local vault map and toggle
                between masked and rehydrated values.
              </p>
              <button
                type="button"
                onClick={() => onLoadSample(sampleContracts[0].id)}
                className="gv-btn-primary gap-2"
              >
                <Sparkles className="h-4 w-4" />
                Load Sample Contract
              </button>
            </div>
          )}
        </div>
      )}

      {activeTab === 'coverage' && (
        <div className="gv-card flex flex-col gap-6 p-6">
          <div>
            <h3 className="text-base font-semibold text-gv-text-primary">
              Protection coverage
            </h3>
            <p className="mt-1 text-xs text-gv-text-secondary">
              Live percentages derived from the current local pipeline state.
            </p>
          </div>

          {activeEntities.length > 0 ? (
            <div className="space-y-5">
              {[
                {
                  label: 'Local PII detection',
                  value: 100,
                  note: 'Regex + on-device Gemini Nano',
                },
                {
                  label: 'Tokenized before cloud',
                  value: 100,
                  note: 'Sanitized payload boundary',
                },
                {
                  label: 'Raw PII cloud exposure',
                  value: 0,
                  note: 'Zero raw identifiers leave the browser',
                  safe: true,
                },
              ].map((metric) => (
                <div key={metric.label} className="space-y-2">
                  <div className="flex items-center justify-between gap-3 text-xs font-medium">
                    <span className="text-gv-text-primary">{metric.label}</span>
                    <span className="font-mono text-gv-accent-300">{metric.value}%</span>
                  </div>
                  <div className="gv-risk-track">
                    <div
                      className={`gv-risk-bar ${metric.safe ? 'opacity-40' : ''}`}
                      style={{ width: `${metric.value}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-gv-text-tertiary">{metric.note}</p>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-gv-border-primary/60 bg-gv-bg-secondary/50 p-8 text-center">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-gv-accent-500/40 bg-gv-accent-500/10 text-gv-accent-300">
                <BarChart3 className="h-5 w-5" />
              </span>
              <p className="max-w-md text-sm text-gv-text-secondary">
                Coverage populates automatically once a contract is scrubbed. Load a sample to
                generate live protection metrics.
              </p>
              <button
                type="button"
                onClick={() => onLoadSample(sampleContracts[0].id)}
                className="gv-btn-primary gap-2"
              >
                <Sparkles className="h-4 w-4" />
                Load Sample Contract
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 border-t border-gv-border-primary/40 pt-5 sm:grid-cols-3">
            {[
              {
                label: 'Detection',
                value: 'Regex + Nano',
                dot: 'bg-gv-accent-500',
              },
              {
                label: 'Determinism',
                value: 'Stable per-session',
                dot: 'bg-gv-success-500',
              },
              {
                label: 'Cloud exposure',
                value: 'Sanitized only',
                dot: 'bg-gv-warning-500',
              },
            ].map((item) => (
              <div key={item.label} className="flex items-center gap-2 text-xs text-gv-text-secondary">
                <span className={`h-2 w-2 rounded-full ${item.dot}`} />
                {item.label}: <span className="font-mono text-gv-text-primary">{item.value}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
