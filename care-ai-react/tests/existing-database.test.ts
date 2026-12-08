import assert from 'node:assert/strict';
import { test } from 'node:test';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
// Metadata only, captured read-only from the existing Care AI project. No account/case data.
const shape = JSON.parse(
  fs.readFileSync('tests/fixtures/existing-supabase-shape.json', 'utf8'),
);
const db = await PGlite.create();
await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
create schema auth;create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb default '{}');
create function auth.uid() returns uuid language sql stable as $$ select null::uuid $$;
create function auth.role() returns text language sql stable as $$ select current_user::text $$;
grant usage on schema public,auth to service_role,anon,authenticated;
grant execute on function auth.uid(),auth.role() to service_role,anon,authenticated;`);
const quote = (s: string) => '"' + s.replaceAll('"', '""') + '"';
for (const t of shape) {
  const columns = t.columns.map((c: any) => {
    const type = c.format.startsWith('_') ? c.format.slice(1) + '[]' : c.format;
    let sql = `${quote(c.name)} ${type}`;
    if (!c.options.includes('nullable')) sql += ' not null';
    if (c.default_value && !c.options.includes('generated'))
      sql += ' default ' + c.default_value;
    if (c.options.includes('unique')) sql += ' unique';
    if (c.check) sql += ' check (' + c.check + ')';
    return sql;
  });
  if (t.primary_keys.length)
    columns.push('primary key (' + t.primary_keys.map(quote).join(',') + ')');
  await db.exec(`create table ${t.name} (${columns.join(',')})`);
}
// Supabase lists incoming and outgoing foreign keys; deduplicate before installing.
const seen = new Set<string>();
for (const t of shape)
  for (const fk of t.foreign_key_constraints) {
    if (seen.has(fk.name)) continue;
    seen.add(fk.name);
    await db.exec(
      `alter table ${fk.source_table} add constraint ${quote(fk.name)} foreign key (${fk.source_columns.map(quote).join(',')}) references ${fk.target_table} (${fk.target_columns.map(quote).join(',')})`,
    );
  }
await db.exec(
  `create function public.handle_new_user() returns trigger language plpgsql as $$ begin return new; end $$;create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();`,
);
await test('compatibility and hardening work on a replica of the actual existing schema', async () => {
  await db.exec(
    fs.readFileSync('supabase/migrations/20261201_compatibility.sql', 'utf8'),
  );
  await db.exec(
    fs.readFileSync('supabase/migrations/20261201_hardening.sql', 'utf8'),
  );
});
const doctor = crypto.randomUUID(),
  patient = crypto.randomUUID(),
  cid = crypto.randomUUID(),
  mid = crypto.randomUUID();
await db.query('insert into auth.users values($1,$2,$3)', [
  doctor,
  'doctor-test@demo.care-ai',
  '{"name":"Test doctor"}',
]);
await db.query("update public.profiles set role='clinician' where id=$1", [
  doctor,
]);
await db.query('insert into auth.users values($1,$2,$3)', [
  patient,
  'patient-test@demo.care-ai',
  '{"name":"Test patient","role":"clinician"}',
]);
const c: any = {
  id: cid,
  caseCode: '#DB-TEST',
  patientId: patient,
  assignedClinicianId: doctor,
  title: 'Synthetic concern',
  status: 'draft',
  reviewState: 'draft',
  revision: 1,
  patientConfirmedAck: false,
  createdAt: '2026-12-01T10:00:00Z',
  updatedAt: '2026-12-01T10:00:00Z',
  activeJob: null,
  messages: [
    {
      id: mid,
      turnNumber: 1,
      sender: 'patient',
      content: 'Synthetic concern',
      createdAt: '2026-12-01T10:00:00Z',
    },
  ],
  patientReviewItems: [],
  summaryRevisions: [],
  noteRevisions: [],
  clinicalSupport: null,
};
await db.exec('set role service_role');
await test('UUID identifiers, full names, assignment and clinical columns persist compatibly', async () => {
  const p = await db.query<{
    name: string;
    full_name: string;
    role: string;
    assigned_clinician_id: string;
  }>(
    'select name,full_name,role,assigned_clinician_id from profiles where id=$1',
    [patient],
  );
  assert.equal(p.rows[0].name, p.rows[0].full_name);
  assert.equal(p.rows[0].role, 'patient');
  assert.equal(p.rows[0].assigned_clinician_id, doctor);
  await db.query('select care_ai_save_conversation($1,$2,$3)', [
    cid,
    -1,
    JSON.stringify(c),
  ]);
  c.status = 'submitted';
  c.reviewState = 'needs_review';
  c.submittedAt = '2026-12-01T10:01:00Z';
  c.clinicalSupport = {
    id: crypto.randomUUID(),
    revision: 1,
    generatedAt: '2026-12-01T10:01:00Z',
    modelVersion: 'test',
    protocolVersion: 'test',
    suggestions: [],
    abstentions: [],
    urgencyProse: null,
  };
  await db.query('select care_ai_save_conversation($1,$2,$3)', [
    cid,
    0,
    JSON.stringify(c),
  ]);
  const output = await db.query<{ input_revision: number }>(
    'select input_revision from clinical_support_outputs where conversation_id=$1',
    [cid],
  );
  assert.equal(output.rows[0].input_revision, 1);
});
await test('saved facts retain message foreign keys across later snapshots and reviews', async () => {
  const fact = {
    id: crypto.randomUUID(),
    patientId: patient,
    category: 'Medication',
    status: 'Active',
    value: 'Synthetic medicine',
    sourceConversationId: cid,
    sourceSessionLabel: c.title,
    sourceDate: c.submittedAt,
    sourceMessageId: mid,
    confirmedBy: 'Clinician Confirmed',
    confirmerName: 'Test doctor',
    confirmedAt: '2026-12-01T10:02:00Z',
  };
  await db.query('select care_ai_confirm_fact($1)', [JSON.stringify(fact)]);
  c.noteRevisions = [
    {
      id: crypto.randomUUID(),
      revisionNumber: 1,
      content: 'Synthetic note',
      authorName: 'Test doctor',
      savedAt: '2026-12-01T10:03:00Z',
    },
  ];
  c.reviewedBy = 'Test doctor';
  c.reviewedById = doctor;
  c.reviewedAt = '2026-12-01T10:04:00Z';
  c.reviewState = 'reviewed';
  await db.query('select care_ai_save_conversation($1,$2,$3)', [
    cid,
    1,
    JSON.stringify(c),
  ]);
  assert.equal(
    (await db.query('select * from confirmed_facts where id=$1', [fact.id]))
      .rows.length,
    1,
  );
  const row = await db.query<{ reviewed_by: string; reviewed_by_name: string }>(
    'select reviewed_by,reviewed_by_name from conversations where id=$1',
    [cid],
  );
  assert.equal(row.rows[0].reviewed_by, doctor);
  assert.equal(row.rows[0].reviewed_by_name, 'Test doctor');
});
await db.close();
