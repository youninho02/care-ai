# Care-AI repository instructions

Current app: care-ai-full/. Read PRD.md and care-ai-app/DESIGN.md. Preserve the landing identity in care-ai-landing/DESIGN.md. Treat archived planning documents as dated evidence; later implementation records supersede planning-only status.

Use only invented patient cases. Keep Gemini/database keys backend-only, environment/account/database files ignored, and credentials out of logs and commits. Preserve patient ownership, clinician assignment, immutable submissions, review invalidation and sourced history. Never promote a suggestion into a confirmed fact automatically.

Run app tests and build for source changes; browser tests use Playwright. Record actual verification and its limits. Preserve upstream licence notices. No billing activation, paid fallback, new hosting site or messages to collaborators without explicit authorisation. Use the existing Netlify MCP connection for authorised deployment, and verify the account/site and live outcome.
