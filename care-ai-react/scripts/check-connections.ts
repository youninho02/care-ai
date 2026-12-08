import '../server/config.ts';
import { GEMINI_MODEL, getSessionSecret } from '../server/config.ts';
import {
  createSupabaseAnonClient,
  createSupabaseDataClient,
  getSupabaseConfig,
} from '../server/supabase.ts';
import { GoogleGenAI } from '@google/genai';
const results: Record<string, unknown> = {};
try {
  getSessionSecret();
  results.sessions = { status: 'passed', persistent: true };
} catch {
  results.sessions = {
    status: 'failed',
    reason: 'Persistent SESSION_SECRET missing/invalid',
  };
}
const apiKey = process.env.GEMINI_API_KEY?.trim();
if (!apiKey || /MY_|your[_-]/i.test(apiKey))
  results.gemini = {
    status: 'missing',
    reason: 'Server GEMINI_API_KEY required',
  };
else
  try {
    const ai = new GoogleGenAI({ apiKey });
    const model = await ai.models.get({ model: GEMINI_MODEL });
    results.gemini = {
      status: 'passed',
      model: model.name ?? GEMINI_MODEL,
      check: 'model metadata request',
    };
    if (process.argv.includes('--live')) {
      const reply = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: 'Synthetic connection test only: reply with CARE_AI_OK.',
        config: { maxOutputTokens: 64 },
      });
      results.gemini = {
        status: reply.text?.includes('CARE_AI_OK') ? 'passed' : 'failed',
        model: GEMINI_MODEL,
        check: 'live synthetic response',
      };
    }
  } catch (error) {
    results.gemini = {
      status: 'failed',
      model: GEMINI_MODEL,
      reason: 'Provider rejected or could not complete request',
      code: (error as { status?: number }).status ?? 'unavailable',
    };
  }
try {
  const config = getSupabaseConfig();
  if (!config)
    results.supabase = {
      status: 'missing',
      reason:
        'No Supabase project URL/publishable key in this app or host environment',
    };
  else {
    const response = await fetch(`${config.url}/auth/v1/settings`, {
      headers: { apikey: config.anonKey },
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw new Error('Auth connection failed');
    results.supabaseAuth = {
      status: 'passed',
      check: 'Existing project Auth endpoint accepts the configured public key',
    };
    const { error } = await createSupabaseDataClient()
      .from('conversations')
      .select('id')
      .limit(0);
    if (error) throw new Error('Database connection unavailable');
    results.supabase = {
      status: 'passed',
      auth: true,
      database: true,
      check: 'read-only backend access; no account or record changed',
    };
    const schema = await createSupabaseDataClient().rpc(
      'care_ai_schema_version',
    );
    results.databaseMigration = {
      status:
        schema.error || schema.data !== 20261201
          ? 'pending-approval'
          : 'passed',
      check:
        'Compatibility and hardening migrations must be applied before this repaired version starts',
    };
  }
} catch {
  results.supabase = {
    status: 'failed',
    reason:
      'Check Supabase URL, publishable key, server secret and hardening migration',
  };
}
// Print statuses only; never credentials, URLs with secrets, session tokens or provider error bodies.
console.log(
  JSON.stringify({ date: new Date().toISOString(), results }, null, 2),
);
if (process.argv.includes('--save')) {
  const fs = await import('node:fs');
  fs.mkdirSync('verification', { recursive: true });
  fs.writeFileSync(
    'verification/connections.json',
    JSON.stringify({ date: new Date().toISOString(), results }, null, 2),
  );
}
if (Object.values(results).some((r: any) => r.status !== 'passed'))
  process.exitCode = 2;
