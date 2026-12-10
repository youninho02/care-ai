import { patientLanguage } from './server/language.ts';
import { createCaseShare, listCaseShares, revokeCaseShare, openCaseShare } from './server/caseShares.ts';
import { visiblePatients } from './server/demoHygiene.ts';
import { GEMINI_MODEL } from './server/config.ts';
import { reviewAmendments } from './src/intakeEvidence.ts';
import './server/config.ts';
import { getSessionSecret } from './server/config.ts';
import express, { NextFunction, Request, Response } from 'express';
import path from 'path';
import { z } from 'zod';
import {
  extractPatientReviewItems,
  generateClinicalSupportPackage,
  generatePatientIntakeReply,
} from './server/gemini.ts';
import {
  CURATED_REFERENCE_LIBRARY,
  getReferenceById,
} from './server/references.ts';
import {
  repository,
  RepositoryError,
  MutationError,
} from './server/repository.ts';
import {
  isSupabaseConfigured,
  createSupabaseDataClient,
  sealSessionCookiePayload,
  unsealSessionCookiePayload,
} from './server/supabase.ts';
import {
  ConversationRecord,
  ReferenceChunk,
  UserRecord,
} from './server/types.ts';

const app = express();
// Share bearer URLs never enter application request/error logging or auth/job work.
app.use(['/shared', '/api/shared'], (req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  res.setHeader('Referrer-Policy', 'no-referrer');
  if (!/^\/[A-Za-z0-9_-]{43}\/?(?:\?.*)?$/.test(req.url)) {
    res.status(404).json({ error: 'Link expired or invalid.' });
    return;
  }
  next();
});
// Hosting provides a per-request lifetime hook. Durable jobs stay in Supabase;
// local development continues to use its existing recovery timer.
let captureBackgroundScheduler: (() => (work: Promise<void>) => void) | undefined;
export function configureBackgroundWork(
  capture: () => (work: Promise<void>) => void,
) {
  captureBackgroundScheduler = capture;
}
app.use('/api', (req: AuthedRequest, res, next) => {
  const schedule = captureBackgroundScheduler?.();
  if (schedule) res.once('finish', () => {
    if (req.user && res.statusCode < 400) schedule(processSavedJobs());
  });
  res.setHeader('Cache-Control', 'no-store');
  next();
});
const PORT = Number(process.env.PORT || 3000);
const SESSION_COOKIE_NAME = 'care_ai_session';
const SUPABASE_COOKIE_NAME = 'care_ai_sb_session';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

app.set('trust proxy', process.env.TRUST_PROXY === 'true' ? 1 : false);
app.use(express.json({ limit: '1mb' }));

// Simple in-memory login/signup throttle per IP
const loginAttempts = new Map<string, { count: number; resetAt: number }>();

function checkLoginThrottle(ip: string): boolean {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || entry.resetAt < now) {
    loginAttempts.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  entry.count += 1;
  return entry.count <= 25;
}

function parseCookies(
  cookieHeader: string | undefined,
): Record<string, string> {
  if (!cookieHeader) return {};
  const result: Record<string, string> = {};
  for (const part of cookieHeader.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    if (key) {
      try {
        result[key] = decodeURIComponent(val);
      } catch {
        /* malformed cookie is ignored */
      }
    }
  }
  return result;
}

function isHttpsRequest(req: Request): boolean {
  return req.secure || Boolean(process.env.APP_URL?.startsWith('https://'));
}

function buildCookieString(
  req: Request,
  name: string,
  value: string,
  maxAgeSec: number,
): string {
  const https = isHttpsRequest(req);
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${maxAgeSec}`,
  ];
  if (https) {
    parts.push(
      process.env.EMBEDDED_APP === 'true' ? 'SameSite=None' : 'SameSite=Lax',
      'Secure',
    );
    if (process.env.EMBEDDED_APP === 'true') parts.push('Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  return parts.join('; ');
}

function setSessionCookie(
  req: Request,
  res: Response,
  name: string,
  rawToken: string,
): void {
  res.setHeader(
    'Set-Cookie',
    buildCookieString(req, name, rawToken, Math.floor(SESSION_TTL_MS / 1000)),
  );
}

function clearAllSessionCookies(req: Request, res: Response): void {
  res.setHeader('Set-Cookie', [
    buildCookieString(req, SESSION_COOKIE_NAME, '', 0),
    buildCookieString(req, SUPABASE_COOKIE_NAME, '', 0),
  ]);
}

function getAllowedHosts(req: Request): Set<string> {
  const allowed = new Set<string>();
  const addHost = (val: string | undefined) => {
    if (!val) return;
    for (const part of val.split(',')) {
      const trimmed = part.trim().toLowerCase();
      if (trimmed) allowed.add(trimmed);
    }
  };
  if (process.env.NODE_ENV !== 'production') {
    addHost(`localhost:${PORT}`);
    addHost(`127.0.0.1:${PORT}`);
  }
  addHost(process.env.ALLOWED_HOSTS);
  if (process.env.APP_URL) {
    try {
      const appHost = new URL(process.env.APP_URL).host.toLowerCase();
      allowed.add(appHost);
      if (appHost.startsWith('ais-dev-')) {
        allowed.add(`ais-pre-${appHost.slice('ais-dev-'.length)}`);
      } else if (appHost.startsWith('ais-pre-')) {
        allowed.add(`ais-dev-${appHost.slice('ais-pre-'.length)}`);
      }
    } catch {
      // ignore invalid APP_URL
    }
  }
  return allowed;
}

// CSRF protection for mutating API routes
app.use('/api', (req: Request, res: Response, next: NextFunction) => {
  if (
    req.method === 'GET' ||
    req.method === 'HEAD' ||
    req.method === 'OPTIONS'
  ) {
    return next();
  }
  const requestedWith = req.headers['x-requested-with'];
  if (requestedWith !== 'Care-AI') {
    return res.status(403).json({ error: 'Missing required CSRF header.' });
  }

  const origin = req.headers['origin'];
  if (origin) {
    try {
      const originHost = new URL(String(origin)).host.toLowerCase();
      const allowedHosts = getAllowedHosts(req);
      if (!allowedHosts.has(originHost)) {
        return res.status(403).json({ error: 'Origin mismatch.' });
      }
    } catch {
      return res.status(403).json({ error: 'Invalid request origin.' });
    }
  }
  return next();
});

interface AuthedRequest extends Request {
  user?: UserRecord;
  supabaseAccessToken?: string;
}

async function attachUser(
  req: AuthedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const cookies = parseCookies(req.headers.cookie);

    if (isSupabaseConfigured()) {
      const sealed = cookies[SUPABASE_COOKIE_NAME];
      if (!sealed) {
        return next();
      }
      const tokens = unsealSessionCookiePayload(sealed);
      if (!tokens) {
        return next();
      }
      const result = await repository.authenticateSupabaseTokens(tokens);
      if (result) {
        req.user = result.user;
        req.supabaseAccessToken = result.accessToken;
        if (result.refreshedTokens) {
          setSessionCookie(
            req,
            res,
            SUPABASE_COOKIE_NAME,
            sealSessionCookiePayload(result.refreshedTokens),
          );
        }
      }
      return next();
    }

    const rawToken = cookies[SESSION_COOKIE_NAME];
    if (!rawToken) {
      return next();
    }
    const user = repository.authenticateLocalToken(rawToken);
    if (user) {
      req.user = user;
    }
    return next();
  } catch (err) {
    console.warn('Session check failed; details withheld.');
    return next();
  }
}

app.use('/api', (req: AuthedRequest, res: Response, next: NextFunction) => {
  if (req.path.startsWith('/shared/')) return next();
  void attachUser(req, res, next);
});

function requireAuth(
  req: AuthedRequest,
  res: Response,
  next: NextFunction,
): void {
  if (!req.user) {
    res.status(401).json({ error: 'Sign-in required.' });
    return;
  }
  next();
}

function requireRole(role: 'patient' | 'clinician') {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Sign-in required.' });
      return;
    }
    if (req.user.role !== role) {
      res.status(403).json({ error: 'Access denied for this role.' });
      return;
    }
    next();
  };
}

function sanitizeUser(u: UserRecord) {
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    role: u.role,
    initials: u.initials,
    ageSexLabel: u.ageSexLabel,
    nhsDisplayId: u.nhsDisplayId,
    clinicianTitle: u.clinicianTitle,
    assignedClinicianId: u.assignedClinicianId,
    acknowledgedOnboarding: u.acknowledgedOnboarding,
  };
}

function sanitizeConversationForPatient(conv: ConversationRecord) {
  // Patients see their checked intake, never AI/clinician assessments or edited clinical notes.
  const intake = conv.patientReviewItems.length
    ? conv.patientReviewItems
    : conv.messages
        .filter((m) => m.sender === 'patient')
        .map((m) => ({
          id: m.id,
          answerText: m.content,
          sourceMessageId: m.id,
        }));

  return {
    id: conv.id,
    caseCode: conv.caseCode,
    parentConversationId: conv.parentConversationId ?? null,
    title: conv.title,
    status: conv.status,
    reviewState: conv.reviewState,
    createdAt: conv.createdAt,
    updatedAt: conv.updatedAt,
    submittedAt: conv.submittedAt ?? null,
    patientConfirmedAck: conv.patientConfirmedAck,
    messages: conv.messages,
    patientReviewItems: conv.patientReviewItems,
    submittedSummary:
      conv.status === 'submitted' && intake.length > 0
        ? {
            narrative: 'Your confirmed pre-visit information',
            groups: intake.map((item) => ({
              id: item.id,
              group: 'Concern & Timeline',
              statement: item.answerText,
              sourceMessageIds: [item.sourceMessageId],
            })),
            createdAt: conv.submittedAt,
          }
        : null,
    activeJob: conv.activeJob,
  };
}

function buildReferencesMapForConversation(
  conv: ConversationRecord,
): Record<string, ReferenceChunk> {
  const map: Record<string, ReferenceChunk> = {};
  if (!conv.clinicalSupport) return map;
  const ids = new Set<string>();
  for (const s of conv.clinicalSupport.suggestions) {
    for (const rid of s.referenceIds) ids.add(rid);
  }
  for (const a of conv.clinicalSupport.abstentions) {
    for (const rid of a.referenceIds) ids.add(rid);
  }
  if (conv.clinicalSupport.urgencyProse) {
    for (const rid of conv.clinicalSupport.urgencyProse.referenceIds)
      ids.add(rid);
  }
  for (const id of ids) {
    const found = getReferenceById(id);
    if (found) {
      map[id] = found;
    }
  }
  return map;
}

function handleRouteError(
  res: Response,
  err: unknown,
  fallbackMessage: string,
): void {
  if (err instanceof RepositoryError || err instanceof MutationError) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  console.error(fallbackMessage);
  res.status(500).json({ error: fallbackMessage });
}

async function runClinicalPackageJob(
  conversationId: string,
  expectedRevision: number,
  accessToken?: string,
  jobId?: string,
  leaseId?: string,
): Promise<void> {
  const conv = await repository.getConversationByIdRaw(
    conversationId,
    accessToken,
    false,
  );
  if (
    !conv ||
    conv.status !== 'submitted' ||
    conv.revision !== expectedRevision
  ) {
    return;
  }
  const [patient, confirmedFacts] = await Promise.all([
    repository.getUserById(conv.patientId, accessToken),
    repository.getConfirmedFactsForPatient(conv.patientId, accessToken),
  ]);

  try {
    const pkg = await generateClinicalSupportPackage({
      reviewItems: conv.patientReviewItems,
      ageSexLabel: patient?.ageSexLabel ?? 'Adult',
      messages: conv.messages,
      confirmedFacts,
    });
    await repository.completeClinicalPackageSuccess(
      conversationId,
      expectedRevision,
      pkg,
      accessToken,
      jobId,
      leaseId,
    );
  } catch (err) {
    const errorMsg =
      err && typeof err === 'object' && 'message' in err
        ? String((err as { message: unknown }).message)
        : 'Recommendations unavailable. Retry saved request.';
    await repository.failClinicalPackageJob(
      conversationId,
      expectedRevision,
      errorMsg,
      accessToken,
      jobId,
      leaseId,
    );
  }
}

async function runChatReplyJob(
  conversationId: string,
  targetMessageId: string,
  patientFirstName: string,
  accessToken?: string,
  jobId?: string,
  leaseId?: string,
): Promise<void> {
  const conv = await repository.getConversationByIdRaw(
    conversationId,
    accessToken,
    false,
  );
  if (!conv || conv.status !== 'draft') return;

  const [confirmedFacts, parentConv] = await Promise.all([
    repository.getConfirmedFactsForPatient(conv.patientId, accessToken),
    conv.parentConversationId
      ? repository.getConversationByIdRaw(
          conv.parentConversationId,
          accessToken,
          false,
        )
      : Promise.resolve(null),
  ]);

  try {
    const replyText = await generatePatientIntakeReply({
      patientFirstName,
      language: conv.activeJob?.language,
      messages: conv.messages,
      confirmedFacts,
      isFollowUp: Boolean(conv.parentConversationId),
      parentTitle: parentConv?.title,
    });
    await repository.completeChatReplySuccess(
      conversationId,
      targetMessageId,
      replyText,
      accessToken,
      jobId,
      leaseId,
    );
  } catch (err) {
    const errorMsg =
      err && typeof err === 'object' && 'message' in err
        ? String((err as { message: unknown }).message)
        : 'Reply failed · retry reply';
    await repository.failChatReplyJob(
      conversationId,
      targetMessageId,
      errorMsg,
      accessToken,
      jobId,
      leaseId,
    );
  }
}

// ---------------- AUTH ROUTES ----------------

app.get('/api/shared/:token', async (req, res) => {
  try { res.json(await openCaseShare(req.params.token)); }
  catch (error) { handleRouteError(res, error, 'Unable to load shared summary.'); }
});
app.get('/api/cases/:id/share', requireRole('patient'), async (req: AuthedRequest, res) => {
  try { res.json({ shares: await listCaseShares(req.params.id, req.user!.id, req.supabaseAccessToken) }); }
  catch (error) { handleRouteError(res, error, 'Unable to load shares.'); }
});
app.post('/api/cases/:id/share', requireRole('patient'), async (req: AuthedRequest, res) => {
  try { res.status(201).json(await createCaseShare(req.params.id, req.user!.id, req.supabaseAccessToken)); }
  catch (error) { handleRouteError(res, error, 'Unable to create share.'); }
});
app.delete('/api/cases/:id/share/:shareId', requireRole('patient'), async (req: AuthedRequest, res) => {
  try { await revokeCaseShare(req.params.id, req.params.shareId, req.user!.id, req.supabaseAccessToken); res.status(204).end(); }
  catch (error) { handleRouteError(res, error, 'Unable to stop sharing.'); }
});
app.get('/api/health',async (_req,res)=>{let databaseReachable=false;try {if(isSupabaseConfigured()){const {error}=await createSupabaseDataClient().from('profiles').select('id').limit(1);databaseReachable=!error;}else databaseReachable=true;}catch{}res.json({model:GEMINI_MODEL,databaseReachable,geminiKeyConfigured:Boolean(process.env.GEMINI_API_KEY?.trim())});});
app.get('/api/auth/me', async (req: AuthedRequest, res: Response) => {
  try {
    const demoAccounts = await repository.listDemoAccounts();
    const supabaseActive = isSupabaseConfigured();
    res.json({
      user: req.user ? sanitizeUser(req.user) : null,
      passwordRequired:
        supabaseActive || Boolean(process.env.DEMO_ACCOUNT_PASSWORD?.trim()),
      signupEnabled: process.env.ENABLE_PATIENT_SIGNUP !== 'false',
      demoAccounts,
    });
  } catch (err) {
    handleRouteError(res, err, 'Unable to load authentication state.');
  }
});

app.post('/api/auth/signup', async (req: AuthedRequest, res: Response) => {
  if (process.env.ENABLE_PATIENT_SIGNUP === 'false')
    return res
      .status(403)
      .json({ error: 'This role-play demo uses provisioned accounts.' });
  const ip = req.ip || 'unknown';
  if (!checkLoginThrottle(ip)) {
    res
      .status(429)
      .json({ error: 'Too many attempts. Wait a minute and try again.' });
    return;
  }

  const schema = z.object({
    name: z.string().trim().min(2, 'Enter your full name.').max(120),
    email: z
      .string()
      .trim()
      .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Enter a valid email address.'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters.')
      .max(128),
    ageSexLabel: z.string().trim().max(24).optional(),
    clinicianInviteCode: z.string().trim().max(80).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message ?? 'Invalid sign-up details.',
    });
    return;
  }

  try {
    const result = await repository.signUpUser(parsed.data);
    if (result.needsEmailConfirmation || !result.user) {
      res.status(201).json({
        user: null,
        needsEmailConfirmation: true,
        message:
          'Account created, awaiting email confirmation. Check spam/junk, click Resend below, or disable Confirm email in Supabase Auth settings for instant sign-in.',
      });
      return;
    }

    if (result.supabaseTokens) {
      setSessionCookie(
        req,
        res,
        SUPABASE_COOKIE_NAME,
        sealSessionCookiePayload(result.supabaseTokens),
      );
    } else if (result.localSessionToken) {
      setSessionCookie(req, res, SESSION_COOKIE_NAME, result.localSessionToken);
    }

    await repository.logAudit(
      result.user.id,
      result.user.role,
      'signup',
      result.user.id,
      result.supabaseTokens?.accessToken,
    );
    res.status(201).json({ user: sanitizeUser(result.user) });
  } catch (err) {
    handleRouteError(res, err, 'Unable to create account right now.');
  }
});

app.post(
  '/api/auth/resend-confirmation',
  async (req: AuthedRequest, res: Response) => {
    const ip = req.ip || 'unknown';
    if (!checkLoginThrottle(ip)) {
      res
        .status(429)
        .json({ error: 'Too many attempts. Wait a minute and try again.' });
      return;
    }

    const schema = z.object({
      email: z
        .string()
        .trim()
        .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Enter a valid email address.'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? 'Enter a valid email.',
      });
      return;
    }

    try {
      await repository.resendConfirmationEmail(parsed.data.email);
      res.json({
        ok: true,
        message:
          'Confirmation email requested. Check your inbox and spam folder.',
      });
    } catch (err) {
      handleRouteError(res, err, 'Unable to resend confirmation email.');
    }
  },
);

app.post('/api/auth/login', async (req: AuthedRequest, res: Response) => {
  const ip = req.ip || 'unknown';
  if (!checkLoginThrottle(ip)) {
    res.status(429).json({
      error: 'Too many sign-in attempts. Wait a minute and try again.',
    });
    return;
  }

  const schema = z.object({
    email: z
      .string()
      .trim()
      .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/),
    password: z.string().min(1),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res
      .status(400)
      .json({ error: 'Enter a valid account email and password.' });
    return;
  }

  try {
    const result = await repository.loginUser(
      parsed.data.email,
      parsed.data.password,
    );
    if (result.supabaseTokens) {
      setSessionCookie(
        req,
        res,
        SUPABASE_COOKIE_NAME,
        sealSessionCookiePayload(result.supabaseTokens),
      );
    } else if (result.localSessionToken) {
      setSessionCookie(req, res, SESSION_COOKIE_NAME, result.localSessionToken);
    }
    await repository.logAudit(
      result.user.id,
      result.user.role,
      'login',
      result.user.id,
      result.supabaseTokens?.accessToken,
    );
    res.json({ user: sanitizeUser(result.user) });
  } catch (err) {
    handleRouteError(res, err, 'Unable to sign in.');
  }
});

app.post('/api/auth/demo-signin', async (req: AuthedRequest, res: Response) => {
  const ip = req.ip || 'unknown';
  if (!checkLoginThrottle(ip)) {
    res.status(429).json({
      error: 'Too many sign-in attempts. Wait a minute and try again.',
    });
    return;
  }

  const schema = z.object({
    email: z
      .string()
      .trim()
      .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Select a valid demo account.' });
    return;
  }

  try {
    const result = await repository.demoSignInLocal(parsed.data.email);
    setSessionCookie(req, res, SESSION_COOKIE_NAME, result.localSessionToken);
    await repository.logAudit(
      result.user.id,
      result.user.role,
      'demo_signin',
      result.user.id,
    );
    res.json({ user: sanitizeUser(result.user) });
  } catch (err) {
    handleRouteError(res, err, 'Unable to sign in to demo account.');
  }
});

app.post('/api/auth/logout', (req: AuthedRequest, res: Response) => {
  const cookies = parseCookies(req.headers.cookie);
  const rawToken = cookies[SESSION_COOKIE_NAME];
  if (rawToken) {
    repository.logoutLocalToken(rawToken);
  }
  clearAllSessionCookies(req, res);
  res.json({ ok: true });
});

app.post(
  '/api/auth/acknowledge',
  requireAuth,
  async (req: AuthedRequest, res: Response) => {
    try {
      const updated = await repository.acknowledgeOnboarding(
        req.user!.id,
        req.supabaseAccessToken,
      );
      res.json({ user: updated ? sanitizeUser(updated) : null });
    } catch (err) {
      handleRouteError(res, err, 'Unable to save acknowledgement.');
    }
  },
);

// ---------------- PATIENT ROUTES ----------------

app.get(
  '/api/patient/conversations',
  requireRole('patient'),
  async (req: AuthedRequest, res: Response) => {
    const patient = req.user!;
    const q = String(req.query.q ?? '');
    const page = Math.max(1, Number(req.query.page ?? 1) || 1);
    const limit = Math.min(20, Math.max(1, Number(req.query.limit ?? 6) || 6));

    try {
      const data = await repository.listPatientConversations(
        patient,
        { q, page, limit },
        req.supabaseAccessToken,
      );
      res.json(data);
    } catch (err) {
      handleRouteError(res, err, 'Unable to load consultations.');
    }
  },
);

app.post(
  '/api/patient/conversations',
  requireRole('patient'),
  async (req: AuthedRequest, res: Response) => {
    const patient = req.user!;
    const schema = z.object({
      parentConversationId: z.string().optional(),
    });
    const parsed = schema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid conversation request.' });
      return;
    }

    try {
      const newConv = await repository.createPatientConversation(
        patient,
        parsed.data.parentConversationId,
        req.supabaseAccessToken,
        patientLanguage(req.headers['x-care-ai-language']),
      );
      await repository.logAudit(
        patient.id,
        'patient',
        'create_conversation',
        newConv.id,
        req.supabaseAccessToken,
      );
      res
        .status(201)
        .json({ conversation: sanitizeConversationForPatient(newConv) });
    } catch (err) {
      handleRouteError(res, err, 'Unable to start conversation.');
    }
  },
);

app.get(
  '/api/patient/conversations/:id',
  requireRole('patient'),
  async (req: AuthedRequest, res: Response) => {
    try {
      const result = await repository.getPatientConversation(
        req.params.id,
        req.user!.id,
        req.supabaseAccessToken,
      );
      res.json({
        conversation: sanitizeConversationForPatient(result.conversation),
        confirmedFacts: result.confirmedFacts,
      });
    } catch (err) {
      handleRouteError(res, err, 'Unable to load conversation.');
    }
  },
);

app.delete(
  '/api/patient/conversations/:id',
  requireRole('patient'),
  async (req: AuthedRequest, res: Response) => {
    try {
      await repository.deleteDraftConversation(
        req.params.id,
        req.user!.id,
        req.supabaseAccessToken,
      );
      await repository.logAudit(
        req.user!.id,
        'patient',
        'delete_draft_conversation',
        req.params.id,
        req.supabaseAccessToken,
      );
      res.json({ ok: true });
    } catch (err) {
      handleRouteError(res, err, 'Unable to delete draft conversation.');
    }
  },
);

app.post(
  '/api/patient/conversations/:id/messages',
  requireRole('patient'),
  async (req: AuthedRequest, res: Response) => {
    const patient = req.user!;
    const schema = z.object({
      content: z
        .string()
        .trim()
        .min(1, 'Please enter a message before sending.')
        .max(2000),
      clientRequestId: z.string().min(4).max(80),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res
        .status(400)
        .json({ error: parsed.error.issues[0]?.message ?? 'Invalid message.' });
      return;
    }

    try {
      const result = await repository.appendPatientMessage(
        req.params.id,
        patient.id,
        {...parsed.data,language:patientLanguage(req.headers['x-care-ai-language'])},
        req.supabaseAccessToken,
      );
      if (result.deduplicated) {
        res.json({
          conversation: sanitizeConversationForPatient(result.conversation),
        });
        return;
      }

      // The durable worker picks up the saved job.
      res.status(202).json({
        conversation: sanitizeConversationForPatient(result.conversation),
      });
    } catch (err) {
      handleRouteError(res, err, 'Unable to send message.');
    }
  },
);

app.post(
  '/api/patient/conversations/:id/retry-reply',
  requireRole('patient'),
  async (req: AuthedRequest, res: Response) => {
    const patient = req.user!;
    try {
      const result = await repository.retryPatientReply(
        req.params.id,
        patient.id,
        req.supabaseAccessToken,
        patientLanguage(req.headers['x-care-ai-language']),
      );
      // The durable worker picks up the saved job.
      res.status(202).json({
        conversation: sanitizeConversationForPatient(result.conversation),
      });
    } catch (err) {
      handleRouteError(res, err, 'Unable to retry reply.');
    }
  },
);

app.post(
  '/api/patient/conversations/:id/prepare-review',
  requireRole('patient'),
  async (req: AuthedRequest, res: Response) => {
    try {
      const { conversation } = await repository.getPatientConversation(
        req.params.id,
        req.user!.id,
        req.supabaseAccessToken,
      );
      if (conversation.status !== 'draft')
        return res
          .status(409)
          .json({ error: 'Submitted conversations are read-only.' });
      if (conversation.activeJob?.status === 'pending')
        return res
          .status(409)
          .json({ error: 'Wait for the current reply before reviewing.' });
      if (conversation.patientReviewItems.length)
        return res.json({
          conversation: sanitizeConversationForPatient(conversation),
        });
      const patientMsgs = conversation.messages.filter(
        (m) => m.sender === 'patient',
      );
      if (patientMsgs.length === 0) {
        res
          .status(400)
          .json({ error: 'Share at least one message before reviewing.' });
        return;
      }

      await repository.reserveReviewAttempt(
        conversation.id,
        req.user!.id,
        req.supabaseAccessToken,
      );
      const extracted = await extractPatientReviewItems(conversation.messages);
      const updated = await repository.savePreparedReviewItems(
        conversation.id,
        extracted.title,
        extracted.items,
        req.supabaseAccessToken,
        conversation.revision,
      );
      res.json({ conversation: sanitizeConversationForPatient(updated) });
    } catch (err) {
      if (err instanceof RepositoryError || err instanceof MutationError) {
        res.status(err.status).json({ error: err.message });
        return;
      }
      const message =
        err && typeof err === 'object' && 'message' in err
          ? String((err as { message: unknown }).message)
          : 'Unable to prepare structured review right now.';
      res.status(502).json({ error: message });
    }
  },
);

app.patch(
  '/api/patient/conversations/:id/review-items/:itemId',
  requireRole('patient'),
  async (req: AuthedRequest, res: Response) => {
    const schema = z.object({ answerText: z.string().trim().min(1).max(2000) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Enter a valid answer before saving.' });
      return;
    }

    try {
      const updated = await repository.updateReviewItem(
        req.params.id,
        req.user!.id,
        req.params.itemId,
        parsed.data.answerText,
        req.supabaseAccessToken,
      );
      res.json({ conversation: sanitizeConversationForPatient(updated) });
    } catch (err) {
      handleRouteError(res, err, 'Unable to update review answer.');
    }
  },
);

app.post(
  '/api/patient/conversations/:id/submit',
  requireRole('patient'),
  async (req: AuthedRequest, res: Response) => {
    const schema = z.object({ confirmedAck: z.literal(true) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res
        .status(400)
        .json({ error: 'Please confirm your answers before submitting.' });
      return;
    }

    try {
      const result = await repository.submitConversation(
        req.params.id,
        req.user!.id,
        req.supabaseAccessToken,
      );
      if (!result.alreadySubmitted) {
        await repository.logAudit(
          req.user!.id,
          'patient',
          'submit_conversation',
          result.conversation.id,
          req.supabaseAccessToken,
        );
        // The durable worker picks up the saved job.
      }
      res.json({
        conversation: sanitizeConversationForPatient(result.conversation),
      });
    } catch (err) {
      handleRouteError(res, err, 'Unable to submit consultation.');
    }
  },
);

// ---------------- CLINICIAN ROUTES ----------------

app.get(
  '/api/clinician/patients',
  requireRole('clinician'),
  async (req: AuthedRequest, res: Response) => {
    try {
      const q = String(req.query.q ?? '');
      const patients = await repository.listClinicianPatients(
        req.user!.id,
        q,
        req.supabaseAccessToken,
      );
      res.json({ patients: visiblePatients(await Promise.all(patients.map(async p=>({...p,email:(await repository.getUserById(p.id,req.supabaseAccessToken))?.email})))) });
    } catch (err) {
      handleRouteError(res, err, 'Unable to load assigned patients.');
    }
  },
);

app.get(
  '/api/clinician/patients/:patientId/sessions',
  requireRole('clinician'),
  async (req: AuthedRequest, res: Response) => {
    const page = Math.max(1, Number(req.query.page ?? 1) || 1);
    const limit = Math.min(20, Math.max(1, Number(req.query.limit ?? 6) || 6));

    try {
      const result = await repository.listClinicianPatientSessions(
        req.user!.id,
        req.params.patientId,
        { page, limit },
        req.supabaseAccessToken,
      );
      res.json(result);
    } catch (err) {
      handleRouteError(res, err, 'Unable to load patient sessions.');
    }
  },
);

app.get(
  '/api/clinician/sessions/:id',
  requireRole('clinician'),
  async (req: AuthedRequest, res: Response) => {
    try {
      const { session, patient, confirmedFacts } =
        await repository.getClinicianSession(
          req.params.id,
          req.user!.id,
          req.supabaseAccessToken,
        );
      const references = buildReferencesMapForConversation(session);
      res.json({
        session: {...session, messages: session.messages.map(m=>({...m,reviewChanges:reviewAmendments(session.patientReviewItems).filter(a=>a.messageId===m.id)}))},
        patient: patient ? sanitizeUser(patient) : null,
        confirmedFacts,
        references,
      });
    } catch (err) {
      handleRouteError(res, err, 'Unable to load consultation session.');
    }
  },
);

app.post(
  '/api/clinician/sessions/:id/retry-generation',
  requireRole('clinician'),
  async (req: AuthedRequest, res: Response) => {
    try {
      const updated = await repository.retryClinicalPackage(
        req.params.id,
        req.user!.id,
        req.supabaseAccessToken,
      );
      // The durable worker picks up the saved job.
      res.json({ session: updated });
    } catch (err) {
      handleRouteError(res, err, 'Unable to retry generation.');
    }
  },
);

app.put(
  '/api/clinician/sessions/:id/summary',
  requireRole('clinician'),
  async (req: AuthedRequest, res: Response) => {
    const schema = z.object({ narrative: z.string().trim().min(5).max(8000) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Summary narrative cannot be empty.' });
      return;
    }

    try {
      const updated = await repository.saveSummaryRevision(
        req.params.id,
        req.user!,
        parsed.data.narrative,
        req.supabaseAccessToken,
      );
      await repository.logAudit(
        req.user!.id,
        'clinician',
        'edit_summary',
        updated.id,
        req.supabaseAccessToken,
      );
      res.json({ session: updated });
    } catch (err) {
      handleRouteError(res, err, 'Unable to save summary revision.');
    }
  },
);

app.post(
  '/api/clinician/sessions/:id/suggestions/:suggestionId/decision',
  requireRole('clinician'),
  async (req: AuthedRequest, res: Response) => {
    const schema = z.object({
      decision: z.enum(['accepted', 'edited', 'rejected']),
      editedText: z.string().trim().max(1500).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid decision payload.' });
      return;
    }
    if (parsed.data.decision === 'edited' && !parsed.data.editedText) {
      res
        .status(400)
        .json({ error: 'Provide revised text when editing a suggestion.' });
      return;
    }

    try {
      const updated = await repository.decideSuggestion(
        req.params.id,
        req.user!,
        req.params.suggestionId,
        parsed.data.decision,
        parsed.data.editedText,
        req.supabaseAccessToken,
      );
      await repository.logAudit(
        req.user!.id,
        'clinician',
        `decision_${parsed.data.decision}`,
        req.params.suggestionId,
        req.supabaseAccessToken,
      );
      res.json({ session: updated });
    } catch (err) {
      handleRouteError(res, err, 'Unable to record suggestion decision.');
    }
  },
);

app.post(
  '/api/clinician/sessions/:id/mark-reviewed',
  requireRole('clinician'),
  async (req: AuthedRequest, res: Response) => {
    try {
      const updated = await repository.markSessionReviewed(
        req.params.id,
        req.user!,
        req.supabaseAccessToken,
        req.body?.originalMessagesReviewed === true,
      );
      await repository.logAudit(
        req.user!.id,
        'clinician',
        'mark_reviewed',
        updated.id,
        req.supabaseAccessToken,
      );
      res.json({ session: updated });
    } catch (err) {
      handleRouteError(res, err, 'Unable to mark session reviewed.');
    }
  },
);

app.post(
  '/api/clinician/sessions/:id/notes',
  requireRole('clinician'),
  async (req: AuthedRequest, res: Response) => {
    const schema = z.object({
      content: z.string().trim().min(1, 'Note cannot be empty.').max(10000),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res
        .status(400)
        .json({ error: parsed.error.issues[0]?.message ?? 'Invalid note.' });
      return;
    }

    try {
      const updated = await repository.addClinicianNote(
        req.params.id,
        req.user!,
        parsed.data.content,
        req.supabaseAccessToken,
      );
      await repository.logAudit(
        req.user!.id,
        'clinician',
        'save_note',
        updated.id,
        req.supabaseAccessToken,
      );
      res.json({ session: updated });
    } catch (err) {
      handleRouteError(res, err, 'Unable to save clinician note.');
    }
  },
);

app.post(
  '/api/clinician/patients/:patientId/facts',
  requireRole('clinician'),
  async (req: AuthedRequest, res: Response) => {
    const schema = z.object({
      category: z.enum([
        'Diagnosis',
        'Medication',
        'Allergy',
        'Lifestyle',
        'Surgical',
      ]),
      status: z.enum(['Active', 'Stopped', 'Resolved', 'Uncertain']),
      value: z.string().trim().min(2).max(240),
      sourceConversationId: z.string().min(1),
      sourceMessageId: z.string().optional(),
      supersedesFactId: z.string().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Complete all confirmed fact fields.' });
      return;
    }

    try {
      const result = await repository.addConfirmedFact(
        req.params.patientId,
        req.user!,
        parsed.data,
        req.supabaseAccessToken,
      );
      await repository.logAudit(
        req.user!.id,
        'clinician',
        'confirm_fact',
        result.fact.id,
        req.supabaseAccessToken,
      );
      res.status(201).json(result);
    } catch (err) {
      handleRouteError(res, err, 'Unable to save confirmed fact.');
    }
  },
);

app.get('/api/references', requireAuth, (_req: Request, res: Response) => {
  res.json({ references: CURATED_REFERENCE_LIBRARY });
});

let workerBusy = false;
async function processSavedJobs() {
  if (workerBusy) return;
  workerBusy = true;
  try {
    const pending = await repository.listPendingJobs();
    // One claim at a time bounds provider usage; a database CAS prevents duplicate claims across replicas.
    for (const entry of pending.slice(0, 20)) {
      if (entry.job.leaseUntil && Date.parse(entry.job.leaseUntil) > Date.now())
        continue;
      try {
        const c = await repository.claimJob(
          entry.conversationId,
          entry.job.id,
          'internal-job',
        );
        const j = c.activeJob!;
        if (j.status !== 'pending') continue;
        if (j.type === 'chat_reply') {
          const user = await repository.getUserById(
            c.patientId,
            'internal-job',
          );
          await runChatReplyJob(
            c.id,
            j.targetMessageId!,
            user?.name.split(' ')[0] ?? 'there',
            'internal-job',
            j.id,
            j.leaseId,
          );
        } else
          await runClinicalPackageJob(
            c.id,
            j.inputRevision,
            'internal-job',
            j.id,
            j.leaseId,
          );
      } catch (error) {
        if (!(error instanceof MutationError))
          console.error('Saved job could not complete; details withheld.');
      }
    }
  } catch {
    console.error(
      'Saved job worker unavailable; check database configuration.',
    );
  } finally {
    workerBusy = false;
  }
}

export async function checkBackendReadiness() {
  if (isSupabaseConfigured()) {
    getSessionSecret();
    const schema = await createSupabaseDataClient().rpc(
      'care_ai_schema_version',
    );
    if (schema.error || schema.data !== 20261201)
      throw new Error(
        'Apply the reviewed Care-AI compatibility and hardening migrations before starting this repaired version. No local-storage fallback was used.',
      );
  } else if (
    process.env.NODE_ENV === 'production' &&
    process.env.ALLOW_LOCAL_STORE !== 'true'
  ) {
    throw new Error(
      'Production requires the existing Supabase configuration. Set ALLOW_LOCAL_STORE=true only for a local single-machine preview.',
    );
  }
  if (process.env.NODE_ENV === 'production' && !process.env.APP_URL)
    throw new Error('Set APP_URL to the trusted app origin.');
}

async function startServer() {
  await checkBackendReadiness();
  if (
    process.env.NODE_ENV !== 'production' &&
    process.env.CARE_AI_SERVE_DIST !== 'true'
  ) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    const storageMode = isSupabaseConfigured()
      ? 'Supabase PostgreSQL + Auth (RLS)'
      : 'Local store fallback';
    void processSavedJobs();
    const jobTimer = setInterval(() => void processSavedJobs(), 1000);
    jobTimer.unref();
    console.log(
      `Care-AI server listening on http://localhost:${PORT} (${storageMode})`,
    );
  });
}

export { app };
if (process.env.CARE_AI_HOSTED !== 'true') await startServer();
