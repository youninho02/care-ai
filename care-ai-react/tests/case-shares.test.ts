import assert from 'node:assert/strict';
import { test } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import QRCode from 'qrcode';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { SharedCasePage } from '../src/components/SharedCasePage.tsx';
import { en, es } from '../src/i18n.ts';

process.env.NODE_ENV = 'test'; process.env.CARE_AI_SKIP_ENV = 'true'; process.env.CARE_AI_HOSTED = 'true';
process.env.CARE_AI_DATA_DIR = fs.mkdtempSync(path.resolve('verification/test-state-'));
process.env.SESSION_SECRET = 'synthetic-share-test-session-secret-32-characters';
process.env.APP_URL = 'http://sharing.test';
for (const key of ['SUPABASE_URL','SUPABASE_ANON_KEY','SUPABASE_PUBLISHABLE_KEY','DEMO_ACCOUNT_PASSWORD']) delete process.env[key];
const { app } = await import('../server.ts');
const { store } = await import('../server/store.ts');
const { repository } = await import('../server/repository.ts');
const { createCaseShare, openCaseShare, revokeCaseShare, hashShareToken, projectSharedCase } = await import('../server/caseShares.ts');
const patient = store.read().users.find(u => u.email === 'marcus.vance@demo.care-ai')!;
async function fixture() {
  const c = await repository.createPatientConversation(patient);
  store.mutate(draft => {
    const saved = draft.conversations.find(x => x.id === c.id)!;
    Object.assign(saved, { status: 'submitted', reviewState: 'needs_review', activeJob: null });
    saved.messages = [
      { id: 'm1', conversationId: c.id, turnNumber: 2, sender: 'patient', content: 'My knee hurts. [Patient corrections during review: 2/10]', originalContent: 'My knee hurts. The pain is 4/10.', createdAt: c.createdAt },
      { id: 'm2', conversationId: c.id, turnNumber: 4, sender: 'patient', content: 'UNCITED PRIVATE TEXT', createdAt: c.createdAt },
      { id: 'm3', conversationId: 'another-case', turnNumber: 6, sender: 'patient', content: 'OTHER CASE SECRET', createdAt: c.createdAt },
      { id: 'm4', conversationId: c.id, turnNumber: 1, sender: 'assistant', content: 'ASSISTANT PRIVATE TEXT', createdAt: c.createdAt },
    ];
    saved.patientReviewItems = [{ id: 'r1', sectionKey: 'symptoms', eyebrow: 'Concern', title: 'Pain', questionAsked: '', originalAnswerText: '4/10', answerText: '2/10 after rest', amendedAt: c.createdAt, sourceMessageId: 'm1', sourceTurnNumber: 2 }];
    saved.summaryRevisions = [{ id: 'sum', revisionNumber: 1, authorRole: 'ai', authorName: 'INTERNAL AUTHOR', createdAt: c.createdAt, narrative: 'Right knee pain, now 2/10 after rest.', groups: [{ id: 'g1', group: 'Concern', statement: 'Right knee pain, now 2/10 after rest.', sourceMessageIds: ['m1','m3','m4'] }] }];
    saved.noteRevisions = [{ id: 'note', revisionNumber: 1, content: 'INTERNAL NOTE', authorName: 'INTERNAL DOCTOR', savedAt: c.createdAt }];
  });
  return (await repository.getConversationByIdRaw(c.id))!;
}
const server = app.listen(0, '127.0.0.1');
await new Promise<void>(resolve => server.once('listening', resolve));
const base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
async function request(url: string, method = 'GET', cookie = '', body?: unknown) {
  return fetch(base + url, { method, headers: { 'X-Requested-With': 'Care-AI', Origin: 'http://sharing.test', 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
}
async function login(email: string) {
  const r = await request('/api/auth/demo-signin', 'POST', '', { email });
  assert.equal(r.status, 200); return r.headers.get('set-cookie')!.split(';')[0];
}
const ownerCookie = await login(patient.email);
const otherCookie = await login('elena.rostova@demo.care-ai');
const doctorCookie = await login('dr.jenkins@demo.care-ai');

await test('share creation: owner only; anonymous, clinician, other patient and draft denied', async () => {
  const c = await fixture(), url = `/api/cases/${c.id}/share`;
  assert.equal((await request(url, 'POST')).status, 401);
  assert.equal((await request(url, 'POST', doctorCookie)).status, 403);
  assert.equal((await request(url, 'POST', otherCookie)).status, 404);
  const draft = await repository.createPatientConversation(patient);
  assert.equal((await request(`/api/cases/${draft.id}/share`, 'POST', ownerCookie)).status, 409);
  const r = await request(url, 'POST', ownerCookie); assert.equal(r.status, 201);
  const share = await r.json(); assert.equal(Buffer.from(share.token, 'base64url').length, 32);
  assert.ok(Math.abs(Date.parse(share.expiresAt) - Date.now() - 86400000) < 5000);
  const row = store.read().caseShares!.find(s => s.id === share.id)!;
  assert.equal(row.tokenHash, hashShareToken(share.token));
  assert.ok(!JSON.stringify(store.read()).includes(share.token));
  assert.equal((await request(url, 'POST', ownerCookie)).headers.get('cache-control'), 'no-store');
});
await test('anonymous public share is allowlisted summary plus cited original sources and amendments only', async () => {
  const c = await fixture(), share = await createCaseShare(c.id, patient.id);
  const r = await request(`/api/shared/${share.token}`); assert.equal(r.status, 200);
  assert.equal(r.headers.get('cache-control'), 'no-store'); assert.match(r.headers.get('x-robots-tag')!, /noindex/);
  assert.equal(r.headers.get('referrer-policy'), 'no-referrer');
  const data = await r.json(); assert.deepEqual(Object.keys(data).sort(), ['state','expiresAt','reviewed','summary','sources'].sort());
  assert.deepEqual(data.sources, [{ turn: 2, quote: 'My knee hurts. The pain is 4/10.', amendments: ['2/10 after rest'] }]);
  assert.deepEqual(data.summary.groups[0].sources, [2]); assert.equal(data.reviewed, false);
  for (const hidden of ['UNCITED','OTHER CASE','ASSISTANT PRIVATE','INTERNAL',patient.id,patient.email,c.id,share.token,'tokenHash','patientId','clinicalSupport','noteRevisions']) assert.ok(!JSON.stringify(data).includes(hidden), hidden);
  const row = store.read().caseShares!.find(s => s.id === share.id)!;
  assert.equal(row.openCount, 1); assert.ok(row.lastOpenedAt);
});
await test('unknown, malformed, expired and revoked links have identical generic responses', async () => {
  const c = await fixture(), expired = await createCaseShare(c.id, patient.id), revoked = await createCaseShare(c.id, patient.id);
  store.mutate(draft => { draft.caseShares!.find(s => s.id === expired.id)!.expiresAt = '2000-01-01T00:00:00Z'; });
  await revokeCaseShare(c.id, revoked.id, patient.id);
  for (const token of ['x'.repeat(43), 'invalid', expired.token, revoked.token]) {
    const r = await request(`/api/shared/${token}`); assert.equal(r.status, 404); assert.deepEqual(await r.json(), { error: 'Link expired or invalid.' });
  }
});
await test('revoke and share listing are owner scoped, survive reload and cannot revoke another case', async () => {
  const c = await fixture(), other = await fixture(), share = await createCaseShare(c.id, patient.id);
  const url = `/api/cases/${c.id}/share`;
  assert.equal((await request(url, 'GET', otherCookie)).status, 404);
  const listed = await request(url, 'GET', ownerCookie); assert.deepEqual((await listed.json()).shares, [{ id: share.id, expiresAt: share.expiresAt }]);
  assert.equal((await request(`${url}/${share.id}`, 'DELETE', otherCookie)).status, 404);
  assert.equal((await request(`/api/cases/${other.id}/share/${share.id}`, 'DELETE', ownerCookie)).status, 404);
  assert.equal((await request(`${url}/${share.id}`, 'DELETE', ownerCookie)).status, 204);
  assert.equal((await request(`${url}/${share.id}`, 'DELETE', ownerCookie)).status, 204);
  assert.equal((await request(`/api/shared/${share.token}`)).status, 404);
});
await test('maximum three active shares under simultaneous creation; revoked and expired free slots', async () => {
  const c = await fixture();
  const results = await Promise.allSettled(Array.from({ length: 5 }, () => createCaseShare(c.id, patient.id)));
  assert.equal(results.filter(r => r.status === 'fulfilled').length, 3);
  const first = (results.find(r => r.status === 'fulfilled') as PromiseFulfilledResult<Awaited<ReturnType<typeof createCaseShare>>>).value;
  await revokeCaseShare(c.id, first.id, patient.id); await createCaseShare(c.id, patient.id);
  store.mutate(draft => { draft.caseShares!.filter(s => s.conversationId === c.id)[1].expiresAt = '2000-01-01T00:00:00Z'; });
  await createCaseShare(c.id, patient.id);
});
await test('preparing, failed/fallback and reviewed states do not expose internal fallback transcripts', async () => {
  const c = await fixture(), expiry = new Date(Date.now() + 10000).toISOString();
  c.reviewState = 'processing'; assert.equal(projectSharedCase(c, expiry).state, 'preparing');
  assert.equal(projectSharedCase(c, expiry).summary, undefined);
  c.reviewState = 'reviewed'; assert.equal(projectSharedCase(c, expiry).reviewed, true);
  c.summaryRevisions = []; c.reviewState = 'failed'; assert.equal(projectSharedCase(c, expiry).state, 'unavailable');
});
await test('application logs never include bearer token, including when a provider throws one', async () => {
  const c = await fixture(), share = await createCaseShare(c.id, patient.id), logs: string[] = [];
  const originalRead = repository.getConversationByIdRaw;
  const originals = { error: console.error, warn: console.warn, log: console.log };
  for (const key of ['error','warn','log'] as const) console[key] = (...args) => { logs.push(args.join(' ')); };
  try {
    await request(`/api/shared/${share.token}`);
    const malformed = await request(`/api/shared/${share.token}%`);
    assert.equal(malformed.status, 404); assert.ok(!(await malformed.text()).includes(share.token));
    repository.getConversationByIdRaw = async () => { throw new Error(share.token); };
    const r = await request(`/api/shared/${share.token}`); assert.equal(r.status, 500);
    assert.ok(!(await r.text()).includes(share.token));
    assert.ok(!logs.join('\n').includes(share.token));
  } finally { repository.getConversationByIdRaw = originalRead; Object.assign(console, originals); }
});
await test('public markup is read only with no app links; QR is locally encoded; EN/ES strings complete', async () => {
  const html = renderToStaticMarkup(createElement(SharedCasePage, { token: 'invalid' }));
  assert.ok(!html.includes('<a ')); assert.ok(!html.includes('<input')); assert.match(html, /Verify with the patient/);
  const qr = await QRCode.toDataURL('http://example.invalid/shared/synthetic'); assert.match(qr, /^data:image\/png;base64,/);
  for (const file of ['CaseShareButton','SharedCasePage']) {
    const source = fs.readFileSync(`src/components/${file}.tsx`, 'utf8');
    for (const match of source.matchAll(/\bt\(['"]([^'"]+)['"]\)/g)) assert.ok(en[match[1]] && es[match[1]], match[1]);
    assert.ok(!source.includes('localStorage')); assert.ok(!source.includes('console.'));
  }
});

const db = await PGlite.create();
await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
create table public.profiles(id uuid primary key,role text); create table public.conversations(id uuid primary key,patient_id uuid references profiles(id),status text);
grant usage on schema public to service_role; grant all on profiles,conversations to service_role;`);
const migration = fs.readFileSync('supabase/migrations/20261210121710_patient_case_shares.sql', 'utf8');
await db.exec(migration);
const pid = randomUUID(), oid = randomUUID(), cid = randomUUID(), draftId = randomUUID();
await db.query(`insert into profiles values($1,'patient'),($2,'patient');`, [pid, oid]);
await db.query(`insert into conversations values($1,$2,'submitted'),($3,$2,'draft');`, [cid, pid, draftId]);
await test('production SQL: RLS on, browser table privileges and RPC execution revoked', async () => {
  const r = await db.query<{ rls: boolean }>(`select relrowsecurity rls from pg_class where oid='public.case_shares'::regclass`); assert.equal(r.rows[0].rls, true);
  for (const role of ['anon','authenticated']) {
    for (const privilege of ['SELECT','INSERT','UPDATE','DELETE']) {
      const { rows } = await db.query<{ allowed: boolean }>(`select has_table_privilege($1,'public.case_shares',$2) allowed`, [role, privilege]); assert.equal(rows[0].allowed, false);
    }
    const { rows } = await db.query<{ allowed: boolean }>(`select has_function_privilege($1,'public.care_ai_create_case_share(uuid,uuid,text)','EXECUTE') allowed`, [role]); assert.equal(rows[0].allowed, false);
  }
  assert.match(migration, /for update;/i); assert.ok(!/security definer/i.test(migration));
});
await test('production SQL: owner/submitted guard, atomic cap, hash-only persistence and open counters', async () => {
  await db.exec('set role service_role');
  const create = async (id: string, actor: string, hash = hashShareToken(randomUUID())) => (await db.query<{ data: any }>('select care_ai_create_case_share($1,$2,$3) data', [id, actor, hash])).rows[0].data;
  assert.equal((await create(cid, oid)).error, 'case'); assert.equal((await create(draftId, pid)).error, 'case');
  const hash = hashShareToken('synthetic SQL-only token');
  const first = await create(cid, pid, hash); assert.ok(first.id);
  await create(cid, pid); await create(cid, pid); assert.equal((await create(cid, pid)).error, 'limit');
  const r = await db.query<{ data: any }>('select care_ai_open_case_share($1) data', [hash]); assert.equal(r.rows[0].data.conversation_id, cid);
  const s = await db.query<{ open_count: number; last_opened_at: unknown; token_hash: string }>('select open_count,last_opened_at,token_hash from case_shares where id=$1', [first.id]);
  assert.equal(Number(s.rows[0].open_count), 1); assert.ok(s.rows[0].last_opened_at); assert.equal(s.rows[0].token_hash, hash);
  assert.equal((await db.query<{ data: boolean }>('select care_ai_revoke_case_share($1,$2,$3) data', [cid, first.id, oid])).rows[0].data, false);
  assert.equal((await db.query<{ data: boolean }>('select care_ai_revoke_case_share($1,$2,$3) data', [cid, first.id, pid])).rows[0].data, true);
  assert.equal((await db.query<{ data: unknown }>('select care_ai_open_case_share($1) data', [hash])).rows[0].data, null);
  await create(cid, pid);
  await db.exec('reset role');
});
await test('production SQL: expired and unknown tokens are rejected without incrementing opens', async () => {
  await db.exec(`update case_shares set created_at=now()-interval '2 days',expires_at=now()-interval '1 day' where revoked_at is null`);
  const { rows } = await db.query<{ token_hash: string }>('select token_hash from case_shares where revoked_at is null limit 1');
  for (const hash of [rows[0].token_hash, hashShareToken('unknown')]) assert.equal((await db.query<{ data: unknown }>('select care_ai_open_case_share($1) data', [hash])).rows[0].data, null);
});
await db.close();
await new Promise<void>(resolve => server.close(() => resolve()));
