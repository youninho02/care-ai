# Care-AI fuller app

Patient accounts, saved conversations and clinician review, built from the reviewed Assisted-Consultation repository. The landing is in ../care-ai-landing; ../care-ai-app contains the full application design specification. The earlier runtime is preserved in the owner’s local workspace, not this shareable source snapshot.

## Run locally

Requires Node 24 and pnpm. Run pnpm install, pnpm run setup, then pnpm start in this folder. Open http://127.0.0.1:4190/app/ . start.cmd also starts the installed app. Keep the terminal running locally.

Settings are in ignored .env.local. GEMINI_API_KEY stays on the backend; no frontend VITE key exists. DATABASE_URL blank uses persistent embedded PostgreSQL in .data-local for local work only. Hosted operation refuses to start without PostgreSQL. If you change settings, restart the server.

Setup creates six patient accounts and one shared clinician account. Open private/demo-accounts.txt for local credentials, or private/demo-accounts-postgres.txt for hosted PostgreSQL credentials. These ignored files must never be committed, uploaded or shown in screenshots. Existing passwords are preserved when setup runs again. No public registration or clinician-role selection exists.

## Group walkthrough

1. Each group member signs in to their own patient account and acknowledges invented details once.
2. Start a conversation and describe one concern naturally. The assistant asks relevant follow-ups. A saved message remains visible while Gemini replies; no fake typing or simulated streaming is used.
3. Reload and resume a draft. Review the patient's words, correct them and submit. Submitted transcripts are read-only. Start a linked new conversation for a follow-up.
4. Sign in as clinician in another browser profile/private window. Select patient and session; inspect conversation, summary, clinical support, notes and profile.
5. Open patient evidence and references; accept, edit or reject each suggestion, save notes, then mark reviewed. A later edit removes reviewed status. Earlier clinician versions remain in the private case audit.
6. Confirm a sourced history fact before using it as clinician-confirmed context. Reported facts and suggestions remain distinct. Follow-ups show dated prior facts and ask about changes.

## Database and publication

Use the existing Neon project lucky-snow-69506030, production branch. A Neon Data API HTTPS URL is not DATABASE_URL. Obtain the pooled PostgreSQL URL using the signed-in official Neon CLI and save it privately in .env.local. No billing activation, paid plan, Neon deploy or new hosting service is required. This app uses pg and a private care_full schema, not the Data API.

Run pnpm run setup against PostgreSQL, then build/tests/browser checks. node prepare-deploy.mjs stages an explicit allowlist and scans for actual local secrets. The owner publishes through the configured Netlify MCP connection; see ../docs/DEPLOYMENT.md. It targets the existing care-ai-clinic-preview site only and preserves landing assets. Verify Netlify status and hosted flows before claiming publication. Production verified: https://care-ai-clinic-preview.netlify.app/app/ (deployment 6b0d2f72678467af58afdb17). Landing remains at the site root.

## Architecture and safeguards

React/Vite client, Express backend, PostgreSQL relational storage, Google GenAI SDK. Opaque server sessions use HttpOnly, SameSite cookies, Secure on hosted HTTPS; CSRF and origin checks protect mutations. Patient records and clinician assignments are checked in backend queries. Drafts are private to their patient. Authentication and usage limits persist in the database; IP identifiers are hashed. No raw chat/key logging or browser storage of sessions.

Chat and generation jobs are persisted before work begins. Netlify waitUntil keeps bounded work attached to the initiating request. Manual retries preserve request identity; leases allow recovery after interruption. No self-pings or automatic provider retry/paid fallback. Expired auth/limits and cases inactive over 30 days are purged at server startup; explicit session deletion cascades and removes copied history. This is not a scheduled exact-day deletion guarantee or deletion of provider backups.

The six core topics guide natural conversation behind the scenes. Current patient messages support summary facts. Medication/allergy summaries preserve source wording. Suggestions require existing patient IDs and retrieved reference IDs; diagnosis names and medicine lists are allowlisted, numeric medication doses rejected. These structural checks cannot prove semantic or clinical correctness. Clinician review remains essential. Suggestions never automatically become history facts.

## Reference coverage

Versioned local public-information notes cover knee pain, headaches, back pain and gout. PostgreSQL full-text retrieval uses a bounded keyword vocabulary; it is deliberately limited. Four clinical-support sections always appear, but a section may abstain when the case or source coverage is insufficient. No claim of comprehensive clinical RAG or diagnostic reliability is made. Exact quotations, adapted notes, source dates and licences are separated in the reference drawer. NHS text attribution follows OGL; NIAMS text is public domain. Neither endorses this app.

## Verification and provenance

See verification/RESULTS.md for measured checks and limits. Test accounts and clinical cases are invented. No clinician/customer trial, ChatGPT baseline comparison or real-patient validation is claimed.

Foundation: https://github.com/Moad-S/Assisted-Consultation at aa2f0a1b7010ba824ecccfff9bac8b356fa950ff. Retained React/Vite, Express/PostgreSQL structure and Markdown component approach; screens and backend workflows were substantially refactored for the agreed PRD. Original MIT notice retained in LICENSE.upstream.txt; upstream package metadata also used ISC, so attribution is preserved rather than a new rights claim. Unused legacy files are not imported or included in the deployment allowlist.

AI use: Codex assisted design implementation, backend refactoring, prompts, tests and documentation; Gemini performs actual chat and clinician-output generation. Prompts are versioned in server/ai.mjs; synthetic fixtures and live metadata are in test/ and verification/. Retain this record for coursework disclosure.

## Clinical review update

All four sections now provide supported suggestions or actionable review guidance. The old generic empty-state message is removed. Clinicians can refresh older visits using current references while preserving their transcript and earlier review in history. Prompt 2.1 and seven versioned references are documented in ../docs/CLINICAL_REVIEW.md; see verification/review-v21-* for current checks and any provider failures.
