import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  Cloud,
  FileSearch,
  FolderLock,
  Lock,
  ScanLine,
  ScrollText,
  ShieldCheck,
  Sparkles,
  Undo2,
  Zap,
} from 'lucide-react';
import ghostvaultLogo from '../assets/ghostvault-logo.png';

const PIPELINE_STEPS = [
  {
    id: 'scrub',
    step: '01',
    title: 'Local PII Scrubbing',
    tagline: 'Regex + Gemini Nano detect identities on-device.',
    icon: ScanLine,
    detail:
      'Names, emails, phone numbers, organizations, and locations are replaced with deterministic tokens before anything is sent anywhere.',
    bullets: [
      'Detection runs entirely in the browser',
      'Raw values stay inside the local vault map',
      'Every entity can be reviewed or toggled',
    ],
    preview: ['[PERSON_1]', '[EMAIL_1]', '[PHONE_1]', '[ORG_1]', '[LOCATION_1]'],
    previewLabel: 'Local payload',
  },
  {
    id: 'audit',
    step: '02',
    title: 'Zero-Leakage Cloud Audit',
    tagline: 'Only anonymized tokens reach the cloud model.',
    icon: Cloud,
    detail:
      'Gemini receives a sanitized contract made of tokens. It returns clause risk, severity, and negotiation guidance without ever seeing an identity.',
    bullets: [
      'No raw PII crosses the network boundary',
      'Risk scores and critical clauses in one pass',
      'Works with the cloud model of your choice',
    ],
    preview: ['"Tenant [PERSON_1] shall pay..."', '"Contact [EMAIL_1] within 7 days"', '"Employer [ORG_1] located in [LOCATION_1]"'],
    previewLabel: 'Cloud-safe payload',
  },
  {
    id: 'rehydrate',
    step: '03',
    title: 'Instant Rehydration',
    tagline: 'Restore real values locally in one click.',
    icon: Undo2,
    detail:
      'The local vault map swaps tokens back to their original values, so the audit reads naturally while the cloud only ever saw placeholders.',
    bullets: [
      'Rehydration happens on your device',
      'Toggle between scrubbed and original views',
      'Audit history stays tied to your session',
    ],
    preview: ['"Tenant Sarah Chen shall pay..."', '"Contact sarah@example.com within 7 days"', '"Employer Acme Corp located in New York, USA"'],
    previewLabel: 'Rehydrated view',
  },
] as const;

const PORTALS = [
  {
    to: '/workbench',
    title: 'Audit Workbench',
    description: 'Redact, audit, and rehydrate contracts in one live workspace.',
    icon: FileSearch,
  },
  {
    to: '/vault',
    title: 'Document Vault',
    description: 'Keep source contracts and custom uploads ready for instant analysis.',
    icon: FolderLock,
  },
  {
    to: '/compliance',
    title: 'Risk & Compliance',
    description: 'Surface risky clauses, severity, and negotiation guidance at a glance.',
    icon: ShieldCheck,
  },
  {
    to: '/logs',
    title: 'Audit Logs',
    description: 'Trace every local scan and cloud audit event in one timeline.',
    icon: ScrollText,
  },
] as const;

export default function Landing() {
  const [activeStep, setActiveStep] = useState<string>('scrub');
  const active = PIPELINE_STEPS.find((step) => step.id === activeStep) ?? PIPELINE_STEPS[0];
  const ActiveIcon = active.icon;

  return (
    <div className="relative overflow-hidden">
      {/* Single centered uniform radial backlight — scaled to match enlarged hero */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-0 h-[920px] w-[1440px] -translate-x-1/2 -translate-y-1/4 rounded-full bg-[#6F9CEB]/14 blur-[140px]"
      />

      <div className="relative mx-auto max-w-[1400px] px-4 sm:px-6 lg:px-8">
        <div className="space-y-28">
          {/* Hero — full initial viewport */}
          <section className="relative mx-auto flex min-h-[calc(100vh-6rem)] w-full flex-col items-center justify-center text-center animate-fade-in-up">

            {/* Watermark logo — scaled proportionally with the enlarged hero */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-0 flex items-center justify-center"
            >
              <img
                src={ghostvaultLogo}
                alt=""
                className="h-[min(80vw,740px)] w-[min(80vw,740px)] object-contain opacity-[0.07]"
                style={{
                  maskImage:
                    'radial-gradient(ellipse 55% 55% at 50% 50%, black 30%, transparent 80%)',
                  WebkitMaskImage:
                    'radial-gradient(ellipse 55% 55% at 50% 50%, black 30%, transparent 80%)',
                }}
              />
            </div>

            {/* All hero text sits above the watermark */}
            <div className="relative z-10 flex min-h-[52vh] w-full flex-col items-center justify-center gap-6 lg:gap-8">

              {/* Badge */}
              <span className="inline-flex items-center gap-2 rounded-full border border-gv-accent-500/30 bg-gv-accent-500/10 px-5 py-2 text-sm font-semibold uppercase tracking-[0.18em] text-gv-accent-500">
                <Sparkles className="h-4 w-4" />
                Local-first contract intelligence
              </span>

              {/* Heading — ~62vw display wordmark */}
              <h1 className="font-harry whitespace-nowrap text-[clamp(5.5rem,13.5vw,14rem)] leading-[0.95] tracking-tight text-white drop-shadow-[0_0_28px_rgba(145,142,244,0.65)]">
                Ghost
                <span className="bg-gradient-to-r from-[#98B9F2] via-[#6F9CEB] to-[#918EF4] bg-clip-text text-transparent">
                  Vault
                </span>
              </h1>

              {/* Seamless action block — Geist Pixel tagline, proportionally scaled */}
              <div className="mx-auto w-full max-w-2xl">
                <div className="flex flex-col gap-6 leading-relaxed">
                  {/* Tagline — explicitly Geist Pixel */}
                  <p className="font-geist-pixel text-balance text-lg text-gv-text-secondary sm:text-xl lg:text-2xl">
                    Audit any contract without exposing a single identity.
                  </p>

                  <div className="flex flex-col items-center justify-center gap-4 sm:flex-row">
                    <Link
                      to="/workbench"
                      className="gv-btn-primary w-full px-7 py-3.5 text-base sm:w-auto"
                    >
                      Enter Audit Workbench
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                    <Link
                      to="/workbench?demo=1"
                      className="gv-btn w-full border border-gv-accent-500/40 bg-transparent px-7 py-3.5 text-base text-gv-accent-500 transition-all duration-300 hover:border-gv-accent-500 hover:bg-gv-accent-500/10 sm:w-auto"
                    >
                      <Zap className="h-4 w-4" />
                      Run Interactive Demo
                    </Link>
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-x-8 gap-y-3 text-sm font-medium text-gv-text-tertiary">
                    <span className="inline-flex items-center gap-2">
                      <Lock className="h-4 w-4 text-gv-accent-500" />
                      100% local redaction
                    </span>
                    <span className="inline-flex items-center gap-2">
                      <ShieldCheck className="h-4 w-4 text-gv-accent-500" />
                      Zero raw PII in the cloud
                    </span>
                    <span className="inline-flex items-center gap-2">
                      <Undo2 className="h-4 w-4 text-gv-accent-500" />
                      Instant rehydration
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Interactive pipeline */}
          <section aria-labelledby="pipeline-heading">
            <div className="mb-12 max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gv-accent-500">
                Interactive pipeline
              </p>
              <h2
                id="pipeline-heading"
                className="mt-3 font-display text-3xl font-bold tracking-tight text-gv-text-primary sm:text-4xl"
              >
                Three steps.{' '}
                <span className="bg-gradient-to-r from-[#98B9F2] via-[#6F9CEB] to-[#918EF4] bg-clip-text text-transparent">
                  No identity ever leaves.
                </span>
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              {PIPELINE_STEPS.map((step) => {
                const Icon = step.icon;
                const isActive = activeStep === step.id;
                return (
                  <button
                    key={step.id}
                    type="button"
                    onClick={() => setActiveStep(step.id)}
                    aria-expanded={isActive}
                    className={[
                      'group relative flex flex-col items-start rounded-2xl border p-7 text-left',
                      'transition-all duration-300 hover:-translate-y-2',
                      isActive
                        ? 'border-gv-accent-500/70 bg-gv-bg-elevated shadow-glow ring-1 ring-gv-accent-500/40'
                        : 'border-gv-border-primary/40 bg-gv-bg-card hover:border-gv-accent-500/50 hover:ring-2 hover:ring-[#6F9CEB]/50',
                    ].join(' ')}
                  >
                    <div className="flex w-full items-start justify-between gap-4">
                      <span
                        className={[
                          'flex h-12 w-12 items-center justify-center rounded-xl border transition-all duration-300',
                          isActive
                            ? 'border-gv-accent-500/50 bg-gv-accent-500/15 text-gv-accent-500'
                            : 'border-gv-border-primary bg-gv-bg-tertiary text-gv-text-secondary group-hover:text-gv-accent-500',
                        ].join(' ')}
                      >
                        <Icon className="h-6 w-6" />
                      </span>
                      <span className="font-mono text-xs font-semibold tracking-widest text-gv-text-tertiary">
                        {step.step}
                      </span>
                    </div>

                    <h3 className="mt-6 font-display text-lg font-bold text-gv-text-primary">
                      {step.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-gv-text-secondary">
                      {step.tagline}
                    </p>

                    <span className="mt-6 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-gv-accent-500">
                      {isActive ? 'Previewing' : 'Click to preview'}
                      <ChevronDown
                        className={`h-4 w-4 transition-transform duration-300 ${
                          isActive ? 'rotate-180' : ''
                        }`}
                      />
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Click-to-preview panel */}
            <div className="mt-8 overflow-hidden rounded-2xl border border-gv-accent-500/25 bg-gv-bg-card transition-all duration-300">
              <div className="grid grid-cols-1 gap-8 p-7 sm:p-9 lg:grid-cols-[1.15fr_1fr]">
                <div>
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-gv-accent-500/10 text-gv-accent-500">
                      <ActiveIcon className="h-5 w-5" />
                    </span>
                    <div>
                      <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-gv-text-tertiary">
                        Step {active.step}
                      </p>
                      <h3 className="font-display text-lg font-bold text-gv-text-primary">
                        {active.title}
                      </h3>
                    </div>
                  </div>
                  <p className="mt-5 max-w-xl text-sm leading-relaxed text-gv-text-secondary">
                    {active.detail}
                  </p>
                  <ul className="mt-6 space-y-2.5">
                    {active.bullets.map((bullet) => (
                      <li
                        key={bullet}
                        className="flex items-start gap-2.5 text-sm text-gv-text-secondary"
                      >
                        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-gv-accent-500" />
                        {bullet}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-xl border border-gv-border-primary bg-gv-bg-primary/70 p-5">
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-gv-text-tertiary">
                      {active.previewLabel}
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-gv-success-950/60 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-gv-success-400">
                      <span className="h-1.5 w-1.5 rounded-full bg-gv-success-400" />
                      Safe
                    </span>
                  </div>
                  <div className="mt-4 space-y-2.5">
                    {active.preview.map((line) => (
                      <p
                        key={line}
                        className="break-words rounded-lg border border-gv-border-primary bg-gv-bg-tertiary px-3 py-2.5 font-mono text-xs leading-relaxed text-gv-text-secondary"
                      >
                        {line}
                      </p>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Destination portals */}
          <section aria-labelledby="portals-heading">
            <div className="mb-12 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div className="max-w-2xl">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gv-accent-500">
                  Destination portals
                </p>
                <h2
                  id="portals-heading"
                  className="mt-3 font-display text-3xl font-bold tracking-tight text-gv-text-primary sm:text-4xl"
                >
                  Pick up exactly where you need to work.
                </h2>
              </div>
              <Link
                to="/workbench"
                className="inline-flex items-center gap-2 text-sm font-semibold text-gv-accent-500 transition-all duration-300 hover:gap-3"
              >
                Start with a sample audit
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              {PORTALS.map((portal) => {
                const Icon = portal.icon;
                return (
                  <Link
                    key={portal.to}
                    to={portal.to}
                    className="group flex min-h-[210px] flex-col justify-between rounded-2xl border border-gv-border-primary/40 bg-gradient-to-br from-gv-bg-card to-gv-bg-elevated/70 p-8 transition-all duration-300 hover:-translate-y-2 hover:border-gv-accent-500/60 hover:shadow-glow hover:ring-2 hover:ring-[#6F9CEB]/50"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <span className="flex h-12 w-12 items-center justify-center rounded-xl border border-gv-border-primary bg-gv-bg-tertiary text-gv-accent-500 transition-all duration-300 group-hover:border-gv-accent-500/50 group-hover:bg-gv-accent-500/10">
                        <Icon className="h-6 w-6" />
                      </span>
                      <ArrowUpRight className="h-5 w-5 text-gv-text-tertiary transition-all duration-300 group-hover:-translate-y-1 group-hover:translate-x-1 group-hover:text-gv-accent-500" />
                    </div>
                    <div className="mt-8">
                      <h3 className="font-display text-xl font-bold text-gv-text-primary">
                        {portal.title}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-gv-text-secondary">
                        {portal.description}
                      </p>
                      <span className="mt-5 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-gv-accent-500">
                        Open portal
                        <ArrowRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-1" />
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>

          {/* Closing note */}
          <footer className="border-t border-gv-border-primary/40 pt-10 pb-16 sm:pb-20 text-center">
            <p className="font-display text-lg font-bold text-gv-text-primary">
              Ghost
              <span className="bg-gradient-to-r from-[#98B9F2] via-[#6F9CEB] to-[#918EF4] bg-clip-text text-transparent">
                Vault
              </span>
            </p>
            <p className="mt-2 text-sm text-gv-text-tertiary">
              Your identities stay local. Your insights come from the cloud.
            </p>
          </footer>
        </div>
      </div>
    </div>
  );
}
