# Fuller Care-AI planning interview

30 November 2026. Planning only; no building or deployment.

Confirmed by Younes: use https://github.com/Moad-S/Assisted-Consultation as the foundation, revise PRD and application design for the fuller experience and recommended repository fixes, and interview one question at a time. Previously confirmed platform: Codex. Preserve the existing Care-AI identity. Repository review: `output/care-ai-reference-repo-review-2026-11-30.md`.

The intended experience includes a natural patient chat, saved sessions/history, clinician patient/session switching, source-linked summaries, clinician notes/profile and smart recommendations. Incorporate authorisation, context, profile-pipeline, job lifecycle and stale-output fixes from the review.

Confirmed subsequent answers: group members will role-play patients using invented cases in a functioning demo. Each group member has a separate patient account; the group uses one shared clinician account for the demonstration. Younes wants a realistic app without prominent disclaimer banners. Brief onboarding and discreet demo identification remain proposed design treatments. Actual-patient use is not authorised. Continue interviewing one question at a time; do not build.

Confirmed recommendation scope: all four demo sections in the clinician view—differential diagnoses, investigations, medication considerations and urgency assessment—with supporting evidence and clinician review. Retain proposed uncertainty and insufficient-information outcomes; do not force diagnoses/tests or convert suggestions into orders or patient facts.

Confirmed session lifecycle: unfinished chats are resumable; submitted patient conversations are read-only; follow-ups start new conversations. Preserve previous transcripts and clinician review records. Separately attributed clinician notes/corrections remain possible.

Confirmed follow-up context: use patient-confirmed information and clinician-reviewed facts with dates/sources, ask about changes, and keep earlier AI suggestions separate. Reviewing a suggestion does not itself confirm a diagnosis or current medication.

Confirmed reference grounding: after asking whether this is feasible, Younes agreed to the recommended small curated medical-reference library, supporting passages/clickable sources, patient-message evidence, insufficient-information outcomes and clinician review. No library has been populated or clinically validated by this planning task. Provider/model compatibility and any retrieval costs must be checked before implementation; no paid service or billing change is authorised.

Planning completed: root `PRD.md` now specifies the fuller version in ten sections; `care-ai-app/DESIGN.md` specifies the application screens, tokens, states and review interactions. The landing design remains unchanged. First-version documents are archived. Codex/English/scheduled-GP setting and the existing Netlify site carry forward from confirmed context. Pre-provisioned demo accounts, PostgreSQL retrieval, 30-day retention, numerical caps and precise layout dimensions are explicitly proposed engineering defaults; source selection and free-tier database/provider suitability remain implementation preparation, not silently confirmed purchases. No further material product question was needed before producing the plan. Building remains prohibited until a later user instruction.
