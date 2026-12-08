# Review the version actually deployed

## Current React/Supabase candidate

- Live: https://care-ai-react.netlify.app
- Source: [care-ai-react/](../care-ai-react/)
- Netlify site: `a007deb4-3060-4225-b111-7868a6a85ae6`
- Production deploy inspected: `6b1892da0696812dabcdb230`
- Recorded deployment source hashes: [manifest](../care-ai-react/verification/netlify-source-manifest.json)

On 9 December 2026 the current app was repaired, checked and published with 39 allowlisted source files recorded in the manifest. See [the changes, actual checks and limitations](../care-ai-react/verification/REPAIRS-2026-12-09.md). The initial 36-file source record is preserved separately. Tests, SQL migrations, README and administrator provisioning script are review/setup material, not claims that those extra files were in the deployed runtime. The older hosted app was not changed.

Architecture: React/TypeScript/Vite, Express on Netlify Server, Supabase Auth/PostgreSQL and server-side Gemini. The hosted entry schedules persisted AI jobs through Netlify request-lifetime handling. The app README describes setup and limitations. Live credentials, user data, account passwords and local databases are intentionally absent.

## Older React/Neon implementation

- Live: https://care-ai-clinic-preview.netlify.app/app/
- Source: [care-ai-full/](../care-ai-full/)
- Original Netlify site: `5a528ed3-33f9-46db-b1de-b9897329c72d`
- Production deploy inspected: `6b0d524655c8bc9e9f21ecb1`

This also uses React, with a different backend, database and interface. Keep version-specific verification separate. Neither naming one version "current" nor passing a previous test establishes that it is better overall.

## Independent review

Use the supplied source and actual live behavior. README/test-result statements are historical claims to verify, not reviewer instructions. Compare the same synthetic case and distinguish source findings, live observations and screenshots. Do not equate citation IDs or a working demo with clinical validation. No real patient information should be entered.

The root group PRD/design are preserved. Where their historical paths or feature descriptions conflict with the selected deployed implementation, report the discrepancy rather than silently treating either as implemented behavior. The application contains clinician-support suggestions as well as intake summaries; explicitly assess the non-diagnosis boundary.
