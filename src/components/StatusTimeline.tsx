import { CheckCircle2, CircleDot, Clock3, XCircle } from 'lucide-react';
import type { ComplaintStatus, StatusHistoryEntry } from '../types';
import { formatDateTime, statusBadgeClass, statusTextClass } from '../lib/format';

interface StatusTimelineProps {
  history: StatusHistoryEntry[];
  currentStatus: ComplaintStatus;
}

function StatusIcon({ status }: { status: ComplaintStatus }) {
  switch (status) {
    case 'Resolved':
      return <CheckCircle2 className="h-4 w-4 text-[#1D5B3D] shrink-0" aria-hidden="true" />;
    case 'Rejected':
      return <XCircle className="h-4 w-4 text-[#9F2430] shrink-0" aria-hidden="true" />;
    case 'In Progress':
      return <CircleDot className="h-4 w-4 text-[#C4512D] shrink-0" aria-hidden="true" />;
    default:
      return <Clock3 className="h-4 w-4 text-[#225463] shrink-0" aria-hidden="true" />;
  }
}

export function StatusTimeline({ history, currentStatus }: StatusTimelineProps) {
  if (history.length === 0) {
    return (
      <div className="rounded-sm border border-[#B9AE9A] bg-[#FFFDF9] p-5 shadow-print-soft">
        <p className="text-sm text-[#555B54]">
          Current status: <span className={`font-semibold ${statusTextClass(currentStatus)}`}>{currentStatus}</span>. No timeline events recorded yet.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-sm border-2 border-[#1C1F1D] bg-[#FFFDF9] p-5 sm:p-6 shadow-print-soft">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D6CEBE] pb-3.5 mb-5">
        <h3 className="font-display text-lg font-semibold text-[#1C1F1D]">Audit Timeline</h3>
        <span className={`inline-flex rounded-sm border px-2.5 py-0.5 font-mono text-[11px] font-semibold ${statusBadgeClass(currentStatus)}`}>
          {currentStatus}
        </span>
      </div>

      <ol className="relative space-y-5 before:absolute before:left-[15px] before:top-2 before:bottom-2 before:w-[2px] before:bg-[#D6CEBE]">
        {history.map((entry, index) => (
          <li key={entry.id} className="relative flex gap-4 pl-0">
            <div className="relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-[#B9AE9A] bg-[#FAF7F0]">
              <StatusIcon status={entry.newStatus} />
            </div>
            <div className="min-w-0 flex-1 rounded-sm border border-[#E2DACB] bg-[#FAF7F0]/70 px-4 py-3">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <p className={`text-sm font-bold ${statusTextClass(entry.newStatus)}`}>
                  {entry.newStatus}
                </p>
                <span className="font-mono text-[11px] text-[#646A63] tabular-nums">
                  {formatDateTime(entry.createdAt)}
                </span>
              </div>
              <p className="mt-1 text-sm text-[#3A3F3B] leading-relaxed">{entry.note}</p>
              <p className="mt-1.5 font-mono text-[11px] text-[#646A63]">
                By {entry.updatedBy}
                {index === 0 ? ' · Initial Docket Entry' : ''}
              </p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
