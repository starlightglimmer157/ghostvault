import { useMemo, useState } from 'react';
import {
  Cloud,
  Copy,
  Check,
  Eye,
  EyeOff,
  AlertCircle,
  RotateCcw,
  WifiOff,
  Clock,
  Scale,
  FileText,
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import type { AuditResult } from '../../lib/hybridAi';
import { rehydrateText, CLOUD_MODEL_ID } from '../../lib/hybridAi';
import RiskGauge from '../RiskGauge';
import RiskyClauseCard from '../RiskyClauseCard';
import HiddenTrapsList from '../HiddenTrapsList';
import NegotiationTips from '../NegotiationTips';

interface RightAuditPaneProps {
  scanComplete: boolean;
  auditStatus: 'idle' | 'auditing' | 'complete' | 'error';
  auditError: string | null;
  auditResult: AuditResult | null;
  vaultMap: Map<string, string>;
  showRehydrated: boolean;
  isOnline: boolean;
  cloudLatency: number;
  contractTitle: string;
  onToggleView: () => void;
  onRunAudit: () => void;
  onRetryAudit: () => void;
}

const TOKEN_REGEX = /(\[[A-Z]+_\d+\])/g;

function RehydratedText({
  text,
  vaultMap,
  showRehydrated,
}: {
  text: string;
  vaultMap: Map<string, string>;
  showRehydrated: boolean;
}) {
  if (!showRehydrated) {
    return <span className="gv-text-primary">{text}</span>;
  }

  const parts = text.split(TOKEN_REGEX);
  return (
    <>
      {parts.map((part, i) => {
        if (TOKEN_REGEX.test(part)) {
          TOKEN_REGEX.lastIndex = 0;
          const real = vaultMap.get(part);
          if (real !== undefined) {
            return (
              <span
                key={i}
                className="gv-rehydrated-value"
                title={`Original token: ${part}`}
              >
                {real}
              </span>
            );
          }
        }
        TOKEN_REGEX.lastIndex = 0;
        return <span key={i} className="gv-text-primary">{part}</span>;
      })}
    </>
  );
}

export default function RightAuditPane({
  scanComplete,
  auditStatus,
  auditError,
  auditResult,
  vaultMap,
  showRehydrated,
  isOnline,
  cloudLatency,
  contractTitle,
  onToggleView,
  onRunAudit,
  onRetryAudit,
}: RightAuditPaneProps) {
  const [copied, setCopied] = useState(false);

  const canRun = scanComplete && isOnline && auditStatus !== 'auditing';

  const summaryText = useMemo(() => {
    if (!auditResult) return '';
    return showRehydrated
      ? rehydrateText(auditResult.summary, vaultMap)
      : auditResult.summary;
  }, [auditResult, vaultMap, showRehydrated]);

  const downloadAuditPdf = (includeRawPii: boolean) => {
    if (!auditResult) return;

    const r = (s: string) => (includeRawPii ? rehydrateText(s, vaultMap) : s);

    const doc = new jsPDF({
      unit: 'pt',
      format: 'letter',
      compress: true,
    });

    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 54;
    const maxWidth = pageWidth - margin * 2;
    let y = margin;

    const addText = (text: string, options?: { fontSize?: number; fontStyle?: 'normal' | 'bold' | 'italic'; color?: [number, number, number]; maxWidth?: number; lineHeight?: number }) => {
      const { fontSize = 11, fontStyle = 'normal', color = [30, 30, 30], maxWidth: w = maxWidth, lineHeight = 1.45 } = options || {};
      doc.setFontSize(fontSize);
      doc.setFont('helvetica', fontStyle);
      doc.setTextColor(...color);
      const lines = doc.splitTextToSize(text, w);
      const lineHeightPt = fontSize * lineHeight;

      for (const line of lines) {
        if (y + lineHeightPt > pageHeight - margin) {
          doc.addPage();
          y = margin;
        }
        doc.text(line, margin, y);
        y += lineHeightPt;
      }
    };

    const addHeader = (text: string, fontSize = 14, color: [number, number, number] = [25, 25, 25]) => {
      if (y + fontSize * 1.6 > pageHeight - margin) {
        doc.addPage();
        y = margin;
      }
      addText(text, { fontSize, fontStyle: 'bold', color, lineHeight: 1.5 });
      y += 4;
    };

    const addSubHeader = (text: string, fontSize = 11) => {
      addHeader(text, fontSize, [60, 60, 60]);
    };

    const addHorizontalRule = () => {
      if (y + 6 > pageHeight - margin) {
        doc.addPage();
        y = margin;
      }
      doc.setDrawColor(200, 200, 200);
      doc.setLineWidth(0.5);
      doc.line(margin, y + 4, pageWidth - margin, y + 4);
      y += 12;
    };

    const checkPageBreak = (requiredSpace: number) => {
      if (y + requiredSpace > pageHeight - margin) {
        doc.addPage();
        y = margin;
      }
    };

    // ---- HEADER ----
    doc.setFontSize(20);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 76, 129);
    doc.text('GhostVault \u2014 Hybrid AI Contract Audit Report', margin, y);
    y += 28;

    const timestamp = new Date().toLocaleString();
    addText(`Generated: ${timestamp}`, { fontSize: 10, color: [100, 100, 100] });
    y += 2;

    const modelLabel = `Cloud Model: ${CLOUD_MODEL_ID}`;
    addText(modelLabel, { fontSize: 10, color: [100, 100, 100] });
    y += 2;

    const privacyBadge = includeRawPii
      ? 'UNREDACTED (Contains Raw PII) \u26A0\uFE0F'
      : 'REDACTED (Safe \u2014 Tokenized) \u2705';
    const badgeColor: [number, number, number] = includeRawPii ? [185, 28, 28] : [16, 185, 129];
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...badgeColor);
    doc.text(`Privacy Mode: ${privacyBadge}`, margin, y);
    y += 18;

    addHorizontalRule();

    // ---- CONTRACT TITLE ----
    addHeader(`${contractTitle || 'Untitled Contract'}`, 16);
    addHorizontalRule();

    // ---- RISK SCORE ----
    addHeader('Risk Score & Overall Assessment', 14);
    checkPageBreak(40);
    const riskLabel = auditResult.riskScore >= 70 ? 'High Risk' : auditResult.riskScore >= 40 ? 'Medium Risk' : 'Low Risk';
    const riskColor: [number, number, number] = auditResult.riskScore >= 70 ? [185, 28, 28] : auditResult.riskScore >= 40 ? [217, 119, 6] : [16, 185, 129];
    addText(`Overall Risk Score: ${auditResult.riskScore}/100 \u2014 ${riskLabel}`, { fontSize: 13, fontStyle: 'bold', color: riskColor });
    y += 6;

    // ---- EXECUTIVE SUMMARY ----
    addHeader('Executive Summary', 14);
    const summaryLines = doc.splitTextToSize(r(auditResult.summary), maxWidth);
    for (const line of summaryLines) {
      if (y + 16 > pageHeight - margin) {
        doc.addPage();
        y = margin;
      }
      doc.setFontSize(11);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(30, 30, 30);
      doc.text(line, margin, y);
      y += 16;
    }
    y += 6;

    // ---- FLAGGED CLAUSES & RISKS ----
    if (auditResult.riskyClauses.length > 0) {
      addHeader('Flagged Clauses & Risks', 14);
      auditResult.riskyClauses.forEach((clause, i) => {
        checkPageBreak(80);
        const clauseNum = String(i + 1).padStart(2, '0');
        addSubHeader(`CL-${clauseNum} \u2014 ${clause.title} [${clause.severity}]`);
        y += 2;

        const severityColor: [number, number, number] =
          clause.severity === 'High' ? [185, 28, 28] : clause.severity === 'Medium' ? [217, 119, 6] : [16, 185, 129];
        addText(`Severity: ${clause.severity}`, { fontSize: 10, fontStyle: 'bold', color: severityColor });
        y += 2;

        addText('Excerpt:', { fontSize: 10, fontStyle: 'bold' });
        const excerptLines = doc.splitTextToSize(`\u201C${r(clause.excerpt)}\u201D`, maxWidth);
        for (const line of excerptLines) {
          if (y + 14 > pageHeight - margin) {
            doc.addPage();
            y = margin;
          }
          doc.setFontSize(10);
          doc.setFont('helvetica', 'italic');
          doc.setTextColor(60, 60, 60);
          doc.text(line, margin + 12, y);
          y += 14;
        }
        y += 2;

        addText('Explanation:', { fontSize: 10, fontStyle: 'bold' });
        const explanationLines = doc.splitTextToSize(r(clause.explanation), maxWidth);
        for (const line of explanationLines) {
          if (y + 14 > pageHeight - margin) {
            doc.addPage();
            y = margin;
          }
          doc.setFontSize(10);
          doc.setFont('helvetica', 'normal');
          doc.setTextColor(30, 30, 30);
          doc.text(line, margin + 12, y);
          y += 14;
        }
        y += 8;
      });
      addHorizontalRule();
    }

    // ---- HIDDEN TRAPS ----
    if (auditResult.hiddenTraps.length > 0) {
      addHeader('Hidden Traps', 14);
      auditResult.hiddenTraps.forEach((trap) => {
        checkPageBreak(40);
        addText(`${trap.type}:`, { fontSize: 11, fontStyle: 'bold' });
        const detailLines = doc.splitTextToSize(r(trap.detail), maxWidth - 12);
        for (const line of detailLines) {
          if (y + 14 > pageHeight - margin) {
            doc.addPage();
            y = margin;
          }
          doc.setFontSize(10);
          doc.setFont('helvetica', 'normal');
          doc.setTextColor(30, 30, 30);
          doc.text(line, margin + 12, y);
          y += 14;
        }
        y += 4;
      });
      addHorizontalRule();
    }

    // ---- RECOMMENDATIONS ----
    if (auditResult.negotiationTips.length > 0) {
      addHeader('Recommendations', 14);
      auditResult.negotiationTips.forEach((tip, i) => {
        checkPageBreak(30);
        addText(`${i + 1}. ${r(tip)}`, { fontSize: 10, fontStyle: 'normal', maxWidth: maxWidth - 12 });
        y += 4;
      });
      addHorizontalRule();
    }

    // ---- DISCLAIMER ----
    doc.setFontSize(8);
    doc.setFont('helvetica', 'italic');
    doc.setTextColor(120, 120, 120);
    const disclaimer = includeRawPii
      ? 'WARNING: This export is UNREDACTED and contains real personal data (PII). Store and share it securely.'
      : 'This export is tokenized/redacted \u2014 no raw PII is included.';
    const disclaimerLines = doc.splitTextToSize(`${disclaimer} GhostVault reduces exposure risk via local redaction and human review; it explains contract terms and does not constitute legal advice.`, maxWidth);
    for (const line of disclaimerLines) {
      if (y + 12 > pageHeight - margin) {
        doc.addPage();
        y = margin;
      }
      doc.text(line, margin, y);
      y += 12;
    }

    // ---- SAVE ----
    const suffix = includeRawPii ? 'unredacted' : 'redacted';
    doc.save(`ghostvault-audit-${suffix}.pdf`);
  };

  const handleCopySummary = async () => {
    if (!auditResult) return;
    // Keep markdown for clipboard copy convenience
    const r = (s: string) => s; // always tokenized for clipboard
    const md = [
      `# GhostVault Executive Contract Audit \u2014 ${contractTitle || 'Untitled Contract'}`,
      `Risk Score: ${auditResult.riskScore}/100`,
      '',
      '## Executive Summary',
      r(auditResult.summary),
      '',
      '## Categorized Risky Clauses',
      ...auditResult.riskyClauses.map(
        (c, i) =>
          `### CL-${String(i + 1).padStart(2, '0')} \u2014 ${c.title} [${c.severity}]\n> "${r(c.excerpt)}"\n${r(c.explanation)}\n`,
      ),
      '## Hidden Traps',
      ...auditResult.hiddenTraps.map((t) => `- **${t.type}:** ${r(t.detail)}`),
      '',
      '## Negotiation Redlines',
      ...auditResult.negotiationTips.map((tip) => `- [ ] ${r(tip)}`),
      '',
      '---',
      'This export is tokenized/redacted \u2014 no raw PII is included.',
      'Disclaimer: GhostVault reduces exposure risk via local redaction and human review; it explains contract terms and does not constitute legal advice.',
    ].join('\n');
    await navigator.clipboard.writeText(md);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadSummary = () => {
    downloadAuditPdf(false);
  };

  const handleDownloadUnredacted = () => {
    const confirmed = window.confirm(
      'This export is UNREDACTED and will contain real personal data (PII) such as names, addresses, and account numbers. Only proceed if you intend to store/share the raw details securely. Continue?',
    );
    if (!confirmed) return;
    downloadAuditPdf(true);
  };

  return (
    <section className="gv-card flex flex-col overflow-hidden animate-fade-in">
      {/* Pane Header */}
      <div className="px-4 sm:px-5 py-3.5 border-b border-gv-border-primary flex items-center justify-between gap-3 flex-wrap bg-gv-bg-secondary/50">
        <div className="flex items-center gap-2.5">
          <span className="w-6 h-6 rounded-md bg-gv-success-950/50 border border-gv-success-500/30 text-gv-success-400 font-mono text-xs font-bold flex items-center justify-center">
            R
          </span>
          <div>
            <h2 className="gv-heading-sm text-gv-text-primary">
              Executive Audit Report
            </h2>
            <p className="gv-caption text-gv-text-tertiary">
              Cloud {CLOUD_MODEL_ID} analysis • Rehydrated locally
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Latency Pill */}
          <span
            className={`gv-badge hidden sm:inline-flex ${
              cloudLatency > 0 ? 'gv-badge-info' : 'gv-badge-secondary'
            }`}
          >
            <Clock className="w-3 h-3" />
            {cloudLatency > 0 ? `${Math.round(cloudLatency)}ms` : 'Awaiting audit'}
          </span>

          {auditStatus === 'complete' && auditResult && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleCopySummary}
                title="Copy Markdown summary"
                className="gv-btn-ghost gv-btn-sm gap-1.5"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-gv-success-400" />
                    <span className="hidden sm:inline">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Copy</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleDownloadSummary}
                title="Export tokenized (redacted) PDF report — no raw PII"
                className="gv-btn-ghost gv-btn-sm gap-1.5"
              >
                <FileText className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Export PDF</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadUnredacted}
                title="Export UNREDACTED PDF report — contains real PII"
                className="gv-btn-danger gv-btn-sm gap-1.5"
              >
                <FileText className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Export Unredacted PDF (Contains PII)</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Pane Body */}
      <div className="p-4 sm:p-5 flex flex-col gap-5 flex-1 overflow-y-auto">
        {/* Action Bar + Rehydration Toggle */}
        <div className="flex flex-col gap-3 animate-slide-in-from-top">
          <button
            type="button"
            onClick={onRunAudit}
            disabled={!canRun}
            className="gv-btn-primary w-full gap-2"
          >
            {!isOnline ? (
              <>
                <WifiOff className="w-4 h-4" />
                <span>Offline — Cloud Audit Unavailable</span>
              </>
            ) : (
              <>
                <Cloud className="w-4 h-4" />
                <span>
                  {auditStatus === 'auditing'
                    ? `Running Cloud Audit (${CLOUD_MODEL_ID})...`
                    : '2. Approve & Run Cloud Audit'}
                </span>
              </>
            )}
          </button>

          <div className="gv-card p-3 flex items-center justify-between gap-3 bg-gv-bg-tertiary border-gv-border-primary">
            <div className="flex items-center gap-2 text-xs font-medium text-gv-text-primary">
              {showRehydrated ? (
                <Eye className="w-4 h-4 text-gv-accent-400" />
              ) : (
                <EyeOff className="w-4 h-4 text-gv-text-tertiary" />
              )}
              <span>
                {showRehydrated
                  ? 'Rehydrated View (Real Details)'
                  : 'Raw Cloud Output (Placeholders)'}
              </span>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={showRehydrated}
              onClick={onToggleView}
              className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 transition-colors ${
                showRehydrated
                  ? 'bg-gv-accent-500 border-gv-accent-500'
                  : 'bg-gv-border-primary border-gv-border-primary'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform duration-150 ${
                  showRehydrated ? 'translate-x-4' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>

        {/* Cloud Audit Error */}
        {auditError && (
          <div className="gv-card gv-card-elevated border-gv-danger-500/30 bg-gv-danger-950/20 animate-slide-in-from-top">
            <div className="flex items-start justify-between gap-3 p-3.5">
              <div className="flex items-start gap-2 flex-1">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-gv-danger-400" />
                <div>
                  <strong className="gv-body-sm text-gv-danger-300">Cloud Audit Error:</strong>{' '}
                  <span className="gv-body-sm text-gv-danger-400">{auditError}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={onRetryAudit}
                className="gv-btn-danger gv-btn-sm gap-1 shrink-0"
              >
                <RotateCcw className="w-3 h-3" />
                Retry
              </button>
            </div>
          </div>
        )}

        {/* Empty / Waiting State */}
        {auditStatus !== 'complete' && !auditError && (
          <div className="flex-1 flex flex-col items-center justify-center text-center py-12 px-6 border-2 border-dashed border-gv-border-primary rounded-xl bg-gv-bg-tertiary/50 animate-fade-in">
            <div className="w-11 h-11 rounded-full bg-gv-accent-950/50 border border-gv-accent-500/30 flex items-center justify-center mb-3">
              <Scale className="w-5 h-5 text-gv-accent-400" />
            </div>
            <h3 className="gv-heading-sm text-gv-text-primary">
              {scanComplete
                ? 'Sanitized Payload Ready for Audit'
                : 'Awaiting Local PII Scrubbing'}
            </h3>
            <p className="gv-body-sm text-gv-text-tertiary max-w-sm mt-1 leading-relaxed">
              {scanComplete
                ? 'Verify the redacted payload in the left pane, then click "2. Approve & Run Cloud Audit" to generate your executive risk report.'
                : 'Complete Step 1 (Local Scan) first so all personal identifiers are tokenized before contacting Gemini 2.5 Flash.'}
            </p>
          </div>
        )}

        {/* Completed Audit Report */}
        {auditStatus === 'complete' && auditResult && (
          <div className="flex flex-col gap-5">
            <RiskGauge riskScore={auditResult.riskScore} />

            {/* Executive Summary */}
            <div className="flex flex-col gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-gv-accent-300">
                Executive Summary
              </h3>
              <div className="gv-card p-3.5 border-gv-border-primary flex flex-col gap-2">
                {(() => {
                  const sentences = summaryText
                    .split(/(?<=[.!?])\s+/)
                    .map((s) => s.trim())
                    .filter(Boolean);
                  const lead = sentences[0] ?? summaryText;
                  const bullets = sentences.slice(1);
                  return (
                    <>
                      <p className="gv-body-sm text-gv-text-primary leading-relaxed font-medium">
                        <RehydratedText
                          text={lead}
                          vaultMap={vaultMap}
                          showRehydrated={showRehydrated}
                        />
                      </p>
                      {bullets.length > 0 && (
                        <ul className="list-disc pl-4 space-y-1 text-gv-text-secondary">
                          {bullets.map((b, idx) => (
                            <li key={idx} className="gv-body-xs leading-relaxed">
                              <RehydratedText
                                text={b}
                                vaultMap={vaultMap}
                                showRehydrated={showRehydrated}
                              />
                            </li>
                          ))}
                        </ul>
                      )}
                    </>
                  );
                })()}
              </div>
            </div>

            {/* Categorized Risky Clauses */}
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-gv-accent-300">
                  Categorized Risk Clauses
                </h3>
                <span className="gv-caption font-mono text-gv-text-tertiary">
                  {auditResult.riskyClauses.length} flagged
                </span>
              </div>
              <div className="flex flex-col gap-2.5">
                {auditResult.riskyClauses.map((clause, i) => (
                  <RiskyClauseCard
                    key={i}
                    index={i}
                    clause={{
                      ...clause,
                      excerpt: showRehydrated
                        ? rehydrateText(clause.excerpt, vaultMap)
                        : clause.excerpt,
                      explanation: showRehydrated
                        ? rehydrateText(clause.explanation, vaultMap)
                        : clause.explanation,
                    }}
                  />
                ))}
              </div>
            </div>

            {/* Hidden Traps */}
            <div className="flex flex-col gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-gv-accent-300">
                Hidden Traps
              </h3>
              <HiddenTrapsList
                traps={auditResult.hiddenTraps.map((t) => ({
                  ...t,
                  detail: showRehydrated ? rehydrateText(t.detail, vaultMap) : t.detail,
                }))}
              />
            </div>

            {/* Negotiation Redlines */}
            <div className="flex flex-col gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-gv-accent-300">
                Actionable Negotiation Redlines
              </h3>
              <NegotiationTips
                tips={auditResult.negotiationTips.map((tip) =>
                  showRehydrated ? rehydrateText(tip, vaultMap) : tip,
                )}
              />
            </div>

            {/* Legal Disclaimer Footer */}
            <footer className="gv-card p-3 border-gv-border-primary bg-gv-bg-secondary/50">
              <p className="gv-caption text-gv-text-tertiary leading-relaxed">
                GhostVault reduces exposure risk via local redaction and human review; it
                explains contract terms and does not constitute legal advice.
              </p>
            </footer>
          </div>
        )}
      </div>
    </section>
  );
}