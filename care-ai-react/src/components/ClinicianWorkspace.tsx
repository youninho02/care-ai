import { containsAssistantInstructions } from '../instructionBoundary';
import { notAskedPhrases } from '../negatives';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import Markdown from 'react-markdown';
import {
  ArrowLeft,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Edit3,
  MessageSquare,
  RefreshCw,
  Save,
  Search,
} from 'lucide-react';
import { apiRequest } from '../api';
import { summaryGaps } from '../summaryHistory';
import { ReviewHistory } from './ReviewHistory';
import {
  ClinicalSuggestion,
  ClinicianPatientListItem,
  ClinicianSessionDetail,
  ClinicianSessionListItem,
  ConfirmedFact,
  FactCategory,
  FactStatus,
  formatLocalDate,
  formatLocalDateTime,
  formatLocalTime,
  ReferenceChunk,
  SuggestionSection,
  UserProfile,
} from '../types';
import {
  EvidenceBody,
  EvidenceDrawerModal,
  SelectedEvidence,
} from './EvidenceDrawer';

type WorkspaceTab =
  'conversation' | 'summary' | 'support' | 'notes' | 'profile';

interface ClinicianWorkspaceProps {
  user: UserProfile;
  onRegisterUnsavedGuard: (guard: () => boolean) => void;
}

export const ClinicianWorkspace: React.FC<ClinicianWorkspaceProps> = ({
  user,
  onRegisterUnsavedGuard,
}) => {
  const [patients, setPatients] = useState<ClinicianPatientListItem[]>([]);
  const [patientSearch, setPatientSearch] = useState('');
  const [patientsLoading, setPatientsLoading] = useState(true);
  const [patientsError, setPatientsError] = useState<string | null>(null);
  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(
    null,
  );

  const [sessions, setSessions] = useState<ClinicianSessionListItem[]>([]);
  const [sessionsPage, setSessionsPage] = useState(1);
  const [sessionsTotalPages, setSessionsTotalPages] = useState(1);
  const [sessionsLoading, setSessionsLoading] = useState(false);
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(
    null,
  );

  const [sessionDetail, setSessionDetail] =
    useState<ClinicianSessionDetail | null>(null);
  const [patientProfile, setPatientProfile] = useState<UserProfile | null>(
    null,
  );
  const [confirmedFacts, setConfirmedFacts] = useState<ConfirmedFact[]>([]);
  const [referencesMap, setReferencesMap] = useState<
    Record<string, ReferenceChunk>
  >({});
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  const [originalMessagesReviewed, setOriginalMessagesReviewed] = useState(false);
  useEffect(()=>setOriginalMessagesReviewed(false),[selectedSessionId,sessionDetail?.clinicalSupport?.id]);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('support');
  const [mobileStage, setMobileStage] = useState<
    'patients' | 'sessions' | 'workspace'
  >('patients');

  // Evidence state: desktop split panel + modal for <xl
  const [selectedEvidence, setSelectedEvidence] =
    useState<SelectedEvidence>(null);
  const [modalEvidence, setModalEvidence] = useState<SelectedEvidence>(null);

  // Summary editing state
  const [editingSummary, setEditingSummary] = useState(false);
  const [summaryDraft, setSummaryDraft] = useState('');
  const [savingSummary, setSavingSummary] = useState(false);

  // Notes editing state
  const [noteDraft, setNoteDraft] = useState('');
  const [savedNoteBaseline, setSavedNoteBaseline] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [noteFeedback, setNoteFeedback] = useState<string | null>(null);

  // Suggestion edit modal
  const [editingSuggestion, setEditingSuggestion] =
    useState<ClinicalSuggestion | null>(null);
  const [suggestionEditDraft, setSuggestionEditDraft] = useState('');
  const [savingDecision, setSavingDecision] = useState(false);

  // Add Confirmed Fact form
  const [factCategory, setFactCategory] = useState<FactCategory>('Diagnosis');
  const [factStatus, setFactStatus] = useState<FactStatus>('Active');
  const [factValue, setFactValue] = useState('');
  const [factSourceMsgId, setFactSourceMsgId] = useState('');
  const [supersedesFactId, setSupersedesFactId] = useState('');
  const [savingFact, setSavingFact] = useState(false);
  const [factFeedback, setFactFeedback] = useState<string | null>(null);

  // Action error / feedback
  const [actionError, setActionError] = useState<string | null>(null);

  // Unsaved changes confirmation dialog
  const [pendingAction, setPendingAction] = useState<(() => void) | null>(null);

  const patientsAbortRef = useRef<AbortController | null>(null);
  const sessionsAbortRef = useRef<AbortController | null>(null);
  const detailAbortRef = useRef<AbortController | null>(null);
  const editSuggestionDialogRef = useRef<HTMLDialogElement>(null);
  const unsavedDialogRef = useRef<HTMLDialogElement>(null);

  const summaryDirty =
    editingSummary &&
    summaryDraft !==
      (sessionDetail?.summaryRevisions[
        sessionDetail.summaryRevisions.length - 1
      ]?.narrative ?? '');
  const noteDirty = noteDraft !== savedNoteBaseline;
  const hasUnsavedChanges = summaryDirty || noteDirty;
  const selectedPatientRef = useRef(selectedPatientId);
  selectedPatientRef.current = selectedPatientId;
  const selectedSessionRef = useRef(selectedSessionId);
  selectedSessionRef.current = selectedSessionId;
  const dirtyRef = useRef(hasUnsavedChanges);
  dirtyRef.current = hasUnsavedChanges;

  useEffect(() => {
    onRegisterUnsavedGuard(() => hasUnsavedChanges);
  }, [hasUnsavedChanges, onRegisterUnsavedGuard]);

  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (hasUnsavedChanges) {
        e.preventDefault();
      }
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [hasUnsavedChanges]);

  useEffect(() => {
    const d = editSuggestionDialogRef.current;
    if (!d) return;
    if (editingSuggestion && !d.open) d.showModal();
    else if (!editingSuggestion && d.open) d.close();
  }, [editingSuggestion]);

  useEffect(() => {
    const d = unsavedDialogRef.current;
    if (!d) return;
    if (pendingAction && !d.open) d.showModal();
    else if (!pendingAction && d.open) d.close();
  }, [pendingAction]);

  const guardNavigation = (fn: () => void) => {
    if (hasUnsavedChanges) {
      setPendingAction(() => fn);
    } else {
      fn();
    }
  };

  const fetchPatients = useCallback(
    async (q: string) => {
      patientsAbortRef.current?.abort();
      const controller = new AbortController();
      patientsAbortRef.current = controller;

      setPatientsLoading(true);
      setPatientsError(null);
      try {
        const params = q.trim() ? `?q=${encodeURIComponent(q.trim())}` : '';
        const res = await apiRequest<{ patients: ClinicianPatientListItem[] }>(
          `/api/clinician/patients${params}`,
          { signal: controller.signal },
        );
        setPatients(res.patients);
        if (res.patients.length > 0 && !selectedPatientId) {
          setSelectedPatientId(res.patients[0].id);
        }
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
        setPatientsError(
          err instanceof Error ? err.message : 'Unable to load patients.',
        );
      } finally {
        setPatientsLoading(false);
      }
    },
    [selectedPatientId],
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchPatients(patientSearch);
    }, 120);
    return () => window.clearTimeout(timer);
  }, [patientSearch, fetchPatients]);

  const fetchSessions = useCallback(async (patientId: string, page: number) => {
    sessionsAbortRef.current?.abort();
    const controller = new AbortController();
    sessionsAbortRef.current = controller;

    setSessionsLoading(true);
    try {
      const res = await apiRequest<{
        sessions: ClinicianSessionListItem[];
        page: number;
        totalPages: number;
      }>(`/api/clinician/patients/${patientId}/sessions?page=${page}&limit=6`, {
        signal: controller.signal,
      });
      if (controller.signal.aborted || selectedPatientRef.current !== patientId)
        return;
      setSessions(res.sessions);
      setSessionsPage(res.page);
      setSessionsTotalPages(res.totalPages);
      if (res.sessions.length > 0) {
        setSelectedSessionId((prev) =>
          prev && res.sessions.some((s) => s.id === prev)
            ? prev
            : res.sessions[0].id,
        );
      } else {
        setSelectedSessionId(null);
        setSessionDetail(null);
      }
    } catch (err) {
      if ((err as Error).name === 'AbortError') return;
      setDetailError(
        err instanceof Error ? err.message : 'Unable to load sessions.',
      );
    } finally {
      setSessionsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (selectedPatientId) {
      void fetchSessions(selectedPatientId, sessionsPage);
    }
  }, [selectedPatientId, sessionsPage, fetchSessions]);

  const fetchSessionDetail = useCallback(
    async (sessionId: string, silent = false) => {
      detailAbortRef.current?.abort();
      const controller = new AbortController();
      detailAbortRef.current = controller;

      if (!silent) {
        setDetailLoading(true);
        setDetailError(null);
        setActionError(null);
      }

      try {
        const res = await apiRequest<{
          session: ClinicianSessionDetail;
          patient: UserProfile | null;
          confirmedFacts: ConfirmedFact[];
          references: Record<string, ReferenceChunk>;
        }>(`/api/clinician/sessions/${sessionId}`, {
          signal: controller.signal,
        });

        if (selectedSessionRef.current !== sessionId) return;
        setSessionDetail(res.session);
        setSessions(previous=>previous.map(item=>item.id===res.session.id?{...item,title:res.session.title,revision:res.session.revision,reviewState:res.session.reviewState}:item));
        setPatientProfile(res.patient);
        setConfirmedFacts(res.confirmedFacts);
        setReferencesMap(res.references);
        if (!silent || !dirtyRef.current) {
          setEditingSummary(false);

          const latestNote = res.session.noteRevisions[0]?.content ?? '';
          setNoteDraft(latestNote);
          setSavedNoteBaseline(latestNote);
          setNoteFeedback(null);

          const firstPatientMsg = res.session.messages.find(
            (m) => m.sender === 'patient',
          );
          setSelectedEvidence(
            firstPatientMsg && res.patient
              ? {
                  kind: 'patient',
                  message: firstPatientMsg,
                  speakerName: res.patient.name,
                }
              : null,
          );
          setFactSourceMsgId(firstPatientMsg?.id ?? '');
        }
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
        setDetailError(
          err instanceof Error
            ? err.message
            : 'Unable to load consultation record.',
        );
      } finally {
        if (!silent && selectedSessionRef.current === sessionId)
          setDetailLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    if (selectedSessionId) {
      void fetchSessionDetail(selectedSessionId);
    }
  }, [selectedSessionId, fetchSessionDetail]);

  // Poll while summary/clinical support generation is processing
  useEffect(() => {
    if (!sessionDetail || sessionDetail.reviewState !== 'processing') return;
    const timer = window.setInterval(() => {
      void fetchSessionDetail(sessionDetail.id, true);
    }, 2200);
    return () => window.clearInterval(timer);
  }, [sessionDetail?.id, sessionDetail?.reviewState, fetchSessionDetail]);

  const openPatientSource = (messageId: string) => {
    if (!sessionDetail || !patientProfile) return;
    const msg = sessionDetail.messages.find((m) => m.id === messageId);
    if (!msg) {
      setActionError('Source unavailable for this statement.');
      return;
    }
    const ev: SelectedEvidence = {
      kind: 'patient',
      message: msg,
      speakerName: patientProfile.name,
    };
    setSelectedEvidence(ev);
    if (window.innerWidth < 1280 || activeTab !== 'support') {
      setModalEvidence(ev);
    }
  };

  const openReferenceSource = (refId: string) => {
    const ref = referencesMap[refId];
    if (!ref) {
      setActionError('Source unavailable in curated reference library.');
      return;
    }
    const ev: SelectedEvidence = { kind: 'reference', reference: ref };
    setSelectedEvidence(ev);
    if (window.innerWidth < 1280 || activeTab !== 'support') {
      setModalEvidence(ev);
    }
  };

  const handleSaveSummary = async () => {
    if (!sessionDetail || !summaryDraft.trim()) return;
    setSavingSummary(true);
    setActionError(null);
    try {
      const res = await apiRequest<{ session: ClinicianSessionDetail }>(
        `/api/clinician/sessions/${sessionDetail.id}/summary`,
        {
          method: 'PUT',
          body: JSON.stringify({ narrative: summaryDraft.trim() }),
        },
      );
      if (selectedSessionRef.current !== res.session.id) return;
      setSessionDetail(res.session);
      setEditingSummary(false);
      if (selectedPatientId)
        void fetchSessions(selectedPatientId, sessionsPage);
    } catch (err) {
      if (sessionDetail && selectedSessionRef.current !== sessionDetail.id)
        return;
      setActionError(err instanceof Error ? err.message : 'Changes not saved.');
    } finally {
      setSavingSummary(false);
    }
  };

  const handleDecision = async (
    suggestionId: string,
    decision: 'accepted' | 'edited' | 'rejected',
    editedText?: string,
  ) => {
    if (!sessionDetail) return;
    setSavingDecision(true);
    setActionError(null);
    try {
      const res = await apiRequest<{ session: ClinicianSessionDetail }>(
        `/api/clinician/sessions/${sessionDetail.id}/suggestions/${suggestionId}/decision`,
        {
          method: 'POST',
          body: JSON.stringify({ decision, editedText }),
        },
      );
      if (selectedSessionRef.current !== res.session.id) return;
      setSessionDetail(res.session);
      setEditingSuggestion(null);
    } catch (err) {
      if (sessionDetail && selectedSessionRef.current !== sessionDetail.id)
        return;
      setActionError(
        err instanceof Error ? err.message : 'Unable to save decision.',
      );
    } finally {
      setSavingDecision(false);
    }
  };

  const handleMarkReviewed = async () => {
    if (!sessionDetail) return;
    setActionError(null);
    try {
      const res = await apiRequest<{ session: ClinicianSessionDetail }>(
        `/api/clinician/sessions/${sessionDetail.id}/mark-reviewed`,
        { method: 'POST', body: JSON.stringify({originalMessagesReviewed}) },
      );
      if (selectedSessionRef.current !== res.session.id) return;
      setSessionDetail(res.session);
      if (selectedPatientId) {
        void fetchSessions(selectedPatientId, sessionsPage);
        void fetchPatients(patientSearch);
      }
    } catch (err) {
      if (sessionDetail && selectedSessionRef.current !== sessionDetail.id)
        return;
      setActionError(
        err instanceof Error ? err.message : 'Cannot mark reviewed yet.',
      );
    }
  };

  const handleSaveNote = async () => {
    if (!sessionDetail || !noteDraft.trim()) return;
    setSavingNote(true);
    setActionError(null);
    setNoteFeedback(null);
    try {
      const res = await apiRequest<{ session: ClinicianSessionDetail }>(
        `/api/clinician/sessions/${sessionDetail.id}/notes`,
        {
          method: 'POST',
          body: JSON.stringify({ content: noteDraft.trim() }),
        },
      );
      if (selectedSessionRef.current !== res.session.id) return;
      setSessionDetail(res.session);
      setSavedNoteBaseline(noteDraft.trim());
      setNoteDraft(noteDraft.trim());
      setNoteFeedback(
        `Saved at ${formatLocalTime(new Date().toISOString())} by ${user.name}`,
      );
      if (selectedPatientId)
        void fetchSessions(selectedPatientId, sessionsPage);
    } catch (err) {
      if (sessionDetail && selectedSessionRef.current !== sessionDetail.id)
        return;
      setActionError(err instanceof Error ? err.message : 'Changes not saved.');
    } finally {
      setSavingNote(false);
    }
  };

  const handleAddConfirmedFact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!patientProfile || !sessionDetail || !factValue.trim()) return;
    setSavingFact(true);
    setActionError(null);
    setFactFeedback(null);
    try {
      const res = await apiRequest<{ confirmedFacts: ConfirmedFact[] }>(
        `/api/clinician/patients/${patientProfile.id}/facts`,
        {
          method: 'POST',
          body: JSON.stringify({
            category: factCategory,
            status: factStatus,
            value: factValue.trim(),
            sourceConversationId: sessionDetail.id,
            sourceMessageId: factSourceMsgId || undefined,
            supersedesFactId: supersedesFactId || undefined,
          }),
        },
      );
      if (
        selectedPatientRef.current !== patientProfile.id ||
        selectedSessionRef.current !== sessionDetail.id
      )
        return;
      setConfirmedFacts(res.confirmedFacts);
      setFactValue('');
      setSupersedesFactId('');
      setFactFeedback('Confirmed fact saved to patient profile.');
    } catch (err) {
      if (sessionDetail && selectedSessionRef.current !== sessionDetail.id)
        return;
      setActionError(
        err instanceof Error ? err.message : 'Unable to save confirmed fact.',
      );
    } finally {
      setSavingFact(false);
    }
  };

  const handleRetryGeneration = async () => {
    if (!sessionDetail) return;
    setActionError(null);
    try {
      const res = await apiRequest<{ session: ClinicianSessionDetail }>(
        `/api/clinician/sessions/${sessionDetail.id}/retry-generation`,
        { method: 'POST', body: JSON.stringify({}) },
      );
      if (selectedSessionRef.current !== res.session.id) return;
      setSessionDetail(res.session);
    } catch (err) {
      if (sessionDetail && selectedSessionRef.current !== sessionDetail.id)
        return;
      setActionError(
        err instanceof Error ? err.message : 'Unable to retry generation.',
      );
    }
  };

  const latestSummary =
    sessionDetail && sessionDetail.summaryRevisions.length > 0
      ? sessionDetail.summaryRevisions[
          sessionDetail.summaryRevisions.length - 1
        ]
      : null;
  const originalAiSummary =
    sessionDetail?.summaryRevisions.find((s) => s.authorRole === 'ai') ?? null;

  const suggestions = sessionDetail?.clinicalSupport?.suggestions ?? [];
  const unresolvedCount = suggestions.filter(
    (s) => s.decision === 'pending',
  ).length;
  const canMarkReviewed =
    Boolean(sessionDetail?.clinicalSupport) &&
    unresolvedCount === 0 &&
    !hasUnsavedChanges &&
    sessionDetail?.reviewState !== 'processing' && (sessionDetail?.clinicalSupport?.validationState !== 'source-fallback' || originalMessagesReviewed);

  const patientMessages =
    sessionDetail?.messages.filter((m) => m.sender === 'patient') ?? [];

  const renderSectionItems = (section: SuggestionSection, heading: string) => {
    const sectionSuggestions = suggestions.filter((s) => s.section === section);
    const sectionAbstentions =
      sessionDetail?.clinicalSupport?.abstentions.filter(
        (a) => a.section === section,
      ) ?? [];

    return (
      <section className="bg-[#ffffff] border border-[#d4dfd7] rounded-[12px] p-5 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#d4dfd7]">
          <h3 className="text-[19px] font-bold text-[#173c39]">{heading}</h3>
          <span className="text-[12px] text-[#5b6e68] tabular-nums">
            {sectionSuggestions.length} suggestion
            {sectionSuggestions.length === 1 ? '' : 's'}
            {sectionAbstentions.length > 0
              ? ` · ${sectionAbstentions.length} abstention`
              : ''}
          </span>
        </div>

        {sectionSuggestions.length === 0 && sectionAbstentions.length === 0 && (
          <div className="p-4 rounded-[9px] bg-[#edf3ee] border border-[#d4dfd7] text-[14px] text-[#273f3c]">
            <strong className="font-semibold text-[#173c39]">
              {section === 'differential'
                ? 'Clarify the working explanation'
                : section === 'investigations'
                  ? 'Establish the question before testing'
                  : section === 'medications'
                    ? 'Reconcile medicines before discussing options'
                    : 'Complete the urgency review'}
            </strong>
            <p className="mt-1 text-[#5b6e68]">
              {section === 'differential'
                ? 'Review symptom pattern, competing explanations and examination findings with the patient.'
                : section === 'investigations'
                  ? 'Identify what remains uncertain and which examination or test, if any, would change the next step.'
                  : section === 'medications'
                    ? 'Confirm current medicines, allergies and relevant contraindications, then check an applicable prescribing source.'
                    : 'Confirm current severity and any unasked warning symptoms, then record timing and safety-netting.'}
            </p>
          </div>
        )}

        {sectionSuggestions.map((s) => {
          const decisionBadge =
            s.decision === 'accepted'
              ? 'bg-[#e7f0e5] text-[#3e6955]'
              : s.decision === 'edited'
                ? 'bg-[#e4f0e9] text-[#173c39]'
                : s.decision === 'rejected'
                  ? 'bg-[#fbf0e9] text-[#6a3b1f]'
                  : 'bg-[#f3eadc] text-[#815c35]';

          const decisionLabel =
            s.decision === 'pending'
              ? 'AI suggestion · Needs review'
              : `${s.decision.charAt(0).toUpperCase() + s.decision.slice(1)} · ${s.decidedBy ?? user.name}`;

          return (
            <div
              key={s.id}
              className="p-4 rounded-[9px] bg-[#f6f8f5] border border-[#d4dfd7] flex flex-col gap-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex flex-col gap-1">
                  <div className="text-[15px] font-semibold text-[#173c39]">
                    {s.editedText ?? s.title}
                  </div>
                  {s.editedText && (
                    <div className="text-[12px] text-[#5b6e68]">
                      Original AI suggestion: {s.title}
                    </div>
                  )}
                </div>
                <span
                  className={`px-2 py-0.5 rounded-[4px] text-[11px] font-medium ${decisionBadge}`}
                >
                  {decisionLabel}
                </span>
              </div>

              <p className="text-[14px] leading-[1.6] text-[#273f3c]">
                {s.rationale}
                {notAskedPhrases(`${s.title} ${s.rationale} ${s.safetyNetting ?? ''}`,patientMessages.map(m=>m.content).join(' ')).map(p=><span key={p} className="block text-[12px] text-[#815c35]">{p} <span className="px-2 rounded-[4px] bg-[#f3eadc]">not asked</span></span>)}
              </p>

              {s.safetyNetting && (
                <p className="text-[14px] text-[#273f3c]">
                  <strong>Safety-netting: </strong>
                  {s.safetyNetting}
                </p>
              )}
              {s.uncertaintyNote && (
                <div className="p-2.5 rounded-[6px] bg-[#f3eadc] text-[#815c35] text-[13px]">
                  <strong>Uncertainty / gap: </strong>
                  {s.uncertaintyNote}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#d4dfd7]">
                <div className="flex flex-wrap items-center gap-2">
                  {s.patientMessageIds.map((mid) => {
                    const msg = sessionDetail?.messages.find(
                      (m) => m.id === mid,
                    );
                    return (
                      <button
                        key={mid}
                        type="button"
                        onClick={() => openPatientSource(mid)}
                        className="min-h-[44px] px-3 rounded-[4px] bg-[#e4f0e9] hover:bg-[#d4dfd7] text-[#173c39] text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>
                          Patient source{msg ? ` · Msg #${msg.turnNumber}` : ''}
                        </span>
                      </button>
                    );
                  })}
                  {s.referenceIds.map((rid) => {
                    const ref = referencesMap[rid];
                    return (
                      <button
                        key={rid}
                        type="button"
                        onClick={() => openReferenceSource(rid)}
                        className="min-h-[44px] px-3 rounded-[4px] bg-[#eef3ed] hover:bg-[#d4dfd7] text-[#173c39] text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        <span>Reference: {ref?.code ?? rid}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    disabled={savingDecision}
                    onClick={() => handleDecision(s.id, 'accepted')}
                    className={`min-h-[44px] px-3.5 rounded-[6px] text-[13px] font-semibold cursor-pointer transition-colors duration-150 ease ${
                      s.decision === 'accepted'
                        ? 'bg-[#173c39] text-[#ffffff]'
                        : 'bg-[#ffffff] border border-[#d4dfd7] text-[#173c39] hover:bg-[#f5f8f3]'
                    }`}
                  >
                    Accept
                  </button>
                  <button
                    type="button"
                    disabled={savingDecision}
                    onClick={() => {
                      setEditingSuggestion(s);
                      setSuggestionEditDraft(s.editedText ?? s.title);
                    }}
                    className="min-h-[44px] px-3.5 rounded-[6px] border border-[#d4dfd7] bg-[#ffffff] hover:bg-[#f5f8f3] text-[#173c39] text-[13px] font-semibold cursor-pointer"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    disabled={savingDecision}
                    onClick={() => handleDecision(s.id, 'rejected')}
                    className={`min-h-[44px] px-3.5 rounded-[6px] text-[13px] font-semibold cursor-pointer transition-colors duration-150 ease ${
                      s.decision === 'rejected'
                        ? 'bg-[#fbf0e9] border border-[#6a3b1f] text-[#6a3b1f]'
                        : 'bg-[#ffffff] border border-[#d4dfd7] text-[#6a3b1f] hover:bg-[#fbf0e9]'
                    }`}
                  >
                    Reject
                  </button>
                </div>
              </div>
            </div>
          );
        })}

        {sectionAbstentions.map((ab, idx) => (
          <div
            key={`${section}-ab-${idx}`}
            className="p-4 rounded-[9px] bg-[#edf3ee] border border-[#d4dfd7] flex flex-col gap-2"
          >
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <strong className="text-[14px] font-semibold text-[#173c39]">
                {ab.title}
              </strong>
              <span className="px-2 py-0.5 rounded-[4px] bg-[#ffffff] border border-[#d4dfd7] text-[11px] text-[#5b6e68]">
                Insufficient supported information
              </span>
            </div>
            <p className="text-[14px] text-[#273f3c]">{ab.reason}</p>
            {notAskedPhrases(ab.title+'; '+ab.reason+'; '+ab.missingInformation,patientMessages.map(m=>m.content).join(' ')).map(p=><span key={p} className="block text-[12px] text-[#815c35]">{p} <span className="px-2 rounded-[4px] bg-[#f3eadc]">not asked</span></span>)}
            <p className="text-[13px] text-[#5b6e68]">
              <strong>Missing / to verify: </strong>
              {ab.missingInformation}
            </p>
            {ab.referenceIds.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {ab.referenceIds.map((rid) => (
                  <button
                    key={rid}
                    type="button"
                    onClick={() => openReferenceSource(rid)}
                    className="min-h-[44px] px-3 rounded-[4px] bg-[#ffffff] border border-[#d4dfd7] text-[#173c39] text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>Reference: {referencesMap[rid]?.code ?? rid}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
      </section>
    );
  };

  return (
    <main
      id="main-workspace"
      className="max-w-[1664px] mx-auto px-4 min-[381px]:px-5 md:px-8 py-5 md:py-6"
    >
      {/* 3-Column Desktop / 2-Column Tablet / Drilldown Mobile Layout */}
      <div className="flex flex-col md:grid md:grid-cols-[200px_1fr] xl:grid-cols-[224px_208px_1fr] gap-6 items-start">
        {/* LEFT COLUMN(S): On Tablet (md to <xl), Patients + Sessions stack in column 1; on Desktop (xl), separate columns */}
        <div
          className={`w-full md:flex md:flex-col md:gap-5 xl:contents ${
            mobileStage === 'workspace' ? 'hidden md:flex' : ''
          }`}
        >
          {/* COLUMN 1: ASSIGNED PATIENTS */}
          <aside
            aria-label="Assigned patients"
            className={`w-full bg-[#ffffff] border border-[#d4dfd7] rounded-[12px] p-3.5 flex flex-col gap-3 md:max-h-[280px] md:overflow-y-auto xl:max-h-none ${
              mobileStage === 'sessions' ? 'hidden md:flex' : 'flex'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-[1.5px] text-[#5b6e68]">
                Patients ({patients.length})
              </span>
            </div>

            <div className="relative">
              <label htmlFor="clinician-search-patients" className="sr-only">
                Search patients
              </label>
              <Search
                className="w-4 h-4 text-[#5b6e68] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="clinician-search-patients"
                type="search"
                value={patientSearch}
                onChange={(e) => setPatientSearch(e.target.value)}
                placeholder="Search patients..."
                className="w-full min-h-[44px] pl-9 pr-3 rounded-[6px] bg-[#fcfcf8] border border-[#91a198] text-[#173c39] text-[14px] placeholder:text-[#5b6e68]"
              />
            </div>

            {patientsError ? (
              <div
                role="alert"
                className="p-3 rounded-[6px] bg-[#fbf0e9] text-[#6a3b1f] text-[13px]"
              >
                {patientsError}
              </div>
            ) : patientsLoading && patients.length === 0 ? (
              <div className="p-3 text-[13px] text-[#5b6e68]">
                Loading patients…
              </div>
            ) : patients.length === 0 ? (
              <div className="p-3 text-[13px] text-[#5b6e68]">
                No assigned patients match.
              </div>
            ) : (
              <div className="flex flex-col divide-y divide-[#d4dfd7]">
                {patients.map((p) => {
                  const selected = p.id === selectedPatientId;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() =>
                        guardNavigation(() => {
                          setSelectedPatientId(p.id);
                          setSessionsPage(1);
                          setMobileStage('sessions');
                        })
                      }
                      className={`w-full min-h-[48px] px-2.5 py-2.5 text-left flex items-center gap-2.5 transition-colors duration-150 ease cursor-pointer ${
                        selected
                          ? 'bg-[#ffffff] rounded-[6px] shadow-[inset_3px_0_0_#173c39] text-[#173c39]'
                          : 'bg-[#f6f8f5] hover:bg-[#f5f8f3] text-[#273f3c]'
                      }`}
                    >
                      <span className="w-[34px] h-[34px] rounded-full bg-[#e4f0e9] text-[#173c39] text-[12px] font-semibold flex items-center justify-center shrink-0">
                        {p.initials}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-[14px] font-semibold truncate">
                          {p.name}
                        </div>
                        <div className="text-[12px] text-[#5b6e68] tabular-nums truncate">
                          {p.ageSexLabel} ·{' '}
                          {p.needsReviewCount > 0
                            ? `${p.needsReviewCount} to review`
                            : `${p.submittedCount} reviewed`}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </aside>

          {/* COLUMN 2: SUBMITTED SESSIONS */}
          <aside
            aria-label="Submitted sessions"
            className={`w-full bg-[#ffffff] border border-[#d4dfd7] rounded-[12px] p-3.5 flex flex-col justify-between gap-3 ${
              mobileStage === 'patients' ? 'hidden md:flex' : 'flex'
            }`}
          >
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2 md:hidden">
                <button
                  type="button"
                  onClick={() => setMobileStage('patients')}
                  className="min-h-[44px] px-2 -ml-2 text-[#173c39] font-semibold text-[14px] inline-flex items-center gap-1 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back to Patients</span>
                </button>
              </div>

              <span className="text-[11px] font-semibold uppercase tracking-[1.5px] text-[#5b6e68]">
                Submitted sessions
              </span>

              {sessionsLoading && sessions.length === 0 ? (
                <div className="p-3 text-[13px] text-[#5b6e68]">
                  Loading sessions…
                </div>
              ) : sessions.length === 0 ? (
                <div className="p-3 text-[13px] text-[#5b6e68]">
                  No submitted sessions yet.
                </div>
              ) : (
                <div className="flex flex-col divide-y divide-[#d4dfd7]">
                  {sessions.map((listed) => {
                    const s =
                      listed.id === sessionDetail?.id
                        ? {
                            ...listed,
                            reviewState: sessionDetail.reviewState,
                            revision: sessionDetail.revision,
                          }
                        : listed;
                    const selected = s.id === selectedSessionId;
                    const badgeStyle =
                      s.reviewState === 'reviewed'
                        ? 'bg-[#e7f0e5] text-[#3e6955]'
                        : s.reviewState === 'failed'
                          ? 'bg-[#fbf0e9] text-[#6a3b1f]'
                          : 'bg-[#f3eadc] text-[#815c35]';
                    const badgeText =
                      s.reviewState === 'reviewed'
                        ? 'Reviewed'
                        : s.reviewState === 'processing'
                          ? 'Preparing'
                          : s.reviewState === 'failed'
                            ? 'Unavailable'
                            : 'Needs review';

                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() =>
                          guardNavigation(() => {
                            setSelectedSessionId(s.id);
                            setMobileStage('workspace');
                          })
                        }
                        className={`w-full min-h-[48px] px-2.5 py-2.5 text-left flex flex-col gap-1 transition-colors duration-150 ease cursor-pointer ${
                          selected
                            ? 'bg-[#ffffff] rounded-[6px] shadow-[inset_3px_0_0_#173c39] text-[#173c39]'
                            : 'bg-[#f6f8f5] hover:bg-[#f5f8f3] text-[#273f3c]'
                        }`}
                      >
                        <div className="text-[14px] font-semibold leading-snug line-clamp-2">
                          {s.title}
                        </div>
                        <div className="text-[12px] text-[#5b6e68] tabular-nums">
                          {formatLocalDate(s.submittedAt)} · Rev {s.revision}
                        </div>
                        <div>
                          <span
                            className={`inline-block px-2 py-0.5 rounded-[4px] text-[11px] font-medium ${badgeStyle}`}
                          >
                            {badgeText}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="pt-2 border-t border-[#d4dfd7] flex items-center justify-between gap-1 text-[12px] text-[#5b6e68]">
              <button
                type="button"
                disabled={sessionsPage <= 1}
                onClick={() => setSessionsPage((p) => Math.max(1, p - 1))}
                className="min-h-[44px] px-2 rounded-[6px] hover:bg-[#f5f8f3] text-[#173c39] font-semibold inline-flex items-center gap-0.5 disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Prev</span>
              </button>
              <span className="tabular-nums">
                {sessionsPage}/{sessionsTotalPages}
              </span>
              <button
                type="button"
                disabled={sessionsPage >= sessionsTotalPages}
                onClick={() =>
                  setSessionsPage((p) => Math.min(sessionsTotalPages, p + 1))
                }
                className="min-h-[44px] px-2 rounded-[6px] hover:bg-[#f5f8f3] text-[#173c39] font-semibold inline-flex items-center gap-0.5 disabled:opacity-40 cursor-pointer"
              >
                <span>Next</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </aside>
        </div>

        {/* COLUMN 3: CLINICIAN WORKSPACE */}
        <section
          aria-label="Clinical workspace"
          className={`w-full min-w-0 flex flex-col gap-5 ${
            mobileStage !== 'workspace' ? 'hidden md:flex' : 'flex'
          }`}
        >
          {detailLoading && !sessionDetail ? (
            <div className="bg-[#ffffff] border border-[#d4dfd7] rounded-[12px] p-8 text-[15px] text-[#5b6e68]">
              Loading consultation record…
            </div>
          ) : detailError ? (
            <div
              role="alert"
              className="bg-[#fbf0e9] border border-[#d4dfd7] rounded-[12px] p-6 text-[14px] text-[#6a3b1f]"
            >
              {detailError}
            </div>
          ) : !sessionDetail || !patientProfile ? (
            <div className="bg-[#ffffff] border border-[#d4dfd7] rounded-[12px] p-8 text-[15px] text-[#5b6e68]">
              Select an assigned patient and submitted session to review.
            </div>
          ) : (
            <>
              {/* Mobile back button */}
              <div className="md:hidden">
                <button
                  type="button"
                  onClick={() =>
                    guardNavigation(() => setMobileStage('sessions'))
                  }
                  className="min-h-[44px] px-3 rounded-[6px] border border-[#d4dfd7] bg-[#ffffff] text-[#173c39] text-[14px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back to Sessions</span>
                </button>
              </div>

              {/* Persistent Patient & Session Context Banner */}
              <div className="bg-[#ffffff] border border-[#d4dfd7] rounded-[12px] p-4 md:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                  <span className="w-11 h-11 rounded-full bg-[#e4f0e9] text-[#173c39] text-[15px] font-semibold flex items-center justify-center shrink-0">
                    {patientProfile.initials}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h1 className="text-[24px] lg:text-[26px] font-medium tracking-[-0.4px] text-[#173c39]">
                        {patientProfile.name}
                      </h1>
                      <span className="text-[13px] text-[#5b6e68] tabular-nums">
                        {patientProfile.ageSexLabel} ·{' '}
                        {patientProfile.nhsDisplayId}
                      </span>
                    </div>
                    <div className="mt-0.5 text-[13px] text-[#5b6e68] flex flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums">
                      <span className="font-semibold text-[#273f3c]">
                        {sessionDetail.title}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {formatLocalDateTime(sessionDetail.submittedAt)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Rev {sessionDetail.revision}</span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 shrink-0">
                  <span
                    className={`px-2.5 py-1 rounded-[4px] text-[12px] font-medium ${
                      sessionDetail.reviewState === 'reviewed'
                        ? 'bg-[#e7f0e5] text-[#3e6955]'
                        : sessionDetail.reviewState === 'failed'
                          ? 'bg-[#fbf0e9] text-[#6a3b1f]'
                          : 'bg-[#f3eadc] text-[#815c35]'
                    }`}
                  >
                    {sessionDetail.reviewState === 'reviewed'
                      ? `Reviewed · ${sessionDetail.reviewedBy ?? user.name}`
                      : sessionDetail.reviewState === 'processing'
                        ? 'Preparing summary'
                        : sessionDetail.reviewState === 'failed'
                          ? 'Recommendations unavailable'
                          : `Needs review (${unresolvedCount} pending)`}
                  </span>

                  <button
                    type="button"
                    disabled={
                      !canMarkReviewed ||
                      sessionDetail.reviewState === 'reviewed'
                    }
                    onClick={handleMarkReviewed}
                    title={
                      hasUnsavedChanges
                        ? 'Save or cancel pending summary/note edits first'
                        : unresolvedCount > 0
                          ? 'Review all AI suggestions first'
                          : 'Mark session reviewed'
                    }
                    className="min-h-[48px] px-5 rounded-[6px] bg-[#173c39] hover:bg-[#31584b] text-[#ffffff] text-[14px] font-semibold inline-flex items-center gap-2 transition-colors duration-150 ease cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>
                      {sessionDetail.reviewState === 'reviewed'
                        ? 'Reviewed'
                        : 'Mark reviewed'}
                    </span>
                  </button>
                </div>
              </div>

              {actionError && (
                <div
                  role="alert"
                  className="p-3.5 rounded-[6px] bg-[#fbf0e9] text-[#6a3b1f] border border-[#d4dfd7] text-[14px]"
                >
                  {actionError}
                </div>
              )}

              {/* Workspace Destination Navigation (aria-pressed buttons per DESIGN.md) */}
              <nav
                aria-label="Clinician workspace views"
                className="bg-[#ffffff] border border-[#d4dfd7] rounded-[12px] p-1.5 flex items-center gap-1.5 overflow-x-auto"
              >
                {(
                  [
                    ['conversation', 'Conversation'],
                    ['summary', 'Summary'],
                    ['support', `Clinical support (${suggestions.length})`],
                    ['notes', 'Notes'],
                    ['profile', `Profile (${confirmedFacts.length})`],
                  ] as [WorkspaceTab, string][]
                ).map(([tabKey, label]) => {
                  const pressed = activeTab === tabKey;
                  return (
                    <button
                      key={tabKey}
                      type="button"
                      aria-pressed={pressed}
                      onClick={() => setActiveTab(tabKey)}
                      className={`min-h-[44px] px-4 rounded-[6px] text-[14px] font-semibold whitespace-nowrap shrink-0 transition-colors duration-150 ease cursor-pointer ${
                        pressed
                          ? 'bg-[#173c39] text-[#ffffff]'
                          : 'bg-transparent text-[#273f3c] hover:bg-[#f5f8f3]'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </nav>

              {/* TAB 1: CONVERSATION */}
              {activeTab === 'conversation' && (
                <div className="bg-[#ffffff] border border-[#d4dfd7] rounded-[12px] p-5 md:p-6 flex flex-col gap-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#d4dfd7]">
                    <h2 className="text-[19px] font-bold text-[#173c39]">
                      Submitted patient conversation
                    </h2>
                    <span className="text-[12px] text-[#5b6e68] tabular-nums">
                      Immutable record · {sessionDetail.messages.length}{' '}
                      messages
                    </span>
                  </div>

                  <div className="flex flex-col gap-4">
                    {sessionDetail.messages.map((msg) => {
                      const isPatient = msg.sender === 'patient';
                      return (
                        <div
                          key={msg.id}
                          className={`flex flex-col ${
                            isPatient
                              ? 'items-end self-end max-w-[94%] md:max-w-[82%]'
                              : 'items-start self-start max-w-[94%] md:max-w-[82%]'
                          }`}
                        >
                          <div className="flex items-center gap-2 mb-1 px-1 text-[11px] text-[#5b6e68]">
                            <span className="font-semibold text-[#273f3c]">
                              {isPatient
                                ? patientProfile.name
                                : 'Care-AI Assistant'}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">
                              Turn #{msg.turnNumber} ·{' '}
                              {formatLocalTime(msg.createdAt)}
                            </span>
                          </div>
                          <div
                            className={`p-4 rounded-[12px] text-[16px] leading-[1.6] ${
                              isPatient
                                ? 'bg-[#173c39] text-[#ffffff]'
                                : 'bg-[#f6f8f5] border border-[#d4dfd7] text-[#273f3c]'
                            }`}
                          >
                            {isPatient ? (
                              <p className="whitespace-pre-wrap">
                                {msg.content}
                              </p>
                            ) : (
                              <div className="prose prose-sm max-w-none text-[#273f3c]">
                                <Markdown>{msg.content}</Markdown>
                              </div>
                            )}
                            {isPatient && msg.originalContent && (
                              <details className="mt-2.5 pt-2 border-t border-[#31584b] text-[12px] text-[#d3e3d7]">
                                <summary className="cursor-pointer font-semibold">
                                  Original wording before patient review edit
                                </summary>
                                <p className="mt-1 whitespace-pre-wrap">
                                  {msg.originalContent}
                                </p>
                              </details>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* TAB 2: SUMMARY */}
              {activeTab === 'summary' && (
                <div className="bg-[#ffffff] border border-[#d4dfd7] rounded-[12px] p-5 md:p-6 flex flex-col gap-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#d4dfd7]">
                    <div>
                      <h2 className="text-[19px] font-bold text-[#173c39]">
                        Clinical intake summary
                      </h2>
                      {latestSummary && (
                        <p className="text-[12px] text-[#5b6e68] tabular-nums mt-0.5">
                          Revision {latestSummary.revisionNumber} ·{' '}
                          {latestSummary.authorName} ·{' '}
                          {formatLocalDateTime(latestSummary.createdAt)}
                        </p>
                      )}
                    </div>
                    {!editingSummary && latestSummary && (
                      <button
                        type="button"
                        onClick={() => {
                          setSummaryDraft(latestSummary.narrative);
                          setEditingSummary(true);
                        }}
                        className="min-h-[44px] px-4 rounded-[6px] border border-[#d4dfd7] bg-[#ffffff] hover:bg-[#f5f8f3] text-[#173c39] text-[14px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Edit3 className="w-4 h-4" />
                        <span>Edit summary</span>
                      </button>
                    )}
                  </div>

                  {sessionDetail.reviewState === 'processing' &&
                  !latestSummary ? (
                    <div
                      role="status"
                      className="p-4 rounded-[9px] bg-[#f6f8f5] text-[14px] text-[#5b6e68]"
                    >
                      Preparing summary and clinical support…
                    </div>
                  ) : sessionDetail.reviewState === 'failed' &&
                    !latestSummary ? (
                    <div className="p-4 rounded-[9px] bg-[#fbf0e9] text-[#6a3b1f] flex flex-wrap items-center justify-between gap-3">
                      <span>
                        {sessionDetail.activeJob?.errorMessage ??
                          'Summary unavailable.'}
                      </span>
                      <button
                        type="button"
                        onClick={handleRetryGeneration}
                        className="min-h-[44px] px-4 rounded-[6px] bg-[#173c39] text-[#ffffff] text-[13px] font-semibold cursor-pointer"
                      >
                        Try again
                      </button>
                    </div>
                  ) : sessionDetail.clinicalSupport?.validationState === 'source-fallback' ? (
                    <section className="flex flex-col gap-3"><h3 className="text-[19px] font-bold text-[#173c39]">Original patient messages (not summarised)</h3><p className="text-[13px] text-[#815c35]">Validation failed: {sessionDetail.clinicalSupport.protocolVersion.replace('validation-failed:','').replaceAll(':',' · ')}</p>{patientMessages.map(m=><article key={m.id} className="p-4 rounded-[9px] bg-[#f6f8f5] border border-[#d4dfd7]"><p>Turn #{m.turnNumber}: {m.content.split('[Patient corrections during review')[0]}</p>{containsAssistantInstructions(m.content)&&<p className="text-[12px] text-[#815c35]">Contains instructions to the assistant; not treated as clinical facts.</p>}</article>)}<label><input type="checkbox" checked={originalMessagesReviewed} onChange={e=>setOriginalMessagesReviewed(e.target.checked)}/> I have reviewed the original messages</label></section>
                  ) : latestSummary ? (
                    <>
                      {editingSummary ? (
                        <div className="flex flex-col gap-3">
                          <label
                            htmlFor="clinician-summary-editor"
                            className="text-[14px] font-semibold text-[#173c39]"
                          >
                            Edit clinician summary narrative (creates a new
                            revision and requires re-review)
                          </label>
                          <textarea
                            id="clinician-summary-editor"
                            rows={6}
                            value={summaryDraft}
                            onChange={(e) => setSummaryDraft(e.target.value)}
                            className="w-full p-3.5 rounded-[6px] bg-[#fcfcf8] border border-[#91a198] text-[#173c39] text-[16px] leading-[1.6]"
                          />
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingSummary(false)}
                              className="min-h-[44px] px-4 rounded-[6px] border border-[#d4dfd7] bg-[#ffffff] text-[#273f3c] text-[14px] font-semibold cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              disabled={savingSummary}
                              onClick={handleSaveSummary}
                              className="min-h-[44px] px-5 rounded-[6px] bg-[#173c39] hover:bg-[#31584b] text-[#ffffff] text-[14px] font-semibold cursor-pointer"
                            >
                              {savingSummary
                                ? 'Saving…'
                                : 'Save summary revision'}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <p className="text-[16px] leading-[1.65] text-[#273f3c]">
                          {latestSummary.narrative}{notAskedPhrases(latestSummary.narrative,patientMessages.map(m=>m.content).join(' ')).map(p=><span key={p} className="block text-[12px] text-[#815c35]">{p} <span className="px-2 rounded-[4px] bg-[#f3eadc]">not asked</span></span>)}
                        </p>
                      )}

                      {originalAiSummary &&
                        latestSummary.authorRole === 'clinician' && (
                          <details className="p-4 rounded-[9px] bg-[#f6f8f5] border border-[#d4dfd7]">
                            <summary className="min-h-[44px] flex items-center text-[14px] font-semibold text-[#173c39] cursor-pointer">
                              View original AI summary draft (Revision 1)
                            </summary>
                            <p className="mt-2 text-[14px] leading-[1.6] text-[#5b6e68]">
                              {originalAiSummary.narrative}
                            </p>
                          </details>
                        )}

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                        {latestSummary.groups.map((g) => (
                          <div
                            key={g.id}
                            className="p-4 rounded-[9px] bg-[#f6f8f5] border border-[#d4dfd7] flex flex-col justify-between gap-3"
                          >
                            <div>
                              <div className="text-[12px] font-semibold uppercase tracking-[1.2px] text-[#5b6e68]">
                                {g.group}
                              </div>
                              <p className="mt-1.5 text-[14px] leading-[1.6] text-[#273f3c]">
                                {g.statement}{notAskedPhrases(g.statement,patientMessages.map(m=>m.content).join(' ')).map(p=><span key={p} className="block text-[12px] text-[#815c35]">{p} <span className="px-2 rounded-[4px] bg-[#f3eadc]">not asked</span></span>)}
                              </p>
                            </div>
                            <div className="flex flex-wrap gap-2">
                              {g.sourceMessageIds.map((mid) => {
                                const msg = sessionDetail.messages.find(
                                  (m) => m.id === mid,
                                );
                                return (
                                  <button
                                    key={mid}
                                    type="button"
                                    onClick={() => openPatientSource(mid)}
                                    className="min-h-[44px] px-3 rounded-[4px] bg-[#e4f0e9] hover:bg-[#d4dfd7] text-[#173c39] text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                                  >
                                    <MessageSquare className="w-3.5 h-3.5" />
                                    <span>
                                      Patient source
                                      {msg ? ` · Msg #${msg.turnNumber}` : ''}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                      <section aria-label="Information gaps" className="p-4 rounded-[9px] bg-[#f6f8f5] border border-[#d4dfd7]">
                        <h3 className="text-[16px] font-bold text-[#173c39]">Keep these gaps in view</h3>
                        <p className="mt-1 text-[13px] text-[#5b6e68]">Missing from a generated summary does not mean absent in the patient. Check the original account before confirming a negative.</p>
                        <ul className="mt-2 list-disc pl-5 text-[14px] text-[#273f3c] space-y-2">
                          {summaryGaps(latestSummary.groups).map((category)=><li key={category}>{category}: not separately recorded in this summary. Check the conversation and clarify if needed.</li>)}
                          {Array.from(new Set((sessionDetail.clinicalSupport?.abstentions ?? []).map((a)=>a.missingInformation).filter(Boolean))).map((gap)=><li key={gap}>{gap}</li>)}
                          {!summaryGaps(latestSummary.groups).length && !(sessionDetail.clinicalSupport?.abstentions.length) && <li>All six categories are represented. Verify uncertainty, examination findings and any unanswered questions with the patient.</li>}
                        </ul>
                      </section>
                      <section aria-label="Earlier confirmed history" className="p-4 rounded-[9px] bg-[#f6f8f5] border border-[#d4dfd7]">
                        <h3 className="text-[16px] font-bold text-[#173c39]">Earlier confirmed history</h3>
                        <p className="mt-1 text-[13px] text-[#5b6e68]">Separate from this visit's patient account. Check what has changed; stopped or resolved items are not current medicines or conditions.</p>
                        {confirmedFacts.length ? confirmedFacts.map((fact)=><div key={fact.id} className="mt-3 border-t border-[#d4dfd7] pt-3">
                          <p className="text-[14px] text-[#273f3c]">{fact.category}: {fact.value} · {fact.status}</p>
                          <p className="text-[12px] text-[#5b6e68]">{fact.sourceSessionLabel} · {formatLocalDate(fact.sourceDate)} · {fact.confirmedBy} ({fact.confirmerName})</p>
                          <button type="button" onClick={()=>setActiveTab('profile')} className="min-h-[44px] text-[13px] font-semibold text-[#173c39] cursor-pointer">View confirmed history and sources</button>
                        </div>) : <p className="mt-2 text-[14px] text-[#5b6e68]">No earlier confirmed history is recorded. This does not establish that the patient has no medical history.</p>}
                      </section>
                      <ReviewHistory session={sessionDetail} />
                    </>
                  ) : null}
                </div>
              )}

              {/* TAB 3: CLINICAL SUPPORT (4 Sections + Split Evidence Drawer on xl) */}
              {activeTab === 'support' && (
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                  <div className="xl:col-span-7 flex flex-col gap-5">
                    {sessionDetail.clinicalSupport?.validationState ===
                      'source-fallback' && (
                      <p role="status" className="text-[14px] text-[#815c35]">
                        AI claims were discarded because their sources could not
                        be validated. The summary shows patient wording; review
                        the conversation or refresh clinical support.
                      </p>
                    )}
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="text-[13px] text-[#5b6e68]">
                        Review suggestions against the intake and reference
                        passages.
                      </p>
                      <button
                        type="button"
                        disabled={
                          sessionDetail.reviewState === 'processing' ||
                          hasUnsavedChanges
                        }
                        onClick={handleRetryGeneration}
                        className="min-h-[44px] px-4 rounded-[6px] border border-[#d4dfd7] bg-[#ffffff] text-[#173c39] font-semibold text-[13px] cursor-pointer disabled:opacity-45"
                      >
                        {sessionDetail.reviewState === 'processing'
                          ? 'Generating…'
                          : 'Refresh clinical support'}
                      </button>
                    </div>
                    {(sessionDetail.clinicalSupportHistory?.length ?? 0) >
                      0 && (
                      <details className="text-[13px] text-[#5b6e68]">
                        <summary className="min-h-[44px] flex items-center cursor-pointer">
                          Previous clinical support (
                          {sessionDetail.clinicalSupportHistory!.length})
                        </summary>
                        {sessionDetail.clinicalSupportHistory!.map(
                          (output, index) => (
                            <div
                              key={index}
                              className="p-3 border border-[#d4dfd7] rounded-[6px] my-2"
                            >
                              <p>
                                {formatLocalDateTime(output.generatedAt)} ·
                                Archived review
                              </p>
                              {output.suggestions.map((item) => (
                                <p key={item.id}>
                                  {item.title} · {item.decision}
                                </p>
                              ))}
                            </div>
                          ),
                        )}
                      </details>
                    )}

                    {sessionDetail.reviewState === 'processing' &&
                      !sessionDetail.clinicalSupport && (
                        <div
                          role="status"
                          className="bg-[#ffffff] border border-[#d4dfd7] rounded-[12px] p-6 text-[15px] text-[#5b6e68]"
                        >
                          Preparing summary and clinical support suggestions…
                        </div>
                      )}

                    {sessionDetail.reviewState === 'failed' &&
                      !sessionDetail.clinicalSupport && (
                        <div
                          role="alert"
                          className="bg-[#fbf0e9] border border-[#d4dfd7] rounded-[12px] p-6 flex flex-wrap items-center justify-between gap-4 text-[#6a3b1f]"
                        >
                          <div>
                            <div className="font-semibold">
                              Recommendations unavailable
                            </div>
                            <p className="text-[14px] mt-1">
                              {sessionDetail.activeJob?.errorMessage ??
                                'Unable to generate clinical support right now.'}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={handleRetryGeneration}
                            className="min-h-[44px] px-4 rounded-[6px] bg-[#173c39] text-[#ffffff] text-[14px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <RefreshCw className="w-4 h-4" />
                            <span>Try again</span>
                          </button>
                        </div>
                      )}

                    {sessionDetail.clinicalSupport && (
                      <>
                        {renderSectionItems(
                          'differential',
                          '1. Differential diagnoses',
                        )}
                        {renderSectionItems(
                          'investigations',
                          '2. Suggested investigations',
                        )}
                        {renderSectionItems(
                          'medications',
                          '3. Medication considerations',
                        )}

                        {renderSectionItems('urgency', '4. Urgency assessment')}
                      </>
                    )}
                  </div>

                  {/* Persistent Desktop Evidence Panel (>=1280px xl) */}
                  <aside
                    aria-label="Evidence inspector"
                    className="hidden xl:flex xl:col-span-5 sticky top-24 bg-[#e4f0e9] border border-[#d4dfd7] rounded-[12px] p-5 flex-col gap-4 max-h-[calc(100dvh-130px)] overflow-y-auto"
                  >
                    <div className="flex items-center justify-between pb-3 border-b border-[#d4dfd7]">
                      <h3 className="text-[19px] font-bold text-[#173c39]">
                        Evidence &amp; source inspector
                      </h3>
                      {selectedEvidence && (
                        <button
                          type="button"
                          onClick={() => setSelectedEvidence(null)}
                          className="min-h-[44px] px-3 rounded-[6px] bg-[#ffffff] border border-[#d4dfd7] text-[13px] font-semibold text-[#173c39] cursor-pointer"
                        >
                          Show all sources
                        </button>
                      )}
                    </div>
                    <EvidenceBody
                      evidence={selectedEvidence}
                      allPatientMessages={patientMessages}
                      allReferences={referencesMap}
                      speakerName={patientProfile.name}
                      onSelectEvidence={setSelectedEvidence}
                    />
                  </aside>
                </div>
              )}

              {/* TAB 4: NOTES */}
              {activeTab === 'notes' && (
                <div className="bg-[#ffffff] border border-[#d4dfd7] rounded-[12px] p-5 md:p-6 flex flex-col gap-5 max-w-[880px]">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#d4dfd7]">
                    <div>
                      <h2 className="text-[19px] font-bold text-[#173c39]">
                        Clinician consultation note
                      </h2>
                      <p className="text-[12px] text-[#5b6e68]">
                        Saving a note revision updates the consultation record
                        and requires re-confirmation of review status.
                      </p>
                    </div>
                    {noteDirty && (
                      <span className="px-2 py-0.5 rounded-[4px] bg-[#f3eadc] text-[#815c35] text-[11px] font-medium">
                        Unsaved changes
                      </span>
                    )}
                  </div>

                  <div className="flex flex-col gap-2">
                    <label
                      htmlFor="clinician-note-textarea"
                      className="text-[14px] font-semibold text-[#273f3c]"
                    >
                      Clinical impressions &amp; management plan
                    </label>
                    <textarea
                      id="clinician-note-textarea"
                      rows={10}
                      value={noteDraft}
                      onChange={(e) => setNoteDraft(e.target.value)}
                      placeholder="Enter examination findings, clinical reasoning, and agreed follow-up steps…"
                      className="w-full p-4 rounded-[6px] bg-[#fcfcf8] border border-[#91a198] text-[#173c39] text-[16px] leading-[1.6] resize-y"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div role="status" className="text-[13px] text-[#5b6e68]">
                      {noteFeedback ??
                        (sessionDetail.noteRevisions[0]
                          ? `Last saved ${formatLocalDateTime(sessionDetail.noteRevisions[0].savedAt)} · ${sessionDetail.noteRevisions[0].authorName}`
                          : 'No saved note revisions yet.')}
                    </div>
                    <button
                      type="button"
                      disabled={savingNote || !noteDraft.trim()}
                      onClick={handleSaveNote}
                      className="min-h-[48px] px-5 rounded-[6px] bg-[#173c39] hover:bg-[#31584b] text-[#ffffff] text-[14px] font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-45"
                    >
                      <Save className="w-4 h-4" />
                      <span>{savingNote ? 'Saving…' : 'Save note'}</span>
                    </button>
                  </div>

                  {sessionDetail.noteRevisions.length > 0 && (
                    <details className="pt-4 border-t border-[#d4dfd7]">
                      <summary className="min-h-[44px] flex items-center text-[14px] font-semibold text-[#173c39] cursor-pointer">
                        Note version history (
                        {sessionDetail.noteRevisions.length} revision
                        {sessionDetail.noteRevisions.length === 1 ? '' : 's'})
                      </summary>
                      <div className="mt-3 flex flex-col gap-3">
                        {sessionDetail.noteRevisions.map((nr) => (
                          <div
                            key={nr.id}
                            className="p-4 rounded-[9px] bg-[#f6f8f5] border border-[#d4dfd7] flex flex-col gap-1.5"
                          >
                            <div className="text-[12px] font-semibold text-[#173c39] tabular-nums">
                              Revision {nr.revisionNumber} · {nr.authorName} ·{' '}
                              {formatLocalDateTime(nr.savedAt)}
                            </div>
                            <p className="text-[14px] leading-[1.6] text-[#273f3c] whitespace-pre-wrap">
                              {nr.content}
                            </p>
                          </div>
                        ))}
                      </div>
                    </details>
                  )}
                  <ReviewHistory session={sessionDetail} />
                </div>
              )}

              {/* TAB 5: PROFILE (Confirmed Facts) */}
              {activeTab === 'profile' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  <div className="lg:col-span-7 bg-[#ffffff] border border-[#d4dfd7] rounded-[12px] p-5 md:p-6 flex flex-col gap-4">
                    <div className="pb-3 border-b border-[#d4dfd7]">
                      <h2 className="text-[19px] font-bold text-[#173c39]">
                        Confirmed patient profile facts
                      </h2>
                      <p className="text-[13px] text-[#5b6e68] mt-1">
                        Only explicitly confirmed facts persist into future AI
                        follow-up intakes. Accepting a clinical suggestion never
                        automatically confirms a profile fact.
                      </p>
                    </div>

                    {confirmedFacts.length === 0 ? (
                      <p className="text-[14px] text-[#5b6e68]">
                        No confirmed facts recorded yet.
                      </p>
                    ) : (
                      <div className="flex flex-col gap-3">
                        {confirmedFacts.map((fact) => (
                          <div
                            key={fact.id}
                            className="p-4 rounded-[9px] bg-[#e4f0e9] border border-[#d4dfd7] flex flex-col gap-2"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div>
                                <div className="text-[12px] font-semibold uppercase tracking-[1.2px] text-[#5b6e68]">
                                  {fact.category}
                                </div>
                                <div className="text-[15px] font-semibold text-[#173c39]">
                                  {fact.value}
                                </div>
                              </div>
                              <span
                                className={`px-2 py-0.5 rounded-[4px] text-[11px] font-medium ${
                                  fact.status === 'Active'
                                    ? 'bg-[#e7f0e5] text-[#3e6955]'
                                    : 'bg-[#f3eadc] text-[#815c35]'
                                }`}
                              >
                                {fact.status}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#5b6e68] pt-1 border-t border-[#d4dfd7] tabular-nums">
                              <span>
                                {fact.confirmedBy} ({fact.confirmerName}) ·
                                Source: {fact.sourceSessionLabel} (
                                {formatLocalDate(fact.sourceDate)})
                              </span>
                              {fact.sourceConversationId === sessionDetail.id &&
                                fact.sourceMessageId && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      openPatientSource(fact.sourceMessageId!)
                                    }
                                    className="min-h-[44px] px-3 rounded-[4px] bg-[#ffffff] border border-[#d4dfd7] text-[#173c39] text-[13px] font-semibold cursor-pointer"
                                  >
                                    Patient source
                                  </button>
                                )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <form
                    onSubmit={handleAddConfirmedFact}
                    className="lg:col-span-5 bg-[#ffffff] border border-[#d4dfd7] rounded-[12px] p-5 md:p-6 flex flex-col gap-4"
                  >
                    <h3 className="text-[19px] font-bold text-[#173c39]">
                      Confirm a fact
                    </h3>
                    <label className="flex flex-col gap-1 text-[14px] font-semibold">
                      Update an existing fact
                      <select
                        value={supersedesFactId}
                        onChange={(event) =>
                          setSupersedesFactId(event.target.value)
                        }
                        className="min-h-[44px] px-3 rounded-[6px] bg-[#fcfcf8] border border-[#91a198] text-[14px]"
                      >
                        <option value="">Add a new fact</option>
                        {confirmedFacts
                          .filter((f) => f.category === factCategory)
                          .map((f) => (
                            <option key={f.id} value={f.id}>
                              {f.value} ({f.status})
                            </option>
                          ))}
                      </select>
                    </label>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="flex flex-col gap-1">
                        <label
                          htmlFor="fact-category-select"
                          className="text-[14px] font-semibold text-[#273f3c]"
                        >
                          Category
                        </label>
                        <select
                          id="fact-category-select"
                          value={factCategory}
                          onChange={(e) => (
                            setFactCategory(e.target.value as FactCategory),
                            setSupersedesFactId('')
                          )}
                          className="min-h-[44px] px-3 rounded-[6px] bg-[#fcfcf8] border border-[#91a198] text-[#173c39] text-[14px]"
                        >
                          <option value="Diagnosis">Diagnosis</option>
                          <option value="Medication">Medication</option>
                          <option value="Allergy">Allergy</option>
                          <option value="Lifestyle">Lifestyle</option>
                          <option value="Surgical">Surgical</option>
                        </select>
                      </div>

                      <div className="flex flex-col gap-1">
                        <label
                          htmlFor="fact-status-select"
                          className="text-[14px] font-semibold text-[#273f3c]"
                        >
                          Status
                        </label>
                        <select
                          id="fact-status-select"
                          value={factStatus}
                          onChange={(e) =>
                            setFactStatus(e.target.value as FactStatus)
                          }
                          className="min-h-[44px] px-3 rounded-[6px] bg-[#fcfcf8] border border-[#91a198] text-[#173c39] text-[14px]"
                        >
                          <option value="Active">Active</option>
                          <option value="Stopped">Stopped</option>
                          <option value="Resolved">Resolved</option>
                          <option value="Uncertain">Uncertain</option>
                        </select>
                      </div>
                    </div>

                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor="fact-value-input"
                        className="text-[14px] font-semibold text-[#273f3c]"
                      >
                        Confirmed fact
                      </label>
                      <input
                        id="fact-value-input"
                        type="text"
                        required
                        value={factValue}
                        onChange={(e) => setFactValue(e.target.value)}
                        placeholder="e.g. Omeprazole 20mg daily (4-week trial)"
                        className="min-h-[44px] px-3.5 rounded-[6px] bg-[#fcfcf8] border border-[#91a198] text-[#173c39] text-[14px]"
                      />
                    </div>

                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor="fact-source-select"
                        className="text-[14px] font-semibold text-[#273f3c]"
                      >
                        Patient source message (current session)
                      </label>
                      <select
                        id="fact-source-select"
                        value={factSourceMsgId}
                        onChange={(e) => setFactSourceMsgId(e.target.value)}
                        className="min-h-[44px] px-3 rounded-[6px] bg-[#fcfcf8] border border-[#91a198] text-[#173c39] text-[14px]"
                      >
                        <option value="">
                          Session record ({sessionDetail.caseCode})
                        </option>
                        {patientMessages.map((m) => (
                          <option key={m.id} value={m.id}>
                            Msg #{m.turnNumber}: {m.content.slice(0, 52)}
                            {m.content.length > 52 ? '…' : ''}
                          </option>
                        ))}
                      </select>
                    </div>

                    {factFeedback && (
                      <div
                        role="status"
                        className="p-2.5 rounded-[6px] bg-[#e7f0e5] text-[#3e6955] text-[13px] flex items-center gap-1.5"
                      >
                        <Check className="w-4 h-4" />
                        <span>{factFeedback}</span>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={savingFact || !factValue.trim()}
                      className="min-h-[48px] px-5 rounded-[6px] bg-[#173c39] hover:bg-[#31584b] text-[#ffffff] text-[14px] font-semibold cursor-pointer disabled:opacity-45"
                    >
                      {savingFact ? 'Saving…' : 'Confirm fact to profile'}
                    </button>
                  </form>
                </div>
              )}
            </>
          )}
        </section>
      </div>

      {/* Modal Evidence Drawer (Tablet/Phone & non-Support tabs) */}
      <EvidenceDrawerModal
        evidence={modalEvidence}
        onClose={() => setModalEvidence(null)}
      />

      {/* Edit Suggestion Modal */}
      <dialog
        ref={editSuggestionDialogRef}
        aria-labelledby="edit-suggestion-title"
        onCancel={(e) => {
          e.preventDefault();
          setEditingSuggestion(null);
        }}
        className="m-auto w-[calc(100%-2rem)] max-w-[540px] rounded-[12px] border border-[#d4dfd7] bg-[#ffffff] p-0 text-[#273f3c] shadow-[0_12px_40px_#173c391a]"
      >
        <div className="p-6 flex flex-col gap-4">
          <h3
            id="edit-suggestion-title"
            className="text-[20px] font-medium text-[#173c39]"
          >
            Edit clinical suggestion
          </h3>
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="edit-suggestion-input"
              className="text-[14px] font-semibold text-[#273f3c]"
            >
              Revised wording
            </label>
            <textarea
              id="edit-suggestion-input"
              rows={4}
              value={suggestionEditDraft}
              onChange={(e) => setSuggestionEditDraft(e.target.value)}
              className="w-full p-3 rounded-[6px] bg-[#fcfcf8] border border-[#91a198] text-[#173c39] text-[16px] leading-[1.6]"
            />
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setEditingSuggestion(null)}
              className="min-h-[44px] px-4 rounded-[6px] border border-[#d4dfd7] bg-[#ffffff] text-[#273f3c] text-[14px] font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={savingDecision || !suggestionEditDraft.trim()}
              onClick={() =>
                editingSuggestion &&
                handleDecision(
                  editingSuggestion.id,
                  'edited',
                  suggestionEditDraft.trim(),
                )
              }
              className="min-h-[44px] px-5 rounded-[6px] bg-[#173c39] hover:bg-[#31584b] text-[#ffffff] text-[14px] font-semibold cursor-pointer disabled:opacity-45"
            >
              Save edited decision
            </button>
          </div>
        </div>
      </dialog>

      {/* Unsaved Edits Confirmation Modal */}
      <dialog
        ref={unsavedDialogRef}
        aria-labelledby="unsaved-edits-title"
        onCancel={(e) => {
          e.preventDefault();
          setPendingAction(null);
        }}
        className="m-auto w-[calc(100%-2rem)] max-w-[460px] rounded-[12px] border border-[#d4dfd7] bg-[#ffffff] p-0 text-[#273f3c] shadow-[0_12px_40px_#173c391a]"
      >
        <div className="p-6 flex flex-col gap-4">
          <h3
            id="unsaved-edits-title"
            className="text-[20px] font-medium text-[#173c39]"
          >
            Discard unsaved changes?
          </h3>
          <p className="text-[14px] leading-[1.6] text-[#5b6e68]">
            You have unsaved edits in your clinician note or summary. Leaving
            now will discard those unsaved edits.
          </p>
          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setPendingAction(null)}
              className="min-h-[44px] px-4 rounded-[6px] border border-[#d4dfd7] bg-[#ffffff] text-[#273f3c] text-[14px] font-semibold cursor-pointer"
            >
              Keep editing
            </button>
            <button
              type="button"
              onClick={() => {
                const fn = pendingAction;
                setPendingAction(null);
                setEditingSummary(false);
                setNoteDraft(savedNoteBaseline);
                fn?.();
              }}
              className="min-h-[44px] px-4 rounded-[6px] bg-[#fbf0e9] border border-[#d4dfd7] text-[#6a3b1f] text-[14px] font-semibold cursor-pointer"
            >
              Discard and leave
            </button>
          </div>
        </div>
      </dialog>
    </main>
  );
};
