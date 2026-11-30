# Care-AI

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
