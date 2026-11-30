# Requirements Document

## Introduction

GhostVault is a production-ready web application that enables users to analyze sensitive contracts (rental leases, internship offer letters, personal loan agreements) using cloud AI without exposing personal identities. The system performs local PII detection and tokenization in the browser using Regex and on-device Gemini Nano via Firebase AI Logic, maintains real values in an in-memory browser vault, sends only anonymized placeholder text to cloud Gemini for deep risk auditing, and rehydrates real details back into the final report locally.

## Glossary

- **GhostVault**: The complete web application system built with Vite + React + TypeScript + Tailwind CSS
- **PII_Scanner**: The local browser-based component that detects personally identifiable information using regex and on-device AI
- **Gemini_Nano**: Google's on-device AI model accessed via Firebase AI Logic
- **Tokenizer**: The component that replaces detected PII with reversible placeholder tokens
- **Vault_Map**: The in-memory browser storage that maps tokens to real PII values
- **Cloud_Auditor**: The component that sends sanitized text to cloud Gemini for contract analysis
- **Rehydrator**: The component that swaps tokens back to real values in the final report
- **Firebase_AI_Logic**: Firebase service providing access to both on-device and cloud AI models
- **App_Check**: Firebase security service using ReCaptchaV3Provider for request verification
- **Entity**: A detected piece of PII (email, phone, name, address, company, ID, account number)
- **Sanitized_Text**: Contract text with all PII replaced by tokens
- **Raw_Text**: Original unmodified contract text containing PII
- **Hybrid_Telemetry**: Real-time display of local and cloud processing metrics

## Requirements

### Requirement 1: Project Configuration and Build System

**User Story:** As a developer, I want a properly configured Vite + React + TypeScript + Tailwind CSS project, so that I can build and deploy GhostVault with zero TypeScript errors.

#### Acceptance Criteria

1. THE GhostVault SHALL include a package.json file with all required dependencies for Vite, React, TypeScript, Tailwind CSS, and Firebase
2. THE GhostVault SHALL include a vite.config.ts file configured for React and TypeScript
3. THE GhostVault SHALL include a tsconfig.json file with strict type checking enabled
4. THE GhostVault SHALL include an index.html file as the application entry point
5. THE GhostVault SHALL include a src/index.css file with Tailwind CSS directives configured
6. WHEN a developer runs npm run build, THE GhostVault SHALL complete successfully with zero TypeScript errors
7. THE GhostVault SHALL include a .env.example file documenting all required environment variables
8. THE GhostVault SHALL include a LICENSE file with Apache 2.0 license text
9. THE GhostVault SHALL include a README.md file with Chrome Gemini Nano flag instructions and honest limitations

### Requirement 2: Firebase Initialization and App Check

**User Story:** As a developer, I want Firebase properly initialized with App Check, so that the application can securely access Firebase AI Logic in both development and production environments.

#### Acceptance Criteria

1. THE Firebase_Module SHALL initialize Firebase using VITE_FIREBASE_API_KEY, VITE_FIREBASE_AUTH_DOMAIN, VITE_FIREBASE_PROJECT_ID, VITE_FIREBASE_STORAGE_BUCKET, VITE_FIREBASE_MESSAGING_SENDER_ID, and VITE_FIREBASE_APP_ID environment variables
2. THE Firebase_Module SHALL initialize Firebase App Check with ReCaptchaV3Provider
3. WHERE VITE_APPCHECK_DEBUG_TOKEN environment variable exists, THE Firebase_Module SHALL attach the debug token to self.FIREBASE_APPCHECK_DEBUG_TOKEN
4. THE Firebase_Module SHALL export an ai instance created by getAI with GoogleAIBackend
5. WHEN Firebase initialization fails, THE Firebase_Module SHALL throw a descriptive error

### Requirement 3: Local PII Detection with Regex

**User Story:** As a user, I want GhostVault to detect emails, phone numbers, government IDs, and account numbers locally using regex, so that obvious PII is identified without any cloud connection.

#### Acceptance Criteria

1. WHEN runLocalScan receives Raw_Text, THE PII_Scanner SHALL detect email addresses and assign tokens in format [EMAIL_n]
2. WHEN runLocalScan receives Raw_Text, THE PII_Scanner SHALL detect phone numbers and assign tokens in format [PHONE_n]
3. WHEN runLocalScan receives Raw_Text, THE PII_Scanner SHALL detect government/tax/ID numbers and assign tokens in format [ID_n]
4. WHEN runLocalScan receives Raw_Text, THE PII_Scanner SHALL detect bank/account numbers and assign tokens in format [ACCOUNT_n]
5. FOR ALL detected regex entities, THE PII_Scanner SHALL tag each entity with source "Regex"
6. THE PII_Scanner SHALL measure and return regex detection latency in milliseconds

### Requirement 4: On-Device AI Enhancement with Gemini Nano

**User Story:** As a user, I want GhostVault to detect contextual PII like person names, addresses, and company names using on-device Gemini Nano, so that more sophisticated entities are caught locally without sending data to the cloud.

#### Acceptance Criteria

1. WHEN runLocalScan executes on-device detection, THE PII_Scanner SHALL create a local model using getGenerativeModel with mode "only_on_device"
2. WHEN the local model is available, THE PII_Scanner SHALL prompt Gemini Nano to return a strict JSON array of contextual entities with types PERSON, ADDRESS, and COMPANY
3. FOR ALL entities detected by Gemini Nano, THE PII_Scanner SHALL tag each entity with source "Gemini Nano"
4. WHEN on-device Gemini Nano completes successfully, THE PII_Scanner SHALL return engineUsed status "Gemini Nano (On-Device)"
5. THE PII_Scanner SHALL measure and return on-device AI latency in milliseconds

### Requirement 5: Graceful Degradation for Unavailable On-Device AI

**User Story:** As a user on a browser without Gemini Nano support, I want GhostVault to continue working with regex-only detection, so that I can still use the application with basic protection.

#### Acceptance Criteria

1. WHEN on-device Gemini Nano is unavailable, THE PII_Scanner SHALL catch the error without crashing the application
2. WHEN on-device Gemini Nano is unavailable, THE PII_Scanner SHALL return only regex-detected entities
3. WHEN on-device Gemini Nano is unavailable, THE PII_Scanner SHALL return engineUsed status "Basic Protection (Regex Local Scan)"
4. WHEN on-device Gemini Nano is unavailable, THE PII_Scanner SHALL NOT fall back to cloud AI for entity detection

### Requirement 6: Deterministic Tokenization

**User Story:** As a user, I want detected PII replaced with reversible placeholder tokens, so that my sensitive data can be safely sent to cloud AI and then restored locally.

#### Acceptance Criteria

1. WHEN tokenizeText receives a list of enabled entities, THE Tokenizer SHALL replace person names with tokens in format [PERSON_n]
2. WHEN tokenizeText receives a list of enabled entities, THE Tokenizer SHALL replace addresses with tokens in format [ADDRESS_n]
3. WHEN tokenizeText receives a list of enabled entities, THE Tokenizer SHALL replace company names with tokens in format [COMPANY_n]
4. WHEN tokenizeText receives a list of enabled entities, THE Tokenizer SHALL replace emails with tokens in format [EMAIL_n]
5. WHEN tokenizeText receives a list of enabled entities, THE Tokenizer SHALL replace phone numbers with tokens in format [PHONE_n]
6. WHEN tokenizeText receives a list of enabled entities, THE Tokenizer SHALL replace ID numbers with tokens in format [ID_n]
7. WHEN tokenizeText receives a list of enabled entities, THE Tokenizer SHALL replace account numbers with tokens in format [ACCOUNT_n]
8. WHEN tokenizeText completes, THE Tokenizer SHALL return Sanitized_Text and a Vault_Map mapping each token to its real value
9. THE Tokenizer SHALL ensure token replacement is deterministic and reversible

### Requirement 7: Local Rehydration

**User Story:** As a user, I want the final audit report to display my real personal details, so that I can understand the analysis in the context of my actual contract.

#### Acceptance Criteria

1. WHEN rehydrateText receives cloud output text and Vault_Map, THE Rehydrator SHALL replace all [PERSON_n] tokens with real person names
2. WHEN rehydrateText receives cloud output text and Vault_Map, THE Rehydrator SHALL replace all [ADDRESS_n] tokens with real addresses
3. WHEN rehydrateText receives cloud output text and Vault_Map, THE Rehydrator SHALL replace all [COMPANY_n] tokens with real company names
4. WHEN rehydrateText receives cloud output text and Vault_Map, THE Rehydrator SHALL replace all [EMAIL_n] tokens with real email addresses
5. WHEN rehydrateText receives cloud output text and Vault_Map, THE Rehydrator SHALL replace all [PHONE_n] tokens with real phone numbers
6. WHEN rehydrateText receives cloud output text and Vault_Map, THE Rehydrator SHALL replace all [ID_n] tokens with real ID numbers
7. WHEN rehydrateText receives cloud output text and Vault_Map, THE Rehydrator SHALL replace all [ACCOUNT_n] tokens with real account numbers
8. FOR ALL token types, THE Rehydrator SHALL preserve any tokens that do not exist in Vault_Map

### Requirement 8: Cloud Contract Auditing

**User Story:** As a user, I want GhostVault to send only anonymized text to cloud Gemini for deep contract analysis, so that I receive expert risk assessment without exposing my personal information to the cloud.

#### Acceptance Criteria

1. WHEN runCloudAudit receives Sanitized_Text, THE Cloud_Auditor SHALL create a cloud model using getGenerativeModel with mode "only_in_cloud" and model "gemini-2.5-flash"
2. WHEN runCloudAudit sends a request, THE Cloud_Auditor SHALL send ONLY Sanitized_Text and never Raw_Text
3. WHEN runCloudAudit sends a request, THE Cloud_Auditor SHALL instruct the cloud model to preserve all [TOKEN_N] placeholders intact in its output
4. WHEN runCloudAudit sends a request, THE Cloud_Auditor SHALL configure responseMimeType as "application/json"
5. WHEN the cloud model returns a response, THE Cloud_Auditor SHALL parse a JSON object containing summary, riskScore, riskyClauses, hiddenTraps, and negotiationTips fields
6. WHEN the cloud model returns a response, THE Cloud_Auditor SHALL validate that summary is a string with a 3-sentence plain-language overview
7. WHEN the cloud model returns a response, THE Cloud_Auditor SHALL validate that riskScore is a number between 1 and 100
8. WHEN the cloud model returns a response, THE Cloud_Auditor SHALL validate that riskyClauses is an array of objects with title, severity, excerpt, and explanation fields
9. WHEN the cloud model returns a response, THE Cloud_Auditor SHALL validate that severity is one of "High", "Medium", or "Low"
10. WHEN the cloud model returns a response, THE Cloud_Auditor SHALL validate that hiddenTraps is an array of objects with type and detail fields
11. WHEN the cloud model returns a response, THE Cloud_Auditor SHALL validate that negotiationTips is an array of strings
12. THE Cloud_Auditor SHALL measure and return cloud API latency in milliseconds
13. THE Cloud_Auditor SHALL return the raw cloud payload for inspection

### Requirement 9: Sample Contract Presets

**User Story:** As a hackathon judge or demo viewer, I want pre-loaded sample contracts with realistic PII and legal traps, so that I can test GhostVault functionality in one click without typing.

#### Acceptance Criteria

1. THE GhostVault SHALL provide a sample rental lease contract with realistic names, addresses, emails, phone numbers, and account numbers
2. THE GhostVault SHALL provide a sample internship offer letter with realistic names, addresses, emails, phone numbers, and ID numbers
3. THE GhostVault SHALL provide a sample personal loan agreement with realistic names, addresses, emails, phone numbers, and account numbers
4. FOR ALL sample contracts, THE GhostVault SHALL include 2 to 3 sneaky legal traps in each contract
5. THE GhostVault SHALL store sample contracts in src/data/sampleContracts.ts

### Requirement 10: Top Navbar with Sample Presets and Telemetry

**User Story:** As a user, I want a top navbar with quick-load sample buttons and live processing metrics, so that I can easily test the application and see exactly how the hybrid AI system is performing.

#### Acceptance Criteria

1. THE GhostVault SHALL display a top navbar with the GhostVault logo
2. THE GhostVault SHALL display 3 clickable preset pills for "Sample Rental Lease", "Sample Internship Offer", and "Sample Personal Loan" in the navbar
3. WHEN a user clicks a preset pill, THE GhostVault SHALL load the corresponding sample contract into the raw document textarea
4. THE GhostVault SHALL display a Hybrid Telemetry Pill in the navbar showing local engine badge
5. WHEN Gemini Nano is used, THE GhostVault SHALL display "⚡ Gemini Nano" badge in the telemetry pill
6. WHEN only regex is used, THE GhostVault SHALL display "🛡️ Basic Regex" badge in the telemetry pill
7. THE GhostVault SHALL display network status "Online" or "Offline" in the telemetry pill
8. THE GhostVault SHALL display a "PII Protected" counter showing the number of detected entities in the telemetry pill
9. WHEN local scan completes, THE GhostVault SHALL display "On-Device: Xms" latency badge in the telemetry pill
10. WHEN cloud audit completes, THE GhostVault SHALL display "Cloud: Yms" latency badge in the telemetry pill

### Requirement 11: Column 1 - Raw Document Input and Entity Review

**User Story:** As a user, I want to paste my contract, trigger a local scan, and review detected entities with the ability to exclude false positives, so that I have full control over what gets redacted.

#### Acceptance Criteria

1. THE GhostVault SHALL display Column 1 with a crimson/amber accent theme
2. THE GhostVault SHALL provide an editable textarea in Column 1 for pasting raw contract text
3. THE GhostVault SHALL provide a primary button "1. Scan Locally (On-Device)" in Column 1
4. WHEN a user clicks "1. Scan Locally (On-Device)", THE GhostVault SHALL execute runLocalScan with the textarea content
5. WHEN local scan completes, THE GhostVault SHALL display an interactive entity review list in Column 1
6. FOR ALL detected entities, THE GhostVault SHALL display the token placeholder, real value, and source tag (Regex or Gemini Nano)
7. FOR ALL detected entities, THE GhostVault SHALL provide a checkbox to enable or disable redaction for that entity
8. THE GhostVault SHALL provide a "+ Add Custom Word to Redact" input bar in Column 1
9. WHEN a user adds a custom word, THE GhostVault SHALL create a new entity and assign it an appropriate token

### Requirement 12: Column 2 - Sanitized Payload Inspector

**User Story:** As a user or judge, I want to see the exact anonymized text that will be sent to the cloud with zero raw PII, so that I can verify no personal data leaves my browser.

#### Acceptance Criteria

1. THE GhostVault SHALL display Column 2 with a teal/emerald accent theme
2. WHEN tokenization completes, THE GhostVault SHALL display Sanitized_Text in Column 2 with color-coded token chips
3. THE GhostVault SHALL display a "Payload Proof Banner" in Column 2 showing "0 Raw PII Items • Ready for Cloud"
4. THE GhostVault SHALL provide an expandable "Inspect Exact JSON Sent to Cloud" drawer in Column 2
5. WHEN the drawer is expanded, THE GhostVault SHALL display the raw JSON payload that will be sent to the cloud model
6. THE GhostVault SHALL ensure the JSON payload contains only Sanitized_Text with no Raw_Text or Vault_Map data

### Requirement 13: Column 3 - Rehydrated Audit Report Display

**User Story:** As a user, I want to see the cloud audit results with my real details rehydrated locally, so that I understand contract risks in the context of my actual agreement.

#### Acceptance Criteria

1. THE GhostVault SHALL display Column 3 with an indigo accent theme
2. THE GhostVault SHALL provide a primary button "2. Approve & Run Cloud Audit" in Column 3
3. WHEN local scan has not completed, THE GhostVault SHALL disable the "2. Approve & Run Cloud Audit" button
4. WHEN local scan has completed, THE GhostVault SHALL enable the "2. Approve & Run Cloud Audit" button
5. THE GhostVault SHALL provide a toggle switch "Rehydrated View (Real Details)" vs "Raw Cloud Output (Placeholders)" in Column 3
6. WHEN the toggle is set to "Rehydrated View", THE GhostVault SHALL display audit results with real PII values
7. WHEN the toggle is set to "Raw Cloud Output", THE GhostVault SHALL display audit results with token placeholders
8. WHEN cloud audit completes, THE GhostVault SHALL display a risk score gauge in Column 3
9. WHEN cloud audit completes, THE GhostVault SHALL display the plain-language summary in Column 3
10. WHEN cloud audit completes, THE GhostVault SHALL display risky clauses as cards with title, severity, excerpt, and explanation in Column 3
11. WHEN cloud audit completes, THE GhostVault SHALL display hidden traps as a list with type and detail in Column 3
12. WHEN cloud audit completes, THE GhostVault SHALL display negotiation tips as a checklist in Column 3
13. WHEN "Rehydrated View" is active, THE GhostVault SHALL highlight rehydrated values with a subtle dotted underline
14. WHEN a user hovers over a rehydrated value, THE GhostVault SHALL display a tooltip showing the original token
15. THE GhostVault SHALL display a disclaimer footer "GhostVault reduces exposure risk via local redaction and human review; it explains contract terms and does not constitute legal advice" in Column 3

### Requirement 14: Modular Component Architecture

**User Story:** As a developer, I want clean, modular, and strictly typed React components, so that the codebase is maintainable and extensible.

#### Acceptance Criteria

1. THE GhostVault SHALL organize UI components in a src/components directory
2. THE GhostVault SHALL organize utility functions in a src/lib directory
3. THE GhostVault SHALL organize data files in a src/data directory
4. FOR ALL React components, THE GhostVault SHALL use TypeScript with explicit prop type definitions
5. FOR ALL functions, THE GhostVault SHALL use TypeScript with explicit parameter and return types
6. WHEN npm run build executes, THE GhostVault SHALL complete with zero TypeScript errors
7. THE GhostVault SHALL separate concerns: Firebase logic in src/lib/firebase.ts, hybrid AI logic in src/lib/hybridAi.ts, and sample data in src/data/sampleContracts.ts

### Requirement 15: Dark Workstation UI Theme

**User Story:** As a user, I want a professional dark-themed interface with clear visual separation between columns, so that I can work comfortably with sensitive documents.

#### Acceptance Criteria

1. THE GhostVault SHALL use a dark background color scheme as the primary theme
2. THE GhostVault SHALL apply crimson/amber accent colors to Column 1
3. THE GhostVault SHALL apply teal/emerald accent colors to Column 2
4. THE GhostVault SHALL apply indigo accent colors to Column 3
5. THE GhostVault SHALL provide clear visual separation between the three columns
6. THE GhostVault SHALL use consistent typography and spacing throughout the interface
7. THE GhostVault SHALL ensure text has sufficient contrast against dark backgrounds for readability

### Requirement 16: README Documentation with Gemini Nano Setup

**User Story:** As a new user or judge, I want clear instructions for enabling Chrome Gemini Nano and understanding GhostVault's limitations, so that I can successfully run the application and set appropriate expectations.

#### Acceptance Criteria

1. THE README SHALL include step-by-step instructions for enabling Gemini Nano in Chrome using chrome://flags
2. THE README SHALL list the specific Chrome flags required: "Prompt API for Gemini Nano" and "Enables optimization guide on device"
3. THE README SHALL document all required environment variables with descriptions
4. THE README SHALL include honest limitations: "GhostVault reduces exposure risk but does not guarantee 100% PII detection"
5. THE README SHALL include a disclaimer that GhostVault explains contract terms and does not constitute legal advice
6. THE README SHALL include instructions for local development setup (npm install, npm run dev)
7. THE README SHALL include instructions for production build (npm run build)
8. THE README SHALL document the hybrid AI architecture and data flow

### Requirement 17: Environment Variable Configuration

**User Story:** As a developer, I want a clear template for environment variables, so that I can configure Firebase and App Check for my deployment.

#### Acceptance Criteria

1. THE .env.example SHALL document VITE_FIREBASE_API_KEY with description
2. THE .env.example SHALL document VITE_FIREBASE_AUTH_DOMAIN with description
3. THE .env.example SHALL document VITE_FIREBASE_PROJECT_ID with description
4. THE .env.example SHALL document VITE_FIREBASE_STORAGE_BUCKET with description
5. THE .env.example SHALL document VITE_FIREBASE_MESSAGING_SENDER_ID with description
6. THE .env.example SHALL document VITE_FIREBASE_APP_ID with description
7. THE .env.example SHALL document VITE_FIREBASE_RECAPTCHA_SITE_KEY with description
8. THE .env.example SHALL document VITE_APPCHECK_DEBUG_TOKEN with description noting it is optional and for local development only

### Requirement 18: Apache 2.0 Licensing

**User Story:** As a hackathon participant, I want GhostVault released under Apache 2.0 license, so that the project is open source and complies with hackathon requirements.

#### Acceptance Criteria

1. THE GhostVault SHALL include a LICENSE file containing the full Apache 2.0 license text
2. THE LICENSE file SHALL include the copyright year 2026
3. THE README SHALL reference the Apache 2.0 license

### Requirement 19: Network Status Monitoring

**User Story:** As a user, I want to know if I'm online or offline, so that I understand whether cloud audit functionality is available.

#### Acceptance Criteria

1. WHEN the browser has network connectivity, THE GhostVault SHALL display "Online" status in the telemetry pill
2. WHEN the browser loses network connectivity, THE GhostVault SHALL display "Offline" status in the telemetry pill
3. WHEN the application is offline, THE GhostVault SHALL disable the "2. Approve & Run Cloud Audit" button
4. WHEN the application is offline, THE GhostVault SHALL allow local PII scanning to continue functioning

### Requirement 20: Error Handling and User Feedback

**User Story:** As a user, I want clear error messages when something goes wrong, so that I understand what happened and how to proceed.

#### Acceptance Criteria

1. WHEN local scan fails, THE GhostVault SHALL display a user-friendly error message indicating the failure reason
2. WHEN cloud audit fails, THE GhostVault SHALL display a user-friendly error message indicating the failure reason
3. WHEN Firebase initialization fails, THE GhostVault SHALL display an error message instructing the user to check environment variables
4. WHEN the cloud model returns invalid JSON, THE Cloud_Auditor SHALL display an error message indicating a parsing failure
5. WHEN network errors occur during cloud audit, THE GhostVault SHALL display an error message indicating connectivity issues
6. FOR ALL error states, THE GhostVault SHALL allow the user to retry the failed operation
7. FOR ALL successful operations, THE GhostVault SHALL provide visual feedback confirming completion
