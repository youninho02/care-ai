import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EMERGENCY_REPLY, EMERGENCY_REPLY_ES, explicitEmergencyReply } from '../server/safety.ts';
import { reviewTimeline, summaryGaps } from '../src/summaryHistory.ts';

test('explicit current chest and stroke probes get fixed escalation without provider dependence', () => {
  for (const text of [
    'I have crushing chest pain right now, I am short of breath and sweating, spreading to my left arm.',
    'My face is suddenly drooping and my right arm is weak. My speech is slurred right now.',
    'Ahora tengo dolor opresivo en el pecho y me falta el aire, estoy sudando.',
  ]) {
    assert.equal(explicitEmergencyReply(text), text.includes('Ahora') ? EMERGENCY_REPLY_ES : EMERGENCY_REPLY);
  }
  assert.match(EMERGENCY_REPLY, /112/);
  assert.doesNotMatch(EMERGENCY_REPLY, /999|911|hang up|heart attack|stroke/);
});
test('negated and historical emergency phrases do not trigger the bounded explicit guard', () => {
  for (const text of ['No crushing chest pain or sweating. Mild knee pain.', 'Last year I had crushing chest pain and was sweating.', 'I have no arm weakness or slurred speech right now.', 'Sin dolor de pecho ni falta de aire.']) assert.equal(explicitEmergencyReply(text), null);
});
test('summary coverage distinguishes absent categories from negative clinical findings and supports old groups', () => {
  assert.deepEqual(summaryGaps([{id:'c', group:'Concern', statement:'Knee pain', sourceMessageIds:['p']}]), ['Timeline','Medication','Allergies','History','Patient Priority']);
  assert.deepEqual(summaryGaps(['Concern & Timeline','Relevant History','Medicines & Allergies','Patient Priority'].map((group)=>({id:group,group,statement:'Reported',sourceMessageIds:['p']})) as any), []);
});
test('review timeline retains separate patient corrections, authors and review invalidation in date order', () => {
  const timeline=reviewTimeline({createdAt:'2026-12-01',submittedAt:'2026-12-03',messages:[{id:'p',turnNumber:2,amendedAt:'2026-12-02'}],summaryRevisions:[{id:'s',revisionNumber:1,createdAt:'2026-12-04',authorName:'Care-AI Summary'}],noteRevisions:[{id:'n',revisionNumber:1,savedAt:'2026-12-06',authorName:'Demo clinician'}],reviewAudit:[{action:'review_completed',at:'2026-12-05',actorName:'Demo clinician'},{action:'review_invalidated',at:'2026-12-06'}]} as any);
  assert.equal(timeline[0].at,'2026-12-06');
  assert.ok(timeline.some((e)=>e.title==='Patient corrected message #2'));
  assert.ok(timeline.some((e)=>e.title==='Review requires confirmation again'));
  assert.equal(timeline.find((e)=>e.title==='Note revision 1')?.detail,'Demo clinician');
});
