# Care-AI repository instructions

Current published candidate: care-ai-react/, matching https://care-ai-react.netlify.app . The older React/Neon implementation remains in care-ai-full/ and is hosted at https://care-ai-clinic-preview.netlify.app/app/ . Both use React; do not confuse their source, providers or test evidence. Read docs/REACT_REVIEW_GUIDE.md and the selected app's README. Root PRD.md and care-ai-app/DESIGN.md retain the group document baseline, including historical implementation paths. Preserve older source and the landing identity. Treat archived planning documents as dated evidence.

Use only invented patient cases. Keep Gemini/database keys backend-only, environment/account/database files ignored, and credentials out of logs and commits. Preserve patient ownership, clinician assignment, immutable submissions, review invalidation and sourced history. Never promote a suggestion into a confirmed fact automatically.

Run app tests and build for source changes; browser tests use Playwright. Record actual verification and its limits. Preserve upstream licence notices. No billing activation, paid fallback, new hosting site or messages to collaborators without explicit authorisation. Use the existing Netlify MCP connection for authorised deployment, and verify the account/site and live outcome.
