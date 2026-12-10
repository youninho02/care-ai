-- Administrator-only synthetic probe, AFTER Make safe routing is confirmed.
-- Run in one transaction with:
-- select set_config('automation.demo_routing_confirmed','true',true);
-- This does not insert/update any conversation or profile. Four extra requests
-- beyond the four direct test-sender requests; use Make's TEST route only.
do $probe$
declare kind text; destination text; eid uuid; conv uuid; rid bigint;
begin
  if current_setting('automation.demo_routing_confirmed',true) is distinct from 'true' then
    raise exception 'Confirm fixed demo-inbox routing before synthetic probes';
  end if;
  if to_regclass('vault.decrypted_secrets') is not null then
    execute 'select decrypted_secret from vault.decrypted_secrets where name=$1 limit 1'
      into destination using 'make_webhook_url';
  elsif to_regclass('automation.settings') is not null then
    execute 'select value from automation.settings where name=$1' into destination using 'make_webhook_url';
  end if;
  if destination is null or destination !~ '^https://[^[:space:]]+$' then
    raise exception 'A valid private destination is required';
  end if;
  foreach kind in array array['intake_submitted','summary_ready','clinician_reviewed','processing_failed'] loop
    eid:=gen_random_uuid();conv:=gen_random_uuid();
    rid:=net.http_post(url:=destination, body:=jsonb_build_object(
      'event',kind,'event_id',eid,'occurred_at',clock_timestamp(),
      'conversation_id',conv,'case_code','RP-TEST1',
      'patient_first_name','Demo','patient_email','patient@example.invalid',
      'clinician_name','Demo Clinician','clinician_email','clinician@example.invalid',
      'submitted_at',clock_timestamp(),
      'reviewed_at',case when kind='clinician_reviewed' then clock_timestamp() else null end,
      'app_url','https://care-ai-react.netlify.app'),
      headers:='{"Content-Type":"application/json"}'::jsonb,timeout_milliseconds:=5000);
    insert into automation.event_log(id,event,conversation_id,case_code,request_id,outcome)
      values(eid,kind,conv,'RP-TEST1',rid,'queued');
  end loop;
end
$probe$;
-- After COMMIT and asynchronous worker completion, inspect only safe fields:
-- select e.id,e.event,e.conversation_id,e.case_code,e.request_id,e.outcome,e.created_at,
--        r.status_code,r.timed_out
-- from automation.event_log e left join net._http_response r on r.id=e.request_id
-- where e.case_code='RP-TEST1' order by e.created_at desc limit 4;
-- Do not SELECT queue URLs, response content, headers or raw error_msg.
