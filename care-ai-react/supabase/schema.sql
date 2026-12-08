-- Care-AI Supabase PostgreSQL + Supabase Auth Schema (Project URL + Anon Key / RLS Mode)
-- Run this script in your Supabase Project -> SQL Editor.

create extension if not exists pgcrypto;

-- 1. User profiles linked 1-to-1 with Supabase Auth users
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text unique not null,
  name text not null,
  full_name text not null default '',
  role text not null default 'patient' check (role in ('patient', 'clinician')),
  initials text not null,
  age_sex_label text,
  nhs_display_id text,
  clinician_title text,
  assigned_clinician_id uuid references public.profiles(id) on delete set null,
  acknowledged_onboarding boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_profiles_role_clinician
  on public.profiles (role, assigned_clinician_id);

-- Prevent users from escalating their own role via client/RLS updates
create or replace function public.protect_profile_role_and_assignment()
returns trigger
language plpgsql
as $$
begin
  if auth.uid() = old.id then
    new.role := old.role;
    new.assigned_clinician_id := old.assigned_clinician_id;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_profile_role on public.profiles;
create trigger trg_protect_profile_role
  before update on public.profiles
  for each row execute procedure public.protect_profile_role_and_assignment();

-- Automatically provision a profile row whenever a user signs up via Supabase Auth
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  raw_name text;
  computed_initials text;
  default_clinician_id uuid;
  requested_role text;
  generated_nhs text;
begin
  raw_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
    split_part(coalesce(new.email, 'User'), '@', 1)
  );

  computed_initials := upper(
    left(split_part(raw_name, ' ', 1), 1) ||
    coalesce(nullif(left(split_part(raw_name, ' ', 2), 1), ''), '')
  );
  if length(computed_initials) = 0 then
    computed_initials := 'CA';
  end if;

  requested_role := case
    when new.raw_user_meta_data ->> 'role' = 'clinician' then 'clinician'
    else 'patient'
  end;

  if requested_role = 'patient' then
    select id into default_clinician_id
    from public.profiles
    where role = 'clinician'
    order by created_at asc
    limit 1;

    generated_nhs := coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'nhs_display_id'), ''),
      'NHS #' || lpad((100 + floor(random() * 900))::int::text, 3, '0') || '-' ||
      lpad((100 + floor(random() * 900))::int::text, 3, '0') || '-' ||
      lpad((10 + floor(random() * 90))::int::text, 2, '0')
    );
  end if;

  insert into public.profiles (
    id,
    email,
    name,
    role,
    initials,
    age_sex_label,
    nhs_display_id,
    clinician_title,
    assigned_clinician_id,
    acknowledged_onboarding
  )
  values (
    new.id,
    lower(new.email),
    raw_name,
    requested_role,
    computed_initials,
    nullif(trim(new.raw_user_meta_data ->> 'age_sex_label'), ''),
    generated_nhs,
    nullif(trim(new.raw_user_meta_data ->> 'clinician_title'), ''),
    coalesce(
      nullif(new.raw_user_meta_data ->> 'assigned_clinician_id', '')::uuid,
      default_clinician_id
    ),
    case
      when requested_role = 'clinician' then true
      else coalesce((new.raw_user_meta_data ->> 'acknowledged_onboarding')::boolean, false)
    end
  )
  on conflict (id) do nothing;

  -- If the first clinician joins after patients signed up, link unassigned patients to them
  if requested_role = 'clinician' and not exists (
    select 1 from public.profiles where role = 'clinician' and id <> new.id
  ) then
    update public.profiles
    set assigned_clinician_id = new.id
    where role = 'patient' and assigned_clinician_id is null;
  end if;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 2. Consultation conversations
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  case_code text not null,
  patient_id uuid not null references public.profiles(id) on delete cascade,
  assigned_clinician_id uuid references public.profiles(id) on delete set null,
  parent_conversation_id uuid references public.conversations(id) on delete set null,
  title text not null,
  status text not null default 'draft' check (status in ('draft', 'submitted')),
  review_state text not null default 'draft' check (review_state in ('draft', 'processing', 'needs_review', 'reviewed', 'failed')),
  revision integer not null default 1,
  patient_confirmed_ack boolean not null default false,
  submitted_at timestamptz,
  reviewed_at timestamptz,
  reviewed_by uuid,
  reviewed_by_name text,
  active_job jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_conversations_patient_updated
  on public.conversations (patient_id, updated_at desc);

create index if not exists idx_conversations_clinician_status
  on public.conversations (assigned_clinician_id, status, submitted_at desc);

-- 3. Transcript messages
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  turn_number integer not null,
  sender text not null check (sender in ('patient', 'assistant')),
  content text not null,
  original_content text,
  amended_at timestamptz,
  client_request_id text,
  created_at timestamptz not null default now()
);

create unique index if not exists idx_messages_client_request
  on public.messages (conversation_id, client_request_id)
  where client_request_id is not null;

create index if not exists idx_messages_conv_turn
  on public.messages (conversation_id, turn_number asc);

create index if not exists idx_messages_fts
  on public.messages using gin (to_tsvector('english', content));

-- 4. Pre-submission patient review items
create table if not exists public.patient_review_items (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  section_key text not null,
  eyebrow text not null,
  title text not null,
  question_asked text not null,
  answer_text text not null,
  original_answer_text text,
  amended_at timestamptz,
  source_message_id uuid not null,
  source_turn_number integer not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_review_items_conv
  on public.patient_review_items (conversation_id, source_turn_number asc);

-- 5. Summary revisions
create table if not exists public.summary_revisions (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  revision_number integer not null,
  author_role text not null check (author_role in ('ai', 'clinician')),
  author_name text not null,
  narrative text not null,
  groups jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_summary_revisions_conv
  on public.summary_revisions (conversation_id, revision_number asc);

-- 6. Clinical support outputs
create table if not exists public.clinical_support_outputs (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null unique references public.conversations(id) on delete cascade,
  revision integer not null,
  input_revision integer not null default 1,
  generated_at timestamptz not null default now(),
  model_version text not null,
  protocol_version text not null,
  validation_state text,
  suggestions jsonb not null default '[]'::jsonb,
  abstentions jsonb not null default '[]'::jsonb,
  urgency_prose jsonb
);

-- 7. Clinician note revisions
create table if not exists public.clinician_notes (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  revision_number integer not null,
  content text not null,
  author_name text not null,
  saved_at timestamptz not null default now()
);

create index if not exists idx_note_revisions_conv
  on public.clinician_notes (conversation_id, revision_number desc);

-- 8. Confirmed longitudinal patient facts
create table if not exists public.confirmed_facts (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.profiles(id) on delete cascade,
  category text not null check (category in ('Diagnosis', 'Medication', 'Allergy', 'Lifestyle', 'Surgical')),
  status text not null check (status in ('Active', 'Stopped', 'Resolved', 'Uncertain')),
  value text not null,
  source_conversation_id uuid not null,
  source_session_label text not null,
  source_date timestamptz not null,
  source_message_id uuid,
  confirmed_by text not null check (confirmed_by in ('Patient Confirmed', 'Clinician Confirmed')),
  confirmer_name text not null,
  confirmed_at timestamptz not null default now()
);

create index if not exists idx_confirmed_facts_patient
  on public.confirmed_facts (patient_id, confirmed_at desc);

-- 9. Audit trail
create table if not exists public.audit_events (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid references public.profiles(id) on delete set null,
  actor_role text not null check (actor_role in ('patient', 'clinician')),
  action text not null,
  target_id text not null,
  created_at timestamptz not null default now()
);

-- Row Level Security (RLS)
alter table public.profiles enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.patient_review_items enable row level security;
alter table public.summary_revisions enable row level security;
alter table public.clinical_support_outputs enable row level security;
alter table public.clinician_notes enable row level security;
alter table public.confirmed_facts enable row level security;
alter table public.audit_events enable row level security;

create or replace function public.get_my_assigned_clinician_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select assigned_clinician_id from public.profiles where id = auth.uid() limit 1;
$$;

-- Profiles
drop policy if exists "profiles_select_self_or_assigned" on public.profiles;
drop policy if exists "profiles_select_assigned_clinician" on public.profiles;
drop policy if exists "profiles_select_self_or_assigned" on public.profiles;
create policy "profiles_select_self_or_assigned"
  on public.profiles for select
  using (
    auth.uid() = id
    or assigned_clinician_id = auth.uid()
    or id = public.get_my_assigned_clinician_id()
  );

drop policy if exists "profiles_insert_self" on public.profiles;
drop policy if exists "profiles_insert_self" on public.profiles;
create policy "profiles_insert_self"
  on public.profiles for insert
  with check (auth.uid() = id and role = 'patient');

drop policy if exists "profiles_update_self" on public.profiles;
drop policy if exists "profiles_update_self" on public.profiles;
create policy "profiles_update_self"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Conversations
drop policy if exists "conversations_patient_all" on public.conversations;
drop policy if exists "conversations_patient_select" on public.conversations;
create policy "conversations_patient_select"
  on public.conversations for select
  using (patient_id = auth.uid());

drop policy if exists "conversations_patient_insert" on public.conversations;
create policy "conversations_patient_insert"
  on public.conversations for insert
  with check (patient_id = auth.uid());

drop policy if exists "conversations_patient_update" on public.conversations;
create policy "conversations_patient_update"
  on public.conversations for update
  using (patient_id = auth.uid())
  with check (patient_id = auth.uid());

drop policy if exists "conversations_patient_delete_draft" on public.conversations;
create policy "conversations_patient_delete_draft"
  on public.conversations for delete
  using (patient_id = auth.uid() and status = 'draft');

drop policy if exists "conversations_clinician_submitted" on public.conversations;
drop policy if exists "conversations_clinician_submitted" on public.conversations;
create policy "conversations_clinician_submitted"
  on public.conversations for select
  using (assigned_clinician_id = auth.uid() and status = 'submitted');

drop policy if exists "conversations_clinician_update" on public.conversations;
drop policy if exists "conversations_clinician_update" on public.conversations;
create policy "conversations_clinician_update"
  on public.conversations for update
  using (assigned_clinician_id = auth.uid() and status = 'submitted')
  with check (assigned_clinician_id = auth.uid() and status = 'submitted');

-- Messages
drop policy if exists "messages_select_visible" on public.messages;
drop policy if exists "messages_select_visible" on public.messages;
create policy "messages_select_visible"
  on public.messages for select
  using (
    exists (
      select 1 from public.conversations c
      where c.id = messages.conversation_id
        and (c.patient_id = auth.uid() or (c.assigned_clinician_id = auth.uid() and c.status = 'submitted'))
    )
  );

drop policy if exists "messages_patient_insert_draft" on public.messages;
drop policy if exists "messages_patient_insert_draft" on public.messages;
create policy "messages_patient_insert_draft"
  on public.messages for insert
  with check (
    exists (
      select 1 from public.conversations c
      where c.id = messages.conversation_id
        and c.patient_id = auth.uid()
        and c.status = 'draft'
    )
  );

drop policy if exists "messages_patient_update_draft" on public.messages;
drop policy if exists "messages_patient_update_draft" on public.messages;
create policy "messages_patient_update_draft"
  on public.messages for update
  using (
    exists (
      select 1 from public.conversations c
      where c.id = messages.conversation_id
        and c.patient_id = auth.uid()
        and c.status = 'draft'
    )
  )
  with check (
    exists (
      select 1 from public.conversations c
      where c.id = messages.conversation_id
        and c.patient_id = auth.uid()
        and c.status = 'draft'
    )
  );

-- Patient review items
drop policy if exists "review_items_select_visible" on public.patient_review_items;
drop policy if exists "review_items_select_visible" on public.patient_review_items;
create policy "review_items_select_visible"
  on public.patient_review_items for select
  using (
    exists (
      select 1 from public.conversations c
      where c.id = patient_review_items.conversation_id
        and (c.patient_id = auth.uid() or (c.assigned_clinician_id = auth.uid() and c.status = 'submitted'))
    )
  );

drop policy if exists "review_items_patient_write_draft" on public.patient_review_items;
drop policy if exists "review_items_patient_write_draft" on public.patient_review_items;
create policy "review_items_patient_write_draft"
  on public.patient_review_items for all
  using (
    exists (
      select 1 from public.conversations c
      where c.id = patient_review_items.conversation_id
        and c.patient_id = auth.uid()
        and c.status = 'draft'
    )
  )
  with check (
    exists (
      select 1 from public.conversations c
      where c.id = patient_review_items.conversation_id
        and c.patient_id = auth.uid()
        and c.status = 'draft'
    )
  );

-- Summary revisions
drop policy if exists "summary_revisions_select_visible" on public.summary_revisions;
drop policy if exists "summary_revisions_select_visible" on public.summary_revisions;
create policy "summary_revisions_select_visible"
  on public.summary_revisions for select
  using (
    exists (
      select 1 from public.conversations c
      where c.id = summary_revisions.conversation_id
        and c.status = 'submitted'
        and (c.patient_id = auth.uid() or c.assigned_clinician_id = auth.uid())
    )
  );

drop policy if exists "summary_revisions_insert_submitted" on public.summary_revisions;
drop policy if exists "summary_revisions_insert_submitted" on public.summary_revisions;
create policy "summary_revisions_insert_submitted"
  on public.summary_revisions for insert
  with check (
    exists (
      select 1 from public.conversations c
      where c.id = summary_revisions.conversation_id
        and c.status = 'submitted'
        and (c.patient_id = auth.uid() or c.assigned_clinician_id = auth.uid())
    )
  );

-- Clinical support outputs
drop policy if exists "clinical_support_clinician_only" on public.clinical_support_outputs;
drop policy if exists "clinical_support_clinician_select" on public.clinical_support_outputs;
create policy "clinical_support_clinician_select"
  on public.clinical_support_outputs for select
  using (
    exists (
      select 1 from public.conversations c
      where c.id = clinical_support_outputs.conversation_id
        and c.status = 'submitted'
        and c.assigned_clinician_id = auth.uid()
    )
  );

drop policy if exists "clinical_support_insert_submitted" on public.clinical_support_outputs;
drop policy if exists "clinical_support_insert_submitted" on public.clinical_support_outputs;
create policy "clinical_support_insert_submitted"
  on public.clinical_support_outputs for insert
  with check (
    exists (
      select 1 from public.conversations c
      where c.id = clinical_support_outputs.conversation_id
        and c.status = 'submitted'
        and (c.patient_id = auth.uid() or c.assigned_clinician_id = auth.uid())
    )
  );

drop policy if exists "clinical_support_clinician_update" on public.clinical_support_outputs;
drop policy if exists "clinical_support_clinician_update" on public.clinical_support_outputs;
create policy "clinical_support_clinician_update"
  on public.clinical_support_outputs for update
  using (
    exists (
      select 1 from public.conversations c
      where c.id = clinical_support_outputs.conversation_id
        and c.status = 'submitted'
        and c.assigned_clinician_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.conversations c
      where c.id = clinical_support_outputs.conversation_id
        and c.status = 'submitted'
        and c.assigned_clinician_id = auth.uid()
    )
  );

-- Clinician notes
drop policy if exists "clinician_notes_clinician_only" on public.clinician_notes;
drop policy if exists "clinician_notes_clinician_select" on public.clinician_notes;
create policy "clinician_notes_clinician_select"
  on public.clinician_notes for select
  using (
    exists (
      select 1 from public.conversations c
      where c.id = clinician_notes.conversation_id
        and c.status = 'submitted'
        and c.assigned_clinician_id = auth.uid()
    )
  );

drop policy if exists "clinician_notes_clinician_insert" on public.clinician_notes;
drop policy if exists "clinician_notes_clinician_insert" on public.clinician_notes;
create policy "clinician_notes_clinician_insert"
  on public.clinician_notes for insert
  with check (
    exists (
      select 1 from public.conversations c
      where c.id = clinician_notes.conversation_id
        and c.status = 'submitted'
        and c.assigned_clinician_id = auth.uid()
    )
  );

-- Confirmed facts
drop policy if exists "confirmed_facts_select_visible" on public.confirmed_facts;
drop policy if exists "confirmed_facts_select_visible" on public.confirmed_facts;
create policy "confirmed_facts_select_visible"
  on public.confirmed_facts for select
  using (
    patient_id = auth.uid()
    or exists (
      select 1 from public.profiles p
      where p.id = confirmed_facts.patient_id
        and p.assigned_clinician_id = auth.uid()
    )
  );

drop policy if exists "confirmed_facts_clinician_insert" on public.confirmed_facts;
drop policy if exists "confirmed_facts_clinician_insert" on public.confirmed_facts;
create policy "confirmed_facts_clinician_insert"
  on public.confirmed_facts for insert
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = confirmed_facts.patient_id
        and p.assigned_clinician_id = auth.uid()
    )
  );

-- Audit events
drop policy if exists "audit_events_insert_self" on public.audit_events;
drop policy if exists "audit_events_insert_self" on public.audit_events;
create policy "audit_events_insert_self"
  on public.audit_events for insert
  with check (actor_user_id = auth.uid());
