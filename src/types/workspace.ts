import type { AuditResult, Entity } from '../lib/hybridAi';
import type { SampleContract } from '../data/sampleContracts';

export type WorkspaceView =
  | 'overview'
  | 'workbench'
  | 'vault'
  | 'compliance'
  | 'logs';

export interface AuditHistoryItem {
  id: string;
  contractId: string;
  contractTitle: string;
  contractType: SampleContract['type'] | 'custom';
  timestamp: string;
  piiCount: number;
  localLatencyMs: number;
  cloudLatencyMs: number;
  engineUsed: string;
  riskScore: number | null;
  criticalClausesCount: number;
  status: 'Audited' | 'Scrubbed Locally' | 'Draft';
  result: AuditResult | null;
  rawText: string;
  sanitizedText: string;
  entities: Entity[];
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  stage: 'Ingestion' | 'Local Redaction' | 'Tokenization' | 'Cloud Audit' | 'System';
  action: string;
  engine: string;
  latencyMs?: number;
  detail: string;
  status: 'success' | 'warning' | 'error';
}

export type VaultDocumentAuditStatus = 'Uploaded' | 'Redacted' | 'Audited';

export interface VaultComplianceSummary {
  status: 'Pending' | 'Compliant' | 'Review Required' | 'Action Required';
  riskScore: number | null;
  highRiskCount: number;
  mediumRiskCount: number;
  lowRiskCount: number;
  checkedAt: string;
}

export interface VaultDocument {
  id: string;
  name: string;
  type: SampleContract['type'] | 'custom';
  /** Raw, unredacted document text. */
  content: string;
  addedAt: string;
  wordCount: number;
  estimatedEntities: number;
  isCustom?: boolean;
  /** Redacted payload produced by the local scan. */
  sanitizedText?: string;
  /** Entities detected by the most recent local scan. */
  entities?: Entity[];
  /** Number of enabled entities replaced in the sanitized payload. */
  tokenCount?: number;
  auditStatus?: VaultDocumentAuditStatus;
  engineUsed?: string;
  /** Full cloud audit findings (risk clauses, hidden traps, negotiation tips). */
  auditResult?: AuditResult | null;
  riskScore?: number | null;
  compliance?: VaultComplianceSummary;
  updatedAt?: string;
}
