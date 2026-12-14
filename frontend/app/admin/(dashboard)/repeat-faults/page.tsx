'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { PageHeader } from '@/components/admin/PageHeader';
import { Card } from '@/components/ui/Card';
import { FilterSelect } from '@/components/ui/Field';
import { EmptyState, ErrorState, Spinner } from '@/components/ui/States';
import { adminApi } from '@/services/adminApi';
import { errorMessage } from '@/services/api';
import { CATEGORY_LABELS, formatDateTime } from '@/services/constants';
import type { RepeatFault } from '@/types';

export default function RepeatFaultsPage() {
  const [days, setDays] = useState(30);
  const [min, setMin] = useState(3);
  const [items, setItems] = useState<RepeatFault[] | null>(null);
  const [error, setError] = useState('');
  const load = useCallback(() => {
    setError('');
    setItems(null);
    adminApi
      .repeatFaults(days, min)
      .then((r) => setItems(r.items))
      .catch((e) => setError(errorMessage(e)));
  }, [days, min]);
  useEffect(load, [load]);

  return (
    <>
      <PageHeader
        title="Repeat faults"
        description="Lines that keep failing usually need a cable, junction box or exchange fix — not another quick reset. Send these for a root-cause check."
        actions={
          <div className="flex gap-2">
            <FilterSelect value={days} onChange={(e) => setDays(Number(e.target.value))} aria-label="Period">
              {[7, 30, 90, 180].map((d) => <option key={d} value={d}>Last {d} days</option>)}
            </FilterSelect>
            <FilterSelect value={min} onChange={(e) => setMin(Number(e.target.value))} aria-label="Minimum complaints">
              {[2, 3, 4, 5].map((m) => <option key={m} value={m}>{m}+ complaints</option>)}
            </FilterSelect>
          </div>
        }
      />
      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : !items ? (
        <Spinner label="Finding repeat faults…" />
      ) : items.length === 0 ? (
        <EmptyState title="No repeat faults" description="No line crossed this threshold in the chosen period." />
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-slate-50 text-xs tracking-wide text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3 font-medium">Landline</th>
                <th className="px-4 py-3 font-medium">Office</th>
                <th className="px-4 py-3 text-right font-medium">Complaints</th>
                <th className="px-4 py-3 text-right font-medium">Open</th>
                <th className="px-4 py-3 font-medium">Main problem</th>
                <th className="px-4 py-3 font-medium">Last report</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <Link href={`/admin/landlines?q=${r.landlineNumber}`} className="font-mono font-semibold text-navy-800 hover:underline">
                      {r.landlineNumber}
                    </Link>
                    {r.operationalStatus === 'INACTIVE' && <p className="text-xs font-semibold text-red-600">Marked inactive</p>}
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900">{r.officeName}</p>
                    <p className="text-xs text-slate-500">{r.department} · {r.location} · {r.railwayDivision}</p>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <span className={`inline-flex min-w-8 justify-center rounded-full px-2 py-0.5 font-bold tabular-nums ${r.complaints >= 5 ? 'bg-red-100 text-red-800' : 'bg-amber-100 text-amber-900'}`}>{r.complaints}</span>
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">{r.open}</td>
                  <td className="px-4 py-3">{CATEGORY_LABELS[r.topCategory] ?? r.topCategory}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{formatDateTime(r.lastAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </>
  );
}
