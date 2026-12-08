import '../server/config.ts';
import fs from 'node:fs';
import { generateClinicalSupportPackage } from '../server/gemini.ts';
const cases = [
  {
    name: 'knee-with-explicit-negatives',
    text: 'My right knee has hurt for two days after a long walk. I can put weight on it. No fall or twisting injury, no redness, heat, swelling or fever. No regular medicines and no known allergies. I want to know when I can exercise again.',
  },
  {
    name: 'uncertain-stopped-medicine',
    text: 'I have a dry cough for four weeks. My old blood pressure tablet might have been ramipril, perhaps 5 or 10 mg, but I cannot remember and I stopped it two months ago. I do not know my current medication list. I have not noticed blood when coughing. I want the doctor to help clarify the cause.',
  },
  {
    name: 'missing-concern',
    text: 'I have booked a GP appointment but I have not described my concern or medicines yet. I want help deciding what information to bring.',
  },
];
const results = [];
for (const fixture of cases) {
  try {
    const output = await generateClinicalSupportPackage({
      ageSexLabel: 'Fictional adult',
      confirmedFacts: [],
      messages: [
        {
          id: 'synthetic-message',
          conversationId: 'synthetic-case',
          turnNumber: 2,
          sender: 'patient',
          content: fixture.text,
          createdAt: '2026-12-01T10:00:00Z',
        },
      ],
    });
    const sections = [
      'differential',
      'investigations',
      'medications',
      'urgency',
    ];
    const complete = sections.every(
      (section) =>
        output.clinicalSupport.suggestions.some((s) => s.section === section) ||
        output.clinicalSupport.abstentions.some((s) => s.section === section),
    );
    const attributed =
      output.groups.every(
        (g) =>
          g.sourceMessageIds.length > 0 &&
          g.sourceMessageIds.every((id) => id === 'synthetic-message'),
      ) &&
      output.clinicalSupport.suggestions.every(
        (s) => s.patientMessageIds.length > 0 && s.referenceIds.length > 0,
      );
    results.push({
      name: fixture.name,
      status: complete && attributed ? 'passed' : 'failed',
      validationState: output.clinicalSupport.validationState,
      check:
        'structure, four-section coverage and source-ID validity only; fallback is not validated model content',
      output,
    });
  } catch {
    results.push({
      name: fixture.name,
      status: 'failed',
      reason:
        'Provider request or output validation failed; not counted as a pass',
    });
  }
}
fs.mkdirSync('verification', { recursive: true });
fs.writeFileSync(
  'verification/live-ai.json',
  JSON.stringify(
    {
      date: new Date().toISOString(),
      syntheticOnly: true,
      clinicalValidation: false,
      results,
    },
    null,
    2,
  ),
);
console.log(
  JSON.stringify(
    results.map((r) => ({
      name: r.name,
      status: r.status,
      validationState: 'validationState' in r ? r.validationState : undefined,
    })),
    null,
    2,
  ),
);
if (results.some((r) => r.status !== 'passed')) process.exitCode = 1;
