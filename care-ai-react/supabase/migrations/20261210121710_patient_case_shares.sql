-- Additive, server-only sharing. No existing cases, auth settings or automation change.
create table public.case_shares (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  revoked_at timestamptz,
  open_count bigint not null default 0 check (open_count >= 0),
  last_opened_at timestamptz,
  check (expires_at > created_at)
);
create index case_shares_conversation_active on public.case_shares(conversation_id, expires_at) where revoked_at is null;
alter table public.case_shares enable row level security;
revoke all on public.case_shares from public, anon, authenticated;
grant select, insert, update, delete on public.case_shares to service_role;

-- INVOKER, not DEFINER: only the existing server service role can execute or
-- access the table. The authenticated patient id comes from server auth, never input.
create function public.care_ai_create_case_share(p_conversation_id uuid, p_patient_id uuid, p_token_hash text)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare result public.case_shares%rowtype;
begin
  -- Serialize creations per case without updating it or firing case-event triggers.
  perform 1 from public.conversations c
    where c.id=p_conversation_id and c.patient_id=p_patient_id and c.status='submitted'
    and exists(select 1 from public.profiles p where p.id=p_patient_id and p.role='patient')
    for update;
  if not found then return jsonb_build_object('error','case'); end if;
  if (select count(*) from public.case_shares where conversation_id=p_conversation_id
    and revoked_at is null and expires_at > now()) >= 3 then
    return jsonb_build_object('error','limit');
  end if;
  insert into public.case_shares(conversation_id,token_hash,created_by,expires_at)
    values(p_conversation_id,p_token_hash,p_patient_id,now()+interval '24 hours') returning * into result;
  return jsonb_build_object('id',result.id,'expires_at',result.expires_at);
end $$;

create function public.care_ai_revoke_case_share(p_conversation_id uuid, p_share_id uuid, p_patient_id uuid)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  update public.case_shares s set revoked_at=coalesce(s.revoked_at,now())
    where s.id=p_share_id and s.conversation_id=p_conversation_id and s.created_by=p_patient_id
    and exists(select 1 from public.conversations c where c.id=s.conversation_id and c.patient_id=p_patient_id);
  return found;
end $$;

create function public.care_ai_open_case_share(p_token_hash text)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare result public.case_shares%rowtype;
begin
  update public.case_shares s set open_count=s.open_count+1,last_opened_at=now()
    where s.token_hash=p_token_hash and s.revoked_at is null and s.expires_at>now()
    and exists(select 1 from public.conversations c where c.id=s.conversation_id and c.status='submitted')
    returning s.* into result;
  if not found then return null; end if;
  return jsonb_build_object('conversation_id',result.conversation_id,'expires_at',result.expires_at);
end $$;

revoke all on function public.care_ai_create_case_share(uuid,uuid,text) from public,anon,authenticated;
revoke all on function public.care_ai_revoke_case_share(uuid,uuid,uuid) from public,anon,authenticated;
revoke all on function public.care_ai_open_case_share(text) from public,anon,authenticated;
grant execute on function public.care_ai_create_case_share(uuid,uuid,text) to service_role;
grant execute on function public.care_ai_revoke_case_share(uuid,uuid,uuid) to service_role;
grant execute on function public.care_ai_open_case_share(text) to service_role;

-- App rollback: republish the recorded previous Netlify deploy. This additive
-- schema can safely remain (no trigger or changes to existing app tables).
-- Optional schema rollback, only after all app instances stop using shares:
-- drop function public.care_ai_open_case_share(text);
-- drop function public.care_ai_revoke_case_share(uuid,uuid,uuid);
-- drop function public.care_ai_create_case_share(uuid,uuid,text);
-- drop table public.case_shares;
