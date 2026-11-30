import { Fragment, useState } from 'react';
import {
  ScrollText,
  Filter,
  Download,
  RotateCcw,
  Zap,
  Lock,
  Cloud,
  Sparkles,
  ArrowRight,
  ChevronDown,
  FileText,
  ShieldCheck,
} from 'lucide-react';
import type { AuditLogEntry } from '../../types/workspace';
import { sampleContracts } from '../../data/sampleContracts';

interface AuditLogsViewProps {
  logs: AuditLogEntry[];
  onLoadSample: (contractId: string) => void;
}

const STAGE_CONFIG: Record<string, { icon: string; color: string; bg: string }> = {
  Ingestion: { icon: 'FileText', color: 'text-gv-accent-400', bg: 'gv-badge-primary/20 border-gv-accent-500/30' },
  'Local Redaction': { icon: 'ShieldCheck', color: 'text-gv-success-400', bg: 'gv-badge-success/20 border-gv-success-500/30' },
  'Local Scan': { icon: 'Zap', color: 'text-gv-accent-400', bg: 'gv-badge-primary/20 border-gv-accent-500/30' },
  Sanitization: { icon: 'Lock', color: 'text-gv-success-400', bg: 'gv-badge-success/20 border-gv-success-500/30' },
  'Cloud Audit': { icon: 'Cloud', color: 'text-gv-warning-400', bg: 'gv-badge-warning/20 border-gv-warning-500/30' },
  Rehydration: { icon: 'RotateCcw', color: 'text-gv-info-400', bg: 'gv-badge-info/20 border-gv-info-500/30' },
};

const STATUS_CONFIG: Record<string, string> = {
  success: 'gv-badge-success',
  warning: 'gv-badge-warning',
  error: 'gv-badge-danger',
  pending: 'gv-badge-primary',
};

const STAGE_ICON_COMPONENTS = {
  FileText,
  ShieldCheck,
  Zap,
  Lock,
  Cloud,
  RotateCcw,
};

const getStageIcon = (stage: string) => {
  const config = STAGE_CONFIG[stage] || STAGE_CONFIG['Local Scan'];
  const Icon = STAGE_ICON_COMPONENTS[config.icon as keyof typeof STAGE_ICON_COMPONENTS] || Zap;
  return (
    <div className={`w-8 h-8 rounded-lg border flex items-center justify-center ${config.bg}`}>
      <Icon className={`w-4 h-4 ${config.color}`} />
    </div>
  );
};

export default function AuditLogsView({ logs, onLoadSample }: AuditLogsViewProps) {
  const [filterStage, setFilterStage] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const stages = ['all', ...new Set(logs.map((l) => l.stage))];
  const statuses = ['all', ...new Set(logs.map((l) => l.status))];

  const filteredLogs = logs
    .filter((log) => {
      if (filterStage !== 'all' && log.stage !== filterStage) return false;
      if (filterStatus !== 'all' && log.status !== filterStatus) return false;
      if (
        searchQuery &&
        !log.action.toLowerCase().includes(searchQuery.toLowerCase()) &&
        !log.detail.toLowerCase().includes(searchQuery.toLowerCase()) &&
        !log.engine.toLowerCase().includes(searchQuery.toLowerCase())
      ) {
        return false;
      }
      return true;
    });

  const getStatusBadge = (status: string) => (
    <span className={`gv-badge gv-badge-sm ${STATUS_CONFIG[status] || 'gv-badge-secondary'}`}>
      {status.charAt(0).toUpperCase() + status.slice(1)}
    </span>
  );

  const exportLogs = () => {
    // Escape embedded double quotes and neutralize CSV formula injection by
    // prefixing cells that begin with =, +, -, or @ with a single quote.
    const csvCell = (cell: string) => {
      let s = String(cell ?? '');
      if (/^[=+\-@]/.test(s)) s = `'${s}`;
      s = s.replace(/"/g, '""');
      return `"${s}"`;
    };

    const csv = [
      ['Timestamp', 'Stage', 'Action', 'Detail', 'Engine', 'Latency (ms)', 'Status'],
      ...filteredLogs.map((log) => [
        log.timestamp,
        log.stage,
        log.action,
        log.detail,
        log.engine,
        log.latencyMs !== undefined ? String(Math.round(log.latencyMs)) : '',
        log.status,
      ]),
    ]
      .map((row) => row.map(csvCell).join(','))
      .join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ghostvault-audit-logs-${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-8">
      <div className="flex flex-wrap items-start justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gv-accent-400">
            Pipeline telemetry
          </p>
          <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-gv-text-primary sm:text-4xl">
            Security &amp; Pipeline{' '}
            <span className="bg-gradient-to-r from-[#98B9F2] via-[#6F9CEB] to-[#918EF4] bg-clip-text text-transparent">
              Audit Logs
            </span>
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-gv-text-secondary">
            Chronological telemetry of local PII scans, tokenizations, and cloud audit dispatches.
          </p>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          <span className="gv-badge gv-badge-secondary font-mono">
            {filteredLogs.length} / {logs.length} events
          </span>
          <button type="button" onClick={exportLogs} className="gv-btn-secondary gap-2">
            <Download className="w-4 h-4" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="gv-card p-4 flex flex-col sm:flex-row items-start sm:items-center gap-3 animate-slide-in-from-top">
        <div className="relative flex-1 sm:w-64">
          <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gv-text-tertiary" />
          <input
            type="text"
            placeholder="Filter actions, details, engines..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="gv-input pl-9"
          />
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={filterStage}
            onChange={(e) => setFilterStage(e.target.value)}
            className="gv-select min-w-[150px]"
          >
            {stages.map((stage) => (
              <option key={stage} value={stage}>
                {stage === 'all' ? 'All Stages' : stage}
              </option>
            ))}
          </select>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="gv-select min-w-[130px]"
          >
            {statuses.map((status) => (
              <option key={status} value={status}>
                {status === 'all' ? 'All Statuses' : status.charAt(0).toUpperCase() + status.slice(1)}
              </option>
            ))}
          </select>
          {(filterStage !== 'all' || filterStatus !== 'all' || searchQuery) && (
            <button
              type="button"
              onClick={() => {
                setFilterStage('all');
                setFilterStatus('all');
                setSearchQuery('');
              }}
              className="gv-btn-ghost gv-btn-sm gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Clear filters
            </button>
          )}
        </div>
      </div>

      {/* Logs Table */}
      <div className="gv-card overflow-hidden animate-slide-in-from-top">
        {filteredLogs.length === 0 ? (
          <div className="gv-dropzone m-6 animate-fade-in border-0 bg-transparent p-6 sm:m-10">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-gv-accent-500/40 bg-gradient-to-br from-gv-accent-500/20 to-gv-accent-600/10 text-gv-accent-300 shadow-glow">
              <ScrollText className="h-6 w-6" />
            </div>
            <p className="max-w-md text-sm text-gv-text-secondary">
              {logs.length === 0
                ? 'No pipeline events recorded yet. Load a sample to populate live telemetry logs instantly.'
                : 'No events match the current filters. Try adjusting your search or filter criteria.'}
            </p>
            {logs.length === 0 && (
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
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gv-bg-secondary/50 border-b border-gv-border-primary gv-caption font-semibold uppercase tracking-wider text-gv-text-tertiary">
                  <th className="py-3 px-4 sm:px-6">Timestamp</th>
                  <th className="py-3 px-4">Stage</th>
                  <th className="py-3 px-4">Action</th>
                  <th className="py-3 px-4">Engine</th>
                  <th className="py-3 px-4">Latency</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 sm:px-6 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gv-border-primary gv-body-sm">
                {filteredLogs.map((log) => {
                  const isExpanded = expandedId === log.id;
                  return (
                    <Fragment key={log.id}>
                      <tr
                        onClick={() => setExpandedId(isExpanded ? null : log.id)}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault();
                            setExpandedId(isExpanded ? null : log.id);
                          }
                        }}
                        tabIndex={0}
                        aria-expanded={isExpanded}
                        className={`cursor-pointer transition-colors animate-fade-in ${
                          isExpanded
                            ? 'bg-gv-accent-500/10'
                            : 'hover:bg-gv-bg-secondary/50'
                        }`}
                      >
                        <td className="py-3.5 px-4 sm:px-6">
                          <div className="gv-caption font-mono text-gv-text-primary">
                            {log.timestamp}
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-2">
                            {getStageIcon(log.stage)}
                            <span className="gv-body-sm font-semibold text-gv-text-primary">
                              {log.stage}
                            </span>
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="gv-body-sm text-gv-text-primary">{log.action}</div>
                          <div className="gv-caption text-gv-text-tertiary truncate max-w-xs">
                            {log.detail}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 gv-caption font-mono text-gv-text-tertiary">
                          {log.engine}
                        </td>
                        <td className="py-3.5 px-4 gv-caption font-mono text-gv-text-tertiary">
                          {log.latencyMs !== undefined
                            ? `${Math.round(log.latencyMs)}ms`
                            : 'Local step'}
                        </td>
                        <td className="py-3.5 px-4">
                          {getStatusBadge(log.status)}
                        </td>
                        <td className="py-3.5 px-4 sm:px-6 text-right">
                          <button
                            type="button"
                            aria-label={isExpanded ? 'Hide event details' : 'Show event details'}
                            aria-expanded={isExpanded}
                            onClick={(event) => {
                              event.stopPropagation();
                              setExpandedId(isExpanded ? null : log.id);
                            }}
                            className={`gv-icon-btn gv-icon-btn-sm inline-flex ${
                              isExpanded ? 'text-gv-accent-300' : ''
                            }`}
                          >
                            <ChevronDown
                              className={`h-4 w-4 transition-transform duration-300 ${
                                isExpanded ? 'rotate-180' : ''
                              }`}
                            />
                          </button>
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr className="bg-gv-bg-secondary/40 animate-fade-in">
                          <td colSpan={7} className="px-4 pb-4 pt-1 sm:px-6">
                            <div className="grid grid-cols-1 gap-3 rounded-xl border border-gv-accent-500/25 bg-gv-bg-tertiary/70 p-4 sm:grid-cols-3">
                              <div>
                                <p className="gv-caption uppercase tracking-wider text-gv-text-tertiary">
                                  Event detail
                                </p>
                                <p className="mt-1 text-sm leading-relaxed text-gv-text-secondary">
                                  {log.detail || 'No additional detail recorded.'}
                                </p>
                              </div>
                              <div>
                                <p className="gv-caption uppercase tracking-wider text-gv-text-tertiary">
                                  Engine
                                </p>
                                <p className="mt-1 font-mono text-sm text-gv-accent-300">
                                  {log.engine}
                                </p>
                              </div>
                              <div>
                                <p className="gv-caption uppercase tracking-wider text-gv-text-tertiary">
                                  Latency
                                </p>
                                <p className="mt-1 font-mono text-sm text-gv-text-secondary">
                                  {log.latencyMs !== undefined
                                    ? `${Math.round(log.latencyMs)}ms`
                                    : 'Local step'}
                                </p>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Footer with stats */}
        {filteredLogs.length > 0 && (
          <div className="p-3 sm:p-4 border-t border-gv-border-primary bg-gv-bg-secondary/50 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-4 flex-wrap gv-caption text-gv-text-tertiary">
              <span>
                Total duration:{' '}
                <span className="font-mono text-gv-text-secondary">
                  {filteredLogs
                    .filter((l) => l.latencyMs !== undefined)
                    .reduce((acc, l) => acc + (l.latencyMs || 0), 0)
                    .toFixed(0)}ms
                </span>
              </span>
              <span>
                Success rate:{' '}
                <span className="font-mono text-gv-success-400">
                  {Math.round(
                    (filteredLogs.filter((l) => l.status === 'success').length /
                      filteredLogs.length) *
                      100,
                  )}%
                </span>
              </span>
              <span>
                Errors:{' '}
                <span className="font-mono text-gv-danger-400">
                  {filteredLogs.filter((l) => l.status === 'error').length}
                </span>
              </span>
            </div>
            <span className="gv-caption font-mono text-gv-text-tertiary">
              Auto-refreshing on pipeline events
            </span>
          </div>
        )}
      </div>
    </div>
  );
}