# Repository packaging checks — 30 November 2026

This is a clean, portable Care-AI source snapshot prepared for the group. Repository: https://github.com/youninho02/care-ai (private). The checks below were performed before the initial publication.

- App build passed; compiled application asset hashes match the existing application build.
- All 27 regression tests passed in this standalone folder.
- Full browser flow passed with Playwright 1.65.1 and installed Edge. Provider mocked; no new live medical evaluation claimed.
- Checked against 16 actual local secret/account-password values; no matches in the source package. Also checked key/credential-URL patterns. Actual keys, .env.local, account passwords, local databases and deployment bundles were never copied.
- Git ignore checks confirmed local environment, private account files, database directories and node_modules remain excluded. Upstream licence notice retained.
- Personal workspace memory, unrelated projects, machine MCP configuration and obsolete unused runtime code were excluded.

Portability changes in the shareable copy only: added Playwright as a pinned development dependency; browser test imports it directly and supports BROWSER_CHANNEL instead of importing a helper from an unrelated local project; added the standalone README, project AGENTS instructions, deployment notes, root ignore/line-ending rules and these checks; adjusted historical document links for this folder layout. Root PRD and current application runtime source retain the existing implementation. The original local app and live Netlify deployment are unchanged.

The machine-specific authenticated MCP publishing bridge is omitted. Deployment source/config and a preparation script are included; see DEPLOYMENT.md. Original verification records remain labelled separately from repository packaging checks.

No GitHub account password/token, Gemini key, database password or demo password belongs in a commit or issue. Existing demo credentials are distributed privately by the owner.
