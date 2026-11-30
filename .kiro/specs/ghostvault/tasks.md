# Implementation Plan: GhostVault

## Overview

GhostVault is a production-ready web application built with Vite + React + TypeScript + Tailwind CSS that enables privacy-preserving contract analysis using hybrid AI. The implementation follows a modular architecture with clear separation between Firebase initialization, hybrid AI logic (local PII scanning and cloud auditing), UI components, and data utilities.

**Technology Stack**: TypeScript, React, Vite, Tailwind CSS, Firebase AI Logic

**Implementation Strategy**: Build incrementally from project scaffolding → Firebase setup → core library modules → sample data → UI components → documentation, keeping waves tight and avoiding redundant test/checkpoint overhead.

## Tasks

- [x] 1. Set up project structure and configuration
  - Create Vite + React + TypeScript project with strict type checking
  - Configure Tailwind CSS with dark theme utilities
  - Set up environment variable handling (.env, .env.example)
  - Configure build scripts and development server
  - Create directory structure: src/components/, src/lib/, src/data/
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 14.1, 14.2, 14.3_

- [x] 2.1 Create firebase.ts module with Firebase initialization
  - Import Firebase SDK dependencies (firebase/app, firebase/app-check, firebase/ai)
  - Initialize Firebase app using environment variables (VITE_FIREBASE_*)
  - Set up debug token handling for local development
  - Initialize App Check with ReCaptchaV3Provider
  - Initialize Firebase AI Logic with GoogleAIBackend
  - Export ai instance for model creation
  - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 14.7_

- [x] 4.1 Create hybridAi.ts module with type definitions
  - Define Entity, EntityType, LocalScanResult, TokenizationResult, AuditResult interfaces
  - Define RiskyClause, HiddenTrap interfaces
  - _Requirements: 14.4, 14.5_

- [x] 4.2 Implement runLocalScan function with regex detection
  - Create regex patterns for EMAIL, PHONE, ID, ACCOUNT
  - Detect and tokenize emails with [EMAIL_n] format
  - Detect and tokenize phone numbers with [PHONE_n] format
  - Detect and tokenize government/tax IDs with [ID_n] format
  - Detect and tokenize account numbers with [ACCOUNT_n] format
  - Tag all regex entities with source "Regex"
  - Measure and return regex detection latency
  - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6_

- [x] 4.4 Add on-device Gemini Nano detection to runLocalScan
  - Create local model using getGenerativeModel with mode ONLY_ON_DEVICE
  - Implement model initialization with download progress callback
  - Construct prompt for JSON array of contextual entities (PERSON, ADDRESS, COMPANY)
  - Parse Gemini Nano response and create entities
  - Tag Gemini Nano entities with source "Gemini Nano"
  - Set engineUsed status to "Gemini Nano (On-Device)" on success
  - Measure and return on-device AI latency
  - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5_

- [x] 4.5 Implement graceful degradation for Gemini Nano failures
  - Wrap Gemini Nano detection in try-catch block
  - Return only regex entities on Gemini Nano failure
  - Set engineUsed to "Basic Protection (Regex Local Scan)" on fallback
  - Ensure no cloud AI fallback occurs
  - Log warning to console but don't crash application
  - _Requirements: 5.1, 5.2, 5.3, 5.4_

- [x] 5.1 Implement tokenizeText function
  - Sort enabled entities by length (longest first) to avoid partial replacements
  - Replace PERSON, ADDRESS, COMPANY, EMAIL, PHONE, ID, and ACCOUNT entities with [TYPE_n] tokens
  - Build vault map (token → real value)
  - Return sanitized text and vault map
  - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 6.7, 6.8_

- [x] 5.2 Implement rehydrateText function and escapeRegex helper
  - Escape special regex characters for safe token replacement
  - Replace [PERSON_n], [ADDRESS_n], [COMPANY_n], [EMAIL_n], [PHONE_n], [ID_n], and [ACCOUNT_n] tokens with real values from vault map
  - Preserve tokens not found in vault map
  - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7, 7.8_

- [x] 6.1 Implement runCloudAudit function and cloud response validation
  - Create cloud model using getGenerativeModel with mode ONLY_IN_CLOUD, model "gemini-2.5-flash"
  - Configure responseMimeType as "application/json"
  - Construct prompt with sanitized text and token preservation instructions
  - Send request to cloud model and measure cloud API latency
  - Parse and validate JSON response (summary string, riskScore 1-100, riskyClauses array with High/Medium/Low severity, hiddenTraps array, negotiationTips string array)
  - Store raw payload for inspection
  - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 8.7, 8.8, 8.9, 8.10, 8.11, 8.12, 8.13_

- [x] 8.1 Create sampleContracts.ts with all 3 sample contracts
  - Define SampleContract interface
  - Add Sample Rental Lease (realistic names, addresses, emails, phones, account numbers + automatic renewal, late fees, maintenance traps)
  - Add Sample Internship Offer Letter (realistic PII + IP assignment, non-compete, unpaid overtime traps)
  - Add Sample Personal Loan Agreement (realistic PII + balloon payment, prepayment penalty, variable rate traps)
  - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5_

- [ ] 9.1 Create App.tsx with full state management, handlers, and network monitoring
  - Define AppState type and initialize default state
  - Implement handleLoadSample, handleLocalScan, handleToggleEntity, handleAddCustomEntity, handleCloudAudit, handleToggleView
  - Monitor navigator.onLine via online/offline events
  - _Requirements: 14.4, 19.1, 19.2_

- [ ] 10.1 Create Navbar.tsx with sample preset pills and Hybrid Telemetry Pill
  - Display GhostVault logo and 3 clickable sample contract pills ("Sample Rental Lease", "Sample Internship Offer", "Sample Personal Loan")
  - Display Hybrid Telemetry Pill: Local Engine ("⚡ Gemini Nano" or "🛡️ Basic Regex"), Network ("Online" or "Offline"), "PII Protected" counter, "On-Device: Xms", and "Cloud: Yms" badges
  - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.5, 10.6, 10.7, 10.8, 10.9, 10.10_

- [ ] 11.1 Create Column1_RawInput.tsx, EntityReviewList.tsx, and custom entity input
  - Apply crimson/amber accent theme
  - Create editable textarea and "1. Scan Locally (On-Device)" button with loading state
  - Render EntityReviewList grouped by type with token, real value, source tag, and enable/disable checkbox
  - Add "+ Add Custom Word to Redact" input bar
  - _Requirements: 11.1, 11.2, 11.3, 11.4, 11.5, 11.6, 11.7, 11.8, 11.9_

- [ ] 12.1 Create Column2_SanitizedPayload.tsx and PayloadInspector.tsx
  - Apply teal/emerald accent theme
  - Display sanitized text with color-coded token chips and "Payload Proof Banner" ("0 Raw PII Items • Ready for Cloud")
  - Create expandable "Inspect Exact JSON Sent to Cloud" drawer displaying raw JSON payload without raw PII or vault map
  - _Requirements: 12.1, 12.2, 12.3, 12.4, 12.5, 12.6_

- [ ] 13.1 Create Column3_AuditReport.tsx and all audit visualization subcomponents
  - Apply indigo accent theme
  - Add "2. Approve & Run Cloud Audit" button (disabled when scan incomplete or offline) and "Rehydrated View (Real Details)" vs "Raw Cloud Output (Placeholders)" toggle
  - Create RiskGauge.tsx (1-100 scale with green → yellow → red gradient)
  - Render plain-language 3-sentence summary, RiskyClauseCard.tsx (High/Medium/Low severity badges), HiddenTrapsList.tsx, and NegotiationTips.tsx checklist
  - Highlight rehydrated values with dotted underline and original token hover tooltip
  - Add legal advice disclaimer footer
  - _Requirements: 13.1, 13.2, 13.3, 13.4, 13.5, 13.6, 13.7, 13.8, 13.9, 13.10, 13.11, 13.12, 13.13, 13.14, 13.15_

- [ ] 14.1 Wire error handling, offline states, and dark workstation styling
  - Track scanError and auditError in App.tsx with retry buttons and clear error banners (Firebase config, local scan, cloud audit, JSON parse)
  - Handle offline mode disabling/re-enabling for Cloud Audit button
  - Apply dark workstation color scheme, column borders/spacing, and typography contrast across all panels
  - _Requirements: 15.1, 15.2, 15.3, 15.4, 15.5, 15.6, 15.7, 19.3, 19.4, 20.1, 20.2, 20.3, 20.4, 20.5, 20.6, 20.7_

- [ ] 18.1 Create README.md, .env.example, and Apache 2.0 LICENSE
  - Create README.md with Gemini Nano Chrome flags setup, env var docs, hybrid architecture overview, Apache 2.0 license section, and honest limitations/legal disclaimers
  - Create .env.example documenting all VITE_FIREBASE_* variables and VITE_APPCHECK_DEBUG_TOKEN
  - Create Apache 2.0 LICENSE file (copyright 2026)
  - Verify `npm run build` succeeds with zero TypeScript errors
  - _Requirements: 1.6, 14.6, 16.1, 16.2, 16.3, 16.4, 16.5, 16.6, 16.7, 16.8, 17.1, 17.2, 17.3, 17.4, 17.5, 17.6, 17.7, 17.8, 18.1, 18.2, 18.3_

## Notes

- All TypeScript code uses strict type checking; zero errors required for `npm run build`.
- Firebase AI Logic requires desktop Chrome 139+ with Gemini Nano flags enabled for on-device functionality, and degrades gracefully to regex-only local detection when unavailable.
- No raw PII ever leaves browser memory.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1"] },
    { "id": 1, "tasks": ["2.1", "4.1", "8.1"] },
    { "id": 2, "tasks": ["4.2", "5.1", "5.2", "6.1"] },
    { "id": 3, "tasks": ["4.4", "4.5"] },
    { "id": 4, "tasks": ["10.1", "11.1", "12.1", "13.1"] },
    { "id": 5, "tasks": ["9.1"] },
    { "id": 6, "tasks": ["14.1", "18.1"] }
  ]
}