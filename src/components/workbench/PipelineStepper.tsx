import { Check, FileText, ShieldCheck, Sparkles, Loader2 } from 'lucide-react';
import { CLOUD_MODEL_ID } from '../../lib/hybridAi';

interface PipelineStepperProps {
  hasRawText: boolean;
  scanStatus: 'idle' | 'scanning' | 'complete' | 'error';
  auditStatus: 'idle' | 'auditing' | 'complete' | 'error';
  engineUsed: string;
  localLatency: number;
  cloudLatency: number;
}

export default function PipelineStepper({
  hasRawText,
  scanStatus,
  auditStatus,
  engineUsed,
  localLatency,
  cloudLatency,
}: PipelineStepperProps) {
  const step1Done = hasRawText;
  const step2Done = scanStatus === 'complete';
  const step2Active = scanStatus === 'scanning';
  const step2Error = scanStatus === 'error';
  const step3Done = auditStatus === 'complete';
  const step3Active = auditStatus === 'auditing';
  const step3Error = auditStatus === 'error';

  const steps = [
    {
      num: '01',
      title: 'Raw Document Ingestion',
      subtitle: hasRawText ? 'Document loaded in browser memory' : 'Paste contract or select sample',
      done: step1Done,
      active: !step1Done,
      error: false,
      icon: FileText,
      metric: null as string | null,
    },
    {
      num: '02',
      title: 'Local Gemini Nano PII Redaction',
      subtitle: step2Active
        ? 'Scanning locally on-device...'
        : step2Done
        ? engineUsed || 'Local Scrubbing Complete'
        : step2Error
        ? 'Scan failed — retry available'
        : 'Regex + On-Device Gemini Nano',
      done: step2Done,
      active: step1Done && !step2Done && !step2Error,
      error: step2Error,
      icon: ShieldCheck,
      metric: localLatency > 0 ? `${Math.round(localLatency)}ms` : null,
    },
    {
      num: '03',
      title: 'Cloud Gemini Risk Audit',
      subtitle: step3Active
        ? 'Auditing tokenized payload...'
        : step3Done
        ? `${CLOUD_MODEL_ID} Audit Ready`
        : step3Error
        ? 'Audit failed — retry available'
        : 'Zero-PII Cloud Analysis',
      done: step3Done,
      active: step2Done && !step3Done && !step3Error,
      error: step3Error,
      icon: Sparkles,
      metric: cloudLatency > 0 ? `${Math.round(cloudLatency)}ms` : null,
    },
  ];

  const getStepStyles = (step: typeof steps[0]) => {
    if (step.error) {
      return {
        circle: 'bg-gv-danger-950/50 border-gv-danger-500 text-gv-danger-400',
        title: 'text-gv-danger-400',
        subtitle: 'text-gv-danger-400/80',
        line: 'bg-gradient-to-r from-gv-danger-500 to-gv-danger-500/0',
      };
    }
    if (step.done) {
      return {
        circle: 'bg-gv-success-950/50 border-gv-success-500 text-gv-success-400',
        title: 'text-gv-text-primary',
        subtitle: 'text-gv-text-secondary',
        line: 'bg-gradient-to-r from-gv-success-500 to-gv-success-500/0',
      };
    }
    if (step.active) {
      return {
        circle: 'bg-gv-accent-950/50 border-gv-accent-500 text-gv-accent-400',
        title: 'text-gv-text-primary',
        subtitle: 'text-gv-accent-400',
        line: 'bg-gradient-to-r from-gv-accent-500 to-gv-accent-500/0',
      };
    }
    return {
      circle: 'bg-gv-bg-tertiary border-gv-border-primary text-gv-text-tertiary',
      title: 'text-gv-text-tertiary',
      subtitle: 'text-gv-text-tertiary',
      line: 'bg-gv-border-primary',
    };
  };

  return (
    <div className="gv-card px-4 py-5 sm:px-5 animate-fade-in">
      <div className="relative">

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 relative z-10 items-center">
          {steps.map((step) => {
            const Icon = step.icon;
            const styles = getStepStyles(step);

            return (
              <div
                key={step.num}
                className="flex flex-col items-center md:items-start gap-3"
              >
                {/* Step Circle */}
                <div
                  className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 border-2 text-xs font-mono font-semibold transition-all duration-300 ease-smooth gpu-accelerated ${styles.circle}`}
                  style={{
                    boxShadow: step.active
                      ? '0 0 24px -6px rgb(111 156 235 / 0.65)'
                      : step.done
                      ? '0 0 20px -5px rgb(16 185 129 / 0.4)'
                      : step.error
                      ? '0 0 20px -5px rgb(244 63 94 / 0.4)'
                      : 'none',
                  }}
                >
                  {step.active ? (
                    <Loader2 className="w-5 h-5 animate-spin-slow" />
                  ) : step.done || step.error ? (
                    <Check className="w-5 h-5" />
                  ) : (
                    <Icon className="w-5 h-5" />
                  )}
                </div>

                {/* Connecting line per step (mobile) */}
                <div className="md:hidden w-0.5 h-8 bg-gv-border-primary" />

                {/* Content */}
                <div className="flex flex-col min-w-0 flex-1 text-center md:text-left mt-3">
                  <div className="flex items-center justify-center md:justify-start gap-2 flex-wrap">
                    <span className={`text-caption font-semibold truncate ${styles.title}`}>
                      {step.title}
                    </span>
                    {step.metric && (
                      <span className="gv-badge gv-badge-primary px-2 py-0.5 text-[10px] shrink-0">
                        {step.metric}
                      </span>
                    )}
                  </div>
                  <span className={`text-caption-sm truncate ${styles.subtitle}`}>
                    {step.subtitle}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}