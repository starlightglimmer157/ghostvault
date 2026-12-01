import { useState, useRef, useEffect } from 'react';
import {
  ShieldCheck,
  ScanSearch,
  Plus,
  AlertCircle,
  RotateCcw,
  Columns2,
  Highlighter,
  Upload,
  UploadCloud,
  Cpu,
  Clock,
  Loader2,
  Sparkles,
  FileText,
  ArrowRight,
  CheckCircle2,
  X,
} from 'lucide-react';
import type { Entity, EntityType } from '../../lib/hybridAi';
import { parseLocalFile } from '../../lib/fileParser';
import { sampleContracts } from '../../data/sampleContracts';
import EntityReviewList from '../EntityReviewList';
import PayloadInspector from '../PayloadInspector';

interface LeftScrubbingPaneProps {
  rawText: string;
  onTextChange: (text: string) => void;
  onScan: () => void;
  onRetry: () => void;
  scanStatus: 'idle' | 'scanning' | 'complete' | 'error';
  scanError: string | null;
  entities: Entity[];
  onToggleEntity: (token: string) => void;
  onRemoveEntity: (token: string) => void;
  onAddCustom: (value: string, type: EntityType) => void;
  sanitizedText: string;
  localLatency: number;
  engineUsed: string;
  onLoadSample: (contractId: string) => void;
  onClearWorkspace: () => void;
  onUploadDocument: (name: string, content: string) => void;
}

const TOKEN_BADGE_COLORS: Record<string, string> = {
  PERSON: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
  ORG: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
  LOCATION: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  EMAIL: 'bg-sky-500/20 text-sky-300 border-sky-500/40',
  PHONE: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40',
  CUSTOM: 'bg-purple-500/20 text-purple-300 border-purple-500/40',
};

export default function LeftScrubbingPane({
  rawText,
  onTextChange,
  onScan,
  onRetry,
  scanStatus,
  scanError,
  entities,
  onToggleEntity,
  onRemoveEntity,
  onAddCustom,
  sanitizedText,
  localLatency,
  engineUsed,
  onLoadSample,
  onClearWorkspace,
  onUploadDocument,
}: LeftScrubbingPaneProps) {
  const [viewMode, setViewMode] = useState<'split' | 'diff'>('split');
  const [customWord, setCustomWord] = useState('');
  const [customType, setCustomType] = useState<EntityType>('PERSON');
  const [isDragging, setIsDragging] = useState(false);
  const [isParsingFile, setIsParsingFile] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [flashHighlight, setFlashHighlight] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const enabledCount = entities.filter((e) => e.enabled).length;
  const scanComplete = scanStatus === 'complete';
  const isScanning = scanStatus === 'scanning';

  useEffect(() => {
    if (scanStatus === 'complete') {
      setFlashHighlight(true);
      const timer = setTimeout(() => setFlashHighlight(false), 1800);
      return () => clearTimeout(timer);
    }
  }, [scanStatus]);

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customWord.trim()) return;
    onAddCustom(customWord.trim(), customType);
    setCustomWord('');
  };

  const processFile = async (file: File) => {
    setIsParsingFile(true);
    setFileError(null);
    try {
      const text = await parseLocalFile(file);
      // Register the parsed file in the shared vault first, then stage it in
      // the Workbench. The vault entry is updated by the scan/audit pipeline.
      onUploadDocument(file.name, text);
    } catch (err) {
      setFileError(err instanceof Error ? err.message : 'Failed to parse file.');
    } finally {
      setIsParsingFile(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    void processFile(file);
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    void processFile(file);
  };

  const handleClearWorkspace = () => {
    fileInputRef.current && (fileInputRef.current.value = '');
    onClearWorkspace();
  };

  // Disable Clear when there's nothing to clear: no raw text, no entities, no sanitized output
  const canClear = rawText.trim() !== '' || entities.length > 0 || sanitizedText !== '';

  const renderHighlightedSanitized = () => {
    if (!scanComplete || !sanitizedText) {
      return (
        <p className="gv-body-sm text-gv-text-tertiary italic animate-fade-in">
          Run local scan to preview the tokenized payload that will be sent to the cloud.
        </p>
      );
    }

    const parts = sanitizedText.split(/(\[[A-Z]+_\d+\])/g);
    const tokenLookup = new Map(entities.map((e) => [e.token, e]));
    return parts.map((part, idx) => {
      const match = part.match(/^\[([A-Z]+)_\d+\]$/);
      if (match) {
        const type = match[1];
        const entity = tokenLookup.get(part);
        const colorClasses =
          TOKEN_BADGE_COLORS[type] || 'bg-gv-accent-500/20 text-gv-accent-300 border-gv-accent-500/40';
        return (
          <button
            key={idx}
            type="button"
            onClick={() => onToggleEntity(part)}
            title={entity ? `Original: "${entity.realValue}" — Click to restore` : 'Click to restore'}
            className={`inline-flex items-center gap-1 mx-0.5 px-1.5 py-0.5 rounded border font-semibold whitespace-nowrap transition-opacity hover:opacity-80 cursor-pointer ${colorClasses}`}
          >
            <span>{part}</span>
            <span aria-hidden="true" className="text-[10px] leading-none opacity-75">
              ×
            </span>
          </button>
        );
      }
      return (
        <span key={idx} className="gv-text-primary">
          {part}
        </span>
      );
    });
  };

  const renderDiffHighlights = () => {
    if (!rawText.trim()) {
      return (
        <p className="gv-body-sm text-gv-text-tertiary italic animate-fade-in">
          Load a contract or paste text to inspect local PII redaction diffs.
        </p>
      );
    }
    if (!scanComplete) {
      return (
        <p className="gv-body-sm text-gv-text-tertiary italic animate-fade-in">
          Click &ldquo;1. Scan Locally (On-Device)&rdquo; to generate diff highlights.
        </p>
      );
    }

    const parts = sanitizedText.split(/(\[[A-Z]+_\d+\])/g);
    const tokenLookup = new Map(entities.map((e) => [e.token, e]));

    return parts.map((part, idx) => {
      const match = part.match(/^\[([A-Z]+)_\d+\]$/);
      if (match) {
        const entity = tokenLookup.get(part);
        return (
          <span
            key={idx}
            className="inline-flex items-center mx-0.5 whitespace-nowrap"
          >
            {entity && (
              <>
                <span className="bg-rose-500/15 text-rose-300 line-through decoration-rose-400 border border-rose-500/30 px-1.5 py-0.5 rounded-l">
                  {entity.realValue}
                </span>
                <span className="px-1 text-gv-text-tertiary">→</span>
              </>
            )}
            <span className="bg-emerald-500/20 text-emerald-300 font-semibold border border-emerald-500/40 px-1.5 py-0.5 rounded-r">
              {part}
            </span>
          </span>
        );
      }
      return (
        <span key={idx} className="gv-text-primary">
          {part}
        </span>
      );
    });
  };

  return (
    <section className="gv-card flex flex-col overflow-hidden animate-fade-in">
      {/* Pane Header */}
      <div className="px-4 sm:px-5 py-3.5 border-b border-gv-border-primary flex items-center justify-between gap-3 flex-wrap bg-gv-bg-secondary/50">
        <div className="flex items-center gap-2.5">
          <span className="w-6 h-6 rounded-md bg-gv-accent-950/50 border border-gv-accent-500/30 text-gv-accent-400 font-mono text-xs font-bold flex items-center justify-center">
            L
          </span>
          <div>
            <h2 className="gv-heading-sm text-gv-text-primary">
              Local Ingestion & PII Redaction
            </h2>
            <p className="gv-caption text-gv-text-tertiary">
              Browser-only scrubbing before any cloud transmission
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Latency Pill */}
          <span
            className={`gv-badge hidden sm:inline-flex ${
              localLatency > 0 ? 'gv-badge-info' : 'gv-badge-secondary'
            }`}
          >
            <Clock className="w-3 h-3" />
            {localLatency > 0 ? `${Math.round(localLatency)}ms` : 'Local engine ready'}
          </span>

          {/* Split View / Diff Highlights Toggle */}
          <div className="inline-flex rounded-lg border border-gv-border-primary bg-gv-bg-tertiary p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('split')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md gv-caption font-medium transition-all duration-150 ${
                viewMode === 'split'
                  ? 'gv-card text-gv-text-primary shadow-sm'
                  : 'text-gv-text-tertiary hover:text-gv-text-primary'
              }`}
            >
              <Columns2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Split View</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('diff')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md gv-caption font-medium transition-all duration-150 ${
                viewMode === 'diff'
                  ? 'gv-card text-gv-text-primary shadow-sm'
                  : 'text-gv-text-tertiary hover:text-gv-text-primary'
              }`}
            >
              <Highlighter className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Diff Highlights</span>
            </button>
          </div>
        </div>
      </div>

      {/* Pane Body */}
      <div className="p-4 sm:p-5 flex flex-col gap-5">
        {viewMode === 'split' ? (
          <>
            {/* Empty-state dropzone / sample contract loader */}
            {!rawText.trim() && (
              <div
                className={`gv-dropzone animate-fade-in ${isDragging ? 'gv-dropzone-active' : ''}`}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
              >
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-gv-accent-500/40 bg-gradient-to-br from-gv-accent-500/20 to-gv-accent-600/10 text-gv-accent-300 shadow-glow">
                  <UploadCloud className="h-6 w-6" />
                </span>
                <div className="space-y-1">
                  <h3 className="font-display text-lg font-bold text-gv-text-primary">
                    Drop a contract to begin
                  </h3>
                  <p className="mx-auto max-w-md text-sm leading-relaxed text-gv-text-secondary">
                    Drag &amp; drop a <span className="font-mono text-gv-accent-300">.txt</span> or{' '}
                    <span className="font-mono text-gv-accent-300">.md</span> file, paste below, or
                    start instantly with a sample contract.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isParsingFile}
                  onClick={() => fileInputRef.current?.click()}
                  className="gv-btn-primary gap-2"
                >
                  {isParsingFile ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Upload className="h-4 w-4" />
                  )}
                  {isParsingFile ? 'Parsing...' : 'Upload .pdf / .docx / .txt / .md'}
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
                <p className="inline-flex items-center gap-1.5 text-[11px] font-medium text-gv-text-tertiary">
                  <FileText className="h-3.5 w-3.5" />
                  Live data is populated locally the moment you choose a sample.
                </p>
              </div>
            )}

            {/* Raw Contract Input */}
            <div className="flex flex-col gap-2 animate-slide-in-from-top">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <label
                  htmlFor="raw-contract-input"
                  className="text-xs font-bold uppercase tracking-wider text-gv-accent-300"
                >
                  Raw Contract Text
                </label>
                <div className="flex items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".txt,.md,.pdf,.docx,.png,.jpg,.jpeg"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => onLoadSample(sampleContracts[0].id)}
                    className="gv-btn-ghost gv-btn-sm gap-1.5 border border-gv-border-primary bg-gv-bg-tertiary/70 hover:border-gv-accent-500/50"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-gv-accent-400" />
                    <span className="hidden sm:inline">Load Sample Contract</span>
                  </button>
                  <button
                    type="button"
                    disabled={isParsingFile}
                    onClick={() => fileInputRef.current?.click()}
                    className="gv-btn-ghost gv-btn-sm gap-1.5 border border-gv-border-primary bg-gv-bg-tertiary/70 hover:border-gv-accent-500/50"
                  >
                    {isParsingFile ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Upload className="w-3.5 h-3.5" />
                    )}
                    <span className="hidden sm:inline">
                      {isParsingFile ? 'Parsing...' : 'Upload'}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={!canClear}
                    onClick={handleClearWorkspace}
                    className="gv-btn-ghost gv-btn-sm gap-1.5 border border-gv-border-primary bg-gv-bg-tertiary/70 hover:border-gv-accent-500/50 opacity-50 hover:opacity-100 transition-opacity disabled:cursor-not-allowed"
                    title="Clear workspace"
                  >
                    <X className="w-3.5 h-3.5 text-gv-text-tertiary" />
                    <span className="hidden sm:inline">Clear</span>
                  </button>
                </div>
              </div>

              {fileError && (
                <p className="text-xs text-gv-danger-400">{fileError}</p>
              )}

              <textarea
                id="raw-contract-input"
                value={rawText}
                onChange={(e) => onTextChange(e.target.value)}
                placeholder="Paste your lease, offer letter, or loan agreement here..."
                rows={8}
                className="gv-textarea font-mono text-body-xs bg-gv-bg-tertiary border-gv-border-primary placeholder-gv-text-tertiary"
              />

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={onScan}
                  disabled={isScanning || !rawText.trim()}
                  className="gv-btn-primary flex-1 gap-2"
                >
                  {isScanning ? (
                    <Loader2 className="w-4 h-4 animate-spin-slow" />
                  ) : (
                    <ScanSearch className="w-4 h-4" />
                  )}
                  <span>
                    {isScanning
                      ? 'Scanning Locally (On-Device)...'
                      : '1. Scan Locally (On-Device)'}
                  </span>
                </button>
              </div>
            </div>

            {/* Scan Error Banner */}
            {scanError && (
              <div className="gv-card gv-card-elevated border-gv-danger-500/30 bg-gv-danger-950/20 animate-slide-in-from-top">
                <div className="flex items-start justify-between gap-3 p-3.5">
                  <div className="flex items-start gap-2 flex-1">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-gv-danger-400" />
                    <div>
                      <strong className="gv-body-sm text-gv-danger-300">Local Scan Error:</strong>{' '}
                      <span className="gv-body-sm text-gv-danger-400">{scanError}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onRetry}
                    className="gv-btn-danger gv-btn-sm gap-1 shrink-0"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Retry
                  </button>
                </div>
              </div>
            )}

            {/* Detected Entities Review */}
            {scanComplete && (
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-gv-accent-300">
                    Detected PII Entities ({enabledCount} active)
                  </span>
                  {engineUsed && (
                    <span className="gv-badge gv-badge-primary">
                      <Cpu className="w-3 h-3" />
                      {engineUsed}
                    </span>
                  )}
                </div>

                <EntityReviewList
                  entities={entities}
                  onToggleEntity={onToggleEntity}
                  onRemoveEntity={onRemoveEntity}
                />

                {/* Custom Word Redaction Bar */}
                <form
                  onSubmit={handleAddSubmit}
                  className="pt-2 flex flex-col gap-1.5"
                >
                  <span className="text-xs font-bold uppercase tracking-wider text-gv-accent-300">
                    + Add Custom Word to Redact
                  </span>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={customWord}
                      onChange={(e) => setCustomWord(e.target.value)}
                      placeholder="Enter sensitive term or name..."
                      className="gv-input gv-input-sm flex-1"
                    />
                    <select
                      value={customType}
                      onChange={(e) =>
                        setCustomType(e.target.value as EntityType)
                      }
                      className="gv-select gv-input-sm w-full sm:w-auto"
                    >
                      <option value="PERSON">Person</option>
                      <option value="ORG">Organization</option>
                      <option value="LOCATION">Location</option>
                      <option value="EMAIL">Email</option>
                      <option value="PHONE">Phone</option>
                      <option value="CUSTOM">Custom / Other</option>
                    </select>
                    <button
                      type="submit"
                      disabled={!customWord.trim()}
                      className="gv-btn-primary gv-btn-sm gap-1.5 shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Add</span>
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* Redacted Sanitized Payload Viewer */}
            <div className="flex flex-col gap-2.5 pt-2 border-t border-gv-border-primary animate-fade-in">
              {scanComplete && (
                <div className="flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-300">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                  <span>
                    ✓ Scan complete: {enabledCount} PII{' '}
                    {enabledCount === 1 ? 'entity' : 'entities'} redacted in{' '}
                    {(localLatency / 1000).toFixed(2)}s — review sanitized payload below
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-gv-accent-300">
                  Redacted Sanitized Payload
                </span>
                <span
                  className={`gv-badge ${
                    engineUsed === 'Gemini Nano (On-Device)'
                      ? 'gv-badge-success'
                      : 'gv-badge-warning'
                  }`}
                >
                  {engineUsed === 'Gemini Nano (On-Device)' ? (
                    <ShieldCheck className="w-3.5 h-3.5" />
                  ) : (
                    <AlertCircle className="w-3.5 h-3.5" />
                  )}
                  {engineUsed === 'Gemini Nano (On-Device)'
                    ? `${enabledCount} ${
                        enabledCount === 1 ? 'Identifier' : 'Identifiers'
                      } Tokenized • Ready for Cloud`
                    : 'Regex-Only Scan • Names/Addresses Unmasked'}
                </span>
              </div>

              <div
                className={`gv-card p-3.5 max-h-56 overflow-y-auto whitespace-pre-wrap font-mono gv-body-xs leading-relaxed transition-all duration-500 ${
                  flashHighlight
                    ? 'border-emerald-400 ring-2 ring-emerald-500/40'
                    : ''
                }`}
              >
                {renderHighlightedSanitized()}
              </div>

              <PayloadInspector sanitizedText={sanitizedText} />
            </div>
          </>
        ) : (
          /* Diff Highlights Mode */
          <div className="flex flex-col gap-3 animate-fade-in">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <span className="gv-caption text-gv-text-tertiary">
                Inline Redaction Diff (Raw &rarr; Tokenized)
              </span>
              <span className="gv-badge gv-badge-success">
                <ShieldCheck className="w-3.5 h-3.5" />
                {enabledCount} Entities Scrubbed
              </span>
            </div>

            <div className="gv-card p-4 overflow-y-auto max-h-[540px] whitespace-pre-wrap font-mono gv-body-xs leading-relaxed">
              {renderDiffHighlights()}
            </div>

            <PayloadInspector sanitizedText={sanitizedText} />
          </div>
        )}
      </div>
    </section>
  );
}