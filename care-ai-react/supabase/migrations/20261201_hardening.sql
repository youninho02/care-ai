-- Apply to the EXISTING Care-AI Supabase project after schema.sql. No records are deleted.
-- Auth stays with Supabase; only the trusted Express backend may access application tables.
begin;
-- Direct client writes are revoked below; the backend still caps each entered message at 2,000.
-- A saved message may additionally contain several explicitly labelled patient amendments.
alter table public.messages drop constraint if exists messages_content_check;
alter table public.messages add constraint messages_content_check check(char_length(content)<=32000);
alter table public.conversations add column if not exists storage_version integer not null default 0;
alter table public.conversations add column if not exists extensions jsonb not null default '{}'::jsonb;
alter table public.confirmed_facts add column if not exists supersedes_fact_id uuid references public.confirmed_facts(id);
create unique index if not exists confirmed_facts_one_successor on public.confirmed_facts(supersedes_fact_id) where supersedes_fact_id is not null;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path=public as $$
declare clinician uuid;
begin
  -- user_metadata is caller controlled. It must NEVER grant a role or choose an assignment.
  select id into clinician from public.profiles where role='clinician' order by created_at limit 1;
  insert into public.profiles(id,email,name,full_name,role,initials,assigned_clinician_id,acknowledged_onboarding)
  values(new.id,lower(new.email),coalesce(nullif(trim(new.raw_user_meta_data->>'name'),''),nullif(trim(new.raw_user_meta_data->>'full_name'),''),'Demo patient'),coalesce(nullif(trim(new.raw_user_meta_data->>'full_name'),''),nullif(trim(new.raw_user_meta_data->>'name'),''),'Demo patient'),'patient','DP',clinician,false)
  on conflict(id) do nothing;
  return new;
end; $$;

-- Remove permissive legacy policies, including any installed by earlier schema revisions.
do $$ declare t text; p record; begin
  foreach t in array array['profiles','conversations','messages','patient_review_items','summary_revisions','clinical_support_outputs','clinician_notes','confirmed_facts','audit_events'] loop
    execute format('alter table public.%I enable row level security',t);
    for p in select policyname from pg_policies where schemaname='public' and tablename=t loop
      execute format('drop policy %I on public.%I',p.policyname,t);
    end loop;
    execute format('revoke all on public.%I from anon, authenticated',t);
    execute format('grant all on public.%I to service_role',t);
  end loop;
end; $$;

-- Single atomic snapshot write with row lock + compare-and-swap. No partial transcript/output saves.
create or replace function public.care_ai_save_conversation(conversation_id text,expected_version integer,snapshot jsonb)
returns void language plpgsql security invoker set search_path=public as $$
declare current_row public.conversations; x jsonb; cid uuid:=conversation_id::uuid; c jsonb:=snapshot;
begin
  if auth.role() is distinct from 'service_role' and current_user not in ('postgres','supabase_admin') then raise exception 'Server role required' using errcode='42501'; end if;
  if c->>'id' is distinct from cid::text then raise exception 'Snapshot identity mismatch'; end if;
  perform pg_advisory_xact_lock(hashtextextended(cid::text,0));
  select * into current_row from public.conversations where id=cid for update;
  if expected_version=-1 then
    if found then raise exception 'Already exists' using errcode='40001'; end if;
    insert into public.conversations(id,case_code,patient_id,assigned_clinician_id,title)
    values(cid,c->>'caseCode',(c->>'patientId')::uuid,nullif(c->>'assignedClinicianId','')::uuid,c->>'title');
  else
    if not found or current_row.storage_version<>expected_version then raise exception 'Concurrent update' using errcode='40001'; end if;
    if current_row.patient_id::text is distinct from c->>'patientId' or coalesce(current_row.assigned_clinician_id::text,'')<>coalesce(c->>'assignedClinicianId','') then raise exception 'Immutable ownership'; end if;
    if current_row.status='submitted' and c->>'status'<>'submitted' then raise exception 'Submitted sessions are immutable'; end if;
    if current_row.status='submitted' and (jsonb_array_length(c->'messages')<>(select count(*) from public.messages where messages.conversation_id=cid) or exists (
      select 1 from public.messages m where m.conversation_id=cid and not exists (
        select 1 from jsonb_array_elements(c->'messages') j where j->>'id'=m.id::text and j->>'content'=m.content and j->>'sender'=m.sender
      )
    )) then raise exception 'Submitted transcript cannot change'; end if;
    if current_row.status='submitted' and (jsonb_array_length(c->'patientReviewItems')<>(select count(*) from public.patient_review_items where patient_review_items.conversation_id=cid) or exists (
      select 1 from public.patient_review_items r where r.conversation_id=cid and not exists(select 1 from jsonb_array_elements(c->'patientReviewItems') j where j->>'id'=r.id::text and j->>'answerText'=r.answer_text)
    )) then raise exception 'Submitted patient review cannot change'; end if;
  end if;
  update public.conversations set case_code=c->>'caseCode',title=c->>'title',parent_conversation_id=(c->>'parentConversationId')::uuid,status=c->>'status',review_state=c->>'reviewState',revision=(c->>'revision')::int,
    patient_confirmed_ack=(c->>'patientConfirmedAck')::boolean,submitted_at=(c->>'submittedAt')::timestamptz,reviewed_at=(c->>'reviewedAt')::timestamptz,reviewed_by=(c->>'reviewedById')::uuid,reviewed_by_name=c->>'reviewedBy',active_job=nullif(c->'activeJob','null'::jsonb),
    created_at=(c->>'createdAt')::timestamptz,updated_at=(c->>'updatedAt')::timestamptz,storage_version=expected_version+1,
    extensions=jsonb_build_object('generationAttempts',coalesce((c->>'generationAttempts')::int,0),'clinicalSupportHistory',coalesce(c->'clinicalSupportHistory','[]'::jsonb),'reviewAmendments',coalesce(c->'reviewAmendments','[]'::jsonb),'reviewAudit',coalesce(c->'reviewAudit','[]'::jsonb)) where id=cid;
  delete from public.patient_review_items where patient_review_items.conversation_id=cid;
  -- Upsert messages: deleting/reinserting would break existing fact/job foreign keys.
  for x in select * from jsonb_array_elements(c->'messages') loop
    insert into public.messages(id,conversation_id,turn_number,sender,content,original_content,amended_at,client_request_id,created_at)
    values((x->>'id')::uuid,cid,(x->>'turnNumber')::int,x->>'sender',x->>'content',x->>'originalContent',(x->>'amendedAt')::timestamptz,x->>'clientRequestId',(x->>'createdAt')::timestamptz) on conflict(id) do update set content=excluded.content,original_content=excluded.original_content,amended_at=excluded.amended_at;
  end loop;
  for x in select * from jsonb_array_elements(c->'patientReviewItems') loop
    insert into public.patient_review_items(id,conversation_id,section_key,eyebrow,title,question_asked,answer_text,original_answer_text,amended_at,source_message_id,source_turn_number)
    values((x->>'id')::uuid,cid,x->>'sectionKey',x->>'eyebrow',x->>'title',x->>'questionAsked',x->>'answerText',x->>'originalAnswerText',(x->>'amendedAt')::timestamptz,(x->>'sourceMessageId')::uuid,(x->>'sourceTurnNumber')::int);
  end loop;
  for x in select * from jsonb_array_elements(c->'summaryRevisions') loop
    insert into public.summary_revisions(id,conversation_id,revision_number,author_role,author_name,narrative,groups,created_at)
    values((x->>'id')::uuid,cid,(x->>'revisionNumber')::int,x->>'authorRole',x->>'authorName',x->>'narrative',x->'groups',(x->>'createdAt')::timestamptz) on conflict(id) do nothing;
  end loop;
  for x in select * from jsonb_array_elements(c->'noteRevisions') loop
    insert into public.clinician_notes(id,conversation_id,revision_number,content,author_name,saved_at)
    values((x->>'id')::uuid,cid,(x->>'revisionNumber')::int,x->>'content',x->>'authorName',(x->>'savedAt')::timestamptz) on conflict(id) do nothing;
  end loop;
  x:=c->'clinicalSupport';
  if x is not null and x<>'null'::jsonb then
    insert into public.clinical_support_outputs(id,conversation_id,revision,input_revision,generated_at,model_version,protocol_version,suggestions,abstentions,urgency_prose,validation_state)
    values((x->>'id')::uuid,cid,(x->>'revision')::int,(x->>'revision')::int,(x->>'generatedAt')::timestamptz,x->>'modelVersion',x->>'protocolVersion',x->'suggestions',x->'abstentions',x->'urgencyProse',x->>'validationState')
    on conflict on constraint clinical_support_outputs_conversation_id_key do update set revision=excluded.revision,input_revision=excluded.input_revision,generated_at=excluded.generated_at,model_version=excluded.model_version,protocol_version=excluded.protocol_version,suggestions=excluded.suggestions,abstentions=excluded.abstentions,urgency_prose=excluded.urgency_prose,validation_state=excluded.validation_state;
  end if;
end; $$;

create or replace function public.care_ai_confirm_fact(fact jsonb) returns void language plpgsql security invoker set search_path=public as $$
begin
  if auth.role() is distinct from 'service_role' and current_user not in ('postgres','supabase_admin') then raise exception 'Server role required' using errcode='42501'; end if;
  if fact->>'supersedesFactId' is not null and not exists(select 1 from public.confirmed_facts where id=(fact->>'supersedesFactId')::uuid and patient_id=(fact->>'patientId')::uuid and category=fact->>'category') then raise exception 'Invalid fact replacement'; end if;
  insert into public.confirmed_facts(id,patient_id,category,status,value,source_conversation_id,source_session_label,source_date,source_message_id,confirmed_by,confirmer_name,confirmed_at,supersedes_fact_id)
  values((fact->>'id')::uuid,(fact->>'patientId')::uuid,fact->>'category',fact->>'status',fact->>'value',(fact->>'sourceConversationId')::uuid,fact->>'sourceSessionLabel',(fact->>'sourceDate')::timestamptz,(fact->>'sourceMessageId')::uuid,fact->>'confirmedBy',fact->>'confirmerName',(fact->>'confirmedAt')::timestamptz,(fact->>'supersedesFactId')::uuid);
end; $$;
revoke all on function public.care_ai_save_conversation(text,integer,jsonb) from public,anon,authenticated;
revoke all on function public.care_ai_confirm_fact(jsonb) from public,anon,authenticated;
revoke all on function public.handle_new_user() from public,anon,authenticated;
do $$ begin if to_regprocedure('public.get_my_assigned_clinician_id()') is not null then execute 'revoke all on function public.get_my_assigned_clinician_id() from public,anon,authenticated'; end if; end $$;
grant execute on function public.care_ai_save_conversation(text,integer,jsonb) to service_role;
grant execute on function public.care_ai_confirm_fact(jsonb) to service_role;
create or replace function public.care_ai_schema_version() returns integer language sql security invoker set search_path=public as $$ select 20261201 $$;
revoke all on function public.care_ai_schema_version() from public,anon,authenticated;
grant execute on function public.care_ai_schema_version() to service_role;
commit;
