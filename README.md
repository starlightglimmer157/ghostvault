# GhostVault — Hybrid AI Privacy Architecture for Contract Intelligence

**Live App:** [https://ghostvault.web.app](https://ghostvault.web.app)

GhostVault is a zero-persistence, local-first contract analysis workbench that scrubs Personally Identifiable Information (PII) in browser RAM before any payload touches cloud AI.

---

## Hybrid AI Privacy Pipeline

```text
┌─────────────────────────────────────────────────────────────────────────────┐
│                         GHOSTVAULT PRIVACY PIPELINE                         │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  1. LOCAL INGESTION (Browser RAM Only)                                      │
│     └─ Paste / upload (.pdf, .docx, .txt, .md, .csv, .json) → React state   │
│                                                                             │
│  2. LOCAL REGEX SCAN (Instant, Deterministic)                               │
│     └─ Email, Phone, SSN, ID, Account, DOB → [TOKEN_N] placeholders         │
│                                                                             │
│  3. ON-DEVICE GEMINI NANO NER (Chrome + Flag)                               │
│     ├─ Pre-warmed LanguageModel session on mount                            │
│     ├─ Extracts: Person names, Street addresses, Company names              │
│     └─ Falls back to Firebase `only_on_device` mode if unavailable          │
│                                                                             │
│  4. VAULTMAP TOKENIZATION (In-Memory Map<Token, RealValue>)                 │
│     └─ sanitizedText + vaultMap exist ONLY in React memory                  │
│         → Zero localStorage / sessionStorage / IndexedDB / cookies          │
│                                                                             │
│  5. CLOUD AUDIT (Tokenized Payload Only)                                    │
│     ├─ Sends ONLY sanitizedText with [TOKEN_N] placeholders                 │
│     ├─ Model: `gemini-3.5-flash-lite` via Firebase AI Logic + App Check     │
│     └─ Returns structured risk JSON (clauses, hidden traps, negotiation tips)│
│                                                                             │
│  6. LOCAL REHYDRATION & EXPORT                                              │
│     └─ Toggle [TOKEN_N] ↔ real values locally & export PDF / Markdown       │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘