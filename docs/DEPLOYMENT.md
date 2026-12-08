# Earlier React/Neon deployment

For the newer React/Supabase source and deployment mapping, see [REACT_REVIEW_GUIDE.md](REACT_REVIEW_GUIDE.md). This page describes the preserved earlier implementation.

That earlier app is public at https://care-ai-clinic-preview.netlify.app/app/ . No local server is needed.

For maintainers: build care-ai-full, create its ignored .env.local using your own authorised settings, then run node prepare-deploy.mjs. This creates an allowlisted deploy/ package with public landing/app assets and netlify/server/index.mjs. Upload using the configured Netlify MCP connection to the existing Care-AI site. Confirm the account and existing site before updating it. Set GEMINI_API_KEY and DATABASE_URL as backend production secrets, along with the model/Free/hosted flags. Never upload .env, private/, .data*, repository memory or actual account passwords. Verify the deployment status and a live synthetic flow before reporting success.

The original local publishing bridge depends on a machine-specific authenticated Codex/MCP uploader, so it is not included here. Use the Netlify MCP deployment guidance available to your authorised agent. Do not create a second site or change access/billing merely to publish source code.
