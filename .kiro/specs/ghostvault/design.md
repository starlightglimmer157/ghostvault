# Design Document: GhostVault

## Overview

GhostVault is a production-ready web application built with Vite, React, TypeScript, and Tailwind CSS that enables users to analyze sensitive contracts using cloud AI without exposing personal identities. The system implements a hybrid AI pipeline that performs local PII detection using regex and on-device Gemini Nano via Firebase AI Logic, tokenizes sensitive data in the browser, sends only anonymized text to cloud Gemini for contract auditing, and rehydrates real values back into the final report locally.

### Core Workflow

1. **Local Scan**: User pastes contract text → Regex detects structured PII (emails, phones, IDs) → On-device Gemini Nano detects contextual PII (names, addresses, companies) → Display detected entities for user review
2. **Tokenization**: User enables/disables entities → System replaces enabled entities with reversible tokens ([PERSON_1], [EMAIL_1], etc.) → Store token-to-value mapping in browser memory
3. **Cloud Audit**: Send sanitized text to cloud Gemini 2.5 Flash → Receive structured risk analysis with tokens preserved → Display raw cloud output with tokens
4. **Rehydration**: Replace tokens with real values locally → Display final report with actual PII for user context

### Key Design Principles

- **Privacy-First**: PII never leaves the browser in raw form; only anonymized tokens reach the cloud
- **Graceful Degradation**: Application functions with regex-only detection if Gemini Nano is unavailable
- **User Control**: Users review and approve which entities to redact before cloud processing
- **Transparency**: Users can inspect the exact sanitized payload sent to cloud AI
- **Modularity**: Clean separation between Firebase, hybrid AI logic, UI components, and data utilities

## Architecture

### High-Level Architecture

```mermaid
graph TB
    subgraph Browser["Browser (User's Device)"]
        UI[React UI - 3 Columns]
        
        subgraph LocalProcessing["Local Processing Layer"]
            RegexScanner[Regex PII Scanner]
            GeminiNano[On-Device Gemini Nano]
            Tokenizer[Tokenization Engine]
            Vault[In-Memory Vault Map]
            Rehydrator[Rehydration Engine]
        end
        
        subgraph FirebaseLayer["Firebase Layer"]
            FirebaseInit[Firebase Initialization]
            AppCheck[App Check - ReCaptcha v3]
            AILogic[Firebase AI Logic SDK]
        end
    end
    
    subgraph Cloud["Cloud Services"]
        ChromeAPI[Chrome Prompt API]
        CloudGemini[Cloud Gemini 2.5 Flash]
        FirebaseServices[Firebase Backend Services]
    end
    
    UI -->|Raw Contract Text| RegexScanner
    RegexScanner -->|Detected Entities| UI
    UI -->|Trigger On-Device Scan| GeminiNano
    GeminiNano -.->|via AI Logic| ChromeAPI
    ChromeAPI -.->|Contextual Entities| GeminiNano
    GeminiNano -->|Detected Entities| UI
    
    UI -->|Enabled Entities| Tokenizer
    Tokenizer -->|Sanitized Text| UI
    Tokenizer -->|Token Map| Vault
    
    UI -->|Sanitized Text| AILogic
    AILogic -->|via App Check| FirebaseServices
    AILogic -->|Prompt Request| CloudGemini
    CloudGemini -->|Tokenized Analysis| AILogic
    AILogic -->|Cloud Response| UI
    
    UI -->|Tokenized Output| Rehydrator
    Vault -->|Token Map| Rehydrator
    Rehydrator -->|Rehydrated Report| UI
    
    style Browser fill:#1e293b,stroke:#64748b,color:#f1f5f9
    style LocalProcessing fill:#374151,stroke:#6b7280,color:#f1f5f9
    style FirebaseLayer fill:#374151,stroke:#6b7280,color:#f1f5f9
    style Cloud fill:#0f172a,stroke:#475569,color:#f1f5f9
```

### Component Architecture

```mermaid
graph LR
    subgraph App["App.tsx - Main Container"]
        AppState[Application State]
        NavBar[Navbar Component]
        Col1[Column 1: Raw Input]
        Col2[Column 2: Sanitized]
        Col3[Column 3: Audit Report]
    end
    
    subgraph Components["UI Components"]
        EntityList[Entity Review List]
        TokenChips[Token Chip Display]
        RiskGauge[Risk Score Gauge]
        ClauseCards[Risky Clause Cards]
        TelemetryPill[Telemetry Badge]
        PayloadInspector[JSON Inspector Drawer]
    end
    
    subgraph Lib["Library Layer (src/lib)"]
        Firebase[firebase.ts]
        HybridAI[hybridAi.ts]
    end
    
    subgraph Data["Data Layer (src/data)"]
        SampleContracts[sampleContracts.ts]
    end
    
    App --> Components
    App --> Lib
    App --> Data
    
    Firebase --> HybridAI
    
    style App fill:#312e81,stroke:#6366f1,color:#f1f5f9
    style Components fill:#065f46,stroke:#10b981,color:#f1f5f9
    style Lib fill:#7f1d1d,stroke:#ef4444,color:#f1f5f9
    style Data fill:#164e63,stroke:#06b6d4,color:#f1f5f9
```

## Data Flow

### Hybrid AI Pipeline Data Flow

```mermaid
sequenceDiagram
    actor User
    participant UI as React UI
    participant Regex as Regex Scanner
    participant Nano as Gemini Nano
    participant Token as Tokenizer
    participant Vault as In-Memory Vault
    participant Cloud as Cloud Gemini
    participant Rehydrate as Rehydrator
    
    User->>UI: Paste contract text
    User->>UI: Click "1. Scan Locally"
    
    UI->>Regex: runLocalScan(rawText)
    Regex->>Regex: Detect emails, phones, IDs, accounts
    Regex-->>UI: Return entities with source="Regex"
    
    UI->>Nano: Request on-device detection
    Note over Nano: mode: ONLY_ON_DEVICE
    Nano->>Nano: Detect names, addresses, companies
    Nano-->>UI: Return entities with source="Gemini Nano"
    Note over UI: If Nano unavailable,<br/>use Regex results only
    
    UI->>User: Display entity review list
    User->>UI: Enable/disable entities, add custom words
    
    User->>UI: Click "2. Approve & Run Cloud Audit"
    UI->>Token: tokenizeText(rawText, enabledEntities)
    Token->>Token: Replace entities with [TYPE_N] tokens
    Token->>Vault: Store token → real value mapping
    Token-->>UI: Return sanitizedText + vaultMap
    
    UI->>User: Display sanitized payload preview
    
    UI->>Cloud: Send sanitizedText via AI Logic
    Note over Cloud: mode: ONLY_IN_CLOUD<br/>model: gemini-2.5-flash
    Cloud->>Cloud: Analyze contract, preserve tokens
    Cloud-->>UI: Return JSON with tokens intact
    
    UI->>User: Display raw cloud output (tokens visible)
    
    UI->>Rehydrate: rehydrateText(cloudOutput, vaultMap)
    Rehydrate->>Vault: Retrieve real values
    Rehydrate->>Rehydrate: Replace [TYPE_N] with real values
    Rehydrate-->>UI: Return rehydrated text
    
    UI->>User: Display final report with real PII
```

### State Management Flow

The application uses React's built-in state management with TypeScript for type safety. State is lifted to the App component and passed down to child components via props.

```mermaid
stateDiagram-v2
    [*] --> Idle
    
    Idle --> LocalScanning: User clicks "Scan Locally"
    LocalScanning --> EntityReview: Scan complete
    EntityReview --> EntityReview: User toggles entities
    
    EntityReview --> Tokenizing: User clicks "Approve & Run Cloud Audit"
    Tokenizing --> CloudAuditing: Tokenization complete
    CloudAuditing --> ResultsReady: Cloud response received
    
    ResultsReady --> ResultsReady: User toggles Rehydrated/Raw view
    ResultsReady --> Idle: User loads new contract
    
    LocalScanning --> Error: Scan fails
    CloudAuditing --> Error: Cloud request fails
    Error --> Idle: User retries
    
    note right of EntityReview
        State includes:
        - rawText: string
        - detectedEntities: Entity[]
        - engineUsed: string
        - localLatency: number
    end note
    
    note right of ResultsReady
        State includes:
        - sanitizedText: string
        - vaultMap: Map<string, string>
        - cloudResponse: AuditResult
        - cloudLatency: number
        - showRehydrated: boolean
    end note
```

## Components and Interfaces

### Type Definitions

```typescript
// Entity detected by local scanner
interface Entity {
  token: string;              // e.g., "[EMAIL_1]", "[PERSON_2]"
  realValue: string;          // The actual PII value
  type: EntityType;           // Classification of the entity
  source: 'Regex' | 'Gemini Nano';  // Detection method
  enabled: boolean;           // User's choice to redact or not
}

type EntityType = 
  | 'PERSON' 
  | 'ADDRESS' 
  | 'COMPANY' 
  | 'EMAIL' 
  | 'PHONE' 
  | 'ID' 
  | 'ACCOUNT';

// Result from local scanning
interface LocalScanResult {
  entities: Entity[];
  engineUsed: string;         // e.g., "Gemini Nano (On-Device)" or "Basic Protection (Regex Local Scan)"
  regexLatencyMs: number;
  onDeviceLatencyMs: number;  // 0 if Gemini Nano unavailable
}

// Result from tokenization
interface TokenizationResult {
  sanitizedText: string;      // Contract with tokens replacing PII
  vaultMap: Map<string, string>;  // token → realValue mapping
}

// Cloud audit response structure
interface AuditResult {
  summary: string;            // 3-sentence plain-language overview
  riskScore: number;          // 1-100 scale
  riskyClauses: RiskyClause[];
  hiddenTraps: HiddenTrap[];
  negotiationTips: string[];
  raw: string;                // Raw JSON payload for inspection
}

interface RiskyClause {
  title: string;
  severity: 'High' | 'Medium' | 'Low';
  excerpt: string;            // Relevant text snippet with possible tokens
  explanation: string;        // Why it's risky
}

interface HiddenTrap {
  type: string;               // e.g., "Automatic Renewal", "Hidden Fee"
  detail: string;             // Description with possible tokens
}

// Application state
interface AppState {
  // Phase 1: Raw input
  rawText: string;
  
  // Phase 2: Local scan results
  scanStatus: 'idle' | 'scanning' | 'complete' | 'error';
  scanError: string | null;
  detectedEntities: Entity[];
  engineUsed: string;
  localLatency: number;
  
  // Phase 3: Tokenization
  sanitizedText: string;
  vaultMap: Map<string, string>;
  
  // Phase 4: Cloud audit
  auditStatus: 'idle' | 'auditing' | 'complete' | 'error';
  auditError: string | null;
  auditResult: AuditResult | null;
  cloudLatency: number;
  
  // UI state
  showRehydrated: boolean;    // Toggle between raw/rehydrated view
  isOnline: boolean;          // Network status
}

// Sample contract structure
interface SampleContract {
  id: string;
  name: string;
  type: 'rental' | 'internship' | 'loan';
  content: string;
}
```

### Component Structure

#### Main Application Component

**File**: `src/App.tsx`

```typescript
function App() {
  const [state, setState] = useState<AppState>(initialState);
  
  // Handlers
  const handleLoadSample = (contractId: string) => { /* ... */ };
  const handleLocalScan = async () => { /* ... */ };
  const handleToggleEntity = (token: string) => { /* ... */ };
  const handleAddCustomEntity = (value: string, type: EntityType) => { /* ... */ };
  const handleCloudAudit = async () => { /* ... */ };
  const handleToggleView = () => { /* ... */ };
  
  return (
    <div className="min-h-screen bg-slate-900 text-slate-100">
      <Navbar 
        onLoadSample={handleLoadSample}
        engineUsed={state.engineUsed}
        isOnline={state.isOnline}
        piiCount={state.detectedEntities.filter(e => e.enabled).length}
        localLatency={state.localLatency}
        cloudLatency={state.cloudLatency}
      />
      
      <main className="grid grid-cols-3 gap-6 p-6">
        <Column1_RawInput
          rawText={state.rawText}
          onTextChange={setText}
          onScan={handleLocalScan}
          scanStatus={state.scanStatus}
          entities={state.detectedEntities}
          onToggleEntity={handleToggleEntity}
          onAddCustom={handleAddCustomEntity}
        />
        
        <Column2_SanitizedPayload
          sanitizedText={state.sanitizedText}
          rawPiiCount={0}
          scanComplete={state.scanStatus === 'complete'}
        />
        
        <Column3_AuditReport
          scanComplete={state.scanStatus === 'complete'}
          auditStatus={state.auditStatus}
          auditResult={state.auditResult}
          vaultMap={state.vaultMap}
          showRehydrated={state.showRehydrated}
          onToggleView={handleToggleView}
          onRunAudit={handleCloudAudit}
        />
      </main>
    </div>
  );
}
```

#### Navbar Component

**File**: `src/components/Navbar.tsx`

Displays:
- GhostVault logo
- Sample preset pills (Rental Lease, Internship Offer, Personal Loan)
- Hybrid Telemetry Pill with:
  - Local engine badge (⚡ Gemini Nano or 🛡️ Basic Regex)
  - Network status (Online/Offline)
  - PII Protected counter
  - On-Device latency badge (when available)
  - Cloud latency badge (when available)

#### Column 1: Raw Document Input

**File**: `src/components/Column1_RawInput.tsx`

Features:
- Crimson/amber accent theme
- Editable textarea for contract input
- "1. Scan Locally (On-Device)" button
- Entity review list after scan completes
  - Each entity shows: token, real value, source tag, enable/disable checkbox
  - Grouped by type (Persons, Emails, Phones, etc.)
- "+ Add Custom Word to Redact" input bar

**Child Component**: `src/components/EntityReviewList.tsx`

#### Column 2: Sanitized Payload Inspector

**File**: `src/components/Column2_SanitizedPayload.tsx`

Features:
- Teal/emerald accent theme
- Display sanitized text with color-coded token chips
- "Payload Proof Banner" showing "0 Raw PII Items • Ready for Cloud"
- Expandable "Inspect Exact JSON Sent to Cloud" drawer
  - Shows raw JSON structure with sanitized text only

**Child Component**: `src/components/PayloadInspector.tsx`

#### Column 3: Rehydrated Audit Report

**File**: `src/components/Column3_AuditReport.tsx`

Features:
- Indigo accent theme
- "2. Approve & Run Cloud Audit" button (disabled until scan completes)
- Toggle switch: "Rehydrated View (Real Details)" vs "Raw Cloud Output (Placeholders)"
- Risk score gauge (1-100 scale with color gradient)
- Summary section (3-sentence overview)
- Risky clauses section (cards with title, severity badge, excerpt, explanation)
- Hidden traps section (list with type and detail)
- Negotiation tips section (checklist)
- Disclaimer footer
- Rehydrated values highlighted with dotted underline and tooltip on hover

**Child Components**:
- `src/components/RiskGauge.tsx`
- `src/components/RiskyClauseCard.tsx`
- `src/components/HiddenTrapsList.tsx`
- `src/components/NegotiationTips.tsx`

### Library Modules

#### Firebase Initialization

**File**: `src/lib/firebase.ts`

Responsibilities:
- Initialize Firebase app with environment variables
- Initialize Firebase App Check with ReCaptchaV3Provider
- Handle debug token for local development
- Initialize Firebase AI Logic with GoogleAIBackend
- Export `ai` instance for model creation

```typescript
import { initializeApp } from 'firebase/app';
import { initializeAppCheck, ReCaptchaV3Provider } from 'firebase/app-check';
import { getAI, GoogleAIBackend } from 'firebase/ai';

// Initialize Firebase
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

const firebaseApp = initializeApp(firebaseConfig);

// Set up debug token for local development
if (import.meta.env.VITE_APPCHECK_DEBUG_TOKEN) {
  (self as any).FIREBASE_APPCHECK_DEBUG_TOKEN = 
    import.meta.env.VITE_APPCHECK_DEBUG_TOKEN;
}

// Initialize App Check
const appCheck = initializeAppCheck(firebaseApp, {
  provider: new ReCaptchaV3Provider(import.meta.env.VITE_FIREBASE_RECAPTCHA_SITE_KEY),
  isTokenAutoRefreshEnabled: true,
});

// Initialize AI Logic with Google AI backend
export const ai = getAI(firebaseApp, { backend: new GoogleAIBackend() });
```

#### Hybrid AI Logic

**File**: `src/lib/hybridAi.ts`

Functions:

1. **`runLocalScan(rawText: string): Promise<LocalScanResult>`**
   - Execute regex detection for structured PII
   - Attempt on-device Gemini Nano detection for contextual PII
   - Return combined results with graceful degradation if Nano unavailable
   - Track latency for both detection methods

2. **`tokenizeText(rawText: string, entities: Entity[]): TokenizationResult`**
   - Replace enabled entities with tokens in deterministic order
   - Build vault map storing token → real value mappings
   - Return sanitized text and vault map

3. **`runCloudAudit(sanitizedText: string): Promise<{ result: AuditResult, latencyMs: number }>`**
   - Create cloud model with mode ONLY_IN_CLOUD, model "gemini-2.5-flash"
   - Configure JSON response schema
   - Send prompt with sanitized text, instructing model to preserve tokens
   - Parse and validate response structure
   - Track cloud latency

4. **`rehydrateText(text: string, vaultMap: Map<string, string>): string`**
   - Replace all tokens with real values from vault map
   - Preserve tokens that don't exist in vault map
   - Return rehydrated text

Implementation details based on [Firebase AI Logic hybrid inference documentation](https://firebase.google.com/docs/ai-logic/hybrid/web/get-started):

```typescript
import { getGenerativeModel, InferenceMode } from 'firebase/ai';
import { ai } from './firebase';

// Regex patterns for structured PII detection
const REGEX_PATTERNS = {
  EMAIL: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g,
  PHONE: /\b(?:\+?1[-.\s]?)?\(?([0-9]{3})\)?[-.\s]?([0-9]{3})[-.\s]?([0-9]{4})\b/g,
  ID: /\b(?:SSN|Tax ID|ID|License)[-:\s]?[0-9]{3}-?[0-9]{2}-?[0-9]{4}\b/gi,
  ACCOUNT: /\b(?:Account|Acct|A\/C)[-:\s#]?[0-9]{8,17}\b/gi,
};

export async function runLocalScan(rawText: string): Promise<LocalScanResult> {
  const entities: Entity[] = [];
  
  // Phase 1: Regex detection
  const regexStart = performance.now();
  
  // Detect emails
  let match;
  let emailIndex = 1;
  while ((match = REGEX_PATTERNS.EMAIL.exec(rawText)) !== null) {
    entities.push({
      token: `[EMAIL_${emailIndex++}]`,
      realValue: match[0],
      type: 'EMAIL',
      source: 'Regex',
      enabled: true,
    });
  }
  
  // Similar detection for PHONE, ID, ACCOUNT...
  
  const regexLatencyMs = performance.now() - regexStart;
  
  // Phase 2: On-device Gemini Nano detection
  let onDeviceLatencyMs = 0;
  let engineUsed = 'Basic Protection (Regex Local Scan)';
  
  try {
    const onDeviceModel = getGenerativeModel(ai, { 
      mode: InferenceMode.ONLY_ON_DEVICE 
    });
    
    await onDeviceModel.initializeDeviceModel((progress) => {
      console.log(`Model download: ${Math.round(progress * 100)}%`);
    });
    
    const onDeviceStart = performance.now();
    
    const prompt = `Analyze this text and return ONLY a JSON array of entities with format:
[{"type": "PERSON"|"ADDRESS"|"COMPANY", "value": "detected text"}]

Text: ${rawText}`;
    
    const result = await onDeviceModel.generateContent(prompt);
    const responseText = result.response.text();
    const nanoEntities = JSON.parse(responseText);
    
    // Add Gemini Nano detected entities
    let personIndex = 1, addressIndex = 1, companyIndex = 1;
    for (const entity of nanoEntities) {
      if (entity.type === 'PERSON') {
        entities.push({
          token: `[PERSON_${personIndex++}]`,
          realValue: entity.value,
          type: 'PERSON',
          source: 'Gemini Nano',
          enabled: true,
        });
      }
      // Similar for ADDRESS, COMPANY...
    }
    
    onDeviceLatencyMs = performance.now() - onDeviceStart;
    engineUsed = 'Gemini Nano (On-Device)';
    
  } catch (error) {
    console.warn('On-device Gemini Nano unavailable, using regex only:', error);
    // Graceful degradation: continue with regex results only
  }
  
  return {
    entities,
    engineUsed,
    regexLatencyMs,
    onDeviceLatencyMs,
  };
}

export function tokenizeText(
  rawText: string, 
  entities: Entity[]
): TokenizationResult {
  let sanitizedText = rawText;
  const vaultMap = new Map<string, string>();
  
  // Sort entities by position in text (longest first to avoid partial replacements)
  const enabledEntities = entities.filter(e => e.enabled)
    .sort((a, b) => b.realValue.length - a.realValue.length);
  
  for (const entity of enabledEntities) {
    sanitizedText = sanitizedText.replace(
      new RegExp(escapeRegex(entity.realValue), 'g'),
      entity.token
    );
    vaultMap.set(entity.token, entity.realValue);
  }
  
  return { sanitizedText, vaultMap };
}

export async function runCloudAudit(
  sanitizedText: string
): Promise<{ result: AuditResult, latencyMs: number }> {
  const cloudModel = getGenerativeModel(ai, {
    mode: InferenceMode.ONLY_IN_CLOUD,
    model: 'gemini-2.5-flash',
  });
  
  const prompt = `You are a contract analysis expert. Analyze this contract and return a JSON object with:
- summary (string): 3-sentence plain-language overview
- riskScore (number): 1-100 scale
- riskyClauses (array): [{title, severity: "High"|"Medium"|"Low", excerpt, explanation}]
- hiddenTraps (array): [{type, detail}]
- negotiationTips (array of strings)

CRITICAL: Preserve ALL [TOKEN_N] placeholders exactly as they appear in your analysis.

Contract:
${sanitizedText}`;
  
  const startTime = performance.now();
  
  const result = await cloudModel.generateContent(prompt, {
    responseMimeType: 'application/json',
  });
  
  const latencyMs = performance.now() - startTime;
  
  const responseText = result.response.text();
  const parsed = JSON.parse(responseText);
  
  // Validate structure
  if (!parsed.summary || typeof parsed.riskScore !== 'number') {
    throw new Error('Invalid cloud response structure');
  }
  
  const auditResult: AuditResult = {
    summary: parsed.summary,
    riskScore: parsed.riskScore,
    riskyClauses: parsed.riskyClauses || [],
    hiddenTraps: parsed.hiddenTraps || [],
    negotiationTips: parsed.negotiationTips || [],
    raw: responseText,
  };
  
  return { result: auditResult, latencyMs };
}

export function rehydrateText(
  text: string, 
  vaultMap: Map<string, string>
): string {
  let rehydrated = text;
  
  for (const [token, realValue] of vaultMap.entries()) {
    rehydrated = rehydrated.replace(
      new RegExp(escapeRegex(token), 'g'),
      realValue
    );
  }
  
  return rehydrated;
}

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
```

### Data Module

#### Sample Contracts

**File**: `src/data/sampleContracts.ts`

Exports three sample contracts with realistic PII and 2-3 legal traps each:
- Rental Lease Agreement
- Internship Offer Letter
- Personal Loan Agreement

```typescript
export const sampleContracts: SampleContract[] = [
  {
    id: 'rental-lease',
    name: 'Sample Rental Lease',
    type: 'rental',
    content: `RESIDENTIAL LEASE AGREEMENT

This Lease Agreement is entered into on January 15, 2026, between:

LANDLORD: Parkview Properties LLC
Address: 892 Elm Street, Springfield, MA 01103
Phone: (413) 555-7829
Email: manager@parkviewprop.com

TENANT: Sarah Mitchell
Address: 456 Oak Avenue, Boston, MA 02115
Phone: (617) 555-3421
Email: sarah.mitchell.1990@gmail.com
SSN: 123-45-6789

PROPERTY: 2-bedroom apartment at 78 Maple Drive, Unit 4B, Springfield, MA 01104

MONTHLY RENT: $1,850 due on the 1st of each month
SECURITY DEPOSIT: $1,850 (Account #ACC-98765432)

TERMS:
1. Lease term is 12 months starting February 1, 2026
2. Automatic renewal clause: This lease will automatically renew for successive 12-month periods unless tenant provides written notice 90 days prior to termination
3. Late fees: $75 for rent received after the 5th, plus $10 per day thereafter
4. Maintenance and repairs under $500 are tenant's responsibility
5. Landlord reserves the right to enter the property with 12 hours notice for inspections

...`
  },
  // Additional contracts...
];
```

## Data Models

### In-Memory Vault Structure

The vault map is a JavaScript `Map<string, string>` that stores token-to-value mappings:

```typescript
Map {
  "[PERSON_1]" => "Sarah Mitchell",
  "[EMAIL_1]" => "sarah.mitchell.1990@gmail.com",
  "[PHONE_1]" => "(617) 555-3421",
  "[ID_1]" => "123-45-6789",
  "[ACCOUNT_1]" => "ACC-98765432",
  "[ADDRESS_1]" => "456 Oak Avenue, Boston, MA 02115",
  "[COMPANY_1]" => "Parkview Properties LLC",
  // ...
}
```

This map is:
- Created during tokenization
- Stored only in browser memory (never persisted)
- Used during rehydration to restore real values
- Cleared when user loads a new contract or refreshes the page

### Firebase AI Logic Model Configuration

**On-Device Model Configuration:**
```typescript
{
  mode: InferenceMode.ONLY_ON_DEVICE,
  // Uses Chrome Prompt API with Gemini Nano
  // Single-turn text generation only
  // Max 9216 tokens
}
```

**Cloud Model Configuration:**
```typescript
{
  mode: InferenceMode.ONLY_IN_CLOUD,
  model: 'gemini-2.5-flash',
  responseMimeType: 'application/json',
  // Uses Gemini Developer API or Vertex AI
  // Requires Firebase App Check enforcement
}
```

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Regex PII Detection Completeness

*For any* text containing PII entities (emails, phones, IDs, accounts), the regex scanner SHALL detect all entities, assign sequential tokens in the correct format ([TYPE_n]), and tag each with source "Regex".

**Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5**

### Property 2: Tokenization and Rehydration Round-Trip Preserves Original Text

*For any* text containing PII entities and a list of those entities, performing tokenization followed by rehydration SHALL return text equivalent to the original input.

**Validates: Requirements 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 6.7, 6.9, 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7**

### Property 3: Rehydration Preserves Unknown Tokens

*For any* tokenized text and vault map, rehydration SHALL preserve all tokens that do not exist in the vault map unchanged.

**Validates: Requirements 7.8**

### Property 4: Gemini Nano Entity Source Tagging

*For any* set of entities detected by on-device Gemini Nano, all entities SHALL be tagged with source "Gemini Nano".

**Validates: Requirements 4.3**

### Property 5: Graceful Degradation on Gemini Nano Failure

*For any* error scenario where on-device Gemini Nano is unavailable, the PII scanner SHALL continue execution without crashing, return only regex-detected entities, set engineUsed status to "Basic Protection (Regex Local Scan)", and SHALL NOT make cloud AI calls.

**Validates: Requirements 5.1, 5.2, 5.3, 5.4**

### Property 6: Sanitized Text Contains No Raw PII

*For any* raw text with detected PII entities and corresponding tokenization, the resulting sanitized text SHALL NOT contain any raw PII values that were marked as enabled for redaction.

**Validates: Requirements 8.2**

### Property 7: Cloud Response Validation - Risk Score Range

*For any* cloud audit response, the riskScore field SHALL be a number between 1 and 100 inclusive.

**Validates: Requirements 8.7**

### Property 8: Cloud Response Validation - Severity Enum

*For any* risky clause in a cloud audit response, the severity field SHALL be one of "High", "Medium", or "Low".

**Validates: Requirements 8.9**

### Property 9: Cloud Response Validation - Structure Completeness

*For any* cloud audit response, the response SHALL contain summary (string), riskScore (number), riskyClauses (array with title, severity, excerpt, explanation), hiddenTraps (array with type, detail), and negotiationTips (array of strings).

**Validates: Requirements 8.5, 8.6, 8.8, 8.10, 8.11**

---

## Appendix: Acceptance Criteria Testing Prework

1.1 THE GhostVault SHALL include a package.json file with all required dependencies for Vite, React, TypeScript, Tailwind CSS, and Firebase
  Thoughts: This is testing that a specific configuration file exists with specific content. This is a one-time setup verification, not a behavior that varies with input.
  Classification: SMOKE
  Test Strategy: Single test to verify package.json exists and contains required dependencies

1.2 THE GhostVault SHALL include a vite.config.ts file configured for React and TypeScript
  Thoughts: This is testing that a specific configuration file exists. This is a one-time setup verification.
  Classification: SMOKE
  Test Strategy: Single test to verify vite.config.ts exists and has correct configuration

1.3 THE GhostVault SHALL include a tsconfig.json file with strict type checking enabled
  Thoughts: This is testing configuration file existence and content. One-time verification.
  Classification: SMOKE
  Test Strategy: Single test to verify tsconfig.json exists with strict: true

1.4 THE GhostVault SHALL include an index.html file as the application entry point
  Thoughts: Testing file existence and basic structure. One-time verification.
  Classification: SMOKE
  Test Strategy: Single test to verify index.html exists

1.5 THE GhostVault SHALL include a src/index.css file with Tailwind CSS directives configured
  Thoughts: Testing file existence and content. One-time verification.
  Classification: SMOKE
  Test Strategy: Single test to verify index.css exists with Tailwind directives

1.6 WHEN a developer runs npm run build, THE GhostVault SHALL complete successfully with zero TypeScript errors
  Thoughts: This tests the build process. This is deterministic - the build either passes or fails. Running it 100 times doesn't add value. This is better as a CI/CD check.
  Classification: INTEGRATION
  Test Strategy: Run build once in CI pipeline and verify exit code is 0

1.7 THE GhostVault SHALL include a .env.example file documenting all required environment variables
  Thoughts: Testing file existence and documentation. One-time verification.
  Classification: SMOKE
  Test Strategy: Single test to verify .env.example exists

1.8 THE GhostVault SHALL include a LICENSE file with Apache 2.0 license text
  Thoughts: Testing file existence and content. One-time verification.
  Classification: SMOKE
  Test Strategy: Single test to verify LICENSE file exists

1.9 THE GhostVault SHALL include a README.md file with Chrome Gemini Nano flag instructions and honest limitations
  Thoughts: Testing file existence and content. One-time verification.
  Classification: SMOKE
  Test Strategy: Single test to verify README.md exists with required sections

2.1 THE Firebase_Module SHALL initialize Firebase using VITE_FIREBASE_API_KEY, VITE_FIREBASE_AUTH_DOMAIN, VITE_FIREBASE_PROJECT_ID, VITE_FIREBASE_STORAGE_BUCKET, VITE_FIREBASE_MESSAGING_SENDER_ID, and VITE_FIREBASE_APP_ID environment variables
  Thoughts: This tests that Firebase initialization uses environment variables. This is deterministic - either it uses them or it doesn't.
  Classification: EXAMPLE
  Test Strategy: Unit test with mocked environment variables

2.2 THE Firebase_Module SHALL initialize Firebase App Check with ReCaptchaV3Provider
  Thoughts: This tests initialization logic. This is deterministic setup code.
  Classification: EXAMPLE
  Test Strategy: Unit test verifying initializeAppCheck is called with ReCaptchaV3Provider

2.3 WHERE VITE_APPCHECK_DEBUG_TOKEN environment variable exists, THE Firebase_Module SHALL attach the debug token to self.FIREBASE_APPCHECK_DEBUG_TOKEN
  Thoughts: This tests conditional logic based on environment variable. This is deterministic.
  Classification: EXAMPLE
  Test Strategy: Unit test with debug token set and verify attachment

2.4 THE Firebase_Module SHALL export an ai instance created by getAI with GoogleAIBackend
  Thoughts: This tests module exports. Deterministic verification.
  Classification: EXAMPLE
  Test Strategy: Unit test verifying ai instance is exported

2.5 WHEN Firebase initialization fails, THE Firebase_Module SHALL throw a descriptive error
  Thoughts: This tests error handling in initialization. This is deterministic.
  Classification: EXAMPLE
  Test Strategy: Unit test with invalid config, verify error is thrown

3.1 WHEN runLocalScan receives Raw_Text, THE PII_Scanner SHALL detect email addresses and assign tokens in format [EMAIL_n]
  Thoughts: This tests our regex detection logic across various email formats. Input variation matters - different email formats, positions, counts. We can generate random text with emails and verify detection.
  Classification: PROPERTY
  Test Strategy: Generate random text with varying email formats and counts, verify all are detected and tokenized correctly

3.2 WHEN runLocalScan receives Raw_Text, THE PII_Scanner SHALL detect phone numbers and assign tokens in format [PHONE_n]
  Thoughts: This tests regex detection across various phone formats. Input variation matters - different formats, with/without country codes, etc.
  Classification: PROPERTY
  Test Strategy: Generate random text with varying phone formats, verify all are detected

3.3 WHEN runLocalScan receives Raw_Text, THE PII_Scanner SHALL detect government/tax/ID numbers and assign tokens in format [ID_n]
  Thoughts: This tests regex detection for ID patterns. Input variation matters for different ID formats.
  Classification: PROPERTY
  Test Strategy: Generate random text with varying ID formats, verify detection

3.4 WHEN runLocalScan receives Raw_Text, THE PII_Scanner SHALL detect bank/account numbers and assign tokens in format [ACCOUNT_n]
  Thoughts: This tests regex detection for account numbers. Input variation matters.
  Classification: PROPERTY
  Test Strategy: Generate random text with varying account formats, verify detection

3.5 FOR ALL detected regex entities, THE PII_Scanner SHALL tag each entity with source "Regex"
  Thoughts: This is an invariant - all regex-detected entities must have source="Regex". This should hold for any detected entity.
  Classification: PROPERTY
  Test Strategy: Generate random text, run regex detection, verify all entities have source="Regex"

3.6 THE PII_Scanner SHALL measure and return regex detection latency in milliseconds
  Thoughts: This tests that latency is measured and returned. The value varies but the behavior is deterministic.
  Classification: EXAMPLE
  Test Strategy: Unit test verifying latency field is present and is a positive number

4.1 WHEN runLocalScan executes on-device detection, THE PII_Scanner SHALL create a local model using getGenerativeModel with mode "only_on_device"
  Thoughts: This tests that our code calls the Firebase AI Logic API correctly. This is deterministic API usage.
  Classification: EXAMPLE
  Test Strategy: Unit test with mocked Firebase AI Logic, verify getGenerativeModel called with correct mode

4.2 WHEN the local model is available, THE PII_Scanner SHALL prompt Gemini Nano to return a strict JSON array of contextual entities with types PERSON, ADDRESS, and COMPANY
  Thoughts: This tests our prompt structure and response parsing. The prompt is deterministic, but we're testing external service behavior.
  Classification: INTEGRATION
  Test Strategy: Integration test with real or mocked Gemini Nano, verify prompt format and response parsing

4.3 FOR ALL entities detected by Gemini Nano, THE PII_Scanner SHALL tag each entity with source "Gemini Nano"
  Thoughts: This is an invariant - all Gemini Nano entities must have source="Gemini Nano".
  Classification: PROPERTY
  Test Strategy: Generate random Gemini Nano responses, verify all entities get correct source tag

4.4 WHEN on-device Gemini Nano completes successfully, THE PII_Scanner SHALL return engineUsed status "Gemini Nano (On-Device)"
  Thoughts: This tests deterministic status reporting after successful execution.
  Classification: EXAMPLE
  Test Strategy: Unit test with mocked successful Gemini Nano response, verify status string

4.5 THE PII_Scanner SHALL measure and return on-device AI latency in milliseconds
  Thoughts: This tests that latency is measured. Deterministic behavior.
  Classification: EXAMPLE
  Test Strategy: Unit test verifying latency field exists and is positive

5.1 WHEN on-device Gemini Nano is unavailable, THE PII_Scanner SHALL catch the error without crashing the application
  Thoughts: This tests error handling robustness. The specific error varies but the behavior should be consistent - no crash.
  Classification: PROPERTY
  Test Strategy: Generate various error scenarios, verify application continues

5.2 WHEN on-device Gemini Nano is unavailable, THE PII_Scanner SHALL return only regex-detected entities
  Thoughts: This tests fallback behavior. Deterministic - if Nano fails, only regex results returned.
  Classification: EXAMPLE
  Test Strategy: Unit test with mocked Gemini Nano failure, verify only regex entities returned

5.3 WHEN on-device Gemini Nano is unavailable, THE PII_Scanner SHALL return engineUsed status "Basic Protection (Regex Local Scan)"
  Thoughts: This tests deterministic status reporting on fallback.
  Classification: EXAMPLE
  Test Strategy: Unit test with mocked failure, verify status string

5.4 WHEN on-device Gemini Nano is unavailable, THE PII_Scanner SHALL NOT fall back to cloud AI for entity detection
  Thoughts: This tests that we don't make unintended cloud calls. Deterministic behavior verification.
  Classification: EXAMPLE
  Test Strategy: Unit test with mocked failure, verify no cloud API calls made

6.1 WHEN tokenizeText receives a list of enabled entities, THE Tokenizer SHALL replace person names with tokens in format [PERSON_n]
  Thoughts: This tests tokenization logic. Input variation matters - different names, positions, counts. This is our core logic.
  Classification: PROPERTY
  Test Strategy: Generate random text with varying person names, verify all are replaced with correct tokens

6.2 WHEN tokenizeText receives a list of enabled entities, THE Tokenizer SHALL replace addresses with tokens in format [ADDRESS_n]
  Thoughts: This tests tokenization for addresses. Input variation matters.
  Classification: PROPERTY
  Test Strategy: Generate random text with addresses, verify correct tokenization

6.3 WHEN tokenizeText receives a list of enabled entities, THE Tokenizer SHALL replace company names with tokens in format [COMPANY_n]
  Thoughts: This tests tokenization for companies. Input variation matters.
  Classification: PROPERTY
  Test Strategy: Generate random text with company names, verify correct tokenization

6.4 WHEN tokenizeText receives a list of enabled entities, THE Tokenizer SHALL replace emails with tokens in format [EMAIL_n]
  Thoughts: This tests tokenization for emails. Input variation matters.
  Classification: PROPERTY
  Test Strategy: Generate random text with emails, verify correct tokenization

6.5 WHEN tokenizeText receives a list of enabled entities, THE Tokenizer SHALL replace phone numbers with tokens in format [PHONE_n]
  Thoughts: This tests tokenization for phones. Input variation matters.
  Classification: PROPERTY
  Test Strategy: Generate random text with phones, verify correct tokenization

6.6 WHEN tokenizeText receives a list of enabled entities, THE Tokenizer SHALL replace ID numbers with tokens in format [ID_n]
  Thoughts: This tests tokenization for IDs. Input variation matters.
  Classification: PROPERTY
  Test Strategy: Generate random text with IDs, verify correct tokenization

6.7 WHEN tokenizeText receives a list of enabled entities, THE Tokenizer SHALL replace account numbers with tokens in format [ACCOUNT_n]
  Thoughts: This tests tokenization for accounts. Input variation matters.
  Classification: PROPERTY
  Test Strategy: Generate random text with accounts, verify correct tokenization

6.8 WHEN tokenizeText completes, THE Tokenizer SHALL return Sanitized_Text and a Vault_Map mapping each token to its real value
  Thoughts: This tests that tokenization returns both outputs correctly. Deterministic structure verification.
  Classification: EXAMPLE
  Test Strategy: Unit test verifying return value structure

6.9 THE Tokenizer SHALL ensure token replacement is deterministic and reversible
  Thoughts: This is a critical invariant - tokenization then rehydration should be an identity operation (round-trip property).
  Classification: PROPERTY
  Test Strategy: For any text with entities, tokenize then rehydrate should return original text

7.1 WHEN rehydrateText receives cloud output text and Vault_Map, THE Rehydrator SHALL replace all [PERSON_n] tokens with real person names
  Thoughts: This tests rehydration for person tokens. Input variation matters - different token counts and positions.
  Classification: PROPERTY
  Test Strategy: Generate random tokenized text, verify all [PERSON_n] tokens are replaced

7.2 WHEN rehydrateText receives cloud output text and Vault_Map, THE Rehydrator SHALL replace all [ADDRESS_n] tokens with real addresses
  Thoughts: This tests rehydration for address tokens. Input variation matters.
  Classification: PROPERTY
  Test Strategy: Generate random tokenized text, verify all [ADDRESS_n] tokens are replaced

7.3 WHEN rehydrateText receives cloud output text and Vault_Map, THE Rehydrator SHALL replace all [COMPANY_n] tokens with real company names
  Thoughts: This tests rehydration for company tokens. Input variation matters.
  Classification: PROPERTY
  Test Strategy: Generate random tokenized text, verify all [COMPANY_n] tokens are replaced

7.4 WHEN rehydrateText receives cloud output text and Vault_Map, THE Rehydrator SHALL replace all [EMAIL_n] tokens with real email addresses
  Thoughts: This tests rehydration for email tokens. Input variation matters.
  Classification: PROPERTY
  Test Strategy: Generate random tokenized text, verify all [EMAIL_n] tokens are replaced

7.5 WHEN rehydrateText receives cloud output text and Vault_Map, THE Rehydrator SHALL replace all [PHONE_n] tokens with real phone numbers
  Thoughts: This tests rehydration for phone tokens. Input variation matters.
  Classification: PROPERTY
  Test Strategy: Generate random tokenized text, verify all [PHONE_n] tokens are replaced

7.6 WHEN rehydrateText receives cloud output text and Vault_Map, THE Rehydrator SHALL replace all [ID_n] tokens with real ID numbers
  Thoughts: This tests rehydration for ID tokens. Input variation matters.
  Classification: PROPERTY
  Test Strategy: Generate random tokenized text, verify all [ID_n] tokens are replaced

7.7 WHEN rehydrateText receives cloud output text and Vault_Map, THE Rehydrator SHALL replace all [ACCOUNT_n] tokens with real account numbers
  Thoughts: This tests rehydration for account tokens. Input variation matters.
  Classification: PROPERTY
  Test Strategy: Generate random tokenized text, verify all [ACCOUNT_n] tokens are replaced

7.8 FOR ALL token types, THE Rehydrator SHALL preserve any tokens that do not exist in Vault_Map
  Thoughts: This tests edge case handling - tokens not in the map should remain unchanged. This is an important invariant.
  Classification: PROPERTY
  Test Strategy: Generate text with tokens not in vault map, verify they remain unchanged

8.1 WHEN runCloudAudit receives Sanitized_Text, THE Cloud_Auditor SHALL create a cloud model using getGenerativeModel with mode "only_in_cloud" and model "gemini-2.5-flash"
  Thoughts: This tests that our code calls the API correctly. Deterministic API usage.
  Classification: EXAMPLE
  Test Strategy: Unit test with mocked Firebase AI, verify correct API call

8.2 WHEN runCloudAudit sends a request, THE Cloud_Auditor SHALL send ONLY Sanitized_Text and never Raw_Text
  Thoughts: This is a critical security invariant - we must never send raw PII. This should hold for any input.
  Classification: PROPERTY
  Test Strategy: For any raw text and sanitized text pair, verify only sanitized text is in the API request

8.3 WHEN runCloudAudit sends a request, THE Cloud_Auditor SHALL instruct the cloud model to preserve all [TOKEN_N] placeholders intact in its output
  Thoughts: This tests that our prompt includes preservation instructions. Deterministic prompt verification.
  Classification: EXAMPLE
  Test Strategy: Unit test verifying prompt contains token preservation instructions

8.4 WHEN runCloudAudit sends a request, THE Cloud_Auditor SHALL configure responseMimeType as "application/json"
  Thoughts: This tests API configuration. Deterministic verification.
  Classification: EXAMPLE
  Test Strategy: Unit test verifying API config includes responseMimeType: "application/json"

8.5 WHEN the cloud model returns a response, THE Cloud_Auditor SHALL parse a JSON object containing summary, riskScore, riskyClauses, hiddenTraps, and negotiationTips fields
  Thoughts: This tests response parsing and validation. We're testing our parsing logic against various response structures.
  Classification: PROPERTY
  Test Strategy: Generate random valid JSON responses, verify all are parsed correctly

8.6 WHEN the cloud model returns a response, THE Cloud_Auditor SHALL validate that summary is a string with a 3-sentence plain-language overview
  Thoughts: This tests validation logic for summary field. We're testing structure validation.
  Classification: EXAMPLE
  Test Strategy: Unit tests with valid and invalid summaries

8.7 WHEN the cloud model returns a response, THE Cloud_Auditor SHALL validate that riskScore is a number between 1 and 100
  Thoughts: This tests validation logic. Input variation matters - different scores, invalid values.
  Classification: PROPERTY
  Test Strategy: Generate random riskScore values, verify validation accepts 1-100 and rejects others

8.8 WHEN the cloud model returns a response, THE Cloud_Auditor SHALL validate that riskyClauses is an array of objects with title, severity, excerpt, and explanation fields
  Thoughts: This tests structure validation. Input variation matters for array structure validation.
  Classification: PROPERTY
  Test Strategy: Generate random riskyClauses arrays, verify correct validation

8.9 WHEN the cloud model returns a response, THE Cloud_Auditor SHALL validate that severity is one of "High", "Medium", or "Low"
  Thoughts: This tests enum validation. Input variation matters for valid/invalid severity values.
  Classification: PROPERTY
  Test Strategy: Generate random severity values, verify only valid values are accepted

8.10 WHEN the cloud model returns a response, THE Cloud_Auditor SHALL validate that hiddenTraps is an array of objects with type and detail fields
  Thoughts: This tests structure validation. Input variation matters.
  Classification: PROPERTY
  Test Strategy: Generate random hiddenTraps arrays, verify correct validation

8.11 WHEN the cloud model returns a response, THE Cloud_Auditor SHALL validate that negotiationTips is an array of strings
  Thoughts: This tests structure validation. Input variation matters.
  Classification: PROPERTY
  Test Strategy: Generate random negotiationTips arrays, verify correct validation

8.12 THE Cloud_Auditor SHALL measure and return cloud API latency in milliseconds
  Thoughts: This tests that latency is measured. Deterministic behavior.
  Classification: EXAMPLE
  Test Strategy: Unit test verifying latency field exists and is positive

8.13 THE Cloud_Auditor SHALL return the raw cloud payload for inspection
  Thoughts: This tests that raw payload is included in return value. Deterministic structure verification.
  Classification: EXAMPLE
  Test Strategy: Unit test verifying raw payload is in return value

(Requirements 9-20 are primarily UI, configuration, and documentation requirements that are better tested through integration tests, smoke tests, and manual verification rather than property-based tests)

### Property Reflection

After reviewing all properties, I've identified several redundancies:

1. **Tokenization properties (6.1-6.7)** - These all test the same tokenization logic for different entity types. They can be consolidated into one comprehensive property.

2. **Rehydration properties (7.1-7.7)** - Similarly, these test the same rehydration logic for different token types and can be consolidated.

3. **Regex detection properties (3.1-3.4)** - These test the same regex matching logic for different PII types and can be consolidated.

4. **Cloud validation properties (8.8-8.11)** - These test similar structure validation logic and can be consolidated.

The **round-trip property (6.9)** subsumes both the individual tokenization and rehydration properties, as it verifies that tokenize → rehydrate preserves the original text.

---

## Error Handling

### Error Categories and Recovery Strategy

#### 1. Firebase Initialization Errors

**Scenario**: Missing or invalid environment variables, Firebase configuration errors

**Handling**:
- Throw descriptive error during app initialization
- Display error modal with instructions to check `.env` file
- Provide link to `.env.example` documentation
- Prevent app from rendering main UI until Firebase is properly initialized

**User Experience**: "Firebase initialization failed. Please check your environment variables in the .env file. See .env.example for required configuration."

#### 2. App Check Verification Errors

**Scenario**: ReCAPTCHA token validation fails, debug token not registered

**Handling**:
- Catch App Check errors during Firebase initialization
- Display error message with instructions for debug token setup
- Prevent cloud audit functionality but allow local scanning
- Provide link to App Check debug provider documentation

**User Experience**: "App Check verification failed. For local development, ensure your debug token is registered in the Firebase console. Local PII scanning will continue to work."

#### 3. On-Device Model Unavailable

**Scenario**: Gemini Nano not available (browser doesn't support it, Chrome flags not enabled, model not downloaded)

**Handling**:
- Catch model initialization error gracefully
- Log warning to console
- Continue with regex-only detection
- Update UI badge to show "🛡️ Basic Regex" instead of "⚡ Gemini Nano"
- Display info banner: "On-device AI unavailable. Using regex-based detection only. See README for Gemini Nano setup instructions."

**User Experience**: Application remains fully functional with reduced detection capabilities

#### 4. Local Scan Errors

**Scenario**: Unexpected errors during regex or Gemini Nano processing

**Handling**:
- Catch all errors in `runLocalScan` function
- Set `scanStatus` to 'error'
- Store error message in `scanError` state
- Display error banner in Column 1 with retry button
- Clear error state when user retries

**User Experience**: "Local scan failed: [error message]. Please try again or report this issue."

#### 5. Tokenization Errors

**Scenario**: Regex replacement errors, vault map construction failures

**Handling**:
- Catch errors in `tokenizeText` function
- Validate that all enabled entities were successfully replaced
- Log any missing replacements as warnings
- Continue with partial tokenization if possible
- Display warning if some entities couldn't be tokenized

**User Experience**: Application continues but warns user about partial tokenization

#### 6. Network Connectivity Errors

**Scenario**: User goes offline, network request fails

**Handling**:
- Use `navigator.onLine` to detect connectivity
- Disable "2. Approve & Run Cloud Audit" button when offline
- Show "Offline" status in telemetry pill
- Display info message: "You're offline. Cloud auditing is unavailable, but you can continue local PII scanning."
- Re-enable cloud audit when connection restored

**User Experience**: Clear indication of offline status with graceful feature degradation

#### 7. Cloud Audit Request Errors

**Scenario**: API request fails, timeout, rate limiting, quota exceeded

**Handling**:
- Catch errors in `runCloudAudit` function
- Set `auditStatus` to 'error'
- Store error message in `auditError` state
- Display error banner in Column 3 with retry button
- Distinguish between network errors, API errors, and quota errors
- Provide specific guidance based on error type

**User Experience**:
- Network error: "Cloud audit failed due to network error. Please check your connection and try again."
- API error: "Cloud audit failed: [API error message]. Please try again."
- Quota exceeded: "Cloud audit quota exceeded. Please try again later or check your Firebase billing settings."

#### 8. Cloud Response Parsing Errors

**Scenario**: Invalid JSON response, missing required fields, schema validation failures

**Handling**:
- Catch JSON parsing errors
- Validate response structure before using it
- Provide default values for optional fields
- Display error if critical fields are missing
- Include raw response in error details for debugging

**User Experience**: "Cloud audit returned invalid data. Please try again. If the problem persists, please report this issue."

#### 9. Rehydration Errors

**Scenario**: Token not found in vault map, regex replacement errors

**Handling**:
- Log warnings for tokens not found in vault map (don't treat as fatal error)
- Preserve unknown tokens in output
- Continue rehydration for all known tokens
- Display info message if unknown tokens detected

**User Experience**: Application continues with partial rehydration, unknown tokens remain visible

### Error Handling Architecture

```typescript
// Error boundary component for top-level error catching
class ErrorBoundary extends React.Component<Props, State> {
  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('Application error:', error, errorInfo);
    // Log to error tracking service if configured
  }
  
  render() {
    if (this.state.hasError) {
      return <ErrorFallbackUI message={this.state.error?.message} />;
    }
    return this.props.children;
  }
}

// Async error handling pattern for all async operations
async function withErrorHandling<T>(
  operation: () => Promise<T>,
  errorHandler: (error: Error) => void
): Promise<T | null> {
  try {
    return await operation();
  } catch (error) {
    console.error('Operation failed:', error);
    errorHandler(error instanceof Error ? error : new Error(String(error)));
    return null;
  }
}

// Usage in components
const handleLocalScan = async () => {
  setState({ scanStatus: 'scanning', scanError: null });
  
  const result = await withErrorHandling(
    () => runLocalScan(state.rawText),
    (error) => setState({ scanStatus: 'error', scanError: error.message })
  );
  
  if (result) {
    setState({
      scanStatus: 'complete',
      detectedEntities: result.entities,
      engineUsed: result.engineUsed,
      localLatency: result.regexLatencyMs + result.onDeviceLatencyMs,
    });
  }
};
```

### Graceful Degradation Strategy

The application is designed to maintain functionality even when components fail:

1. **On-Device AI Unavailable**: Fall back to regex-only detection
2. **Network Offline**: Disable cloud features, maintain local functionality
3. **Cloud API Errors**: Allow retry, preserve local state
4. **Partial Feature Failure**: Continue with available features, clearly communicate limitations

This layered approach ensures users can always perform local PII detection and understand their contract structure even if cloud services are unavailable.

## Testing Strategy

GhostVault uses a **dual testing approach** combining property-based tests for core logic and integration tests for external service interactions.

### Property-Based Testing

**Library**: fast-check (TypeScript property-based testing library)

**Configuration**: Minimum 100 iterations per property test

**Scope**: Core application logic in `src/lib/hybridAi.ts` where behavior varies meaningfully with input:

1. **Regex PII Detection** (Property 1)
   - Generate random text with varying PII patterns
   - Verify all entities detected with correct tokens and source tags
   - Tag: `Feature: ghostvault, Property 1: For any text containing PII entities, regex scanner detects all entities`

2. **Tokenization Round-Trip** (Property 2)
   - Generate random text with PII entities
   - Verify tokenize(text) → rehydrate(tokenized, map) returns original text
   - Tag: `Feature: ghostvault, Property 2: For any text with PII, tokenization followed by rehydration preserves original text`

3. **Unknown Token Preservation** (Property 3)
   - Generate tokenized text with tokens not in vault map
   - Verify rehydration preserves unknown tokens
   - Tag: `Feature: ghostvault, Property 3: For any tokenized text, rehydration preserves unknown tokens`

4. **Sanitized Text PII Absence** (Property 6)
   - Generate text with PII, tokenize with enabled entities
   - Verify sanitized text contains no raw PII from enabled entities
   - Tag: `Feature: ghostvault, Property 6: For any tokenized text, sanitized output contains no raw PII`

5. **Cloud Response Validation** (Properties 7, 8, 9)
   - Generate random valid and invalid cloud responses
   - Verify validation accepts valid structures, rejects invalid ones
   - Tag: `Feature: ghostvault, Property 7-9: For any cloud response, validation enforces correct structure and ranges`

### Unit Testing

**Library**: Vitest (Vite-native test runner)

**Scope**: Component logic, utility functions, deterministic behaviors

1. **Firebase Initialization**
   - Test environment variable loading
   - Test App Check setup with debug token
   - Test error handling for missing config

2. **API Call Configuration**
   - Test getGenerativeModel called with correct modes
   - Test prompt structure for Gemini Nano and Cloud Gemini
   - Test JSON response configuration

3. **State Management**
   - Test state transitions (idle → scanning → complete)
   - Test entity toggle logic
   - Test view toggle (rehydrated ↔ raw)

4. **UI Components**
   - Test entity list rendering
   - Test token chip display
   - Test conditional button enabling/disabling

### Integration Testing

**Scope**: External service interactions where PBT is not appropriate

1. **Firebase AI Logic Integration** (Requirements 4.2, 8.1)
   - Test on-device model initialization (may require manual testing on Chrome with Gemini Nano)
   - Test cloud model request/response flow
   - Use 2-3 representative contract examples
   - Verify tokens preserved in cloud response
   - **NOT property-based**: Testing external service behavior, high cost per iteration

2. **Network Status Monitoring** (Requirements 19.1-19.4)
   - Test online/offline detection
   - Test button state changes with connectivity
   - Use simulated network conditions

3. **Sample Contract Loading** (Requirements 10.3)
   - Test each preset loads correct contract
   - Verify contract content structure

4. **End-to-End Workflow**
   - Test full pipeline: paste contract → scan → tokenize → cloud audit → rehydrate
   - Use one sample contract per type (rental, internship, loan)
   - Verify all steps complete successfully
   - **NOT property-based**: Testing integrated system behavior with external dependencies

### Smoke Tests

**Scope**: One-time configuration and setup verification (Requirements 1.1-1.9, 2.1-2.4, 17.1-17.8, 18.1-18.3)

1. **Project Configuration**
   - Verify package.json exists with required dependencies
   - Verify vite.config.ts, tsconfig.json exist
   - Verify index.html, index.css exist
   - Verify .env.example, LICENSE, README.md exist

2. **Build Process**
   - Run `npm run build` once in CI
   - Verify zero TypeScript errors
   - Verify output bundle created

### Manual Testing

**Scope**: UI/UX verification, visual testing, Chrome-specific features

1. **Gemini Nano Setup**
   - Verify instructions in README work for enabling Chrome flags
   - Test on-device model download progress indicator
   - Verify graceful degradation when Nano unavailable

2. **Visual Design**
   - Verify dark theme and color-coded columns
   - Verify responsive layout
   - Verify token chip colors
   - Verify rehydrated value highlighting and tooltips

3. **Telemetry Display**
   - Verify badges update correctly (engine, online/offline, latency)
   - Verify PII counter updates

4. **Error Messages**
   - Trigger various error conditions
   - Verify user-friendly messages displayed
   - Verify retry functionality works

### Testing Architecture

```typescript
// Example property-based test with fast-check
import fc from 'fast-check';
import { tokenizeText, rehydrateText } from '../lib/hybridAi';

test('Property 2: Tokenization round-trip preserves original text', () => {
  fc.assert(
    fc.property(
      fc.string(), // Generate random text
      fc.array(fc.record({ // Generate random entities
        realValue: fc.string({ minLength: 3 }),
        type: fc.constantFrom('PERSON', 'EMAIL', 'PHONE', 'ADDRESS'),
        enabled: fc.boolean(),
      })),
      (rawText, entityConfigs) => {
        // Build entities with tokens
        const entities = entityConfigs.map((config, i) => ({
          ...config,
          token: `[${config.type}_${i + 1}]`,
          source: 'Regex' as const,
        }));
        
        // Tokenize then rehydrate
        const { sanitizedText, vaultMap } = tokenizeText(rawText, entities);
        const rehydrated = rehydrateText(sanitizedText, vaultMap);
        
        // Should return to original
        expect(rehydrated).toBe(rawText);
      }
    ),
    { numRuns: 100 } // Run 100 iterations
  );
});
```

### Test Coverage Goals

- **Core Logic (src/lib/)**: 90%+ line coverage via property tests and unit tests
- **UI Components**: 70%+ line coverage via unit tests
- **Integration**: Critical paths covered with representative examples
- **End-to-End**: One complete flow per contract type

### Continuous Integration

All tests run on every commit:
1. Smoke tests (config verification)
2. Unit tests (component logic)
3. Property-based tests (core logic, 100 runs each)
4. Integration tests (mocked or real Firebase)
5. Build verification (npm run build)
6. TypeScript type checking (tsc --noEmit)

Manual testing performed before releases:
- Gemini Nano integration on Chrome 139+
- Visual design review
- Error handling verification
- Performance testing with large contracts
