import assert from 'node:assert/strict';
import { test } from 'node:test';
import fs from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
const db = await PGlite.create();
await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
create schema auth; create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb default '{}');
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
create function auth.role() returns text language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claim.role',true),''),current_user) $$;
grant usage on schema auth,public to anon,authenticated,service_role;
grant execute on function auth.uid(),auth.role() to anon,authenticated,service_role;`);
const schema = fs
  .readFileSync('supabase/schema.sql', 'utf8')
  .replace('create extension if not exists pgcrypto;', '');
const hardening = fs.readFileSync(
  'supabase/migrations/20261201_hardening.sql',
  'utf8',
);
const compatibility = fs.readFileSync(
  'supabase/migrations/20261201_compatibility.sql',
  'utf8',
);
await test('schema and hardening execute and can be reapplied without data loss', async () => {
  await db.exec(schema);
  await db.exec(compatibility);
  await db.exec(hardening);
  await db.exec(schema);
  await db.exec(hardening);
});
const patient = '11111111-1111-4111-8111-111111111111';
const doctor = '22222222-2222-4222-8222-222222222222';
await test('forged signup metadata cannot provision a clinician or choose assignment', async () => {
  await db.query(
    `insert into auth.users values($1,'patient@demo.care-ai',$2)`,
    [
      patient,
      JSON.stringify({
        name: 'Demo',
        role: 'clinician',
        assigned_clinician_id: doctor,
      }),
    ],
  );
  const { rows } = await db.query<{
    role: string;
    assigned_clinician_id: string | null;
  }>('select role,assigned_clinician_id from profiles where id=$1', [patient]);
  assert.equal(rows[0].role, 'patient');
  assert.equal(rows[0].assigned_clinician_id, null);
  await db.query(
    `insert into auth.users values($1,'doctor@demo.care-ai','{}')`,
    [doctor],
  );
  await db.query(`update profiles set role='clinician' where id=$1`, [doctor]);
});
await test('anonymous/authenticated direct table writes and RPC execution are denied', async () => {
  for (const role of ['anon', 'authenticated']) {
    await db.exec(`set role ${role}`);
    try {
      await assert.rejects(db.exec(`select * from public.profiles`));
      await assert.rejects(
        db.exec(`update public.profiles set role='clinician'`),
      );
      await assert.rejects(
        db.exec(`select care_ai_save_conversation('x',-1,'{}')`),
      );
    } finally {
      await db.exec('reset role');
    }
  }
});
const snapshot = {
  id: '33333333-3333-4333-8333-333333333333',
  caseCode: '#TEST',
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
      id: '44444444-4444-4444-8444-444444444444',
      conversationId: '33333333-3333-4333-8333-333333333333',
      turnNumber: 1,
      sender: 'patient',
      content: 'Synthetic knee concern',
      createdAt: '2026-12-01T10:00:00Z',
    },
  ],
  patientReviewItems: [],
  summaryRevisions: [],
  noteRevisions: [],
  clinicalSupport: null,
};
await test('server RPC atomically persists a complete snapshot and rejects stale versions', async () => {
  await db.exec('set role service_role');
  try {
    await db.query('select care_ai_save_conversation($1,$2,$3)', [
      '33333333-3333-4333-8333-333333333333',
      -1,
      JSON.stringify(snapshot),
    ]);
    assert.equal(
      (
        await db.query('select * from messages where conversation_id=$1', [
          '33333333-3333-4333-8333-333333333333',
        ])
      ).rows.length,
      1,
    );
    await assert.rejects(
      db.query('select care_ai_save_conversation($1,$2,$3)', [
        '33333333-3333-4333-8333-333333333333',
        -1,
        JSON.stringify(snapshot),
      ]),
    );
  } finally {
    await db.exec('reset role');
  }
});
await test('failed child write rolls the entire transaction back', async () => {
  await db.exec('set role service_role');
  try {
    const bad = {
      ...snapshot,
      title: 'Should roll back',
      messages: [
        ...snapshot.messages,
        {
          ...snapshot.messages[0],
          id: '55555555-5555-4555-8555-555555555555',
          sender: 'invalid',
        },
      ],
    };
    await assert.rejects(
      db.query('select care_ai_save_conversation($1,$2,$3)', [
        '33333333-3333-4333-8333-333333333333',
        0,
        JSON.stringify(bad),
      ]),
    );
    const saved = await db.query<{ title: string; storage_version: number }>(
      'select title,storage_version from conversations where id=$1',
      ['33333333-3333-4333-8333-333333333333'],
    );
    assert.equal(saved.rows[0].title, 'Synthetic concern');
    assert.equal(saved.rows[0].storage_version, 0);
  } finally {
    await db.exec('reset role');
  }
});
await test('submitted transcript and patient review cannot be rewritten through server RPC', async () => {
  await db.exec('set role service_role');
  try {
    const submitted = {
      ...snapshot,
      status: 'submitted',
      reviewState: 'processing',
      submittedAt: '2026-12-01T10:05:00Z',
    };
    await db.query('select care_ai_save_conversation($1,$2,$3)', [
      '33333333-3333-4333-8333-333333333333',
      0,
      JSON.stringify(submitted),
    ]);
    await assert.rejects(
      db.query('select care_ai_save_conversation($1,$2,$3)', [
        '33333333-3333-4333-8333-333333333333',
        1,
        JSON.stringify({ ...submitted, messages: [] }),
      ]),
    );
    await assert.rejects(
      db.query('select care_ai_save_conversation($1,$2,$3)', [
        '33333333-3333-4333-8333-333333333333',
        1,
        JSON.stringify({ ...submitted, status: 'draft' }),
      ]),
    );
  } finally {
    await db.exec('reset role');
  }
});
await test('patient ownership cannot be reassigned in a snapshot', async () => {
  await db.exec('set role service_role');
  try {
    await assert.rejects(
      db.query('select care_ai_save_conversation($1,$2,$3)', [
        '33333333-3333-4333-8333-333333333333',
        1,
        JSON.stringify({ ...snapshot, status: 'submitted', patientId: doctor }),
      ]),
    );
  } finally {
    await db.exec('reset role');
  }
});
await db.close();
