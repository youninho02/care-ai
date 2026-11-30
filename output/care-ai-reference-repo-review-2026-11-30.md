# Assisted-Consultation repository review for Care-AI

Reviewed 30 November 2026. Repository: https://github.com/Moad-S/Assisted-Consultation . Snapshot: `aa2f0a1b7010ba824ecccfff9bac8b356fa950ff`. Local, unchanged review copy: `tmp/assisted-consultation-review/`.

Scope: static inspection of tracked application source, schemas, manifests, README and licence. Dependencies were not installed; repository code was not executed; no database or AI service was contacted. No Care-AI application code, PRD, design or deployment was changed. Findings describe source behaviour and plausible failure modes, not reproduced runtime defects or a comprehensive security/clinical audit.

## Overall recommendation

This repository is structurally much closer to Younes's desired fuller demo than the first Care-AI prototype. Use it as the proposed foundation for the next version, with selective reuse and substantial refactoring of permissions, conversation state, background processing and AI outputs. Preserve Care-AI's existing visual identity, secure provider configuration, source attribution, patient correction and clinician review/versioning concepts. Do not deploy this repository unchanged or assume that its generated clinical suggestions are validated.

The source supports a React patient chat, PostgreSQL session/message history, patient and doctor accounts, a doctor patient/session dashboard, Markdown summaries with clinical suggestions, clinician notes, extracted longitudinal profiles and English/Spanish localisation. Those features are implemented in routes/components, not merely screenshots. Their runtime quality has not been established by this review.

## Live chat

`client/src/pages/patienthome.jsx` implements message bubbles, automatic scrolling, a busy indicator, new/end/resume controls and separate requests to save a patient message and obtain an AI response. `server/routes/ai.js` loads message history and a stored patient profile, then asks Gemini for a context-dependent reply. This can provide the conversational experience Younes wants. It uses complete-response HTTP requests, not token streaming, WebSockets or server-sent events. The doctor workspace refreshes data when selecting records, not continuously as messages arrive.

Important improvements:

- **Context duplication and truncation:** patienthome.jsx:161–182 saves the patient message before requesting the AI reply. ai.js:249–265 loads saved history, including that latest message when it falls within the selected range; ai.js:338–342 sends the same user text again. In ordinary shorter conversations the newest input is therefore supplied twice. The history query orders ascending and limits to 40, retaining the earliest 40 messages rather than the newest 40 in longer chats. Use one idempotent send endpoint and a deliberate recent-context/summary strategy.
- **Completion is a text heuristic:** ai.js:17–47 and 349 detect a closing sentence and the absence of a question mark. Use structured completion state plus patient confirmation instead of treating particular wording as a control command.
- **Conversation memory needs review status:** an automatically extracted profile is inserted as system context. Unverified or outdated profile entries can influence future questions. Distinguish patient-reported, AI-extracted and clinician-confirmed facts, with dates, sources and explicit change confirmation.
- **Advice filtering is not a reliable boundary:** ai.js:179–223 removes some advice using keyword/line matching. This cannot establish that every remaining response follows the intended behaviour. Use bounded structured response types and representative evaluations.
- Add streaming if desired, clear waiting/retry states, cancellation and duplicate-request protection. Streaming improves perceived responsiveness; it does not itself improve reasoning or eliminate repeated questions.

## Saved sessions and history

`server/init.sql` defines users, patients, doctors, sessions, messages, a JSON patient profile and one note per session. Patient routes check session ownership. History, active-session lookup and resume are implemented; messages and sessions can survive browser/server restarts because they are in PostgreSQL. The patient UI requests the most recent 20 sessions and has no full-history pagination/search.

Reusing the patient/session/message relationships is sensible. Improve the lifecycle:

- Resuming an ended session sets it active again without clearing/versioning its previous `summary_md` or `summary_at` (patient.js:292–325). A clinician can therefore be shown an earlier summary until replacement succeeds. Prefer completed-session read-only viewing plus a new follow-up, or explicitly version reopened sessions and invalidate dependent outputs.
- New/resumed-session changes are not wrapped in a transaction and the active schema has no partial unique index enforcing one active session per patient. Concurrent requests can create inconsistent active states.
- `patient_active_session_id` is one browser-wide localStorage key, not scoped by user; logout clears auth but not this key. Backend ownership checks mitigate data retrieval, but stale session restoration can still confuse the UI. Use account-scoped state and clear it on logout.
- Add explicit draft/submitted/processing/ready/reviewed/failed states, pagination, deletion/retention controls and a clear restart/recovery policy.

## Clinician workspace

`client/src/pages/doctorhome.jsx` implements patient switching, session lists and tabs for messages, summary, notes and profile. Its structure is directly useful. Keep patient/session identity visible while navigating, add search/filtering, show summary generation status and retain Care-AI's source links and reviewed status.

`openPatient` and `openSession` (doctorhome.jsx:122–196) launch asynchronous requests without cancellation or a selected-ID guard before applying results. Rapid switching can allow a slower response for an earlier selection to populate the current workspace. This is a source-level race risk, not a reproduced incident. Add AbortController/request identity checks and tests that deliberately return requests out of order. Prevent saving notes against an ambiguous selection.

## Clinician recommendations

The recommendation feature is real code: `server/ai/summarizer.js:7–70` prompts Gemini to produce a patient summary, three ranked differential diagnoses, investigations, medication considerations and a triage flag. The result is saved as one Markdown summary and displayed in the doctor's Summary tab. It is not a separate retrieval-backed clinical engine. I found no guideline retrieval, reference verification, calibrated likelihoods, deterministic medication interaction checking or clinician accept/reject tracking for individual suggestions.

Do reuse the product idea and section organisation. Redesign the implementation:

- Separate the factual summary from clinical hypotheses and proposed actions, both in the data model and UI.
- Let the model return insufficient information or fewer suggestions. The current prompt forces three diagnoses and strongly encourages blood work even when evidence is incomplete; those prompt requirements should not be carried over unchanged.
- Link supporting patient statements to messages. Link external clinical assertions to reviewed, versioned references where supported; a source mention alone is not proof a suggestion follows it.
- Show missing information and uncertainty. Keep suggestions clinician-only, with accept/edit/reject and an attributable decision record. Do not automatically convert suggestions into diagnoses, orders, prescriptions or permanent patient facts.
- Evaluate clinical suggestions independently from chat fluency and summarisation. This review neither prohibits that product direction nor establishes its clinical or regulatory readiness.

## Profile and background-processing defects to address

Ending one session starts `summarizeSession` and `upsertProfileFromSession` concurrently via `setImmediate` (patient.js:195–208). The summarizer itself also extracts and upserts a profile (summarizer.js:419–424). Thus two independent extraction paths, with different schemas and merge rules, write the same profile. One uses keys such as `current_medications`; another uses `medications`, which is the key the future chat and doctor UI read. Fields can disagree, overwrite each other or become unused depending on completion order.

The summarizer's merge unions medication/allergy/condition lists. It lacks per-fact validity dates and a structured current/stopped/resolved model. Doctor-note profile updates introduce a third merging path. Repeated inference and cumulative union can preserve stale or conflicting information. Use one typed profile pipeline, original evidence, per-fact source/date/status, clinician confirmation and transactional/versioned updates.

The transcript is passed to extraction/summary models with speaker labels, but code does not enforce patient-only supporting evidence or validate quotes. A model can confuse an assistant question with a patient fact; the earlier screenshots demonstrated a related output concern, although this review does not prove its runtime cause.

Untracked `setImmediate` work can be lost on restart/hosting shutdown. There is no durable queued job, visible processing failure/retry state or transcript-revision check before a generated summary is saved. Replace it with a tracked, idempotent generation job and discard stale outputs. Ending a session can currently trigger roughly three model calls: summary plus two profile extractions, before any clinician-note extraction. Consolidation also reduces quota use.

## Access and security findings

The largest reuse blocker is access control. Public signup accepts the `doctor` role (`server/routes/auth.js:16–28`). Doctor routes require that role but do not check a clinic membership, patient assignment or care-team relationship. The patient list query returns all patients; session/profile/note endpoints accept arbitrary record IDs (`doctor.js:672–838`). A self-registered doctor can therefore access the application's patient population under the current route logic. Fix this before a shared multi-user demo contains anything beyond deliberately public fictional records.

Other changes: remove the default JWT signing secret and fail startup when a secret is absent; replace browser localStorage auth tokens with an appropriate secure session design; restrict origins; validate inputs; add rate/cost limits; minimise demographic/contact data sent to Gemini; avoid sensitive logging; and add automated permission, session and AI-failure tests. No tracked automated application test suite was found. Positive foundations include backend-only Gemini configuration, parameterised SQL, bcrypt password hashes, patient-side ownership checks and sanitised Markdown rendering. These do not replace patient-level doctor authorisation.

## Additional reusable assets and integration considerations

- The English/Spanish i18next structure and language toggle can be reused later. Present output language follows patient account language in summarisation, not an independently selected clinician reading language. This does not establish bilingual clinical fidelity.
- Keep the database concept, but choose one schema. `medical ai/schema.sql` describes a different, broader encounter/order/suggestion model; the runtime routes and README use `server/init.sql`. The broader SQL file is not evidence that those features are wired up. Introduce versioned migrations rather than combining both schemas.
- Use Care-AI's existing Gemini adapter and explicit limits as the starting point for provider modernisation, after testing a conversational response schema. Do not copy the repository's default model assumption unchanged.
- `server/serve.js` listens on a hard-coded port; host deployment needs a proper Netlify server entry and managed database configuration. Care-AI's present in-memory hosting cannot supply persistent accounts/history unchanged.
- `LICENSE.txt` contains an MIT licence notice, with an apparently inherited template copyright; package metadata also says ISC. Preserve applicable notices and confirm the friend's intended code licence/rights before substantial incorporation. Public access and permission to use an idea are not a complete provenance review.

## Proposed next version, subject to agreement

Use the friend's React patient/clinician workspace and relational session model as the architectural starting point. Retain Care-AI's visual identity and evidence/review controls. The intended demonstrable workflow would be: patient login → natural chat with durable messages → saved/resumable draft → patient confirmation → tracked summary/clinical-support generation → authorised clinician selects patient/session → checks evidence and suggestions → edits/records decisions → reviews → returns to history.

Before building, revise the PRD and application design to cover these workflows, permissions and completion criteria. Persistent fictional classroom use versus real patient deployment remains unresolved. No timeline, cost, clinical performance or percentage of reusable code is asserted from static inspection alone.
