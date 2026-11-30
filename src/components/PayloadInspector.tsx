import { useState } from 'react';
import { ChevronDown, ChevronUp, Code2, Lock } from 'lucide-react';

interface PayloadInspectorProps {
  sanitizedText: string;
}

export default function PayloadInspector({ sanitizedText }: PayloadInspectorProps) {
  const [expanded, setExpanded] = useState(false);

  const payload = JSON.stringify({ sanitizedText }, null, 2);

  if (!sanitizedText) {
    return null;
  }

  return (
    <div className="flex flex-col gap-2 animate-fade-in">
      <button
        type="button"
        onClick={() => setExpanded(!expanded)}
        className="gv-btn-ghost w-full justify-between"
      >
        <span className="flex items-center gap-2 gv-body-sm font-medium text-gv-text-primary">
          <Code2 className="w-4 h-4 text-gv-accent-400 shrink-0" />
          Inspect Exact JSON Sent to Cloud
        </span>
        {expanded ? (
          <ChevronUp className="w-4 h-4 text-gv-text-tertiary shrink-0 transition-transform duration-150" />
        ) : (
          <ChevronDown className="w-4 h-4 text-gv-text-tertiary shrink-0 transition-transform duration-150" />
        )}
      </button>

      {expanded && (
        <div className="gv-card p-3.5 overflow-auto max-h-60 border-gv-border-primary bg-gv-bg-code animate-slide-in-from-top">
          <pre className="gv-body-xs font-mono text-gv-success-400 overflow-x-auto leading-relaxed">
            {payload}
          </pre>
          <div className="mt-2.5 pt-2 border-t border-gv-border-primary flex items-center gap-1.5 gv-caption text-gv-text-tertiary">
            <Lock className="w-3 h-3 text-gv-success-400 shrink-0" />
            <span>
              Contains only tokenized <code className="gv-body-xs font-mono text-gv-text-secondary bg-gv-bg-tertiary px-1 rounded">sanitizedText</code> — zero raw PII or vault mappings leave your browser.
            </span>
          </div>
        </div>
      )}
    </div>
  );
}