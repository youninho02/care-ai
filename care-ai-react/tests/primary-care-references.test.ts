import assert from 'node:assert/strict';
import {test} from 'node:test';
import {CURATED_REFERENCE_LIBRARY,retrieveRelevantReferences} from '../server/references.ts';
import {PRIMARY_CARE_REFERENCES} from '../server/primaryCareReferences.ts';
for(const [topic,en,es] of [
 ['nausea','I feel sick with nausea','Tengo náuseas y ganas de vomitar'],
 ['headache','I have a headache','Tengo dolor de cabeza'],
 ['cough','I have a cough','Tengo tos'],
 ['back','I have lower back pain','Tengo dolor lumbar y dolor de espalda'],
 ['rash','I have an itchy skin rash','Tengo una erupción con picor'],
])for(const [language,query] of [['EN',en],['ES',es]])test(`${topic} retrieval ${language}`,()=>{
 assert.ok(retrieveRelevantReferences(query).some(r=>r.id==='ref-nhs-pc-'+topic),JSON.stringify(retrieveRelevantReferences(query).map(r=>r.id)));
});
test('52 unique references; all 42 additions retain the existing fields and unreviewed summary status',()=>{
 assert.equal(CURATED_REFERENCE_LIBRARY.length,52);assert.equal(new Set(CURATED_REFERENCE_LIBRARY.map(r=>r.id)).size,52);
 assert.equal(PRIMARY_CARE_REFERENCES.length,42);
 for(const r of PRIMARY_CARE_REFERENCES){assert.equal(r.reviewStatus,'Needs Review');assert.equal(r.passageKind,'summary');assert.equal(new URL(r.url).hostname,'www.nhs.uk');assert.ok(r.keywords.length>=2);for(const field of ['title','publisher','section','publishedDate','reviewedDate','licenceAttribution','exactPassage','adaptedNotes','version'] as const)assert.ok(r[field]?.length);}
});
test('every added topic retrieves itself from an exact English or Spanish keyword',()=>{
 for(const r of PRIMARY_CARE_REFERENCES)assert.ok(r.keywords.some(k=>retrieveRelevantReferences(k).some(x=>x.id===r.id)),r.id);
});
process.env.NODE_ENV='test';process.env.CARE_AI_SKIP_ENV='true';
const {setTestGeminiClient,generateClinicalSupportPackage}=await import('../server/gemini.ts');
for(const ids of [[],['invented-reference'],['ref-nhs-pc-nausea']])await test('nausea suggestions require valid retrieved citations: '+JSON.stringify(ids),async()=>{
 setTestGeminiClient({models:{generateContent:async()=>({text:JSON.stringify({summaryGroups:[{group:'Concern',statement:'Nausea since yesterday.',sourceTurnNumbers:[2]}],suggestions:[{section:'investigations',title:'Clarify fluid intake',rationale:'Review the reported nausea and fluid intake.',patientTurnNumbers:[2],referenceIds:ids}],abstentions:[],urgency:{assessment:'',rationale:'',safetyNetting:'',patientTurnNumbers:[],referenceIds:[]}})})}} as any);
 const result=await generateClinicalSupportPackage({messages:[{id:'m',conversationId:'c',turnNumber:2,sender:'patient',content:'I have nausea since yesterday.',createdAt:'2026-12-10'}],ageSexLabel:'Adult',confirmedFacts:[]});
 assert.equal(result.clinicalSupport.suggestions.length,ids[0]==='ref-nhs-pc-nausea'?1:0);
 if(!result.clinicalSupport.suggestions.length)assert.ok(result.clinicalSupport.abstentions.some(a=>a.reason.includes('evidence')));
});

