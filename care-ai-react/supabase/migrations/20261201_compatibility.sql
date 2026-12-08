-- Additive bridge for the actual existing Care AI project inspected on 1 December.
-- Preserves its UUID identifiers, original columns, normalized tables and auth users.
begin;
alter table public.profiles add column if not exists name text;
alter table public.profiles add column if not exists full_name text;
alter table public.profiles add column if not exists assigned_clinician_id uuid references public.profiles(id);
update public.profiles set name=coalesce(name,full_name,'Demo patient'),full_name=coalesce(full_name,name,'Demo patient') where name is null or full_name is null;
do $$ begin
  if to_regclass('public.patient_assignments') is not null then
    update public.profiles p set assigned_clinician_id=a.clinician_id from public.patient_assignments a where a.patient_id=p.id and a.active and p.assigned_clinician_id is null;
  end if;
end $$;
alter table public.conversations add column if not exists active_job jsonb;
alter table public.conversations add column if not exists reviewed_by_name text;
alter table public.clinical_support_outputs add column if not exists revision integer not null default 1;
alter table public.clinical_support_outputs add column if not exists input_revision integer not null default 1;
alter table public.clinical_support_outputs add column if not exists suggestions jsonb not null default '[]'::jsonb;
alter table public.clinical_support_outputs add column if not exists abstentions jsonb not null default '[]'::jsonb;
alter table public.clinical_support_outputs add column if not exists urgency_prose jsonb;
alter table public.clinical_support_outputs add column if not exists validation_state text;
commit;
