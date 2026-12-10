# Care-AI Ops and Feedback Loop

10 December 2026. **Local implementation complete; production activation pending.** Branch `automation-feedback-loop`. Frozen application release remains `6b192a5fbcff358771dc87ac` (runtime `1f3e09f`), with local main at `eb08297` before this task. No Netlify deployment or app-code changes.

## Design and events

```text
Existing authorized app update (unchanged React/Express)
  → conversations status/review_state AFTER UPDATE trigger
  → private Vault destination + explicit contact-only JSON
  → pg_net async queue + private event_log request ID
  → Make validation/dedup/router (Claude builds; NOT yet verified)
  → fixed demo-inbox notifications / prefilled feedback link
Google feedback form → one future-response trigger → Gemini classification
  → deterministic explicit-answer normalization → CRM Insights / fixed-inbox thanks
```

| Actual transition | Event |
|---|---|
| status draft → submitted | intake_submitted |
| review_state changes to needs_review | summary_ready |
| review_state changes to reviewed | clinician_reviewed |
| review_state changes to failed | processing_failed |

IS DISTINCT FROM guards unchanged updates. Simultaneous applicable transitions emit separate unique events once each. Re-entering needs_review after a later state is a new event; edits that leave needs_review unchanged do not send a new ready notification. No historical backfill and no insert trigger. SQL migration reapplication preserves records and avoids duplicate triggers.

Files: [migration](../supabase/migrations/20261210_automation_webhook.sql), [direct synthetic sender](../scripts/send-automation-test-event.ts), [admin pg_net probe](../scripts/automation-pgnet-probe.sql), [tests](../tests/automation-webhook.test.ts), [Claude build guide](MAKE-BUILD-GUIDE.md).

## Payload and privacy

Exactly 13 keys: `event`, `event_id`, `occurred_at`, `conversation_id`, `case_code`, `patient_first_name`, `patient_email`, `clinician_name`, `clinician_email`, `submitted_at`, `reviewed_at`, `app_url`. app_url is always `https://care-ai-react.netlify.app`. Names prefer nonempty full_name with name fallback; only the patient's first word is sent. Assigned clinician is looked up by conversation assignment; absent/missing clinician yields nulls rather than a failed update.

No title, symptoms, messages, transcript, summary, review items, clinical outputs, medication/allergy/history, age/sex or NHS identifiers are serialized. No whole-row serialization. This prevents exporting clinical content through convenient raw record payloads. **Names, emails, IDs, care-related events and timestamps still identify people/workflows; this is not anonymous or suitable for real patient data without further assessment.** Synthetic demo use only. Profiles could themselves contain inappropriate user-entered content; contact fields are not a general medical-content scrubber.

Vault is preferred; its value is provisioned separately by an administrator, not embedded in migration/history. If Vault is absent, migration creates private automation.settings with RLS and no PUBLIC/anon/authenticated access; this fallback is not Vault encryption. Vault read errors fail the event safely rather than downgrade into a less-protected secret store. No credentials were changed or stored this task.

automation schema access, table privileges and trigger-function execute are revoked from PUBLIC/anon/authenticated. RLS is enabled on event_log/settings, without browser policies. SECURITY DEFINER is necessary to read the private destination and enqueue/write logs from existing authorized app updates; fixed pg_catalog,pg_temp search_path and qualified references prevent object shadowing. It is not a public caller-controlled HTTP sender. Administrator access remains privileged. No API-exposed table stores the destination.

event_log stores only `id,event,conversation_id,case_code,request_id,outcome,created_at`. id equals payload event_id. Contact/payload/URL/raw provider errors are not copied into it. pg_net itself transiently stores request URL/body while queued, and Make retains executions according to its settings; those are additional privileged stores to protect. No response body/headers/raw error_msg should be copied to evidence.

Each event uses an exception subtransaction. Failed enqueue or failed success-log insert rolls back that event's queue entry, tries a generic failed log, then returns. Logging failure is itself caught; no SQLERRM notices. Another simultaneous event may still proceed. Async HTTP worker starts after commit, so remote failure cannot roll back that committed conversation. This does not promise immunity from database outage, process termination, resource exhaustion or all transaction cancellation conditions; local trigger work still consumes time/locks. Async queueing is best effort, not guaranteed or exactly-once delivery. No delivery retry/retention deletion schedule was activated. Make dedup has partial-send/crash limitations; see build guide.

## Verified local checks

Full suite: **141 tests passed, zero failed, zero skipped** (126 existing + 15 new). Saved [test output](automation-checks.txt). TypeScript `--noEmit` passed. Vite production build passed. Existing 43 allowlisted runtime source hashes still match REAL-TITLE-RELEASE-SOURCE.json; no src/, server/, server.ts or netlify/ changes. Build outputs remain ignored/unpublished.

Commands run from care-ai-react with the bundled Node executable:
```text
node --import tsx --test tests/*.test.ts
node node_modules/typescript/bin/tsc --noEmit
node node_modules/vite/bin/vite.js build
```

PGlite uses net/Vault test doubles; only the unavailable pg_net extension installation line is omitted. The actual SQL function, privileges, trigger and fallback DDL execute unchanged. Tests cover each transition/13-key schema/forbidden canary data/contact lookup; simultaneous and unchanged/unrelated updates; null/missing clinician; missing URL; queue error; log error; fallback permissions/RLS; idempotent migration; sender safety interlock, timeouts/no retries/redacted reporting; and gated admin probes without any conversation changes. HTTP stubs return simulated 200/503 or throw; these are **not Make responses**. No real Gemini, webhook or production conversation was exercised.

## Google Form and CRM work completed

Updated the existing public form in its browser editor, preserving the original five questions and four responses. Added four optional questions plus the privacy notice and GP self-report description. Numeric time validation visibly saved as Number ≥ 0; Required off. No form response was submitted. Role options Patient/GP/Clinic owner and fidelity options Yes/Partly/No verified.

Actual prefill IDs: Case code `entry.762637732`; I am `entry.431209672`. Obtained through Google Get link/rendered input names. Generated Patient link and independently opened GP link; GP selected and RP-TEST1 populated. Summary match is `entry.1328399895`; minutes `entry.1106439294`. Editable prefill does not authenticate role/case attribution. All original links and exact templates are in [MAKE-BUILD-GUIDE.md](MAKE-BUILD-GUIDE.md).

CRM inspection: Sheet1 contains the five old headers; no Insights tab exists yet. The form offers Link to Sheets (no native linked response destination). New Make design uses Forms future responses directly, if that connector exists; otherwise a new native raw-response tab, not duplicate Sheet1 ingestion. Claude must verify module/model availability and coordinate old Zap email cutover before any form test. No existing Make/Zapier workflow or spreadsheet content was changed.

## Production readiness and result — BLOCKED, no writes performed

Supabase MCP confirmed project **Care AI**, `tmgecscwlgfedtqxbihp`, ACTIVE_HEALTHY, PostgreSQL 17, region eu-west-1. Read-only schema inspection matched the required conversation/profile columns. Read-only readiness returned:

```json
{"vault_available":true,"pg_net_installed":false,"webhook_secret_exists":false,"automation_schema_exists":false,"automation_trigger_exists":false}
```

The original URL was the placeholder MAKE_WEBHOOK_URL. No valid webhook setting exists in the process environment or the inspected local env files; no Vault secret make_webhook_url exists. Safe Make recipient/test routing has not been confirmed by Claude. Per the activation gates, **migration not applied**, **Vault not provisioned**, **zero direct requests**, **zero pg_net requests**, **no production event_log rows available (table not installed)**, **Make HTTP status unverified**, **no downstream emails/Insights verified**, **main not merged**. Do not interpret absence of installed table as a successful empty-event test.

Security-advisor baseline (read-only): 12 existing RLS/no-policy informational findings, public/ authenticated execute warnings for existing is_assigned_clinician and rls_auto_enable functions, and disabled leaked-password protection. No automation objects exist yet, and no existing settings were changed. These are pre-existing findings, not new automation regressions or a clean-security certification. References: https://supabase.com/docs/guides/database/database-linter?lint=0028_anon_security_definer_function_executable ; https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable ; https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection . Review separately; do not make out-of-scope auth changes to clear warnings.

## Activation runbook — only after prerequisites

1. Claude supplies the new Make scenario URL and confirms fixed demo inbox, no CC/BCC, RP-TEST1 TEST-only routing, dedup and old Zap coordination. The destination itself belongs in an ignored env file for the direct sender or Vault UI, never chat output/committed artifacts.
2. Reconfirm current project and schema. Apply the committed SQL with Supabase apply_migration only after local checks remain green. Recheck automation is not an exposed API schema, grants/RLS, function search_path/execute permissions and trigger count. Run security advisors and distinguish existing findings.
3. Use Supabase Vault admin UI to **create**, not overwrite, secret `make_webhook_url`, with the actual receiver URL. Inspect name/existence only. Do not paste the value into migration SQL. If already present, preserve and reconcile destination ownership before proceeding. Vault unavailable: use a parameterized admin client to insert name/value into private automation.settings; do not interpolate or log it, or use an exposed RPC. No service credentials go into browser code.
4. After safe routing confirmation, inject `MAKE_WEBHOOK_URL` and `AUTOMATION_DEMO_ROUTING_CONFIRMED=true` into the local sender process, then run `node --import tsx scripts/send-automation-test-event.ts` **once**. Four direct samples total. It reports only event/event_id/status, expects HTTP 200, times out after 10s and does not retry/follow redirects. Do not rerun without counting duplicates.
5. Separate administrator pg_net test: one transaction, `select set_config('automation.demo_routing_confirmed','true',true);` followed by [automation-pgnet-probe.sql](../scripts/automation-pgnet-probe.sql), then commit. Four additional RP-TEST1 events, no conversation/profile updates or inserts. No persistent privileged probe function. This exercises queue/Vault/logging, not the actual conversation trigger; trigger transitions were proved locally.
6. Wait for worker completion, query only safe columns below. pg_net responses are transient (documented default six-hour retention), so inspect promptly. Queued request IDs alone do not prove delivery. Record exact event IDs/request IDs/status codes and timed_out values, no raw response text. Investigate failures without echoing secrets.
```sql
select e.id,e.event,e.conversation_id,e.case_code,e.request_id,e.outcome,e.created_at,
       r.status_code,r.timed_out
from automation.event_log e
left join net._http_response r on r.id=e.request_id
where e.case_code='RP-TEST1'
order by e.created_at desc limit 4;
```
7. Four direct fetch calls cannot appear in net._http_response or event_log. Four pg_net probes should correlate there. Eight new synthetic events total before any separately counted dedup probe. Direct and queued probes use fresh event IDs. No real conversations are touched.
8. Claude verifies Make run IDs and TEST-only outcomes, then synthetic form feedback → Insights/thanks/negative alert/null preservation, with all mail to the fixed inbox. HTTP 200 only means endpoint acceptance; verify downstream separately. No claimed GP time savings.
9. Update this report with real safe rows/statuses. Only after all required integration checks pass, merge the feature branch into main and push, without a Netlify deploy. Until then push only the feature branch.

## Thirty-second presentation script

“Care-AI can emit a contact-only case event when intake is submitted or reviewed. The database queues it asynchronously so remote webhook failures do not roll back the saved case. Make routes demo notifications to one inbox and links to this feedback form. Explicit fidelity answers and GP time estimates are kept separate from AI sentiment classification. These are self-reports, not validated clinical benefits.”

**Today, add:** “The database implementation is locally tested; production connection is awaiting the secret webhook and confirmed Make routing.” Do not present the diagram as an active integration until the runbook is verified. Once activated, show a synthetic event ID, a correlated response status and a TEST-only Make run. Optional digest remains OFF; proposed Monday 09:00 Europe/Oslo requires separate activation/reporting.

## Rollback / disable

No production changes were made, so no database rollback is currently needed. After future installation, an administrator can stop new emissions without deleting evidence:
```sql
alter table public.conversations disable trigger care_ai_automation_events;
```
Disable the new Make scenario separately to prevent pending/queued deliveries causing actions. Disabling the trigger does not recall already accepted requests or emails. Do not purge shared pg_net queues, reset credentials or delete conversations. Retain private logs for review. Re-enable only deliberately with `alter table public.conversations enable trigger care_ai_automation_events;`.

The migration's commented cleanup block drops only this trigger/function; optional event_log deletion is destructive and requires separate explicit approval/log-retention decision. Preserve Vault secret, fallback settings, private schema and shared extensions. Google Form changes are additive; preserve questions/responses rather than delete during rollback. New Make scenarios remain Claude's responsibility; existing class exercises untouched.

## Sources and AI-use record

Codex implemented the migration/sender/tests and wrote the handoff from the user's brief; PGlite stubbed network/Vault, no medical/provider validation implied. Google UI used only for authorized form edits/prefill generation and reading CRM headers. Supabase tools only inspected metadata/advisors; no hosted data mutation. Current documentation consulted: [pg_net](https://supabase.com/docs/guides/database/extensions/pg_net.md), [Vault](https://supabase.com/docs/guides/database/vault.md), [changelog](https://supabase.com/changelog.md). No relevant pg_net/Vault breaking change was identified in the recent changelog entries examined.
