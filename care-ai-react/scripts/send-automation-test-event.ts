import { randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';

export const automationEvents = ['intake_submitted','summary_ready','clinician_reviewed','processing_failed'] as const;
export function syntheticAutomationPayload(event: typeof automationEvents[number]) {
  const timestamp = new Date().toISOString();
  return { event, event_id: randomUUID(), occurred_at: timestamp,
    conversation_id: randomUUID(), case_code: 'RP-TEST1',
    patient_first_name: 'Demo', patient_email: 'patient@example.invalid',
    clinician_name: 'Demo Clinician', clinician_email: 'clinician@example.invalid',
    submitted_at: timestamp, reviewed_at: event === 'clinician_reviewed' ? timestamp : null,
    app_url: 'https://care-ai-react.netlify.app' };
}
export async function sendAutomationTestEvents(
  env: NodeJS.ProcessEnv = process.env, post: typeof fetch = fetch,
  report: (result: {event: string; event_id: string; status: number | null}) => void = r => console.log(JSON.stringify(r)),
) {
  // An explicit interlock prevents an accidental run before safe Make routing.
  if (env.AUTOMATION_DEMO_ROUTING_CONFIRMED !== 'true')
    throw new Error('Confirm fixed demo-inbox routing before sending test events.');
  let url: URL;
  try { url = new URL(env.MAKE_WEBHOOK_URL ?? ''); }
  catch { throw new Error('A valid secret webhook destination is required.'); }
  if (url.protocol !== 'https:' || url.username || url.password || url.hash || /placeholder|MAKE_WEBHOOK_URL/i.test(url.href))
    throw new Error('A valid HTTPS webhook destination is required.');
  let failed = false;
  for (const event of automationEvents) {
    const body = syntheticAutomationPayload(event);
    try {
      const response = await post(url, { method:'POST', headers:{'Content-Type':'application/json'},
        body: JSON.stringify(body), signal: AbortSignal.timeout(10_000), redirect:'error' });
      report({event,event_id:body.event_id,status:response.status});
      failed ||= response.status !== 200;
      await response.body?.cancel();
    } catch { failed = true; report({event,event_id:body.event_id,status:null}); }
  }
  if (failed) throw new Error('One or more synthetic deliveries did not return HTTP 200; no automatic retry was made.');
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  sendAutomationTestEvents().catch(error => {
    // Only our fixed messages, never raw network exceptions or destination values.
    console.error(error instanceof Error ? error.message : 'Synthetic delivery failed.');
    process.exitCode = 1;
  });
}
