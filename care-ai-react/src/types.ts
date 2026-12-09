export type UserRole = 'patient' | 'clinician';
export type ConversationStatus = 'draft' | 'submitted';
export type ReviewState =
  'draft' | 'processing' | 'needs_review' | 'reviewed' | 'failed';
export type DecisionStatus = 'pending' | 'accepted' | 'edited' | 'rejected';
export type FactStatus = 'Active' | 'Stopped' | 'Resolved' | 'Uncertain';
export type FactCategory =
  'Diagnosis' | 'Medication' | 'Allergy' | 'Lifestyle' | 'Surgical';
export type SuggestionSection =
  'differential' | 'investigations' | 'medications' | 'urgency';

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  initials: string;
  ageSexLabel?: string;
  nhsDisplayId?: string;
  clinicianTitle?: string;
  assignedClinicianId?: string;
  acknowledgedOnboarding: boolean;
}

export interface DemoAccountOption {
  email: string;
  name: string;
  role: UserRole;
  initials: string;
  subtitle: string;
}

export interface MessageItem {
  reviewChanges?: {before:string;after:string;at:string}[];
  id: string;
  conversationId: string;
  turnNumber: number;
  sender: 'patient' | 'assistant';
  content: string;
  originalContent?: string;
  amendedAt?: string;
  clientRequestId?: string;
  createdAt: string;
}

export interface PatientReviewItem {
  id: string;
  sectionKey: string;
  eyebrow: string;
  title: string;
  questionAsked: string;
  answerText: string;
  originalAnswerText?: string;
  amendedAt?: string;
  sourceMessageId: string;
  sourceTurnNumber: number;
}

export interface SummaryFactStatement {
  id: string;
  group:
    | 'Concern & Timeline'
    | 'Relevant History'
    | 'Medicines & Allergies'
    | 'Patient Priority'
    | 'Concern' | 'Timeline' | 'Medication' | 'Allergies' | 'History';
  statement: string;
  sourceMessageIds: string[];
}

export interface SummaryRevision {
  id: string;
  revisionNumber: number;
  authorRole: 'ai' | 'clinician';
  authorName: string;
  createdAt: string;
  narrative: string;
  groups: SummaryFactStatement[];
}

export interface ClinicalSuggestion {
  id: string;
  section: SuggestionSection;
  title: string;
  rationale: string;
  uncertaintyNote?: string;
  safetyNetting?: string;
  patientMessageIds: string[];
  referenceIds: string[];
  decision: DecisionStatus;
  editedText?: string;
  decidedBy?: string;
  decidedAt?: string;
}

export interface SectionAbstention {
  section: SuggestionSection;
  title: string;
  reason: string;
  missingInformation: string;
  referenceIds: string[];
}

export interface ClinicalSupportOutput {
  validationState?: 'grounded' | 'source-fallback';
  id: string;
  revision: number;
  generatedAt: string;
  modelVersion: string;
  protocolVersion: string;
  suggestions: ClinicalSuggestion[];
  abstentions: SectionAbstention[];
  urgencyProse: {
    assessment: string;
    rationale: string;
    safetyNetting: string;
    patientMessageIds: string[];
    referenceIds: string[];
  } | null;
}

export interface ClinicianNoteRevision {
  id: string;
  revisionNumber: number;
  content: string;
  authorName: string;
  savedAt: string;
}

export interface ConfirmedFact {
  supersedesFactId?: string;
  id: string;
  patientId: string;
  category: FactCategory;
  status: FactStatus;
  value: string;
  sourceConversationId: string;
  sourceSessionLabel: string;
  sourceDate: string;
  sourceMessageId?: string;
  confirmedBy: 'Patient Confirmed' | 'Clinician Confirmed';
  confirmerName: string;
  confirmedAt: string;
}

export interface GenerationJob {
  language?: 'en' | 'es';
  id: string;
  conversationId: string;
  type: 'chat_reply' | 'clinical_package';
  status: 'pending' | 'completed' | 'failed';
  errorMessage?: string;
  targetMessageId?: string;
  inputRevision: number;
  updatedAt: string;
}

export interface ReferenceChunk {
  passageKind?: 'summary' | 'quote';
  version?: string;
  id: string;
  code: string;
  title: string;
  publisher: string;
  section: string;
  publishedDate: string;
  reviewedDate: string;
  licenceAttribution: string;
  url: string;
  exactPassage: string;
  adaptedNotes: string;
  reviewStatus: 'Verified' | 'Needs Review';
}

export interface PatientConversationSummaryItem {
  id: string;
  caseCode: string;
  title: string;
  status: ConversationStatus;
  reviewState: ReviewState;
  createdAt: string;
  updatedAt: string;
  submittedAt: string | null;
  parentConversationId: string | null;
  messageCount: number;
}

export interface PatientConversationDetail {
  id: string;
  caseCode: string;
  parentConversationId: string | null;
  title: string;
  status: ConversationStatus;
  reviewState: ReviewState;
  createdAt: string;
  updatedAt: string;
  submittedAt: string | null;
  patientConfirmedAck: boolean;
  messages: MessageItem[];
  patientReviewItems: PatientReviewItem[];
  submittedSummary: {
    narrative: string;
    groups: SummaryFactStatement[];
    createdAt: string;
  } | null;
  activeJob: GenerationJob | null;
}

export interface ClinicianPatientListItem {
  id: string;
  name: string;
  initials: string;
  ageSexLabel: string;
  nhsDisplayId: string;
  submittedCount: number;
  needsReviewCount: number;
  latestSubmittedAt: string | null;
}

export interface ClinicianSessionListItem {
  id: string;
  caseCode: string;
  title: string;
  reviewState: ReviewState;
  revision: number;
  submittedAt: string;
  parentConversationId: string | null;
}

export interface ClinicianSessionDetail {
  reviewAudit?: { action: string; actorName?: string; at: string; reviewedAt?: string }[];
  clinicalSupportHistory?: ClinicalSupportOutput[];
  id: string;
  caseCode: string;
  patientId: string;
  assignedClinicianId: string;
  parentConversationId?: string;
  title: string;
  status: ConversationStatus;
  reviewState: ReviewState;
  revision: number;
  createdAt: string;
  updatedAt: string;
  submittedAt?: string;
  reviewedAt?: string;
  reviewedBy?: string;
  patientConfirmedAck: boolean;
  messages: MessageItem[];
  patientReviewItems: PatientReviewItem[];
  summaryRevisions: SummaryRevision[];
  clinicalSupport: ClinicalSupportOutput | null;
  noteRevisions: ClinicianNoteRevision[];
  activeJob: GenerationJob | null;
}

export function formatLocalDateTime(iso: string | undefined | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const datePart = d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const timePart = d.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  return `${datePart}, ${timePart}`;
}

export function formatLocalDate(iso: string | undefined | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatLocalTime(iso: string | undefined | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}
