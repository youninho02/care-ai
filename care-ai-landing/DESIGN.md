---
version: alpha
name: Care-AI
description: Observed visual system for the Care-AI clinician-facing announcement landing page.
---

# Care-AI design system

## Overview

The page resembles a quiet review desk: a structured patient account on white, surrounded by mist and pale mint, with the original answer kept beside the summary. The focal point is the handoff from patient to clinician. Large, plain sans-serif headings introduce the concept; a serif quotation gives the patient's words their own visual voice.

This documents the landing page published at https://care-ai-clinic-preview.netlify.app/ on 29 November 2026. Authored sources: `@public/index.html`, `@public/style.css`, `@public/app.js` and `@public/icon.svg`. The earlier deployment verification found matching assets, allowing for Netlify's added hosting comment and platform toolbar. That platform chrome is outside this identity.

The audience is a private-clinic buyer/reviewer such as Dr Elena Martín, the fictional, provisional persona selected for this announcement. Patients provide the account; clinicians review it. The page is a concept illustration containing fixed synthetic information, not a clinical application. The exact specialty and language pair remain open.

Subsequent planning update, 29 November 2026: [PRD.md](../PRD.md) now defines the first working prototype as English-only scheduled general-practice intake, running locally. That supersedes open-language/visit-type assumptions for implementation; this document continues to describe the broader published announcement, whose content has not been changed by the PRD.

These tokens reproduce existing styles; they do not approve additional product features or replace clinical validation. Values unsupported by the token schema, including gradients, shadows, CSS clamps and breakpoint conditions, are specified in prose. Typography tokens ending in `max` are fluid upper bounds, not fixed viewport sizes. This is Care-AI's own system; rental and Stitch artifacts do not govern it. Documentation changes here do not redeploy the site.

Validation on 29 November 2026 with the pinned Google DESIGN.md CLI 0.4.0 returned zero errors and three retained warnings. The two heading-emphasis pairs measure 4.01:1 and 4.32:1, below the tool's universal 4.5:1 normal-text threshold; they exceed the 3:1 large-text threshold and are used only at the large heading sizes documented here. Do not reuse them for small body text without checking contrast. The third warning concerns unsupported motion export in that CLI version. See `verification/design-lint.json`; this format check is not a full accessibility audit.

## Colors

Teal anchors the clinical review interface without adding a diagnostic meaning. Mist supplies the page canvas; mint separates the evidence interaction. White indicates the selected item. Amber labels mean uncertainty or missing information, not clinical risk, urgency or severity. Always retain their explicit text labels.

```yaml
colors:
  primary: "#173c39"
  text: "#273f3c"
  muted: "#5b6e68"
  canvas: "#f6f8f5"
  surface: "#ffffff"
  evidence: "#e4f0e9"
  clinic: "#fcfcf8"
  title-emphasis: "#5e8270"
  eyebrow: "#527065"
  action-hover: "#31584b"
  row-hover: "#f5f8f3"
  patient-quote: "#eef3eb"
  source-pill: "#eef3ed"
  source-label: "#547565"
  uncertainty: "#f3eadc"
  on-uncertainty: "#815c35"
  review-label: "#79582f"
  neutral-status: "#e7f0e5"
  on-neutral-status: "#3e6955"
  footer-text: "#c1d1c2"
  closing-emphasis: "#5f7f69"
```

CSS-variable mapping: `--ink` → primary, `--text` → text, `--muted` → muted, `--paper` → canvas, `--surface` → surface and `--mint` → evidence. The page is light only; the footer is an inverse region, not a dark theme.

Additional observed detail colors retain their literal CSS roles: focus outline `#8a542a` (`--accent`); main rule `#d4dfd7` (`--line`); frame border `#d2ded4`; toolbar rule `#e6ebe5`; row rules `#e2e8df`; concept-tag border `#dce4db`; list border `#cadbd0`; list-heading divider `#ceddd2`; item divider `#d3e0d5`; source divider `#b9cdbf`. The review list rests on translucent `#ffffff9c` over mint. Do not use these subtle rules as text colors.

The status/source dot is `#51806d`; the uncertainty dot is `#ad7a45`. These are decorative cues. Other quiet decorative marks use `#668b78`, `#729585`, `#6a8c76`, `#688373`, `#849c8c`, `#71937c` or `#648170`. Preserve text labels and selected borders so the interface remains understandable without color. Footer brand suffix is `#bed0bf`; header suffix is `#536f64`; closing FAQ hover is `#5c8068`; source links are `#4b6c5d`.

## Typography

The primary stack is `Arial, Helvetica, sans-serif`; the source quotation and closing italic use `Georgia, 'Times New Roman', serif`. All fonts are local system fonts. No external font dependency exists.

```yaml
typography:
  display-max:
    fontFamily: "Arial, Helvetica, sans-serif"
    fontSize: 76px
    fontWeight: 500
    lineHeight: 1.055
    letterSpacing: -3.8px
  heading-max:
    fontFamily: "Arial, Helvetica, sans-serif"
    fontSize: 54px
    fontWeight: 400
    lineHeight: 1.12
    letterSpacing: -2px
  closing-max:
    fontFamily: "Arial, Helvetica, sans-serif"
    fontSize: 48px
    fontWeight: 400
    lineHeight: 1.2
    letterSpacing: -1.8px
  source-quote-max:
    fontFamily: "Georgia, 'Times New Roman', serif"
    fontSize: 42px
    fontWeight: 400
    lineHeight: 1.32
    letterSpacing: -1.15px
  intro:
    fontFamily: "Arial, Helvetica, sans-serif"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 1.65
  body:
    fontFamily: "Arial, Helvetica, sans-serif"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.65
  explanation:
    fontFamily: "Arial, Helvetica, sans-serif"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 1.65
  action:
    fontFamily: "Arial, Helvetica, sans-serif"
    fontSize: 13px
    fontWeight: 400
  eyebrow:
    fontFamily: "Arial, Helvetica, sans-serif"
    fontSize: 10px
    fontWeight: 700
    lineHeight: 1.5
    letterSpacing: 1.65px
  preview-title:
    fontFamily: "Arial, Helvetica, sans-serif"
    fontSize: 26px
    fontWeight: 500
    lineHeight: 1.12
    letterSpacing: -0.8px
  item-value:
    fontFamily: "Arial, Helvetica, sans-serif"
    fontSize: 16px
    fontWeight: 400
    letterSpacing: -0.2px
  faq-question:
    fontFamily: "Arial, Helvetica, sans-serif"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 1.4
  source-title:
    fontFamily: "Arial, Helvetica, sans-serif"
    fontSize: 15px
    fontWeight: 500
    lineHeight: 1.45
    letterSpacing: -0.2px
```

Base expressions: H1 `clamp(52px, 5.15vw, 76px)`; general H2 `clamp(36px, 3.7vw, 54px)`; closing heading `clamp(34px, 3.3vw, 48px)`; source quotation `clamp(29px, 2.8vw, 42px)`. At 1440px these become 74.16px, 53.28px, 47.52px and 40.32px. Preserve fluid expressions instead of fixing their maximum tokens everywhere.

| Viewport | H1 / tracking | Example heading | Closing heading | Source quotation | Intro |
| --- | --- | --- | --- | --- | --- |
| 851–1100px | 59px / −3px | Base H2 clamp | 37px | 34px | 14px |
| 651–850px | 47px / −2.6px | 38px | 32px / −1.3px | 30px | 13px |
| ≤650px | `clamp(45px, 11.7vw, 68px)` / −2.8px | 39px | 38px / −1.7px | 34px | 14px |

The closing italic switches to Georgia, keeps the inherited heading size and uses closing-emphasis. The hero's final line stays sans-serif and uses title-emphasis. Eyebrows are uppercase through CSS; ordinary interface text and headings use sentence case. Small interface metadata ranges from 8–11px, including tablet reductions; this is an observed preview treatment, not a recommended minimum for a clinical product or a full accessibility sign-off.

## Layout

Three main sections follow the patient-to-clinician story: announcement with a complete summary preview; selectable summary/source evidence; proposed clinic workflow with adoption FAQs. Keep their left and right content boundaries aligned. The header is in normal document flow.

```yaml
spacing:
  micro: 4px
  small: 8px
  label-gap: 10px
  inline: 12px
  related: 16px
  panel-mobile: 21px
  control-horizontal: 22px
  content-gap: 24px
  panel-desktop: 27px
  narrow-gap: 28px
  tablet-clinic-gap: 32px
  compact-columns: 36px
  workflow-gap: 42px
  hero-row: 46px
  evidence-columns: 48px
  desktop-columns: 66px
  evidence-padding: 72px
  max-width: 1280px
  gutter-desktop-min: 56px
  gutter-compact: 32px
  gutter-phone: 20px
  header: 96px
  header-tablet: 82px
  header-phone: 78px
  control-min: 44px
  primary-min: 54px
  footer-min: 100px
```

These are observed role-specific values, not a newly imposed modular scale. `.wrap` is `min(1280px, calc(100% - 112px))` on desktop, so side gutters are at least 56px. At ≤1100px it becomes `calc(100% - 64px)`; at ≤650px, `calc(100% - 40px)`.

| Range | Composition |
| --- | --- |
| >1100px | Hero 1fr / 1.05fr with 66px columns and 46px rows. Section intro and clinic split 1fr / 1fr, 66px gap. Evidence 1fr / 1.1fr, 48px gap. Workflow three equal columns, 42px gap. |
| 851–1100px | Main intro/hero/clinic column gaps 36px; hero row gap 32px; evidence gap 30px; workflow gap 24px. Preview content padding 22px. |
| 651–850px | Two columns remain: hero 28px gap; evidence equal columns with 28px gap; clinic 32px gap. Preview padding 18px. Workflow retains three columns with 18px gap. Hide introduction status and workflow tagline. |
| ≤650px | Main grids and workflow become one column. Intro precedes preview, list precedes source. Hero gap 34px, evidence 30px, clinic 38px. Preview caps at 480px and uses 21px padding. Primary actions fill the width. Hide the second navigation link and hero baseline's right-hand phrase. |

Hero minimum height is `calc(100svh - header-height)`, using the relevant 96/82/78px header. The example is at least `100svh`, with vertical padding 72px by default, 60px at ≤850px and 58px on phones. The clinic section is at least `calc(100svh - 100px)` with 65px top / 70px bottom padding, 50px at ≤1100px, and 50px top / 60px bottom on phones. Content may expand beyond those minimums, including open FAQs.

Hero intro measure is 417px, with a 410px cap on phones after stacking. Section introduction is capped at 414px; source explanation at 380px; clinic supporting text at 360px. Source quotes reserve 165px minimum height, or 175px at tablet/phone widths, reducing layout movement between examples. Do not clip a longer quote to that minimum. Smooth anchor scrolling uses a 28px offset.

## Elevation & Depth

The preview alone has a diffused shadow: `0 22px 70px #173c3910`, approximately 6.3% opaque teal, paired with a 1px frame border. Its white surface makes the complete account the hero's focal point.

The hero background is a static CSS glow: `radial-gradient(ellipse at 68% 44%, #e5eee3 0%, #f6f8f500 59%)`. It is neither animated nor a WebGL surface. The evidence section is flat mint. Its resting list surface is translucent white, with selected and hovered rows becoming solid white. A selected row also has `inset 3px 0 #173c39`; this is a selection rule, not a floating-card shadow. Source content stays directly on mint. Do not add extra elevation around every explanation.

## Shapes

```yaml
rounded:
  tag: 4px
  control: 6px
  list: 9px
  frame: 12px
```

Buttons, patient-quote blocks and step numbers use 6px corners. Source pills, status badges and the concept tag use 4px. The review list is 9px; the complete preview is 12px. Status pips are circles, not stretched pills.

The custom C-shaped mark is `@public/icon.svg`: 64px viewBox; 18px rounded teal square; open circular stroke in `#d7f1e8`, 8px thick with round caps; 5px-radius dot in `#a5cabb`. Displayed sizes are 34px in the header, 21px in the preview and 30px in the footer. The wordmark is the text “careai”; “care” is bold and “ai” regular. The header wordmark is 29px, 27px on phones; the footer is 25px. It is a proposed project identity, not trademark clearance.

Use existing Unicode arrows and document/review marks as decorative supplements to labels. No patient photography, third-party icon library or external media asset is part of the page.

## Motion & Micro-interaction

```yaml
motion:
  interaction:
    duration: 200ms
    delay: 0ms
    timingFunction: ease
  hero-enter:
    duration: 800ms
    delay: 0ms
    timingFunction: ease
  preview-enter:
    duration: 800ms
    delay: 130ms
    timingFunction: ease
```

Hero copy enters once from opacity 0 and `translateY(13px)`; the preview follows 130ms later. Both use animation fill mode `both`. The glow and decorative dots remain still. There are no loops or scroll-triggered reveals.

Primary actions lift 2px on hover and move 1px below rest on active press, with hover background action-hover. Navigation, FAQ summaries and preview rows use color/background feedback. Review rows change background rather than moving. Source selection updates immediately; no fake processing or progress display appears. Native FAQs expand in document flow without custom height animation.

Under `prefers-reduced-motion: reduce`, animations and transitions are disabled globally and anchor scrolling becomes automatic. Content remains visible. The pinned Google DESIGN.md CLI 0.4.0 does not export this `motion` map; it follows the newer bundled specification and its timing values are repeated here for consumers.

## Voice & Content Strategy

Speak to the clinician checking a patient's account. Prefer concrete descriptions of what stays visible: original words, an uncertain medication name, an unanswered question, the patient's priority. “Account” means the patient-reported narrative here, not a login account. Use “summary,” “original answer,” “needs review” and “missing information.”

Use sentence case for headings, actions and FAQs; uppercase CSS styling is reserved for eyebrows. Action phrases name an available result: “Explore a patient summary,” “View source,” “Review gap.” The patient quotation uses curly quotes. Numbers 01–03 identify example items; Source 02, Question 03 and Source 04 identify illustrative records. They are not risk scores or actual clinical records.

The allergy state explicitly says “Unanswered question.” Its quote is the question itself, not an inferred patient answer. Its explanation says no response was recorded. Retain this distinction when reusing the layout. The medication state adds no name or dose; the priority state draws no clinical conclusion.

Keep “Concept,” “Synthetic example” and prototype availability disclosures visible. The page demonstrates no translation accuracy, time saving, diagnosis, triage, treatment recommendation or real-patient readiness. Exact language pair, clinical specialty, pricing and adoption outcomes have no established UI conventions. Do not invent them while extending the design.

There is no intake form, processing request, empty-results screen or network-error component on this fixed page. Those states must be designed explicitly for any later app; do not inherit fictitious success or completion states from the illustration.

## Components

```yaml
components:
  page:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.text}"
    typography: "{typography.body}"
  body-muted:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.muted}"
    typography: "{typography.intro}"
  title:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.primary}"
    typography: "{typography.display-max}"
  title-emphasis:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.title-emphasis}"
  eyebrow:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.eyebrow}"
    typography: "{typography.eyebrow}"
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.surface}"
    typography: "{typography.action}"
    rounded: "{rounded.control}"
  button-primary-hover:
    backgroundColor: "{colors.action-hover}"
    textColor: "{colors.surface}"
  preview:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    rounded: "{rounded.frame}"
  preview-row-hover:
    backgroundColor: "{colors.row-hover}"
    textColor: "{colors.text}"
  patient-quote:
    backgroundColor: "{colors.patient-quote}"
    textColor: "{colors.text}"
    rounded: "{rounded.control}"
  source-pill:
    backgroundColor: "{colors.source-pill}"
    textColor: "{colors.source-label}"
    rounded: "{rounded.tag}"
  needs-review:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.review-label}"
  review-item-selected:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    typography: "{typography.item-value}"
  uncertain-status:
    backgroundColor: "{colors.uncertainty}"
    textColor: "{colors.on-uncertainty}"
    rounded: "{rounded.tag}"
  neutral-status:
    backgroundColor: "{colors.neutral-status}"
    textColor: "{colors.on-neutral-status}"
    rounded: "{rounded.tag}"
  source-panel:
    backgroundColor: "{colors.evidence}"
    textColor: "{colors.primary}"
    typography: "{typography.source-quote-max}"
  clinic-section:
    backgroundColor: "{colors.clinic}"
    textColor: "{colors.text}"
  closing-emphasis:
    backgroundColor: "{colors.clinic}"
    textColor: "{colors.closing-emphasis}"
  footer:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.footer-text}"
  footer-brand:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.surface}"
```

These tokens identify component roles and state colors; they do not apply every listed typographic style to all descendants. In particular, the source-panel typography refers to its quotation; labels and explanations keep their own sans-serif styles.

- Header: brand left, two anchor links near center, introduction dot/status right. Navigation links are at least 44px tall. No sticky header, avatar, account menu or mobile hamburger exists.
- Primary action: anchor styled as a button, with trailing arrow; minimum height 54px, padding 17px / 22px, internal gap 38px. At ≤850px use 16px padding and 20px gap; phones use 17px / 20px padding and full width. Apply hover, pressed and keyboard focus states.
- Preview frame: 54px toolbar, small brand/workspace label and concept tag. Content sequence: review status, Patient A, synthetic-data note, reason for visit, medication/allergy source links, patient-priority quote, clinical boundary note. Base content padding is 27px. Preview rows are at least 68px high with 16px vertical padding.
- Review list: ruled heading and three button rows, followed by the fixed-example notice. Rows are at least 116px high, 110px on phones, with 23px base padding and responsive reductions. Exactly one has the selected inset stripe, white background and `aria-pressed="true"`. Keep row numbers, labels, values and status text readable as separate levels.
- Source panel: a source-type label and record number, large serif quote, 1px divider, plain-English explanation and small illustration note. The entire region uses `aria-live="polite"` and `aria-atomic="true"`. Medication is initially selected; hero links can select medication or allergies before scrolling to the example. Update all fields together via `@public/app.js`.
- Workflow: semantic ordered list with three numbered 30px squares, a short action heading and supporting sentence. It describes a proposed workflow; the steps are not working intake/invitation controls.
- FAQ: native `details`/`summary`, first item open, multiple answers allowed. Summary minimum height is 64px, 70px on phones; trailing plus becomes minus. Answers use 12px base type, 11px at tablet widths, and 21px bottom padding. These are disclosures, not fake page-navigation controls.
- Footer: inverse brand, product description and concept/year label. Minimum height 100px; phone footer wraps with the brand taking a full row. It contains no business address or fabricated contact endpoint.
- Focus and access: first focus target is the skip link, hidden above the viewport until focus moves it 14px from the top. Links, buttons and summaries use a 3px `#8a542a` outline with 5px offset. Preserve semantic controls, accessible pressed states and reduced-motion behavior. Decorative SVG instances use empty alt text beside the named brand link.

The earlier six-width browser checks and fresh public-site smoke check are recorded in `@verification/report.json` and `@verification/live-report.json`. They do not establish full accessibility or clinical reliability. Small metadata, dynamic source announcements and color pairs need reevaluation when transformed into a real application.

## Do's and Don'ts

- Keep the clinician's review task and the patient's original meaning at the center of the composition.
- Use uncertainty and missing-information labels exactly where the evidence is incomplete.
- Preserve cream/mist and mint surfaces, teal actions, system-font typography and the complete summary preview.
- Keep selection understandable through both the inset stripe and explicit state semantics.
- Let sections grow on phones and when disclosures open; retain keyboard access and reduced motion.
- Do not introduce real patient entry, clinical verdicts, risk percentages or unverified time-saving claims into this announcement.
- Do not confuse an unanswered allergy question with a negative finding or a synthetic quotation with a research participant's words.
- Do not import rental/Stitch palettes, terminal diagnostics, external stock portraits, extra font families or dark-mode controls as though they are existing Care-AI choices.
- Record intentional future changes alongside their implementation. New app components and real-data governance require their own specifications; this document captures the published concept page.
