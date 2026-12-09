import assert from 'node:assert/strict';
import {test} from 'node:test';
import fs from 'node:fs';
import {en,es,getLanguage,setLanguage,translate} from '../src/i18n.ts';
import {patientLanguage,welcomeMessage} from '../server/language.ts';
import {explicitEmergencyReply,EMERGENCY_REPLY_ES} from '../server/safety.ts';
import {apiRequest} from '../src/api.ts';

test('all English dictionary keys have nonempty Spanish translations',()=>{
  assert.deepEqual(Object.keys(en).sort(),Object.keys(es).sort());
  for(const key of Object.keys(en)) assert.ok(es[key]?.trim(),key);
});
test('every static translation call is in the dictionary',()=>{
  for(const file of ['Header','LoginScreen','OnboardingDialog','PatientWorkspace','PatientReviewView']){
    const source=fs.readFileSync(`src/components/${file}.tsx`,'utf8');
    for(const match of source.matchAll(/\bt\(["']([^"']+)["']\)/g)) assert.ok(Object.hasOwn(en,match[1]),`${file}: ${match[1]}`);
  }
});
test('language defaults to English, persists and survives blocked storage',()=>{
  const descriptor=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  const saved=new Map<string,string>();
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:(key:string)=>saved.get(key),setItem:(key:string,value:string)=>saved.set(key,value)}});
  assert.equal(getLanguage(),'en');
  setLanguage('es'); assert.equal(saved.get('care-ai-language'),'es'); assert.equal(getLanguage(),'es');
  Object.defineProperty(globalThis,'localStorage',{configurable:true,get(){throw Error('Storage blocked');}});
  setLanguage('en'); assert.equal(getLanguage(),'en'); setLanguage('es'); assert.equal(getLanguage(),'es');
  setLanguage('en'); Object.defineProperty(globalThis,'localStorage',descriptor??{configurable:true,value:undefined});
});
test('selected language controls welcome and exact emergency wording',()=>{
  assert.equal(patientLanguage('es'),'es'); assert.equal(patientLanguage('invalid'),'en');
  assert.match(welcomeMessage('Demo','es'),/^Hola Demo/);
  assert.match(welcomeMessage('Demo','es',{title:'Original concern'}),/Original concern/);
  assert.equal(explicitEmergencyReply('Crushing chest pain, short of breath and sweating','es'),EMERGENCY_REPLY_ES);
  assert.equal(EMERGENCY_REPLY_ES,'Estos síntomas pueden necesitar atención urgente. Llame al 112 ahora si está en España o en otro país de la UE; si no, llame a su número local de emergencias. No espere a su cita con el médico ni a una respuesta aquí.');
  assert.equal(translate('Review and submit','es'),'Revisar y enviar');
});
test('patient requests carry selected language while clinician requests do not',async()=>{
  const fetchBefore=globalThis.fetch;
  const headers:Headers[]=[];
  globalThis.fetch=async (_url,options)=>{headers.push(new Headers(options?.headers));return new Response('{}',{status:200});};
  try{
    setLanguage('es');
    await apiRequest('/api/patient/conversations',{method:'POST',body:'{}'});
    await apiRequest('/api/clinician/patients');
    assert.equal(headers[0].get('X-Care-AI-Language'),'es');
    assert.equal(headers[0].get('X-Requested-With'),'Care-AI');
    assert.equal(headers[1].get('X-Care-AI-Language'),null);
  }finally{globalThis.fetch=fetchBefore;setLanguage('en');}
});
