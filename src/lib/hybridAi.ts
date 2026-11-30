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
  | 'ORG'
  | 'LOCATION'
  | 'EMAIL'
  | 'PHONE'
  | 'CUSTOM';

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
 * Filters out email domains from extracted entities to prevent misclassification.
 * - Removes any entity whose value is a substring of a detected EMAIL entity
 *   (e.g., "gmail.com" extracted from "user@gmail.com").
 * - Removes known public email provider domains when they appear as standalone ORG/LOCATION.
 */
export function filterEmailDomains(entities: Entity[], emailEntities: Entity[]): Entity[] {
  const emailValues = emailEntities.map((e) => e.realValue.toLowerCase());
  const emailDomains = new Set<string>();

  // Extract domains from email addresses
  for (const email of emailValues) {
    const atIndex = email.indexOf('@');
    if (atIndex !== -1) {
      emailDomains.add(email.slice(atIndex + 1));
    }
  }

  // Known public email provider domains to always filter out
  const publicEmailDomains = new Set([
    'gmail.com',
    'yahoo.com',
    'outlook.com',
    'hotmail.com',
    'icloud.com',
    'proton.me',
    'protonmail.com',
    'aol.com',
    'msn.com',
    'live.com',
    'yahoo.co.uk',
    'googlemail.com',
  ]);

  return entities.filter((entity) => {
    const value = entity.realValue.toLowerCase();

    // Filter if entity value is a substring of any email (e.g., "gmail.com" in "user@gmail.com")
    for (const email of emailValues) {
      if (email.includes(value) && email !== value) {
        return false;
      }
    }

    // Filter if entity is a known public email domain
    if (publicEmailDomains.has(value)) {
      return false;
    }

    // Filter if entity is a domain extracted from an email
    if (emailDomains.has(value)) {
      return false;
    }

    return true;
  });
}

/**
 * Deterministic post-processing reclassifier for Gemini Nano entities.
 * Runs after on-device extraction to fix common misclassifications:
 * - Schools, institutes, companies, "M/s." prefixed entities → ORG
 * - Cities, states, countries, street addresses → LOCATION
 */
export function reclassifyEntities(entities: Entity[]): Entity[] {
  const orgKeywords = /\b(M\/s\.?|Co\.?|Ltd\.?|LLC|Inc\.?|Corp\.?|Corporation|Company|LLP|LP|GmbH|School|Institute|University|College|Academy|Hospital|Bank|Ministry|Department|Agency|Authority|Board|Commission|Council|Foundation|Trust|Society|Association|Organization|Organisation|Group|Holdings|Enterprises|Industries|Technologies|Systems|Solutions|Services|Consulting|Partners|Associates|International|Global|National|Federal|State|Municipal|Public|Private|Limited|Pvt\.?|Ltd\.?)\b/i;
  const locationKeywords = /\b(India|Dubai|UAE|Rajasthan|Al\s+Garhoud|Street|St\.?|Road|Rd\.?|Avenue|Ave\.?|Boulevard|Blvd\.?|Lane|Ln\.?|Drive|Dr\.?|Court|Ct\.?|Way|Terrace|Place|Pl\.?|City|State|Province|Country|District|County|Region|Area|Zone|Sector|Block|Floor|Fl\.?|Suite|Ste\.?|Apartment|Apt\.?|Unit|Building|Bldg\.?|Tower|Complex|Park|Plaza|Center|Centre|Mall|Market|Square|Circle|Crossing|Junction|Intersection|Highway|Hwy\.?|Expressway|Freeway|Turnpike|Parkway|Drive|Lane|Path|Trail|Walk|Alley|Court|Place|Row|Terrace|View|Heights|Hills|Valley|Ridge|Park|Gardens|Estates|Village|Town|Township|Borough|Municipality|Metropolis|Capital)\b/i;
  const locationCommaPattern = /^[A-Z][a-z]+(?:\s+[A-Z][a-z]+)*\s*,\s*[A-Z][a-z]+(?:\s+[A-Z][a-z]+)*$/;

  return entities.map((entity) => {
    if (entity.type !== 'PERSON') return entity;

    const value = entity.realValue;

    // Check for ORG keywords (companies, schools, institutes, government bodies)
    if (orgKeywords.test(value)) {
      return { ...entity, type: 'ORG' as EntityType };
    }

    // Check for LOCATION patterns (geographic indicators, "City, Country" format)
    if (locationKeywords.test(value) || locationCommaPattern.test(value.trim())) {
      return { ...entity, type: 'LOCATION' as EntityType };
    }

    return entity;
  });
}

/**
 * Heuristic guard used before a cloud audit when on-device Gemini Nano did NOT
 * run (regex-only mode). Regex only redacts structured PII (email/phone/SSN),
 * so person names, organizations, and locations remain in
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

  // Company/organization indicators
  const orgPattern = /\b(?:M\/s\.?|Co\.?|Ltd\.?|LLC|Inc\.?|Corp\.?|Corporation|Company|LLP|LP|GmbH|School|Institute|University|College|Academy|Hospital|Bank|Ministry|Department|Agency|Authority|Board|Commission|Council|Foundation|Trust|Society|Association|Organization|Organisation|Group|Holdings|Enterprises|Industries|Technologies|Systems|Solutions|Services|Consulting|Partners|Associates)\b/i;
  if (orgPattern.test(text)) {
    return true;
  }

  // Location indicators (cities, states, countries)
  const locationPattern = /\b(?:India|Dubai|UAE|Rajasthan|Al\s+Garhoud|[A-Z][a-z]+(?:\s+[A-Z][a-z]+)*\s*,\s*[A-Z][a-z]+(?:\s+[A-Z][a-z]+)*)\b/;
  if (locationPattern.test(text)) {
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
          'You are a strict PII extractor. Classify each entity into ONE category: PERSON, ORG, or LOCATION. PERSON: only individual human names. ORG: companies, businesses, "M/s." prefix, schools, institutes, universities, government bodies. LOCATION: cities, states, countries, street addresses. NEVER classify schools, institutes, companies, or geographic places as PERSON. DO NOT extract email domains (e.g., "gmail.com", "yahoo.com") separately from full email addresses. Return ONLY a JSON array of objects: {"value": "...", "type": "PERSON|ORG|LOCATION"}. No commentary.',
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

  // Detect government/tax IDs & standalone SSNs (classified as CUSTOM via regex)
  ID_REGEX.lastIndex = 0;
  let idIndex = 1;
  while ((match = ID_REGEX.exec(rawText)) !== null) {
    const value = match[0];
    if (!seen.has(value)) {
      seen.add(value);
      entities.push({
        token: `[CUSTOM_${idIndex++}]`,
        realValue: value,
        type: 'CUSTOM',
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
        token: `[CUSTOM_${idIndex++}]`,
        realValue: value,
        type: 'CUSTOM',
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
      const compactPrompt = `You are a strict PII extractor. Classify each entity into ONE category: PERSON, ORG, or LOCATION.

Categories:
- PERSON: ONLY full or partial names of individual human beings (e.g., "Shivmalini Jayaraj", "John Smith").
- ORG: Companies, businesses, prefix "M/s.", schools, colleges, institutes, universities, government bodies, hospitals, banks, ministries (e.g., "Indian High School, Al Garhoud", "M/s. Jashanmal National Co.", "Mody Institute of Education", "Apollo Hospital", "Reserve Bank of India").
- LOCATION: Cities, neighborhoods, states, provinces, countries, street addresses (e.g., "Rajasthan, India", "Dubai", "123 Main St, Springfield").

CRITICAL RULES:
- NEVER classify schools, institutes, companies, or geographic places as PERSON.
- If an entity is a school, institute, or company → ORG.
- If it is a city, state, country, or street address → LOCATION.
- DO NOT extract email domains (e.g., "gmail.com", "yahoo.com") separately from full email addresses. Full emails are handled by a separate regex pass.
- Return ONLY a JSON array of objects: {"value": "...", "type": "PERSON|ORG|LOCATION"}.
- Do NOT include standalone US state names, generic legal/contract words, or phrases like "account within".
- No commentary.

Examples:
Input: "Shivmalini Jayaraj works at M/s. Jashanmal National Co. in Dubai."
Output: [{"value": "Shivmalini Jayaraj", "type": "PERSON"}, {"value": "M/s. Jashanmal National Co.", "type": "ORG"}, {"value": "Dubai", "type": "LOCATION"}]

Input: "The student attends Indian High School, Al Garhoud, located in Rajasthan, India."
Output: [{"value": "Indian High School, Al Garhoud", "type": "ORG"}, {"value": "Rajasthan, India", "type": "LOCATION"}]

Input: "Dr. Sarah Chen lives at 123 Main Street, Springfield."
Output: [{"value": "Sarah Chen", "type": "PERSON"}, {"value": "123 Main Street, Springfield", "type": "LOCATION"}]

Text:
${rawText}`;
      const responseText = await cachedNanoSession.prompt(compactPrompt, {
        responseConstraint: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              value: { type: 'string' },
              type: { type: 'string', enum: ['PERSON', 'ORG', 'LOCATION'] },
            },
            required: ['value', 'type'],
          },
        },
      });
      const jsonStr = responseText
        .trim()
        .replace(/^```(?:json)?\n?/, '')
        .replace(/\n?```$/, '');
      const parsed = JSON.parse(jsonStr);
      if (Array.isArray(parsed)) {
        rawNanoStrings = parsed
          .map((item) => (typeof item === 'object' && item.value ? `${item.value}|||${item.type}` : ''))
          .filter((s): s is string => typeof s === 'string' && s.trim().length > 1);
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

      const nanoPrompt = `You are a strict PII extractor. Classify each entity into ONE category: PERSON, ORG, or LOCATION.

Categories:
- PERSON: ONLY full or partial names of individual human beings (e.g., "Shivmalini Jayaraj", "John Smith").
- ORG: Companies, businesses, prefix "M/s.", schools, colleges, institutes, universities, government bodies, hospitals, banks, ministries (e.g., "Indian High School, Al Garhoud", "M/s. Jashanmal National Co.", "Mody Institute of Education", "Apollo Hospital", "Reserve Bank of India").
- LOCATION: Cities, neighborhoods, states, provinces, countries, street addresses (e.g., "Rajasthan, India", "Dubai", "123 Main St, Springfield").

CRITICAL RULES:
- NEVER classify schools, institutes, companies, or geographic places as PERSON.
- If an entity is a school, institute, or company → ORG.
- If it is a city, state, country, or street address → LOCATION.
- DO NOT extract email domains (e.g., "gmail.com", "yahoo.com") separately from full email addresses. Full emails are handled by a separate regex pass.
- Return ONLY a JSON array of objects: {"value": "...", "type": "PERSON|ORG|LOCATION"}.
- Do NOT include standalone US state names, generic legal/contract words, or phrases like "account within".
- No commentary.

Examples:
Input: "Shivmalini Jayaraj works at M/s. Jashanmal National Co. in Dubai."
Output: [{"value": "Shivmalini Jayaraj", "type": "PERSON"}, {"value": "M/s. Jashanmal National Co.", "type": "ORG"}, {"value": "Dubai", "type": "LOCATION"}]

Input: "The student attends Indian High School, Al Garhoud, located in Rajasthan, India."
Output: [{"value": "Indian High School, Al Garhoud", "type": "ORG"}, {"value": "Rajasthan, India", "type": "LOCATION"}]

Input: "Dr. Sarah Chen lives at 123 Main Street, Springfield."
Output: [{"value": "Sarah Chen", "type": "PERSON"}, {"value": "123 Main Street, Springfield", "type": "LOCATION"}]

Text:
${rawText}`;
      const nanoResult = await onDeviceModel.generateContent(nanoPrompt);
      onDeviceLatencyMs = performance.now() - onDeviceStart;

      const nanoResponseText = nanoResult.response.text().trim();
      const jsonStr = nanoResponseText
        .replace(/^```(?:json)?\n?/, '')
        .replace(/\n?```$/, '');
      const parsed = JSON.parse(jsonStr);
      if (Array.isArray(parsed)) {
        rawNanoStrings = parsed
          .map((item) => (typeof item === 'object' && item.value ? `${item.value}|||${item.type}` : ''))
          .filter((s): s is string => typeof s === 'string' && s.trim().length > 1);
      }
    }

    const nanoStaged: Entity[] = [];
    let personIndex = 1, orgIndex = 1, locationIndex = 1;
    for (const val of rawNanoStrings) {
      const parts = val.split('|||');
      if (parts.length !== 2) continue;
      const trimmed = parts[0].trim();
      const type = parts[1].trim() as EntityType;
      if (!trimmed || seen.has(trimmed)) {
        continue;
      }
      seen.add(trimmed);
      let token = '';
      if (type === 'PERSON') {
        token = `[PERSON_${personIndex++}]`;
      } else if (type === 'ORG') {
        token = `[ORG_${orgIndex++}]`;
      } else if (type === 'LOCATION') {
        token = `[LOCATION_${locationIndex++}]`;
      } else {
        continue;
      }
      nanoStaged.push({
        token,
        realValue: trimmed,
        type,
        source: 'Gemini Nano',
        enabled: true,
      });
    }

    // Filter out email domains from Gemini Nano entities before reclassification
    const emailEntities = entities.filter((e) => e.type === 'EMAIL');
    const filteredNanoStaged = filterEmailDomains(nanoStaged, emailEntities);

    // Apply deterministic post-processing reclassifier to fix misclassifications
    const reclassified = reclassifyEntities(filteredNanoStaged);

    entities.push(...reclassified);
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