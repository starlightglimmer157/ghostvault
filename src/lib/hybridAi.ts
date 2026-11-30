// hybridAi.ts — Hybrid on-device + cloud AI pipeline for GhostVault

import { getGenerativeModel } from 'firebase/ai';
import type { InferenceMode } from 'firebase/ai';
import { ai } from './firebase';

// Single source of truth for the cloud model ID. The UI badges import this so
// they always match the exact model actually called in runCloudAudit.
export const CLOUD_MODEL_ID = 'gemini-3.5-flash-lite';

// ---------------------------------------------------------------------------
// Entity types
// ---------------------------------------------------------------------------

export type EntityType =
  | 'PERSON'
  | 'ADDRESS'
  | 'COMPANY'
  | 'EMAIL'
  | 'PHONE'
  | 'ID'
  | 'ACCOUNT'
  | 'DOB';

export interface Entity {
  token: string;        // e.g., "[EMAIL_1]", "[PERSON_2]"
  realValue: string;    // The actual PII value
  type: EntityType;
  source: 'Regex' | 'Gemini Nano';
  enabled: boolean;
  isCustom?: boolean;
}

// ---------------------------------------------------------------------------
// Scan / tokenization results
// ---------------------------------------------------------------------------

export interface LocalScanResult {
  entities: Entity[];
  engineUsed: string;         // "Gemini Nano (On-Device)" or "Basic Protection (Regex Local Scan)"
  regexLatencyMs: number;
  onDeviceLatencyMs: number;  // 0 if Gemini Nano unavailable
}

export interface TokenizationResult {
  sanitizedText: string;
  vaultMap: Map<string, string>;
}

// ---------------------------------------------------------------------------
// Audit result types
// ---------------------------------------------------------------------------

export interface RiskyClause {
  title: string;
  severity: 'High' | 'Medium' | 'Low';
  excerpt: string;
  explanation: string;
}

export interface HiddenTrap {
  type: string;
  detail: string;
}

export interface AuditResult {
  summary: string;
  riskScore: number;          // 1–100
  riskyClauses: RiskyClause[];
  hiddenTraps: HiddenTrap[];
  negotiationTips: string[];
  raw: string;                // Raw JSON payload for inspection
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

export function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Heuristic guard used before a cloud audit when on-device Gemini Nano did NOT
 * run (regex-only mode). Regex only redacts structured PII (email/phone/SSN/
 * account/DOB), so person names, companies, and street addresses remain in
 * `sanitizedText`. This returns true when such unmasked content is detected so
 * the caller can block the cloud transmission.
 */
export function detectPotentialUnmaskedPii(text: string): boolean {
  if (!text) return false;

  // Street / address indicators: house number + street word, unit designators,
  // or a 5-digit ZIP code.
  const addressPattern =
    /\b\d{1,6}\s+[A-Za-z][A-Za-z0-9.]*(?:\s+[A-Za-z][A-Za-z0-9.]*)*\s+(?:Street|St|Avenue|Ave|Road|Rd|Boulevard|Blvd|Lane|Ln|Drive|Dr|Court|Ct|Way|Terrace|Place|Pl)\b/i;
  const unitPattern = /\b(?:Suite|Ste|Apartment|Apt|Unit)\s+[A-Za-z0-9-]+\b/i;
  const zipPattern = /\b\d{5}(?:-\d{4})?\b/;
  if (addressPattern.test(text) || unitPattern.test(text) || zipPattern.test(text)) {
    return true;
  }

  // Capitalized multi-word phrases (potential person or company names).
  const namePattern = /\b[A-Z][a-z]+(?:\s+[A-Z][a-z]+)+\b/g;
  const COMMON_OPENERS = new Set([
    'this agreement',
    'the agreement',
    'this lease',
    'the lease',
    'this contract',
    'the contract',
    'in witness',
    'dated as',
  ]);
  let match: RegExpExecArray | null;
  while ((match = namePattern.exec(text)) !== null) {
    if (!COMMON_OPENERS.has(match[0].toLowerCase())) {
      return true;
    }
  }

  return false;
}

// ---------------------------------------------------------------------------
// Regex patterns for structured PII detection
// ---------------------------------------------------------------------------

const EMAIL_REGEX = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
const PHONE_REGEX = /\b(?:\+?1[-.\s]?)?\(?([0-9]{3})\)?[-.\s]?([0-9]{3})[-.\s]?([0-9]{4})\b/g;
const SSN_REGEX = /\b[0-9]{3}-[0-9]{2}-[0-9]{4}\b/g;
const ID_REGEX = /\b(?:Social\s+Security\s+Number|SSN|Tax\s+ID|ID|License|EIN)[-:\s#]*[0-9]{3}-?[0-9]{2}-?[0-9]{4}\b/gi;
const ACCOUNT_REGEX = /\b(?:Bank\s+Account\s+Number|Account\s+Number|Account|Acct|A\/C|Loan\s+No\.?|LN)[-:\s#]*([A-Z]{2,5}-[0-9]{5,20}|[A-Z0-9-]{6,20})\b/gi;
const STANDALONE_ACC_REGEX = /\b(?:ACC|ACCT|LN)-[0-9]{5,20}\b/g;
const DOB_REGEX = /\b(?:Date\s+of\s+Birth|DOB)[-:\s]+(?:[A-Za-z]+\s+\d{1,2},\s+\d{4}|\d{1,2}[/-]\d{1,2}[/-]\d{2,4})\b/gi;

// ---------------------------------------------------------------------------
// Pre-warmed Gemini Nano (LanguageModel) session
// ---------------------------------------------------------------------------

interface NanoSession {
  prompt: (input: string, options?: { responseConstraint?: unknown }) => Promise<string>;
  destroy?: () => void;
}

let cachedNanoSession: NanoSession | null = null;
let nanoWarmupPromise: Promise<NanoSession | null> | null = null;

/**
 * Pre-initializes Chrome's built-in Gemini Nano (LanguageModel) session on mount
 * so subsequent local PII scans avoid cold-start session creation latency.
 */
export async function warmupNanoSession(): Promise<void> {
  if (cachedNanoSession) return;
  if (nanoWarmupPromise) {
    await nanoWarmupPromise;
    return;
  }

  nanoWarmupPromise = (async () => {
    try {
      const lm = (window as unknown as {
        LanguageModel?: {
          availability?: () => Promise<string>;
          create?: (opts?: unknown) => Promise<NanoSession>;
        };
      }).LanguageModel;

      if (!lm?.create) return null;
      const avail = lm.availability ? await lm.availability() : 'available';
      if (avail !== 'available' && avail !== 'readily') return null;

      cachedNanoSession = await lm.create({
        systemPrompt:
          'You are a strict PII extractor. Return ONLY a JSON array of exact PII strings (full person names like "Elena Rodriguez", street addresses, and company/organization names) found in the text. Do NOT include standalone US state names (e.g., "Delaware", "Florida"), generic legal/contract words, or phrases like "account within". No commentary.',
      });
      return cachedNanoSession;
    } catch {
      return null;
    }
  })();

  await nanoWarmupPromise;
}

// ---------------------------------------------------------------------------
// Function implementations
// ---------------------------------------------------------------------------

export async function runLocalScan(rawText: string): Promise<LocalScanResult> {
  const entities: Entity[] = [];
  const seen = new Set<string>();

  const regexStart = performance.now();

  // Detect emails
  EMAIL_REGEX.lastIndex = 0;
  let match: RegExpExecArray | null;
  let emailIndex = 1;
  while ((match = EMAIL_REGEX.exec(rawText)) !== null) {
    const value = match[0];
    if (!seen.has(value)) {
      seen.add(value);
      entities.push({
        token: `[EMAIL_${emailIndex++}]`,
        realValue: value,
        type: 'EMAIL',
        source: 'Regex',
        enabled: true,
      });
    }
  }

  // Detect phone numbers
  PHONE_REGEX.lastIndex = 0;
  let phoneIndex = 1;
  while ((match = PHONE_REGEX.exec(rawText)) !== null) {
    const value = match[0];
    if (!seen.has(value)) {
      seen.add(value);
      entities.push({
        token: `[PHONE_${phoneIndex++}]`,
        realValue: value,
        type: 'PHONE',
        source: 'Regex',
        enabled: true,
      });
    }
  }

  // Detect government/tax IDs & standalone SSNs
  ID_REGEX.lastIndex = 0;
  let idIndex = 1;
  while ((match = ID_REGEX.exec(rawText)) !== null) {
    const value = match[0];
    if (!seen.has(value)) {
      seen.add(value);
      entities.push({
        token: `[ID_${idIndex++}]`,
        realValue: value,
        type: 'ID',
        source: 'Regex',
        enabled: true,
      });
    }
  }

  SSN_REGEX.lastIndex = 0;
  while ((match = SSN_REGEX.exec(rawText)) !== null) {
    const value = match[0];
    if (!seen.has(value) && !Array.from(seen).some((s) => s.includes(value))) {
      seen.add(value);
      entities.push({
        token: `[ID_${idIndex++}]`,
        realValue: value,
        type: 'ID',
        source: 'Regex',
        enabled: true,
      });
    }
  }

  // Detect account numbers
  ACCOUNT_REGEX.lastIndex = 0;
  let accountIndex = 1;
  while ((match = ACCOUNT_REGEX.exec(rawText)) !== null) {
    const value = match[0];
    if (!seen.has(value)) {
      seen.add(value);
      entities.push({
        token: `[ACCOUNT_${accountIndex++}]`,
        realValue: value,
        type: 'ACCOUNT',
        source: 'Regex',
        enabled: true,
      });
    }
  }

  STANDALONE_ACC_REGEX.lastIndex = 0;
  while ((match = STANDALONE_ACC_REGEX.exec(rawText)) !== null) {
    const value = match[0];
    if (!seen.has(value) && !Array.from(seen).some((s) => s.includes(value))) {
      seen.add(value);
      entities.push({
        token: `[ACCOUNT_${accountIndex++}]`,
        realValue: value,
        type: 'ACCOUNT',
        source: 'Regex',
        enabled: true,
      });
    }
  }

  // Detect Dates of Birth
  DOB_REGEX.lastIndex = 0;
  let dobIndex = 1;
  while ((match = DOB_REGEX.exec(rawText)) !== null) {
    const value = match[0];
    if (!seen.has(value)) {
      seen.add(value);
      entities.push({
        token: `[DOB_${dobIndex++}]`,
        realValue: value,
        type: 'DOB',
        source: 'Regex',
        enabled: true,
      });
    }
  }

  const regexLatencyMs = performance.now() - regexStart;

  // ---------------------------------------------------------------------------
  // Phase 2: On-device Gemini Nano (pre-warmed LanguageModel or Firebase fallback)
  // ---------------------------------------------------------------------------
  let onDeviceLatencyMs = 0;
  let engineUsed = 'Basic Protection (Regex Local Scan)';

  try {
    const onDeviceStart = performance.now();
    let rawNanoStrings: string[] = [];

    if (cachedNanoSession) {
      const compactPrompt = `Extract exact person names, street addresses, and company names from this text as a JSON array of strings:\n\n${rawText}`;
      const responseText = await cachedNanoSession.prompt(compactPrompt, {
        responseConstraint: {
          type: 'array',
          items: { type: 'string' },
        },
      });
      const jsonStr = responseText
        .trim()
        .replace(/^```(?:json)?\n?/, '')
        .replace(/\n?```$/, '');
      const parsed = JSON.parse(jsonStr);
      if (Array.isArray(parsed)) {
        rawNanoStrings = parsed.filter((s): s is string => typeof s === 'string' && s.trim().length > 1);
      }
      onDeviceLatencyMs = performance.now() - onDeviceStart;
    } else {
      if (!ai) {
        // Firebase not configured; skip on-device AI and keep regex-only results.
        return { entities, engineUsed, regexLatencyMs, onDeviceLatencyMs };
      }
      const onDeviceModel = getGenerativeModel(ai, {
        mode: 'only_on_device' as InferenceMode,
      });

      if ('initializeDeviceModel' in onDeviceModel) {
        await (onDeviceModel as any).initializeDeviceModel((progress: number) => {
          console.log(`Gemini Nano download: ${Math.round(progress * 100)}%`);
        });
      }

      const nanoPrompt = `Return ONLY a JSON array of exact PII strings (person names, street addresses, company names) found in the text. Return [] if none.\n\nText:\n${rawText}`;
      const nanoResult = await onDeviceModel.generateContent(nanoPrompt);
      onDeviceLatencyMs = performance.now() - onDeviceStart;

      const nanoResponseText = nanoResult.response.text().trim();
      const jsonStr = nanoResponseText
        .replace(/^```(?:json)?\n?/, '')
        .replace(/\n?```$/, '');
      const parsed = JSON.parse(jsonStr);
      if (Array.isArray(parsed)) {
        rawNanoStrings = parsed
          .map((item) => (typeof item === 'string' ? item : item?.value))
          .filter((s): s is string => typeof s === 'string' && s.trim().length > 1);
      }
    }

    const US_STATES = new Set([
      'alabama', 'alaska', 'arizona', 'arkansas', 'california', 'colorado', 'connecticut',
      'delaware', 'florida', 'georgia', 'hawaii', 'idaho', 'illinois', 'indiana', 'iowa',
      'kansas', 'kentucky', 'louisiana', 'maine', 'maryland', 'massachusetts', 'michigan',
      'minnesota', 'mississippi', 'missouri', 'montana', 'nebraska', 'nevada', 'new hampshire',
      'new jersey', 'new mexico', 'new york', 'north carolina', 'north dakota', 'ohio',
      'oklahoma', 'oregon', 'pennsylvania', 'rhode island', 'south carolina', 'south dakota',
      'tennessee', 'texas', 'utah', 'vermont', 'virginia', 'washington', 'west virginia',
      'wisconsin', 'wyoming',
    ]);
    const GENERIC_EXCLUSIONS = new Set(['account within']);

    // 2-letter US state abbreviations (AL–WY) so "MA", "NY", "CA" etc. are
    // classified as ADDRESS rather than PERSON.
    const US_STATE_ABBR = new Set([
      'al', 'ak', 'az', 'ar', 'ca', 'co', 'ct', 'de', 'fl', 'ga', 'hi', 'id',
      'il', 'in', 'ia', 'ks', 'ky', 'la', 'me', 'md', 'ma', 'mi', 'mn', 'ms',
      'mo', 'mt', 'ne', 'nv', 'nh', 'nj', 'nm', 'ny', 'nc', 'nd', 'oh', 'ok',
      'or', 'pa', 'ri', 'sc', 'sd', 'tn', 'tx', 'ut', 'vt', 'va', 'wa', 'wv',
      'wi', 'wy',
    ]);
    const STREET_SUFFIX =
      /\b(?:St|Street|Ave|Avenue|Rd|Road|Blvd|Lane|Ln|Dr|Drive|Ct|Way|Suite|Ste|Apt|Apartment|Floor|Fl)\b/i;
    const ZIP_CODE = /\b\d{5}(?:-\d{4})?\b/;
    const LEADING_NUMBER = /^\s*\d+\s+\S/;

    const isAddress = (value: string, lower: string): boolean =>
      STREET_SUFFIX.test(value) ||
      ZIP_CODE.test(value) ||
      LEADING_NUMBER.test(value) ||
      US_STATES.has(lower) ||
      US_STATE_ABBR.has(lower);

    const nanoStaged: Entity[] = [];
    let personIndex = 1, addressIndex = 1, companyIndex = 1;
    for (const val of rawNanoStrings) {
      const trimmed = val.trim();
      const lower = trimmed.toLowerCase();
      if (!trimmed || seen.has(trimmed) || GENERIC_EXCLUSIONS.has(lower)) {
        continue;
      }
      seen.add(trimmed);
      if (isAddress(trimmed, lower)) {
        nanoStaged.push({
          token: `[ADDRESS_${addressIndex++}]`,
          realValue: trimmed,
          type: 'ADDRESS',
          source: 'Gemini Nano',
          enabled: true,
        });
      } else if (/\b(?:Inc|LLC|Ltd|Corp|Corporation|Company|LLP|LP|GmbH)\b/i.test(trimmed)) {
        nanoStaged.push({
          token: `[COMPANY_${companyIndex++}]`,
          realValue: trimmed,
          type: 'COMPANY',
          source: 'Gemini Nano',
          enabled: true,
        });
      } else {
        nanoStaged.push({
          token: `[PERSON_${personIndex++}]`,
          realValue: trimmed,
          type: 'PERSON',
          source: 'Gemini Nano',
          enabled: true,
        });
      }
    }

    entities.push(...nanoStaged);
    engineUsed = 'Gemini Nano (On-Device)';
  } catch (error) {
    console.warn('On-device Gemini Nano unavailable, falling back to regex only:', error);
  }

  return { entities, engineUsed, regexLatencyMs, onDeviceLatencyMs };
}

export function tokenizeText(rawText: string, entities: Entity[]): TokenizationResult {
  let sanitizedText = rawText;
  const vaultMap = new Map<string, string>();

  const enabledEntities = entities
    .filter((e) => e.enabled)
    .sort((a, b) => b.realValue.length - a.realValue.length);

  for (const entity of enabledEntities) {
    const value = entity.realValue;
    const escaped = escapeRegex(value);
    // Use \b when the value begins/ends with a word character; otherwise fall
    // back to \w lookarounds so values like "$5,000" are matched literally
    // without corrupting surrounding words (e.g. "Cat" inside "Category").
    const startGuard = /^\w/.test(value) ? '\\b' : '(?<!\\w)';
    const endGuard = /\w$/.test(value) ? '\\b' : '(?!\\w)';
    sanitizedText = sanitizedText.replace(
      new RegExp(startGuard + escaped + endGuard, 'gi'),
      entity.token,
    );
    vaultMap.set(entity.token, entity.realValue);
  }

  return { sanitizedText, vaultMap };
}

export async function runCloudAudit(
  sanitizedText: string,
): Promise<{ result: AuditResult; latencyMs: number }> {
  if (!ai) {
    throw new Error(
      'Cloud audit unavailable: Firebase is not configured. Set the VITE_FIREBASE_* ' +
        'environment variables and reload. Local on-device redaction still works.',
    );
  }

  const cloudModel = getGenerativeModel(ai, {
    mode: 'only_in_cloud' as InferenceMode,
    model: CLOUD_MODEL_ID,
    inCloudParams: {
      model: CLOUD_MODEL_ID,
    },
  });

  const prompt = `You are a contract analysis expert. Analyze this contract and return a JSON object.
CRITICAL: Preserve ALL [TOKEN_N] placeholders exactly as they appear.

Return JSON with these exact fields:
- summary: 3-sentence plain-language overview (string)
- riskScore: overall risk 1-100 (number)
- riskyClauses: array of {title: string, severity: "High"|"Medium"|"Low", excerpt: string, explanation: string}
- hiddenTraps: array of {type: string, detail: string}
- negotiationTips: array of strings

Contract:
${sanitizedText}`;

  const startTime = performance.now();
  const response = await cloudModel.generateContent({
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: { responseMimeType: 'application/json' },
  });
  const latencyMs = performance.now() - startTime;

  const responseText = response.response.text();
  const parsed: {
    summary: unknown;
    riskScore: unknown;
    riskyClauses: unknown;
    hiddenTraps: unknown;
    negotiationTips: unknown;
  } = JSON.parse(responseText);

  if (typeof parsed.summary !== 'string') {
    throw new Error('Invalid cloud response: missing summary');
  }

  if (
    typeof parsed.riskScore !== 'number' ||
    parsed.riskScore < 1 ||
    parsed.riskScore > 100
  ) {
    throw new Error('Invalid cloud response: riskScore must be 1-100');
  }

  if (!Array.isArray(parsed.riskyClauses)) {
    throw new Error('Invalid cloud response: riskyClauses must be array');
  }
  for (const clause of parsed.riskyClauses as Record<string, unknown>[]) {
    if (typeof clause.title !== 'string') {
      throw new Error('Invalid cloud response: riskyClauses item missing title');
    }
    if (!['High', 'Medium', 'Low'].includes(clause.severity as string)) {
      throw new Error(`Invalid severity: ${String(clause.severity)}`);
    }
    if (typeof clause.excerpt !== 'string') {
      throw new Error('Invalid cloud response: riskyClauses item missing excerpt');
    }
    if (typeof clause.explanation !== 'string') {
      throw new Error('Invalid cloud response: riskyClauses item missing explanation');
    }
  }

  if (!Array.isArray(parsed.hiddenTraps)) {
    throw new Error('Invalid cloud response: hiddenTraps must be array');
  }
  for (const trap of parsed.hiddenTraps as Record<string, unknown>[]) {
    if (typeof trap.type !== 'string') {
      throw new Error('Invalid cloud response: hiddenTraps item missing type');
    }
    if (typeof trap.detail !== 'string') {
      throw new Error('Invalid cloud response: hiddenTraps item missing detail');
    }
  }

  if (!Array.isArray(parsed.negotiationTips)) {
    throw new Error('Invalid cloud response: negotiationTips must be array');
  }
  for (const tip of parsed.negotiationTips as unknown[]) {
    if (typeof tip !== 'string') {
      throw new Error('Invalid cloud response: negotiationTips must be string array');
    }
  }

  return {
    result: {
      summary: parsed.summary as string,
      riskScore: parsed.riskScore as number,
      riskyClauses: parsed.riskyClauses as RiskyClause[],
      hiddenTraps: parsed.hiddenTraps as HiddenTrap[],
      negotiationTips: parsed.negotiationTips as string[],
      raw: responseText,
    },
    latencyMs,
  };
}

export function rehydrateText(text: string, vaultMap: Map<string, string>): string {
  // Single pass with a callback so "$" (e.g. "$5,000") in real values is never
  // interpreted as a regex replacement pattern, and tokens cannot collide.
  return text.replace(/\[[A-Z_]+_\d+\]/g, (token) => vaultMap.get(token) ?? token);
}