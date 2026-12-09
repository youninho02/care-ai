import { welcomeMessage, patientLanguage } from './language.ts';
import { concernTitle } from './demoHygiene.ts';
import crypto from 'node:crypto';
import { store } from './store.ts';
import { createSupabaseDataClient, isSupabaseConfigured } from './supabase.ts';
import type {
  ClinicalSupportOutput,
  ConfirmedFact,
  ConversationRecord,
  DecisionStatus,
  FactCategory,
  FactStatus,
  GenerationJob,
  PatientReviewItem,
  SummaryFactStatement,
  UserRecord,
} from './types.ts';

type Reader = {
  getConversationByIdRaw(
    id: string,
    token?: string,
    clinical?: boolean,
  ): Promise<ConversationRecord | null>;
  getUserById(id: string, token?: string): Promise<UserRecord | null>;
  getConfirmedFactsForPatient(
    id: string,
    token?: string,
  ): Promise<ConfirmedFact[]>;
};
export class MutationError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
const id = (prefix: string) => crypto.randomUUID();
const now = () => new Date().toISOString();
const locks = new Map<string, Promise<unknown>>();
async function serial<T>(key: string, work: () => Promise<T>): Promise<T> {
  const previous = locks.get(key) ?? Promise.resolve();
  const next = previous.catch(() => {}).then(work);
  locks.set(key, next);
  try {
    return await next;
  } finally {
    if (locks.get(key) === next) locks.delete(key);
  }
}
function guard(ok: unknown, message: string, status = 409): asserts ok {
  if (!ok) throw new MutationError(status, message);
}
function draft(c: ConversationRecord, patientId?: string) {
  guard(
    !patientId || c.patientId === patientId,
    'Conversation not found.',
    404,
  );
  guard(c.status === 'draft', 'Submitted conversations are read-only.');
}
function clinical(c: ConversationRecord, clinicianId: string) {
  guard(
    c.status === 'submitted' && c.assignedClinicianId === clinicianId,
    'Submitted session not found.',
    404,
  );
}
function idle(c: ConversationRecord) {
  guard(
    c.activeJob?.status !== 'pending',
    'A saved request is already being processed.',
  );
}
function invalidate(c: ConversationRecord) {
  if (c.reviewState === 'reviewed') {
    c.reviewAudit ??= [];
    c.reviewAudit.push({
      action: 'review_invalidated',
      actorId: c.reviewedById,
      actorName: c.reviewedBy,
      at: now(),
      reviewedAt: c.reviewedAt,
    });
  }
  c.reviewState = 'needs_review';
  delete c.reviewedAt;
  delete c.reviewedBy;
  delete c.reviewedById;
}
function job(
  c: ConversationRecord,
  type: GenerationJob['type'],
  targetMessageId?: string,
): GenerationJob {
  guard(
    (c.generationAttempts ?? 0) < 40,
    'Session AI request limit reached. Your work is saved.',
  );
  return {
    id: id('job'),
    conversationId: c.id,
    type,
    status: 'pending',
    inputRevision: c.revision,
    updatedAt: now(),
    targetMessageId,
  };
}
function matchesJob(
  c: ConversationRecord,
  kind: GenerationJob['type'],
  expectedJobId?: string,
  leaseId?: string,
) {
  return (
    c.activeJob?.status === 'pending' &&
    c.activeJob.type === kind &&
    (!expectedJobId || c.activeJob.id === expectedJobId) &&
    (!leaseId || c.activeJob.leaseId === leaseId)
  );
}
export function createMutations(reader: Reader) {
  async function persist(c: ConversationRecord, previousVersion: number) {
    c.storageVersion = previousVersion + 1;
    if (isSupabaseConfigured()) {
      const { error } = await createSupabaseDataClient().rpc(
        'care_ai_save_conversation',
        {
          conversation_id: c.id,
          expected_version: previousVersion,
          snapshot: c,
        },
      );
      if (error)
        throw new MutationError(
          error.code === '40001' ? 409 : 503,
          error.code === '40001'
            ? 'This session changed in another window. Reload and retry.'
            : 'Unable to save session. Check the Care-AI database migration.',
        );
    } else
      store.mutate((s) => {
        const i = s.conversations.findIndex((x) => x.id === c.id);
        if (i < 0) s.conversations.unshift(c);
        else s.conversations[i] = c;
      });
  }
  async function change<T>(
    cid: string,
    fn: (c: ConversationRecord) => T,
    token?: string,
  ): Promise<{ conversation: ConversationRecord; value: T }> {
    return serial(cid, async () => {
      const original = await reader.getConversationByIdRaw(cid, token, true);
      guard(original, 'Conversation not found.', 404);
      const c = structuredClone(original);
      const value = fn(c);
      c.updatedAt = now();
      await persist(c, original.storageVersion ?? 0);
      return { conversation: c, value };
    });
  }
  return {
    async reserveReviewAttempt(cid: string, pid: string, token?: string) {
      return (
        await change(
          cid,
          (c) => {
            draft(c, pid);
            idle(c);
            guard(
              (c.generationAttempts ?? 0) < 40,
              'Session AI request limit reached.',
            );
            c.generationAttempts = (c.generationAttempts ?? 0) + 1;
          },
          token,
        )
      ).conversation;
    },
    async createPatientConversation(
      patient: UserRecord,
      parentConversationId?: string,
      token?: string,
      language?: string,
    ) {
      const parent = parentConversationId
        ? await reader.getConversationByIdRaw(parentConversationId, token)
        : null;
      if (parentConversationId)
        guard(
          parent &&
            parent.patientId === patient.id &&
            parent.status === 'submitted',
          'Submitted parent conversation not found.',
          404,
        );
      const facts = (
        await reader.getConfirmedFactsForPatient(patient.id, token)
      ).filter((f) => f.status === 'Active');
      const first = patient.name.split(' ')[0];
      const opening = welcomeMessage(first,patientLanguage(language),parent ?? undefined,facts.map(f=>`${f.value} (${patientLanguage(language)==='es'?'registrado':'recorded'} ${f.sourceDate.slice(0,10)})`).join('; '));
      const c: ConversationRecord = {
        id: id('conv'),
        caseCode: `#RP-${crypto.randomInt(10000, 99999)}`,
        patientId: patient.id,
        assignedClinicianId: patient.assignedClinicianId ?? '',
        parentConversationId: parent?.id,
        title: parent
          ? `Follow-up: ${parent.title}`
          : 'New Consultation Intake',
        status: 'draft',
        reviewState: 'draft',
        revision: 1,
        createdAt: now(),
        updatedAt: now(),
        patientConfirmedAck: false,
        messages: [],
        patientReviewItems: [],
        summaryRevisions: [],
        clinicalSupport: null,
        noteRevisions: [],
        activeJob: null,
      };
      c.messages = [
        {
          id: id('msg'),
          conversationId: c.id,
          turnNumber: 1,
          sender: 'assistant',
          content: opening,
          createdAt: now(),
        },
      ];
      await persist(c, -1);
      return c;
    },
    async appendPatientMessage(
      cid: string,
      pid: string,
      input: { content: string; clientRequestId: string; language?: 'en'|'es' },
      token?: string,
    ) {
      const result = await change(
        cid,
        (c) => {
          draft(c, pid);
          const existing = c.messages.find(
            (m) => m.clientRequestId === input.clientRequestId,
          );
          if (existing)
            return { deduplicated: true, patientMsgId: existing.id };
          idle(c);
          guard(
            c.messages.filter((m) => m.sender === 'patient').length < 30,
            'Session turn limit reached (30 patient turns). Please review and submit.',
          );
          const mid = id('msg');
          c.messages.push({
            id: mid,
            conversationId: cid,
            turnNumber: c.messages.length + 1,
            sender: 'patient',
            content: input.content,
            clientRequestId: input.clientRequestId,
            createdAt: now(),
          });
          c.revision++;
          c.patientReviewItems = [];
          c.activeJob = {...job(c, 'chat_reply', mid),language:patientLanguage(input.language)};
          if (c.title === 'New Consultation Intake')
            c.title = input.content.length > 55 ? input.content.slice(0, 55)+'…' : input.content;
          return { deduplicated: false, patientMsgId: mid };
        },
        token,
      );
      return { conversation: result.conversation, ...result.value };
    },
    async retryPatientReply(cid: string, pid: string, token?: string, language?: string) {
      const result = await change(
        cid,
        (c) => {
          draft(c, pid);
          idle(c);
          const m = c.messages.at(-1);
          guard(m?.sender === 'patient', 'No unanswered patient message.');
          c.activeJob = {...job(c, 'chat_reply', m.id),language:patientLanguage(language ?? c.activeJob?.language)};
          return m.id;
        },
        token,
      );
      return {
        conversation: result.conversation,
        targetMessageId: result.value,
      };
    },
    async claimJob(cid: string, jobId: string, token?: string) {
      return (
        await change(
          cid,
          (c) => {
            const j = c.activeJob;
            guard(
              j && j.id === jobId && j.status === 'pending',
              'Job no longer pending.',
            );
            guard(
              !j.leaseUntil || new Date(j.leaseUntil).getTime() < Date.now(),
              'Job already claimed.',
            );
            if ((c.generationAttempts ?? 0) >= 40) {
              j.status = 'failed';
              j.errorMessage = 'Session AI request limit reached.';
              c.reviewState = c.status === 'submitted' ? 'failed' : 'draft';
              return;
            }
            c.generationAttempts = (c.generationAttempts ?? 0) + 1;
            j.leaseId = id('lease');
            j.leaseUntil = new Date(Date.now() + 90_000).toISOString();
            j.updatedAt = now();
          },
          token,
        )
      ).conversation;
    },
    async listPendingJobs() {
      if (isSupabaseConfigured()) {
        const { data, error } = await createSupabaseDataClient()
          .from('conversations')
          .select('id,active_job')
          .eq('active_job->>status', 'pending');
        if (error) throw new MutationError(503, 'Unable to read saved jobs.');
        return (data ?? []).map((r) => ({
          conversationId: r.id as string,
          job: r.active_job as GenerationJob,
        }));
      }
      return store
        .read()
        .conversations.filter((c) => c.activeJob?.status === 'pending')
        .map((c) => ({ conversationId: c.id, job: c.activeJob! }));
    },
    async completeChatReplySuccess(
      cid: string,
      mid: string,
      text: string,
      token?: string,
      jobId?: string,
      leaseId?: string,
    ) {
      await change(
        cid,
        (c) => {
          guard(
            c.status === 'draft' &&
              matchesJob(c, 'chat_reply', jobId, leaseId) &&
              c.activeJob?.targetMessageId === mid,
            'Reply was superseded.',
          );
          guard(
            c.activeJob.inputRevision === c.revision,
            'Reply input changed.',
          );
          c.messages.push({
            id: id('msg'),
            conversationId: cid,
            turnNumber: c.messages.length + 1,
            sender: 'assistant',
            content: text,
            createdAt: now(),
          });
          c.activeJob = null;
        },
        token,
      );
    },
    async failChatReplyJob(
      cid: string,
      mid: string,
      message: string,
      token?: string,
      jobId?: string,
      leaseId?: string,
    ) {
      await change(
        cid,
        (c) => {
          guard(
            matchesJob(c, 'chat_reply', jobId, leaseId) &&
              c.activeJob?.targetMessageId === mid,
            'Reply was superseded.',
          );
          c.activeJob!.status = 'failed';
          c.activeJob!.errorMessage = message;
          c.activeJob!.updatedAt = now();
        },
        token,
      );
    },
    async savePreparedReviewItems(
      cid: string,
      title: string,
      items: PatientReviewItem[],
      token?: string,
      expectedRevision?: number,
    ) {
      return (
        await change(
          cid,
          (c) => {
            draft(c);
            idle(c);
            if (expectedRevision !== undefined)
              guard(
                c.revision === expectedRevision,
                'Conversation changed while preparing review.',
              );
            for (const item of items)
              guard(
                c.messages.some(
                  (m) =>
                    m.id === item.sourceMessageId && m.sender === 'patient',
                ),
                'Review item has no valid patient source.',
              );
            // Reopening an existing review must preserve the patient's checked corrections.
            if (!c.patientReviewItems.length) c.patientReviewItems = items;
            if (c.title === 'New Consultation Intake' || c.title.endsWith('…')) c.title = title;
          },
          token,
        )
      ).conversation;
    },
    async updateReviewItem(
      cid: string,
      pid: string,
      itemId: string,
      answerText: string,
      token?: string,
    ) {
      return (
        await change(
          cid,
          (c) => {
            draft(c, pid);
            idle(c);
            const item = c.patientReviewItems.find((r) => r.id === itemId);
            guard(item, 'Review item not found.', 404);
            const message = c.messages.find(
              (m) => m.id === item.sourceMessageId && m.sender === 'patient',
            );
            guard(message, 'Patient source not found.', 404);
            item.originalAnswerText ??= item.answerText;
            item.answerText = answerText;
            item.amendedAt = now();
            c.reviewAmendments ??= [];
            c.reviewAmendments.push({ itemId, answerText, at: now() });
            c.revision++;
          },
          token,
        )
      ).conversation;
    },
    async submitConversation(cid: string, pid: string, token?: string) {
      const result = await change(
        cid,
        (c) => {
          guard(c.patientId === pid, 'Conversation not found.', 404);
          if (c.status === 'submitted') return true;
          draft(c, pid);
          idle(c);
          guard(
            c.messages.some((m) => m.sender === 'patient'),
            'Cannot submit an empty conversation.',
          );
          c.status = 'submitted';
          c.patientConfirmedAck = true;
          c.submittedAt = now();
          c.reviewState = 'processing';
          c.activeJob = job(c, 'clinical_package');
          return false;
        },
        token,
      );
      return {
        conversation: result.conversation,
        alreadySubmitted: result.value,
      };
    },
    async completeClinicalPackageSuccess(
      cid: string,
      revision: number,
      pkg: {
        narrative: string;
        groups: SummaryFactStatement[];
        clinicalSupport: ClinicalSupportOutput;
      },
      token?: string,
      jobId?: string,
      leaseId?: string,
    ) {
      await change(
        cid,
        (c) => {
          guard(
            c.status === 'submitted' &&
              c.revision === revision &&
              matchesJob(c, 'clinical_package', jobId, leaseId),
            'Generation was superseded.',
          );
          if (c.clinicalSupport) {
            c.clinicalSupportHistory ??= [];
            c.clinicalSupportHistory.push(structuredClone(c.clinicalSupport));
          }
          const newTitle=concernTitle(pkg.groups,c.title); if(newTitle!==c.title){c.reviewAudit??=[];c.reviewAudit.push({action:'title_changed',actorName:'Previous title: '+c.title,at:now()});c.title=newTitle;}
          c.summaryRevisions.push({
            id: id('sum'),
            revisionNumber: c.summaryRevisions.length + 1,
            authorRole: 'ai',
            authorName:
              pkg.clinicalSupport.validationState === 'source-fallback'
                ? 'Patient wording (source fallback)'
                : 'Care-AI Summary',
            createdAt: now(),
            narrative: pkg.narrative,
            groups: pkg.groups,
          });
          c.clinicalSupport = { ...pkg.clinicalSupport, revision: c.revision };
          c.activeJob = null;
          invalidate(c);
        },
        token,
      );
    },
    async failClinicalPackageJob(
      cid: string,
      revision: number,
      message: string,
      token?: string,
      jobId?: string,
      leaseId?: string,
    ) {
      await change(
        cid,
        (c) => {
          guard(
            c.revision === revision &&
              matchesJob(c, 'clinical_package', jobId, leaseId),
            'Generation was superseded.',
          );
          c.reviewState = 'failed';
          c.activeJob!.status = 'failed';
          c.activeJob!.errorMessage = message;
        },
        token,
      );
    },
    async retryClinicalPackage(
      cid: string,
      clinicianId: string,
      token?: string,
    ) {
      return (
        await change(
          cid,
          (c) => {
            clinical(c, clinicianId);
            idle(c);
            c.revision++;
            c.activeJob = job(c, 'clinical_package');
            invalidate(c);
            c.reviewState = 'processing';
            c.reviewAudit ??= [];
            c.reviewAudit.push({
              action: 'refresh_requested',
              actorId: clinicianId,
              at: now(),
            });
          },
          token,
        )
      ).conversation;
    },
    async saveSummaryRevision(
      cid: string,
      user: UserRecord,
      narrative: string,
      token?: string,
    ) {
      return (
        await change(
          cid,
          (c) => {
            clinical(c, user.id);
            idle(c);
            c.summaryRevisions.push({
              id: id('sum'),
              revisionNumber: c.summaryRevisions.length + 1,
              authorRole: 'clinician',
              authorName: user.name,
              createdAt: now(),
              narrative,
              groups: [],
            });
            c.revision++;
            invalidate(c);
          },
          token,
        )
      ).conversation;
    },
    async decideSuggestion(
      cid: string,
      user: UserRecord,
      sid: string,
      decision: DecisionStatus,
      editedText?: string,
      token?: string,
    ) {
      return (
        await change(
          cid,
          (c) => {
            clinical(c, user.id);
            idle(c);
            const s = c.clinicalSupport?.suggestions.find((s) => s.id === sid);
            guard(s, 'Suggestion not found.', 404);
            guard(
              decision !== 'edited' || editedText?.trim(),
              'Provide revised text.',
            );
            s.decision = decision;
            s.editedText = editedText;
            s.decidedBy = user.name;
            s.decidedAt = now();
            c.revision++;
            invalidate(c);
          },
          token,
        )
      ).conversation;
    },
    async markSessionReviewed(cid: string, user: UserRecord, token?: string, originalMessagesReviewed = false) {
      return (
        await change(
          cid,
          (c) => {
            clinical(c, user.id);
            idle(c);
            guard(c.clinicalSupport, 'Clinical support is not ready.');
            guard(c.clinicalSupport.validationState !== 'source-fallback' || originalMessagesReviewed, 'Review the original messages and acknowledge before marking reviewed.');
            guard(
              !c.clinicalSupport.suggestions.some(
                (s) => s.decision === 'pending',
              ),
              'Every suggestion, including urgency, needs a decision.',
            );
            c.reviewState = 'reviewed';
            c.reviewedBy = user.name;
            c.reviewedById = user.id;
            c.reviewedAt = now();
            c.reviewAudit ??= [];
            c.reviewAudit.push({
              action: 'review_completed',
              actorId: user.id,
              actorName: user.name,
              at: now(),
              reviewedAt: c.reviewedAt,
            });
          },
          token,
        )
      ).conversation;
    },
    async addClinicianNote(
      cid: string,
      user: UserRecord,
      content: string,
      token?: string,
    ) {
      return (
        await change(
          cid,
          (c) => {
            clinical(c, user.id);
            idle(c);
            c.noteRevisions.unshift({
              id: id('note'),
              revisionNumber: c.noteRevisions.length + 1,
              content,
              authorName: user.name,
              savedAt: now(),
            });
            c.revision++;
            invalidate(c);
          },
          token,
        )
      ).conversation;
    },
    async addConfirmedFact(
      pid: string,
      user: UserRecord,
      input: {
        category: FactCategory;
        status: FactStatus;
        value: string;
        sourceConversationId: string;
        sourceMessageId?: string;
        supersedesFactId?: string;
      },
      token?: string,
    ) {
      return serial(`facts:${pid}`, async () => {
        const p = await reader.getUserById(pid, token);
        guard(
          p?.role === 'patient' && p.assignedClinicianId === user.id,
          'Patient not assigned.',
          403,
        );
        const source = await reader.getConversationByIdRaw(
          input.sourceConversationId,
          token,
        );
        guard(
          source?.patientId === pid && source.status === 'submitted',
          'Use a submitted patient session.',
        );
        if (input.sourceMessageId)
          guard(
            source.messages.some(
              (m) => m.id === input.sourceMessageId && m.sender === 'patient',
            ),
            'Source message does not belong to this patient session.',
          );
        const existing = await reader.getConfirmedFactsForPatient(pid, token);
        if (input.supersedesFactId)
          guard(
            existing.some(
              (f) =>
                f.id === input.supersedesFactId &&
                f.category === input.category,
            ),
            'Fact to replace not found in this category.',
          );
        const fact: ConfirmedFact = {
          id: id('fact'),
          patientId: pid,
          ...input,
          sourceSessionLabel: source.title,
          sourceDate: source.submittedAt ?? source.createdAt,
          confirmedBy: 'Clinician Confirmed',
          confirmerName: user.name,
          confirmedAt: now(),
        };
        if (isSupabaseConfigured()) {
          const { error } = await createSupabaseDataClient().rpc(
            'care_ai_confirm_fact',
            { fact },
          );
          if (error)
            throw new MutationError(
              503,
              'Unable to save fact. Check database migration.',
            );
        } else store.mutate((s) => s.confirmedFacts.unshift(fact));
        return {
          fact,
          confirmedFacts: await reader.getConfirmedFactsForPatient(pid, token),
        };
      });
    },
    async deleteDraftConversation(cid: string, pid: string, token?: string) {
      await serial(cid, async () => {
        const c = await reader.getConversationByIdRaw(cid, token);
        guard(c, 'Conversation not found.', 404);
        draft(c, pid);
        idle(c);
        if (isSupabaseConfigured()) {
          const { error } = await createSupabaseDataClient()
            .from('conversations')
            .delete()
            .eq('id', cid)
            .eq('status', 'draft')
            .eq('storage_version', c.storageVersion ?? 0);
          if (error) throw new MutationError(503, 'Unable to delete draft.');
        } else
          store.mutate((s) => {
            s.conversations = s.conversations.filter((x) => x.id !== cid);
          });
      });
    },
    // Durable workers reclaim expired leases; reading a session never rewrites another job.
    async expireStalePendingJobIfNeeded(_cid: string, _token?: string) {},
  };
}
