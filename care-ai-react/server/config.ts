import dotenv from 'dotenv';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const APP_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
);
// Host-injected secrets win; .env.local overrides .env, before any store/client is imported.
if (!(
  process.env.NODE_ENV === 'test' && process.env.CARE_AI_SKIP_ENV === 'true'
)) {
  dotenv.config({
    path: [path.join(APP_ROOT, '.env.local'), path.join(APP_ROOT, '.env')],
    quiet: true,
  });
}
export const DATA_DIR = path.resolve(
  process.env.CARE_AI_DATA_DIR || path.join(APP_ROOT, 'data'),
);
export function getSessionSecret(): Buffer {
  const configured = process.env.SESSION_SECRET?.trim();
  if (configured) {
    if (configured.length < 32)
      throw new Error('SESSION_SECRET must contain at least 32 characters.');
    return crypto.createHash('sha256').update(configured).digest();
  }
  if (process.env.NODE_ENV === 'production' || process.env.SUPABASE_URL) {
    throw new Error(
      'Set a persistent SESSION_SECRET (32+ random characters) for hosted/Supabase sessions.',
    );
  }
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const secretPath = path.join(DATA_DIR, 'session-key');
  try {
    fs.writeFileSync(secretPath, crypto.randomBytes(32), {
      flag: 'wx',
      mode: 0o600,
    });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
  }
  const key = fs.readFileSync(secretPath);
  if (key.length !== 32) throw new Error('Local session key is invalid.');
  return key;
}
export const GEMINI_MODEL =
  process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite';
