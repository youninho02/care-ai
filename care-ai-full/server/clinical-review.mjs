export const SUPPORT_TYPES=['diagnoses','investigations','medication','urgency'];
const checklists={
 diagnoses:{title:'Complete the diagnostic assessment',overview:'Use the reported concern and examination to establish a working explanation before confirming a diagnosis.',steps:['Check the location, onset and progression against the patient’s words.','Record relevant examination findings and unresolved alternative explanations.'],gap:/concern|onset|duration|history|examin|character|mechanism|injury/i},
 investigations:{title:'Decide what further assessment is needed',overview:'A test has not been selected from this account. Complete the assessment and document the question any investigation would answer.',steps:['Review the patient’s reported symptoms, function and progression.','Document examination findings and the reason for requesting, deferring or declining a test.'],gap:/examin|swelling|lock|weight|function|injury|onset|duration/i},
 medication:{title:'Complete the medication safety review',overview:'Reconcile the reported medicines and allergies, then document suitability before choosing a medication option.',steps:['Verify current medicines, supplements, allergies and any previous reactions.','Check relevant history, interactions and age-specific suitability before recording a medication decision.'],gap:/medicin|medication|allerg|dose|history|age|renal|liver|pregnan|interaction/i},
 urgency:{title:'Complete the urgency assessment',overview:'Review the current symptoms and unresolved warning-sign questions before assigning urgency. Unanswered symptoms remain unknown.',steps:['Confirm current severity, progression and functional ability.','Verify the relevant warning symptoms in the patient conversation and record the clinician’s urgency decision.'],gap:/fever|temperature|weight|function|swelling|red|sudden|sever|weak|numb|trauma|onset|progress|warning/i}
};

// This is review-workflow guidance, never a manufactured diagnosis, test or treatment.
// It also adapts saved v2.0 outputs at read time without rewriting their decisions.
export function buildSectionReviews(output,messages,references){
 const patientIds=new Set(messages.filter(m=>m.sender==='patient').map(m=>m.id));
 return SUPPORT_TYPES.map(type=>{
  const checklist=checklists[type],items=output.suggestions.filter(s=>s.type===type);
  const applicable=references.filter(r=>!r.supports||r.supports.includes(type));
  const candidate=output.sectionReviews?.find(r=>r.type===type);const generated=candidate&&!/insufficient supported information|available account and reference passages do not support/i.test(candidate.overview+' '+candidate.nextSteps?.join(' '))?candidate:null;
  const gaps=(output.gaps||[]).filter(g=>checklist.gap.test(g)).slice(0,3);
  const topics=type==='medication'?['medication','allergies','history']:['concern','timeline','priority'];
  const evidence=[...new Set((generated?.evidence||output.summary.filter(s=>topics.includes(s.topic)).flatMap(s=>s.evidence)).filter(id=>patientIds.has(id)))].slice(0,6);
  return {type,title:checklist.title,status:items.length?'suggestions':applicable.length?'review_needed':'reference_gap',
   overview:generated?.overview||checklist.overview,nextSteps:generated?.nextSteps?.length?generated.nextSteps:checklist.steps,
   gaps,evidence,referenceIds:generated?.referenceIds?.length?generated.referenceIds:applicable.map(r=>r.id),
   origin:generated?.origin||(generated?'ai_review':'review_checklist'),
   coverage:applicable.length?'Check the linked passages alongside the patient evidence.':'This visit has no saved reference covering this section. Review the conversation and document the clinician assessment.'};
 });
}
