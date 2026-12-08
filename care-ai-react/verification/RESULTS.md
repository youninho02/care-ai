Current verification: [9 December repairs and production checks](REPAIRS-2026-12-09.md). Production deploy `6b1892da0696812dabcdb230`; older results below are historical.

# React repair verification — 1 December 2026

## Final Netlify publication — current status

Published https://care-ai-react.netlify.app in new shareable project `a007deb4-3060-4225-b111-7868a6a85ae6`. Netlify confirmed production deploy `6b0eb593fbdb0f5485b5e668` ready/published, Frankfurt server. Existing Netlify/Neon site unchanged. User explicitly requested account creation and approved production credentials and Free-plan Builds/Functions/Runtime secret scopes.

Both Supabase migrations applied: compatibility `20261201113925`, hardening `20261201115006`. Schema/Auth/backend/Gemini checks pass. Existing profile preserved, not promoted. Shared synthetic clinician and four synthetic patients provisioned; generated logins remain in ignored private files. Public signup creates patients with a reviewer.

Netlify-specific backend exports/checks readiness and schedules durable jobs through `waitUntil`; hosted startup skips local listener/timer. No React styling/component changes for publication. 28 regression/PostgreSQL/hosting tests passed, including real HTTP response-to-background-hook coverage. TypeScript, normal build, frozen Bun install and exact staged-source build passed. One blocked install script remains; transient Windows build file lock resolved on retry.

- [Live API checks](netlify-live-checks.json): nine passed with actual Supabase/Gemini, including signup, private drafts, actual reply/reload, corrections, immutable submission, clinician review/notes and follow-up.
- [Hosted browser checks](netlify-browser-checks.json): ten passed, including actual signup/onboarding, history/summary, four support sections/sources, note persistence and five widths from 320 to 1440 px. Zero page errors. Desktop/mobile screenshots inspected.
- [Public hygiene](netlify-public-hygiene.json): ten passed. JS/CSS match the exact staged-source build byte-for-byte; HTML differs only by observed Netlify hosting comment/public HUD. Private keys absent, private/source paths 404, anonymous clinical-table access denied. Netlify secret scan also reported zero matches across 36 uploaded files.
- [Interrupted-job recovery](netlify-recovery.json): expired claimed job created in a separate process, which exited; Netlify recovered it on a later authenticated request and saved one actual Gemini reply without duplicates. Database confirmed two attempts (expired claim plus recovery). No actual platform restart forced.
- [Uploaded source hashes](netlify-source-manifest.json). Evidence harnesses are in workspace `tmp/care-ai-netlify-*`. Harness-only route/status/selector assumptions were corrected without changing the product.

The AI Studio destination was superseded: its old code was not updated and is incompatible with hardened table permissions. Use the new Netlify link. Earlier blocked/unapplied statements below are historical.

Remaining limits: software grounding checks are not clinical validation; earlier completeness/qualified-review/baseline gaps remain, automatic purge is not implemented. Supabase still flags legacy helper execution and disabled leaked-password protection; no paid security/auth change was made. Backend-only tables intentionally lack client RLS policies.

## Historical intermediate migration rollout

Compatibility migration applied to existing Care AI project `tmgecscwlgfedtqxbihp`, remote version `20261201113925` (`care_ai_react_compatibility`). Existing profile preserved; compatibility name checked. Hardening remains unapplied, and no hosted source import has occurred. Automatic approval review rejected transferring the existing `SESSION_SECRET` to AI Studio because credential/destination approval must be explicit; no settings Apply action or workaround followed. Earlier statements below that neither migration was applied describe the prior repair phase.

Repeated checks passed: 27 regression/PostgreSQL tests, seven isolated API checks, 14 mocked-provider browser checks at five widths, TypeScript and production build. Live Supabase Auth/backend reads and Gemini model access passed. `connections.json` still reports pending schema readiness because hardening installs that version RPC; this is not a provider connection failure. No live patient/clinician writes or hosted restart flow are claimed.

Prepared secret-free 48-file source ZIP in workspace `output/care-ai-react-rollout-2026-12-01.zip`; exact entries/hashes in [rollout-manifest.json](rollout-manifest.json). No React source changes during this rollout step. Await specific approval to save the existing private server/session keys in the existing app's AI Studio Secrets before coordinated source import, hardening and live synthetic checks.

## Code repairs

The preferred React interface was retained. Main changes are in [mutations.ts](../server/mutations.ts), [gemini.ts](../server/gemini.ts), [config.ts](../server/config.ts), [supabase.ts](../server/supabase.ts), [patient workspace](../src/components/PatientWorkspace.tsx) and [clinician workspace](../src/components/ClinicianWorkspace.tsx). Original palette, typography, header, login, application shell and HTML entry were preserved; [hygiene.json](hygiene.json) records exact comparisons for these files. Source exports moved from public assets to `reference-assets/`; they were preserved.

Fixed the four reproduced audit defects: false source-turn substitution, unsupported suggestions surviving citation removal, review corrections overwriting each other, and submitted review replacement. Clinical validation failures now discard model claims and provide an explicitly labelled patient-source fallback with specific review steps. Additional repairs cover fact supersession, complete bounded context, unsupported doses, atomic persistence, job leases/recovery, stale response guards, urgency decisions, archived refresh, review provenance, the success dialog and synchronized session statuses.

The original 35 supplied files remain in the workspace at `output/archive/care-ai-react-before-repair-2026-12-01/`; every original matched the pre-repair SHA256 inventory when preserved. Group-agreed PRD/design and the separate Netlify application were not changed.

## Environment and provider connections

Actual `.env.local` values remain ignored and were never copied into memory or verification records. Host environment wins over `.env.local`, which wins over `.env`; configuration loads before stores/clients. `GEMINI_MODEL` is configurable, cookie encryption uses a persistent secret, partial Supabase configuration fails closed, and Windows start/clean scripts are portable.

[connections.json](connections.json) records live read-only results:

- Gemini model access passed. An earlier tiny live response also passed using the existing Free setup, `gemini-3.5-flash-lite`.
- Supabase Auth accepted the configured public key for the existing Care AI project.
- Supabase backend read access passed using the server-only secret.
- Database migration is **pending approval**, not a failed key connection.

Supabase returned both enabled legacy anon and modern publishable keys for this project. The code accepts the AI Studio names `SUPABASE_ANON_KEY` / `SUPABASE_URL` as well as `SUPABASE_PUBLISHABLE_KEY`. Existing hosted secrets were not remotely changed. The new server secret stays backend-only. [Supabase key documentation](https://supabase.com/docs/guides/getting-started/api-keys).

The live database was inspected through the connected Supabase plugin. Its UUIDs, `full_name`, normalized support tables and `clinician_notes` differ from the exported bootstrap. The deployed signup trigger already forces patient roles; the vulnerable metadata-based trigger was in the supplied export. Tested compatibility changes preserve the existing table/foreign-key shape rather than blindly replacing it.

## Rerun checks

| Check | Result | Evidence |
| --- | --- | --- |
| Bun 1.4.5 lock update and frozen install | Passed; 270 packages installed with scripts disabled; one postinstall remained blocked | Updated `bun.lock`; builds/tests below used the real app installation |
| TypeScript | Passed | [typecheck.txt](typecheck.txt) |
| Frontend production build | Passed, including removal of stale public source exports | [build.txt](build.txt) |
| Regression/PostgreSQL tests | 27 passed, zero failures | [regression.txt](regression.txt), [tests](../tests/) |
| API access checks | 7 passed | [http-checks.json](http-checks.json) |
| Browser checks | 14 passed, zero page errors | [browser-checks.json](browser-checks.json) |
| Secret/configuration hygiene | No actual key/secret values found in scanned source, built assets or verification text | [hygiene.json](hygiene.json) |
| Connected startup guard | Expected refusal before listening against the unmigrated schema; no provider fallback | [startup-guard.txt](startup-guard.txt) |

PostgreSQL tests use PGlite 0.6.1 and include a clean install plus a metadata-only replica of the actual existing table/foreign-key shape. They cover forged signup roles, direct client access denial, UUID/full-name compatibility, atomic rollback, compare-and-swap conflicts, immutable submissions and preservation of fact/message foreign keys. These are isolated software tests, not tests performed on production patients/accounts.

Other regressions cover patient isolation, draft privacy, duplicate messages/worker claims, expired lease recovery, stale completion refusal, retained corrections/originals, invalid attribution, unsupported doses, request budgets, full context, stopped medicines, fact replacement, follow-ups, cookie persistence/tampering, local rollback and archived reviews/notes.

API checks use an isolated synthetic local server: anonymous/role/cross-patient denial, CSRF, spoofed forwarded-host denial, inability to choose a clinician role at signup, private non-demo accounts absent from the demo roster, and local logout revocation. They did not log into or alter actual Supabase accounts.

The browser walkthrough uses isolated synthetic state and a mocked provider, separate from the live Gemini checks. It covers login/keyboard entry, natural reply/resume, two corrections and reopening review, submission, patient/clinical separation, all four clinician sections, source inspection, urgency decisions, archived refresh, saved notes, delayed responses during patient switching, and actual mobile drill-down. Overflow checks passed at 1440, 1024, 768, 390 and 320px. Desktop and phone screenshots were inspected: [desktop](clinician-desktop.png), [phone](clinician-mobile.png). This is not a full accessibility audit. The frontend skill's supporting scripts are absent; no formal skill-gate pass is claimed.

Native Chrome inspection ended because the computer-use tool could not verify the current browser URL. No native browser credential bypass was attempted. The later browser QA launched a separate headless browser against the explicitly local synthetic test server and did not inspect the user's browser profile.

## Live AI checks

[live-ai.json](live-ai.json) records three invented fixtures with real Gemini calls. Knee symptoms/explicit negatives and uncertain/stopped medication produced source-attributed outputs. The missing-concern fixture produced a clearly labelled source fallback with no clinical suggestions. All three passed software structure/source-handling checks; **only two were accepted as grounded model output**. An initial missing-concern run failed validation before the fallback improvement; the later result does not establish that the model itself handled it correctly.

Manual inspection confirmed that the knee narrative retained the supplied negatives and the medication narrative retained uncertainty/stopping history. The cough narrative did not retain every supplied negative in its narrative summary, so completeness remains an evaluation gap. Original patient messages remain available to the clinician. Citation validity is not semantic or clinical correctness; the appropriateness of individual diagnoses, tests, medicines and urgency assessments has not been validated by a qualified reviewer. No clinical-performance pass, time saving or benefit over ChatGPT/forms is claimed.

The ten-entry reference library includes clearly labelled adaptations; entries still require clinical review. Reflux/asthma source identities and new NHS source material were checked against [NICE CG184](https://www.nice.org.uk/guidance/cg184/chapter/recommendations), [NICE NG245](https://www.nice.org.uk/guidance/ng245/chapter/recommendations), [NHS knee pain](https://www.nhs.uk/symptoms/knee-pain/), [NHS ibuprofen](https://www.nhs.uk/medicines/ibuprofen-for-adults/) and [NHS sprains/strains](https://www.nhs.uk/conditions/sprains-and-strains/). Historic claims of verified clinical review or an open licence were removed rather than asserted without evidence.

## Historical pre-approval database blocker

Prepared migrations: [additive compatibility](../supabase/migrations/20261201_compatibility.sql) and [backend hardening](../supabase/migrations/20261201_hardening.sql). **Neither was applied.** Automatic approval review rejected the attempted additive migration because it alters shared production tables and updates existing profile rows without explicit approval for that exact remote mutation/blast radius. The rejection was respected; no SQL or alternative route was used to bypass it.

Compatibility adds the React-required metadata while preserving existing identifiers, accounts and auxiliary tables. Hardening installs transactional RPCs and restricts application-table access to the authenticated backend. The older hosted AI Studio backend depends on direct user-token permissions, so its code and server secrets must be coordinated with the hardening rollout. Applying it alone could interrupt that older backend. This task did not deploy or publish either app.

The final read-only project check still showed one profile, zero conversations and no repaired schema-version function. Live Supabase account/patient/clinician write workflows therefore remain unverified. Provider connections are working; migration/rollout approval is the remaining implementation gate. The backend deliberately stops at that gate rather than silently using local JSON persistence.

The PRD's 30-day purge/reset proposal, qualified reviewer access, wider clinical coverage, human/baseline testing and actual-patient readiness remain outside the verified result. AI contribution: Codex performed source analysis, implementation, synthetic test authoring/execution, source checks and memory reconciliation; model-generated clinical drafts remain unvalidated demonstration output.
