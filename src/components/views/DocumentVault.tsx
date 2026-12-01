import { Fragment, useRef, useState } from 'react';
import {
  FileText,
  Upload,
  ArrowRight,
  LayoutGrid,
  List,
  ShieldCheck,
  Search,
  ChevronDown,
  Sparkles,
  Loader2,
} from 'lucide-react';
import type {
  VaultDocument,
  VaultDocumentAuditStatus,
} from '../../types/workspace';
import { sampleContracts } from '../../data/sampleContracts';
import { parseLocalFile } from '../../lib/fileParser';

const STATUS_BADGES: Record<VaultDocumentAuditStatus, string> = {
  Uploaded: 'gv-badge-secondary',
  Redacted: 'gv-badge-success',
  Audited: 'gv-badge-primary',
};

const COMPLIANCE_BADGES: Record<string, string> = {
  Pending: 'gv-badge-secondary',
  Compliant: 'gv-badge-success',
  'Review Required': 'gv-badge-warning',
  'Action Required': 'gv-badge-danger',
};

function getAuditStatus(doc: VaultDocument): VaultDocumentAuditStatus {
  if (doc.auditStatus) return doc.auditStatus;
  return (doc.tokenCount ?? doc.estimatedEntities) > 0 ? 'Redacted' : 'Uploaded';
}

function getTokenCount(doc: VaultDocument): number {
  return typeof doc.tokenCount === 'number'
    ? doc.tokenCount
    : doc.estimatedEntities;
}

function getTokenLabel(doc: VaultDocument): string {
  if (typeof doc.tokenCount === 'number') {
    return `${doc.tokenCount} tokens`;
  }
  if (doc.estimatedEntities > 0) {
    return `~${doc.estimatedEntities} PII`;
  }
  return 'Scan for PII';
}

function getRiskClass(score: number): string {
  if (score >= 70) return 'text-gv-danger-400';
  if (score >= 45) return 'text-gv-warning-400';
  return 'text-gv-success-400';
}

interface DocumentVaultProps {
  documents: VaultDocument[];
  onOpenDocument: (doc: VaultDocument) => void;
  onAddDocument: (name: string, content: string) => void;
  onLoadSample: (contractId: string) => void;
}

export default function DocumentVault({
  documents,
  onOpenDocument,
  onAddDocument,
  onLoadSample,
}: DocumentVaultProps) {
  const [layoutMode, setLayoutMode] = useState<'grid' | 'list'>('grid');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'name' | 'wordCount' | 'addedAt' | 'estimatedEntities'>('name');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [expandedDoc, setExpandedDoc] = useState<string | null>(null);
  const [isParsingFile, setIsParsingFile] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsParsingFile(true);
    setFileError(null);
    try {
      const content = await parseLocalFile(file);
      onAddDocument(file.name, content);
    } catch (err) {
      setFileError(err instanceof Error ? err.message : 'Failed to parse file.');
    } finally {
      setIsParsingFile(false);
      e.target.value = '';
    }
  };

  const filteredDocs = documents
    .filter((doc) => {
      const q = searchQuery.toLowerCase();
      return (
        doc.name.toLowerCase().includes(q) ||
        doc.content.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      const aVal = a[sortBy as keyof VaultDocument];
      const bVal = b[sortBy as keyof VaultDocument];
      if (
        aVal === undefined ||
        aVal === null ||
        bVal === undefined ||
        bVal === null
      )
        return 0;
      if (aVal < bVal) return sortDir === 'asc' ? -1 : 1;
      if (aVal > bVal) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });

  const handleSort = (field: 'name' | 'wordCount' | 'addedAt' | 'estimatedEntities') => {
    if (field === sortBy) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortDir('asc');
    }
  };

  const SortIcon = ({ field }: { field: string }) => {
    if (sortBy !== field) return <ChevronDown className="w-3.5 h-3.5" />;
    return (
      <ChevronDown
        className={`w-3.5 h-3.5 transition-transform ${sortDir === 'desc' ? 'rotate-180' : ''}`}
      />
    );
  };

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-8 animate-fade-in">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gv-accent-400">
            Local library
          </p>
          <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-gv-text-primary sm:text-4xl">
            Document{' '}
            <span className="bg-gradient-to-r from-[#98B9F2] via-[#6F9CEB] to-[#918EF4] bg-clip-text text-transparent">
              Vault
            </span>
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-gv-text-secondary">
            Pre-loaded sample contracts and locally uploaded agreements stored strictly in browser memory.
          </p>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gv-text-tertiary" />
            <input
              type="text"
              placeholder="Search documents..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="gv-input pl-9 w-64 sm:w-80"
            />
          </div>

          {/* View Toggle */}
          <div className="inline-flex rounded-lg border border-gv-border-primary bg-gv-bg-secondary p-0.5">
            <button
              type="button"
              onClick={() => setLayoutMode('grid')}
              className={`p-1.5 rounded-md transition-all ${
                layoutMode === 'grid'
                  ? 'bg-gv-bg-primary text-gv-accent-400 shadow-sm'
                  : 'text-gv-text-tertiary hover:text-gv-text-secondary'
              }`}
              title="Grid view"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setLayoutMode('list')}
              className={`p-1.5 rounded-md transition-all ${
                layoutMode === 'list'
                  ? 'bg-gv-bg-primary text-gv-accent-400 shadow-sm'
                  : 'text-gv-text-tertiary hover:text-gv-text-secondary'
              }`}
              title="List view"
            >
              <List className="w-4 h-4" />
            </button>
          </div>

          {/* Upload Button */}
          <input
            ref={fileInputRef}
            type="file"
            accept=".txt,.md,.pdf,.docx,.png,.jpg,.jpeg"
            onChange={handleUpload}
            className="hidden"
          />
          <button
            type="button"
            disabled={isParsingFile}
            onClick={() => fileInputRef.current?.click()}
            className="gv-btn-primary gap-2"
          >
            {isParsingFile ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Upload className="w-4 h-4" />
            )}
            {isParsingFile ? 'Parsing...' : 'Upload Agreement'}
          </button>
        </div>
      </div>

      {fileError && (
        <p className="text-xs text-gv-danger-400 -mt-4">{fileError}</p>
      )}

      {/* Grid or List */}
      {layoutMode === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredDocs.length === 0 ? (
            <div className="col-span-full gv-dropzone animate-fade-in">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-gv-accent-500/40 bg-gradient-to-br from-gv-accent-500/20 to-gv-accent-600/10 text-gv-accent-300 shadow-glow">
                <FileText className="h-6 w-6" />
              </span>
              <p className="max-w-md text-sm text-gv-text-secondary">
                {searchQuery
                  ? `No documents match "${searchQuery}". Try a different search term.`
                  : 'No documents in the vault yet. Upload an agreement or load a sample contract.'}
              </p>
              {!searchQuery && (
                <>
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
                </>
              )}
            </div>
          ) : (
            filteredDocs.map((doc) => {
              const isExpanded = expandedDoc === doc.id;
              return (
                <div
                  key={doc.id}
                  className="gv-card p-5 flex flex-col justify-between gap-3 hover-lift animate-slide-in-from-top"
                >
                  <div className="flex flex-col gap-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="w-9 h-9 rounded-lg bg-gv-bg-tertiary border border-gv-border-primary flex items-center justify-center shrink-0">
                        <FileText className="w-4 h-4 text-gv-accent-400" />
                      </div>
                      <span
                        className={`gv-badge ${STATUS_BADGES[getAuditStatus(doc)]}`}
                      >
                        {getAuditStatus(doc)}
                      </span>
                    </div>

                    <div>
                      <h3 className="gv-body font-semibold text-gv-text-primary truncate">
                        {doc.name}
                      </h3>
                      <p className="gv-caption text-gv-text-tertiary mt-1 line-clamp-2 leading-relaxed">
                        {doc.content.slice(0, 160)}...
                      </p>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="animate-fade-in rounded-xl border border-gv-accent-500/25 bg-gv-bg-secondary/60 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="gv-caption uppercase tracking-wider text-gv-text-tertiary">
                          Document preview
                        </span>
                        <span className="gv-caption font-mono text-gv-accent-300">
                          {doc.content.length} chars
                        </span>
                      </div>
                      <p className="mt-2 max-h-40 overflow-y-auto whitespace-pre-wrap font-mono text-[11px] leading-relaxed text-gv-text-secondary">
                        {doc.content.slice(0, 600)}
                        {doc.content.length > 600 ? '…' : ''}
                      </p>
                      {doc.sanitizedText && (
                        <div className="mt-3 border-t border-gv-border-primary pt-2">
                          <span className="gv-caption uppercase tracking-wider text-gv-success-400">
                            Redacted payload
                          </span>
                          <p className="mt-1 max-h-32 overflow-y-auto whitespace-pre-wrap font-mono text-[11px] leading-relaxed text-gv-text-tertiary">
                            {doc.sanitizedText.slice(0, 500)}
                            {doc.sanitizedText.length > 500 ? '…' : ''}
                          </p>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="pt-3 border-t border-gv-border-primary flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-3 gv-caption font-mono text-gv-text-tertiary">
                      <span>{doc.wordCount} words</span>
                      <span className="inline-flex items-center gap-1 text-gv-success-400">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        {getTokenLabel(doc)}
                      </span>
                      <span title="Added to vault">Added {doc.addedAt}</span>
                      {doc.riskScore != null && (
                        <span className={getRiskClass(doc.riskScore)}>
                          Risk {doc.riskScore}/100
                        </span>
                      )}
                      {doc.compliance && (
                        <span className={`gv-badge ${COMPLIANCE_BADGES[doc.compliance.status] ?? 'gv-badge-secondary'}`}>
                          {doc.compliance.status}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-expanded={isExpanded}
                        onClick={() => setExpandedDoc(isExpanded ? null : doc.id)}
                        className="gv-btn-ghost gv-btn-sm gap-1"
                      >
                        {isExpanded ? 'Hide' : 'Preview'}
                        <ChevronDown
                          className={`w-3.5 h-3.5 transition-transform duration-300 ${
                            isExpanded ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenDocument(doc)}
                        className="gv-btn-ghost gv-btn-sm gap-1.5"
                      >
                        Open
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : (
        <div className="gv-card overflow-hidden animate-slide-in-from-top">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gv-bg-secondary/50 border-b border-gv-border-primary gv-caption font-semibold uppercase tracking-wider text-gv-text-tertiary">
                  <th className="py-3 px-4 sm:px-6 cursor-pointer hover:text-gv-text-secondary" onClick={() => handleSort('name')}>
                    <div className="flex items-center gap-1.5">
                      Document Name
                      <SortIcon field="name" />
                    </div>
                  </th>
                  <th className="py-3 px-4 cursor-pointer hover:text-gv-text-secondary" onClick={() => handleSort('wordCount')}>
                    <div className="flex items-center gap-1.5">
                      Length
                      <SortIcon field="wordCount" />
                    </div>
                  </th>
                  <th className="py-3 px-4 cursor-pointer hover:text-gv-text-secondary" onClick={() => handleSort('estimatedEntities')}>
                    <div className="flex items-center gap-1.5">
                      PII Tokens
                      <SortIcon field="estimatedEntities" />
                    </div>
                  </th>
                  <th className="py-3 px-4">Audit Status</th>
                  <th className="py-3 px-4 sm:px-6 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gv-border-primary gv-body-sm">
                {filteredDocs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 sm:py-12 text-center">
                      <div className="flex flex-col items-center gap-3 animate-fade-in">
                        <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-gv-accent-500/40 bg-gradient-to-br from-gv-accent-500/20 to-gv-accent-600/10 text-gv-accent-300 shadow-glow">
                          <FileText className="h-6 w-6" />
                        </span>
                        <p className="max-w-md text-sm text-gv-text-secondary">
                          {searchQuery
                            ? `No documents match "${searchQuery}". Try a different search term.`
                            : 'No documents in the vault yet. Upload an agreement or load a sample contract.'}
                        </p>
                        {!searchQuery && (
                          <>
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
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredDocs.map((doc) => {
                    const isExpanded = expandedDoc === doc.id;
                    return (
                      <Fragment key={doc.id}>
                        <tr className="hover:bg-gv-bg-secondary/50 transition-colors animate-fade-in">
                          <td className="py-3.5 px-4 sm:px-6">
                            <div className="gv-body-sm font-semibold text-gv-text-primary">
                              {doc.name}
                            </div>
                            <div className="gv-caption text-gv-text-tertiary">
                              Added {doc.addedAt}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 gv-caption font-mono text-gv-text-tertiary">
                            {doc.wordCount} words
                          </td>
                          <td className="py-3.5 px-4 gv-caption font-mono text-gv-success-400">
                            {getTokenLabel(doc)}
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className={`gv-badge ${STATUS_BADGES[getAuditStatus(doc)]}`}>
                                {getAuditStatus(doc)}
                              </span>
                              {doc.riskScore != null && (
                                <span className={`gv-caption font-mono ${getRiskClass(doc.riskScore)}`}>
                                  Risk {doc.riskScore}/100
                                </span>
                              )}
                              {doc.compliance && (
                                <span className={`gv-badge ${COMPLIANCE_BADGES[doc.compliance.status] ?? 'gv-badge-secondary'}`}>
                                  {doc.compliance.status}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 sm:px-6 text-right">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                aria-expanded={isExpanded}
                                onClick={() =>
                                  setExpandedDoc(isExpanded ? null : doc.id)
                                }
                                className="gv-btn-ghost gv-btn-sm gap-1"
                              >
                                {isExpanded ? 'Hide' : 'Preview'}
                                <ChevronDown
                                  className={`w-3.5 h-3.5 transition-transform duration-300 ${
                                    isExpanded ? 'rotate-180' : ''
                                  }`}
                                />
                              </button>
                              <button
                                type="button"
                                onClick={() => onOpenDocument(doc)}
                                className="gv-btn-ghost gv-btn-sm gap-1.5"
                              >
                                Open
                                <ArrowRight className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                        {isExpanded && (
                          <tr className="bg-gv-bg-secondary/40 animate-fade-in">
                            <td colSpan={5} className="px-4 pb-4 pt-1 sm:px-6">
                              <div className="rounded-xl border border-gv-accent-500/25 bg-gv-bg-tertiary/70 p-4">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="gv-caption uppercase tracking-wider text-gv-text-tertiary">
                                    Document preview
                                  </span>
                                  <span className="gv-caption font-mono text-gv-accent-300">
                                    {doc.content.length} chars
                                  </span>
                                </div>
                                <p className="mt-2 max-h-48 overflow-y-auto whitespace-pre-wrap font-mono text-[11px] leading-relaxed text-gv-text-secondary">
                                  {doc.content.slice(0, 800)}
                                  {doc.content.length > 800 ? '…' : ''}
                                </p>
                                {doc.sanitizedText && (
                                  <div className="mt-3 border-t border-gv-border-primary pt-3">
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="gv-caption uppercase tracking-wider text-gv-success-400">
                                        Redacted payload
                                      </span>
                                      <span className="gv-caption font-mono text-gv-success-400">
                                        {getTokenCount(doc)} tokens
                                      </span>
                                    </div>
                                    <p className="mt-2 max-h-40 overflow-y-auto whitespace-pre-wrap font-mono text-[11px] leading-relaxed text-gv-text-tertiary">
                                      {doc.sanitizedText.slice(0, 600)}
                                      {doc.sanitizedText.length > 600 ? '…' : ''}
                                    </p>
                                  </div>
                                )}
                                {doc.auditResult && (
                                  <div className="mt-3 border-t border-gv-border-primary pt-3">
                                    <span className="gv-caption uppercase tracking-wider text-gv-accent-300">
                                      Latest audit finding
                                    </span>
                                    <p className="mt-1 text-xs leading-relaxed text-gv-text-secondary">
                                      {doc.auditResult.summary}
                                    </p>
                                  </div>
                                )}
                              </div>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Results count */}
          <div className="p-3 sm:p-4 border-t border-gv-border-primary bg-gv-bg-secondary/50 flex items-center justify-between">
            <span className="gv-caption text-gv-text-tertiary">
              Showing <span className="font-mono text-gv-text-secondary">{filteredDocs.length}</span> of{' '}
              <span className="font-mono text-gv-text-secondary">{documents.length}</span> documents
            </span>
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="gv-btn-ghost gv-btn-sm gap-1.5 text-gv-text-tertiary hover:text-gv-text-primary"
              >
                Clear search
                <ChevronDown className="w-3.5 h-3.5 rotate-180" />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}