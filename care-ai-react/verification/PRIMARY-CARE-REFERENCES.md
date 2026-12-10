# Reference expansion — 10 December 2026

42 educational NHS patient-guidance paraphrases added to the existing 10 (52 total), including separate flu/allergy entries. All additions use the existing ReferenceChunk fields, source title and public URL, bilingual keywords, escalation/review cautions, passageKind summary and Needs Review. Source URLs were checked (HTTP 200); source access does not constitute qualified clinical review. Dates are explicitly access dates, not invented publication dates. Source index: PRIMARY-CARE-SOURCES.json.

Only the reference data and its import/spread changed. Retrieval scoring, seven-reference context limit, emergency rules, prompts, source/dose/quote validators, patient/GP/QR flows and automation remain unchanged. No new automatic red-flag detector is claimed: these warning signs are clinician reference context. No doses are added. Patient guidance has limited scope and does not guarantee a useful suggestion for every complaint or clinically valid outputs.

167 tests pass (152 previous + 15 new), including five EN/ES complaint pairs, library integrity/topic retrieval and real validation of missing/invented/valid nausea citations with mocked AI. TypeScript passes. Initial new metadata test incorrectly assumed Spanish synonyms require accented characters; corrected to check actual metadata and retrieval, with all existing tests retained. The first build hit the known Windows file lock in unchanged lucide-react; build rerun required before release.

Rollback target recorded before publication: **6b1aa527fa7398a8e7f0f765**, existing site a007deb4-3060-4225-b111-7868a6a85ae6. If live verification fails after publication, republish that stored deploy immediately from Netlify version history and verify health; do not change environment, credentials, domain, database settings or automation. Live validation will use a new explicitly fictional nausea case on Marcus and open its GP package as Jenkins. No real patient case will be modified.

Deployment and live result: pending.
