import React from 'react';
import { ClinicianSessionDetail, formatLocalDateTime } from '../types';
import { reviewTimeline } from '../summaryHistory';

export function ReviewHistory({ session }: { session: ClinicianSessionDetail }) {
  return <section className="pt-4 border-t border-[#d4dfd7] flex flex-col gap-3" aria-label="Review history">
    <h3 className="text-[16px] font-bold text-[#173c39]">Review history</h3>
    <ol className="flex flex-col gap-3">
      {reviewTimeline(session).map((entry)=><li key={entry.key} className="p-3 rounded-[9px] bg-[#f6f8f5] border border-[#d4dfd7]">
        <p className="text-[14px] font-semibold text-[#173c39]">{entry.title}</p>
        <p className="text-[12px] text-[#5b6e68]">{formatLocalDateTime(entry.at)} · {entry.detail}</p>
      </li>)}
    </ol>
    {session.summaryRevisions.length > 1 && <details>
      <summary className="min-h-[44px] flex items-center text-[14px] font-semibold text-[#173c39] cursor-pointer">Previous summary versions ({session.summaryRevisions.length - 1})</summary>
      {session.summaryRevisions.slice(0,-1).reverse().map((s)=><article key={s.id} className="p-4 my-2 rounded-[9px] bg-[#f6f8f5] border border-[#d4dfd7]">
        <p className="text-[12px] text-[#5b6e68]">Revision {s.revisionNumber} · {s.authorName} · {formatLocalDateTime(s.createdAt)}</p>
        <p className="mt-2 text-[14px] text-[#273f3c] whitespace-pre-wrap">{s.narrative}</p>
      </article>)}
    </details>}
  </section>;
}
