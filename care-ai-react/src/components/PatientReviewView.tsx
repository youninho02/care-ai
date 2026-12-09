import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Edit3,
  MessageSquare,
  Send,
} from 'lucide-react';
import { apiRequest } from '../api';
import {
  formatLocalDateTime,
  MessageItem,
  PatientConversationDetail,
  PatientReviewItem,
} from '../types';

interface PatientReviewViewProps {
  conversation: PatientConversationDetail;
  assignedClinicianName: string;
  onConversationUpdated: (conv: PatientConversationDetail) => void;
  onBackToChat: () => void;
  onSubmittedDone: () => void;
}

export const PatientReviewView: React.FC<PatientReviewViewProps> = ({
  conversation,
  assignedClinicianName,
  onConversationUpdated,
  onBackToChat,
  onSubmittedDone,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [savingItem, setSavingItem] = useState(false);
  const [confirmedAck, setConfirmedAck] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [excerptMsg, setExcerptMsg] = useState<{
    item: PatientReviewItem;
    patientMsg?: MessageItem;
    assistantMsg?: MessageItem;
  } | null>(null);
  const [showSuccessModal, setShowSuccessModal] = useState(false);

  const excerptDialogRef = useRef<HTMLDialogElement>(null);
  const successDialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = excerptDialogRef.current;
    if (!dialog) return;
    if (excerptMsg && !dialog.open) dialog.showModal();
    else if (!excerptMsg && dialog.open) dialog.close();
  }, [excerptMsg]);

  useEffect(() => {
    const dialog = successDialogRef.current;
    if (!dialog) return;
    if (showSuccessModal && !dialog.open) dialog.showModal();
    else if (!showSuccessModal && dialog.open) dialog.close();
  }, [showSuccessModal]);

  const startEdit = (item: PatientReviewItem) => {
    setEditingId(item.id);
    setEditDraft(item.answerText);
    setError(null);
  };

  const saveEdit = async (itemId: string) => {
    if (!editDraft.trim()) {
      setError('Please enter an updated answer before saving.');
      return;
    }
    setSavingItem(true);
    setError(null);
    try {
      const res = await apiRequest<{ conversation: PatientConversationDetail }>(
        `/api/patient/conversations/${conversation.id}/review-items/${itemId}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ answerText: editDraft.trim() }),
        },
      );
      onConversationUpdated(res.conversation);
      setEditingId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Changes not saved.');
    } finally {
      setSavingItem(false);
    }
  };

  const handleOpenExcerpt = (item: PatientReviewItem) => {
    const idx = conversation.messages.findIndex(
      (m) => m.id === item.sourceMessageId,
    );
    const patientMsg = idx >= 0 ? conversation.messages[idx] : undefined;
    const assistantMsg =
      idx > 0 && conversation.messages[idx - 1]?.sender === 'assistant'
        ? conversation.messages[idx - 1]
        : undefined;
    setExcerptMsg({ item, patientMsg, assistantMsg });
  };

  const handleSubmitToClinician = async () => {
    if (!confirmedAck || conversation.status !== 'draft') return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await apiRequest<{ conversation: PatientConversationDetail }>(
        `/api/patient/conversations/${conversation.id}/submit`,
        {
          method: 'POST',
          body: JSON.stringify({ confirmedAck: true }),
        },
      );
      onConversationUpdated(res.conversation);
      setShowSuccessModal(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to submit conversation.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const patientMessages = conversation.messages.filter(
    (m) => m.sender === 'patient',
  );
  const displayItems: PatientReviewItem[] =
    conversation.patientReviewItems.length > 0
      ? conversation.patientReviewItems
      : patientMessages.map((m, idx) => ({
          id: `fallback-${m.id}`,
          sectionKey: `turn-${m.turnNumber}`,
          eyebrow: `Response ${idx + 1}`,
          title: `Your message at turn #${m.turnNumber}`,
          questionAsked:
            conversation.messages[
              Math.max(
                0,
                conversation.messages.findIndex((x) => x.id === m.id) - 1,
              )
            ]?.content ?? 'Consultation question',
          answerText: m.content,
          originalAnswerText: m.originalContent,
          amendedAt: m.amendedAt,
          sourceMessageId: m.id,
          sourceTurnNumber: m.turnNumber,
        }));

  return (
    <div className="max-w-[960px] mx-auto w-full flex flex-col gap-6">
      <div className="bg-[#ffffff] border border-[#d4dfd7] rounded-[12px] p-5 md:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[1.5px] text-[#5b6e68]">
            Pre-submission confirmation · {conversation.caseCode}
          </p>
          <h1 className="mt-1 text-[24px] font-medium tracking-[-0.4px] text-[#173c39]">
            Review your answers before submitting
          </h1>
          <p className="mt-1 text-[14px] text-[#5b6e68]">
            Assigned clinician:{' '}
            <span className="font-semibold text-[#273f3c]">
              {assignedClinicianName}
            </span>
          </p>
        </div>
        <button
          type="button"
          onClick={onBackToChat}
          className="min-h-[44px] px-4 rounded-[6px] border border-[#d4dfd7] bg-[#ffffff] hover:bg-[#f5f8f3] text-[#173c39] text-[14px] font-semibold inline-flex items-center gap-2 self-start sm:self-auto shrink-0 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Return to chat</span>
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="p-4 rounded-[6px] bg-[#fbf0e9] text-[#6a3b1f] border border-[#d4dfd7] text-[14px]"
        >
          {error}
        </div>
      )}

      <p className="text-[13px] text-[#5b6e68]">Earlier statements and later corrections remain visible. Your latest corrections replace conflicting earlier details. Use the source links to check each excerpt before submitting.</p>
      <div className="flex flex-col gap-4">
        {displayItems.map((item, idx) => {
          const isEditing = editingId === item.id;
          const canEdit =
            conversation.status === 'draft' && !item.id.startsWith('fallback-');
          return (
            <article
              key={item.id}
              className="bg-[#ffffff] border border-[#d4dfd7] rounded-[12px] p-5 md:p-6 flex flex-col gap-4"
            >
              <div className="flex items-start justify-between gap-3 border-b border-[#d4dfd7] pb-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[1.5px] text-[#5b6e68]">
                    0{idx + 1}. {item.eyebrow}
                  </p>
                  <h2 className="text-[19px] font-bold text-[#173c39]">
                    {item.title}
                  </h2>
                  {displayItems.some(later=>later.sectionKey===item.sectionKey&&later.sourceTurnNumber>item.sourceTurnNumber)&&<p className="text-[12px] text-[#5b6e68]">A later answer updated this.</p>}
                </div>
                <span className="px-2 py-0.5 rounded-[4px] bg-[#e7f0e5] text-[#3e6955] text-[11px] font-medium">
                  {item.amendedAt ? 'Patient-corrected' : 'Captured'}
                </span>
              </div>

              <div className="flex flex-col gap-1">
                <span className="text-[12px] font-semibold text-[#5b6e68]">
                  Conversation context
                </span>
                <p className="p-3 rounded-[6px] bg-[#f6f8f5] border border-[#d4dfd7] text-[15px] text-[#273f3c]">
                  {conversation.messages.filter((m) => m.sender === 'assistant' && m.turnNumber < item.sourceTurnNumber).at(-1)?.content ?? 'Information you shared with the clinic.'}
                </p>
              </div>

              <div className="flex flex-col gap-1.5">
                <span className="text-[12px] font-semibold text-[#5b6e68]">
                  Your reported statement · check against the source
                </span>
                {isEditing ? (
                  <div className="flex flex-col gap-3">
                    <textarea
                      aria-label={`Edit answer for ${item.title}`}
                      value={editDraft}
                      onChange={(e) => setEditDraft(e.target.value)}
                      rows={3}
                      className="w-full p-3 rounded-[6px] bg-[#fcfcf8] border border-[#91a198] text-[#173c39] text-[16px] leading-[1.6]"
                    />
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="min-h-[44px] px-4 rounded-[6px] border border-[#d4dfd7] bg-[#ffffff] hover:bg-[#f5f8f3] text-[#273f3c] text-[14px] font-semibold cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={savingItem}
                        onClick={() => saveEdit(item.id)}
                        className="min-h-[44px] px-4 rounded-[6px] bg-[#173c39] hover:bg-[#31584b] text-[#ffffff] text-[14px] font-semibold cursor-pointer disabled:opacity-60"
                      >
                        {savingItem ? 'Saving…' : 'Save update'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="p-4 rounded-[6px] bg-[#eef3eb] border border-[#d4dfd7] flex flex-col gap-2">
                    <p className="text-[16px] leading-[1.6] text-[#273f3c]">
                      {item.answerText}
                    </p>
                    {item.originalAnswerText && (
                      <details className="text-[13px] text-[#5b6e68] pt-1 border-t border-[#d4dfd7]">
                        <summary className="cursor-pointer font-semibold text-[#173c39] py-1">
                          Original wording preserved
                        </summary>
                        <p className="mt-1 text-[#273f3c]">
                          “{item.originalAnswerText}”
                        </p>
                        {item.amendedAt && (
                          <p className="mt-1 text-[12px] tabular-nums">
                            Amended: {formatLocalDateTime(item.amendedAt)}
                          </p>
                        )}
                      </details>
                    )}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#d4dfd7]">
                <button
                  type="button"
                  onClick={() => handleOpenExcerpt(item)}
                  className="min-h-[44px] px-3 rounded-[6px] bg-[#eef3ed] hover:bg-[#e4f0e9] text-[#173c39] text-[14px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <MessageSquare className="w-4 h-4" />
                  <span className="tabular-nums">
                    View in chat: Msg #{item.sourceTurnNumber}
                  </span>
                </button>
                {canEdit && !isEditing && (
                  <button
                    type="button"
                    onClick={() => startEdit(item)}
                    className="min-h-[44px] px-4 rounded-[6px] border border-[#d4dfd7] bg-[#ffffff] hover:bg-[#f5f8f3] text-[#173c39] text-[14px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Edit3 className="w-4 h-4" />
                    <span>Edit answer</span>
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>

      <section className="bg-[#fcfcf8] border border-[#d4dfd7] rounded-[12px] p-5 md:p-6 flex flex-col gap-4">
        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={confirmedAck}
            onChange={(e) => setConfirmedAck(e.target.checked)}
            className="mt-1 w-5 h-5 accent-[#173c39] cursor-pointer shrink-0"
          />
          <span className="text-[14px] leading-[1.6] text-[#273f3c]">
            <strong className="font-semibold text-[#173c39]">
              I confirm that the answers above accurately represent my current
              symptoms and health history.
            </strong>{' '}
            Once submitted, this conversation becomes read-only and is shared
            with <strong>{assignedClinicianName}</strong>. Any later updates can
            be added in a new follow-up conversation.
          </span>
        </label>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2 border-t border-[#d4dfd7]">
          <button
            type="button"
            onClick={onBackToChat}
            className="min-h-[48px] px-5 rounded-[6px] border border-[#d4dfd7] bg-[#ffffff] hover:bg-[#f5f8f3] text-[#173c39] text-[14px] font-semibold cursor-pointer"
          >
            Return to chat to add more
          </button>
          <button
            type="button"
            disabled={!confirmedAck || submitting}
            onClick={handleSubmitToClinician}
            className="min-h-[48px] px-6 rounded-[6px] bg-[#173c39] hover:bg-[#31584b] text-[#ffffff] text-[14px] font-semibold inline-flex items-center justify-center gap-2 transition-colors duration-150 ease cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <Send className="w-4 h-4" />
            <span>{submitting ? 'Submitting…' : 'Submit to clinician'}</span>
          </button>
        </div>
      </section>

      <dialog
        ref={excerptDialogRef}
        aria-labelledby="excerpt-dialog-title"
        onCancel={(e) => {
          e.preventDefault();
          setExcerptMsg(null);
        }}
        onClick={(e) => {
          if (e.target === excerptDialogRef.current) setExcerptMsg(null);
        }}
        className="m-auto w-[calc(100%-2rem)] max-w-[560px] rounded-[12px] border border-[#d4dfd7] bg-[#ffffff] p-0 text-[#273f3c] shadow-[0_12px_40px_#173c391a]"
      >
        <div className="flex flex-col">
          <div className="px-6 py-4 bg-[#f6f8f5] border-b border-[#d4dfd7] flex items-center justify-between">
            <h3
              id="excerpt-dialog-title"
              className="text-[19px] font-bold text-[#173c39]"
            >
              Transcript excerpt · Turn #{excerptMsg?.item.sourceTurnNumber}
            </h3>
            <button
              type="button"
              onClick={() => setExcerptMsg(null)}
              className="min-h-[44px] px-3 rounded-[6px] border border-[#d4dfd7] bg-[#ffffff] text-[13px] font-semibold text-[#173c39] cursor-pointer"
            >
              Close
            </button>
          </div>
          <div className="p-6 flex flex-col gap-3">
            {excerptMsg?.assistantMsg && (
              <div className="p-3.5 rounded-[9px] bg-[#f6f8f5] border border-[#d4dfd7]">
                <div className="text-[12px] font-semibold text-[#5b6e68]">
                  Care-AI Assistant
                </div>
                <p className="mt-1 text-[15px] text-[#273f3c]">
                  {excerptMsg.assistantMsg.content}
                </p>
              </div>
            )}
            {excerptMsg?.patientMsg && (
              <div className="p-3.5 rounded-[9px] bg-[#e4f0e9] border border-[#d4dfd7]">
                <div className="text-[12px] font-semibold text-[#173c39]">
                  Your original message ·{' '}
                  {formatLocalDateTime(excerptMsg.patientMsg.createdAt)}
                </div>
                <p className="mt-1 text-[15px] text-[#273f3c]">
                  {excerptMsg.patientMsg.originalContent ??
                    excerptMsg.patientMsg.content}
                </p>
              </div>
            )}
          </div>
        </div>
      </dialog>

      <dialog
        ref={successDialogRef}
        onCancel={(event) => {
          event.preventDefault();
          setShowSuccessModal(false);
          onSubmittedDone();
        }}
        aria-labelledby="submit-success-title"
        className="m-auto w-[calc(100%-2rem)] max-w-[480px] rounded-[12px] border border-[#d4dfd7] bg-[#ffffff] p-0 text-[#273f3c] shadow-[0_12px_40px_#173c391a]"
      >
        <div className="p-7 flex flex-col items-center text-center gap-4">
          <div className="w-12 h-12 rounded-full bg-[#e7f0e5] text-[#3e6955] flex items-center justify-center">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <h3
            id="submit-success-title"
            className="text-[24px] font-medium text-[#173c39]"
          >
            Submitted to {assignedClinicianName}
          </h3>
          <p className="text-[15px] leading-[1.6] text-[#5b6e68]">
            Your consultation transcript is now locked and saved in your
            history. Care-AI is preparing the clinician summary and reference
            review package.
          </p>
          <button
            type="button"
            onClick={() => {
              setShowSuccessModal(false);
              onSubmittedDone();
            }}
            className="min-h-[48px] w-full rounded-[6px] bg-[#173c39] hover:bg-[#31584b] text-[#ffffff] text-[14px] font-semibold cursor-pointer"
          >
            Return to conversation history
          </button>
        </div>
      </dialog>
    </div>
  );
};
