# Care-AI

**Current React/Supabase app: [care-ai-react.netlify.app](https://care-ai-react.netlify.app)**

**Review its code: [care-ai-react/](care-ai-react/)** · [Source/deployment mapping](docs/REACT_REVIEW_GUIDE.md) · [Current setup](care-ai-react/README.md)

| Implementation | Live app | Source |
| --- | --- | --- |
| Current published React/Supabase candidate | https://care-ai-react.netlify.app | [care-ai-react/](care-ai-react/) |
| Earlier React/Neon implementation, preserved for comparison | https://care-ai-clinic-preview.netlify.app/app/ | [care-ai-full/](care-ai-full/) |

Both apps use React. For an independent review of the newer live app, start in care-ai-react/, not care-ai-full/. The current app was repaired and published on 9 December 2026, preserving its design and adding stronger summary/history review. Its manifest records the 39 uploaded source files for production deploy `6b1892da0696812dabcdb230`. See [changes and checks](care-ai-react/verification/REPAIRS-2026-12-09.md). Tests, migrations and documentation are additional review material; credentials and patient data are excluded. The older hosted app is preserved.

The product is an invented-case intake and clinician-review demonstration. A working demo and automated attribution checks do not establish clinical reliability. In particular, audit the boundary between intake summaries and clinician-support suggestions rather than assuming it is resolved.

## Run the current candidate

Use Node 24+ and Bun. In care-ai-react/, run `bun install --frozen-lockfile`, configure your own ignored `.env.local` from `.env.example`, then `bun run dev`. Run `bun run lint`, `bun run test` and `bun run build` for source checks. See the app README for existing-Supabase migration and local-demo setup. Never apply the bootstrap to a populated project.

The public repository contains no real keys or demo passwords. Share demo access privately. Root PRD/design documents retain the group baseline and historical implementation paths; compare them with the current source rather than treating all descriptions as implemented behavior.

## Historical earlier implementation documentation

The material below documents the earlier care-ai-full implementation and its original publication. It is retained for provenance; its use of “current” or “working app” does not override the version table above.


A conversational intake and clinician-review app for a group demonstration. Patients have separate accounts and saved conversations; the clinician switches patients/sessions, reviews source-linked summaries and suggestions, and records decisions and notes.

**[Open the working app](https://care-ai-clinic-preview.netlify.app/app/)** · [Landing page](https://care-ai-clinic-preview.netlify.app/) · [PRD](PRD.md) · [Application design](care-ai-app/DESIGN.md) · [Verification](care-ai-full/verification/RESULTS.md)

![Clinician workspace](care-ai-full/verification/clinician-desktop.png)

## Start here

- care-ai-full/ is the current application: React/Vite frontend, Express backend, PostgreSQL and Gemini.
- care-ai-landing/ contains the announcement page and its design system.
- care-ai-app/DESIGN.md is the full application design specification; that folder includes design documentation only, not the older app.
- information/ and output/ hold the relevant planning interview, archived first PRD and foundation review. Personal workspace memory and unrelated projects are excluded.

## Run locally

Install Node 24 and pnpm 11.25.0, then:

1. Open a terminal in care-ai-full/ and run pnpm install --frozen-lockfile.
2. Copy .env.example to .env.local. Add your own Gemini API key on your computer, select the supported model and confirm the Free configuration. Never commit or paste keys into an issue.
3. Keep DATABASE_URL blank for a local persistent demo database, or privately add your own PostgreSQL connection. The live app's database password is not included.
4. Run pnpm run setup, pnpm run build, then pnpm start.
5. Open http://127.0.0.1:4190/app/ . Setup saves new local account passwords only in ignored private/ files.

The hosted demo already works without running these steps. The owner shares demo logins separately; passwords are intentionally absent from GitHub.

## Checks

From care-ai-full/: pnpm test; pnpm run build. For the browser walkthrough, run pnpm exec playwright install chromium, then pnpm run test:browser. Windows users may alternatively set BROWSER_CHANNEL=msedge if Edge is installed. These browser tests mock Gemini. test/live.mjs uses a real configured Gemini key and only invented cases; run it intentionally within the Free quota.

The original build passed 27 regression tests, responsive browser checks and live Gemini/Neon checks. Repository packaging checks are recorded in docs/REPOSITORY_CHECKS.md. Source references and clinical suggestions require human review; group software checks do not establish clinical effectiveness.

## Share and collaborate

This repository starts private. In GitHub, open Settings → Collaborators → Add people and invite each group member by their GitHub username. Send your group the repository link and the hosted app link. Share demo passwords privately, never in the README, commits or issues.

## Deployment and secrets

The existing Netlify site hosts the landing at / and the app at /app/. Gemini and PostgreSQL credentials are backend environment secrets. The included Netlify server/config and prepare-deploy.mjs preserve that layout. Maintaining the existing site requires its owner's Netlify access; creating a repository does not change its deployment or billing. The machine-specific MCP upload bridge is omitted; see docs/DEPLOYMENT.md for the owner workflow.

## Foundation and AI use

Based on [Moad-S/Assisted-Consultation](https://github.com/Moad-S/Assisted-Consultation), reviewed commit aa2f0a1b7010ba824ecccfff9bac8b356fa950ff. Screens and backend workflows were substantially refactored. Original MIT notice: [LICENSE.upstream.txt](care-ai-full/LICENSE.upstream.txt). Third-party licence notices do not assign a new licence to all original project work.

Codex assisted implementation, prompts, tests and documentation. Gemini generates live chat and clinician drafts. Prompt versions, source metadata and verification limitations are recorded with the app.
