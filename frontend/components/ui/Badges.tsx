import type { ComplaintStatus, OperationalStatus } from '@/types';
import { STATUS_LABELS } from '@/services/constants';

const complaintStyles: Record<ComplaintStatus, string> = {
  SUBMITTED: 'bg-sky-50 text-sky-800 ring-sky-200',
  UNDER_REVIEW: 'bg-amber-50 text-amber-800 ring-amber-200',
  IN_PROGRESS: 'bg-indigo-50 text-indigo-800 ring-indigo-200',
  RESOLVED: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
  CLOSED: 'bg-slate-100 text-slate-700 ring-slate-300',
  REJECTED: 'bg-red-50 text-red-800 ring-red-200',
};

export function ComplaintStatusBadge({ status }: { status: ComplaintStatus }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${complaintStyles[status]}`}>
      {STATUS_LABELS[status]}
    </span>
  );
}

export function LineStatusBadge({ status }: { status: OperationalStatus }) {
  const active = status === 'ACTIVE';
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${
        active ? 'bg-emerald-50 text-emerald-800 ring-emerald-200' : 'bg-slate-100 text-slate-600 ring-slate-300'
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${active ? 'bg-emerald-500' : 'bg-slate-400'}`} aria-hidden />
      {active ? 'Active' : 'Inactive'}
    </span>
  );
}
