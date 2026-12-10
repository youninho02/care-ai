-- No destination belongs in this migration/history. Provision make_webhook_url
-- separately through Vault's administrator UI (or private settings if unavailable).
create schema if not exists extensions;
create extension if not exists pg_net with schema extensions;
create schema if not exists automation;
revoke all on schema automation from public, anon, authenticated;
alter default privileges in schema automation revoke execute on functions from public;

create table if not exists automation.event_log (
  id uuid primary key default gen_random_uuid(),
  event text not null check (event in ('intake_submitted','summary_ready','clinician_reviewed','processing_failed')),
  conversation_id uuid not null,
  case_code text not null,
  request_id bigint,
  outcome text not null check (outcome in ('queued','skipped','failed')),
  created_at timestamptz not null default now()
);
alter table automation.event_log enable row level security;
revoke all on automation.event_log from public, anon, authenticated;

-- Prefer encrypted Vault storage. The fallback is private, not encrypted Vault.
do $setup$
begin
  if to_regclass('vault.decrypted_secrets') is null then
    create table if not exists automation.settings (
      name text primary key check (name = 'make_webhook_url'),
      value text not null
    );
    alter table automation.settings enable row level security;
    revoke all on automation.settings from public, anon, authenticated;
  end if;
end
$setup$;

-- Elevated only to read the private destination and enqueue/write private logs.
-- Not exposed as a caller-controlled HTTP sender. Trigger runs on already
-- authorized app updates; it never grants access to conversation records.
create or replace function automation.emit_case_events()
returns trigger language plpgsql security definer
set search_path = pg_catalog, pg_temp
as $function$
declare
  events text[] := array[]::text[];
  kind text;
  eid uuid;
  destination text;
  patient_name text;
  patient_mail text;
  clinician_name text;
  clinician_mail text;
  payload jsonb;
  rid bigint;
begin
  if old.status is distinct from new.status and old.status = 'draft' and new.status = 'submitted' then
    events := array_append(events, 'intake_submitted');
  end if;
  if old.review_state is distinct from new.review_state then
    case new.review_state
      when 'needs_review' then events := array_append(events, 'summary_ready');
      when 'reviewed' then events := array_append(events, 'clinician_reviewed');
      when 'failed' then events := array_append(events, 'processing_failed');
      else null;
    end case;
  end if;
  foreach kind in array events loop
    eid := gen_random_uuid();
    -- One subtransaction per event: a failure does not suppress another event.
    begin
      destination := null;
      if to_regclass('vault.decrypted_secrets') is not null then
        execute 'select decrypted_secret from vault.decrypted_secrets where name = $1 limit 1'
          into destination using 'make_webhook_url';
      elsif to_regclass('automation.settings') is not null then
        execute 'select value from automation.settings where name = $1'
          into destination using 'make_webhook_url';
      end if;
      if nullif(btrim(destination), '') is null then
        insert into automation.event_log(id,event,conversation_id,case_code,outcome)
          values(eid,kind,new.id,new.case_code,'skipped');
        continue;
      end if;
      -- Fail closed on accidental placeholder/non-HTTPS destinations.
      if destination !~ '^https://[^[:space:]]+$' then
        raise exception 'Invalid automation destination';
      end if;
      select split_part(coalesce(nullif(btrim(p.full_name),''),nullif(btrim(p.name),'')), ' ', 1),p.email
        into patient_name,patient_mail from public.profiles p where p.id = new.patient_id;
      select coalesce(nullif(btrim(p.full_name),''),nullif(btrim(p.name),'')),p.email
        into clinician_name,clinician_mail from public.profiles p where p.id = new.assigned_clinician_id;
      payload := jsonb_build_object(
        'event',kind,'event_id',eid,'occurred_at',clock_timestamp(),
        'conversation_id',new.id,'case_code',new.case_code,
        'patient_first_name',patient_name,'patient_email',patient_mail,
        'clinician_name',clinician_name,'clinician_email',clinician_mail,
        'submitted_at',new.submitted_at,'reviewed_at',new.reviewed_at,
        'app_url','https://care-ai-react.netlify.app'
      );
      rid := net.http_post(url := destination, body := payload,
        headers := '{"Content-Type":"application/json"}'::jsonb, timeout_milliseconds := 5000);
      if rid is null then raise exception 'Automation queue unavailable'; end if;
      insert into automation.event_log(id,event,conversation_id,case_code,request_id,outcome)
        values(eid,kind,new.id,new.case_code,rid,'queued');
    exception when others or query_canceled or assert_failure then
      -- Never persist SQLERRM: provider errors can contain the secret URL.
      begin
        insert into automation.event_log(id,event,conversation_id,case_code,outcome)
          values(eid,kind,new.id,new.case_code,'failed');
      exception when others or query_canceled or assert_failure then null;
      end;
    end;
  end loop;
  return new;
exception when others or query_canceled or assert_failure then
  return new;
end
$function$;
revoke all on function automation.emit_case_events() from public, anon, authenticated;

-- Reapplying does not delete records, replace a trigger, or duplicate delivery.
do $trigger$
begin
  if not exists (select 1 from pg_trigger where tgrelid = 'public.conversations'::regclass
    and tgname = 'care_ai_automation_events' and not tgisinternal) then
    create trigger care_ai_automation_events after update of status, review_state
      on public.conversations for each row
      when (old.status is distinct from new.status or old.review_state is distinct from new.review_state)
      execute function automation.emit_case_events();
  end if;
end
$trigger$;

-- ROLLBACK (administrator only; do not execute during installation):
-- alter table public.conversations disable trigger care_ai_automation_events;
-- drop trigger if exists care_ai_automation_events on public.conversations;
-- drop function if exists automation.emit_case_events();
-- Optional destructive cleanup ONLY after explicit approval and log retention:
-- drop table if exists automation.event_log;
-- Preserve automation.settings, Vault secrets, schema and shared extensions.
