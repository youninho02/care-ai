# Fuller Care-AI verification — 30 November 2026

## Completed

- Production Vite build passed after patching runtime dependencies.
- 27/27 Node integration tests passed (tests.txt): authentication/session invalidation; ownership/assignment; private drafts; request idempotency; immutable submission and attributable corrections; suggestion decisions and review invalidation; dated follow-ups; latest context after forty messages; saved-request recovery; twelve invented fixtures; rejection of invalid patient/reference IDs and numeric medicine doses; clinician edit versions; retention cleanup; disk-backed database restart.
- Headless Edge browser walkthrough passed (browser.json), including patient correction, reload/resume, separate clinician context, sources, four sections, reviewed status, follow-up context, 320–1440px overflow/target checks, no web storage and no JS exceptions. Provider mocked in this browser check. Screenshots reviewed at desktop and phone sizes.
- Actual Gemini chat + generation passed (live-smoke.json). Twelve additional live grounded generation fixtures passed (live-suite.json; chat mocked for that suite). One richer live chat/generation case passed (live-rich.json). These validate execution, schema and reference attribution, not clinical appropriateness. Sections abstain when support is insufficient; the richer case returned diagnoses/investigations/urgency and abstained on medication. Do not advertise four guaranteed recommendations for every case.
- Production dependency audit reports zero known vulnerabilities in the checked dependency tree (dependency-audit.json), after upgrading Express and React Router and their transitive dependencies. This is not a security certification.
- Allowlisted deployment package passed secret scanning. No .env files, database data, private account credentials, test fixtures or workspace memory are staged. Landing source assets are copied unchanged.

## Resolved during verification

Gemini rejected an overly complex provider JSON grammar; simplifying provider-side bounds while retaining Zod validation fixed it. Source-preserving medication/allergy summaries replaced brittle paraphrase rejection. Onboarding now persists per account. Polling is singular and stops on expired leases. Clinician edits keep previous private versions. Native modal focus handling replaced manual dialog markup. The initial local scratch store had a Windows write-permission failure; it was preserved and a fresh .data-local store initialized. A separate disk restart test passed.

## Hosted verification and remaining validation

Published production deployment 6b0d2f72678467af58afdb17 is ready on the existing site: https://care-ai-clinic-preview.netlify.app/app/ . Netlify MCP verified account/site and final ready state. Existing public access settings were preserved. Neon org plan verified free; no billing change or new site. Dedicated care_full schema and six patient/shared-clinician accounts provisioned privately. Gemini key and pooled PostgreSQL URL configured as production secrets; no values printed.

Remote PostgreSQL test passed: live Gemini, patient isolation, decisions/notes/review and persistence after reconnect (hosted-db.json). The first hosted DB check caught pg array/JSON serialization differences; explicit JSON encoding and a repair migration fixed them before publication. Hosted Edge browser test passed with actual Gemini and Neon: HTTPS login/Secure cookie, live reply, reload/resume, immutable submission, patient/session selection, four support sections and persisted clinician review (hosted-browser.json). Generated test conversation removed.

Published assets check passed (published-assets.json): landing source unchanged after excluding Netlify's injected hosting comment/HUD, JS/CSS contain no configured secrets, private paths and unauthenticated records denied. The separately enabled Neon Data API returned 401 for anonymous access to care_full users. This is a targeted check, not a complete access audit.

No qualified clinician evaluation, customer/buyer validation, group usability trial, same-evidence ChatGPT/form comparison, medical semantic accuracy score, load test, full accessibility audit or production-readiness assessment is claimed. Generation supports a small curated public-information library and a bounded vocabulary. Human review remains required. Netlify termination/lease recovery is implemented but has not been fault-injected on the hosting service.

## Source and AI record

Based on the reviewed Assisted-Consultation repository commit aa2f0a1b7010ba824ecccfff9bac8b356fa950ff; original MIT notice retained. Codex substantially refactored the workflows and implemented tests. Gemini produced live outputs using server/ai.mjs prompt version care-ai-conversation-2.0. Medical sources and reuse metadata are versioned in references/library.json; references were checked against official NHS and NIAMS pages. No clinical tester participation is invented.

## Clinical review refinement — 30 November 2026

Prompt care-ai-conversation-2.1; seven references at library version 2026-11-30.2. Removed generic empty-section cards and added complete review guidance, related-source retrieval and clinician-only archived refresh. Older outputs adapt at read time without stored-output/review changes. Refresh preserves transcript/notes, archives the earlier review, invalidates the new review and avoids duplicate history facts.

32 regression tests and the production build passed (review-v21-tests.txt). The extended mocked browser flow passed, including four actionable reference-gap cards, source/note navigation, archived refresh and phone layout. New source and dose-attribution checks passed.

Live checks: the complete fictional knee case produced suggestions in all four sections. In the twelve-fixture evaluation, eight completed and all eight had four actionable sections; four calls were interrupted by Gemini HTTP 503 (provider unavailable), not accepted as passing. Their saved requests remain manually retryable. See review-v21-live-combined.json, including prior failed attempts. No paid fallback or automatic provider retry was added. Structural/source checks do not establish medical correctness.

First deployment 6b0d512ccaef3cdab6ebf6fd stopped at dependency installation because pnpm 11 required an explicit decision on the optional protobufjs build script. Kept that script disabled with allowBuilds: false; installation then passed. Corrected production deployment 6b0d524655c8bc9e9f21ecb1 is ready per Netlify MCP. Existing production secrets and saved group cases were preserved; the latest group-approved landing assets were retained. Hosted verification is recorded separately in review-v21-hosted.json.

Hosted refinement check passed using isolated temporary accounts: an older one-suggestion visit immediately showed three actionable review cards without stored-output/review mutation; an explicit refresh completed with live Gemini and populated all four sections while retaining transcript, notes and the previous reviewed output. The test-only account cleanup initially hit a foreign-key ordering error; its exact temporary clinic was subsequently removed with corrected deletion order and zero remaining accounts verified. No group accounts/cases were used. Published asset/private-path checks also passed against the corrected deployment. See review-v21-hosted.json.
