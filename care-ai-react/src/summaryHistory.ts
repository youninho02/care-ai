import type { ClinicianSessionDetail, SummaryFactStatement } from './types';

export const SUMMARY_CATEGORIES = ['Concern', 'Timeline', 'Medication', 'Allergies', 'History', 'Patient Priority'] as const;
export function summaryGaps(groups: SummaryFactStatement[]): string[] {
  const covered = new Set(groups.flatMap((g) => g.group === 'Concern & Timeline' ? ['Concern', 'Timeline'] : g.group === 'Medicines & Allergies' ? ['Medication', 'Allergies'] : g.group === 'Relevant History' ? ['History'] : [g.group]));
  return SUMMARY_CATEGORIES.filter((category) => !covered.has(category));
}

export function reviewTimeline(session: ClinicianSessionDetail) {
  const entries: { key: string; at: string; title: string; detail: string }[] = [
    {key:'created', at:session.createdAt, title:'Conversation started', detail:'Patient'},
    ...(session.submittedAt ? [{key:'submitted', at:session.submittedAt, title:'Patient submitted intake', detail:'Patient-confirmed; submitted messages are read-only'}] : []),
    ...session.messages.filter((m) => m.amendedAt).map((m) => ({key:`amend-${m.id}`, at:m.amendedAt!, title:`Patient corrected message #${m.turnNumber}`, detail:'Original wording preserved in Conversation'})),
    ...session.summaryRevisions.map((s) => ({key:`summary-${s.id}`, at:s.createdAt, title:`Summary revision ${s.revisionNumber}`, detail:s.authorName})),
    ...session.noteRevisions.map((n) => ({key:`note-${n.id}`, at:n.savedAt, title:`Note revision ${n.revisionNumber}`, detail:n.authorName})),
    ...(session.clinicalSupportHistory ?? []).map((s) => ({key:`support-${s.id}`, at:s.generatedAt, title:'Previous clinical support generated', detail:'Archived output and decisions retained'})),
    ...(session.reviewAudit ?? []).map((a,i) => ({key:`audit-${i}`, at:a.at, title:a.action === 'review_completed' ? 'Review completed' : a.action === 'review_invalidated' ? 'Review requires confirmation again' : a.action.replaceAll('_',' '), detail:a.actorName ?? 'Care-AI'})),
  ];
  if (session.reviewedAt && !(session.reviewAudit ?? []).some((a)=>a.action==='review_completed' && a.at===session.reviewedAt)) entries.push({key:'reviewed',at:session.reviewedAt,title:'Review completed',detail:session.reviewedBy ?? 'Clinician'});
  return entries.sort((a,b)=>b.at.localeCompare(a.at));
}
