import { useLanguage } from '../i18n';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import Markdown from 'react-markdown';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  MessageSquarePlus,
  Plus,
  RefreshCw,
  Search,
  Send,
  Trash2,
} from 'lucide-react';
import { apiRequest } from '../api';
import {
  ConfirmedFact,
  formatLocalDate,
  formatLocalDateTime,
  formatLocalTime,
  PatientConversationDetail,
  PatientConversationSummaryItem,
  UserProfile,
} from '../types';
import { PatientReviewView } from './PatientReviewView';
import { CaseShareButton } from './CaseShareButton';

interface PatientWorkspaceProps {
  user: UserProfile;
}

export const PatientWorkspace: React.FC<PatientWorkspaceProps> = ({ user }) => {
  const {language,t:translate}=useLanguage();
  const t=(text:string)=>translate(text);
  const [items, setItems] = useState<PatientConversationSummaryItem[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [searchQuery, setSearchQuery] = useState('');
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);

  const [confirmedFacts, setConfirmedFacts] = useState<ConfirmedFact[]>([]);
  const [assignedClinicianName, setAssignedClinicianName] =
    useState('Dr. Sarah Jenkins');

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [conversation, setConversation] =
    useState<PatientConversationDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  const [mobilePane, setMobilePane] = useState<'list' | 'thread'>('list');
  const [reviewMode, setReviewMode] = useState(false);
  const [reviewFailed, setReviewFailed] = useState(false);
  useEffect(() => { setReviewFailed(false); }, [selectedId]);
  const [preparingReview, setPreparingReview] = useState(false);

  const [composerText, setComposerText] = useState('');
  const [sending, setSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  const [summaryModalOpen, setSummaryModalOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [creatingConv, setCreatingConv] = useState(false);

  const selectedIdRef = useRef<string | null>(selectedId);
  selectedIdRef.current = selectedId;

  const listAbortRef = useRef<AbortController | null>(null);
  const detailAbortRef = useRef<AbortController | null>(null);
  const transcriptRef = useRef<HTMLDivElement>(null);
  const summaryDialogRef = useRef<HTMLDialogElement>(null);
  const deleteDialogRef = useRef<HTMLDialogElement>(null);

  const fetchList = useCallback(
    async (targetPage: number, query: string, preferredId?: string | null) => {
      listAbortRef.current?.abort();
      const controller = new AbortController();
      listAbortRef.current = controller;

      setListLoading(true);
      setListError(null);
      try {
        const params = new URLSearchParams({
          page: String(targetPage),
          limit: '6',
        });
        if (query.trim()) params.set('q', query.trim());

        const res = await apiRequest<{
          items: PatientConversationSummaryItem[];
          page: number;
          totalPages: number;
          confirmedFacts: ConfirmedFact[];
          assignedClinicianName: string;
        }>(`/api/patient/conversations?${params.toString()}`, {
          signal: controller.signal,
        });

        if (controller.signal.aborted || listAbortRef.current !== controller)
          return;
        setItems(res.items);
        setPage(res.page);
        setTotalPages(res.totalPages);
        setConfirmedFacts(res.confirmedFacts);
        setAssignedClinicianName(res.assignedClinicianName);

        if (preferredId !== undefined) {
          setSelectedId(preferredId);
        } else if (res.items.length > 0 && !selectedIdRef.current) {
          setSelectedId(res.items[0].id);
        } else if (res.items.length === 0) {
          setSelectedId(null);
          setConversation(null);
        }
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
        setListError(
          err instanceof Error ? err.message : t("Unable to load conversations."),
        );
      } finally {
        setListLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchList(page, searchQuery);
    }, 120);
    return () => window.clearTimeout(timer);
  }, [page, searchQuery, fetchList]);

  const loadConversation = useCallback(async (id: string, silent = false) => {
    detailAbortRef.current?.abort();
    const controller = new AbortController();
    detailAbortRef.current = controller;

    if (!silent) {
      setDetailLoading(true);
      setDetailError(null);
      setChatError(null);
    }

    try {
      const res = await apiRequest<{
        conversation: PatientConversationDetail;
        confirmedFacts: ConfirmedFact[];
      }>(`/api/patient/conversations/${id}`, {
        signal: controller.signal,
      });
      if (selectedIdRef.current !== id) return;
      setConversation(res.conversation);
      setConfirmedFacts(res.confirmedFacts);
    } catch (err) {
      if ((err as Error).name === 'AbortError') return;
      if (!silent) {
        setDetailError(
          err instanceof Error ? err.message : t("Unable to load conversation."),
        );
      }
    } finally {
      if (!silent) {
        setDetailLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (selectedId) {
      void loadConversation(selectedId);
    }
  }, [selectedId, loadConversation]);

  // Submitted package completion can also update title/review state. Keep the
  // open detail synchronized just like the history list, not only chat replies.
  useEffect(() => {
    if (
      !conversation ||
      conversation.activeJob?.status !== 'pending'
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      void loadConversation(conversation.id, true);
    }, 1200);
    return () => window.clearInterval(timer);
  }, [
    conversation?.id,
    conversation?.activeJob?.status,
    conversation?.activeJob?.type,
    loadConversation,
  ]);

  // Scroll transcript toward newest message when within 400px of bottom
  useEffect(() => {
    const el = transcriptRef.current;
    if (!el || !conversation) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    if (distanceFromBottom <= 400) {
      el.scrollTop = el.scrollHeight;
    }
  }, [conversation?.messages.length]);

  useEffect(() => {
    const d = summaryDialogRef.current;
    if (!d) return;
    if (summaryModalOpen && !d.open) d.showModal();
    else if (!summaryModalOpen && d.open) d.close();
  }, [summaryModalOpen]);

  useEffect(() => {
    const d = deleteDialogRef.current;
    if (!d) return;
    if (deleteDialogOpen && !d.open) d.showModal();
    else if (!deleteDialogOpen && d.open) d.close();
  }, [deleteDialogOpen]);

  const handleSelectConversation = (id: string) => {
    if (id !== selectedId) {
      setComposerText('');
      setReviewMode(false);
      setSelectedId(id);
    }
    setMobilePane('thread');
  };

  const handleStartConversation = async (parentConversationId?: string) => {
    listAbortRef.current?.abort();
    const selectionAtStart = selectedIdRef.current;
    setCreatingConv(true);
    setChatError(null);
    try {
      const res = await apiRequest<{ conversation: PatientConversationDetail }>(
        '/api/patient/conversations',
        {
          method: 'POST',
          body: JSON.stringify(
            parentConversationId ? { parentConversationId } : {},
          ),
        },
      );
      if (selectedIdRef.current !== selectionAtStart) {
        void fetchList(1, searchQuery);
        return;
      }
      setComposerText('');
      setReviewMode(false);
      setConversation(res.conversation);
      setSelectedId(res.conversation.id);
      setMobilePane('thread');
      await fetchList(1, searchQuery, res.conversation.id);
    } catch (err) {
      setChatError(
        err instanceof Error ? err.message : t("Unable to start conversation."),
      );
    } finally {
      setCreatingConv(false);
    }
  };

  const handleSendMessage = async () => {
    if (!conversation || sending || conversation.status === 'submitted') return;
    const trimmed = composerText.trim();
    if (!trimmed) return;

    setSending(true);
    setChatError(null);
    const clientRequestId = `req-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    try {
      const res = await apiRequest<{ conversation: PatientConversationDetail }>(
        `/api/patient/conversations/${conversation.id}/messages`,
        {
          method: 'POST',
          body: JSON.stringify({ content: trimmed, clientRequestId }),
        },
      );
      if (selectedIdRef.current !== res.conversation.id) return;
      setComposerText('');
      setConversation(res.conversation);
      void fetchList(page, searchQuery, res.conversation.id);
      window.requestAnimationFrame(() => {
        if (transcriptRef.current) {
          transcriptRef.current.scrollTop = transcriptRef.current.scrollHeight;
        }
      });
    } catch (err) {
      if (selectedIdRef.current !== conversation.id) return;
      setChatError(
        err instanceof Error ? err.message : t("Reply failed · retry reply"),
      );
      // Reload conversation to surface the saved patient message + failed job state
      await loadConversation(conversation.id);
    } finally {
      setSending(false);
    }
  };

  const handleRetryReply = async () => {
    if (!conversation || sending) return;
    setSending(true);
    setChatError(null);
    try {
      const res = await apiRequest<{ conversation: PatientConversationDetail }>(
        `/api/patient/conversations/${conversation.id}/retry-reply`,
        { method: 'POST', body: JSON.stringify({}) },
      );
      if (selectedIdRef.current !== res.conversation.id) return;
      setConversation(res.conversation);
      void fetchList(page, searchQuery, res.conversation.id);
    } catch (err) {
      if (selectedIdRef.current !== conversation.id) return;
      setChatError(
        err instanceof Error ? err.message : t("Reply failed · retry reply"),
      );
      await loadConversation(conversation.id);
    } finally {
      setSending(false);
    }
  };

  const handleOpenReview = async () => {
    if (!conversation) return;
    setPreparingReview(true);
    setReviewFailed(false);
    setChatError(null);
    try {
      const res = await apiRequest<{ conversation: PatientConversationDetail }>(
        `/api/patient/conversations/${conversation.id}/prepare-review`,
        { method: 'POST', body: JSON.stringify({}) },
      );
      if (selectedIdRef.current !== res.conversation.id) return;
      setConversation(res.conversation);
      setReviewMode(true);
    } catch (err) {
      if (selectedIdRef.current !== conversation.id) return;
      setChatError(
        err instanceof Error
          ? `${t("Review extraction failed. Your conversation is saved.")} ${err.message}`
          : t("Unable to prepare structured review."),
      );
      setReviewFailed(true);
      setReviewMode(false);
    } finally {
      setPreparingReview(false);
    }
  };

  const handleDeleteDraft = async () => {
    if (!conversation || conversation.status !== 'draft') return;
    try {
      await apiRequest(`/api/patient/conversations/${conversation.id}`, {
        method: 'DELETE',
      });
      setDeleteDialogOpen(false);
      setConversation(null);
      setSelectedId(null);
      setMobilePane('list');
      await fetchList(1, searchQuery, null);
    } catch (err) {
      setDeleteDialogOpen(false);
      setChatError(
        err instanceof Error ? err.message : t("Unable to delete draft."),
      );
    }
  };

  const activeFacts = confirmedFacts.filter((f) => f.status === 'Active');
  const patientHasSpoken = Boolean(
    conversation?.messages.some((m) => m.sender === 'patient'),
  );
  const pendingChatReply =
    conversation?.activeJob?.type === 'chat_reply' &&
    conversation?.activeJob?.status === 'pending';
  const lastMessage =
    conversation && conversation.messages.length > 0
      ? conversation.messages[conversation.messages.length - 1]
      : null;
  const pendingFailedReply =
    (conversation?.activeJob?.type === 'chat_reply' &&
      conversation?.activeJob?.status === 'failed') ||
    (!pendingChatReply &&
      conversation?.status === 'draft' &&
      lastMessage?.sender === 'patient');

  if (reviewMode && conversation) {
    return (
      <main
        id="main-workspace"
        className="max-w-[1664px] mx-auto px-4 md:px-8 py-6"
      >
        <PatientReviewView
          conversation={conversation}
          assignedClinicianName={assignedClinicianName}
          onConversationUpdated={(updated) => {
            if (selectedIdRef.current !== updated.id) return;
            setConversation(updated);
            void fetchList(page, searchQuery, updated.id);
          }}
          onBackToChat={() => setReviewMode(false)}
          onSubmittedDone={() => {
            setReviewMode(false);
            void fetchList(1, searchQuery, conversation.id);
          }}
        />
      </main>
    );
  }

  return (
    <main
      id="main-workspace"
      className="max-w-[1664px] mx-auto px-4 min-[381px]:px-5 md:px-8 py-5 md:py-6"
    >
      <div className="flex flex-col md:flex-row gap-6 lg:gap-[36px] items-start">
        {/* HISTORY SIDEBAR */}
        <aside
          aria-label={t("Conversation history")}
          className={`w-full md:w-[230px] lg:w-[260px] shrink-0 flex flex-col gap-4 ${
            mobilePane === 'thread' ? 'hidden md:flex' : 'flex'
          }`}
        >
          <button
            type="button"
            disabled={creatingConv}
            onClick={() => handleStartConversation()}
            className="w-full min-h-[48px] px-4 rounded-[6px] bg-[#173c39] hover:bg-[#31584b] text-[#ffffff] text-[14px] font-semibold inline-flex items-center justify-center gap-2 transition-colors duration-150 ease cursor-pointer disabled:opacity-60"
          >
            <Plus className="w-4 h-4" />
            <span>{creatingConv ? t("Starting…") : t("Start conversation")}</span>
          </button>

          {chatError && (
            <div
              role="alert"
              className="p-3 rounded-[6px] bg-[#fbf0e9] text-[#6a3b1f] border border-[#d4dfd7] text-[13px]"
            >
              {chatError}
            </div>
          )}

          <div className="relative w-full">
            <label htmlFor="patient-search-visits" className="sr-only"> {t("Search visits")} </label>
            <Search
              className="w-4 h-4 text-[#5b6e68] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="patient-search-visits"
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setPage(1);
                setSearchQuery(e.target.value);
              }}
              placeholder={t("Search visits...")}
              className="w-full min-h-[44px] pl-9 pr-3 rounded-[6px] bg-[#fcfcf8] border border-[#91a198] text-[#173c39] text-[14px] placeholder:text-[#5b6e68]"
            />
          </div>

          <div className="bg-[#ffffff] border border-[#d4dfd7] rounded-[12px] overflow-hidden flex flex-col">
            <div className="px-3.5 py-2.5 border-b border-[#d4dfd7] flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-[1.5px] text-[#5b6e68]"> {t("Your visits")} </span>
              <span className="text-[12px] text-[#5b6e68] tabular-nums">
                {items.length} {t("shown")}
              </span>
            </div>

            {listError ? (
              <div
                role="alert"
                className="p-4 text-[14px] bg-[#fbf0e9] text-[#6a3b1f]"
              >
                {listError}
              </div>
            ) : listLoading && items.length === 0 ? (
              <div className="p-4 text-[14px] text-[#5b6e68]"> {t("Loading conversations…")} </div>
            ) : items.length === 0 ? (
              <div className="p-5 flex flex-col gap-3 text-center">
                <p className="text-[14px] text-[#5b6e68]"> {t("No conversations yet")} </p>
                <button
                  type="button"
                  onClick={() => handleStartConversation()}
                  className="min-h-[44px] px-3 rounded-[6px] border border-[#d4dfd7] bg-[#f6f8f5] hover:bg-[#f5f8f3] text-[#173c39] text-[13px] font-semibold cursor-pointer"
                > {t("Start conversation")} </button>
              </div>
            ) : (
              <div className="flex flex-col divide-y divide-[#d4dfd7]">
                {items.map((item) => {
                  const isSelected = item.id === selectedId;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectConversation(item.id)}
                      className={`w-full min-h-[44px] px-3.5 py-3 text-left transition-colors duration-150 ease cursor-pointer flex flex-col gap-1 ${
                        isSelected
                          ? 'bg-[#ffffff] text-[#173c39] shadow-[inset_3px_0_0_#173c39]'
                          : 'bg-[#f6f8f5] text-[#273f3c] hover:bg-[#f5f8f3]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-[14px] font-semibold leading-snug line-clamp-2">
                          {t(item.title)}
                        </span>
                        <span
                          className={`shrink-0 px-1.5 py-0.5 rounded-[4px] text-[11px] font-medium ${
                            item.status === 'submitted'
                              ? 'bg-[#e7f0e5] text-[#3e6955]'
                              : 'bg-[#f3eadc] text-[#815c35]'
                          }`}
                        >
                          {item.status === 'submitted' ? t("Submitted") : t("Draft")}
                        </span>
                      </div>
                      <div className="text-[12px] text-[#5b6e68] tabular-nums">
                        {formatLocalDate(item.submittedAt ?? item.updatedAt)} ·{' '}
                        {item.caseCode}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 text-[12px] text-[#5b6e68]">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="min-h-[44px] px-2.5 rounded-[6px] border border-[#d4dfd7] bg-[#ffffff] hover:bg-[#f5f8f3] text-[#173c39] font-semibold inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              <span> {t("Previous")} </span>
            </button>
            <span className="tabular-nums">
              {page} {t("of")} {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="min-h-[44px] px-2.5 rounded-[6px] border border-[#d4dfd7] bg-[#ffffff] hover:bg-[#f5f8f3] text-[#173c39] font-semibold inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
            >
              <span> {t("More")} </span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </aside>

        {/* CONVERSATION PANEL */}
        <section
          aria-label={t("Conversation workspace")}
          className={`flex-1 w-full min-w-0 bg-[#ffffff] border border-[#d4dfd7] rounded-[12px] flex flex-col h-[calc(100dvh-160px)] min-h-[530px] md:h-[calc(100dvh-180px)] md:min-h-[600px] ${
            mobilePane === 'list' ? 'hidden md:flex' : 'flex'
          }`}
        >
          {detailLoading && !conversation ? (
            <div className="p-8 text-[15px] text-[#5b6e68]"> {t("Loading conversation…")} </div>
          ) : detailError ? (
            <div
              role="alert"
              className="m-6 p-4 rounded-[6px] bg-[#fbf0e9] text-[#6a3b1f] text-[14px]"
            >
              {detailError}
            </div>
          ) : !conversation ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center gap-4">
              <h2 className="text-[24px] font-medium text-[#173c39]"> {t("No conversation selected")} </h2>
              <p className="text-[15px] text-[#5b6e68] max-w-[420px]"> {t("Select a previous visit from your history or start a new pre-consultation conversation before your GP visit.")} </p>
              <button
                type="button"
                onClick={() => handleStartConversation()}
                className="min-h-[48px] px-5 rounded-[6px] bg-[#173c39] hover:bg-[#31584b] text-[#ffffff] text-[14px] font-semibold cursor-pointer"
              > {t("Start conversation")} </button>
            </div>
          ) : (
            <>
              {/* Panel Header */}
              <div className="px-5 md:px-6 py-4 border-b border-[#d4dfd7] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex flex-col gap-1 min-w-0">
                  <div className="flex items-center gap-2 md:hidden">
                    <button
                      type="button"
                      onClick={() => setMobilePane('list')}
                      className="min-h-[44px] px-2 -ml-2 rounded-[6px] text-[#173c39] font-semibold text-[14px] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <ArrowLeft className="w-4 h-4" />
                      <span> {t("All visits")} </span>
                    </button>
                  </div>
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h1 className="text-[22px] lg:text-[26px] font-medium tracking-[-0.4px] text-[#173c39] truncate">
                      {conversation.title}
                    </h1>
                    <span
                      className={`px-2 py-0.5 rounded-[4px] text-[11px] font-medium ${
                        conversation.status === 'submitted'
                          ? 'bg-[#e7f0e5] text-[#3e6955]'
                          : 'bg-[#f3eadc] text-[#815c35]'
                      }`}
                    >
                      {conversation.status === 'submitted'
                        ? t("Submitted")
                        : t("Draft")}
                    </span>
                  </div>
                  <p className="text-[12px] text-[#5b6e68] tabular-nums">
                    {conversation.status === 'submitted'
                      ? `Submitted ${formatLocalDateTime(conversation.submittedAt)} · Read-only transcript`
                      : `Draft · Last saved ${formatLocalDateTime(conversation.updatedAt)} · Private to ${user.name}`}
                  </p>
                </div>

                <div className="flex items-center gap-2 flex-wrap shrink-0">
                  {conversation.status === 'submitted' && <CaseShareButton key={conversation.id} caseId={conversation.id} />}
                  {conversation.status === 'draft' ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setDeleteDialogOpen(true)}
                        aria-label={t("Delete draft")}
                        className="min-h-[44px] px-3 rounded-[6px] border border-[#d4dfd7] bg-[#ffffff] hover:bg-[#fbf0e9] text-[#6a3b1f] text-[14px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                        <span> {t("Delete")} </span>
                      </button>
                      <button
                        type="button"
                        disabled={
                          !patientHasSpoken || preparingReview || sending
                        }
                        onClick={handleOpenReview}
                        className="min-h-[44px] px-4 rounded-[6px] bg-[#173c39] hover:bg-[#31584b] text-[#ffffff] text-[14px] font-semibold inline-flex items-center gap-1.5 transition-colors duration-150 ease cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                      >
                        <span>
                          {preparingReview
                            ? t("Preparing review…")
                            : t("Review and submit")}
                        </span>
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setSummaryModalOpen(true)}
                      className="min-h-[44px] px-4 rounded-[6px] border border-[#d4dfd7] bg-[#f6f8f5] hover:bg-[#f5f8f3] text-[#173c39] text-[14px] font-semibold cursor-pointer"
                    > {t("View confirmed summary")} </button>
                  )}
                </div>
              </div>

              {/* Transcript Stream */}
              <div
                ref={transcriptRef}
                className="flex-1 overflow-y-auto px-5 md:px-6 py-5 flex flex-col gap-5"
              >
                {activeFacts.length > 0 && (
                  <details className="rounded-[9px] bg-[#e4f0e9] border border-[#d4dfd7] px-4 py-2.5">
                    <summary className="min-h-[44px] flex items-center justify-between gap-2 text-[14px] font-semibold text-[#173c39] cursor-pointer">
                      <span> {t("Earlier confirmed health facts (")} {activeFacts.length})
                      </span>
                      <span className="text-[12px] font-normal text-[#5b6e68]"> {t("Any changes will be checked")} </span>
                    </summary>
                    <ul className="mt-2 pt-2 border-t border-[#d4dfd7] flex flex-col gap-2 text-[14px] text-[#273f3c]">
                      {activeFacts.map((f) => (
                        <li
                          key={f.id}
                          className="flex flex-wrap items-baseline justify-between gap-2"
                        >
                          <span>
                            <strong className="font-semibold text-[#173c39]">
                              {t(f.category)}:
                            </strong>{' '}
                            {f.value}
                          </span>
                          <span className="text-[12px] text-[#5b6e68] tabular-nums">
                            {t(f.confirmedBy)} · {formatLocalDate(f.sourceDate)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </details>
                )}

                {conversation.messages.map((msg) => {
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
                          {isPatient ? user.name : t("Care-AI Assistant")}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums text-[10px]">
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
                          <p className="whitespace-pre-wrap">{msg.content}</p>
                        ) : (
                          <div className="prose prose-sm max-w-none text-[#273f3c] [&>p]:my-1.5 [&>p:first-child]:mt-0 [&>p:last-child]:mb-0">
                            <Markdown>{msg.content}</Markdown>
                          </div>
                        )}

                        {isPatient && msg.originalContent && (
                          <details className="mt-2.5 pt-2 border-t border-[#31584b] text-[12px] text-[#d3e3d7]">
                            <summary className="cursor-pointer font-semibold"> {t("Original wording before review edit")} </summary>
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

              {conversation.messages.at(-1)?.sender === 'assistant' && /\b112\b/.test(conversation.messages.at(-1)?.content ?? '') && <div role="alert" className="p-4 rounded-[9px] bg-[#fbf0e9] border border-[#d4dfd7] text-[#6a3b1f]">{conversation.messages.at(-1)?.content}</div>}
              {/* Composer OR Submitted Footer */}
              {conversation.status === 'draft' ? (
                <div className="p-4 md:px-6 border-t border-[#d4dfd7] bg-[#ffffff] rounded-b-[12px] flex flex-col gap-2.5">
                  {(chatError || pendingFailedReply) && (
                    <div
                      role="alert"
                      className="p-3 rounded-[6px] bg-[#fbf0e9] text-[#6a3b1f] border border-[#d4dfd7] text-[14px] flex flex-wrap items-center justify-between gap-3"
                    >
                      <span>
                        {chatError ??
                          conversation.activeJob?.errorMessage ??
                          t("Reply failed · retry reply")}
                      </span>
                      {reviewFailed && <button type="button" disabled={preparingReview} onClick={handleOpenReview} className="min-h-[44px] px-3.5 rounded-[6px] bg-[#173c39] text-[#ffffff] text-[13px] font-semibold cursor-pointer">{t("Try again")}</button>}
                      {pendingFailedReply && (
                        <button
                          type="button"
                          disabled={sending}
                          onClick={handleRetryReply}
                          className="min-h-[44px] px-3.5 rounded-[6px] bg-[#173c39] hover:bg-[#31584b] text-[#ffffff] text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span> {t("Retry saved request")} </span>
                        </button>
                      )}
                    </div>
                  )}

                  {(sending || pendingChatReply) && (
                    <div role="status" className="text-[13px] text-[#5b6e68]">
                      {sending ? t("Sending message…") : t("Saved · awaiting reply…")}
                    </div>
                  )}

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3">
                    <div className="flex-1 flex flex-col gap-1">
                      <label htmlFor="patient-composer" className="sr-only"> {t("Write your reply")} </label>
                      <textarea
                        id="patient-composer"
                        value={composerText}
                        disabled={sending || pendingChatReply}
                        onChange={(e) => setComposerText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            void handleSendMessage();
                          }
                        }}
                        placeholder={t("Describe your symptoms, timeline, or medicines… (Enter to send, Shift+Enter for new line)")}
                        className="w-full min-h-[56px] md:min-h-[60px] max-h-[180px] p-3 rounded-[6px] bg-[#fcfcf8] border border-[#91a198] text-[#273f3c] text-[16px] leading-[1.5] resize-y placeholder:text-[#5b6e68] disabled:opacity-60"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={
                        sending || pendingChatReply || !composerText.trim()
                      }
                      onClick={handleSendMessage}
                      className="min-h-[48px] px-5 rounded-[6px] bg-[#173c39] hover:bg-[#31584b] text-[#ffffff] text-[14px] font-semibold inline-flex items-center justify-center gap-2 transition-colors duration-150 ease cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed shrink-0"
                    >
                      <Send className="w-4 h-4" />
                      <span> {t("Send")} </span>
                    </button>
                  </div>
                </div>
              ) : (
                <footer className="px-5 md:px-6 py-4 border-t border-[#d4dfd7] bg-[#f6f8f5] rounded-b-[12px] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <span className="w-9 h-9 rounded-full bg-[#e7f0e5] text-[#3e6955] flex items-center justify-center shrink-0">
                      <CheckCircle2 className="w-5 h-5" />
                    </span>
                    <div>
                      <div className="text-[14px] font-semibold text-[#173c39]"> {t("Submitted · transcript locked")} </div>
                      <div className="text-[12px] text-[#5b6e68] tabular-nums"> {t("Shared with")} {assignedClinicianName} {t("on")}{' '}
                        {formatLocalDateTime(conversation.submittedAt)}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <button
                      type="button"
                      onClick={() => setSummaryModalOpen(true)}
                      className="min-h-[44px] px-4 rounded-[6px] border border-[#d4dfd7] bg-[#ffffff] hover:bg-[#f5f8f3] text-[#173c39] text-[14px] font-semibold cursor-pointer"
                    > {t("View summary")} </button>
                    <button
                      type="button"
                      disabled={creatingConv}
                      onClick={() => handleStartConversation(conversation.id)}
                      className="min-h-[44px] px-4 rounded-[6px] bg-[#173c39] hover:bg-[#31584b] text-[#ffffff] text-[14px] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      <MessageSquarePlus className="w-4 h-4" />
                      <span> {t("Start follow-up")} </span>
                    </button>
                  </div>
                </footer>
              )}
            </>
          )}
        </section>
      </div>

      {/* Patient Confirmed Summary Modal */}
      <dialog
        ref={summaryDialogRef}
        aria-labelledby="patient-summary-modal-title"
        onCancel={(e) => {
          e.preventDefault();
          setSummaryModalOpen(false);
        }}
        onClick={(e) => {
          if (e.target === summaryDialogRef.current) setSummaryModalOpen(false);
        }}
        className="m-auto w-[calc(100%-2rem)] max-w-[640px] rounded-[12px] border border-[#d4dfd7] bg-[#ffffff] p-0 text-[#273f3c] shadow-[0_12px_40px_#173c391a]"
      >
        <div className="flex flex-col max-h-[85vh]">
          <div className="px-6 py-4 bg-[#f6f8f5] border-b border-[#d4dfd7] flex items-center justify-between gap-3">
            <h2
              id="patient-summary-modal-title"
              className="text-[20px] font-medium text-[#173c39]"
            > {t("Submitted intake summary")} </h2>
            <button
              type="button"
              onClick={() => setSummaryModalOpen(false)}
              className="min-h-[44px] px-3 rounded-[6px] border border-[#d4dfd7] bg-[#ffffff] text-[13px] font-semibold text-[#173c39] cursor-pointer"
            > {t("Close")} </button>
          </div>
          <div className="p-6 overflow-y-auto flex flex-col gap-4">
            {conversation?.submittedSummary ? (
              <>
                <p className="text-[15px] leading-[1.6] text-[#273f3c]">
                  {t(conversation.submittedSummary.narrative)}
                </p>
                <div className="flex flex-col gap-3">
                  {conversation.submittedSummary.groups.map((g) => (
                    <div
                      key={g.id}
                      className="p-3.5 rounded-[9px] bg-[#f6f8f5] border border-[#d4dfd7]"
                    >
                      <div className="text-[12px] font-semibold text-[#173c39]">
                        {t(g.group)}
                      </div>
                      <div className="mt-1 text-[14px] text-[#273f3c]">
                        {g.statement}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            ) : conversation?.patientReviewItems.length ? (
              conversation.patientReviewItems.map((item) => (
                <div
                  key={item.id}
                  className="p-3.5 rounded-[9px] bg-[#f6f8f5] border border-[#d4dfd7]"
                >
                  <div className="text-[12px] font-semibold text-[#173c39]">
                    {item.title}
                  </div>
                  <div className="mt-1 text-[14px] text-[#273f3c]">
                    {item.answerText}
                  </div>
                </div>
              ))
            ) : (
              <p className="text-[14px] text-[#5b6e68]"> {t("Preparing summary for your clinician. Your submitted transcript remains saved and readable.")} </p>
            )}
          </div>
        </div>
      </dialog>

      {/* Delete Draft Confirmation Modal */}
      <dialog
        ref={deleteDialogRef}
        aria-labelledby="delete-draft-title"
        onCancel={(e) => {
          e.preventDefault();
          setDeleteDialogOpen(false);
        }}
        className="m-auto w-[calc(100%-2rem)] max-w-[440px] rounded-[12px] border border-[#d4dfd7] bg-[#ffffff] p-0 text-[#273f3c] shadow-[0_12px_40px_#173c391a]"
      >
        <div className="p-6 flex flex-col gap-4">
          <h2
            id="delete-draft-title"
            className="text-[20px] font-medium text-[#173c39]"
          > {t("Delete this draft conversation?")} </h2>
          <p className="text-[14px] leading-[1.6] text-[#5b6e68]"> {t("This permanently deletes the unfinished draft “")} {conversation?.title}
            {t("”. Submitted conversations are never deleted here.")}
          </p>
          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setDeleteDialogOpen(false)}
              className="min-h-[44px] px-4 rounded-[6px] border border-[#d4dfd7] bg-[#ffffff] text-[#273f3c] text-[14px] font-semibold cursor-pointer"
            > {t("Cancel")} </button>
            <button
              type="button"
              onClick={handleDeleteDraft}
              className="min-h-[44px] px-4 rounded-[6px] bg-[#fbf0e9] border border-[#d4dfd7] text-[#6a3b1f] text-[14px] font-semibold cursor-pointer"
            > {t("Delete draft")} </button>
          </div>
        </div>
      </dialog>
    </main>
  );
};
