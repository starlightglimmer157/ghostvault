import { useState, useEffect, useMemo, useRef } from 'react';
import { Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import {
  runLocalScan,
  tokenizeText,
  runCloudAudit,
  detectPotentialUnmaskedPii,
  CLOUD_MODEL_ID,
  type Entity,
  type EntityType,
  type AuditResult,
} from './lib/hybridAi';
import { sampleContracts } from './data/sampleContracts';
import type {
  AuditLogEntry,
  VaultComplianceSummary,
  VaultDocument,
  VaultDocumentAuditStatus,
} from './types/workspace';
import Layout from './components/layout/Layout';
import AuditWorkbench from './components/workbench/AuditWorkbench';
import DocumentVault from './components/views/DocumentVault';
import RiskComplianceView from './components/views/RiskComplianceView';
import AuditLogsView from './components/views/AuditLogsView';
import StepNav from './components/StepNav';
import Landing from './pages/Landing';

// Lookup map from contract id -> contract
const sampleContractsMap = Object.fromEntries(
  sampleContracts.map((c) => [c.id, c]),
);

const INITIAL_VAULT_DOCS: VaultDocument[] = sampleContracts.map((c) => ({
  id: c.id,
  name: c.name,
  type: c.type,
  content: c.content,
  addedAt: 'Pre-loaded',
  wordCount: countWords(c.content),
  estimatedEntities: c.type === 'rental' ? 9 : c.type === 'internship' ? 8 : 7,
  isCustom: false,
  auditStatus: 'Uploaded',
}));

function formatTime(): string {
  return new Date().toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

function createDocumentId(): string {
  return `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function summarizeCompliance(result: AuditResult): VaultComplianceSummary {
  const highRiskCount = result.riskyClauses.filter(
    (clause) => clause.severity === 'High',
  ).length;
  const mediumRiskCount = result.riskyClauses.filter(
    (clause) => clause.severity === 'Medium',
  ).length;
  const lowRiskCount = result.riskyClauses.filter(
    (clause) => clause.severity === 'Low',
  ).length;

  let status: VaultComplianceSummary['status'] = 'Compliant';
  if (highRiskCount > 0 || result.riskScore >= 75) {
    status = 'Action Required';
  } else if (mediumRiskCount > 0 || result.riskScore >= 45) {
    status = 'Review Required';
  }

  return {
    status,
    riskScore: result.riskScore,
    highRiskCount,
    mediumRiskCount,
    lowRiskCount,
    checkedAt: formatTime(),
  };
}

function isRateLimitError(message: string): boolean {
  return /\b429\b|rate.?limit|resource.?exhausted|quota|too many requests/i.test(
    message,
  );
}

function mapCloudError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (isRateLimitError(raw)) {
    return 'The cloud audit service is temporarily rate-limited. Please wait a moment and retry.';
  }
  if (/app.?check|recaptcha|\b403\b|permission|unauthenticated|api.?key/i.test(raw)) {
    return 'Cloud access could not be verified (App Check / credentials). Check your network and reload, then retry.';
  }
  if (/network|fetch|offline|econn|timeout/i.test(raw)) {
    return 'Network error contacting the cloud audit service. Check your connection and retry.';
  }
  return raw || 'Cloud audit failed.';
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function App() {
  const navigate = useNavigate();
  const location = useLocation();
  const demoStarted = useRef(false);

  // Tracks the contract currently staged in the local pipeline
  const [activeContractId, setActiveContractId] = useState<string>('');
  const [contractTitle, setContractTitle] = useState<string>('Untitled Contract');

  // Core Hybrid AI Pipeline state
  const [rawText, setRawText] = useState('');
  const [scanStatus, setScanStatus] = useState<
    'idle' | 'scanning' | 'complete' | 'error'
  >('idle');
  const [scanError, setScanError] = useState<string | null>(null);
  const [detectedEntities, setDetectedEntities] = useState<Entity[]>([]);
  const [engineUsed, setEngineUsed] = useState('');
  const [localLatency, setLocalLatency] = useState(0);

  const [sanitizedText, setSanitizedText] = useState('');
  const [vaultMap, setVaultMap] = useState<Map<string, string>>(new Map());

  const [auditStatus, setAuditStatus] = useState<
    'idle' | 'auditing' | 'complete' | 'error'
  >('idle');
  const [auditError, setAuditError] = useState<string | null>(null);
  const [auditResult, setAuditResult] = useState<AuditResult | null>(null);
  const [cloudLatency, setCloudLatency] = useState(0);

  const [showRehydrated, setShowRehydrated] = useState(true);
  const [showUnmaskedWarning, setShowUnmaskedWarning] = useState(false);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  // Vault documents and audit logs. This is the single RAM-backed source of
  // truth shared by the Workbench and the Document Vault for the whole session.
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [vaultDocuments, setVaultDocuments] =
    useState<VaultDocument[]>(INITIAL_VAULT_DOCS);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const appendLog = (entry: Omit<AuditLogEntry, 'id' | 'timestamp'>) => {
    setAuditLogs((prev) => [
      {
        ...entry,
        id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: formatTime(),
      },
      ...prev,
    ]);
  };

  // Upsert a vault document by id (preferred) or filename so the same file
  // never produces duplicate vault entries when uploaded/scanned/audited again.
  const addVaultDocument = (doc: VaultDocument) => {
    setVaultDocuments((prev) => {
      const idIndex = prev.findIndex((item) => item.id === doc.id);
      if (idIndex >= 0) {
        return prev.map((item, index) =>
          index === idIndex ? { ...item, ...doc, id: item.id } : item,
        );
      }

      const normalizedName = doc.name.trim().toLowerCase();
      const nameIndex = prev.findIndex(
        (item) => item.name.trim().toLowerCase() === normalizedName,
      );
      if (nameIndex >= 0) {
        return prev.map((item, index) =>
          index === nameIndex ? { ...item, ...doc, id: item.id } : item,
        );
      }

      return [doc, ...prev];
    });
  };

  const updateVaultDocument = (
    id: string,
    patch:
      | Partial<VaultDocument>
      | ((doc: VaultDocument) => Partial<VaultDocument>),
  ) => {
    if (!id) return;
    setVaultDocuments((prev) =>
      prev.map((doc) => {
        if (doc.id !== id) return doc;
        const resolved =
          typeof patch === 'function' ? patch(doc) : patch;
        return { ...doc, ...resolved };
      }),
    );
  };

  // Register a document as soon as it enters the Workbench. If the same file
  // is re-uploaded, reuse its id and reset derived scan/audit data when the
  // text changed. Unchanged documents keep their existing audit results.
  const registerVaultDocument = (
    name: string,
    content: string,
    options?: { id?: string; type?: VaultDocument['type'] },
  ): string => {
    const normalizedName = name.trim() || 'Untitled Document';
    const existing = options?.id
      ? vaultDocuments.find((doc) => doc.id === options.id)
      : vaultDocuments.find(
          (doc) =>
            doc.name.trim().toLowerCase() === normalizedName.toLowerCase(),
        );

    const id = existing?.id ?? options?.id ?? createDocumentId();
    const contentChanged = !existing || existing.content !== content;
    const timestamp = formatTime();
    const status: VaultDocumentAuditStatus = contentChanged
      ? 'Uploaded'
      : existing?.auditStatus ?? 'Uploaded';

    const doc: VaultDocument = {
      id,
      name: normalizedName,
      type: existing?.type ?? options?.type ?? 'custom',
      content,
      addedAt: existing?.addedAt ?? timestamp,
      wordCount: countWords(content),
      estimatedEntities: contentChanged
        ? 0
        : existing?.estimatedEntities ?? 0,
      isCustom: existing?.isCustom ?? options?.type === undefined,
      sanitizedText: contentChanged ? undefined : existing?.sanitizedText,
      entities: contentChanged ? undefined : existing?.entities,
      tokenCount: contentChanged
        ? 0
        : existing?.tokenCount ?? existing?.estimatedEntities ?? 0,
      auditStatus: status,
      engineUsed: contentChanged ? '' : existing?.engineUsed,
      auditResult: contentChanged ? null : existing?.auditResult ?? null,
      riskScore: contentChanged ? null : existing?.riskScore ?? null,
      compliance: contentChanged ? undefined : existing?.compliance,
      updatedAt: timestamp,
    };

    addVaultDocument(doc);
    return id;
  };

  const resetPipelineForText = (
    text: string,
    title: string,
    contractId: string,
  ) => {
    setRawText(text);
    setContractTitle(title);
    setActiveContractId(contractId);
    setScanStatus('idle');
    setScanError(null);
    setDetectedEntities([]);
    setEngineUsed('');
    setLocalLatency(0);
    setSanitizedText('');
    setVaultMap(new Map());
    setAuditStatus('idle');
    setAuditError(null);
    setAuditResult(null);
    setCloudLatency(0);
    setShowRehydrated(true);
    setShowUnmaskedWarning(false);
  };

  const handleClearWorkspace = () => {
    setRawText('');
    setContractTitle('Untitled Contract');
    setActiveContractId('');
    setScanStatus('idle');
    setScanError(null);
    setDetectedEntities([]);
    setEngineUsed('');
    setLocalLatency(0);
    setSanitizedText('');
    setVaultMap(new Map());
    setAuditStatus('idle');
    setAuditError(null);
    setAuditResult(null);
    setCloudLatency(0);
    setShowRehydrated(true);
    setShowUnmaskedWarning(false);
  };

  const handleLoadSample = (contractId: string) => {
    const contract = sampleContractsMap[contractId];
    if (!contract) return;
    registerVaultDocument(contract.name, contract.content, {
      id: contract.id,
      type: contract.type,
    });
    resetPipelineForText(contract.content, contract.name, contract.id);
    navigate('/workbench');
    appendLog({
      stage: 'Ingestion',
      action: `Loaded ${contract.name}`,
      engine: 'Browser Memory',
      detail: `${contract.content.length} characters staged locally`,
      status: 'success',
    });
    // Populate live detection data immediately so every page has content.
    void runScanForText(contract.content, contract.id);
  };

  const handleOpenVaultDoc = (doc: VaultDocument) => {
    resetPipelineForText(doc.content, doc.name, doc.id);

    if (doc.entities && doc.entities.length > 0) {
      const enabledEntities = doc.entities.filter((entity) => entity.enabled);
      const tokenized = tokenizeText(doc.content, enabledEntities);
      setDetectedEntities(doc.entities);
      setSanitizedText(doc.sanitizedText ?? tokenized.sanitizedText);
      setVaultMap(tokenized.vaultMap);
      setEngineUsed(doc.engineUsed ?? 'Stored Local Scan');
      setLocalLatency(0);
      setScanStatus('complete');

      if (doc.auditStatus === 'Audited' && doc.auditResult) {
        setAuditResult(doc.auditResult);
        setCloudLatency(0);
        setAuditStatus('complete');
      }
    } else {
      // Documents created before the shared vault existed, or ones that were
      // never scanned, are scanned again so the Workbench is fully hydrated.
      void runScanForText(doc.content, doc.id);
    }

    navigate('/workbench');
    appendLog({
      stage: 'Ingestion',
      action: `Opened "${doc.name}" from Document Vault`,
      engine: 'Browser Memory',
      detail: `${doc.wordCount} words staged locally`,
      status: 'success',
    });
  };

  const handleAddVaultDoc = (name: string, content: string) => {
    const id = registerVaultDocument(name, content);
    resetPipelineForText(content, name, id);
    navigate('/workbench');
    appendLog({
      stage: 'Ingestion',
      action: `Uploaded "${name}"`,
      engine: 'Browser Memory',
      detail: `${countWords(content)} words staged locally • Added to Document Vault`,
      status: 'success',
    });
  };

  const runScanForText = async (text: string, documentId?: string) => {
    if (!text.trim()) return;
    const targetDocId = documentId || activeContractId;

    setScanStatus('scanning');
    setScanError(null);
    try {
      const result = await runLocalScan(text);
      const totalLocalMs = result.regexLatencyMs + result.onDeviceLatencyMs;
      setDetectedEntities(result.entities);
      setEngineUsed(result.engineUsed);
      setLocalLatency(totalLocalMs);

      const enabledEntities = result.entities.filter((e) => e.enabled);
      const { sanitizedText: st, vaultMap: vm } = tokenizeText(
        text,
        enabledEntities,
      );
      setSanitizedText(st);
      setVaultMap(vm);
      setScanStatus('complete');

      // Mirror the finished local scan into the shared vault entry. This is an
      // update of the same document (never a second entry).
      if (targetDocId) {
        updateVaultDocument(targetDocId, (doc) => {
          const contentChanged = doc.content !== text;
          return {
            content: text,
            wordCount: countWords(text),
            sanitizedText: st,
            entities: result.entities,
            tokenCount: enabledEntities.length,
            estimatedEntities: enabledEntities.length,
            engineUsed: result.engineUsed,
            auditStatus:
              !contentChanged && doc.auditStatus === 'Audited'
                ? 'Audited'
                : 'Redacted',
            auditResult: contentChanged ? null : doc.auditResult ?? null,
            riskScore: contentChanged ? null : doc.riskScore ?? null,
            compliance: contentChanged ? undefined : doc.compliance,
            updatedAt: formatTime(),
          };
        });
      }

      const enabledCount = enabledEntities.length;
      appendLog({
        stage: 'Local Redaction',
        action: `Scrubbed ${enabledCount} PII entities locally`,
        engine: result.engineUsed,
        latencyMs: totalLocalMs,
        detail: `Regex: ${Math.round(result.regexLatencyMs)}ms, On-Device: ${Math.round(result.onDeviceLatencyMs)}ms`,
        status:
          result.engineUsed === 'Gemini Nano (On-Device)'
            ? 'success'
            : 'warning',
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Local scan failed.';
      setScanError(msg);
      setScanStatus('error');
      appendLog({
        stage: 'Local Redaction',
        action: 'Local PII scan failed',
        engine: 'Local Scanner',
        detail: msg,
        status: 'error',
      });
    }
  };

  const handleLocalScan = () => {
    if (!rawText.trim()) return;

    // Manually pasted text still needs a vault identity so its scan results
    // can be tracked and reviewed later in the current session.
    const documentId =
      activeContractId ||
      registerVaultDocument(
        contractTitle.trim() && contractTitle !== 'Untitled Contract'
          ? contractTitle
          : `Pasted Contract ${formatTime()}`,
        rawText,
      );
    if (!activeContractId) setActiveContractId(documentId);

    void runScanForText(rawText, documentId);
  };

  // Any edit to the raw text invalidates the entire downstream pipeline so the
  // sanitized payload, vault map, and audit report can never desync from the
  // text the user is actually looking at.
  const handleTextChange = (newText: string) => {
    setRawText(newText);
    setScanStatus('idle');
    setScanError(null);
    setDetectedEntities([]);
    setEngineUsed('');
    setLocalLatency(0);
    setSanitizedText('');
    setVaultMap(new Map());
    setAuditStatus('idle');
    setAuditError(null);
    setAuditResult(null);
    setCloudLatency(0);
    setShowUnmaskedWarning(false);

    // An edit invalidates every derived artefact. Keep the shared vault entry
    // in lockstep so it never advertises stale scan/audit output.
    if (activeContractId) {
      updateVaultDocument(activeContractId, {
        content: newText,
        wordCount: countWords(newText),
        sanitizedText: undefined,
        entities: undefined,
        tokenCount: 0,
        estimatedEntities: 0,
        engineUsed: '',
        auditStatus: 'Uploaded',
        auditResult: null,
        riskScore: null,
        compliance: undefined,
        updatedAt: formatTime(),
      });
    }
  };

  // A completed audit is only valid for the exact entity set / vault map that
  // produced it. Mutating entities invalidates it so the report never rehydrates
  // against a stale vault map.
  const invalidateAuditIfComplete = () => {
    if (auditStatus === 'complete') {
      setAuditStatus('idle');
      setAuditResult(null);
      if (activeContractId) {
        updateVaultDocument(activeContractId, {
          auditStatus: 'Redacted',
          auditResult: null,
          riskScore: null,
          compliance: undefined,
          updatedAt: formatTime(),
        });
      }
    }
  };

  const syncTokenization = (nextEntities: Entity[]) => {
    if (scanStatus !== 'complete') return;
    const enabledEntities = nextEntities.filter((e) => e.enabled);
    const { sanitizedText: st, vaultMap: vm } = tokenizeText(
      rawText,
      enabledEntities,
    );
    setSanitizedText(st);
    setVaultMap(vm);
    if (activeContractId) {
      updateVaultDocument(activeContractId, {
        sanitizedText: st,
        entities: nextEntities,
        tokenCount: enabledEntities.length,
        estimatedEntities: enabledEntities.length,
        updatedAt: formatTime(),
      });
    }
  };

  const handleToggleEntity = (token: string) => {
    invalidateAuditIfComplete();
    setDetectedEntities((prev) => {
      const next = prev.map((e) =>
        e.token === token ? { ...e, enabled: !e.enabled } : e,
      );
      syncTokenization(next);
      return next;
    });
  };

  const handleAddCustomEntity = (value: string, type: EntityType) => {
    const trimmed = value.trim();
    if (!trimmed) return;
    const lower = trimmed.toLowerCase();

    invalidateAuditIfComplete();
    setDetectedEntities((prev) => {
      const existingSameType = prev.find(
        (e) => e.realValue.toLowerCase() === lower && e.type === type,
      );
      if (existingSameType) {
        const next = prev.map((e) =>
          e.token === existingSameType.token ? { ...e, enabled: true } : e,
        );
        syncTokenization(next);
        return next;
      }

      // Remove any existing duplicate under a different category
      const filtered = prev.filter((e) => e.realValue.toLowerCase() !== lower);
      const prefix = `[${type}_`;
      let max = 0;
      for (const e of filtered) {
        if (e.token.startsWith(prefix)) {
          const num = Number(e.token.slice(prefix.length, -1));
          if (Number.isInteger(num) && num > max) max = num;
        }
      }

      const entity: Entity = {
        token: `[${type}_${max + 1}]`,
        realValue: trimmed,
        type,
        source: 'Regex',
        enabled: true,
        isCustom: true,
      };

      const next = [...filtered, entity];
      syncTokenization(next);
      return next;
    });
  };

  const handleRemoveEntity = (token: string) => {
    invalidateAuditIfComplete();
    setDetectedEntities((prev) => {
      const next = prev.filter((e) => e.token !== token);
      syncTokenization(next);
      return next;
    });
  };

  const handleCloudAudit = async (overrideUnmasked = false) => {
    // Only ever transmit the verified sanitized payload that the user reviewed
    // in the left pane (rendered verbatim by PayloadInspector). Never re-run
    // partial tokenization over un-scanned rawText.
    if (scanStatus !== 'complete' || !sanitizedText) {
      return;
    }

    // Zero-leakage guard: if on-device Gemini Nano did not run, regex-only mode
    // leaves person names / companies / addresses unmasked. Block the cloud call
    // unless the user explicitly overrides for testing.
    if (
      overrideUnmasked !== true &&
      engineUsed !== 'Gemini Nano (On-Device)' &&
      detectPotentialUnmaskedPii(sanitizedText)
    ) {
      setShowUnmaskedWarning(true);
      return;
    }
    setShowUnmaskedWarning(false);

    // Capture the document identity up front so async completions always
    // update the same vault entry even if navigation happens mid-request.
    const targetDocId = activeContractId;
    const auditedEntities = detectedEntities;
    const auditedEnabledCount = auditedEntities.filter((e) => e.enabled).length;

    setAuditStatus('auditing');
    setAuditError(null);
    try {
      // Single exponential-backoff retry on transient 429 rate limits.
      const runWithRetry = async (): Promise<{
        result: AuditResult;
        latencyMs: number;
      }> => {
        let lastErr: unknown;
        for (let attempt = 0; attempt <= 1; attempt++) {
          try {
            return await runCloudAudit(sanitizedText);
          } catch (err) {
            lastErr = err;
            const raw = err instanceof Error ? err.message : String(err);
            if (attempt < 1 && isRateLimitError(raw)) {
              await wait(1000 * 2 ** attempt);
              continue;
            }
            throw err;
          }
        }
        throw lastErr;
      };

      const { result, latencyMs } = await runWithRetry();
      setAuditResult(result);
      setCloudLatency(latencyMs);
      setAuditStatus('complete');

      if (targetDocId) {
        updateVaultDocument(targetDocId, {
          content: rawText,
          wordCount: countWords(rawText),
          sanitizedText,
          entities: auditedEntities,
          tokenCount: auditedEnabledCount,
          estimatedEntities: auditedEnabledCount,
          engineUsed,
          auditStatus: 'Audited',
          auditResult: result,
          riskScore: result.riskScore,
          compliance: summarizeCompliance(result),
          updatedAt: formatTime(),
        });
      }

      const criticalCount = result.riskyClauses.filter(
        (c) => c.severity === 'High',
      ).length;

      appendLog({
        stage: 'Cloud Audit',
        action: `Completed audit for "${contractTitle}"`,
        engine: `${CLOUD_MODEL_ID} (Cloud)`,
        latencyMs,
        detail: `Risk Score ${result.riskScore}/100 • ${criticalCount} high-risk clauses`,
        status: 'success',
      });
    } catch (err: unknown) {
      const msg = mapCloudError(err);
      setAuditError(msg);
      setAuditStatus('error');
      appendLog({
        stage: 'Cloud Audit',
        action: 'Cloud audit request failed',
        engine: `${CLOUD_MODEL_ID} (Cloud)`,
        detail: msg,
        status: 'error',
      });
    }
  };

  const handleToggleView = () => setShowRehydrated((v) => !v);

  const handleRetryScan = () => {
    setScanError(null);
    if (rawText.trim()) void handleLocalScan();
  };

  const handleRetryAudit = () => {
    setAuditError(null);
    void handleCloudAudit();
  };

  // Deep link: /workbench?demo=1 loads a sample and runs the local scrub automatically.
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const isDemo = location.pathname === '/workbench' && params.get('demo') === '1';
    if (!isDemo) {
      demoStarted.current = false;
      return;
    }
    if (demoStarted.current) return;
    const contract = sampleContractsMap['sample-rental-lease'];
    if (!contract) return;

    demoStarted.current = true;
    registerVaultDocument(contract.name, contract.content, {
      id: contract.id,
      type: contract.type,
    });
    resetPipelineForText(contract.content, contract.name, contract.id);
    appendLog({
      stage: 'Ingestion',
      action: `Interactive demo loaded ${contract.name}`,
      engine: 'Browser Memory',
      detail: 'Sample staged locally and queued for on-device scrubbing',
      status: 'success',
    });
    void runScanForText(contract.content, contract.id);
  }, [location.pathname, location.search]);

  const piiCount = useMemo(
    () => detectedEntities.filter((e) => e.enabled).length,
    [detectedEntities],
  );

  return (
    <Layout
      onLoadSample={() => handleLoadSample('sample-rental-lease')}
      piiCount={piiCount}
      isOnline={isOnline}
    >
      <Routes>
        <Route path="/" element={<Landing />} />

        <Route
          path="/workbench"
          element={
            <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
              {showUnmaskedWarning && (
                <div className="mb-6 flex flex-col gap-3 rounded-xl border border-gv-warning-500/40 bg-gv-warning-950/20 p-4 sm:flex-row sm:items-start sm:justify-between animate-slide-in-from-top">
                  <div className="flex items-start gap-2.5">
                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-gv-warning-500/40 bg-gv-warning-500/15 text-gv-warning-400 font-bold text-xs">
                      !
                    </span>
                    <div>
                      <strong className="gv-body-sm text-gv-warning-300">
                        Cloud audit blocked — unmasked PII detected:
                      </strong>
                      <p className="gv-body-sm text-gv-warning-400/90 mt-0.5 leading-relaxed">
                        Gemini Nano is unavailable in this browser, so the local
                        regex-only scan could not redact names, companies, or
                        addresses. Sending the payload now would expose that raw
                        PII to the cloud. Enable on-device AI (Chrome with the
                        on-device model flag) and re-scan, or override for testing.
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2 sm:pl-4">
                    <button
                      type="button"
                      onClick={() => setShowUnmaskedWarning(false)}
                      className="gv-btn-ghost gv-btn-sm"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleCloudAudit(true)}
                      className="gv-btn-danger gv-btn-sm gap-1.5"
                    >
                      Override &amp; Send Anyway
                    </button>
                  </div>
                </div>
              )}
              <AuditWorkbench
                rawText={rawText}
                onTextChange={handleTextChange}
                onScan={handleLocalScan}
                onRetryScan={handleRetryScan}
                scanStatus={scanStatus}
                scanError={scanError}
                entities={detectedEntities}
                onToggleEntity={handleToggleEntity}
                onRemoveEntity={handleRemoveEntity}
                onAddCustom={handleAddCustomEntity}
                sanitizedText={sanitizedText}
                vaultMap={vaultMap}
                engineUsed={engineUsed}
                localLatency={localLatency}
                auditStatus={auditStatus}
                auditError={auditError}
                auditResult={auditResult}
                cloudLatency={cloudLatency}
                showRehydrated={showRehydrated}
                isOnline={isOnline}
                contractTitle={contractTitle}
                onToggleView={handleToggleView}
                onRunAudit={handleCloudAudit}
                onRetryAudit={handleRetryAudit}
                onLoadSample={handleLoadSample}
                onClearWorkspace={handleClearWorkspace}
                onUploadDocument={handleAddVaultDoc}
              />
              <StepNav />
            </div>
          }
        />

        <Route
          path="/vault"
          element={
            <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
              <DocumentVault
                documents={vaultDocuments}
                onOpenDocument={handleOpenVaultDoc}
                onAddDocument={handleAddVaultDoc}
                onLoadSample={handleLoadSample}
              />
              <StepNav />
            </div>
          }
        />

        <Route
          path="/compliance"
          element={
            <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
              <RiskComplianceView
                entities={detectedEntities}
                engineUsed={engineUsed}
                isOnline={isOnline}
                onLoadSample={handleLoadSample}
              />
              <StepNav />
            </div>
          }
        />

        <Route
          path="/logs"
          element={
            <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
              <AuditLogsView logs={auditLogs} onLoadSample={handleLoadSample} />
              <StepNav />
            </div>
          }
        />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}

export default App;
