# Care-AI application design

Updated 30 November 2026: the canonical specification now records the built source, actual layout/token values and remaining validation work.

Canonical specification: [Care-AI DESIGN.md](../care-ai-app/DESIGN.md). The fuller implementation follows its mist/teal identity, patient chat/history and clinician patient/session workspace, evidence drawers, and reviewed-state requirements.

Implementation: client/src/index.css; client/src/pages/patienthome.jsx; client/src/pages/doctorhome.jsx; client/src/common.jsx. Native dialogs handle modal keyboard focus. The patient view becomes a list/thread drilldown on phones; the clinician workspace becomes patient/session/tab drilldown. Honest pending/retry states replace simulated streaming.

Verification: verification/browser.json and patient-desktop.png, clinician-desktop.png, clinician-phone.png. Automated checks cover 320–1440px overflow, minimum target heights and the main keyboard/role workflow; this is not a complete accessibility audit. No independent skill finish-gate pass is claimed because its optional kit scripts are absent.

Clinical-support refinement (30 November 2026): every section contains grounded suggestions or a labelled review card with rationale, next steps, relevant gaps, patient/reference links and conversation/note actions. The shared mist/teal system and minimum control sizes remain. Refresh is explicit, preserves the earlier assessment, and makes the new version require review. See ../docs/CLINICAL_REVIEW.md.
