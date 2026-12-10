import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { repository, RepositoryError } from './repository.ts';
import { createSupabaseDataClient, isSupabaseConfigured } from './supabase.ts';
import { store } from './store.ts';
import type { ConversationRecord } from './types.ts';
import type { SharedCase, CaseShareInfo } from '../src/sharedCase.ts';
import { originalQuote, reviewAmendments } from '../src/intakeEvidence.ts';

export interface CaseShareRecord {
  id: string; conversationId: string; tokenHash: string; createdBy: string;
  createdAt: string; expiresAt: string; revokedAt: string | null;
  openCount: number; lastOpenedAt: string | null;
}
const invalid = () => new RepositoryError(404, 'Link expired or invalid.');
export const hashShareToken = (token: string) => createHash('sha256').update(token).digest('hex');
const active = (s: CaseShareRecord) => !s.revokedAt && Date.parse(s.expiresAt) > Date.now();
async function rpc(name: string, args: Record<string, string>) {
  const { data, error } = await createSupabaseDataClient().rpc(name, args);
  // Database/provider errors must never expose parameters or bearer tokens.
  if (error) throw new RepositoryError(503, 'Sharing is temporarily unavailable. Try again.');
  return data;
}
async function owned(id: string, patientId: string, accessToken?: string) {
  const c = await repository.getConversationByIdRaw(id, accessToken, false);
  if (!c || c.patientId !== patientId) throw new RepositoryError(404, 'Case not found.');
  if (c.status !== 'submitted') throw new RepositoryError(409, 'Only submitted cases can be shared.');
  return c;
}
export async function listCaseShares(id: string, patientId: string, accessToken?: string): Promise<CaseShareInfo[]> {
  await owned(id, patientId, accessToken);
  if (isSupabaseConfigured()) {
    const { data, error } = await createSupabaseDataClient().from('case_shares')
      .select('id,expires_at').eq('conversation_id', id).is('revoked_at', null)
      .gt('expires_at', new Date().toISOString()).order('created_at');
    if (error) throw new RepositoryError(503, 'Sharing is temporarily unavailable. Try again.');
    return (data ?? []).map(s => ({ id: s.id, expiresAt: s.expires_at }));
  }
  return (store.read().caseShares ?? []).filter(s => s.conversationId === id && active(s))
    .map(s => ({ id: s.id, expiresAt: s.expiresAt }));
}
export async function createCaseShare(id: string, patientId: string, accessToken?: string) {
  await owned(id, patientId, accessToken);
  const token = randomBytes(32).toString('base64url');
  const tokenHash = hashShareToken(token);
  let info: CaseShareInfo;
  if (isSupabaseConfigured()) {
    const data = await rpc('care_ai_create_case_share', { p_conversation_id: id, p_patient_id: patientId, p_token_hash: tokenHash });
    if (data?.error === 'limit') throw new RepositoryError(409, 'Stop an existing share before creating another (maximum 3).');
    if (data?.error) throw new RepositoryError(404, 'Case not found or not submitted.');
    info = { id: data.id, expiresAt: data.expires_at };
  } else {
    info = store.mutate(draft => {
      const shares = draft.caseShares ??= [];
      if (shares.filter(s => s.conversationId === id && active(s)).length >= 3)
        throw new RepositoryError(409, 'Stop an existing share before creating another (maximum 3).');
      const row: CaseShareRecord = { id: randomUUID(), conversationId: id, tokenHash, createdBy: patientId,
        createdAt: new Date().toISOString(), expiresAt: new Date(Date.now() + 86400000).toISOString(),
        revokedAt: null, openCount: 0, lastOpenedAt: null };
      shares.push(row);
      return { id: row.id, expiresAt: row.expiresAt };
    });
  }
  // Returned once to the owner; never persisted, audited, or sent to Gemini/Make.
  return { ...info, token };
}
export async function revokeCaseShare(id: string, shareId: string, patientId: string, accessToken?: string) {
  await owned(id, patientId, accessToken);
  if (isSupabaseConfigured()) {
    const data = await rpc('care_ai_revoke_case_share', { p_conversation_id: id, p_share_id: shareId, p_patient_id: patientId });
    if (!data) throw new RepositoryError(404, 'Share not found.');
  } else {
    store.mutate(draft => {
      const s = draft.caseShares?.find(s => s.id === shareId && s.conversationId === id && s.createdBy === patientId);
      if (!s) throw new RepositoryError(404, 'Share not found.');
      s.revokedAt ??= new Date().toISOString();
    });
  }
}
export function projectSharedCase(c: ConversationRecord, expiresAt: string): SharedCase {
  const base = { expiresAt, reviewed: c.reviewState === 'reviewed' };
  const revision = [...c.summaryRevisions].sort((a,b) => b.revisionNumber - a.revisionNumber)[0];
  if (!revision || c.reviewState === 'processing' || c.clinicalSupport?.validationState === 'source-fallback')
    return { ...base, state: c.reviewState === 'failed' || c.clinicalSupport?.validationState === 'source-fallback' ? 'unavailable' : 'preparing' };
  const cited = new Set(revision.groups.flatMap(g => g.sourceMessageIds));
  const sources = c.messages.filter(m => m.conversationId === c.id && m.sender === 'patient' && cited.has(m.id));
  const changes = reviewAmendments(c.patientReviewItems);
  return { ...base, state: 'ready', summary: {
    narrative: revision.narrative,
    groups: revision.groups.map(g => ({ group: g.group, statement: g.statement,
      sources: sources.filter(m => g.sourceMessageIds.includes(m.id)).map(m => m.turnNumber) })),
  }, sources: sources.map(m => ({ turn: m.turnNumber, quote: originalQuote(m),
    amendments: changes.filter(a => a.messageId === m.id).map(a => a.after) })) };
}
export async function openCaseShare(token: string): Promise<SharedCase> {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) throw invalid();
  const tokenHash = hashShareToken(token);
  let conversationId: string, expiresAt: string;
  if (isSupabaseConfigured()) {
    const data = await rpc('care_ai_open_case_share', { p_token_hash: tokenHash });
    if (!data) throw invalid();
    conversationId = data.conversation_id; expiresAt = data.expires_at;
  } else {
    const data = store.mutate(draft => {
      const s = draft.caseShares?.find(s => s.tokenHash === tokenHash && active(s));
      if (!s) throw invalid();
      s.openCount++; s.lastOpenedAt = new Date().toISOString();
      return { conversationId: s.conversationId, expiresAt: s.expiresAt };
    });
    ({ conversationId, expiresAt } = data);
  }
  // A validated hash is the authorization here, not an impersonated user JWT.
  // The repository's data client is server-only and uses its existing service role.
  const c = await repository.getConversationByIdRaw(conversationId, 'validated-server-share');
  if (!c || c.status !== 'submitted') throw invalid();
  return projectSharedCase(c, expiresAt);
}
