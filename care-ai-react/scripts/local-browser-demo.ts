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
setTestGeminiClient({models:{generateContent:async(input:any)=>{
  const contents=String(input.contents);
  const schema=input.config?.responseSchema?.properties;
  if(schema?.items){
    const messages=[...contents.matchAll(/\[Turn (\d+)\] \(patient\): ([^\n]+)/g)];
    return {text:JSON.stringify({title:contents.includes('garganta')?'Sore throat review':'Right knee pain review',items:messages.map(m=>({sectionKey:'symptoms',eyebrow:'Patient-reported',title:'Symptoms',sourceQuote:m[2],sourceTurnNumber:Number(m[1])}))})};
  }
  if(schema?.summaryGroups){
    const spanish=contents.includes('garganta');
    const groups=spanish?[
      ['Concern','Mild sore throat; normal swallowing and breathing.'],['Timeline','Started yesterday.'],['Medication','No current medicines.'],['Allergies','No known allergies.'],['History','No fever.'],['Patient Priority','Wants the doctor to review the sore throat.'],
    ]:[
      ['Concern','Right knee pain after a long walk, 3/10; can walk normally.'],['Timeline','Started two days ago.'],['Medication','No current medicines.'],['Allergies','Penicillin caused a rash.'],['History','No important medical history. No injury, swelling, redness, fever, chest pain or breathlessness.'],['Patient Priority','Wants the doctor to review the knee pain.'],
    ];
    return {text:JSON.stringify({summaryNarrative:groups.map(g=>g[1]).join(' '),summaryGroups:groups.map(([group,statement])=>({group,statement,sourceTurnNumbers:[2]})),suggestions:[],abstentions:[],urgency:{assessment:'',rationale:'',safetyNetting:'',patientTurnNumbers:[],referenceIds:[]}})};
  }
  return {text:input.config?.systemInstruction?.includes('Respond in Spanish')?'Gracias. He registrado la información. Puede revisar sus respuestas y enviarlas a su médico cuando esté listo.':'Thank you. I have captured that information. You can review your answers and submit them to your doctor when ready.'};
}}} as any);
const {app,configureBackgroundWork}=await import('../server.ts');
configureBackgroundWork(()=>work=>{void work.catch(()=>console.error('Local fixture job failed.'));});
app.use(express.static(path.resolve('dist')));
app.get('*',(_req,res)=>res.sendFile(path.resolve('dist/index.html')));
app.listen(4317,'127.0.0.1',()=>console.log('Offline synthetic browser fixture ready at http://localhost:4317 (mock Gemini; isolated local store).'));
