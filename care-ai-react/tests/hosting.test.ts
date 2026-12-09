import assert from 'node:assert/strict';
import { test } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';

process.env.NODE_ENV = 'test';
process.env.CARE_AI_SKIP_ENV = 'true';
process.env.CARE_AI_HOSTED = 'true';
process.env.CARE_AI_DATA_DIR = fs.mkdtempSync(path.resolve('verification/test-state-'));
process.env.SESSION_SECRET = 'synthetic-hosting-test-session-secret-32-characters';
process.env.APP_URL = 'http://hosting.test';
delete process.env.SUPABASE_URL;
delete process.env.SUPABASE_ANON_KEY;
delete process.env.SUPABASE_PUBLISHABLE_KEY;
delete process.env.DEMO_ACCOUNT_PASSWORD;
const { app, configureBackgroundWork } = await import('../server.ts');
const { repository } = await import('../server/repository.ts');
const { setTestGeminiClient } = await import('../server/gemini.ts');

await test('hosted response registers durable generation with the request lifetime hook', async () => {
  const pending: Promise<void>[] = [];
  configureBackgroundWork(() => work => { pending.push(work); });
  setTestGeminiClient({ models: { generateContent: async () => ({ text: 'Thanks for explaining. When did the knee pain begin?' }) } } as any);
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>(resolve => server.once('listening', resolve));
  const address = server.address() as { port: number };
  const base = `http://127.0.0.1:${address.port}`;
  let cookie = '';
  async function post(url: string, body: unknown) {
    const response = await fetch(base + url, { method: 'POST', headers: {
      'Content-Type': 'application/json', 'X-Requested-With': 'Care-AI',
      Origin: 'http://hosting.test', ...(cookie ? { Cookie: cookie } : {}),
    }, body: JSON.stringify(body) });
    if (response.headers.get('set-cookie')) cookie = response.headers.get('set-cookie')!.split(';')[0];
    return { status: response.status, data: await response.json() as any };
  }
  try {
    const health=await fetch(base+'/api/health'); assert.equal(health.status,200); assert.deepEqual(Object.keys(await health.json()).sort(),['databaseReachable','geminiKeyConfigured','model']);
    assert.equal((await post('/api/auth/demo-signin', { email: 'marcus.vance@demo.care-ai' })).status, 200);
    const draft = await post('/api/patient/conversations', {});
    assert.equal(draft.status, 201);
    const offset = pending.length;
    const sent = await post(`/api/patient/conversations/${draft.data.conversation.id}/messages`, {
      content: 'My knee hurts after a walk.', clientRequestId: 'hosting-job-once',
    });
    assert.equal(sent.status, 202);
    assert.ok(pending.length > offset);
    await Promise.all(pending);
    const saved = await repository.getConversationByIdRaw(draft.data.conversation.id);
    assert.equal(saved!.messages.filter(m => m.sender === 'patient').length, 1);
    assert.ok(saved!.messages.some(m => m.content.includes('When did the knee pain begin?')));
    assert.notEqual(saved!.activeJob?.status, 'pending');
    const anonymous = await fetch(base + '/api/clinician/patients');
    assert.equal(anonymous.status, 401);
    assert.equal(anonymous.headers.get('cache-control'), 'no-store');
  } finally {
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
});
