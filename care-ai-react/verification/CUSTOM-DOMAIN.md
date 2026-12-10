# care-ai.me connection — 10 December 2026

## Approved scope and domain choice

Requested: attach care-ai.me and www to existing site `a007deb4-3060-4225-b111-7868a6a85ae6`, preserve the old hostname and automation URL, configure authentication/origins, verify HTTPS and demo access. Netlify API explicitly rejected alias-only configuration without a primary custom domain: `You cannot update domain aliases while primary custom domain is not set`. Younes then approved **care-ai.me as primary, provided the old hostname does not redirect**. The initial UI's automatic primary change was undone before that approval; the final configuration was applied through the authenticated REST API after approval.

The original connector lacks DNS/alias operations. The official CLI was not initially logged in; Younes approved its authorization. A CLI-backed in-memory API credential was used without printing/writing token values. No additional Netlify project was created.

## DNS

- Netlify zone `6b1aa282f65ab90a2ed5cb49`, created under the existing team.
- Assigned nameservers: `dns1.p05.nsone.net`, `dns2.p05.nsone.net`, `dns3.p05.nsone.net`, `dns4.p05.nsone.net`.
- Younes confirmed saving these at Namecheap.
- Both managed NETLIFY records target `care-ai-react.netlify.app` (apex and www).
- New authoritative nameservers answer Netlify addresses. Public Google/Cloudflare lookups still returned Namecheap nameservers and prior GitHub Pages addresses as of 13:15 UTC. Polling every 30 seconds; fallback checkpoint 15:00 UTC, approximately two hours after setup/registrar confirmation.

## Server and authentication

- Added only production `ALLOWED_HOSTS=care-ai-react.netlify.app,care-ai.me,www.care-ai.me`. Used Free-plan default scopes after granular scopes were rejected. `APP_URL` remains `https://care-ai-react.netlify.app`; no secret values changed.
- Runtime picked up the setting only after a same-code republish: before, a new-Origin empty login request returned 403 Origin mismatch; after, it reached input validation (400), proving the host allowlist is active.
- Supabase dashboard had default Site URL `http://localhost:3000` and no redirect allowlist. Younes approved the required official GitHub email-only sign-in. Saved Site URL **https://care-ai.me** and four explicit redirects: **https://care-ai-react.netlify.app**, **https://care-ai.me**, **https://www.care-ai.me**, and the existing development URL **http://localhost:3000**. Reloaded dashboard and verified persistence. No Auth providers, credentials, database rows or policies changed by this configuration.
- QR widget already encodes `window.location.origin + /shared/:token`; no source changes needed.
- Automation source/payload was not modified; its fixed `app_url` remains `https://care-ai-react.netlify.app`.

## Release and checks

- All **152 tests** passed again, zero failures; TypeScript and production build passed. No runtime source changes.
- Same-code environment-activation deploy: **6b1aa527fa7398a8e7f0f765**, production ready/current. Previous deploy **6b1a9ab8f5cb8bde75de37d4** retained. Runtime remains `a1a62b9`, repository main/evidence `47c32e6`.
- Old hostname: HTTP **200**, no Location redirect; health HTTP 200 with `{"model":"gemini-3.5-flash-lite","databaseReachable":true,"geminiKeyConfigured":true}`.
- Existing Jenkins login and submitted Marcus case/summary read passed on the old hostname through the API. No case edits.
- Custom-host HTTPS and clinician/QR checks pending DNS. Certificate validation has not been bypassed.
- Automatic approval review prevented a premature certificate request while delegation was still pending; it did not execute. Certificate provisioning will wait for DNS as requested.

## Final status

Pending DNS/HTTPS and custom-domain demo verification. No Namecheap URL redirect configured.

## Completed verification — 10 December 2026

- Both hostnames passed normal HTTPS trust and hostname validation without bypasses. Issuer: Let's Encrypt YE2. Certificate SANs: care-ai.me and *.care-ai.me (covers www); valid 10 December 2026 12:23:30 UTC through 10 March 2027 12:23:29 UTC. No provisioning or renewal was necessary.
- https://care-ai.me returned 200. https://www.care-ai.me returned 301 with a trusted certificate; the apex serves the app.
- Authenticated API login as dr.jenkins@demo.care-ai on https://care-ai.me passed; opened submitted fictional case #RP-32353 and its clinician summary.
- Verified that this case's source explicitly states FICTIONAL CLASSROOM QR SHARING TEST ONLY before sharing. Signed in as its owner Marcus, created one share, generated its QR client-side with qrcode using https://care-ai.me, fetched the public page and summary without cookies (both 200), then revoked in finally. Subsequent anonymous API access returned 404 with the generic invalid-link response. No raw bearer URL, QR image or credentials were saved. These were HTTP/API checks, not a physical camera scan or a new interactive browser walkthrough.
- https://care-ai-react.netlify.app returned 200 with no Location header and redirects disabled during the check.
- Evidence: CUSTOM-DOMAIN-LIVE.json. No app code, credentials, automation app_url or Make settings changed; no new deployment performed in this verification pass. Earlier pending-DNS notes above describe the previous session and are superseded by these results.
