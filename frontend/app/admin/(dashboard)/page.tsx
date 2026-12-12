'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { AlarmClock, AlertCircle, CheckCircle2, ClipboardList, Phone, PhoneCall, PhoneOff, UserCheck, UserX } from 'lucide-react';
import { useAdminSession } from '@/hooks/useAdminSession';
import { Card, CardHeader } from '@/components/ui/Card';
import { ComplaintStatusBadge } from '@/components/ui/Badges';
import { EmptyState, ErrorState, Spinner } from '@/components/ui/States';
import { adminApi } from '@/services/adminApi';
import { useLiveRefresh } from '@/hooks/useLiveRefresh';
import { errorMessage } from '@/services/api';
import { CATEGORY_LABELS, STATUS_LABELS, STATUS_ORDER, formatDateTime } from '@/services/constants';
import type { DashboardOverview } from '@/types';

export default function DashboardPage() {
  const { admin } = useAdminSession();
  const [data, setData] = useState<DashboardOverview | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setError('');
    adminApi
      .dashboard()
      .then(setData)
      .catch((e) => setError(errorMessage(e)));
  }, []);

  useEffect(load, [load]);
  useLiveRefresh(() => load(), ['complaint.created', 'complaint.updated', 'complaint.escalated']);

  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!data) return <Spinner label="Loading dashboard…" />;

  const stats = [
    { label: 'Total landlines', value: data.landlines.total, icon: Phone, tone: 'navy', href: '/admin/landlines' },
    { label: 'Active landlines', value: data.landlines.active, icon: PhoneCall, tone: 'green', href: '/admin/landlines?status=ACTIVE' },
    { label: 'Inactive landlines', value: data.landlines.inactive, icon: PhoneOff, tone: 'slate', href: '/admin/landlines?status=INACTIVE' },
    { label: 'Total complaints', value: data.complaints.total, icon: ClipboardList, tone: 'navy', href: '/admin/complaints' },
    { label: 'Pending complaints', value: data.complaints.pending, icon: AlertCircle, tone: 'amber', href: '/admin/complaints?status=SUBMITTED' },
    { label: 'Resolved complaints', value: data.complaints.resolved, icon: CheckCircle2, tone: 'green', href: '/admin/complaints?status=RESOLVED' },
    { label: 'Overdue (past SLA)', value: data.complaints.overdue, icon: AlarmClock, tone: 'red', href: '/admin/complaints?overdue=true' },
    { label: 'Unassigned open', value: data.complaints.unassigned, icon: UserX, tone: 'amber', href: '/admin/complaints?assigned=unassigned' },
    { label: 'Assigned to me', value: data.complaints.myOpen, icon: UserCheck, tone: 'navy', href: '/admin/complaints?assigned=me' },
  ] as const;

  const tones = {
    navy: 'bg-navy-50 text-navy-700',
    green: 'bg-emerald-50 text-emerald-700',
    slate: 'bg-slate-100 text-slate-600',
    amber: 'bg-amber-50 text-amber-700',
    red: 'bg-rail-50 text-rail-600',
  };

  const maxStatus = Math.max(1, ...Object.values(data.complaints.byStatus).map((v) => v ?? 0));

  return (
    <>
      <section className="train-bg mb-6 overflow-hidden rounded-2xl px-6 py-8 text-white shadow-sm sm:px-8 sm:py-10">
        <p className="text-xs font-medium tracking-wider text-navy-200 uppercase">South Coast Railway · Vijayawada Division</p>
        <h1 className="mt-1 text-2xl font-bold sm:text-3xl">Welcome back{admin ? `, ${admin.username}` : ''}</h1>
        <p className="mt-2 max-w-xl text-sm text-navy-100">
          {data.complaints.pending > 0
            ? `${data.complaints.pending} complaint${data.complaints.pending === 1 ? ' is' : 's are'} waiting for action.`
            : 'No pending complaints right now.'}{' '}
          {data.landlines.active.toLocaleString('en-IN')} of {data.landlines.total.toLocaleString('en-IN')} landlines are active.
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Link href="/admin/complaints?status=SUBMITTED" className="rounded-md bg-rail-600 px-4 py-2 text-sm font-semibold hover:bg-rail-700">
            Review new complaints
          </Link>
          <Link href="/admin/landlines" className="rounded-md border border-white/40 px-4 py-2 text-sm font-semibold hover:bg-white/10">
            Manage landlines
          </Link>
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {stats.map(({ label, value, icon: Icon, tone, href }) => (
          <Link key={label} href={href} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm card-lift">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-500">{label}</p>
              <span className={`rounded-lg p-2 ${tones[tone]}`}>
                <Icon className="h-5 w-5" aria-hidden />
              </span>
            </div>
            <p className="mt-2 text-3xl font-bold text-navy-900 tabular-nums">{value.toLocaleString('en-IN')}</p>
          </Link>
        ))}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-5">
        <Card className="xl:col-span-3">
          <CardHeader title="Recent complaints" action={<Link href="/admin/complaints" className="text-sm font-medium text-navy-700 hover:underline">View all</Link>} />
          {data.recentComplaints.length === 0 ? (
            <EmptyState title="No complaints yet" description="New complaints will appear here." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {data.recentComplaints.map((c) => (
                <li key={c.id}>
                  <Link href={`/admin/complaints/${c.id}`} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 hover:bg-slate-50">
                    <div className="min-w-0">
                      <p className="font-mono text-sm font-semibold text-navy-900">{c.complaintNumber}</p>
                      <p className="truncate text-xs text-slate-500">
                        {c.landline.landlineNumber} · {c.landline.officeName} · {CATEGORY_LABELS[c.complaintCategory]}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-xs text-slate-400">{formatDateTime(c.createdAt)}</span>
                      <ComplaintStatusBadge status={c.status} />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="xl:col-span-2">
          <CardHeader title="Complaints by status" />
          <ul className="space-y-3 px-5 py-4">
            {STATUS_ORDER.map((s) => {
              const v = data.complaints.byStatus[s] ?? 0;
              return (
                <li key={s}>
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-600">{STATUS_LABELS[s]}</span>
                    <span className="font-semibold text-slate-900 tabular-nums">{v}</span>
                  </div>
                  <div className="mt-1 h-2 rounded-full bg-slate-100" aria-hidden>
                    <div className="h-2 rounded-full bg-navy-600" style={{ width: `${(v / maxStatus) * 100}%` }} />
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>
      </div>
    </>
  );
}
