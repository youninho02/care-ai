Local-only branch fix/jury-review: Fixes 1–5 plus patient EN/ES localization are implemented. The language retry follows the relaxed rule permitting documented dynamic server messages and rare statuses in English. Nothing on this branch has been pushed or deployed. See verification/FIXES-2026-12-10.md before publishing. The deployment manifest below remains the historical production snapshot.

# Care-AI React application

## Current publication — 9 December 2026

The updated app is live at https://care-ai-react.netlify.app ; production deploy `6b1892da0696812dabcdb230`. Exact-source patient review, localized emergency handling, six-category summaries, information gaps and sourced history/review timelines now use the existing interface. Supabase/Gemini and shareable signup are retained. See [repair and verification record](verification/REPAIRS-2026-12-09.md). The 1 December publication below is historical; older saved summaries retain their structure until explicitly refreshed.

The AI Studio React/TypeScript application is the version Younes prefers for its functionality, natural conversation and visual design. Repairs preserve that interface and its Public Sans/Source Serif typography. Supabase remains the authentication/database provider and Gemini remains the AI provider. This is an invented-case GP role-play demonstration, not validated medical software.

Original AI Studio app: https://ai.studio/apps/5749ad73-75ea-436e-9fa9-4e87a6203093 . The local repairs do not automatically update that hosted app or the separate Netlify application.

## Published app — 1 December 2026

Open [Care AI React](https://care-ai-react.netlify.app). This is a new shareable Netlify project, separate from the older Netlify/Neon site. Create a patient account or use the locally saved demo logins in ignored `private/netlify-demo-logins.txt`. Clinician accounts are provisioned by a trusted administrator; public signup cannot create clinicians.

Production deploy `6b0eb593fbdb0f5485b5e668` is ready. Both compatibility and hardening migrations are applied to the existing Care AI Supabase project. Live signup, Gemini replies, corrections/submission, clinician review/notes, follow-ups, responsive layouts and interrupted-job recovery passed. See [verification/RESULTS.md](verification/RESULTS.md).

The original AI Studio preview was not updated and uses the older backend, which is incompatible with the hardened database. Use the new Netlify app. The older Netlify site was not changed.

### Netlify hosting

`netlify/server/index.ts` exports the Express API and registers background work with Netlify's request lifetime through `waitUntil`. Jobs remain persisted in Supabase; later authenticated requests can recover expired leases. Hosted mode skips the local listener/recovery timer. No keepalive pings or always-on compute. The static React build is served from `dist/`.

Private credentials are configured as production Netlify secrets with the user-approved Free-plan Builds/Functions/Runtime scopes, excluding post-processing. They are never placed in source or `VITE_*` settings. Server scale is 0–1 small instances in Frankfurt. No paid plan or model fallback was enabled. Source uploads go through Netlify MCP; no Git auto-deployment is configured.

## Install and run

Use Node.js 24+ for Netlify and local development. Install dependencies with Bun using the supplied lockfile, or with npm:

```text
bun install --frozen-lockfile
npm run dev
```

`npm install` is also supported, but does not reproduce the Bun lockfile. `npm run build` builds the frontend; `npm start` serves it with the Express backend. `npm run preview` is a static frontend preview and does not provide API routes. `start` and `clean` now work on Windows as well as Unix.

### Environment files

The backend loads `.env.local`, then `.env`, relative to the app directory, **before** it constructs any store or client. Host-injected environment variables take precedence. Actual keys belong in the ignored `.env.local` or hosting secret settings, never in `src/`, public assets, a `VITE_*` setting, screenshots or shared documents.

- `GEMINI_API_KEY`: existing backend-only key. `GEMINI_MODEL` makes the model configurable. The local verified setup reuses the existing Free-tier `gemini-3.5-flash-lite`; there is no paid fallback or billing change. AI Studio may inject a different available model explicitly through its secrets.
- `SUPABASE_URL`: the existing **Care AI** project's HTTPS API URL.
- `SUPABASE_PUBLISHABLE_KEY`: recommended public key, beginning `sb_publishable_`. The older `SUPABASE_ANON_KEY` setting accepts the legacy `eyJ…` anon JWT instead. Both enabled public-key types belong to the same project; set one, not both. See [Supabase key types](https://supabase.com/docs/guides/getting-started/api-keys).
- `SUPABASE_SERVICE_ROLE_KEY`: the server-only secret key (`sb_secret_…` or legacy service-role JWT). `SUPABASE_SECRET_KEY` is also accepted. This key is used only by the backend data client; Supabase Auth sign-in uses a separate public-key client so sign-in cannot overwrite the data client's privileges. See [Supabase server keys](https://supabase.com/docs/guides/getting-started/api-keys).
- `SESSION_SECRET`: persistent random value of at least 32 characters. Keeps encrypted session cookies usable after restarts/replica changes. A persistent local development key is generated in ignored `data/` only when neither hosting nor Supabase is configured.
- `APP_URL`: trusted app origin; `PORT` defaults to 3000. Use the actual AI Studio origin when hosting. `ALLOWED_HOSTS` can add exact host:port entries; forwarded request headers do not add trusted origins.
- `TRUST_PROXY=true` only behind a trusted reverse proxy. `EMBEDDED_APP=true` enables Secure, SameSite=None, partitioned cookies for an embedded AI Studio app; otherwise HTTPS uses SameSite=Lax. Configure these when moving the repaired source back to AI Studio.
- `ENABLE_PATIENT_SIGNUP` defaults to true, preserving this application's patient-signup functionality. Set false for provisioned-only group access. Public clinician signup is unavailable; an administrator provisions the shared clinician account and assignments.
- `DEMO_ACCOUNT_PASSWORD` optionally protects seeded local demo accounts. Local quick-entry accounts are a single-machine role-play convenience, not public patient authentication.

Partial Supabase settings fail closed. Local JSON persistence is used only when no Supabase project is configured; production requires Supabase unless `ALLOW_LOCAL_STORE=true` is explicitly set for a single-machine preview. Local persistence is not a multi-process database.

### Existing Supabase project rollout

The user-approved compatibility migration (remote version 20261201113925) and hardening migration (20261201115006) are applied to the existing Care AI project. For a separate installation, apply compatibility first and hardening second with the repaired backend. The hardening migration closes direct browser/user-token access to application tables; an older backend using those direct permissions would need updating at the same time. It does not delete accounts/cases or create a new paid project. Existing auxiliary normalized tables are retained.

Clinical data is accessible only through the authenticated Express API, which enforces patient ownership and clinician assignment. Only the server key can call the atomic save/fact RPCs. Supabase user metadata cannot grant a clinician role or pick an assignment. The existing profile is preserved; no user was automatically promoted. Clinical testing accounts/assignments must be provisioned by a trusted administrator rather than inferred from a signup form.

For a brand-new empty test database only, apply `supabase/schema.sql`, then both migrations. The bootstrap is retained for isolated installation/testing, not as an upgrade for the existing project.

## Workflow and repaired behavior

- Patient histories, natural chat, saved drafts, review corrections, immutable submissions and new linked follow-ups retain the existing React flow. Review extraction refuses false source associations. Multiple corrections on one message all survive, with original wording and an amendment history preserved.
- Intake keeps all bounded conversation turns rather than dropping early context after 24 messages. Confirmed facts have explicit replacement links; stopped/resolved/superseded medicines do not become current intake facts. Source message membership is validated.
- Persisted jobs are picked up by a bounded worker, with expiring leases, input revisions and compare-and-swap storage versions. Restarted workers can reclaim expired leases; stale/duplicate completions cannot overwrite current work. Provider failures remain visible and manually retryable. Each session allows 30 patient messages, 2,000 characters per entered message and 40 AI attempts, including review extraction. A lease recovery can make another provider attempt; no exactly-once provider-call guarantee is claimed.
- Supabase writes save a conversation and its dependent records atomically. Message upserts preserve existing fact/job foreign keys. Local failed mutations roll back and atomic file replacement retries brief Windows sync locks.
- All four clinical-support sections have clinician decisions, including urgency. Refresh archives previous output/decisions, preserves notes and submitted messages, and requires fresh review. It does not promote suggestions into confirmed facts.
- Invalid/unsupported AI claims are discarded. When clinical generation fails source/schema validation, the clinician gets an explicitly labelled patient-wording fallback plus four specific review actions. This fallback is software-generated, not a validated model recommendation. Provider/network failures are still reported as failures.
- Patient summaries contain patient-confirmed intake, not clinician-edited assessments. Clinical suggestions, notes and archived support stay clinician-only.

## References, privacy and limitations

The versioned demonstration library now has ten source entries, with up to seven retrieved passages. Corrected identifiers include CG184 for reflux and NG245 for asthma. Added NHS musculoskeletal and medication-suitability summaries support useful clinician review without forcing diagnoses or tests. Adaptations are labelled summaries; unsupported historic `Verified`/licensing claims were removed. All entries still require qualified clinical review. Identity/source checks and valid citation IDs do not prove clinical correctness.

Patient prompts and original answers are untrusted input. Summary/recommendation attribution checks, explicit review, medication-dose support checks and source fallback reduce software failure risks; they do not establish clinical reliability. Voice/files, EHR integration, actual patient use and autonomous treatment remain outside this demonstration.

The 30-day retention/reset policy in the PRD remains a proposed policy, not an implemented automatic purge. Submitted conversations cannot be deleted through the patient UI. Retention and deliberate administrator resets need agreement before any use beyond invented cases. No clinical benefit, compliance status, willingness to pay, baseline comparison or qualified reviewer validation is claimed.

Original design/PRD/HTML exports are preserved under `reference-assets/`, outside the public runtime. The pre-repair 35-file source snapshot and its hashes remain in the workspace review archive. Original source was supplied by Younes as an AI Studio export; no additional upstream licence/provenance claim was established. Group-agreed PRD/design documents and the old Netlify application were not overwritten.

## Checks and AI contribution

```text
npm run lint
npm test
npm run build
npm run check:connections -- --save
node --import tsx scripts/check-ai.ts
```

The AI check uses invented examples and records real Gemini responses; it may consume the existing account's quota. It never switches to a paid model. `check:connections` prints status information without key/token values and makes no database writes. Browser verification used isolated synthetic state and a mocked provider, separate from the live Gemini checks. The optional `tests/browser-server.ts` is a test harness, not a replacement for the real connected app.

Codex reviewed the supplied code, repaired backend/UI behavior, wrote/ran regression and PostgreSQL-replica tests, performed the browser walkthrough and reconciled project memory. See the [verification record](verification/RESULTS.md) for what passed, what was blocked and the difference between software checks and human/clinical validation. The frontend skill's supporting kit is absent in this workspace; no formal skill-gate pass is claimed.

## Local jury review branch
HIDDEN_PATIENT_EMAILS: comma-separated account emails to omit from clinician lists. HIDDEN_PATIENT_NAME_PREFIXES: comma-separated case-sensitive prefixes, default `Synthetic `. Empty string disables prefix filtering. These filter display only and never delete records. No production values have been set. GET /api/health returns model, databaseReachable and geminiKeyConfigured without credential values.
