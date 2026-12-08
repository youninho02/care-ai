// Trusted, explicitly run administrator setup for the synthetic role-play demo.
// Never imported by the HTTP server. Credentials stay in ignored private/.
import '../server/config.ts';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { APP_ROOT } from '../server/config.ts';
import { createSupabaseDataClient } from '../server/supabase.ts';
const client = createSupabaseDataClient();
const privateDir = path.join(APP_ROOT, 'private');
fs.mkdirSync(privateDir, { recursive: true });
const credentialPath = path.join(privateDir, 'netlify-demo-accounts.json');
const definitions = [
  { email: 'dr.jenkins@demo.care-ai', name: 'Dr. Sarah Jenkins', role: 'clinician' },
  { email: 'marcus.vance@demo.care-ai', name: 'Marcus Vance', role: 'patient' },
  { email: 'elena.rostova@demo.care-ai', name: 'Elena Rostova', role: 'patient' },
  { email: 'david.kim@demo.care-ai', name: 'David Kim', role: 'patient' },
  { email: 'amira.patel@demo.care-ai', name: 'Amira Patel', role: 'patient' },
];
const credentials: any[] = fs.existsSync(credentialPath)
  ? JSON.parse(fs.readFileSync(credentialPath, 'utf8')) : [];
const save = () => fs.writeFileSync(credentialPath, JSON.stringify(credentials, null, 2), { mode: 0o600 });
let clinicianId: string | undefined;
for (const item of definitions) {
  const existing = await client.from('profiles').select('id,role').eq('email', item.email).maybeSingle();
  if (existing.error) throw Error('Profile lookup failed');
  let credential = credentials.find(x => x.email === item.email);
  if (existing.data && !credential) throw Error('Existing demo account has no saved local credential; refusing password reset');
  if (!credential) { credential = { ...item, password: crypto.randomBytes(20).toString('base64url') }; credentials.push(credential); save(); }
  let id = existing.data?.id;
  if (!id) {
    const created = await client.auth.admin.createUser({ email: item.email, password: credential.password,
      email_confirm: true, user_metadata: { name: item.name, full_name: item.name } });
    if (created.error || !created.data.user) throw Error('Unable to create synthetic demo account');
    id = created.data.user.id;
  }
  if (item.role === 'clinician') clinicianId = id;
  const updated = await client.from('profiles').update({
    role: item.role, name: item.name, full_name: item.name,
    initials: item.name.split(' ').filter(x => x !== 'Dr.').map(x => x[0]).join(''),
    clinician_title: item.role === 'clinician' ? 'GP Consultant · Shared Clinic Account' : null,
    ...(item.role === 'patient' ? { assigned_clinician_id: clinicianId } : {}),
  }).eq('id', id);
  if (updated.error) throw Error('Unable to configure synthetic demo profile');
  credential.id = id; save();
  console.log('Prepared synthetic ' + item.role + ' account');
}
// The existing account retains its role and profile; give unassigned patients a reviewer.
const assigned = await client.from('profiles').update({ assigned_clinician_id: clinicianId })
  .eq('role', 'patient').is('assigned_clinician_id', null);
if (assigned.error) throw Error('Unable to assign reviewer to existing unassigned patients');
fs.writeFileSync(path.join(privateDir, 'netlify-demo-logins.txt'),
  'Care AI synthetic role-play demo\nhttps://care-ai-react.netlify.app\n\n' +
  credentials.map(c => `${c.name} (${c.role})\nEmail: ${c.email}\nPassword: ${c.password}\n`).join('\n'), { mode: 0o600 });
console.log('Demo logins saved in ignored private/netlify-demo-logins.txt; values withheld.');
