// Isolated software walkthrough. Never loads host secrets or writes real group data.
import fs from 'node:fs';
import path from 'node:path';
process.env.NODE_ENV = 'test';
process.env.CARE_AI_SKIP_ENV = 'true';
process.env.CARE_AI_SERVE_DIST = 'true';
fs.mkdirSync('verification', { recursive: true });
process.env.CARE_AI_DATA_DIR = fs.mkdtempSync(
  path.resolve('verification/browser-state-'),
);
process.env.PORT = '4190';
process.env.APP_URL = 'http://localhost:4190';
process.env.SESSION_SECRET =
  'synthetic-browser-test-session-secret-32-characters';
delete process.env.SUPABASE_URL;
delete process.env.SUPABASE_ANON_KEY;
delete process.env.DEMO_ACCOUNT_PASSWORD;
const { setTestGeminiClient } = await import('../server/gemini.ts');
setTestGeminiClient({
  models: {
    generateContent: async (request: any) => {
      if (request.config?.responseSchema?.properties?.items)
        return {
          text: JSON.stringify({
            title: 'Knee concern',
            items: [
              {
                sectionKey: 'symptoms',
                eyebrow: 'Main concern',
                title: 'Knee symptoms',
                questionAsked: 'What brings you in?',
                answerText: 'Left knee pain after a walk',
                sourceTurnNumber: 2,
              },
              {
                sectionKey: 'medicines',
                eyebrow: 'Medicines',
                title: 'Current medicines',
                questionAsked: 'Any medicines?',
                answerText: 'No regular medicines',
                sourceTurnNumber: 2,
              },
            ],
          }),
        };
      if (request.config?.responseSchema?.properties?.summaryNarrative)
        return {
          text: JSON.stringify({
            summaryNarrative: 'Synthetic summary',
            summaryGroups: [
              {
                group: 'Concern & Timeline',
                statement:
                  'Right knee pain after a walk. Medicine X reported during review.',
                sourceTurnNumbers: [2],
              },
            ],
            suggestions: [
              {
                section: 'differential',
                title: 'Clarify the symptom pattern',
                rationale:
                  'The source describes multiple possible causes; examination is still needed.',
                patientTurnNumbers: [2],
                referenceIds: ['ref-nhs-knee'],
              },
            ],
            abstentions: [
              {
                section: 'investigations',
                title: 'Clarify the clinical question',
                reason: 'No examination is available.',
                missingInformation:
                  'Examination findings and the purpose of testing.',
                referenceIds: [],
              },
              {
                section: 'medications',
                title: 'Reconcile current medicines',
                reason: 'Confirm the amended medicine history.',
                missingInformation:
                  'Medicine details, allergies and relevant contraindications.',
                referenceIds: [],
              },
            ],
            urgency: {
              assessment: 'Timing requires clinician confirmation',
              rationale: 'Confirm current severity and warning symptoms.',
              safetyNetting:
                'Discuss when and where to seek help during clinician review.',
              patientTurnNumbers: [2],
              referenceIds: ['ref-nhs-knee'],
            },
          }),
        };
      return {
        text: 'Thanks for explaining that. Has the knee become swollen or difficult to move?',
      };
    },
  },
} as any);
await import('../server.ts');
