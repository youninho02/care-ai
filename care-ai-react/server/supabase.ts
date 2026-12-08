import crypto from 'crypto';
import { getSessionSecret } from './config.ts';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

let cookieCipherKey: Buffer | undefined;
function cipherKey() {
  return (cookieCipherKey ??= getSessionSecret());
}

export interface SupabaseCookieTokens {
  accessToken: string;
  refreshToken: string;
}

export function getSupabaseConfig(): {
  url: string;
  anonKey: string;
} | null {
  const url = process.env.SUPABASE_URL?.trim() ?? '';
  const anonKey =
    (
      process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY
    )?.trim() ?? '';
  if (Boolean(url) !== Boolean(anonKey))
    throw new Error(
      'Configure SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY (or the legacy SUPABASE_ANON_KEY); partial configuration cannot use local fallback.',
    );
  if (!url || !anonKey) {
    return null;
  }
  if (!/^https:\/\//.test(url) || /MY_|your-project/.test(url))
    throw new Error('SUPABASE_URL must be the existing project HTTPS URL.');
  return { url, anonKey };
}

// Only the Express backend may write clinical data. Browser JWTs cannot bypass its invariants.
export function createSupabaseDataClient(
  _accessToken?: string,
): SupabaseClient {
  const cfg = getSupabaseConfig();
  const key = (
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY
  )?.trim();
  if (!cfg || !key)
    throw new Error(
      'Supabase data access requires a server-only SUPABASE_SERVICE_ROLE_KEY.',
    );
  return createClient(cfg.url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseConfig() !== null;
}

export function createSupabaseAnonClient(): SupabaseClient {
  const cfg = getSupabaseConfig();
  if (!cfg) {
    throw new Error(
      'Supabase environment variables (SUPABASE_URL, SUPABASE_ANON_KEY) are not configured.',
    );
  }
  return createClient(cfg.url, cfg.anonKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

export function createSupabaseUserClient(accessToken: string): SupabaseClient {
  const cfg = getSupabaseConfig();
  if (!cfg) {
    throw new Error(
      'Supabase environment variables (SUPABASE_URL, SUPABASE_ANON_KEY) are not configured.',
    );
  }
  return createClient(cfg.url, cfg.anonKey, {
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

export function sealSessionCookiePayload(tokens: SupabaseCookieTokens): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', cipherKey(), iv);
  const plaintext = JSON.stringify(tokens);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, 'utf8'),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, encrypted]).toString('base64url');
}

export function unsealSessionCookiePayload(
  rawCookie: string,
): SupabaseCookieTokens | null {
  try {
    const buf = Buffer.from(rawCookie, 'base64url');
    if (buf.length < 29) return null;
    const iv = buf.subarray(0, 12);
    const tag = buf.subarray(12, 28);
    const ciphertext = buf.subarray(28);
    const decipher = crypto.createDecipheriv('aes-256-gcm', cipherKey(), iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([
      decipher.update(ciphertext),
      decipher.final(),
    ]).toString('utf8');
    const parsed = JSON.parse(decrypted) as Partial<SupabaseCookieTokens>;
    if (
      typeof parsed.accessToken === 'string' &&
      typeof parsed.refreshToken === 'string'
    ) {
      return {
        accessToken: parsed.accessToken,
        refreshToken: parsed.refreshToken,
      };
    }
    return null;
  } catch {
    return null;
  }
}
