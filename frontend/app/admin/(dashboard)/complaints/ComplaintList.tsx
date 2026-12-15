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
import type { AdminComplaint, ComplaintStatus, Paginated } from '@/types';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';

const PAGE_SIZE = 15;

export function ComplaintList({ initialStatus, initialAssigned, initialOverdue }: { initialStatus: string; initialAssigned: string; initialOverdue: boolean }) {
  const router = useRouter();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState(initialStatus);
  const [category, setCategory] = useState('');
  const [assigned, setAssigned] = useState(initialAssigned);
  const [overdue, setOverdue] = useState(initialOverdue);
  const { admin, canWrite } = useAdminSession();
  const [selected, setSelected] = useState<Set<string>>(new Set());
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
  useEffect(() => setSelected(new Set()), [page, debouncedQ, status, category, assigned, overdue]);

  const toggle = (id: string) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const pageIds = data?.items.map((c) => c.id) ?? [];
  const allOnPage = pageIds.length > 0 && pageIds.every((id) => selected.has(id));

  return (
    <>
      <PageHeader
        title="Complaint management"
        description="Review, update and resolve citizen complaints."
        actions={
          <a
            href={adminApi.complaintsExportUrl({ q: debouncedQ.trim() || undefined, status: status || undefined, category: category || undefined, assigned: assigned || undefined, overdue: overdue ? 'true' : undefined })}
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

        {canWrite && selected.size > 0 && (
          <BulkBar
            ids={[...selected]}
            onDone={() => {
              setSelected(new Set());
              load();
            }}
            onClear={() => setSelected(new Set())}
          />
        )}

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
                  {canWrite && (
                    <th scope="col" className="w-10 px-4 py-3">
                      <input
                        type="checkbox"
                        className="h-4 w-4 accent-navy-700"
                        aria-label="Select all on this page"
                        checked={allOnPage}
                        onChange={() => setSelected(allOnPage ? new Set() : new Set(pageIds))}
                      />
                    </th>
                  )}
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
                  <tr
                    key={c.id}
                    onClick={() => router.push(`/admin/complaints/${c.id}`)}
                    className={`cursor-pointer hover:bg-slate-50 ${selected.has(c.id) ? 'bg-navy-50/70' : ''}`}
                  >
                    {canWrite && (
                      <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          className="h-4 w-4 accent-navy-700"
                          aria-label={`Select ${c.complaintNumber}`}
                          checked={selected.has(c.id)}
                          onChange={() => toggle(c.id)}
                        />
                      </td>
                    )}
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

/** Action bar for the selected complaints: change status and/or assign in one go. */
function BulkBar({ ids, onDone, onClear }: { ids: string[]; onDone: () => void; onClear: () => void }) {
  const toast = useToast();
  const [status, setStatus] = useState<ComplaintStatus | ''>('');
  const [assignee, setAssignee] = useState<string>('__keep');
  const [remarks, setRemarks] = useState('');
  const [reason, setReason] = useState('');
  const [people, setPeople] = useState<{ id: string; username: string; role: string }[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    adminApi.assignable().then((r) => setPeople(r.items)).catch(() => {});
  }, []);

  const apply = async () => {
    if (!status && assignee === '__keep') return toast.error('Choose a new status or an assignee.');
    if (status === 'REJECTED' && reason.trim().length < 5) return toast.error('Give a rejection reason (at least 5 characters).');
    setBusy(true);
    try {
      const r = await adminApi.bulkComplaints({
        ids,
        ...(status ? { status } : {}),
        ...(assignee !== '__keep' ? { assignedToId: assignee || null } : {}),
        ...(remarks.trim() ? { resolutionRemarks: remarks.trim() } : {}),
        ...(status === 'REJECTED' ? { rejectionReason: reason.trim() } : {}),
      });
      if (r.failed) {
        const first = r.results.find((x) => !x.ok);
        toast.error(`${r.updated} updated, ${r.failed} skipped — ${first?.error ?? 'not allowed'}`);
      } else toast.success(r.message);
      onDone();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-navy-100 bg-navy-50 px-4 py-3" role="region" aria-label="Bulk actions">
      <span className="text-sm font-semibold text-navy-900">{ids.length} selected</span>
      <FilterSelect value={status} onChange={(e) => setStatus(e.target.value as ComplaintStatus | '')} aria-label="New status for selected">
        <option value="">Keep status</option>
        {STATUS_ORDER.filter((s) => s !== 'SUBMITTED').map((s) => (
          <option key={s} value={s}>
            → {STATUS_LABELS[s]}
          </option>
        ))}
      </FilterSelect>
      <FilterSelect value={assignee} onChange={(e) => setAssignee(e.target.value)} aria-label="Assign selected to">
        <option value="__keep">Keep assignee</option>
        <option value="">Unassign</option>
        {people.map((p) => (
          <option key={p.id} value={p.id}>
            Assign to {p.username}
          </option>
        ))}
      </FilterSelect>
      {status && status !== 'CLOSED' && (
        <input
          value={status === 'REJECTED' ? reason : remarks}
          onChange={(e) => (status === 'REJECTED' ? setReason(e.target.value) : setRemarks(e.target.value))}
          placeholder={status === 'REJECTED' ? 'Reason for rejection (shown to citizens)' : 'Remark for citizens (optional)'}
          maxLength={1000}
          className="h-10 min-w-56 flex-1 rounded-lg border border-slate-300 px-3 text-sm"
        />
      )}
      <Button size="sm" onClick={apply} loading={busy}>
        Apply to {ids.length}
      </Button>
      <Button size="sm" variant="ghost" onClick={onClear}>
        Clear
      </Button>
    </div>
  );
}
