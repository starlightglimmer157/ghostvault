# GhostVault — Hybrid AI Privacy Architecture for Contract Intelligence

**GhostVault** is a local-first contract analysis workbench that redacts PII on-device before any cloud transmission. Built for hackathon judges who need to evaluate the privacy architecture in under 2 minutes.

---

## 🏗️ Hybrid AI Privacy Architecture (Zero Browser Storage Persistence)

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         GHOSTVAULT PRIVACY PIPELINE                         │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  1️⃣  LOCAL INGESTION (Browser Memory Only)                                 │
│     └─ Paste / upload / drop contract → rawText lives in React state       │
│                                                                             │
│  2️⃣  LOCAL REGEX SCAN (Instant, Deterministic)                             │
│     └─ Email, Phone, SSN, ID, Account, DOB → [TOKEN_N] placeholders       │
│                                                                             │
│  3️⃣  ON-DEVICE GEMINI NANO NER (Chrome + Flag, Zero-Cold-Start)           │
│     ├─ Pre-warmed LanguageModel session on mount                           │
│     ├─ Extracts: Person names, Street addresses, Company names             │
│     └─ Falls back to Firebase `only_on_device` mode if Chrome Nano absent  │
│                                                                             │
│  4️⃣  VAULTMAP TOKENIZATION (In-Memory Map<Token, RealValue>)              │
│     └─ sanitizedText + vaultMap exist ONLY in React memory                 │
│         → NO localStorage / sessionStorage / IndexedDB / cookies EVER      │
│                                                                             │
│  5️⃣  CLOUD AUDIT (Tokenized Payload Only)                                  │
│     ├─ Sends ONLY sanitizedText with [TOKEN_N] placeholders                │
│     ├─ Model: `gemini-3.5-flash-lite` (CLOUD_MODEL_ID single source)      │
│     ├─ App Check + reCAPTCHA v3 enforced                                   │
│     └─ Returns structured risk JSON (clauses, traps, tips)                 │
│                                                                             │
│  6️⃣  LOCAL REHYDRATION (User-Controlled Toggle)                            │
│     └─ Replaces [TOKEN_N] ↔ real values locally for review/export          │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

**Key Privacy Guarantees:**
- ✅ **Zero persistence**: No browser storage APIs used anywhere (`grep -r "localStorage\|sessionStorage\|indexedDB\|document.cookie" src/` returns nothing)
- ✅ **Zero raw PII in cloud**: Only tokenized `sanitizedText` leaves the browser
- ✅ **User-controlled rehydration**: Real values never leave React memory unless explicitly toggled
- ✅ **Fallback privacy guard**: Blocks cloud audit when Gemini Nano unavailable and unmasked names/addresses detected (override requires explicit user consent)

---

## ⚡ Judge Testing Guide — Under 2 Minutes

### (a) Run Locally

```bash
# 1. Clone & install
git clone <repo-url> ghostvault && cd ghostvault
npm install

# 2. Configure Firebase (optional — cloud audit only)
cp .env.example .env
# Edit .env with your Firebase project values (see .env.example comments)

# 3. Start dev server
npm run dev
# → Opens http://localhost:5173
```

> **No Firebase?** The local redaction pipeline (Steps 1–4) works fully offline. Cloud audit shows a friendly error guiding you to configure `.env`.

### (b) Enable Chrome On-Device Gemini Nano (Full Local NER)

1. Open `chrome://flags` in Chrome **127+**
2. Search **"Prompt API for Gemini Nano"** → **Enabled**
3. Search **"Summarization API for Gemini Nano"** → **Enabled** (required dependency)
4. Relaunch Chrome
5. Reload GhostVault → "Gemini Nano (On-Device)" badge appears in Step 2

> **Verify**: Load a sample contract → Click **"1. Scan Locally (On-Device)"** → Engine badge shows **"Gemini Nano (On-Device)"** with ~200-800ms latency.

### (c) Fallback Privacy Guard — See It In Action

**Without Chrome Nano (Firefox, Safari, Chrome without flags):**

1. Load a sample contract with names/addresses (e.g., "Elena Rodriguez, 123 Main St, Springfield")
2. Click **"1. Scan Locally (On-Device)"** → Engine shows **"Basic Protection (Regex Local Scan)"**
3. Click **"2. Approve & Run Cloud Audit"**
4. **Blocked!** Yellow warning banner appears:
   > "Cloud audit blocked — unmasked PII detected: Gemini Nano is unavailable... names, companies, or addresses unmasked."
5. Two choices:
   - **Cancel** → Stay local, review diff highlights, export tokenized report
   - **Override & Send Anyway** → Explicit consent, sends anyway (for testing only)

**This proves**: Non-Chrome/non-Nano browsers **cleanly block** unmasked PII unless explicitly overridden.

---

## 🎯 Quick Demo Flow (60 Seconds)

| Step | Action | Expected Result |
|------|--------|-----------------|
| 1 | Open `http://localhost:5173` | Landing page with "Launch Workbench" |
| 2 | Click **"Launch Workbench"** → **"Load Sample Contract"** (Rental Lease) | Contract staged, auto-scanned |
| 3 | Observe **Left Pane**: Entity list with tokens, sanitized payload viewer | `[PERSON_1]`, `[ADDRESS_1]`, `[EMAIL_1]` etc. |
| 4 | Click **"2. Approve & Run Cloud Audit"** | Risk gauge, clauses, traps, tips appear in Right Pane |
| 5 | Toggle **Rehydration switch** (👁/👁‍🗨) | Placeholders ↔ real values swap instantly |
| 6 | Click **"Export"** → Download tokenized Markdown | Zero PII in exported file |
| 7 | Navigate **Audit Logs** (/logs) | Full pipeline telemetry with CSV export |

---

## 🧪 Verify These Manually Before Submit

- [ ] **TypeScript clean**: `npx tsc --noEmit` → zero errors
- [ ] **Production build**: `npm run build` → `dist/` created, no errors (chunk warning OK)
- [ ] **Zero storage leaks**: `grep -r "localStorage\|sessionStorage\|indexedDB\|document.cookie" src/` → empty
- [ ] **CLOUD_MODEL_ID consistency**: `grep -r "CLOUD_MODEL_ID" src/` → all imports from `./lib/hybridAi`
- [ ] **Privacy guard triggers**: Test in Firefox/Safari → cloud audit blocked with warning
- [ ] **Chrome Nano works**: Flags enabled → "Gemini Nano (On-Device)" badge + sub-second scan
- [ ] **Rehydration toggle**: Switches summary/clauses/traps between tokens ↔ real values
- [ ] **Sample contracts load**: All 3 samples (rental, internship, loan) populate instantly
- [ ] **File upload works**: `.pdf`, `.docx`, `.txt`, `.md`, `.png/.jpg` parse client-side
- [ ] **Audit Logs export**: CSV downloads with formula-injection protection

---

## 📁 Project Structure (Key Files)

```
src/
├── lib/
│   ├── hybridAi.ts      # Core pipeline: scan, tokenize, cloud audit, rehydrate, privacy guard
│   ├── firebase.ts      # Lazy Firebase init (cloud optional), App Check
│   └── fileParser.ts    # Client-side PDF/DOCX/Image parsing + OCR
├── components/
│   ├── workbench/
│   │   ├── LeftScrubbingPane.tsx   # Ingestion, scan, entity review, payload inspector
│   │   ├── RightAuditPane.tsx      # Cloud audit, rehydration toggle, exports
│   │   └── PipelineStepper.tsx     # Visual 3-step progress with latencies
│   ├── EntityReviewList.tsx
│   ├── PayloadInspector.tsx
│   ├── RiskGauge.tsx
│   └── views/AuditLogsView.tsx     # Telemetry table + CSV export
├── pages/Landing.tsx
├── App.tsx              # Orchestrates pipeline state, guards, navigation
└── types/workspace.ts   # AuditLogEntry, VaultDocument types
```

---

## 🔐 Environment Variables (`.env`)

| Variable | Required | Purpose |
|----------|----------|---------|
| `VITE_FIREBASE_API_KEY` | Cloud audit only | Firebase web API key |
| `VITE_FIREBASE_AUTH_DOMAIN` | Cloud audit only | `<project-id>.firebaseapp.com` |
| `VITE_FIREBASE_PROJECT_ID` | Cloud audit only | Firebase project ID |
| `VITE_FIREBASE_STORAGE_BUCKET` | Cloud audit only | `<project-id>.firebasestorage.app` |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Cloud audit only | Numeric sender ID |
| `VITE_FIREBASE_APP_ID` | Cloud audit only | `1:<sender>:web:<hash>` |
| `VITE_FIREBASE_RECAPTCHA_SITE_KEY` | Cloud audit only | reCAPTCHA v3 site key (App Check) |
| `VITE_APPCHECK_DEBUG_TOKEN` | Dev only | Local App Check debug token |

---

## 📜 License

MIT — Built for hackathon demonstration of privacy-first AI architecture.