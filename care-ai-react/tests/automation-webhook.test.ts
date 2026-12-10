import assert from 'node:assert/strict';
import {test} from 'node:test';
import fs from 'node:fs';
import {randomUUID} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {automationEvents,syntheticAutomationPayload,sendAutomationTestEvents} from '../scripts/send-automation-test-event.ts';

const migration=fs.readFileSync('supabase/migrations/20261210_automation_webhook.sql','utf8');
// Only the unsupported native extension install is omitted. All application
// DDL and trigger logic executes unchanged against the net/Vault test doubles.
const sql=migration.replace('create extension if not exists pg_net with schema extensions;','');
async function setup(vault=true) {
 const db=await PGlite.create();
 await db.exec(`create role anon; create role authenticated;
 create table public.profiles(id uuid primary key,name text,full_name text,email text);
 create table public.conversations(id uuid primary key,case_code text,patient_id uuid,assigned_clinician_id uuid,
 status text,review_state text,submitted_at timestamptz,reviewed_at timestamptz,title text,messages jsonb,clinical_outputs jsonb);
 create schema net; create table net.captured(id bigint generated always as identity,body jsonb);
 create function net.http_post(url text,body jsonb,params jsonb default '{}',headers jsonb default '{}',timeout_milliseconds integer default 2000)
 returns bigint language plpgsql as $$ declare rid bigint; begin
 if current_setting('automation.fail_net',true)='true' then raise exception 'Secret-bearing provider error that must not be logged';end if;
 insert into net.captured(body) values(body) returning id into rid;return rid;end $$;`);
 if(vault) await db.exec(`create schema vault;create table vault.decrypted_secrets(name text,decrypted_secret text);
 insert into vault.decrypted_secrets values('make_webhook_url','https://example.invalid/synthetic-webhook');`);
 await db.exec(sql);
 if(!vault)await db.exec(`insert into automation.settings values('make_webhook_url','https://example.invalid/synthetic-webhook')`);
 return db;
}
const db=await setup();
const pid=randomUUID(),cid=randomUUID();
await db.query('insert into profiles values($1,$2,$3,$4),($5,$6,$7,$8)',[pid,'Wrong fallback','Demo Patient','patient@example.invalid',cid,'Fallback Clinician','Demo Clinician','clinician@example.invalid']);
async function conversation(database=db,doctor:string|null=cid) {
 const id=randomUUID();await database.query(`insert into conversations values($1,'RP-TEST1',$2,$3,'draft','draft',now(),null,'FORBIDDEN clinical title','{"symptoms":"FORBIDDEN"}','{"diagnosis":"FORBIDDEN"}')`,[id,pid,doctor]);return id;
}
const keys=['event','event_id','occurred_at','conversation_id','case_code','patient_first_name','patient_email','clinician_name','clinician_email','submitted_at','reviewed_at','app_url'].sort();
for(const event of automationEvents)await test('automation transition: '+event,async()=>{
 const id=await conversation();
 const change=event==='intake_submitted'?"status='submitted'":`review_state='${({summary_ready:'needs_review',clinician_reviewed:'reviewed',processing_failed:'failed'} as const)[event]}'`;
 await db.query(`update conversations set ${change} where id=$1`,[id]);
 const result=await db.query<{body:Record<string,unknown>}>(`select body from net.captured where body->>'conversation_id'=$1`,[id]);
 assert.equal(result.rows.length,1);const body=result.rows[0].body;
 assert.deepEqual(Object.keys(body).sort(),keys);assert.equal(body.event,event);assert.equal(body.case_code,'RP-TEST1');
 assert.equal(body.patient_first_name,'Demo');assert.equal(body.patient_email,'patient@example.invalid');
 assert.equal(body.clinician_name,'Demo Clinician');assert.equal(body.clinician_email,'clinician@example.invalid');
 assert.equal(body.app_url,'https://care-ai-react.netlify.app');assert.match(String(body.event_id),/^[0-9a-f-]{36}$/);
 assert.ok(Number.isFinite(Date.parse(String(body.occurred_at))));assert.ok(!JSON.stringify(body).includes('FORBIDDEN'));
 const log=await db.query<{id:string;request_id:number;outcome:string}>(`select id,request_id,outcome from automation.event_log where conversation_id=$1`,[id]);
 assert.equal(log.rows.length,1);assert.equal(log.rows[0].id,body.event_id);assert.equal(log.rows[0].outcome,'queued');assert.ok(log.rows[0].request_id);
});
await test('automation simultaneous transitions each emit once and unchanged/unrelated updates emit nothing',async()=>{
 const id=await conversation();await db.query(`update conversations set status='submitted',review_state='needs_review' where id=$1`,[id]);
 await db.query(`update conversations set status=status,review_state=review_state where id=$1`,[id]);
 await db.query(`update conversations set title='Different forbidden title' where id=$1`,[id]);
 const r=await db.query<{event:string;id:string}>(`select event,id from automation.event_log where conversation_id=$1`,[id]);
 assert.deepEqual(r.rows.map(x=>x.event).sort(),['intake_submitted','summary_ready']);assert.equal(new Set(r.rows.map(x=>x.id)).size,2);
});
await test('automation null and missing clinician profiles preserve update and null fields',async()=>{
 for(const doctor of [null,randomUUID()]){const id=await conversation(db,doctor);await db.query(`update conversations set status='submitted' where id=$1`,[id]);
 const r=await db.query<{body:Record<string,unknown>}>(`select body from net.captured where body->>'conversation_id'=$1`,[id]);assert.equal(r.rows[0].body.clinician_email,null);assert.equal(r.rows[0].body.clinician_name,null);}
});
await test('automation missing destination skips without sending or storing contact payloads',async()=>{
 await db.exec(`alter table vault.decrypted_secrets rename to hidden_secrets`);
 try {const id=await conversation();await db.query(`update conversations set status='submitted' where id=$1`,[id]);
 const log=await db.query<{outcome:string;request_id:null}>(`select outcome,request_id from automation.event_log where conversation_id=$1`,[id]);assert.equal(log.rows[0].outcome,'skipped');assert.equal(log.rows[0].request_id,null);
 assert.equal((await db.query(`select * from net.captured where body->>'conversation_id'=$1`,[id])).rows.length,0);
 }finally{await db.exec(`alter table vault.hidden_secrets rename to decrypted_secrets`);}
});
await test('automation queue failure is contained and does not roll back conversation',async()=>{
 const id=await conversation();await db.exec(`set automation.fail_net='true'`);
 try {await db.query(`update conversations set status='submitted' where id=$1`,[id]);assert.equal((await db.query<{status:string}>('select status from conversations where id=$1',[id])).rows[0].status,'submitted');
 assert.equal((await db.query<{outcome:string}>('select outcome from automation.event_log where conversation_id=$1',[id])).rows[0].outcome,'failed');}
 finally{await db.exec(`set automation.fail_net='false'`);}
});
await test('automation logging failure is contained and rolls back only event enqueue',async()=>{
 await db.exec(`create function automation.fail_log() returns trigger language plpgsql as $$begin raise exception 'log unavailable';end$$;
 create trigger fail_log before insert on automation.event_log for each row execute function automation.fail_log();`);
 const id=await conversation();
 try{await db.query(`update conversations set status='submitted' where id=$1`,[id]);assert.equal((await db.query<{status:string}>('select status from conversations where id=$1',[id])).rows[0].status,'submitted');
 assert.equal((await db.query(`select * from net.captured where body->>'conversation_id'=$1`,[id])).rows.length,0);}
 finally{await db.exec('alter table automation.event_log disable trigger fail_log');}
});
await test('automation private fallback uses RLS and denies browser roles including function execute',async()=>{
 const isolated=await setup(false);
 try{assert.equal((await isolated.query(`select * from information_schema.tables where table_schema='public' and table_name='settings'`)).rows.length,0);
 const id=await conversation(isolated,null);await isolated.query(`update conversations set status='submitted' where id=$1`,[id]);assert.equal((await isolated.query('select * from net.captured')).rows.length,1);
 for(const role of ['anon','authenticated']){await isolated.exec(`set role ${role}`);try{await assert.rejects(isolated.exec('select * from automation.settings'));await assert.rejects(isolated.exec('select * from automation.event_log'));}finally{await isolated.exec('reset role');}
 assert.equal((await isolated.query<{allowed:boolean}>(`select has_function_privilege($1,'automation.emit_case_events()','execute') as allowed`,[role])).rows[0].allowed,false);}
 const r=await isolated.query<{relrowsecurity:boolean}>(`select relrowsecurity from pg_class where oid in ('automation.settings'::regclass,'automation.event_log'::regclass)`);assert.ok(r.rows.every(x=>x.relrowsecurity));
 }finally{await isolated.close();}
});
await test('automation migration reapplies without duplicate triggers',async()=>{await db.exec(sql);assert.equal((await db.query(`select 1 from pg_trigger where tgname='care_ai_automation_events'`)).rows.length,1);});
await test('automation sender requires routing confirmation and rejects missing/invalid destination without sending',async()=>{
 const post=(async()=>{throw Error('must not fetch')}) as typeof fetch;
 await assert.rejects(sendAutomationTestEvents({},post),/routing/);
 for(const url of ['', 'MAKE_WEBHOOK_URL','http://example.invalid','https://u:p@example.invalid']) await assert.rejects(sendAutomationTestEvents({AUTOMATION_DEMO_ROUTING_CONFIRMED:'true',MAKE_WEBHOOK_URL:url},post),/destination/);
});
await test('automation sender posts four allowlisted invented events exactly once with safe reports',async()=>{
 const bodies:any[]=[],reports:any[]=[];
 await sendAutomationTestEvents({AUTOMATION_DEMO_ROUTING_CONFIRMED:'true',MAKE_WEBHOOK_URL:'https://example.invalid/test'},(async(_url,options)=>{bodies.push(JSON.parse(String(options?.body)));return new Response('',{status:200});}) as typeof fetch,r=>reports.push(r));
 assert.equal(bodies.length,4);assert.deepEqual(bodies.map(x=>x.event),automationEvents);assert.equal(new Set(bodies.map(x=>x.event_id)).size,4);
 for(const body of bodies){assert.deepEqual(Object.keys(body).sort(),keys);assert.equal(body.case_code,'RP-TEST1');}
 assert.ok(!JSON.stringify(reports).includes('https://'));assert.deepEqual(Object.keys(syntheticAutomationPayload('summary_ready')).sort(),keys);
});
await test('automation sender redacts network failures, records non-200, never retries',async()=>{
 let calls=0;const reports:any[]=[];
 await assert.rejects(sendAutomationTestEvents({AUTOMATION_DEMO_ROUTING_CONFIRMED:'true',MAKE_WEBHOOK_URL:'https://example.invalid/test'},(async()=>{calls++;if(calls===1)throw Error('SECRET URL');return new Response('',{status:503});}) as typeof fetch,r=>reports.push(r)),/did not return HTTP 200/);
 assert.equal(calls,4);assert.ok(!JSON.stringify(reports).includes('SECRET'));assert.equal(reports[0].status,null);assert.equal(reports[1].status,503);
});
await test('automation administrator probe is gated, uses exact synthetic schema and changes no conversations',async()=>{
 const probe=fs.readFileSync('scripts/automation-pgnet-probe.sql','utf8');
 await assert.rejects(db.exec(probe),/Confirm fixed demo/);
 const before=(await db.query('select id,status,review_state from conversations order by id')).rows;
 const count=(await db.query('select * from net.captured')).rows.length;
 await db.exec(`set automation.demo_routing_confirmed='true'`);await db.exec(probe);
 assert.deepEqual((await db.query('select id,status,review_state from conversations order by id')).rows,before);
 const captures=(await db.query<{body:Record<string,unknown>}>('select body from net.captured order by id')).rows.slice(count);
 assert.equal(captures.length,4);for(const r of captures){assert.deepEqual(Object.keys(r.body).sort(),keys);assert.equal(r.body.case_code,'RP-TEST1');}
});
await db.close();
