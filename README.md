# GhostVault — Hybrid AI Privacy Architecture for Contract Intelligence

**Live App:** [https://ghostvault.web.app](https://ghostvault.web.app)

GhostVault is a local-first contract analysis workbench that redacts Personally Identifiable Information (PII) on-device before any cloud transmission.

## 🏗️ Hybrid AI Privacy Architecture (Zero Browser Storage Persistence)

```text
┌─────────────────────────────────────────────────────────────────────────────┐
│                         GHOSTVAULT PRIVACY PIPELINE                         │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  1️⃣  LOCAL INGESTION (Browser Memory Only)                                 │
│     └─ Paste / upload / drop contract → rawText lives in React state        │
│                                                                             │
│  2️⃣  LOCAL REGEX SCAN (Instant, Deterministic)                             │
│     └─ Email, Phone, SSN, ID, Account, DOB → [TOKEN_N] placeholders         │
│                                                                             │
│  3️⃣  ON-DEVICE GEMINI NANO NER (Chrome + Flag, Zero-Cold-Start)            │
│     ├─ Pre-warmed LanguageModel session on mount                            │
│     ├─ Extracts: Person names, Street addresses, Company names              │
│     └─ Falls back to Firebase `only_on_device` mode if Chrome Nano absent   │
│                                                                             │
│  4️⃣  VAULTMAP TOKENIZATION (In-Memory Map<Token, RealValue>)               │
│     └─ sanitizedText + vaultMap exist ONLY in React memory                  │
│         → NO localStorage / sessionStorage / IndexedDB / cookies EVER       │
│                                                                             │
│  5️⃣  CLOUD AUDIT (Tokenized Payload Only)                                  │
│     ├─ Sends ONLY sanitizedText with [TOKEN_N] placeholders                 │
│     ├─ Model: `gemini-3.5-flash-lite` (CLOUD_MODEL_ID single source)        │
│     ├─ App Check + reCAPTCHA Enterprise enforced                            │
│     └─ Returns structured risk JSON (clauses, traps, tips)                  │
│                                                                             │
│  6️⃣  LOCAL REHYDRATION (User-Controlled Toggle)                            │
│     └─ Replaces [TOKEN_N] ↔ real values locally for review/export           │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

### Key Privacy Guarantees

- ✅ **Zero persistence:** No browser storage APIs (`localStorage`, `sessionStorage`, `indexedDB`, or `document.cookie`) are used anywhere in `src/`.
- ✅ **Zero raw PII in cloud:** Only tokenized `sanitizedText` leaves the browser.
- ✅ **User-controlled rehydration:** Real values never leave React memory unless explicitly toggled for local review or export.
- ✅ **Fallback privacy guard:** Blocks cloud audit when Gemini Nano is unavailable and unmasked names, companies, or addresses are detected (override requires explicit user consent).

---

## ⚡ Getting Started

### 1. Run Locally

```bash
# Clone & install
git clone [https://github.com/starlightglimmer157/ghostvault.git](https://github.com/starlightglimmer157/ghostvault.git)
cd ghostvault
npm install

# Configure Firebase (optional — cloud audit only)
cp .env.example .env

# Start dev server (opens http://localhost:5173)
npm run dev
```

No Firebase configuration? The local redaction pipeline (Steps 1–4) works fully offline.

### 2. Enable Chrome On-Device Gemini Nano (Full Local NER)

1. Open `chrome://flags` in Chrome 127+.
2. Search `chrome://flags/#optimization-guide-on-device-model` → set to **Enabled BypassPerfRequirement**.
3. Search `chrome://flags/#prompt-api-for-gemini-nano` → set to **Enabled**.
4. Relaunch Chrome and reload GhostVault to see the **Gemini Nano (On-Device)** badge in Step 2.

### 3. Fallback Privacy Guard

In browsers without Chrome Nano (Firefox, Safari, or Chrome without flags):

1. Load a contract containing names or addresses and run **Scan Locally (On-Device)**.
2. Click **2. Approve & Run Cloud Audit** — GhostVault intercepts the request with a warning banner blocking unmasked PII unless you explicitly choose **Override & Send Anyway**.

---

## 🎯 Workflow Overview

| Step | Action | Result |
| :--- | :--- | :--- |
| 1 | Open [ghostvault.web.app](https://ghostvault.web.app) | Landing page with **Launch Workbench** |
| 2 | Load a sample contract or upload `.pdf` / `.docx` / `.txt` / `.md` / `.csv` / `.json` | Client-side ingestion into React RAM |
| 3 | Run **Scan Locally (On-Device)** | Entities tokenized into `[PERSON_1]`, `[ADDRESS_1]`, `[EMAIL_1]`, etc. |
| 4 | Click **2. Approve & Run Cloud Audit** | Risk gauge, risky clauses, hidden traps, and negotiation tips generated |
| 5 | Toggle Rehydration (`👁`) | Swaps `[TOKEN_N]` ↔ real values locally |
| 6 | Export Report (`PDF` / `Markdown`) | Downloads formatted audit report |
| 7 | Open **Audit Logs** (`/logs`) | Inspect pipeline latency telemetry & export CSV |

---

## 📁 Project Structure

```text
src/
├── lib/
│   ├── hybridAi.ts      # Core pipeline: scan, tokenize, cloud audit, rehydrate, privacy guard
│   ├── firebase.ts      # Lazy Firebase init & App Check
│   └── fileParser.ts    # Client-side PDF, DOCX, text, CSV, and JSON parsing
├── components/
│   ├── workbench/
│   │   ├── LeftScrubbingPane.tsx   # Ingestion, scan, entity review, payload inspector
│   │   ├── RightAuditPane.tsx      # Cloud audit, rehydration toggle, exports
│   │   └── PipelineStepper.tsx     # Visual 3-step progress with latencies
│   ├── EntityReviewList.tsx
│   ├── PayloadInspector.tsx
│   ├── RiskGauge.tsx
│   └── views/
│       ├── DocumentVault.tsx       # In-memory session document vault
│       ├── RiskComplianceView.tsx  # Security controls & token coverage
│       └── AuditLogsView.tsx       # Telemetry table + CSV export
├── pages/Landing.tsx
├── App.tsx              # Orchestrates pipeline state, guards, navigation
└── types/workspace.ts   # AuditLogEntry, VaultDocument types
```

---

## 🔐 Environment Variables (`.env`)

| Variable | Required | Purpose |
| :--- | :--- | :--- |
| `VITE_FIREBASE_API_KEY` | Cloud audit only | Firebase web API key |
| `VITE_FIREBASE_AUTH_DOMAIN` | Cloud audit only | `<project-id>.firebaseapp.com` |
| `VITE_FIREBASE_PROJECT_ID` | Cloud audit only | Firebase project ID |
| `VITE_FIREBASE_STORAGE_BUCKET` | Cloud audit only | `<project-id>.firebasestorage.app` |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Cloud audit only | Numeric sender ID |
| `VITE_FIREBASE_APP_ID` | Cloud audit only | `1:<sender>:web:<hash>` |
| `VITE_RECAPTCHA_SITE_KEY` | Cloud audit only | reCAPTCHA Enterprise site key (App Check) |
| `VITE_APPCHECK_DEBUG_TOKEN` | Dev only | Local App Check debug token |

---

## 📜 License

MIT License — see [LICENSE](./LICENSE) for details.