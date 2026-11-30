# App Plan — Care-AI

## 1. App Overview

Care-AI is a functioning, persistent role-play clinic demonstration: group members use separate patient accounts and one shared clinician account. Patients have natural English conversations before a scheduled GP visit, confirm their account and return for follow-ups. The clinician switches patients/sessions, reviews evidence-linked summaries and clinical suggestions, records decisions and notes, and confirms facts for later conversations. Cases are invented; real-patient deployment and clinical reliability are not established.

Confirmed: Codex; friend's [repository](https://github.com/Moad-S/Assisted-Consultation) as foundation; saved history; four recommendation sections; curated references; no prominent disclaimer banners. This supersedes the narrow first-version workflow, archived in [v1](information/care-ai-v1-archive-2026-11-30/PRD.md). [Interview](information/care-ai-fuller-prd-interview-2026-11-30.md), [source review](output/care-ai-reference-repo-review-2026-11-30.md). Engineering defaults below are implementation choices unless separately identified. Implementation authorised by Younes on 30 November 2026; build in care-ai-full/.

## 2. Key Components

- Persistent conversational intake: relevant follow-ups, visible transcript, honest waiting/stream states and no visible six-question sequence. Track concern, timeline, medicines, allergies, history and priority behind the conversation; do not repeat answered questions.
- Patient history: resume unfinished drafts; submitted transcripts remain read-only. Follow-ups create linked new conversations.
- Patient confirmation/correction before submission; preserve original messages and attributable revisions.
- Clinician workspace: patient/session selection; Conversation, Summary, Clinical support, Notes and Profile tabs.
- Four suggestion sections: differential diagnoses, investigations, medication considerations and urgency assessment. Show supporting patient messages, applicable reference passages, missing information and uncertainty. Each section must offer grounded suggestions or specific review guidance with next steps; never show a generic empty-section card or force diagnoses/tests.
- Accept/edit/reject suggestions individually; reviewing a suggestion does not confirm a diagnosis, medication or order.
- Follow-up memory uses confirmed facts with source/date and change confirmation; prior suggestions remain separate.

## 3. App Structure

Login → patient history → new/resumed conversation → patient review → submit → read-only conversation/status. Follow-up starts a new session linked to its predecessor.

Clinician login → authorised patients → selected patient's submitted sessions → workspace tabs → evidence check, corrections and suggestion decisions → mark reviewed. Drafts stay patient-private. Facts require a separate explicit confirmation before reuse.

Lifecycle: draft → submitted → processing → ready → reviewed; generation failure is a separate visible job state with manual retry. Capture input revisions; reject stale results. Changing a clinician assessment creates a revision and requires review again without changing the submitted transcript.

## 4. User Interface

Apply [application DESIGN.md](care-ai-app/DESIGN.md), retaining the landing identity. Login is a compact labelled form with discreet Demo identification and brief onboarding, not recurring warning banners.

Patient: history sidebar, conversation title/date, full message stream and anchored multiline composer. Show saved/sending/replying/failed states, resume and review actions. Completed sessions show a read-only transcript and Start follow-up.

Clinician: patient list, selected patient's session list and main tabbed workspace. Keep patient/session identity visible. Summary is readable narrative with clickable evidence. Clinical support separates reported facts from suggestions; a drawer shows patient quotations and retrieved passages. Notes and dated profile facts distinguish patient confirmation, clinician confirmation and AI extraction. On phones use accessible drill-down navigation. Unsaved changes require protection.

## 5. Backend Requirements

Adapt repository React/Vite and Node/Express with PostgreSQL; replace Care-AI's temporary in-memory hosting. Proposed access: pre-provisioned demo accounts, no public doctor signup. Use opaque server sessions with Secure/HttpOnly/SameSite cookies, CSRF/origin checks, strong secret requirements, expiry, logout and login throttling. A shared clinician login identifies the account, not the individual group member.

Entities: users; clinic/memberships; patient assignments; auth sessions; conversations(parent, status, revision); messages(sender, timestamp, client-request ID); patient amendments; versioned summaries; suggestions(type, evidence, reference IDs, decision); clinician notes; confirmed facts(value, status, source/date); generation jobs; reference documents/chunks; audit events. Enforce ownership/assignment on every read/write, including notes and evidence. Use transactions, constraints, indexes and migrations.

Use one idempotent message pipeline: store each message once; pass it to Gemini once; select recent context plus confirmed history. Protect rapid patient/session switching from stale responses. Use one typed profile pipeline; never union outdated/stopped medicines into current facts. Track generation durably with deduplication, input versions and recoverable jobs rather than untracked background callbacks.

Persist across reloads/restarts. Proposed retention: 30 days after conversation activity; provide confirmed deletion/reset and purge dependent records/jobs. Minimise identities sent to Gemini. No secrets, message bodies or health-like content in logs.

## 6. APIs and Libraries

Use existing Gemini credentials exclusively on the backend and the official `@google/genai` SDK with Zod-validated schemas, timeouts and manual retries. Proposed caps: 2,000 characters/message, 30 patient turns/session and 40 model attempts/session. Verify current model eligibility and hosted quotas before implementation. No paid fallback or billing activation.

Curate a small versioned library of appropriately reusable, authoritative references for documented GP demonstration coverage. Store publisher, title, URL, version/date, section, exact passage and review status. Retrieve relevant passages before suggestion generation; PostgreSQL text search is the proposed initial approach, without requiring paid embeddings/File Search. Models return allowed evidence/chunk IDs; the backend constructs links and validates excerpts. Missing coverage must yield actionable, explicitly labelled review guidance with source limitations. Citation existence does not prove clinical correctness.

Reuse React Router, accessible sanitised Markdown and relational session patterns. Streaming is a proposed enhancement where supported: no artificial typing delays, partial replies never count as completed messages, and clinical suggestions appear only after validation.

## 7. Testing Strategy

Test access denial across patients/clinics, roles and notes; cookies/CSRF; single-message delivery; recent-context retention beyond 40 messages; idempotent retries; concurrency; immutable submissions; follow-up memory; confirmation provenance; stale-response/job rejection; retention/deletion; and provider/quota failures.

Use at least 12 invented fixtures covering negations, uncertain medication names/amounts, contradictions, changed/stopped medicines, missing evidence, unsupported scenarios and prompt injection. Require valid message/reference attribution throughout, no unsupported medication/allergy facts, and no suggestion silently promoted into a fact or order. Check all four sections, including abstention.

Browser acceptance covers independent patient histories, reload/resume, patient correction/submission, clinician switching and source review, accept/edit/reject, reviewed-status invalidation, keyboard use and 320–1440px layouts. Compare against form and same-evidence ChatGPT baselines; record actual results. Group testing cannot establish clinical benefit.

## 8. Platform-Specific Considerations

Codex starts from repository commit `aa2f0a1`, preserves applicable licence notices and resolves provenance before incorporation. Keep one runtime schema, not both repository SQL variants. Use current Care-AI's backend secret handling, budgets and attribution checks where appropriate.

Keep the existing Netlify site/announcement; adapt the hosted backend and verify managed PostgreSQL free-tier suitability before provisioning. Pause any step requiring payment. Test durable job recovery across hosting restarts. No self-pings. Local settings remain ignored. Implementation, database provisioning and deployment are outside this documentation request.

## 9. Out of Scope for v1

- Real patient data/use, validated clinical effectiveness or compliance claims.
- Autonomous diagnosis, prescriptions, orders, automatic treatment or patient-facing clinical recommendations.
- Reopening submitted patient transcripts or silently rewriting prior reviews.
- Voice/video/files, EHR integration, payments, public clinician registration and multilingual output; retain English initially.
- Large unrestricted medical knowledge base, unsupported citations and presumed clinician-testing access.

## 10. Definition of Done

- Group patient accounts retain isolated histories; the shared clinician sees only assigned demo patients.
- Natural chat resumes after reload, avoids repeated facts and preserves submitted transcripts; follow-ups use only eligible history.
- Patient corrections, source-linked narrative summaries and all four reviewable recommendation sections work, with grounded abstention.
- Clinician decisions, notes and confirmed facts remain attributable and distinct; edits invalidate review appropriately.
- Generation survives/reports hosting interruptions; stale/duplicate outputs cannot overwrite current work.
- Permission, evidence, failure and responsive checks pass; actual baseline/usability results and unavailable clinical validation are disclosed.
- README records setup, source coverage, limits, retention, model/prompt/reference versions and AI contributions. This PRD claims no new implementation or tests.

Implementation refinement, 30 November 2026: [complete clinical review sections](docs/CLINICAL_REVIEW.md) documents section guidance and an audited, clinician-only refresh for saved visits.
