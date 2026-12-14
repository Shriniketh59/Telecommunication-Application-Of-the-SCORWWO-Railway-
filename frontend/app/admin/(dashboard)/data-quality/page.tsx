'use client';

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { PageHeader } from '@/components/admin/PageHeader';
import { Card } from '@/components/ui/Card';
import { EmptyState, ErrorState, Spinner } from '@/components/ui/States';
import { useAdminSession } from '@/hooks/useAdminSession';
import { adminApi } from '@/services/adminApi';
import { errorMessage } from '@/services/api';
import type { DataQuality } from '@/types';

export default function DataQualityPage() {
  const { admin } = useAdminSession();
  const allowed = admin?.role !== 'STAFF';
  const [d, setD] = useState<DataQuality | null>(null);
  const [error, setError] = useState('');
  const load = useCallback(() => {
    setError('');
    adminApi.dataQuality().then(setD).catch((e) => setError(errorMessage(e)));
  }, []);
  useEffect(() => {
    if (allowed) load();
  }, [allowed, load]);

  if (!allowed) return <EmptyState title="Restricted" description="Data checks are for administrators and viewers." />;
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!d) return <Spinner label="Checking directory data…" />;

  const issues =
    d.missingLocation.count + d.inactiveWithOpen.length + d.possibleDuplicates.length + d.unassignedOverADay + d.staffWithoutDivision.length + d.divisionsWithoutStaff.length;

  return (
    <>
      <PageHeader title="Data checks" description="Gaps in the directory and team setup that cause wrong answers for citizens or slow repairs." />
      <p className={`mb-5 inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm font-semibold ${issues ? 'bg-amber-50 text-amber-900' : 'bg-emerald-50 text-emerald-800'}`}>
        {issues ? <AlertTriangle className="h-4 w-4" aria-hidden /> : <CheckCircle2 className="h-4 w-4" aria-hidden />}
        {issues ? `${issues} item(s) to review` : 'Everything looks good'}
      </p>
      <div className="grid gap-5 lg:grid-cols-2">
        <Check title="Lines without map location" count={d.missingLocation.count} hint="Citizens and linemen cannot find these offices on the map.">
          {d.missingLocation.items.map((l) => (
            <Row key={l.id} left={<Mono>{l.landlineNumber}</Mono>} right={`${l.officeName} · ${l.railwayDivision}`} />
          ))}
          {d.missingLocation.count > d.missingLocation.items.length && <p className="px-4 py-2 text-xs text-slate-500">…and {d.missingLocation.count - d.missingLocation.items.length} more</p>}
        </Check>
        <Check title="Inactive lines with open complaints" count={d.inactiveWithOpen.length} hint="Either the line is working again or these complaints should be closed.">
          {d.inactiveWithOpen.map((l) => (
            <Row key={l.id} left={<Mono>{l.landlineNumber}</Mono>} right={`${l.officeName} · ${l.openComplaints} open`} />
          ))}
        </Check>
        <Check title="Possible duplicate entries" count={d.possibleDuplicates.length} hint="Same office, location and department listed more than once.">
          {d.possibleDuplicates.map((x) => (
            <Row key={x.key + x.location} left={<span className="font-medium">{x.officeName}</span>} right={`${x.location} · ${x.numbers.join(', ')}`} />
          ))}
        </Check>
        <Check title="Team setup" count={d.unassignedOverADay + d.staffWithoutDivision.length + d.divisionsWithoutStaff.length} hint="Auto-assign only works when each division has active staff.">
          {d.unassignedOverADay > 0 && (
            <Row left={<Link href="/admin/complaints?assigned=unassigned" className="font-semibold text-navy-700 hover:underline">{d.unassignedOverADay} complaint(s)</Link>} right="open and unassigned for over 24 hours" />
          )}
          {d.divisionsWithoutStaff.map((div) => (
            <Row key={div} left={<span className="font-medium">{div}</span>} right="no staff set for auto-assign" />
          ))}
          {d.staffWithoutDivision.map((s) => (
            <Row key={s.id} left={<Link href="/admin/users" className="font-medium text-navy-700 hover:underline">{s.username}</Link>} right="staff without a division" />
          ))}
        </Check>
      </div>
    </>
  );
}

function Check({ title, count, hint, children }: { title: string; count: number; hint: string; children: ReactNode }) {
  return (
    <Card>
      <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-4 py-3">
        <div>
          <h2 className="font-semibold text-slate-900">{title}</h2>
          <p className="text-xs text-slate-500">{hint}</p>
        </div>
        <span className={`rounded-full px-2.5 py-0.5 text-sm font-bold tabular-nums ${count ? 'bg-amber-100 text-amber-900' : 'bg-emerald-100 text-emerald-800'}`}>{count}</span>
      </div>
      {count === 0 ? <p className="px-4 py-4 text-sm text-emerald-700">No issues.</p> : <ul className="max-h-72 divide-y divide-slate-100 overflow-y-auto text-sm">{children}</ul>}
    </Card>
  );
}

function Row({ left, right }: { left: ReactNode; right: string }) {
  return (
    <li className="flex items-center justify-between gap-3 px-4 py-2">
      <span>{left}</span>
      <span className="truncate text-right text-xs text-slate-600">{right}</span>
    </li>
  );
}

const Mono = ({ children }: { children: ReactNode }) => <span className="font-mono font-semibold text-navy-900">{children}</span>;
