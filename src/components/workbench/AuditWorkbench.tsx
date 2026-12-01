import { useEffect } from 'react';
import { warmupNanoSession, type AuditResult, type Entity, type EntityType } from '../../lib/hybridAi';
import PipelineStepper from './PipelineStepper';
import LeftScrubbingPane from './LeftScrubbingPane';
import RightAuditPane from './RightAuditPane';

interface AuditWorkbenchProps {
  rawText: string;
  onTextChange: (text: string) => void;
  onScan: () => void;
  onRetryScan: () => void;
  scanStatus: 'idle' | 'scanning' | 'complete' | 'error';
  scanError: string | null;
  entities: Entity[];
  onToggleEntity: (token: string) => void;
  onRemoveEntity: (token: string) => void;
  onAddCustom: (value: string, type: EntityType) => void;
  sanitizedText: string;
  vaultMap: Map<string, string>;
  engineUsed: string;
  localLatency: number;
  auditStatus: 'idle' | 'auditing' | 'complete' | 'error';
  auditError: string | null;
  auditResult: AuditResult | null;
  cloudLatency: number;
  showRehydrated: boolean;
  isOnline: boolean;
  contractTitle: string;
  onToggleView: () => void;
  onRunAudit: () => void;
  onRetryAudit: () => void;
  onLoadSample: (contractId: string) => void;
  onClearWorkspace: () => void;
  onUploadDocument: (name: string, content: string) => void;
}

export default function AuditWorkbench({
  rawText,
  onTextChange,
  onScan,
  onRetryScan,
  scanStatus,
  scanError,
  entities,
  onToggleEntity,
  onRemoveEntity,
  onAddCustom,
  sanitizedText,
  vaultMap,
  engineUsed,
  localLatency,
  auditStatus,
  auditError,
  auditResult,
  cloudLatency,
  showRehydrated,
  isOnline,
  contractTitle,
  onToggleView,
  onRunAudit,
  onRetryAudit,
  onLoadSample,
  onClearWorkspace,
  onUploadDocument,
}: AuditWorkbenchProps) {
  useEffect(() => {
    void warmupNanoSession();
  }, []);

  return (
    <div className="flex flex-col gap-8 max-w-7xl mx-auto">
      <PipelineStepper
        hasRawText={Boolean(rawText.trim())}
        scanStatus={scanStatus}
        auditStatus={auditStatus}
        engineUsed={engineUsed}
        localLatency={localLatency}
        cloudLatency={cloudLatency}
      />

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
        <LeftScrubbingPane
          rawText={rawText}
          onTextChange={onTextChange}
          onScan={onScan}
          onRetry={onRetryScan}
          scanStatus={scanStatus}
          scanError={scanError}
          entities={entities}
          onToggleEntity={onToggleEntity}
          onRemoveEntity={onRemoveEntity}
          onAddCustom={onAddCustom}
          sanitizedText={sanitizedText}
          localLatency={localLatency}
          engineUsed={engineUsed}
          onLoadSample={onLoadSample}
          onClearWorkspace={onClearWorkspace}
          onUploadDocument={onUploadDocument}
        />

        <RightAuditPane
          scanComplete={scanStatus === 'complete'}
          auditStatus={auditStatus}
          auditError={auditError}
          auditResult={auditResult}
          vaultMap={vaultMap}
          showRehydrated={showRehydrated}
          isOnline={isOnline}
          cloudLatency={cloudLatency}
          contractTitle={contractTitle}
          onToggleView={onToggleView}
          onRunAudit={onRunAudit}
          onRetryAudit={onRetryAudit}
        />
      </div>
    </div>
  );
}
