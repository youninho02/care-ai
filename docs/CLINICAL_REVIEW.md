# Complete clinical review sections

## Behavior

All four clinical-support sections contain either supported suggestions or actionable review guidance. Generic empty-section cards are removed. Review guidance explains the assessment work and links the patient evidence and applicable saved references. It is labelled as AI-prepared guidance or a review checklist, distinct from an actual clinical suggestion. Missing information stays unknown; missing coverage never justifies an invented diagnosis, test, medication or urgency classification.

New generation uses prompt care-ai-conversation-2.1 and reference library version 2026-11-30.2. Seven authoritative public-information sources cover knee pain, headache, back pain, gout, sprains/strains and adult paracetamol/ibuprofen suitability. Topic aliases and related-source bundles replace the former nine-word retrieval gate; PostgreSQL full-text ranking operates within matched source bundles. Reference coverage remains bounded. Adult suitability requires verification. This is not clinical validation.

The model returns four section-specific review summaries and next steps, alongside actual suggestions. Source IDs, patient-message IDs, unique section types and numeric dosing are validated. If an older output has no review summaries, or the model returns the old boilerplate, a labelled section-specific workflow checklist is supplied. Workflow steps do not create clinical decisions, orders, prescriptions or history facts.

## Existing saved visits

Older visits receive the new read-only review presentation immediately. Their transcript, stored AI output, clinician decisions and reviewed state are not silently rewritten.

Clinicians can select Refresh clinical support to use current sources and generation. This requires confirmation; the complete prior output and assessment are retained in the private audit, existing notes survive, the transcript stays unchanged, and the refreshed version requires review again. Refresh is restricted to assigned clinicians, deduplicates active work, blocks review edits during generation and does not duplicate patient-history facts. Failed provider work remains manually retryable, with the earlier output available for a refresh failure.

## Verification

The update adds software checks for sparse/unsupported cases, relevant source bundles, older outputs, refresh ownership/assignment, prior-version retention, history preservation and invalid source/dose rejection. Browser acceptance includes all four actionable reference-gap cards and refresh on desktop/phone. See care-ai-full/verification/review-v21-* for actual results and provider limitations. Earlier verification records describe their original versions; they are not clinical evidence.
