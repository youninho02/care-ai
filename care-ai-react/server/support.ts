import { originalQuote, reviewAmendments } from '../src/intakeEvidence.ts';
import type { ConversationRecord } from './types.ts';
// Read adaptation preserves the original stored output and makes legacy urgency explicitly reviewable.
export function adaptConversation(
  original: ConversationRecord,
): ConversationRecord {
  const c = structuredClone(original);
  const output = c.clinicalSupport;
  if (
    output?.urgencyProse &&
    !output.suggestions.some((s) => s.section === 'urgency')
  ) {
    const u = output.urgencyProse;
    output.suggestions.push({
      id: `urgency-${output.id}`,
      section: 'urgency',
      title: u.assessment,
      rationale: u.rationale,
      safetyNetting: u.safetyNetting,
      patientMessageIds: u.patientMessageIds,
      referenceIds: u.referenceIds,
      decision: 'pending',
    });
    if (c.reviewState === 'reviewed') c.reviewState = 'needs_review';
  }
  return c;
}
