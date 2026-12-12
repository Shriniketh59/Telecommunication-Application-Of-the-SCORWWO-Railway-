'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { AlarmClock, UserX } from 'lucide-react';
import { PageHeader } from '@/components/admin/PageHeader';
import { Card } from '@/components/ui/Card';
import { EmptyState, ErrorState, Spinner } from '@/components/ui/States';
import { useAdminSession } from '@/hooks/useAdminSession';
import { useLiveRefresh } from '@/hooks/useLiveRefresh';
import { adminApi } from '@/services/adminApi';
import { errorMessage } from '@/services/api';
import { humanize } from '@/services/constants';
import type { WorkloadRow } from '@/types';

export default function TeamPage() {
  const { canSeeReports, admin } = useAdminSession();
  const [data, setData] = useState<{ unassigned: number; items: WorkloadRow[] } | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setError('');
    adminApi
      .workload()
      .then(setData)
      .catch((e) => setError(errorMessage(e)));
  }, []);
  useEffect(() => {
    if (canSeeReports) load();
  }, [canSeeReports, load]);
  useLiveRefresh(() => canSeeReports && load(), ['complaint.created', 'complaint.updated', 'complaint.escalated']);

  if (admin && !canSeeReports) return <EmptyState title="Restricted" description="Team workload is available to administrators and viewers." />;

  const maxOpen = Math.max(1, ...(data?.items.map((i) => i.open) ?? [0]));

  return (
    <>
      <PageHeader title="Team workload" description="Who has how many open complaints right now, what is overdue, and how fast each person resolved complaints in the last 30 days. Updates live." />
      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : !data ? (
        <Spinner />
      ) : (
        <>
          {data.unassigned > 0 && (
            <Link
              href="/admin/complaints?assigned=unassigned"
              className="mb-6 flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900 hover:bg-amber-100"
            >
              <UserX className="h-5 w-5 text-amber-600" aria-hidden /> {data.unassigned} open complaint(s) are not assigned to anyone — assign them
            </Link>
          )}
          <Card>
            {data.items.length === 0 ? (
              <EmptyState title="No admins or staff yet" description="Create staff accounts in Users & roles." />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs tracking-wide text-slate-500 uppercase">
                    <tr>
                      <th className="px-4 py-3 font-medium">Person</th>
                      <th className="px-4 py-3 font-medium">Open now</th>
                      <th className="px-4 py-3 font-medium">Overdue</th>
                      <th className="px-4 py-3 text-right font-medium">Resolved (30 days)</th>
                      <th className="px-4 py-3 text-right font-medium">Avg. time to resolve</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.items.map((p) => (
                      <tr key={p.id}>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-navy-900">{p.username}</p>
                          <p className="text-xs text-slate-500">{humanize(p.role)}</p>
                        </td>
                        <td className="w-1/3 px-4 py-3">
                          <div className="flex items-center gap-3">
                            <span className="w-6 text-right font-semibold tabular-nums">{p.open}</span>
                            <div className="h-2 flex-1 rounded-full bg-slate-100" aria-hidden>
                              <div className="h-2 rounded-full bg-navy-500" style={{ width: `${(p.open / maxOpen) * 100}%` }} />
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          {p.overdue > 0 ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-rail-50 px-2.5 py-0.5 text-xs font-bold text-rail-700">
                              <AlarmClock className="h-3.5 w-3.5" aria-hidden /> {p.overdue}
                            </span>
                          ) : (
                            <span className="text-slate-400">0</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums">{p.resolvedLast30Days}</td>
                        <td className="px-4 py-3 text-right tabular-nums">{p.avgResolutionHours == null ? '—' : `${p.avgResolutionHours} h`}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      )}
    </>
  );
}
