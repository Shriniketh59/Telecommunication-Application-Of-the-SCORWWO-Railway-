'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Download, Paperclip, Search } from 'lucide-react';
import { PageHeader } from '@/components/admin/PageHeader';
import { Card } from '@/components/ui/Card';
import { FilterSelect } from '@/components/ui/Field';
import { ComplaintStatusBadge } from '@/components/ui/Badges';
import { EmptyState, ErrorState, Spinner } from '@/components/ui/States';
import { Pagination } from '@/components/ui/Pagination';
import { useDebounce } from '@/hooks/useDebounce';
import { useAdminSession } from '@/hooks/useAdminSession';
import { adminApi } from '@/services/adminApi';
import { useLiveRefresh } from '@/hooks/useLiveRefresh';
import { errorMessage } from '@/services/api';
import { CATEGORY_LABELS, STATUS_LABELS, STATUS_ORDER, formatDateTime } from '@/services/constants';
import type { AdminComplaint, Paginated } from '@/types';

const PAGE_SIZE = 15;

export function ComplaintList({ initialStatus, initialAssigned, initialOverdue }: { initialStatus: string; initialAssigned: string; initialOverdue: boolean }) {
  const router = useRouter();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState(initialStatus);
  const [category, setCategory] = useState('');
  const [assigned, setAssigned] = useState(initialAssigned);
  const [overdue, setOverdue] = useState(initialOverdue);
  const { admin } = useAdminSession();
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Paginated<AdminComplaint> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const debouncedQ = useDebounce(q, 300);

  const load = useCallback(() => {
    setLoading(true);
    setError('');
    adminApi
      .complaints({
        page,
        pageSize: PAGE_SIZE,
        q: debouncedQ.trim() || undefined,
        status: status || undefined,
        category: category || undefined,
        assigned: assigned || undefined,
        overdue: overdue ? 'true' : undefined,
      })
      .then(setData)
      .catch((e) => setError(errorMessage(e)))
      .finally(() => setLoading(false));
  }, [page, debouncedQ, status, category, assigned, overdue]);

  useEffect(load, [load]);
  useLiveRefresh(() => load(), ['complaint.created', 'complaint.updated', 'complaint.escalated']);
  useEffect(() => setPage(1), [debouncedQ, status, category, assigned, overdue]);

  return (
    <>
      <PageHeader
        title="Complaint management"
        description="Review, update and resolve citizen complaints."
        actions={
          <a
            href={adminApi.complaintsExportUrl({ q: debouncedQ.trim() || undefined, status: status || undefined, category: category || undefined })}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-navy-800 hover:bg-slate-50"
            download
          >
            <Download className="h-4 w-4" aria-hidden /> Export CSV
          </a>
        }
      />

      <div className="mb-4 flex flex-wrap gap-2" role="tablist" aria-label="Filter by status">
        {['', ...STATUS_ORDER].map((s) => (
          <button
            key={s || 'all'}
            role="tab"
            aria-selected={status === s}
            onClick={() => setStatus(s)}
            className={`rounded-full px-3 py-1.5 text-sm font-medium ${
              status === s ? 'bg-navy-700 text-white' : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {s ? STATUS_LABELS[s as keyof typeof STATUS_LABELS] : 'All'}
          </button>
        ))}
      </div>

      <Card>
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search by complaint ID or landline number…"
              aria-label="Search complaints"
              maxLength={60}
              className="h-10 w-full rounded-lg border border-slate-300 pr-3 pl-9 text-sm focus:border-navy-500 focus:ring-2 focus:ring-navy-200 focus:outline-none"
            />
          </div>
          {admin?.role !== 'STAFF' && (
            <FilterSelect value={assigned} onChange={(e) => setAssigned(e.target.value)} aria-label="Filter by assignment">
              <option value="">Anyone</option>
              <option value="me">Assigned to me</option>
              <option value="unassigned">Unassigned</option>
            </FilterSelect>
          )}
          <label className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-700">
            <input type="checkbox" className="h-4 w-4 accent-rail-600" checked={overdue} onChange={(e) => setOverdue(e.target.checked)} />
            Overdue only
          </label>
          <FilterSelect value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Filter by category">
            <option value="">All categories</option>
            {Object.entries(CATEGORY_LABELS).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </FilterSelect>
        </div>

        {error ? (
          <ErrorState message={error} onRetry={load} />
        ) : loading && !data ? (
          <Spinner />
        ) : data && data.items.length === 0 ? (
          <EmptyState title="No complaints found" description={q || status || category ? 'Try changing the filters.' : 'New complaints will appear here.'} />
        ) : data ? (
          <div className={`overflow-x-auto ${loading ? 'opacity-60' : ''}`}>
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="bg-slate-50 text-xs tracking-wide text-slate-500 uppercase">
                <tr>
                  <th scope="col" className="px-4 py-3 font-medium">Complaint ID</th>
                  <th scope="col" className="px-4 py-3 font-medium">Landline</th>
                  <th scope="col" className="px-4 py-3 font-medium">Category</th>
                  <th scope="col" className="px-4 py-3 font-medium">Assigned / due</th>
                  <th scope="col" className="px-4 py-3 font-medium">Status</th>
                  <th scope="col" className="px-4 py-3 font-medium">Submitted</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.items.map((c) => (
                  <tr key={c.id} onClick={() => router.push(`/admin/complaints/${c.id}`)} className="cursor-pointer hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <Link href={`/admin/complaints/${c.id}`} className="font-mono font-semibold text-navy-800 hover:underline" onClick={(e) => e.stopPropagation()}>
                        {c.complaintNumber}
                      </Link>
                      {c.attachment && <Paperclip className="ml-1.5 inline h-3.5 w-3.5 text-slate-400" aria-label="Has attachment" />}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-mono text-slate-900">
                        {c.landline.landlineNumber}
                        {(c.openReportsForLine ?? 0) > 1 && (
                          <span className="ml-1.5 rounded-full bg-amber-100 px-1.5 py-0.5 font-sans text-[10px] font-bold text-amber-800" title="Open complaints for this same line">
                            ×{c.openReportsForLine} reports
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-slate-500">{c.landline.officeName}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-slate-700">{CATEGORY_LABELS[c.complaintCategory]}</p>
                      <p className="max-w-xs truncate text-xs text-slate-500">{c.description}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-slate-800">{c.assignedTo?.username ?? <span className="text-slate-400">Unassigned</span>}</p>
                      {c.dueAt && (
                        <p className={`text-xs ${c.overdue ? 'font-semibold text-rail-600' : 'text-slate-500'}`}>
                          {c.overdue ? 'Overdue · ' : 'Due '}
                          {formatDateTime(c.dueAt)}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <ComplaintStatusBadge status={c.status} />
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">{formatDateTime(c.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pagination page={data.page} totalPages={data.totalPages} total={data.total} pageSize={data.pageSize} onChange={setPage} />
          </div>
        ) : null}
      </Card>
    </>
  );
}
