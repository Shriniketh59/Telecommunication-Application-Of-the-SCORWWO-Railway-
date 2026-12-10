import { CheckCircle2, Circle, XCircle } from 'lucide-react';
import { STATUS_LABELS, formatDateTime } from '@/services/constants';
import type { ComplaintStatus } from '@/types';

export interface TimelineEntry {
  status: ComplaintStatus;
  at: string;
  remarks?: string | null;
  internal?: string | null;
  by?: string | null;
}

export function ComplaintTimeline({ entries }: { entries: TimelineEntry[] }) {
  return (
    <ol className="relative space-y-5">
      {entries.map((e, i) => {
        const last = i === entries.length - 1;
        const Icon = e.status === 'REJECTED' ? XCircle : last ? CheckCircle2 : Circle;
        return (
          <li key={i} className="relative flex gap-3">
            {!last && <span className="absolute top-6 left-[9px] h-[calc(100%+0.25rem)] w-px bg-slate-200" aria-hidden />}
            <Icon
              className={`relative mt-0.5 h-5 w-5 shrink-0 bg-white ${
                e.status === 'REJECTED' ? 'text-red-600' : last ? 'text-navy-600' : 'text-slate-400'
              }`}
              aria-hidden
            />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <p className="text-sm font-semibold text-navy-900">{STATUS_LABELS[e.status]}</p>
                <time className="text-xs text-slate-500" dateTime={e.at}>
                  {formatDateTime(e.at)}
                </time>
              </div>
              {e.remarks && <p className="mt-1 text-sm whitespace-pre-line text-slate-700">{e.remarks}</p>}
              {e.internal && (
                <p className="mt-1 rounded-md bg-amber-50 px-2 py-1 text-xs whitespace-pre-line text-amber-900">
                  <span className="font-semibold">Internal:</span> {e.internal}
                </p>
              )}
              {e.by !== undefined && <p className="mt-1 text-xs text-slate-500">{e.by ? `by ${e.by}` : 'by citizen (online)'}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
