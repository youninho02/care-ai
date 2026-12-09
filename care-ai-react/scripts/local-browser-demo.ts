// Explicit offline browser fixture. Never use this entry point for deployment.
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
process.env.NODE_ENV='test';
process.env.CARE_AI_SKIP_ENV='true';
process.env.CARE_AI_HOSTED='true';
process.env.PORT='4317';
process.env.APP_URL='http://localhost:4317';
process.env.SESSION_SECRET='local-browser-fixture-not-a-production-secret';
for(const name of ['SUPABASE_URL','SUPABASE_ANON_KEY','SUPABASE_PUBLISHABLE_KEY','SUPABASE_SERVICE_ROLE_KEY','SUPABASE_SECRET_KEY','GEMINI_API_KEY','DEMO_ACCOUNT_PASSWORD']) delete process.env[name];
const fixtureRoot=process.argv[2] ? path.resolve(process.argv[2]) : fs.mkdtempSync(path.resolve('verification/browser-state-'));
if(!fixtureRoot.startsWith(path.resolve('verification/browser-state-')))throw Error('Use an isolated browser-state fixture directory only.');
process.env.CARE_AI_DATA_DIR=fixtureRoot;
const {setTestGeminiClient}=await import('../server/gemini.ts');

const failures={review:0,clinical:0};
const attempts={review:0,clinical:0};
const control=express();control.use(express.urlencoded({extended:false}));
control.get('/',(_req,res)=>res.send('<h1>Isolated fixture controls</h1><form method="post"><label>Review failures <input name="review" value="0"></label><label>Clinical failures <input name="clinical" value="0"></label><button>Apply failures</button></form><pre>'+JSON.stringify({failures,attempts})+'</pre>'));
control.post('/',(req,res)=>{failures.review=Number(req.body.review)||0;failures.clinical=Number(req.body.clinical)||0;attempts.review=attempts.clinical=0;res.redirect('/');});
control.listen(4318,'127.0.0.1');
setTestGeminiClient({models:{generateContent:async(input:any)=>{
 const contents=String(input.contents),schema=input.config?.responseSchema?.properties;
 const kind=schema?.items?'review':schema?.summaryGroups?'clinical':null;
 if(kind){attempts[kind]++;if(failures[kind]>0){failures[kind]--;throw Error('429 RESOURCE_EXHAUSTED (simulated local fixture)');}}
 if(schema?.items){
  const messages=[...contents.matchAll(/\[Turn (\d+)\] \(patient\): ([^\n]+)/g)];
  const es=/tobillo|rodilla/.test(contents);
  return {text:JSON.stringify({title:'Right ankle pain after padel',items:messages.flatMap((m,i)=>i===0?[
   {sectionKey:'symptoms',eyebrow:'Reported',title:'Symptoms',sourceQuote:es?'El dolor es de 4/10.':'The pain is 4/10.',sourceTurnNumber:Number(m[1])},
   {sectionKey:'medicines',eyebrow:'Reported',title:'Medicines',sourceQuote:es?'No tengo otras enfermedades importantes.':'No other important medical history.',sourceTurnNumber:Number(m[1])}
  ]:[{sectionKey:'symptoms',eyebrow:'Reported',title:'Correction',sourceQuote:m[2],sourceTurnNumber:Number(m[1])}])})};
 }
 if(schema?.summaryGroups){
  const spanish=/tobillo|rodilla/.test(contents);
  const patientOnly=[...contents.matchAll(/\[Turn \d+\] \(patient\): ([^\n]+)/g)].map(m=>m[1]).join(' ');
  const knee=/knee|rodilla/.test(patientOnly);
  const groups=[['Concern',knee?'Elena reports right knee pain that started two days ago, now 2/10 after rest. Normal walking / weight-bearing.':'Pain in the right ankle following padel.',[4]],['Timeline','Started two days ago, correcting three days.',[4]],['Medication','Stopped ibuprofen yesterday; now taking no medicines.',[4]],['Allergies','Latex allergy remains correct.',[4]],['History','No other important medical history reported.',[2]],['Patient Priority','Asks about the cause and ibuprofen; clinician to assess.',[4]]];
  return {text:JSON.stringify({summaryGroups:groups.map(([group,statement,sourceTurnNumbers])=>({group,statement,sourceTurnNumbers})),suggestions:[{section:'medications',title:'Ibuprofen 999 mg',rationale:'Unsupported dose',patientTurnNumbers:[4],referenceIds:['ref-nhs-sprains']},{section:'investigations',title:knee?'Review knee symptoms':'Review ankle symptoms',rationale:'Verify injury at consultation.',patientTurnNumbers:[4],referenceIds:['ref-nhs-sprains']}],abstentions:[{section:'differential',title:'Unverified findings',reason:'Twisting injury; tenderness; normal range of motion.',missingInformation:'Confirm in consultation.',referenceIds:[]}],urgency:{assessment:'',rationale:'',safetyNetting:'',patientTurnNumbers:[],referenceIds:[]}})};
 }
 return {text:input.config?.systemInstruction?.includes('Respond in Spanish')?'Hola Amira. Gracias por aclararlo. ¿Hay algo más sobre sus síntomas que deba saber su médico?':'Hello Amira. Thank you for clarifying. Is there anything else about your symptoms your clinician should know?'};
}}} as any);
const {app,configureBackgroundWork}=await import('../server.ts');
configureBackgroundWork(()=>work=>{void work.catch(()=>console.error('Local fixture job failed.'));});
app.use(express.static(path.resolve('dist')));
app.get('*',(_req,res)=>res.sendFile(path.resolve('dist/index.html')));
app.listen(4317,'127.0.0.1',()=>console.log('Offline synthetic browser fixture ready at http://localhost:4317 (mock Gemini; isolated local store).'));
