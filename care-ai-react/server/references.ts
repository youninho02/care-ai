import { PRIMARY_CARE_REFERENCES } from './primaryCareReferences.ts';
import { ReferenceChunk } from './types.ts';

export const CURATED_REFERENCE_LIBRARY: ReferenceChunk[] = [
  {
    id: 'ref-nice-ng90-1',
    code: 'NICE CG184',
    title:
      'Gastro-oesophageal reflux disease and dyspepsia in adults: investigation and management',
    publisher: 'National Institute for Health and Care Excellence (NICE)',
    section: 'Sections 1.2 and 1.4 — Dyspepsia assessment and management',
    publishedDate: 'September 2014 (Updated October 2019)',
    reviewedDate: 'No clinical review recorded',
    licenceAttribution:
      'Copyright belongs to the publisher. Educational summary; no open reuse licence or clinical approval asserted.',
    url: 'https://www.nice.org.uk/guidance/cg184/chapter/recommendations',
    keywords: [
      'reflux',
      'gerd',
      'gord',
      'heartburn',
      'burning',
      'epigastric',
      'retrosternal',
      'acid',
      'antacid',
      'ppi',
      'omeprazole',
      'dyspepsia',
      'lying flat',
      'dinner',
      'sour taste',
    ],
    exactPassage:
      'Offer a full-dose proton pump inhibitor (PPI) for 4 weeks to people with dyspepsia or uninvestigated reflux symptoms. Discuss lifestyle measures including avoiding late evening meals, elevating the head of the bed, and reducing dietary triggers.',
    adaptedNotes:
      'Supports empirical 4-week PPI trial and non-pharmacological nocturnal reflux measures when alarm features are absent.',
    reviewStatus: 'Needs Review',
    passageKind: 'summary',
    version: 'care-ai-library-2026-12-01',
  },
  {
    id: 'ref-nice-ng12-gi',
    code: 'NICE NG12',
    title:
      'Suspected cancer: recognition and referral — Upper gastrointestinal tract',
    publisher: 'National Institute for Health and Care Excellence (NICE)',
    section: 'Section 1.2 — Oesophageal and stomach cancer red flags',
    publishedDate: 'June 2015 (Updated August 2023)',
    reviewedDate: 'No clinical review recorded',
    licenceAttribution:
      'Copyright belongs to the publisher. Educational summary; no open reuse licence or clinical approval asserted.',
    url: 'https://www.nice.org.uk/guidance/ng12',
    keywords: [
      'endoscopy',
      'dysphagia',
      'weight loss',
      'vomiting',
      'hematemesis',
      'anaemia',
      'reflux',
      'epigastric',
      'alarm',
      'red flag',
    ],
    exactPassage:
      'Offer urgent direct access upper gastrointestinal endoscopy (to be performed within 2 weeks) to assess for oesophageal or stomach cancer in people with dysphagia, or aged 55 and over with weight loss and upper abdominal pain, reflux or dyspepsia.',
    adaptedNotes:
      'Check the full guideline and patient context; the absence of one criterion does not rule out referral or serious illness.',
    reviewStatus: 'Needs Review',
    passageKind: 'summary',
    version: 'care-ai-library-2026-12-01',
  },
  {
    id: 'ref-nice-cg95',
    code: 'NICE CG95',
    title:
      'Recent-onset chest pain of suspected cardiac origin: assessment and diagnosis',
    publisher: 'National Institute for Health and Care Excellence (NICE)',
    section:
      'Section 1.2 — People presenting with acute or recent-onset chest pain',
    publishedDate: 'March 2010 (Updated November 2016)',
    reviewedDate: 'No clinical review recorded',
    licenceAttribution:
      'Copyright belongs to the publisher. Educational summary; no open reuse licence or clinical approval asserted.',
    url: 'https://www.nice.org.uk/guidance/cg95',
    keywords: [
      'chest',
      'pain',
      'ecg',
      'cardiac',
      'jaw',
      'arm',
      'shortness of breath',
      'dyspnea',
      'retrosternal',
      'exertion',
      'musculoskeletal',
      'palpation',
    ],
    exactPassage:
      'Take a resting 12-lead ECG as soon as possible in people presenting with chest pain where a cardiac cause cannot be reliably excluded on history alone, while assessing reproducibility on chest wall palpation.',
    adaptedNotes:
      'Supports low-threshold resting 12-lead ECG alongside musculoskeletal palpation in adult chest discomfort.',
    reviewStatus: 'Needs Review',
    passageKind: 'summary',
    version: 'care-ai-library-2026-12-01',
  },
  {
    id: 'ref-bts-sign-asthma',
    code: 'NICE NG245 / BTS / SIGN',
    title: 'Asthma: diagnosis, monitoring and chronic asthma management',
    publisher: 'NICE / British Thoracic Society / SIGN',
    section: 'Section 1.6 — Pharmacological management and inhaler review',
    publishedDate: 'November 2024; consult source for updates',
    reviewedDate: 'No clinical review recorded',
    licenceAttribution:
      'Copyright belongs to the publisher. Educational summary; no open reuse licence or clinical approval asserted.',
    url: 'https://www.nice.org.uk/guidance/ng245/chapter/recommendations',
    keywords: [
      'asthma',
      'wheeze',
      'inhaler',
      'salbutamol',
      'shortness of breath',
      'cough',
      'peak flow',
      'spirometry',
      'exertion',
      'nighttime',
    ],
    exactPassage:
      'Check adherence, using prescription records, and inhaler technique at every asthma-related healthcare review.',
    adaptedNotes:
      'Guides clinician assessment of SABA frequency and step-up consideration during wheeze or cough follow-ups.',
    reviewStatus: 'Needs Review',
    passageKind: 'summary',
    version: 'care-ai-library-2026-12-01',
  },
  {
    id: 'ref-nice-cg150',
    code: 'NICE CG150',
    title: 'Headaches in over 12s: diagnosis and management',
    publisher: 'National Institute for Health and Care Excellence (NICE)',
    section: 'Section 1.2 & 1.3 — Diagnosis and acute migraine management',
    publishedDate: 'September 2012 (Updated December 2021)',
    reviewedDate: 'No clinical review recorded',
    licenceAttribution:
      'Copyright belongs to the publisher. Educational summary; no open reuse licence or clinical approval asserted.',
    url: 'https://www.nice.org.uk/guidance/cg150',
    keywords: [
      'headache',
      'migraine',
      'photophobia',
      'aura',
      'nausea',
      'frontal',
      'throbbing',
      'vision',
      'tension',
      'sumatriptan',
      'ibuprofen',
    ],
    exactPassage:
      'Suspect migraine without aura in patients reporting recurrent moderate-to-severe pulsating headaches lasting 4 to 72 hours accompanied by nausea, photophobia, or phonophobia. Ask about headache diary frequency and acute analgesic use to exclude medication-overuse headache.',
    adaptedNotes:
      'Supports structured headache diary review and screening for neurological red flags.',
    reviewStatus: 'Needs Review',
    passageKind: 'summary',
    version: 'care-ai-library-2026-12-01',
  },
  {
    id: 'ref-cks-cough',
    code: 'NICE CKS Cough',
    title: 'Cough — acute and subacute assessment in primary care',
    publisher: 'NICE Clinical Knowledge Summaries',
    section: 'Assessment — Subacute/persistent cough evaluation',
    publishedDate: 'May 2023',
    reviewedDate: 'No clinical review recorded',
    licenceAttribution:
      'Copyright belongs to the publisher. Educational summary; no open reuse licence or clinical approval asserted.',
    url: 'https://cks.nice.org.uk/topics/cough/',
    keywords: [
      'cough',
      'dry cough',
      'fatigue',
      'post-viral',
      'ace inhibitor',
      'spirometry',
      'chest x-ray',
      'smoking',
      'sputum',
      'fever',
    ],
    exactPassage:
      'In adults with persistent cough lasting 3 weeks or more, review smoking status, occupational exposures, ACE inhibitor medication history, and systemic red flags (haemoptysis, weight loss, night sweats). Consider chest radiograph if symptoms persist beyond 3 weeks in at-risk adults.',
    adaptedNotes:
      'Highlights key missing history items (smoking, medication list, haemoptysis) needed before narrowing differential.',
    reviewStatus: 'Needs Review',
    passageKind: 'summary',
    version: 'care-ai-library-2026-12-01',
  },

  {
    id: 'ref-nhs-knee',
    code: 'NHS Knee pain',
    title: 'Knee pain',
    publisher: 'NHS',
    section: 'Symptoms and when to seek help',
    publishedDate: 'See source',
    reviewedDate: 'Source identity checked 1 December 2026; no clinical review',
    licenceAttribution:
      'Copyright NHS. Short attributed quotation; no broader reuse licence asserted.',
    url: 'https://www.nhs.uk/symptoms/knee-pain/',
    keywords: [
      'knee',
      'joint',
      'swelling',
      'walking',
      'locking',
      'injury',
      'weight bearing',
      'stairs',
    ],
    exactPassage:
      'After exercise or twisting, knee pain can be associated with sprains or strains. Pain between the kneecap and shin after repetitive running or jumping may suggest tendonitis. Giving way or inability to straighten may occur with ligament, tendon or meniscal injury; the pattern requires clinical assessment. NHS advises urgent assessment for severe pain, inability to move or bear weight, major swelling or deformity, locking or giving way, or fever with a red or hot knee. Pain relief options mentioned include paracetamol and ibuprofen gel or tablets. Treatment depends on the cause; persistent symptoms may need GP assessment and physiotherapy or other referral.',
    adaptedNotes:
      'Source-linked educational summary, not an individual diagnosis or treatment decision. Verify examination findings, medicines and allergies. NHS service numbers are UK-specific; use the local care pathway.',
    reviewStatus: 'Needs Review',
    passageKind: 'summary',
    version: 'care-ai-library-2026-12-01',
  },
  {
    id: 'ref-nice-ng197',
    code: 'NICE NG197',
    title: 'Shared decision making',
    publisher: 'NICE',
    section: 'Discussing options',
    publishedDate: 'See source',
    reviewedDate: 'Source identity checked 1 December 2026; no clinical review',
    licenceAttribution:
      'Copyright NICE. Educational workflow summary; no broader reuse licence asserted.',
    url: 'https://www.nice.org.uk/guidance/ng197/chapter/Recommendations',
    keywords: [
      'options',
      'preference',
      'decision',
      'treatment',
      'concern',
      'priority',
    ],
    exactPassage:
      'Discuss the options, including their benefits, risks and consequences, and the option of no change, with the person.',
    adaptedNotes:
      'Workflow guidance only; this does not support a specific diagnosis, test or drug.',
    reviewStatus: 'Needs Review',
    passageKind: 'summary',
    version: 'care-ai-library-2026-12-01',
  },
  {
    id: 'ref-nhs-ibuprofen',
    code: 'NHS Ibuprofen',
    title: 'Ibuprofen for adults',
    publisher: 'NHS',
    section: 'Suitability and interactions',
    publishedDate: 'Source reviewed August 2025',
    reviewedDate: 'Source checked 1 December 2026; no clinical review',
    licenceAttribution:
      'Copyright NHS. Educational summary; no broader reuse licence asserted.',
    url: 'https://www.nhs.uk/medicines/ibuprofen-for-adults/',
    keywords: [
      'ibuprofen',
      'nsaid',
      'pain',
      'joint',
      'muscle',
      'knee',
      'allergy',
      'medicine',
    ],
    exactPassage:
      'Ibuprofen is an NSAID used for pain and inflammation. Suitability needs checking in people with prior NSAID reactions, ulcers, asthma, heart, liver or kidney conditions, clotting problems, stroke or pregnancy. Interactions include anticoagulants, steroids, some antidepressants and blood-pressure medicines. Combining it with another NSAID can increase serious side effects. NHS advises checking the product information and speaking with a pharmacist or doctor when suitability is uncertain.',
    adaptedNotes:
      'Clinician medication-reconciliation support only. No individual dose or prescription is supplied.',
    reviewStatus: 'Needs Review',
    passageKind: 'summary',
    version: 'care-ai-library-2026-12-01',
  },
  {
    id: 'ref-nhs-sprains',
    code: 'NHS Sprains and strains',
    title: 'Sprains and strains',
    publisher: 'NHS',
    section: 'Symptoms, assessment and treatment',
    publishedDate: 'Source reviewed April 2024',
    reviewedDate: 'Source checked 1 December 2026; no clinical review',
    licenceAttribution:
      'Copyright NHS. Educational summary; no broader reuse licence asserted.',
    url: 'https://www.nhs.uk/conditions/sprains-and-strains/',
    keywords: [
      'sprain',
      'strain',
      'knee',
      'twist',
      'injury',
      'running',
      'swelling',
      'x-ray',
      'physiotherapy',
    ],
    exactPassage:
      'Sprains affect ligaments; strains affect muscles. Pain, tenderness, swelling, bruising and impaired use can follow overstretching or twisting. NHS describes protection, rest, ice, compression and elevation early after injury, and pharmacist-guided pain relief. A clinician may arrange an X-ray or referral when assessment indicates it; prolonged recovery may benefit from physiotherapy. Severe or worsening symptoms, inability to bear weight, marked swelling or fever need urgent assessment. Deformity, altered sensation or a cold or discoloured limb require emergency assessment.',
    adaptedNotes:
      'Confirm mechanism, severity, examination and relevant warning symptoms; do not infer missing negatives or order imaging routinely.',
    reviewStatus: 'Needs Review',
    passageKind: 'summary',
    version: 'care-ai-library-2026-12-01',
  },
  ...PRIMARY_CARE_REFERENCES,
];

export function retrieveRelevantReferences(
  queryText: string,
  limit = 4,
): ReferenceChunk[] {
  const normalized = queryText.toLowerCase().replace(/\btobillo\b/g,'ankle injury sprain').replace(/\bibuprofeno\b/g,'ibuprofen');
  const tokens = normalized.split(/[^a-z0-9]+/).filter((t) => t.length > 2);

  const scored = CURATED_REFERENCE_LIBRARY.map((ref) => {
    let score = 0;
    for (const kw of ref.keywords) {
      if (normalized.includes(kw)) {
        score += kw.includes(' ') ? 4 : 2;
      }
    }
    const bodyText =
      `${ref.title} ${ref.section} ${ref.exactPassage}`.toLowerCase();
    for (const tok of tokens) {
      if (bodyText.includes(tok)) {
        score += 0.5;
      }
    }
    return { ref, score };
  });

  return scored
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((item) => item.ref);
}

export function getReferenceById(id: string): ReferenceChunk | undefined {
  return CURATED_REFERENCE_LIBRARY.find((r) => r.id === id);
}
