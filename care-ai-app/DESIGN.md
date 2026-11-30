---
version: alpha
name: Care-AI application
description: Implemented Care-AI role-play application design, reconciled with the care-ai-full source and recorded verification on 30 November 2026.
---

# Care-AI application design

## Overview

A quiet clinic workspace organised around a conversation and the evidence behind it. The patient sees a continuous exchange and a history of their visits. The clinician sees a patient, a session and a focused review surface, with supporting words always within reach. Screens should feel usable during a group role-play, with real saved state and real AI replies rather than staged results.

This is the canonical design record for the built application in [care-ai-full](../care-ai-full/README.md), updated 30 November 2026 and aligned with [PRD.md](../PRD.md). The [planning interview](../information/care-ai-fuller-prd-interview-2026-11-30.md) records the earlier decisions. The user selected Moad-S/Assisted-Consultation as the source foundation; the implementation retains Care-AI's own visual identity. The current hosted app is available at [Care-AI](https://care-ai-clinic-preview.netlify.app/app/).

Brand values are inherited from the [landing design](../care-ai-landing/DESIGN.md), which continues to govern the announcement. Application values and behavior below were reconciled against [index.css](../care-ai-full/client/src/index.css), [App.jsx](../care-ai-full/client/src/App.jsx), [patienthome.jsx](../care-ai-full/client/src/pages/patienthome.jsx), [doctorhome.jsx](../care-ai-full/client/src/pages/doctorhome.jsx) and [common.jsx](../care-ai-full/client/src/common.jsx). The first application mapping and PRD remain preserved in `information/care-ai-v1-archive-2026-11-30/` at workspace root. Unimplemented refinements are explicitly identified below rather than presented as current behavior.

Documentation validation on 30 November 2026 uses the pinned DESIGN.md CLI 0.4.0; see the [current lint report](verification/design-built-lint.json). The revised document passes with zero errors and one known motion-export warning: CLI 0.4.0 ignores the newer motion map during export. Recorded implementation evidence includes [browser checks](../care-ai-full/verification/browser.json), [hosted browser checks](../care-ai-full/verification/hosted-browser.json) and [verification results and limitations](../care-ai-full/verification/RESULTS.md). Those checks cover the main role workflow and 320–1440px overflow/target heights; they do not establish full accessibility, clinical reliability or customer validation. This documentation update does not rerun the app or publish a deployment.

The experience uses separate patient accounts and one shared clinician account for the invented-case demonstration. Use brief first-use onboarding and a discreet Demo label in the header; do not place recurring disclaimer banners above the conversation. Clinician-only content still needs precise local labels such as AI suggestion, Needs review, Insufficient information and Source unavailable. The interface must not imply that the role-play system is clinically validated.

## Colors

Mist surrounds white working surfaces. Teal supplies actions, headings and patient-message bubbles. Mint identifies evidence and historical context. Amber means uncertainty or incomplete review, never a validated clinical risk level. Urgency assessments always carry explicit text and their rationale; do not encode them with an automatic red/amber/green risk scale. Green-tinted reviewed status records workflow completion only.

```yaml
colors:
  primary: "#173c39"
  on-primary: "#ffffff"
  text: "#273f3c"
  muted: "#5b6e68"
  canvas: "#f6f8f5"
  surface: "#ffffff"
  evidence: "#e4f0e9"
  clinic: "#fcfcf8"
  line: "#d4dfd7"
  action-hover: "#31584b"
  row-hover: "#f5f8f3"
  source-quote: "#eef3eb"
  uncertainty: "#f3eadc"
  on-uncertainty: "#815c35"
  reviewed: "#e7f0e5"
  on-reviewed: "#3e6955"
  error: "#fbf0e9"
  on-error: "#6a3b1f"
  focus: "#8a542a"
  source-link: "#eef3ed"
  abstention: "#edf3ee"
  on-patient-metadata: "#d3e3d7"
```

The light palette is the sole theme. Input borders use `#91a198`; the format does not provide a component border-color field. Muted text is for supporting information, not disabled-looking primary evidence. Borders separate surfaces and are not foreground text colors. Errors use local inline messaging; ordinary waiting is neutral. No color alone communicates selection, authorship, confirmation or urgency.

## Typography

Use Arial, Helvetica and the system sans-serif fallback throughout navigation, chat, narratives and controls. Reserve Georgia for an exact supporting quotation opened in the evidence drawer. A patient's ordinary chat message remains sans-serif so a long conversation stays easy to scan. Do not apply the landing's large promotional headings or small metadata sizes to the clinical workspace.

```yaml
typography:
  page-title:
    fontFamily: "Arial, Helvetica, sans-serif"
    fontSize: 36px
    fontWeight: 500
    lineHeight: 1.25
    letterSpacing: -1px
  heading:
    fontFamily: "Arial, Helvetica, sans-serif"
    fontSize: 24px
    fontWeight: 500
    lineHeight: 1.25
    letterSpacing: -0.4px
  section:
    fontFamily: "Arial, Helvetica, sans-serif"
    fontSize: 19px
    fontWeight: 700
    lineHeight: 1.25
  body:
    fontFamily: "Arial, Helvetica, sans-serif"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.6
  body-compact:
    fontFamily: "Arial, Helvetica, sans-serif"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.6
  label:
    fontFamily: "Arial, Helvetica, sans-serif"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.6
  metadata:
    fontFamily: "Arial, Helvetica, sans-serif"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 1.6
  eyebrow:
    fontFamily: "Arial, Helvetica, sans-serif"
    fontSize: 11px
    fontWeight: 600
    lineHeight: 1.6
    letterSpacing: 1.5px
  status:
    fontFamily: "Arial, Helvetica, sans-serif"
    fontSize: 11px
    fontWeight: 400
    lineHeight: 1.45
  action:
    fontFamily: "Arial, Helvetica, sans-serif"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.6
  quotation:
    fontFamily: "Georgia, serif"
    fontSize: 18px
    fontWeight: 400
    lineHeight: 1.65
```

Workspace titles are 26px on desktop and 24px below 1200px. The generic h1 token is 36px; login and welcome screens use larger overrides. Core transcript and textarea text stays at 16px. Metadata is 12px, with 11px sender/status labels and 10px timestamps in the current build. The 200% zoom and small-text readability audit remains open.

## Layout

The application uses a wide workspace with a 1664px outer maximum, including 32px side padding on desktop. The 78px header holds the Care-AI icon/wordmark, workspace label, discreet Demo tag, account name and Sign out. Below 768px the header wraps, has a 76px minimum height and uses 20px side padding; below 381px the main gutter is 16px and the account name is hidden. The workspace has no separate 760px chat-text cap; message widths follow the conversation panel.

```yaml
spacing:
  xs: 4px
  sm: 8px
  md: 12px
  base: 16px
  lg: 24px
  xl: 32px
  section: 40px
  gutter-desktop: 32px
  gutter-phone: 20px
  app-max: 1664px
  patient-list: 224px
  session-list: 208px
  history-list: 260px
  evidence-drawer: 460px
  header: 78px
  control-min: 44px
  primary-control: 48px
```

**Login and first use.** The desktop sign-in screen uses two columns within a 1200px container: introductory copy and an account/password form up to 460px wide. On phones they stack. Role follows the pre-provisioned account; there is no public signup or role-switch control. A native first-use dialog asks patients to acknowledge invented details and explains saved conversations and Gemini processing. The acknowledgement persists per account.

**Patient history and chat.** Desktop uses a 260px history sidebar, a 36px gap and a flexible conversation panel; at 768–1199px these become 230px and 24px. The sidebar includes Start conversation, search, dated status rows and Previous/More pagination. The white bordered conversation panel scrolls its transcript while keeping the composer below it. Panel height is `calc(100dvh - 180px)` with a 600px minimum; phones use `calc(100dvh - 160px)` with a 530px minimum. Earlier confirmed facts appear in an inline disclosure inside the transcript, with dates/status and a reminder that changes will be checked.

**Patient confirmation and completed conversations.** Review presents the patient's account and correction controls with links back to messages. Preserve original/corrected attribution. Submission freezes that patient transcript. Completed conversations replace the composer with a clear Submitted label and Start follow-up. The previous transcript remains readable; no Resume button appears for submitted sessions. A new follow-up may refer to eligible confirmed history, explicitly asking what has changed.

**Clinician desktop, 1200px and wider.** Three columns use 224px for patients, 208px for sessions and the remaining width for the workspace, with 24px gaps. Patient search and session pagination are real controls. The workspace repeats patient name, session date, title, revision and review state above Conversation, Summary, Clinical support, Notes and Profile. These destinations are navigation buttons with `aria-pressed`, rather than a full ARIA tab widget. Clinicians see assigned patients' submitted sessions; drafts stay private.

**Clinician tablet, 768–1199px.** A 200px left column stacks the patient list above sessions; the patient list has a 280px maximum scroll height. The workspace spans both rows in the second column. Evidence opens as a modal overlay instead of narrowing the text.

**Phone, below 768px.** Patient history and conversation become a list/thread drilldown. The clinician moves through patients, sessions and workspace with labelled back buttons. Workspace navigation scrolls horizontally within its own region. Evidence uses a right-aligned modal dialog up to 460px wide, becoming full width on narrower screens. At 320px the main actions stack and source controls remain reachable. Mobile keyboard and 200% zoom coverage remain to be checked separately.

## Elevation & Depth

White surfaces on mist and a 1px line supply most depth. List rows are flat with bottom rules; selection adds white, a 3px inset teal edge and 6px corners. Message bubbles have no shadow. A modal/evidence overlay uses `0 12px 40px #173c391a`. The evidence backdrop is `#173c3944`; other native modals use `rgba(19,43,41,.38)` and 3px backdrop blur. Avoid nested borders beyond two working levels.

Only a modal/drawer overlay may use `0 12px 40px #173c391a` and a dimmed backdrop. A message bubble has no shadow. Avoid nested borders more than two working levels deep. Fixed header/composer/drawer layers must be tested together with mobile keyboards and zoom.

## Shapes

```yaml
rounded:
  tag: 4px
  control: 6px
  list: 6px
  inset-panel: 9px
  frame: 12px
```

Retain the established mark and wordmark. Patient rows use initials in a 34px circular mint badge. Inputs/buttons use 6px corners, status/source badges 4px, history/abstention panels 9px and main panels/message bubbles 12px. Session rows are square until selected. Speaker alignment, sender labels and surface color distinguish messages; patient messages are teal/white and assistant messages use the mist canvas.

## Motion & Micro-interaction

```yaml
motion:
  button-background:
    duration: 150ms
    delay: 0ms
    timingFunction: ease
```

Button background changes use a 150ms ease transition. Hover does not lift records or evidence. Native dialogs open without a custom entrance/exit animation. Complete AI responses appear after saved asynchronous requests finish; there is no simulated streaming, typing duration or fabricated progress percentage. Clinical support renders after a validated output is available.

The current transcript effect scrolls toward the newest message when within 400px of the bottom; a successful send explicitly scrolls to the bottom. Duplicate sends are disabled while a turn is pending. Saved requests expose pending/failed/retry states; no cancellation control or New reply indicator is implemented. Reduced-motion CSS removes animation/transitions. Job and save feedback use status regions; complete replies do not have a dedicated live announcement. Preserve reading position, focus and screen-reader feedback as follow-up accessibility work rather than claiming them as verified.

The pinned design CLI may warn that newer motion tokens are not exportable. Keep timing values in prose as well; do not mistake export limitations for implemented motion checks.

## Voice & Content Strategy

Use calm, plain English. Patient questions should acknowledge what was actually reported and ask one relevant follow-up. The six coverage areas operate behind the conversation; never display a fixed numbered interview ladder. Avoid leading diagnoses, repeated lists, unsupported reassurance and long lectures.

Use Conversation for one session; Draft for unfinished; Submitted for immutable patient content; Follow-up for a new linked conversation. Use Patient-confirmed and Clinician-confirmed only for attributable facts. AI-extracted means unconfirmed. Reviewed records a workflow action, not medical certainty. Accepted suggestion and Confirmed diagnosis are different actions and data states.

Visible actions name their result: Start conversation, Review and submit, Start follow-up, Patient source, Reference, Save note, Accept, Edit, Reject and Mark reviewed. Selecting a draft resumes it. Clinical suggestions remain inside the authorised clinician workspace. Patients can see their own transcript, confirmation and status; no clinical recommendation panels are added to their view.

Waiting/error copy is local and specific: Sending message, Saved · awaiting reply, Reply failed · retry reply, Preparing summary, Recommendations unavailable, Source unavailable and Changes not saved. A failed reply must not invite resending a patient message that was already saved. A quota error offers a later manual retry; no automatic paid upgrade. Empty histories say No conversations yet with Start conversation. A missing recommendation says Insufficient supported information and identifies the gap.

Use readable local dates, such as 30 Nov 2026, 14:05, with timezone available in details. Historical facts show their source session/date and whether current status was reconfirmed. Do not convert no answer into a negative finding or an uncertain medicine string into a confident name/dose. Give exact reference publisher/title, section, date/version and retrieval passage; never invent a citation or confidence percentage. References inform review and are not presented as a guarantee.

## Components

```yaml
components:
  app-shell:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.text}"
    typography: "{typography.body}"
  working-panel:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    rounded: "{rounded.frame}"
    padding: "{spacing.lg}"
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.action}"
    rounded: "{rounded.control}"
    height: "{spacing.primary-control}"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.primary}"
    typography: "{typography.action}"
    rounded: "{rounded.control}"
  button-primary-hover:
    backgroundColor: "{colors.action-hover}"
    textColor: "{colors.on-primary}"
  metadata:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.muted}"
    typography: "{typography.metadata}"
  input:
    backgroundColor: "{colors.clinic}"
    textColor: "{colors.primary}"
    rounded: "{rounded.control}"
  abstention:
    backgroundColor: "{colors.abstention}"
    textColor: "{colors.text}"
    rounded: "{rounded.inset-panel}"
  patient-message-metadata:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-patient-metadata}"
  composer:
    backgroundColor: "{colors.clinic}"
    textColor: "{colors.text}"
    rounded: "{rounded.control}"
  divider:
    backgroundColor: "{colors.line}"
    height: 1px
  focus-indicator:
    backgroundColor: "{colors.focus}"
    size: 3px
  message-patient:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.body}"
    rounded: "{rounded.frame}"
    padding: "{spacing.base}"
  message-assistant:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.text}"
    typography: "{typography.body}"
    rounded: "{rounded.frame}"
    padding: "{spacing.base}"
  list-row:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.text}"
    typography: "{typography.body-compact}"
    rounded: "{rounded.list}"
  list-row-selected:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.primary}"
  list-row-hover:
    backgroundColor: "{colors.row-hover}"
    textColor: "{colors.text}"
  tab-selected:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.body-compact}"
    rounded: "{rounded.control}"
  evidence-drawer:
    backgroundColor: "{colors.evidence}"
    textColor: "{colors.text}"
    rounded: "{rounded.frame}"
  exact-quotation:
    backgroundColor: "{colors.source-quote}"
    textColor: "{colors.text}"
    typography: "{typography.quotation}"
    rounded: "{rounded.control}"
  source-link:
    backgroundColor: "{colors.source-link}"
    textColor: "{colors.primary}"
    typography: "{typography.label}"
    rounded: "{rounded.tag}"
  suggestion:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    rounded: "{rounded.frame}"
  uncertainty-status:
    backgroundColor: "{colors.uncertainty}"
    textColor: "{colors.on-uncertainty}"
    typography: "{typography.status}"
    rounded: "{rounded.tag}"
  reviewed-status:
    backgroundColor: "{colors.reviewed}"
    textColor: "{colors.on-reviewed}"
    typography: "{typography.status}"
    rounded: "{rounded.tag}"
  inline-error:
    backgroundColor: "{colors.error}"
    textColor: "{colors.on-error}"
    typography: "{typography.body-compact}"
    rounded: "{rounded.control}"
  history-fact:
    backgroundColor: "{colors.evidence}"
    textColor: "{colors.text}"
    typography: "{typography.body-compact}"
    rounded: "{rounded.control}"
```

**History/session rows.** Show concern/title, date and status without transcript previews. Selected rows have a stripe and white surface. Search and pagination operate on real data; empty and error states use local text. Abort controllers cancel obsolete list requests and the selected conversation loads independently. Rows are ordinary buttons with visual selection; an explicit selected/current attribute remains a refinement.

**Conversation and composer.** Messages show sender and date, with patient text right and assistant replies left. Width is capped at 82% on desktop and 94% on phones. Assistant replies render Markdown; corrected patient text exposes its original in a disclosure. The textarea starts at 60px, allows manual resizing up to 180px and uses 56px on phones; it does not auto-grow. Enter sends, Shift+Enter inserts a line break, and Send stays visible. Saved conversation drafts resume after reload; unsent textarea text is local state and is cleared when switching sessions. Review and submit opens editable patient answers plus an explicit confirmation checkbox before sharing.

**Summary.** Present a concise narrative grouped by concern/timeline, relevant history, medicines/allergies and patient priority. Attach source controls to factual statements. The drawer shows the exact patient-confirmed text, original amendment where relevant and message/session date. Clinician corrections are a separate revision; retain the AI draft in a comparison disclosure rather than filling the page with raw quotes.

**Clinical support.** Keep four named sections: Differential diagnoses, Suggested investigations, Medication considerations and Urgency assessment. Each can show suggestions or a supported abstention state. A suggestion contains its rationale, patient evidence controls, medical-reference controls, uncertainty/missing information and decision status. Do not force a fixed count. Do not show numeric diagnostic probabilities without a validated basis. Urgency is a proposed assessment, not a colored certified risk score. Medication considerations do not become prescriptions.

**Evidence drawer.** A native modal `<dialog>` distinguishes Patient evidence from Medical reference, with Close evidence and Return to workspace controls. Patient evidence shows exact current text, message date/revision and original wording after correction. Reference evidence shows title, publisher, section, exact source passage, reviewed date, adapted notes, review status, attribution/licence and an external source link. Source links come from the registered library. Native modal behavior handles focus containment, Escape and focus restoration; no custom slide animation or Return to source control is implemented.

**Suggestion review.** Accept/Edit/Reject saves per item. Edit opens a modal for revised text; there is no separate optional-reason field. Saved decisions display status, date and shared-account attribution. Mark reviewed requires a generated output, no unresolved suggestions and no unsaved summary/note edits; it can record reviewed abstentions. Saved clinician changes invalidate review. Confirm a fact is a separate Profile form requiring a patient source, category, value and current/stopped/resolved/uncertain status. Accepting a suggestion never automatically confirms history.

**Notes and profile.** Notes have a labelled textarea, Save note, success/error feedback and review history with disclosures for earlier clinician versions. Unsaved note/summary edits are tracked; leaving the page, changing patient/session or signing out prompts for confirmation. Profile rows show confirmed values, status, confirmer/date and source-session identifier; current-session facts expose source buttons. The current UI adds confirmed facts but has no inline correction control for existing facts or separate extracted-candidate review queue.

**Generation state.** Jobs show saved/replying or preparing status. Failed or expired-lease jobs offer Retry saved request without resending an already saved patient message. Chat and combined summary/clinical-support generation have saved jobs; summary/support are not independently retryable panels. No fabricated progress percentage appears. Output revisions and clinician review invalidation are preserved, but a reference-library-change regeneration notice is not exposed as a separate UI state.

**Access and actions.** Label inputs and actions; retain the skip link, 3px brown focus outline with 4px offset, native dialogs and reduced-motion rule. Main buttons/inputs are at least 48px high; source links, navigation and disclosure targets use 44px minimum heights. Recorded browser checks cover target heights, not every hit width or a full screen-reader audit. Errors use local alert boxes; field-specific programmatic error associations remain follow-up work. Conversation deletion and leaving tracked unsaved clinician edits require confirmation. Patient routes do not expose clinician role switching.

## Do's and Don'ts

- Keep a continuous conversation and readable histories at the centre of the patient experience.
- Keep the selected patient/session identity visible while checking evidence or changing tabs.
- Preserve sources, timestamps, revisions and the distinction between facts, suggestions and clinician decisions.
- Make submitted transcripts read-only; use a linked new conversation for follow-ups.
- Keep first-use explanation brief and demo identification discreet; local uncertainty and failure messages remain necessary.
- Do not copy the repository's open doctor signup, stale summary states, fabricated source links or assumption that all clinicians may access all patients.
- Do not force clinical suggestions to fill every section when evidence or reference coverage is insufficient.
- Do not add patient-facing recommendation panels, real-patient claims, fake typing, fake progress or hard-coded clinical responses presented as live AI.
- Keep this record aligned with the built source and recorded checks. Complete broader keyboard, zoom, mobile-keyboard and screen-reader evaluation before claiming full accessibility. Clinical usefulness and real-patient readiness remain unvalidated.
