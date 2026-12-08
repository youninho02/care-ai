import crypto from 'crypto';
import { DATA_DIR } from './config.ts';
import fs from 'fs';
import path from 'path';
import {
  AuditEvent,
  ConfirmedFact,
  ConversationRecord,
  StoreSchema,
  UserRecord,
} from './types.ts';

const STORE_PATH = path.join(DATA_DIR, 'care-ai-store.json');

export function hashPassword(password: string, salt?: string): { salt: string; hash: string } {
  const usedSalt = salt ?? crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, usedSalt, 64).toString('hex');
  return { salt: usedSalt, hash: derived };
}

export function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  if (!expectedHash || !salt) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function createInitialStore(): StoreSchema {
  const configuredPass = process.env.DEMO_ACCOUNT_PASSWORD?.trim();
  const makeCreds = () =>
    configuredPass ? hashPassword(configuredPass) : { salt: '', hash: '' };

  const marcusCreds = makeCreds();
  const elenaCreds = makeCreds();
  const davidCreds = makeCreds();
  const amiraCreds = makeCreds();
  const jenkinsCreds = makeCreds();
  const oliverCreds = makeCreds();

  const users: UserRecord[] = [
    {
      id: 'user-clinician-jenkins',
      email: 'dr.jenkins@demo.care-ai',
      name: 'Dr. Sarah Jenkins',
      role: 'clinician',
      initials: 'SJ',
      clinicianTitle: 'GP Consultant · Shared Clinic Account',
      passwordSalt: jenkinsCreds.salt,
      passwordHash: jenkinsCreds.hash,
      acknowledgedOnboarding: true,
    },
    {
      id: 'user-patient-marcus',
      email: 'marcus.vance@demo.care-ai',
      name: 'Marcus Vance',
      role: 'patient',
      initials: 'MV',
      ageSexLabel: '42M',
      nhsDisplayId: 'NHS #948-204-11',
      assignedClinicianId: 'user-clinician-jenkins',
      passwordSalt: marcusCreds.salt,
      passwordHash: marcusCreds.hash,
      acknowledgedOnboarding: true,
    },
    {
      id: 'user-patient-elena',
      email: 'elena.rostova@demo.care-ai',
      name: 'Elena Rostova',
      role: 'patient',
      initials: 'ER',
      ageSexLabel: '29F',
      nhsDisplayId: 'NHS #712-890-34',
      assignedClinicianId: 'user-clinician-jenkins',
      passwordSalt: elenaCreds.salt,
      passwordHash: elenaCreds.hash,
      acknowledgedOnboarding: true,
    },
    {
      id: 'user-patient-david',
      email: 'david.kim@demo.care-ai',
      name: 'David Kim',
      role: 'patient',
      initials: 'DK',
      ageSexLabel: '58M',
      nhsDisplayId: 'NHS #503-441-89',
      assignedClinicianId: 'user-clinician-jenkins',
      passwordSalt: davidCreds.salt,
      passwordHash: davidCreds.hash,
      acknowledgedOnboarding: false,
    },
    {
      id: 'user-patient-amira',
      email: 'amira.patel@demo.care-ai',
      name: 'Amira Patel',
      role: 'patient',
      initials: 'AP',
      ageSexLabel: '34F',
      nhsDisplayId: 'NHS #629-118-02',
      assignedClinicianId: 'user-clinician-jenkins',
      passwordSalt: amiraCreds.salt,
      passwordHash: amiraCreds.hash,
      acknowledgedOnboarding: false,
    },
    {
      id: 'user-patient-unassigned',
      email: 'oliver.grant@demo.care-ai',
      name: 'Oliver Grant',
      role: 'patient',
      initials: 'OG',
      ageSexLabel: '46M',
      nhsDisplayId: 'NHS #810-332-47',
      assignedClinicianId: 'user-clinician-other',
      passwordSalt: oliverCreds.salt,
      passwordHash: oliverCreds.hash,
      acknowledgedOnboarding: true,
    },
  ];

  const confirmedFacts: ConfirmedFact[] = [
    {
      id: 'fact-mv-1',
      patientId: 'user-patient-marcus',
      category: 'Diagnosis',
      status: 'Active',
      value: 'Mild asthma (Salbutamol inhaler PRN)',
      sourceConversationId: 'conv-mv-oct',
      sourceSessionLabel: 'Seasonal Asthma Follow-up',
      sourceDate: '2026-10-14T09:20:00.000Z',
      confirmedBy: 'Patient Confirmed',
      confirmerName: 'Marcus Vance',
      confirmedAt: '2026-10-14T09:25:00.000Z',
    },
    {
      id: 'fact-mv-2',
      patientId: 'user-patient-marcus',
      category: 'Allergy',
      status: 'Active',
      value: 'No known drug allergies (NKDA)',
      sourceConversationId: 'conv-mv-4091',
      sourceSessionLabel: 'Chest & Epigastric Discomfort',
      sourceDate: '2026-11-30T14:02:00.000Z',
      sourceMessageId: 'msg-mv-4091-6',
      confirmedBy: 'Patient Confirmed',
      confirmerName: 'Marcus Vance',
      confirmedAt: '2026-11-30T14:02:00.000Z',
    },
    {
      id: 'fact-mv-3',
      patientId: 'user-patient-marcus',
      category: 'Lifestyle',
      status: 'Active',
      value: 'Non-smoker',
      sourceConversationId: 'conv-mv-aug',
      sourceSessionLabel: 'Annual Health Check Intake',
      sourceDate: '2026-08-02T11:15:00.000Z',
      confirmedBy: 'Clinician Confirmed',
      confirmerName: 'Dr. Sarah Jenkins',
      confirmedAt: '2026-08-02T11:40:00.000Z',
    },
    {
      id: 'fact-er-1',
      patientId: 'user-patient-elena',
      category: 'Allergy',
      status: 'Active',
      value: 'Penicillin allergy (urticarial rash)',
      sourceConversationId: 'conv-er-4088',
      sourceSessionLabel: 'Recurrent Frontal Headaches',
      sourceDate: '2026-11-28T10:15:00.000Z',
      confirmedBy: 'Clinician Confirmed',
      confirmerName: 'Dr. Sarah Jenkins',
      confirmedAt: '2026-11-28T11:00:00.000Z',
    },
    {
      id: 'fact-dk-1',
      patientId: 'user-patient-david',
      category: 'Medication',
      status: 'Active',
      value: 'Ramipril 5mg once daily (hypertension)',
      sourceConversationId: 'conv-dk-4085',
      sourceSessionLabel: 'Persistent Dry Cough & Fatigue',
      sourceDate: '2026-11-29T16:10:00.000Z',
      confirmedBy: 'Patient Confirmed',
      confirmerName: 'David Kim',
      confirmedAt: '2026-11-29T16:12:00.000Z',
    },
  ];

  const conversations: ConversationRecord[] = [
    {
      id: 'conv-mv-4091',
      caseCode: '#RP-4091',
      patientId: 'user-patient-marcus',
      assignedClinicianId: 'user-clinician-jenkins',
      title: 'Chest & Epigastric Discomfort',
      status: 'submitted',
      reviewState: 'needs_review',
      revision: 1,
      createdAt: '2026-11-30T13:54:00.000Z',
      updatedAt: '2026-11-30T14:28:00.000Z',
      submittedAt: '2026-11-30T14:02:00.000Z',
      patientConfirmedAck: true,
      messages: [
        {
          id: 'msg-mv-4091-1',
          conversationId: 'conv-mv-4091',
          turnNumber: 1,
          sender: 'assistant',
          content:
            "Hello Marcus. I'm here to help gather details about how you've been feeling before your GP appointment with Dr. Jenkins. Could you describe what's been bothering you and when it started?",
          createdAt: '2026-11-30T13:54:00.000Z',
        },
        {
          id: 'msg-mv-4091-2',
          conversationId: 'conv-mv-4091',
          turnNumber: 2,
          sender: 'patient',
          content:
            "Hi. For the past two weeks, I've had this persistent burning feeling in my upper chest, right below the throat. It seems worse at night.",
          createdAt: '2026-11-30T13:56:00.000Z',
        },
        {
          id: 'msg-mv-4091-3',
          conversationId: 'conv-mv-4091',
          turnNumber: 3,
          sender: 'assistant',
          content:
            'Thank you for explaining that. To help your doctor understand better, does this burning sensation happen after certain meals or when lying down, and have you noticed any shortness of breath or pain radiating to your arms or jaw?',
          createdAt: '2026-11-30T13:57:00.000Z',
        },
        {
          id: 'msg-mv-4091-4',
          conversationId: 'conv-mv-4091',
          turnNumber: 4,
          sender: 'patient',
          content:
            'It mostly burns right behind my breastbone about an hour after dinner, especially if I have pasta or coffee, and gets worse when I lie flat. No pain in my arms or jaw, and no shortness of breath, just an uncomfortable sour taste in my mouth sometimes.',
          createdAt: '2026-11-30T13:59:00.000Z',
        },
        {
          id: 'msg-mv-4091-5',
          conversationId: 'conv-mv-4091',
          turnNumber: 5,
          sender: 'assistant',
          content:
            'That is very helpful context. Have you taken any over-the-counter remedies like antacids, and have you had any difficulty swallowing or unintended weight loss?',
          createdAt: '2026-11-30T14:00:00.000Z',
        },
        {
          id: 'msg-mv-4091-6',
          conversationId: 'conv-mv-4091',
          turnNumber: 6,
          sender: 'patient',
          content:
            'I tried Tums chewables a few times. They help take the edge off for maybe an hour, but then the burning creeps back. No trouble swallowing and my weight is normal. Also still only using my blue asthma inhaler rarely and have no allergies.',
          originalContent:
            'I tried Tums chewables a few times. They help take the edge off for maybe an hour, but then the burning creeps back.',
          amendedAt: '2026-11-30T14:01:45.000Z',
          createdAt: '2026-11-30T14:01:00.000Z',
        },
      ],
      patientReviewItems: [
        {
          id: 'rev-mv-1',
          sectionKey: 'symptoms',
          eyebrow: 'Primary Complaint',
          title: 'Main Symptoms & Timeline',
          questionAsked: 'What is your main symptom and how long has it lasted?',
          answerText:
            'Persistent burning feeling in the upper chest / behind the breastbone for two weeks, worse at night.',
          sourceMessageId: 'msg-mv-4091-2',
          sourceTurnNumber: 2,
        },
        {
          id: 'rev-mv-2',
          sectionKey: 'triggers',
          eyebrow: 'Aggravating Context',
          title: 'Triggers & Exacerbating Factors',
          questionAsked: 'When does it occur and what makes it worse or better?',
          answerText:
            'Burns about an hour after dinner (especially pasta or coffee) and worsens when lying flat. Temporary ~1 hour relief from Tums antacids.',
          sourceMessageId: 'msg-mv-4091-4',
          sourceTurnNumber: 4,
        },
        {
          id: 'rev-mv-3',
          sectionKey: 'red_flags',
          eyebrow: 'Safety & Differential',
          title: 'Associated Symptoms & Exclusions',
          questionAsked: 'Any shortness of breath, radiating pain, or swallowing difficulty?',
          answerText:
            'No arm/jaw pain, no shortness of breath, no trouble swallowing, and normal weight. Occasional sour taste in mouth.',
          sourceMessageId: 'msg-mv-4091-4',
          sourceTurnNumber: 4,
        },
        {
          id: 'rev-mv-4',
          sectionKey: 'meds',
          eyebrow: 'Patient History Profile',
          title: 'Current Medications & Allergies',
          questionAsked: 'Current medicines, OTC remedies, and known allergies?',
          answerText:
            'Salbutamol inhaler as needed for mild asthma; OTC Tums chewables recently; no known drug allergies.',
          originalAnswerText: 'Tried Tums chewables a few times.',
          amendedAt: '2026-11-30T14:01:45.000Z',
          sourceMessageId: 'msg-mv-4091-6',
          sourceTurnNumber: 6,
        },
      ],
      summaryRevisions: [
        {
          id: 'sum-mv-4091-1',
          revisionNumber: 1,
          authorRole: 'ai',
          authorName: 'Care-AI Summary',
          createdAt: '2026-11-30T14:02:30.000Z',
          narrative:
            'Marcus Vance (42M) reports a 2-week history of persistent retrosternal burning below the throat, occurring roughly 1 hour after evening meals (notably pasta or coffee) and worsening when lying flat, accompanied by an occasional sour taste. He denies radiating pain to the arms or jaw, dyspnoea, dysphagia, or weight loss. Over-the-counter calcium carbonate chewables (Tums) provide roughly 1 hour of partial relief. Background history includes mild asthma managed with PRN salbutamol, no known drug allergies, and non-smoker status.',
          groups: [
            {
              id: 'sg-1',
              group: 'Concern & Timeline',
              statement:
                'Two-week history of retrosternal burning below the throat, worse at night, ~1 hour post-dinner (pasta/coffee) and when supine, with intermittent sour taste.',
              sourceMessageIds: ['msg-mv-4091-2', 'msg-mv-4091-4'],
            },
            {
              id: 'sg-2',
              group: 'Relevant History',
              statement:
                'Denies arm/jaw radiation, shortness of breath, dysphagia, or weight change. Mild asthma on PRN salbutamol; non-smoker.',
              sourceMessageIds: ['msg-mv-4091-4', 'msg-mv-4091-6'],
            },
            {
              id: 'sg-3',
              group: 'Medicines & Allergies',
              statement:
                'Using OTC Tums chewables with transient (~1h) relief; blue salbutamol inhaler PRN; no known drug allergies.',
              sourceMessageIds: ['msg-mv-4091-6'],
            },
            {
              id: 'sg-4',
              group: 'Patient Priority',
              statement:
                'Seeking relief for nocturnal burning discomfort and assessment prior to GP consultation.',
              sourceMessageIds: ['msg-mv-4091-2'],
            },
          ],
        },
      ],
      clinicalSupport: {
        id: 'cs-mv-4091-1',
        revision: 1,
        generatedAt: '2026-11-30T14:02:35.000Z',
        modelVersion: 'seeded example (not a live model call)',
        protocolVersion: 'legacy demonstration fixture',
        suggestions: [
          {
            id: 'sug-mv-1',
            section: 'differential',
            title: 'Gastro-oesophageal reflux disease (GORD / dyspepsia)',
            rationale:
              'Postprandial retrosternal burning worse on lying flat, sour taste, and transient antacid relief align closely with typical reflux symptom pattern in the absence of alarm features.',
            uncertaintyNote:
              'Physical examination, vital signs, and abdominal palpation have not yet been recorded.',
            patientMessageIds: ['msg-mv-4091-2', 'msg-mv-4091-4'],
            referenceIds: ['ref-nice-ng90-1'],
            decision: 'pending',
          },
          {
            id: 'sug-mv-2',
            section: 'differential',
            title: 'Ischaemic or non-cardiac chest pain (to be excluded clinically)',
            rationale:
              'Although the patient denies exertion-triggered pain, radiation to arm/jaw, or dyspnoea, upper chest discomfort in a 42-year-old adult warrants focused cardiovascular risk review at examination.',
            uncertaintyNote:
              'Cardiovascular risk factors (family history, blood pressure, lipids) were not elicited during intake.',
            patientMessageIds: ['msg-mv-4091-2', 'msg-mv-4091-4'],
            referenceIds: ['ref-nice-cg95'],
            decision: 'pending',
          },
          {
            id: 'sug-mv-3',
            section: 'investigations',
            title: 'Resting 12-lead ECG and targeted chest/epigastric examination',
            rationale:
              'Supports objective exclusion of cardiac causes where chest discomfort cannot be excluded by history alone, alongside epigastric and chest wall palpation.',
            uncertaintyNote: 'Confirm haemodynamic stability and chest wall reproducibility in clinic.',
            patientMessageIds: ['msg-mv-4091-2', 'msg-mv-4091-4'],
            referenceIds: ['ref-nice-cg95'],
            decision: 'pending',
          },
          {
            id: 'sug-mv-4',
            section: 'medications',
            title: 'Consider 4-week full-dose PPI trial (e.g., Omeprazole 20mg daily) — not a prescription',
            rationale:
              'NICE NG90 recommends offering a 4-week empirical full-dose PPI alongside lifestyle adjustments (avoiding late meals, head-of-bed elevation) for uninvestigated reflux without red flags.',
            uncertaintyNote:
              'Not a prescription. Clinician must confirm renal/hepatic suitability and potential drug interactions before prescribing.',
            patientMessageIds: ['msg-mv-4091-4', 'msg-mv-4091-6'],
            referenceIds: ['ref-nice-ng90-1'],
            decision: 'pending',
          },
        ],
        abstentions: [
          {
            section: 'investigations',
            title: 'Urgent 2-week-wait upper GI endoscopy: Insufficient supported indication',
            reason:
              'Under NICE NG12, urgent endoscopy criteria (dysphagia, or age >=55 with weight loss and upper abdominal pain/reflux) are not met by the reported history.',
            missingInformation:
              'Reassess directly in clinic for any unmentioned dysphagia, persistent vomiting, or GI bleeding.',
            referenceIds: ['ref-nice-ng12-gi'],
          },
        ],
        urgencyProse: {
          assessment: 'Routine GP appointment (within 1–2 weeks, or same-week if symptoms worsen)',
          rationale:
            'No cardiac red-flag radiation or dyspnoea reported, and no GI alarm features (dysphagia, weight loss) elicited in the intake transcript.',
          safetyNetting:
            'Advise immediate emergency assessment if acute crushing chest pressure, arm/jaw radiation, sweating, or shortness of breath develops; seek prompt GP review if dysphagia or vomiting occurs.',
          patientMessageIds: ['msg-mv-4091-4', 'msg-mv-4091-6'],
          referenceIds: ['ref-nice-cg95', 'ref-nice-ng12-gi'],
        },
      },
      noteRevisions: [
        {
          id: 'note-mv-2',
          revisionNumber: 2,
          content:
            'Patient presents with 2-week history of classic reflux symptoms (retrosternal burning after meals, nocturnal recumbency aggravation). Denies cardiac or red flag symptoms.\n\nPlan:\n1. Confirm physical exam (chest clear, heart sounds normal, epigastric palpation) and consider baseline ECG.\n2. Discuss 4-week trial of Omeprazole 20mg OD + lifestyle measures (elevate head of bed, avoid late meals/coffee).\n3. Safety-net for alarm features (dysphagia, haematemesis, unintentional weight loss) or cardiac symptoms.',
          authorName: 'Dr. Sarah Jenkins',
          savedAt: '2026-11-30T14:28:00.000Z',
        },
        {
          id: 'note-mv-1',
          revisionNumber: 1,
          content:
            'Initial impression: 2-week retrosternal burning suggestive of GORD. Denies dysphagia or radiating chest pain. Awaiting in-person clinical exam.',
          authorName: 'Dr. Sarah Jenkins',
          savedAt: '2026-11-30T14:15:00.000Z',
        },
      ],
      activeJob: null,
    },
    {
      id: 'conv-mv-oct',
      caseCode: '#RP-3812',
      patientId: 'user-patient-marcus',
      assignedClinicianId: 'user-clinician-jenkins',
      title: 'Seasonal Asthma Follow-up',
      status: 'submitted',
      reviewState: 'reviewed',
      revision: 1,
      createdAt: '2026-10-14T09:10:00.000Z',
      updatedAt: '2026-10-14T09:45:00.000Z',
      submittedAt: '2026-10-14T09:20:00.000Z',
      reviewedAt: '2026-10-14T09:45:00.000Z',
      reviewedBy: 'Dr. Sarah Jenkins',
      patientConfirmedAck: true,
      messages: [
        {
          id: 'msg-mv-oct-1',
          conversationId: 'conv-mv-oct',
          turnNumber: 1,
          sender: 'assistant',
          content: 'Hello Marcus. How has your breathing and asthma control been since your last check-in?',
          createdAt: '2026-10-14T09:10:00.000Z',
        },
        {
          id: 'msg-mv-oct-2',
          conversationId: 'conv-mv-oct',
          turnNumber: 2,
          sender: 'patient',
          content:
            'Mostly fine, just occasional mild wheeze when jogging in cold morning air. I use my blue salbutamol inhaler maybe once every two weeks.',
          createdAt: '2026-10-14T09:14:00.000Z',
        },
      ],
      patientReviewItems: [
        {
          id: 'rev-mv-oct-1',
          sectionKey: 'symptoms',
          eyebrow: 'Asthma Control',
          title: 'Reliever Frequency & Triggers',
          questionAsked: 'How has your breathing been and how often do you use your inhaler?',
          answerText:
            'Occasional mild wheeze in cold air; salbutamol inhaler used approximately once every two weeks.',
          sourceMessageId: 'msg-mv-oct-2',
          sourceTurnNumber: 2,
        },
      ],
      summaryRevisions: [
        {
          id: 'sum-mv-oct-1',
          revisionNumber: 1,
          authorRole: 'ai',
          authorName: 'Care-AI Summary',
          createdAt: '2026-10-14T09:21:00.000Z',
          narrative:
            'Well-controlled mild asthma with cold-air exertional triggers only. Infrequent SABA reliever use (~1 dose per 2 weeks).',
          groups: [
            {
              id: 'sg-oct-1',
              group: 'Concern & Timeline',
              statement: 'Occasional mild cold-air wheeze; SABA use approx. once every 2 weeks.',
              sourceMessageIds: ['msg-mv-oct-2'],
            },
          ],
        },
      ],
      clinicalSupport: {
        id: 'cs-mv-oct-1',
        revision: 1,
        generatedAt: '2026-10-14T09:21:10.000Z',
        modelVersion: 'seeded example (not a live model call)',
        protocolVersion: 'legacy demonstration fixture',
        suggestions: [
          {
            id: 'sug-oct-1',
            section: 'medications',
            title: 'Continue PRN SABA only; check inhaler technique at review',
            rationale: 'Reliever use is well below the 3x/week threshold for step-up ICS therapy.',
            patientMessageIds: ['msg-mv-oct-2'],
            referenceIds: ['ref-bts-sign-asthma'],
            decision: 'accepted',
            decidedBy: 'Dr. Sarah Jenkins',
            decidedAt: '2026-10-14T09:44:00.000Z',
          },
        ],
        abstentions: [],
        urgencyProse: {
          assessment: 'Routine annual asthma review',
          rationale: 'Low reliever usage and absence of nocturnal waking or acute exacerbation.',
          safetyNetting: 'Seek prompt review if reliever use reaches 3+ times per week or night waking occurs.',
          patientMessageIds: ['msg-mv-oct-2'],
          referenceIds: ['ref-bts-sign-asthma'],
        },
      },
      noteRevisions: [
        {
          id: 'note-mv-oct-1',
          revisionNumber: 1,
          content: 'Asthma remains well controlled on PRN salbutamol. Inhaler technique reviewed and reinforced.',
          authorName: 'Dr. Sarah Jenkins',
          savedAt: '2026-10-14T09:45:00.000Z',
        },
      ],
      activeJob: null,
    },
    {
      id: 'conv-mv-aug',
      caseCode: '#RP-3490',
      patientId: 'user-patient-marcus',
      assignedClinicianId: 'user-clinician-jenkins',
      title: 'Annual Health Check Intake',
      status: 'submitted',
      reviewState: 'reviewed',
      revision: 1,
      createdAt: '2026-08-02T11:00:00.000Z',
      updatedAt: '2026-08-02T11:40:00.000Z',
      submittedAt: '2026-08-02T11:15:00.000Z',
      reviewedAt: '2026-08-02T11:40:00.000Z',
      reviewedBy: 'Dr. Sarah Jenkins',
      patientConfirmedAck: true,
      messages: [
        {
          id: 'msg-mv-aug-1',
          conversationId: 'conv-mv-aug',
          turnNumber: 1,
          sender: 'assistant',
          content: 'Hello Marcus. Have there been any changes in your general health, smoking status, or medications?',
          createdAt: '2026-08-02T11:00:00.000Z',
        },
        {
          id: 'msg-mv-aug-2',
          conversationId: 'conv-mv-aug',
          turnNumber: 2,
          sender: 'patient',
          content: 'No new issues. Still a non-smoker, exercising twice a week, no allergies.',
          createdAt: '2026-08-02T11:08:00.000Z',
        },
      ],
      patientReviewItems: [],
      summaryRevisions: [
        {
          id: 'sum-mv-aug-1',
          revisionNumber: 1,
          authorRole: 'ai',
          authorName: 'Care-AI Summary',
          createdAt: '2026-08-02T11:16:00.000Z',
          narrative: 'Routine annual preventive health check. Non-smoker, exercises twice weekly, no new concerns.',
          groups: [
            {
              id: 'sg-aug-1',
              group: 'Relevant History',
              statement: 'Non-smoker, exercises twice weekly, no drug allergies.',
              sourceMessageIds: ['msg-mv-aug-2'],
            },
          ],
        },
      ],
      clinicalSupport: {
        id: 'cs-mv-aug-1',
        revision: 1,
        generatedAt: '2026-08-02T11:16:05.000Z',
        modelVersion: 'seeded example (not a live model call)',
        protocolVersion: 'legacy demonstration fixture',
        suggestions: [],
        abstentions: [
          {
            section: 'differential',
            title: 'No acute complaint reported',
            reason: 'Preventive check-in with no active symptoms.',
            missingInformation: 'Routine clinic blood pressure and BMI check during visit.',
            referenceIds: [],
          },
        ],
        urgencyProse: {
          assessment: 'Routine scheduled health check',
          rationale: 'Asymptomatic preventive review.',
          safetyNetting: 'Standard preventive guidance.',
          patientMessageIds: ['msg-mv-aug-2'],
          referenceIds: [],
        },
      },
      noteRevisions: [],
      activeJob: null,
    },
    {
      id: 'conv-er-4088',
      caseCode: '#RP-4088',
      patientId: 'user-patient-elena',
      assignedClinicianId: 'user-clinician-jenkins',
      title: 'Recurrent Frontal Headaches',
      status: 'submitted',
      reviewState: 'reviewed',
      revision: 1,
      createdAt: '2026-11-28T09:50:00.000Z',
      updatedAt: '2026-11-28T11:05:00.000Z',
      submittedAt: '2026-11-28T10:15:00.000Z',
      reviewedAt: '2026-11-28T11:05:00.000Z',
      reviewedBy: 'Dr. Sarah Jenkins',
      patientConfirmedAck: true,
      messages: [
        {
          id: 'msg-er-1',
          conversationId: 'conv-er-4088',
          turnNumber: 1,
          sender: 'assistant',
          content: 'Hello Elena. Could you tell me about the headaches you have been experiencing?',
          createdAt: '2026-11-28T09:50:00.000Z',
        },
        {
          id: 'msg-er-2',
          conversationId: 'conv-er-4088',
          turnNumber: 2,
          sender: 'patient',
          content:
            'Over the last month I have had throbbing headaches around my forehead about twice a week, lasting 6–8 hours with sensitivity to bright screens and mild nausea. Ibuprofen helps a little. No fever, neck stiffness, or sudden thunderclap onset. Remember I am allergic to penicillin.',
          createdAt: '2026-11-28T09:56:00.000Z',
        },
      ],
      patientReviewItems: [
        {
          id: 'rev-er-1',
          sectionKey: 'symptoms',
          eyebrow: 'Primary Complaint',
          title: 'Headache Pattern & Red Flags',
          questionAsked: 'Describe your headache location, duration, and associated symptoms.',
          answerText:
            'Throbbing frontal headaches twice weekly for 1 month, lasting 6–8h with photophobia and mild nausea. No fever, neck stiffness, or thunderclap onset.',
          sourceMessageId: 'msg-er-2',
          sourceTurnNumber: 2,
        },
      ],
      summaryRevisions: [
        {
          id: 'sum-er-1',
          revisionNumber: 1,
          authorRole: 'ai',
          authorName: 'Care-AI Summary',
          createdAt: '2026-11-28T10:16:00.000Z',
          narrative:
            'Elena Rostova (29F) reports 1-month history of recurrent throbbing frontal headaches (~2/week, lasting 6–8 hours) with photophobia and mild nausea, partially responsive to ibuprofen. Denies fever, meningism, or thunderclap onset. Penicillin allergy documented.',
          groups: [
            {
              id: 'sg-er-1',
              group: 'Concern & Timeline',
              statement: '1-month recurrent throbbing frontal headaches, 2x/week, 6–8h duration, photophobia and mild nausea.',
              sourceMessageIds: ['msg-er-2'],
            },
            {
              id: 'sg-er-2',
              group: 'Medicines & Allergies',
              statement: 'Uses ibuprofen with partial relief; confirmed penicillin allergy.',
              sourceMessageIds: ['msg-er-2'],
            },
          ],
        },
      ],
      clinicalSupport: {
        id: 'cs-er-1',
        revision: 1,
        generatedAt: '2026-11-28T10:16:15.000Z',
        modelVersion: 'seeded example (not a live model call)',
        protocolVersion: 'legacy demonstration fixture',
        suggestions: [
          {
            id: 'sug-er-1',
            section: 'differential',
            title: 'Migraine without aura',
            rationale: 'Recurrent 4–72h pulsating headaches with photophobia and nausea meet NICE CG150 pattern.',
            patientMessageIds: ['msg-er-2'],
            referenceIds: ['ref-nice-cg150'],
            decision: 'accepted',
            decidedBy: 'Dr. Sarah Jenkins',
            decidedAt: '2026-11-28T11:02:00.000Z',
          },
          {
            id: 'sug-er-2',
            section: 'investigations',
            title: 'Structured headache diary & neurological examination',
            rationale: 'NICE CG150 supports tracking frequency and analgesic days to exclude medication-overuse headache.',
            patientMessageIds: ['msg-er-2'],
            referenceIds: ['ref-nice-cg150'],
            decision: 'accepted',
            decidedBy: 'Dr. Sarah Jenkins',
            decidedAt: '2026-11-28T11:03:00.000Z',
          },
        ],
        abstentions: [],
        urgencyProse: {
          assessment: 'Routine GP consultation within 2 weeks',
          rationale: 'No thunderclap onset, fever, neck stiffness, or focal neurological deficits reported.',
          safetyNetting: 'Urgent assessment if sudden severe headache, fever, rash, neck stiffness, or visual loss develops.',
          patientMessageIds: ['msg-er-2'],
          referenceIds: ['ref-nice-cg150'],
        },
      },
      noteRevisions: [
        {
          id: 'note-er-1',
          revisionNumber: 1,
          content: 'Likely migraine without aura. Discussed headache diary and acute triptan option if NSAID remains insufficient.',
          authorName: 'Dr. Sarah Jenkins',
          savedAt: '2026-11-28T11:04:00.000Z',
        },
      ],
      activeJob: null,
    },
    {
      id: 'conv-dk-4085',
      caseCode: '#RP-4085',
      patientId: 'user-patient-david',
      assignedClinicianId: 'user-clinician-jenkins',
      title: 'Persistent Dry Cough & Fatigue',
      status: 'submitted',
      reviewState: 'needs_review',
      revision: 1,
      createdAt: '2026-11-29T15:50:00.000Z',
      updatedAt: '2026-11-29T16:12:00.000Z',
      submittedAt: '2026-11-29T16:10:00.000Z',
      patientConfirmedAck: true,
      messages: [
        {
          id: 'msg-dk-1',
          conversationId: 'conv-dk-4085',
          turnNumber: 1,
          sender: 'assistant',
          content: 'Hello David. What symptoms prompted you to book this appointment, and when did they begin?',
          createdAt: '2026-11-29T15:50:00.000Z',
        },
        {
          id: 'msg-dk-2',
          conversationId: 'conv-dk-4085',
          turnNumber: 2,
          sender: 'patient',
          content:
            'I have had a dry tickly cough for about 4 weeks and feel a bit tired. I take my blood pressure pill Ramipril 5mg every morning. Not sure if I had a cold beforehand, and I have not noticed coughing up blood.',
          createdAt: '2026-11-29T15:58:00.000Z',
        },
      ],
      patientReviewItems: [
        {
          id: 'rev-dk-1',
          sectionKey: 'symptoms',
          eyebrow: 'Primary Complaint',
          title: 'Persistent Cough & Medications',
          questionAsked: 'How long has the cough lasted and what medicines do you take?',
          answerText:
            'Dry tickly cough for ~4 weeks with mild fatigue; takes Ramipril 5mg daily; denies haemoptysis.',
          sourceMessageId: 'msg-dk-2',
          sourceTurnNumber: 2,
        },
      ],
      summaryRevisions: [
        {
          id: 'sum-dk-1',
          revisionNumber: 1,
          authorRole: 'ai',
          authorName: 'Care-AI Summary',
          createdAt: '2026-11-29T16:11:00.000Z',
          narrative:
            'David Kim (58M) reports a 4-week dry cough and mild fatigue. Takes Ramipril 5mg OD. Denies haemoptysis. Smoking history, weight change, and duration of Ramipril therapy remain unconfirmed.',
          groups: [
            {
              id: 'sg-dk-1',
              group: 'Concern & Timeline',
              statement: '4-week dry tickly cough with mild fatigue; denies haemoptysis.',
              sourceMessageIds: ['msg-dk-2'],
            },
            {
              id: 'sg-dk-2',
              group: 'Medicines & Allergies',
              statement: 'Takes Ramipril 5mg daily (start date not specified).',
              sourceMessageIds: ['msg-dk-2'],
            },
          ],
        },
      ],
      clinicalSupport: {
        id: 'cs-dk-1',
        revision: 1,
        generatedAt: '2026-11-29T16:11:20.000Z',
        modelVersion: 'seeded example (not a live model call)',
        protocolVersion: 'legacy demonstration fixture',
        suggestions: [
          {
            id: 'sug-dk-1',
            section: 'differential',
            title: 'ACE-inhibitor induced cough (Ramipril-related) vs post-viral airway hypersensitivity',
            rationale:
              'Dry cough in a patient taking Ramipril requires checking when the ACE inhibitor was started or titrated alongside post-infectious causes.',
            uncertaintyNote:
              'Smoking history, weight loss, night sweats, and Ramipril start date were not captured.',
            patientMessageIds: ['msg-dk-2'],
            referenceIds: ['ref-cks-cough'],
            decision: 'pending',
          },
          {
            id: 'sug-dk-2',
            section: 'investigations',
            title: 'Consider chest radiograph (CXR) given 4-week persistent cough in age 58',
            rationale:
              'NICE CKS advises evaluating persistent cough >=3 weeks for smoking status, systemic symptoms, and chest imaging in older adults.',
            uncertaintyNote: 'Confirm smoking history and constitutional symptoms in consultation.',
            patientMessageIds: ['msg-dk-2'],
            referenceIds: ['ref-cks-cough'],
            decision: 'pending',
          },
        ],
        abstentions: [
          {
            section: 'medications',
            title: 'Medication change recommendation: Insufficient supported information',
            reason:
              'Cannot recommend switching Ramipril to an ARB without knowing start date, current blood pressure readings, renal function, and allergy history.',
            missingInformation: 'Confirm Ramipril initiation date, recent U&Es, and BP log.',
            referenceIds: ['ref-cks-cough'],
          },
        ],
        urgencyProse: {
          assessment: 'Prompt GP appointment within 3–5 days',
          rationale:
            'Cough exceeds 3 weeks in a 58-year-old adult and requires smoking/constitutional symptom verification and chest examination.',
          safetyNetting:
            'Seek urgent care if breathlessness at rest, chest pain, or haemoptysis develops.',
          patientMessageIds: ['msg-dk-2'],
          referenceIds: ['ref-cks-cough'],
        },
      },
      noteRevisions: [],
      activeJob: null,
    },
    {
      id: 'conv-ap-4079',
      caseCode: '#RP-4079',
      patientId: 'user-patient-amira',
      assignedClinicianId: 'user-clinician-jenkins',
      title: 'Exertional Wheeze Review',
      status: 'submitted',
      reviewState: 'needs_review',
      revision: 1,
      createdAt: '2026-11-27T11:20:00.000Z',
      updatedAt: '2026-11-27T11:38:00.000Z',
      submittedAt: '2026-11-27T11:38:00.000Z',
      patientConfirmedAck: true,
      messages: [
        {
          id: 'msg-ap-1',
          conversationId: 'conv-ap-4079',
          turnNumber: 1,
          sender: 'assistant',
          content: 'Hello Amira. Tell me about the breathing symptoms you wanted to discuss today.',
          createdAt: '2026-11-27T11:20:00.000Z',
        },
        {
          id: 'msg-ap-2',
          conversationId: 'conv-ap-4079',
          turnNumber: 2,
          sender: 'patient',
          content:
            'My chest feels tight and wheezy when walking uphill for the past 10 days, and I have woken up coughing twice this week.',
          createdAt: '2026-11-27T11:27:00.000Z',
        },
      ],
      patientReviewItems: [],
      summaryRevisions: [
        {
          id: 'sum-ap-1',
          revisionNumber: 1,
          authorRole: 'ai',
          authorName: 'Care-AI Summary',
          createdAt: '2026-11-27T11:39:00.000Z',
          narrative:
            'Amira Patel (34F) reports 10 days of exertional chest tightness and wheeze on inclines, plus two episodes of nocturnal cough this week.',
          groups: [
            {
              id: 'sg-ap-1',
              group: 'Concern & Timeline',
              statement: '10 days of exertional wheeze/tightness + 2 nocturnal cough episodes this week.',
              sourceMessageIds: ['msg-ap-2'],
            },
          ],
        },
      ],
      clinicalSupport: {
        id: 'cs-ap-1',
        revision: 1,
        generatedAt: '2026-11-27T11:39:15.000Z',
        modelVersion: 'seeded example (not a live model call)',
        protocolVersion: 'legacy demonstration fixture',
        suggestions: [
          {
            id: 'sug-ap-1',
            section: 'investigations',
            title: 'Peak expiratory flow / spirometry & asthma control review',
            rationale:
              'Nocturnal cough and exertional wheeze warrant objective airway variability testing and review of any current inhaler usage.',
            patientMessageIds: ['msg-ap-2'],
            referenceIds: ['ref-bts-sign-asthma'],
            decision: 'pending',
          },
        ],
        abstentions: [
          {
            section: 'medications',
            title: 'Inhaler step-up: Insufficient supported information',
            reason: 'Current inhaler prescription, adherence, and allergy status were not reported in intake.',
            missingInformation: 'Verify current inhalers, SABA frequency, and drug allergies.',
            referenceIds: ['ref-bts-sign-asthma'],
          },
        ],
        urgencyProse: {
          assessment: 'Routine-prompt GP review within 2–3 days',
          rationale: 'Nocturnal waking indicates suboptimal airway control requiring timely assessment.',
          safetyNetting: 'Seek urgent care if unable to complete sentences, worsening breathlessness, or rescue inhaler fails to relieve symptoms.',
          patientMessageIds: ['msg-ap-2'],
          referenceIds: ['ref-bts-sign-asthma'],
        },
      },
      noteRevisions: [],
      activeJob: null,
    },
    {
      id: 'conv-og-unassigned',
      caseCode: '#RP-4001',
      patientId: 'user-patient-unassigned',
      assignedClinicianId: 'user-clinician-other',
      title: 'Unassigned Clinic Patient Test Record',
      status: 'submitted',
      reviewState: 'needs_review',
      revision: 1,
      createdAt: '2026-11-20T09:00:00.000Z',
      updatedAt: '2026-11-20T09:10:00.000Z',
      submittedAt: '2026-11-20T09:10:00.000Z',
      patientConfirmedAck: true,
      messages: [],
      patientReviewItems: [],
      summaryRevisions: [],
      clinicalSupport: null,
      noteRevisions: [],
      activeJob: null,
    },
  ];

  const auditEvents: AuditEvent[] = [];

  return {
    users,
    sessions: [],
    conversations,
    confirmedFacts,
    auditEvents,
  };
}

class CareStore {
  private data: StoreSchema;

  constructor() {
    this.data = this.load();
  }

  private load(): StoreSchema {
    if (process.env.SUPABASE_URL?.trim()) return {users:[],sessions:[],conversations:[],confirmedFacts:[],auditEvents:[]};
    try {
      if (fs.existsSync(STORE_PATH)) {
        const raw = fs.readFileSync(STORE_PATH, "utf8");
        const parsed = JSON.parse(raw) as StoreSchema;
        if (
          parsed &&
          Array.isArray(parsed.users) &&
          Array.isArray(parsed.conversations)
        ) {
          return parsed;
        }
        throw new Error('Invalid local store shape');
      }
    } catch {
      throw new Error('Local Care-AI data could not be read. The original file was preserved; restore it before restarting.');
    }
    const fresh = createInitialStore();
    this.persist(fresh);
    return fresh;
  }

  private persist(next: StoreSchema): void {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmpPath = `${STORE_PATH}.${crypto.randomBytes(6).toString("hex")}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(next, null, 2), "utf8");
    // Windows sync/antivirus software can briefly lock an atomic replacement.
    // Retry the rename; never fall back to truncating the saved file.
    for (let attempt = 0; ; attempt++) {
      try {
        fs.renameSync(tmpPath, STORE_PATH);
        break;
      } catch (error) {
        if (
          attempt >= 5 ||
          !["EPERM", "EBUSY", "EACCES"].includes(
            (error as NodeJS.ErrnoException).code ?? "",
          )
        ) {
          try {
            fs.unlinkSync(tmpPath);
          } catch {
            /* leave original intact */
          }
          throw error;
        }
        Atomics.wait(
          new Int32Array(new SharedArrayBuffer(4)),
          0,
          0,
          20 * (attempt + 1),
        );
      }
    }
  }

  public read(): StoreSchema {
    return this.data;
  }

  public mutate<T>(fn: (draft: StoreSchema) => T): T {
    const next = structuredClone(this.data);
    const result = fn(next);
    this.persist(next);
    this.data = next;
    return result;
  }

  public logAudit(
    actorUserId: string,
    actorRole: "patient" | "clinician",
    action: string,
    targetId: string,
  ): void {
    this.mutate((draft) => {
      draft.auditEvents.push({
        id: `aud-${crypto.randomUUID()}`,
        actorUserId,
        actorRole,
        action,
        targetId,
        createdAt: new Date().toISOString(),
      });
      if (draft.auditEvents.length > 500) {
        draft.auditEvents = draft.auditEvents.slice(-500);
      }
    });
  }
}

export const store = new CareStore();
