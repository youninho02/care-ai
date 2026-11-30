import React from 'react';
import {Status} from '../common';

export default function ClinicalReview({review,references,patientEvidence,onSource,onConversation,onNotes}){
 if(!review)return null;
 return <article className="clinical-review panel">
  <div className="section-heading"><h4>{review.title}</h4><Status>{review.status==='reference_gap'?'Reference coverage to extend':'Clinician assessment needed'}</Status></div>
  <p>{review.overview}</p>
  <p className="meta">{review.origin==='ai_review'?'AI-prepared review guidance':'Review checklist'} · {review.coverage}</p>
  <h5>Next review steps</h5>
  <ol>{review.nextSteps.map((step,index)=><li key={index}>{step}</li>)}</ol>
  {review.gaps.length>0&&<div className="review-gaps"><h5>Clarify in this visit</h5><ul>{review.gaps.map((gap,index)=><li key={index}>{gap}</li>)}</ul></div>}
  {patientEvidence(review.evidence)}
  <div className="evidence-links">{review.referenceIds.map(id=>{const reference=references.find(r=>r.id===id);return reference?<button key={id} className="source-link reference-link" onClick={()=>onSource(reference)}>{reference.title} · Reference ↗</button>:null;})}</div>
  <div className="actions"><button className="secondary" onClick={onConversation}>Review conversation</button><button className="quiet" onClick={onNotes}>Record assessment</button></div>
 </article>;
}
