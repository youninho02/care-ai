# App Plan — Care-AI

## 1. App Overview

Care-AI prepares a patient-reported account before a scheduled general-practice visit for one main concern. Patients complete an English guided chat, review and correct their account, then hand it to a clinician who checks a source-linked English summary, corrects it and marks it reviewed. Private clinics are the intended buyer; this v1 is a local, single-device classroom prototype using synthetic information only. It does not diagnose, triage, recommend tests or treatment, or establish clinical readiness, translation accuracy or time savings.

Confirmed scope: Codex, ASAP, fixed core questions with limited clarification, English only without a Spain restriction, temporary sessions without accounts/history, guided API setup and the cheapest suitable provider. Clinician access is unconfirmed and is not a completion prerequisite. Numerical limits and engineering choices below are proposed implementation defaults. Sources: [interview](../care-ai-prd-interview-2026-11-29.txt), [demo review](../care-ai-demo-screenshot-review-2026-11-29.txt); rental PRD preserved verbatim (separate historical rental exercise; outside this Care-AI repository).

## 2. Key Components

- Six core topics: main concern, timeline, medication, allergies, relevant history and patient priority. Show one plain-English question at a time, with “I don’t know” and “Prefer not to answer.”
- Fixed question sequence controlled by code; AI extracts patient-reported information and can request at most one factual clarification per topic. Do not repeat answered questions or ask diagnosis-leading questions.
- Patient review of collected answers, uncertainties and missing fields; edit or confirm before clinician handoff. Edits remain attributable to the patient.
- AI summary containing only reported facts, explicit unknowns and clickable original-answer evidence. An assistant question never establishes a patient fact.
- Clinician view with original answers, editable summary and explicit “Mark reviewed.” Keep AI draft, patient corrections and clinician edits distinguishable.
- Reset/delete the temporary case. No additional v1 features; sample fictional briefs are development fixtures, not stored patient profiles.

Landing traceability: “Ready for your review” → clinician correction/status; “meaning in view” → answer-level sources; visible uncertainty → unknown/unanswered states; patient correction → confirmation screen. Multilingual language on the public concept page remains an ambition, not a v1 capability. Updating that page is separate work.

## 3. App Structure

Setup check → synthetic-data acknowledgement → Patient intake → Patient review → Generate summary → Clinician review → Reviewed.

Unanswered/skipped topics proceed with explicit status. Each AI wait disables duplicate submission and offers retry on failure. Patient corrections invalidate the previous summary and reviewed status; regenerate from corrected answers. Clinician edits invalidate reviewed status until explicitly reviewed again. Never silently merge clinician changes into original answers.

A view switch demonstrates the handoff on one device; it is not authentication. Before confirmation, the clinician view shows “Awaiting patient confirmation.” Reset removes the active case and returns to acknowledgement. Starting another case warns before discarding the current one.

## 4. User Interface

Use [Care-AI DESIGN.md](../../care-ai-landing/DESIGN.md): mist/mint surfaces, teal actions, system sans-serif and serif source quotations. Preserve the published landing page; create the working app separately in `care-ai-app/`.

Patient intake: brand and synthetic-demo label above a narrow chat column; fixed-topic progress such as “Medication · 3 of 6”; message transcript, labelled answer box, submit, unknown/skip controls and reset. No fabricated completion percentages.

Patient review: six editable answer groups with uncertainty labels, supporting original text and “Confirm and prepare summary.” Explain that fictional text will be sent to an external AI provider.

Clinician review: structured summary left, selected source answer right on desktop; stack on phones. Fields include concern, timeline, medication, allergies, history and patient priority. Show missing/conflicting information separately, then correction controls and draft/reviewed status. Reviewed means a demo user reviewed it, not clinical approval.

Show inline errors and accessible loading/status messages. Provide keyboard access, reduced motion, readable body text, ≥44px controls and layouts at 320–1440px. Keep muted display colors confined to large headings as documented.

## 5. Backend Requirements

Use Node.js with a same-origin HTTP backend bound to `127.0.0.1`. Serve static frontend files and session/answer/summary/review/reset routes. Backend protects the key, controls question order, validates model output and verifies source references. Reject unexpected Host/Origin, oversized requests and concurrent duplicate actions; render model text without HTML execution.

No database or files containing patient-like content. In-memory entities:
- Session: random ID, stage, active topic, clarification counts, timestamps, acknowledgement and confirmation revision.
- Answer: ID, topic, original text, current patient-corrected text, revision and known/unknown/unanswered/declined status.
- Summary: answer revision, six fields with answer IDs and exact evidence excerpts, missing/conflicting items, AI draft and clinician-edited version, reviewed flag.

Each field references this session’s patient answers or is marked unknown. Verify excerpts against the referenced answer revision. Preserve negations and uncertain medication strings; reject invalid attribution. Question text is never eligible evidence. Do not guess which conflicting answer is true.

Keep browser access tokens in page memory, not localStorage/sessionStorage. Clear deletes the server case; restart clears all cases; idle cases expire after 30 minutes. Reload loses access rather than offering history. Keep storage behind a small adapter for possible later work, without implementing persistence now.

No content/key logs or analytics. Explain that app deletion does not establish provider deletion. Never accept real patient information. Missing credentials, refusal, malformed output, quota exhaustion or a 30-second timeout must produce an actionable error without invented results.

## 6. APIs and Libraries

Recommend Gemini Developer API’s eligible free tier as the first low-cost candidate, subject to account eligibility and fidelity tests. Use the official `@google/genai` SDK and JSON-schema output with `zod` validation; plain HTML/CSS/JavaScript and Node suffice. Verify an active free-tier text model and set `GEMINI_MODEL` before implementation; do not assume a classmate’s project is free. [Pricing](https://aistudio.google.com/docs/pricing), [setup](https://aistudio.google.com/docs/get-started), [keys](https://aistudio.google.com/docs/api-key) and [structured output](https://aistudio.google.com/docs/structured-output) checked 29 November 2026.

Guide Younes through a dedicated project, eligibility/quota check and a local ignored `GEMINI_API_KEY` environment file. Never request the key in chat. Verify the project is on its free tier; no billing activation, paid fallback or purchase is authorized. Stop on quota exhaustion. Document provider data-use terms and external transmission; synthetic-only does not mean offline or zero retention.

Limit each answer to 2,000 characters, the session to 12,000, and model output to bounded schemas. Allow at most 12 answer-processing calls plus one summary call; user-requested regeneration remains within a 20-call session ceiling. Disable SDK automatic retries and tools; show actual usage when available. Do not claim suitability until tests pass.

## 7. Testing Strategy

Use Node unit tests for sequencing, clarification limits, skip/unknown states, schemas, exact evidence matching, revision invalidation and expiry/reset. Mock API failure, refusal, malformed output, quota limits, prompt injection and repeated clicks. Exercise the full patient-to-clinician flow with browser tests and one live synthetic smoke test after setup.

Prepare 12 synthetic cases covering uncertain doses/names, negations, skipped allergies, corrections, contradictions, brief numeric answers and requests for diagnosis. Require zero invented medication/allergy facts, zero clinical recommendations, 100% valid source references and no repeat clarification after a clear numeric answer. Record failures and block completion until resolved on the fixed suite; this does not prove clinical safety.

Compare the same fictional evidence with a structured form/template and a strong ordinary-ChatGPT prompt. Record missing/added facts, correction count, task completion, latency and total preparation/review effort. Target three available non-clinical testers completing intake, correction and review without assistance; log availability honestly. No clinician benefit, clinical usefulness or time-saving claim follows from these tests; qualified feedback remains a separate unconfirmed validation need.

## 8. Platform-Specific Considerations

Codex follows applicable AGENTS.md, this PRD and Care-AI’s DESIGN.md. Lock dependency versions, use the existing browser-test runtime and document one-command Windows startup plus API troubleshooting. Keep demo screenshots as workflow references; do not copy their diagnoses, treatment, inferred history, login or profile features. Local API processing still requires internet. No app deployment or public landing-page changes are authorized by this plan.

## 9. Out of Scope for v1

- Real patient data, clinical use, diagnosis, triage, investigations, prescribing and treatment advice.
- Translation, multiple languages, voice, images, files and EHR integration.
- Accounts, saved sessions, longitudinal profiles, prescription notes, databases and cross-device handoff.
- Fully adaptive interviews, autonomous agents, browsing, RAG and fine-tuning.
- Payments, paid-model fallback, public app deployment and performance/compliance claims.

## 10. Definition of Done

- Local startup guides API setup without exposing a key or silently enabling charges.
- One synthetic case completes bounded English intake, patient correction and confirmed handoff.
- Every factual summary field traces to the correct patient-answer revision; unknowns and conflicts remain explicit.
- Clinician correction and reviewed status work; patient/clinician edits invalidate stale outputs/status correctly.
- Reset, expiry, retries, quota failures, keyboard use and phone layout pass documented checks.
- The fixed synthetic suite meets its stated gates; baseline results and any unavailable usability tests are disclosed.
- README records setup, limitations, model/prompt versions, usage and AI contribution: Codex drafted this plan from Younes’s interview, landing claims, screenshot reference and cited provider documentation. No app implementation or clinical validation is claimed by this PRD.
