import { originalQuote } from '../intakeEvidence';
import React, { useEffect, useRef } from 'react';
import { ExternalLink, X } from 'lucide-react';
import { formatLocalDateTime, MessageItem, ReferenceChunk } from '../types';

export type SelectedEvidence =
  | { kind: 'patient'; message: MessageItem; speakerName: string }
  | { kind: 'reference'; reference: ReferenceChunk }
  | null;

interface EvidenceBodyProps {
  evidence: SelectedEvidence;
  allPatientMessages?: MessageItem[];
  allReferences?: Record<string, ReferenceChunk>;
  speakerName?: string;
  onSelectEvidence?: (ev: SelectedEvidence) => void;
}

export const EvidenceBody: React.FC<EvidenceBodyProps> = ({
  evidence,
  allPatientMessages = [],
  allReferences = {},
  speakerName = 'Patient',
  onSelectEvidence,
}) => {
  const refList = Object.values(allReferences);

  if (!evidence) {
    return (
      <div className="flex flex-col gap-4">
        <div className="p-4 rounded-[9px] bg-[#edf3ee] border border-[#d4dfd7] text-[14px] text-[#273f3c]">
          Select any <strong>Patient source</strong> or{' '}
          <strong>Reference</strong> control in the summary or clinical support
          sections to inspect exact supporting words or retrieved guideline
          passages.
        </div>

        {allPatientMessages.length > 0 && (
          <div className="flex flex-col gap-2">
            <h4 className="text-[12px] font-semibold uppercase tracking-[1.2px] text-[#5b6e68]">
              Patient transcript quotes
            </h4>
            {allPatientMessages.map((msg) => (
              <button
                key={msg.id}
                type="button"
                onClick={() =>
                  onSelectEvidence?.({
                    kind: 'patient',
                    message: msg,
                    speakerName,
                  })
                }
                className="p-3 rounded-[9px] bg-[#eef3eb] hover:bg-[#e4f0e9] border border-[#d4dfd7] text-left transition-colors duration-150 ease cursor-pointer"
              >
                <div className="text-[12px] font-semibold text-[#173c39] tabular-nums">
                  Turn #{msg.turnNumber} · {formatLocalDateTime(msg.createdAt)}
                </div>
                <p className="mt-1 text-[14px] text-[#273f3c] line-clamp-2">
                  “{originalQuote(msg)}”
                </p>
              </button>
            ))}
          </div>
        )}

        {refList.length > 0 && (
          <div className="flex flex-col gap-2">
            <h4 className="text-[12px] font-semibold uppercase tracking-[1.2px] text-[#5b6e68]">
              Retrieved clinic references
            </h4>
            {refList.map((ref) => (
              <button
                key={ref.id}
                type="button"
                onClick={() =>
                  onSelectEvidence?.({ kind: 'reference', reference: ref })
                }
                className="p-3 rounded-[9px] bg-[#eef3ed] hover:bg-[#e4f0e9] border border-[#d4dfd7] text-left transition-colors duration-150 ease cursor-pointer"
              >
                <div className="text-[13px] font-semibold text-[#173c39]">
                  {ref.code}
                </div>
                <div className="text-[12px] text-[#5b6e68] truncate">
                  {ref.title}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (evidence.kind === 'patient') {
    const { message } = evidence;
    return (
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="text-[12px] font-semibold uppercase tracking-[1.2px] text-[#173c39]">
            Patient evidence · Turn #{message.turnNumber}
          </span>
          <span className="px-2 py-0.5 rounded-[4px] bg-[#e7f0e5] text-[#3e6955] text-[11px] font-medium">
            Patient-confirmed
          </span>
        </div>

        <blockquote className="p-4 rounded-[6px] bg-[#eef3eb] border border-[#d4dfd7] font-quotation text-[18px] leading-[1.65] text-[#173c39]">
          “{originalQuote(message)}”
        </blockquote>

        {message.reviewChanges?.map((a,i)=><p key={i} className="text-[13px] text-[#5b6e68]">Patient amendment during review · {formatLocalDateTime(a.at)}: “{a.before}” → “{a.after}”</p>)}
        {message.originalContent && (
          <details className="p-3 rounded-[9px] bg-[#fcfcf8] border border-[#d4dfd7]">
            <summary className="min-h-[44px] flex items-center text-[13px] font-semibold text-[#173c39] cursor-pointer">
              View original wording before review correction
            </summary>
            <p className="mt-2 font-quotation text-[16px] leading-[1.6] text-[#273f3c]">
              “{message.originalContent}”
            </p>
            {message.amendedAt && (
              <p className="mt-1 text-[12px] text-[#5b6e68] tabular-nums">
                Corrected during patient review:{' '}
                {formatLocalDateTime(message.amendedAt)}
              </p>
            )}
          </details>
        )}

        <div className="text-[12px] text-[#5b6e68] flex flex-wrap gap-x-3 gap-y-1 tabular-nums pt-2 border-t border-[#d4dfd7]">
          <span>Speaker: {evidence.speakerName}</span>
          <span aria-hidden="true">·</span>
          <span>Recorded: {formatLocalDateTime(message.createdAt)}</span>
        </div>
      </div>
    );
  }

  const { reference } = evidence;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <span className="text-[12px] font-semibold uppercase tracking-[1.2px] text-[#173c39]">
          {reference.passageKind === 'quote'
            ? 'Source excerpt'
            : 'Reference summary'}{' '}
          · {reference.code}
        </span>
        <span className="px-2 py-0.5 rounded-[4px] bg-[#e7f0e5] text-[#3e6955] text-[11px] font-medium">
          {reference.reviewStatus}
        </span>
      </div>

      <div className="flex flex-col gap-1">
        <h4 className="text-[16px] font-semibold text-[#173c39]">
          {reference.title}
        </h4>
        <div className="text-[12px] text-[#5b6e68]">
          {reference.publisher} · {reference.section}
        </div>
      </div>

      <blockquote className="p-4 rounded-[6px] bg-[#eef3eb] border border-[#d4dfd7] font-quotation text-[18px] leading-[1.65] text-[#173c39]">
        {reference.passageKind === 'quote'
          ? `“${reference.exactPassage}”`
          : reference.exactPassage}
      </blockquote>

      <div className="p-3 rounded-[9px] bg-[#fcfcf8] border border-[#d4dfd7] text-[13px] leading-[1.55] text-[#273f3c]">
        <strong className="font-semibold text-[#173c39]">
          Adapted clinic note:{' '}
        </strong>
        {reference.adaptedNotes}
      </div>

      <div className="flex flex-col gap-1 text-[12px] text-[#5b6e68] pt-2 border-t border-[#d4dfd7]">
        <div>Published: {reference.publishedDate}</div>
        <div>Review record: {reference.reviewedDate}</div>
        <div>{reference.licenceAttribution}</div>
      </div>

      <a
        href={reference.url}
        target="_blank"
        rel="noopener noreferrer"
        className="min-h-[44px] px-4 rounded-[6px] border border-[#d4dfd7] bg-[#ffffff] hover:bg-[#f5f8f3] text-[#173c39] text-[14px] font-semibold inline-flex items-center justify-center gap-2 transition-colors duration-150 ease"
      >
        <span>Open registered source</span>
        <ExternalLink className="w-4 h-4" />
      </a>
    </div>
  );
};

interface EvidenceDrawerModalProps {
  evidence: SelectedEvidence;
  onClose: () => void;
}

export const EvidenceDrawerModal: React.FC<EvidenceDrawerModalProps> = ({
  evidence,
  onClose,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (evidence && !dialog.open) {
      dialog.showModal();
    } else if (!evidence && dialog.open) {
      dialog.close();
    }
  }, [evidence]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="evidence-drawer-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) {
          onClose();
        }
      }}
      className="m-0 ml-auto h-full max-h-none w-full max-w-[460px] rounded-none md:rounded-l-[12px] border-l border-[#d4dfd7] bg-[#e4f0e9] p-0 text-[#273f3c] shadow-[0_12px_40px_#173c391a]"
    >
      <div className="h-full flex flex-col">
        <div className="px-6 py-4 bg-[#ffffff] border-b border-[#d4dfd7] flex items-center justify-between gap-3">
          <h3
            id="evidence-drawer-title"
            className="text-[19px] font-bold text-[#173c39]"
          >
            {evidence?.kind === 'patient'
              ? 'Patient evidence'
              : 'Medical reference'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close evidence"
            className="min-h-[44px] min-w-[44px] px-3 rounded-[6px] border border-[#d4dfd7] bg-[#ffffff] hover:bg-[#f5f8f3] text-[#173c39] text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <X className="w-4 h-4" />
            <span>Close evidence</span>
          </button>
        </div>

        <div className="p-6 flex-1 overflow-y-auto bg-[#e4f0e9]">
          <EvidenceBody evidence={evidence} />
        </div>

        <div className="px-6 py-4 bg-[#ffffff] border-t border-[#d4dfd7] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-5 rounded-[6px] bg-[#173c39] hover:bg-[#31584b] text-[#ffffff] text-[14px] font-semibold cursor-pointer"
          >
            Return to workspace
          </button>
        </div>
      </div>
    </dialog>
  );
};
