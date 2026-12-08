import { createMutations, MutationError } from './mutations.ts';
import { adaptConversation } from './support.ts';
import crypto from 'crypto';
import {
  AuditEvent,
  ClinicalSupportOutput,
  ClinicianNoteRevision,
  ConfirmedFact,
  ConversationRecord,
  DecisionStatus,
  FactCategory,
  FactStatus,
  GenerationJob,
  MessageRecord,
  PatientReviewItem,
  SummaryFactStatement,
  SummaryRevision,
  UserRecord,
  UserRole,
} from './types.ts';
import {
  hashPassword,
  hashSessionToken,
  store,
  verifyPassword,
} from './store.ts';
import {
  createSupabaseAnonClient,
  createSupabaseDataClient,
  isSupabaseConfigured,
  SupabaseCookieTokens,
} from './supabase.ts';

const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export class RepositoryError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export interface DemoAccountSummary {
  email: string;
  name: string;
  role: UserRole;
  initials: string;
  subtitle: string;
}

interface ProfileRow {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  initials: string;
  age_sex_label: string | null;
  nhs_display_id: string | null;
  clinician_title: string | null;
  assigned_clinician_id: string | null;
  acknowledged_onboarding: boolean;
}

interface ConversationRow {
  id: string;
  case_code: string;
  patient_id: string;
  assigned_clinician_id: string | null;
  parent_conversation_id: string | null;
  title: string;
  status: 'draft' | 'submitted';
  review_state: ConversationRecord['reviewState'];
  revision: number;
  patient_confirmed_ack: boolean;
  submitted_at: string | null;
  reviewed_at: string | null;
  reviewed_by: string | null;
  active_job: GenerationJob | null;
  created_at: string;
  updated_at: string;
}

interface MessageRow {
  id: string;
  conversation_id: string;
  turn_number: number;
  sender: 'patient' | 'assistant';
  content: string;
  original_content: string | null;
  amended_at: string | null;
  client_request_id: string | null;
  created_at: string;
}

interface ReviewItemRow {
  id: string;
  conversation_id: string;
  section_key: string;
  eyebrow: string;
  title: string;
  question_asked: string;
  answer_text: string;
  original_answer_text: string | null;
  amended_at: string | null;
  source_message_id: string;
  source_turn_number: number;
}

interface SummaryRevisionRow {
  id: string;
  conversation_id: string;
  revision_number: number;
  author_role: 'ai' | 'clinician';
  author_name: string;
  narrative: string;
  groups: SummaryFactStatement[];
  created_at: string;
}

interface ClinicalSupportRow {
  id: string;
  conversation_id: string;
  revision: number;
  generated_at: string;
  model_version: string;
  protocol_version: string;
  suggestions: ClinicalSupportOutput['suggestions'];
  abstentions: ClinicalSupportOutput['abstentions'];
  urgency_prose: ClinicalSupportOutput['urgencyProse'];
}

interface ClinicianNoteRow {
  id: string;
  conversation_id: string;
  revision_number: number;
  content: string;
  author_name: string;
  saved_at: string;
}

interface ConfirmedFactRow {
  id: string;
  patient_id: string;
  category: FactCategory;
  status: FactStatus;
  value: string;
  source_conversation_id: string;
  source_session_label: string;
  source_date: string;
  source_message_id: string | null;
  confirmed_by: 'Patient Confirmed' | 'Clinician Confirmed';
  confirmer_name: string;
  confirmed_at: string;
}

function mapProfileRow(row: ProfileRow): UserRecord {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    role: row.role,
    initials: row.initials,
    ageSexLabel: row.age_sex_label ?? undefined,
    nhsDisplayId: row.nhs_display_id ?? undefined,
    clinicianTitle: row.clinician_title ?? undefined,
    assignedClinicianId: row.assigned_clinician_id ?? undefined,
    passwordSalt: '',
    passwordHash: '',
    acknowledgedOnboarding: Boolean(row.acknowledged_onboarding),
  };
}

function mapMessageRow(row: MessageRow): MessageRecord {
  return {
    id: row.id,
    conversationId: row.conversation_id,
    turnNumber: row.turn_number,
    sender: row.sender,
    content: row.content,
    originalContent: row.original_content ?? undefined,
    amendedAt: row.amended_at ?? undefined,
    clientRequestId: row.client_request_id ?? undefined,
    createdAt: row.created_at,
  };
}

function mapReviewItemRow(row: ReviewItemRow): PatientReviewItem {
  return {
    id: row.id,
    sectionKey: row.section_key,
    eyebrow: row.eyebrow,
    title: row.title,
    questionAsked: row.question_asked,
    answerText: row.answer_text,
    originalAnswerText: row.original_answer_text ?? undefined,
    amendedAt: row.amended_at ?? undefined,
    sourceMessageId: row.source_message_id,
    sourceTurnNumber: row.source_turn_number,
  };
}

function mapSummaryRow(row: SummaryRevisionRow): SummaryRevision {
  return {
    id: row.id,
    revisionNumber: row.revision_number,
    authorRole: row.author_role,
    authorName: row.author_name,
    createdAt: row.created_at,
    narrative: row.narrative,
    groups: Array.isArray(row.groups) ? row.groups : [],
  };
}

function mapClinicalSupportRow(
  row: ClinicalSupportRow | null,
): ClinicalSupportOutput | null {
  if (!row) return null;
  return {
    validationState: (row as any).validation_state ?? undefined,
    id: row.id,
    revision: row.revision,
    generatedAt: row.generated_at,
    modelVersion: row.model_version,
    protocolVersion: row.protocol_version,
    suggestions: Array.isArray(row.suggestions) ? row.suggestions : [],
    abstentions: Array.isArray(row.abstentions) ? row.abstentions : [],
    urgencyProse: row.urgency_prose ?? null,
  };
}

function mapNoteRow(row: ClinicianNoteRow): ClinicianNoteRevision {
  return {
    id: row.id,
    revisionNumber: row.revision_number,
    content: row.content,
    authorName: row.author_name,
    savedAt: row.saved_at,
  };
}

function mapConfirmedFactRow(row: ConfirmedFactRow): ConfirmedFact {
  return {
    id: row.id,
    patientId: row.patient_id,
    category: row.category,
    status: row.status,
    value: row.value,
    sourceConversationId: row.source_conversation_id,
    sourceSessionLabel: row.source_session_label,
    sourceDate: row.source_date,
    sourceMessageId: row.source_message_id ?? undefined,
    confirmedBy: row.confirmed_by,
    confirmerName: row.confirmer_name,
    confirmedAt: row.confirmed_at,
    supersedesFactId: (row as any).supersedes_fact_id ?? undefined,
  };
}

function computeInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'CA';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

function requireToken(accessToken?: string): string {
  if (!accessToken) {
    throw new RepositoryError(401, 'Sign-in required.');
  }
  return accessToken;
}

async function hydrateConversationSupabase(
  accessToken: string,
  convRow: ConversationRow,
  includeClinicalSupport: boolean,
): Promise<ConversationRecord> {
  const client = createSupabaseDataClient(accessToken);
  const [msgRes, revRes, sumRes, csRes, noteRes] = await Promise.all([
    client
      .from('messages')
      .select('*')
      .eq('conversation_id', convRow.id)
      .order('turn_number', { ascending: true }),
    client
      .from('patient_review_items')
      .select('*')
      .eq('conversation_id', convRow.id)
      .order('source_turn_number', { ascending: true }),
    client
      .from('summary_revisions')
      .select('*')
      .eq('conversation_id', convRow.id)
      .order('revision_number', { ascending: true }),
    includeClinicalSupport
      ? client
          .from('clinical_support_outputs')
          .select('*')
          .eq('conversation_id', convRow.id)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    includeClinicalSupport
      ? client
          .from('clinician_notes')
          .select('*')
          .eq('conversation_id', convRow.id)
          .order('revision_number', { ascending: false })
      : Promise.resolve({ data: [], error: null }),
  ]);

  if ([msgRes, revRes, sumRes, csRes, noteRes].some((result) => result.error)) {
    console.error('Database operation failed; details withheld.');
    throw new RepositoryError(500, 'Unable to load consultation messages.');
  }

  return {
    id: convRow.id,
    caseCode: convRow.case_code,
    patientId: convRow.patient_id,
    assignedClinicianId: convRow.assigned_clinician_id ?? '',
    parentConversationId: convRow.parent_conversation_id ?? undefined,
    title: convRow.title,
    status: convRow.status,
    reviewState: convRow.review_state,
    revision: convRow.revision,
    createdAt: convRow.created_at,
    updatedAt: convRow.updated_at,
    submittedAt: convRow.submitted_at ?? undefined,
    reviewedAt: convRow.reviewed_at ?? undefined,
    reviewedBy:
      (convRow as any).reviewed_by_name ?? convRow.reviewed_by ?? undefined,
    reviewedById: convRow.reviewed_by ?? undefined,
    patientConfirmedAck: convRow.patient_confirmed_ack,
    messages: (msgRes.data ?? []).map((r) => mapMessageRow(r as MessageRow)),
    patientReviewItems: (revRes.data ?? []).map((r) =>
      mapReviewItemRow(r as ReviewItemRow),
    ),
    summaryRevisions: (sumRes.data ?? []).map((r) =>
      mapSummaryRow(r as SummaryRevisionRow),
    ),
    clinicalSupport: mapClinicalSupportRow(
      (csRes.data as ClinicalSupportRow | null) ?? null,
    ),
    noteRevisions: (noteRes.data ?? []).map((r) =>
      mapNoteRow(r as ClinicianNoteRow),
    ),
    activeJob: convRow.active_job ?? null,
    storageVersion: (convRow as any).storage_version ?? 0,
    ...((convRow as any).extensions ?? {}),
  };
}

async function ensureProfileForAuthUser(
  accessToken: string,
  authUser: {
    id: string;
    email?: string;
    user_metadata?: Record<string, unknown>;
  },
): Promise<UserRecord> {
  const client = createSupabaseDataClient(accessToken);
  const { data: existing, error } = await client
    .from('profiles')
    .select('*')
    .eq('id', authUser.id)
    .maybeSingle();

  if (existing && !error) {
    return mapProfileRow(existing as ProfileRow);
  }

  const meta = authUser.user_metadata ?? {};
  const email = (authUser.email ?? '').toLowerCase();
  const rawName =
    typeof meta.name === 'string' && meta.name.trim().length > 0
      ? meta.name.trim()
      : email.split('@')[0] || 'Patient User';

  const insertPayload = {
    id: authUser.id,
    email,
    name: rawName,
    full_name: rawName,
    role: 'patient',
    initials: computeInitials(rawName),
    age_sex_label:
      typeof meta.age_sex_label === 'string' ? meta.age_sex_label : null,
    nhs_display_id: `NHS #${Math.floor(100 + Math.random() * 899)}-${Math.floor(100 + Math.random() * 899)}-${Math.floor(10 + Math.random() * 89)}`,
    acknowledged_onboarding: Boolean(meta.acknowledged_onboarding),
  };

  const { data: inserted, error: insertErr } = await client
    .from('profiles')
    .insert(insertPayload)
    .select('*')
    .single();

  if (insertErr || !inserted) {
    console.error('Database operation failed; details withheld.');
    throw new RepositoryError(
      500,
      'Unable to load user profile. Verify Supabase schema is applied.',
    );
  }
  return mapProfileRow(inserted as ProfileRow);
}

function getEmailRedirectUrl(): string | undefined {
  const raw = process.env.APP_URL?.trim();
  if (!raw || raw === 'MY_APP_URL') return undefined;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.origin;
    }
  } catch {
    // ignore invalid APP_URL
  }
  return undefined;
}

const baseRepository = {
  isUsingSupabase(): boolean {
    return isSupabaseConfigured();
  },

  async listDemoAccounts(): Promise<DemoAccountSummary[]> {
    if (isSupabaseConfigured()) {
      // With strict RLS and anon key only, unauthenticated visitors sign up or sign in directly
      return [];
    }

    return store
      .read()
      .users.filter((u) =>
        [
          'user-patient-marcus',
          'user-patient-elena',
          'user-patient-david',
          'user-patient-amira',
          'user-clinician-jenkins',
        ].includes(u.id),
      )
      .map((u) => ({
        email: u.email,
        name: u.name,
        role: u.role,
        initials: u.initials,
        subtitle:
          u.role === 'clinician'
            ? (u.clinicianTitle ?? 'GP Consultant')
            : `${u.ageSexLabel ?? ''} · ${u.nhsDisplayId ?? ''}`,
      }));
  },

  async signUpUser(input: {
    name: string;
    email: string;
    password: string;
    ageSexLabel?: string;
    clinicianInviteCode?: string;
  }): Promise<{
    user: UserRecord | null;
    supabaseTokens?: SupabaseCookieTokens;
    localSessionToken?: string;
    needsEmailConfirmation?: boolean;
  }> {
    const cleanName = input.name.trim();
    const cleanEmail = input.email.trim().toLowerCase();
    const cleanAgeSex = input.ageSexLabel?.trim() || undefined;
    const expectedInvite = process.env.CLINICIAN_INVITE_CODE?.trim();
    const assignedRole: UserRole = 'patient' as UserRole; // Clinicians are provisioned by a trusted administrator only.

    if (isSupabaseConfigured()) {
      const anon = createSupabaseAnonClient();
      const emailRedirectTo = getEmailRedirectUrl();
      const { data, error } = await anon.auth.signUp({
        email: cleanEmail,
        password: input.password,
        options: {
          ...(emailRedirectTo ? { emailRedirectTo } : {}),
          data: {
            name: cleanName,
            role: assignedRole,
            age_sex_label: cleanAgeSex ?? null,
            clinician_title:
              assignedRole === 'clinician' ? 'GP Consultant' : null,
          },
        },
      });

      if (error) {
        throw new RepositoryError(
          400,
          error.message || 'Unable to create account.',
        );
      }
      if (!data.user) {
        throw new RepositoryError(400, 'Unable to create account.');
      }
      if (
        Array.isArray(data.user.identities) &&
        data.user.identities.length === 0
      ) {
        throw new RepositoryError(
          409,
          'An account with this email already exists. Please sign in.',
        );
      }

      if (!data.session) {
        return { user: null, needsEmailConfirmation: true };
      }

      const user = await ensureProfileForAuthUser(
        data.session.access_token,
        data.user,
      );
      return {
        user,
        supabaseTokens: {
          accessToken: data.session.access_token,
          refreshToken: data.session.refresh_token,
        },
      };
    }

    const existing = store
      .read()
      .users.find((u) => u.email.toLowerCase() === cleanEmail);
    if (existing) {
      throw new RepositoryError(
        409,
        'An account with this email already exists.',
      );
    }

    const { salt, hash } = hashPassword(input.password);
    const newUser: UserRecord = {
      id: `user-${assignedRole}-${crypto.randomUUID().slice(0, 8)}`,
      email: cleanEmail,
      name: cleanName,
      role: assignedRole,
      initials: computeInitials(cleanName),
      ageSexLabel: cleanAgeSex,
      nhsDisplayId:
        assignedRole === 'patient'
          ? `NHS #${Math.floor(100 + Math.random() * 899)}-${Math.floor(100 + Math.random() * 899)}-${Math.floor(10 + Math.random() * 89)}`
          : undefined,
      clinicianTitle:
        assignedRole === 'clinician' ? 'GP Consultant' : undefined,
      assignedClinicianId:
        assignedRole === 'patient' ? 'user-clinician-jenkins' : undefined,
      passwordSalt: salt,
      passwordHash: hash,
      acknowledgedOnboarding: assignedRole === 'clinician',
    };

    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = hashSessionToken(rawToken);
    const now = Date.now();

    store.mutate((draft) => {
      draft.users.push(newUser);
      draft.sessions = draft.sessions.filter(
        (s) => new Date(s.expiresAt).getTime() > now,
      );
      draft.sessions.push({
        tokenHash,
        userId: newUser.id,
        createdAt: new Date(now).toISOString(),
        expiresAt: new Date(now + SESSION_TTL_MS).toISOString(),
      });
    });

    return { user: newUser, localSessionToken: rawToken };
  },

  async resendConfirmationEmail(email: string): Promise<void> {
    if (!isSupabaseConfigured()) {
      throw new RepositoryError(
        400,
        'Email confirmation is not required in local mode.',
      );
    }
    const cleanEmail = email.trim().toLowerCase();
    const anon = createSupabaseAnonClient();
    const emailRedirectTo = getEmailRedirectUrl();
    const { error } = await anon.auth.resend({
      type: 'signup',
      email: cleanEmail,
      options: emailRedirectTo ? { emailRedirectTo } : undefined,
    });
    if (error) {
      throw new RepositoryError(
        400,
        error.message || 'Unable to resend confirmation email.',
      );
    }
  },

  async loginUser(
    email: string,
    password: string,
  ): Promise<{
    user: UserRecord;
    supabaseTokens?: SupabaseCookieTokens;
    localSessionToken?: string;
  }> {
    const cleanEmail = email.trim().toLowerCase();

    if (isSupabaseConfigured()) {
      const anon = createSupabaseAnonClient();
      const { data, error } = await anon.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });

      if (error || !data.user || !data.session) {
        if (error?.message?.toLowerCase().includes('email not confirmed')) {
          throw new RepositoryError(
            401,
            'Please confirm your email address before signing in.',
          );
        }
        throw new RepositoryError(
          401,
          'Account email or password not recognised.',
        );
      }

      const user = await ensureProfileForAuthUser(
        data.session.access_token,
        data.user,
      );
      return {
        user,
        supabaseTokens: {
          accessToken: data.session.access_token,
          refreshToken: data.session.refresh_token,
        },
      };
    }

    const user = store
      .read()
      .users.find((u) => u.email.toLowerCase() === cleanEmail);
    if (!user) {
      throw new RepositoryError(
        401,
        'Account email or password not recognised.',
      );
    }

    const configuredDemoPass = process.env.DEMO_ACCOUNT_PASSWORD?.trim();
    if (user.passwordHash) {
      if (!verifyPassword(password, user.passwordSalt, user.passwordHash)) {
        throw new RepositoryError(
          401,
          'Account email or password not recognised.',
        );
      }
    } else if (configuredDemoPass && password !== configuredDemoPass) {
      throw new RepositoryError(
        401,
        'Account email or password not recognised.',
      );
    } else if (!configuredDemoPass) {
      throw new RepositoryError(
        401,
        'Use the role-play Demo Account quick sign-in below, or configure DEMO_ACCOUNT_PASSWORD on the server.',
      );
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = hashSessionToken(rawToken);
    const now = Date.now();

    store.mutate((draft) => {
      draft.sessions = draft.sessions.filter(
        (s) => new Date(s.expiresAt).getTime() > now,
      );
      draft.sessions.push({
        tokenHash,
        userId: user.id,
        createdAt: new Date(now).toISOString(),
        expiresAt: new Date(now + SESSION_TTL_MS).toISOString(),
      });
    });

    return { user, localSessionToken: rawToken };
  },

  async demoSignInLocal(
    email: string,
  ): Promise<{ user: UserRecord; localSessionToken: string }> {
    if (isSupabaseConfigured()) {
      throw new RepositoryError(
        403,
        'Password sign-in is required when connected to Supabase.',
      );
    }
    if (process.env.DEMO_ACCOUNT_PASSWORD?.trim()) {
      throw new RepositoryError(
        403,
        'Password sign-in is required on this server.',
      );
    }
    const cleanEmail = email.trim().toLowerCase();
    const user = store
      .read()
      .users.find(
        (u) =>
          u.email.toLowerCase() === cleanEmail &&
          u.id !== 'user-patient-unassigned',
      );
    if (!user) {
      throw new RepositoryError(404, 'Demo account not found.');
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = hashSessionToken(rawToken);
    const now = Date.now();
    store.mutate((draft) => {
      draft.sessions = draft.sessions.filter(
        (s) => new Date(s.expiresAt).getTime() > now,
      );
      draft.sessions.push({
        tokenHash,
        userId: user.id,
        createdAt: new Date(now).toISOString(),
        expiresAt: new Date(now + SESSION_TTL_MS).toISOString(),
      });
    });
    return { user, localSessionToken: rawToken };
  },

  async authenticateSupabaseTokens(tokens: SupabaseCookieTokens): Promise<{
    user: UserRecord;
    accessToken: string;
    refreshedTokens?: SupabaseCookieTokens;
  } | null> {
    if (!isSupabaseConfigured()) return null;
    const anon = createSupabaseAnonClient();
    const { data, error } = await anon.auth.getUser(tokens.accessToken);
    if (!error && data.user) {
      const user = await ensureProfileForAuthUser(
        tokens.accessToken,
        data.user,
      );
      return { user, accessToken: tokens.accessToken };
    }

    if (tokens.refreshToken) {
      const { data: refreshed, error: refreshErr } =
        await anon.auth.refreshSession({
          refresh_token: tokens.refreshToken,
        });
      if (!refreshErr && refreshed.user && refreshed.session) {
        const user = await ensureProfileForAuthUser(
          refreshed.session.access_token,
          refreshed.user,
        );
        return {
          user,
          accessToken: refreshed.session.access_token,
          refreshedTokens: {
            accessToken: refreshed.session.access_token,
            refreshToken: refreshed.session.refresh_token,
          },
        };
      }
    }

    return null;
  },

  authenticateLocalToken(rawToken: string): UserRecord | null {
    const tokenHash = hashSessionToken(rawToken);
    const data = store.read();
    const now = Date.now();
    const session = data.sessions.find(
      (s) => s.tokenHash === tokenHash && new Date(s.expiresAt).getTime() > now,
    );
    if (!session) return null;
    return data.users.find((u) => u.id === session.userId) ?? null;
  },

  logoutLocalToken(rawToken: string): void {
    const tokenHash = hashSessionToken(rawToken);
    store.mutate((draft) => {
      draft.sessions = draft.sessions.filter((s) => s.tokenHash !== tokenHash);
    });
  },

  async acknowledgeOnboarding(
    userId: string,
    accessToken?: string,
  ): Promise<UserRecord | null> {
    if (isSupabaseConfigured()) {
      const client = createSupabaseDataClient(requireToken(accessToken));
      const { data, error } = await client
        .from('profiles')
        .update({
          acknowledged_onboarding: true,
          updated_at: new Date().toISOString(),
        })
        .eq('id', userId)
        .select('*')
        .maybeSingle();
      if (error) {
        console.error('Database operation failed; details withheld.');
        throw new RepositoryError(500, 'Unable to update onboarding status.');
      }
      return data ? mapProfileRow(data as ProfileRow) : null;
    }

    return (
      store.mutate((draft) => {
        const u = draft.users.find((x) => x.id === userId);
        if (u) u.acknowledgedOnboarding = true;
        return u ?? null;
      }) ?? null
    );
  },

  async getUserById(
    userId: string,
    accessToken?: string,
  ): Promise<UserRecord | null> {
    if (isSupabaseConfigured()) {
      const client = createSupabaseDataClient(requireToken(accessToken));
      const { data, error } = await client
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle();
      if (error || !data) return null;
      return mapProfileRow(data as ProfileRow);
    }
    return store.read().users.find((u) => u.id === userId) ?? null;
  },

  async getConfirmedFactsForPatient(
    patientId: string,
    accessToken?: string,
  ): Promise<ConfirmedFact[]> {
    if (isSupabaseConfigured()) {
      const client = createSupabaseDataClient(requireToken(accessToken));
      const { data, error } = await client
        .from('confirmed_facts')
        .select('*')
        .eq('patient_id', patientId)
        .order('confirmed_at', { ascending: false });
      if (error) {
        console.error('Database operation failed; details withheld.');
        throw new RepositoryError(
          500,
          'Unable to load patient confirmed facts.',
        );
      }
      const facts = (data ?? []).map((r) =>
        mapConfirmedFactRow(r as ConfirmedFactRow),
      );
      const superseded = new Set(
        facts.map((f) => f.supersedesFactId).filter(Boolean),
      );
      return facts.filter((f) => !superseded.has(f.id));
    }
    const facts = store
      .read()
      .confirmedFacts.filter((f) => f.patientId === patientId);
    const superseded = new Set(
      facts.map((f) => f.supersedesFactId).filter(Boolean),
    );
    return facts.filter((f) => !superseded.has(f.id));
  },

  async listPatientConversations(
    patient: UserRecord,
    opts: { q: string; page: number; limit: number },
    accessToken?: string,
  ) {
    const q = opts.q.trim().toLowerCase();
    if (isSupabaseConfigured()) {
      const client = createSupabaseDataClient(requireToken(accessToken));
      const [convRes, factsRes, clinicianRes] = await Promise.all([
        client
          .from('conversations')
          .select('*')
          .eq('patient_id', patient.id)
          .order('updated_at', { ascending: false }),
        client
          .from('confirmed_facts')
          .select('*')
          .eq('patient_id', patient.id)
          .order('confirmed_at', { ascending: false }),
        patient.assignedClinicianId
          ? client
              .from('profiles')
              .select('name')
              .eq('id', patient.assignedClinicianId)
              .maybeSingle()
          : Promise.resolve({ data: null, error: null }),
      ]);

      if (convRes.error) {
        console.error('Database operation failed; details withheld.');
        throw new RepositoryError(500, 'Unable to load consultations.');
      }

      const convRows = (convRes.data ?? []) as ConversationRow[];
      const convIds = convRows.map((c) => c.id);

      let msgRows: Array<{ conversation_id: string; content: string }> = [];
      if (convIds.length > 0) {
        const { data: msgs } = await client
          .from('messages')
          .select('conversation_id, content')
          .in('conversation_id', convIds);
        msgRows = (msgs ?? []) as Array<{
          conversation_id: string;
          content: string;
        }>;
      }

      const msgsByConv = new Map<string, string[]>();
      for (const m of msgRows) {
        const arr = msgsByConv.get(m.conversation_id) ?? [];
        arr.push(m.content);
        msgsByConv.set(m.conversation_id, arr);
      }

      const filtered = q
        ? convRows.filter((c) => {
            const contents = msgsByConv.get(c.id) ?? [];
            return (
              c.title.toLowerCase().includes(q) ||
              c.case_code.toLowerCase().includes(q) ||
              contents.some((txt) => txt.toLowerCase().includes(q))
            );
          })
        : convRows;

      const total = filtered.length;
      const totalPages = Math.max(1, Math.ceil(total / opts.limit));
      const safePage = Math.min(opts.page, totalPages);
      const items = filtered
        .slice((safePage - 1) * opts.limit, safePage * opts.limit)
        .map((c) => ({
          id: c.id,
          caseCode: c.case_code,
          title: c.title,
          status: c.status,
          reviewState: c.review_state,
          createdAt: c.created_at,
          updatedAt: c.updated_at,
          submittedAt: c.submitted_at,
          parentConversationId: c.parent_conversation_id,
          messageCount: (msgsByConv.get(c.id) ?? []).length,
        }));

      return {
        items,
        page: safePage,
        totalPages,
        total,
        confirmedFacts: await this.getConfirmedFactsForPatient(
          patient.id,
          accessToken,
        ),
        assignedClinicianName:
          (clinicianRes.data?.name as string | undefined) ??
          'Assigned Clinician',
      };
    }

    const data = store.read();
    const allMine = data.conversations
      .map(adaptConversation)
      .filter((c) => c.patientId === patient.id)
      .sort(
        (a, b) =>
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
      );

    const filtered = q
      ? allMine.filter(
          (c) =>
            c.title.toLowerCase().includes(q) ||
            c.caseCode.toLowerCase().includes(q) ||
            c.messages.some((m) => m.content.toLowerCase().includes(q)),
        )
      : allMine;

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / opts.limit));
    const safePage = Math.min(opts.page, totalPages);
    const items = filtered
      .slice((safePage - 1) * opts.limit, safePage * opts.limit)
      .map((c) => ({
        id: c.id,
        caseCode: c.caseCode,
        title: c.title,
        status: c.status,
        reviewState: c.reviewState,
        createdAt: c.createdAt,
        updatedAt: c.updatedAt,
        submittedAt: c.submittedAt ?? null,
        parentConversationId: c.parentConversationId ?? null,
        messageCount: c.messages.length,
      }));

    const confirmedFacts = await this.getConfirmedFactsForPatient(
      patient.id,
      accessToken,
    );
    const clinician = data.users.find(
      (u) => u.id === patient.assignedClinicianId,
    );

    return {
      items,
      page: safePage,
      totalPages,
      total,
      confirmedFacts,
      assignedClinicianName: clinician?.name ?? 'Assigned Clinician',
    };
  },

  async getConversationByIdRaw(
    conversationId: string,
    accessToken?: string,
    includeClinicalSupport = true,
  ): Promise<ConversationRecord | null> {
    if (isSupabaseConfigured()) {
      const token = requireToken(accessToken);
      const client = createSupabaseDataClient(token);
      const { data, error } = await client
        .from('conversations')
        .select('*')
        .eq('id', conversationId)
        .maybeSingle();
      if (error || !data) return null;
      return adaptConversation(
        await hydrateConversationSupabase(
          token,
          data as ConversationRow,
          includeClinicalSupport,
        ),
      );
    }
    const found = store
      .read()
      .conversations.find((c) => c.id === conversationId);
    return found ? adaptConversation(found) : null;
  },

  async getPatientConversation(
    conversationId: string,
    patientId: string,
    accessToken?: string,
  ): Promise<{
    conversation: ConversationRecord;
    confirmedFacts: ConfirmedFact[];
  }> {
    const conv = await this.getConversationByIdRaw(
      conversationId,
      accessToken,
      false,
    );
    if (!conv || conv.patientId !== patientId) {
      throw new RepositoryError(404, 'Conversation not found.');
    }
    const confirmedFacts = await this.getConfirmedFactsForPatient(
      patientId,
      accessToken,
    );
    return { conversation: conv, confirmedFacts };
  },

  async listClinicianPatients(
    clinicianId: string,
    q: string,
    accessToken?: string,
  ) {
    const query = q.trim().toLowerCase();
    if (isSupabaseConfigured()) {
      const client = createSupabaseDataClient(requireToken(accessToken));
      const [patientsRes, convRes] = await Promise.all([
        client
          .from('profiles')
          .select('*')
          .eq('role', 'patient')
          .eq('assigned_clinician_id', clinicianId),
        client
          .from('conversations')
          .select('id, patient_id, review_state, submitted_at, updated_at')
          .eq('assigned_clinician_id', clinicianId)
          .eq('status', 'submitted'),
      ]);

      if (patientsRes.error) {
        console.error('Database operation failed; details withheld.');
        throw new RepositoryError(500, 'Unable to load assigned patients.');
      }

      const assigned = (patientsRes.data ?? []).map((r) =>
        mapProfileRow(r as ProfileRow),
      );
      const filtered = query
        ? assigned.filter(
            (p) =>
              p.name.toLowerCase().includes(query) ||
              (p.nhsDisplayId ?? '').toLowerCase().includes(query),
          )
        : assigned;

      const convRows = (convRes.data ?? []) as Array<{
        id: string;
        patient_id: string;
        review_state: string;
        submitted_at: string | null;
        updated_at: string;
      }>;

      return filtered.map((p) => {
        const submitted = convRows.filter((c) => c.patient_id === p.id);
        const needsReviewCount = submitted.filter(
          (c) => c.review_state !== 'reviewed',
        ).length;
        const latest = [...submitted].sort(
          (a, b) =>
            new Date(b.submitted_at ?? b.updated_at).getTime() -
            new Date(a.submitted_at ?? a.updated_at).getTime(),
        )[0];

        return {
          id: p.id,
          name: p.name,
          initials: p.initials,
          ageSexLabel: p.ageSexLabel ?? '',
          nhsDisplayId: p.nhsDisplayId ?? '',
          submittedCount: submitted.length,
          needsReviewCount,
          latestSubmittedAt: latest?.submitted_at ?? null,
        };
      });
    }

    const data = store.read();
    const assigned = data.users.filter(
      (u) => u.role === 'patient' && u.assignedClinicianId === clinicianId,
    );
    const filtered = query
      ? assigned.filter(
          (p) =>
            p.name.toLowerCase().includes(query) ||
            (p.nhsDisplayId ?? '').toLowerCase().includes(query),
        )
      : assigned;

    return filtered.map((p) => {
      const submittedSessions = data.conversations.filter(
        (c) => c.patientId === p.id && c.status === 'submitted',
      );
      const needsReviewCount = submittedSessions.filter(
        (c) => c.reviewState !== 'reviewed',
      ).length;
      const latestSession = [...submittedSessions].sort(
        (a, b) =>
          new Date(b.submittedAt ?? b.updatedAt).getTime() -
          new Date(a.submittedAt ?? a.updatedAt).getTime(),
      )[0];

      return {
        id: p.id,
        name: p.name,
        initials: p.initials,
        ageSexLabel: p.ageSexLabel ?? '',
        nhsDisplayId: p.nhsDisplayId ?? '',
        submittedCount: submittedSessions.length,
        needsReviewCount,
        latestSubmittedAt: latestSession?.submittedAt ?? null,
      };
    });
  },

  async listClinicianPatientSessions(
    clinicianId: string,
    patientId: string,
    opts: { page: number; limit: number },
    accessToken?: string,
  ) {
    if (isSupabaseConfigured()) {
      const client = createSupabaseDataClient(requireToken(accessToken));
      const { data: patientRow } = await client
        .from('profiles')
        .select('id, role, assigned_clinician_id')
        .eq('id', patientId)
        .maybeSingle();

      if (
        !patientRow ||
        patientRow.role !== 'patient' ||
        patientRow.assigned_clinician_id !== clinicianId
      ) {
        throw new RepositoryError(
          403,
          'Patient is not assigned to this clinician account.',
        );
      }

      const { data: convRows, error } = await client
        .from('conversations')
        .select('*')
        .eq('patient_id', patientId)
        .eq('status', 'submitted')
        .order('submitted_at', { ascending: false });

      if (error) {
        throw new RepositoryError(500, 'Unable to load patient sessions.');
      }

      const submitted = (convRows ?? []) as ConversationRow[];
      const total = submitted.length;
      const totalPages = Math.max(1, Math.ceil(total / opts.limit));
      const safePage = Math.min(opts.page, totalPages);
      const sessions = submitted
        .slice((safePage - 1) * opts.limit, safePage * opts.limit)
        .map((c) => ({
          id: c.id,
          caseCode: c.case_code,
          title: c.title,
          reviewState: c.review_state,
          revision: c.revision,
          submittedAt: c.submitted_at ?? c.updated_at,
          parentConversationId: c.parent_conversation_id,
        }));

      return { sessions, page: safePage, totalPages, total };
    }

    const data = store.read();
    const patient = data.users.find(
      (u) => u.id === patientId && u.role === 'patient',
    );
    if (!patient || patient.assignedClinicianId !== clinicianId) {
      throw new RepositoryError(
        403,
        'Patient is not assigned to this clinician account.',
      );
    }

    const submitted = data.conversations
      .map(adaptConversation)
      .filter((c) => c.patientId === patient.id && c.status === 'submitted')
      .sort(
        (a, b) =>
          new Date(b.submittedAt ?? b.updatedAt).getTime() -
          new Date(a.submittedAt ?? a.updatedAt).getTime(),
      );

    const total = submitted.length;
    const totalPages = Math.max(1, Math.ceil(total / opts.limit));
    const safePage = Math.min(opts.page, totalPages);
    const sessions = submitted
      .slice((safePage - 1) * opts.limit, safePage * opts.limit)
      .map((c) => ({
        id: c.id,
        caseCode: c.caseCode,
        title: c.title,
        reviewState: c.reviewState,
        revision: c.revision,
        submittedAt: c.submittedAt ?? c.updatedAt,
        parentConversationId: c.parentConversationId ?? null,
      }));

    return { sessions, page: safePage, totalPages, total };
  },

  async getClinicianSession(
    sessionId: string,
    clinicianId: string,
    accessToken?: string,
  ): Promise<{
    session: ConversationRecord;
    patient: UserRecord | null;
    confirmedFacts: ConfirmedFact[];
  }> {
    const conv = await this.getConversationByIdRaw(
      sessionId,
      accessToken,
      true,
    );
    if (
      !conv ||
      conv.assignedClinicianId !== clinicianId ||
      conv.status !== 'submitted'
    ) {
      throw new RepositoryError(
        404,
        'Submitted consultation session not found.',
      );
    }
    const [patient, confirmedFacts] = await Promise.all([
      this.getUserById(conv.patientId, accessToken),
      this.getConfirmedFactsForPatient(conv.patientId, accessToken),
    ]);
    return { session: conv, patient, confirmedFacts };
  },

  async logAudit(
    actorUserId: string,
    actorRole: UserRole,
    action: string,
    targetId: string,
    accessToken?: string,
  ): Promise<void> {
    if (isSupabaseConfigured()) {
      if (!accessToken) return;
      try {
        const client = createSupabaseDataClient(accessToken);
        const event: AuditEvent = {
          id: crypto.randomUUID(),
          actorUserId,
          actorRole,
          action,
          targetId,
          createdAt: new Date().toISOString(),
        };
        await client.from('audit_events').insert({
          id: event.id,
          actor_user_id: event.actorUserId,
          actor_role: event.actorRole,
          action: event.action,
          target_id: event.targetId,
          created_at: event.createdAt,
        });
      } catch {
        // non-fatal audit log write
      }
      return;
    }

    store.logAudit(actorUserId, actorRole, action, targetId);
  },
};

export const repository = Object.assign(
  baseRepository,
  createMutations(baseRepository),
);
export { MutationError };
