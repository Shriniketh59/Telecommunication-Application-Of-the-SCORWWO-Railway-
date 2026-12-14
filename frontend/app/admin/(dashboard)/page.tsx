'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlarmClock,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  CircleDot,
  ClipboardList,
  Inbox,
  Plus,
  UserCheck,
  UserX,
  Zap,
} from 'lucide-react';
import { useAdminSession } from '@/hooks/useAdminSession';
import { useLiveRefresh } from '@/hooks/useLiveRefresh';
import { ComplaintStatusBadge } from '@/components/ui/Badges';
import { ErrorState, Spinner } from '@/components/ui/States';
import { adminApi } from '@/services/adminApi';
import { errorMessage } from '@/services/api';
import { CATEGORY_LABELS, STATUS_LABELS, STATUS_ORDER, formatDateTime } from '@/services/constants';
import type { ComplaintStatus, DashboardOverview } from '@/types';

// Pipeline colours follow the status badges used across the console.
const STAGE_COLOR: Record<ComplaintStatus, string> = {
  SUBMITTED: 'bg-sky-500',
  UNDER_REVIEW: 'bg-amber-500',
  IN_PROGRESS: 'bg-indigo-500',
  RESOLVED: 'bg-emerald-500',
  CLOSED: 'bg-slate-400',
  REJECTED: 'bg-red-500',
};

function relTime(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.round(diff / 60000);
  if (Math.abs(m) < 60) return m >= 0 ? `${m} min ago` : `in ${-m} min`;
  const h = Math.round(m / 60);
  if (Math.abs(h) < 24) return h >= 0 ? `${h} h ago` : `in ${-h} h`;
  const d = Math.round(h / 24);
  return d >= 0 ? `${d} d ago` : `in ${-d} d`;
}

export default function DashboardPage() {
  const { admin, canWrite } = useAdminSession();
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

  const c = data.complaints;
  const t = data.trends;
  const open = c.pending;
  const pipelineTotal = STATUS_ORDER.reduce((s, k) => s + (c.byStatus[k] ?? 0), 0) || 1;
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const categoryRows = Object.entries(c.byCategory).sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0));
  const maxCat = Math.max(1, ...categoryRows.map(([, v]) => v ?? 0));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-slate-500">
            {new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date())}
          </p>
          <h1 className="mt-0.5 text-2xl font-bold text-navy-900">
            {greeting}, {admin?.username}
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/complaints?status=SUBMITTED" className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-navy-800 shadow-sm hover:bg-slate-50">
            <Inbox className="h-4 w-4" aria-hidden /> New complaints
          </Link>
          {canWrite && (
            <Link href="/admin/outages" className="inline-flex h-10 items-center gap-2 rounded-lg bg-navy-800 px-4 text-sm font-semibold text-white shadow-sm hover:bg-navy-900">
              <Plus className="h-4 w-4" aria-hidden /> Report outage
            </Link>
          )}
        </div>
      </div>

      {/* KPI cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Open complaints" value={open} icon={<ClipboardList className="h-5 w-5" />} tone="navy" href="/admin/complaints" foot={`${c.unassigned} unassigned`} />
        <Kpi
          label="Overdue (past SLA)"
          value={c.overdue}
          icon={<AlarmClock className="h-5 w-5" />}
          tone={c.overdue ? 'red' : 'green'}
          href="/admin/complaints?overdue=true"
          foot={c.overdue ? 'Needs attention now' : 'All within target'}
        />
        <Kpi label="New this week" value={t.newThisWeek} icon={<Zap className="h-5 w-5" />} tone="amber" delta={[t.newThisWeek, t.newLastWeek]} lowerIsBetter />
        <Kpi label="Resolved this week" value={t.resolvedThisWeek} icon={<CheckCircle2 className="h-5 w-5" />} tone="green" delta={[t.resolvedThisWeek, t.resolvedLastWeek]} />
      </div>

      {data.chronicLines > 0 && (
        <Link
          href="/admin/repeat-faults"
          className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900 hover:bg-red-100"
        >
          <span>
            <strong>{data.chronicLines} landline{data.chronicLines === 1 ? '' : 's'}</strong> had 3 or more complaints in the last 30 days — likely a cable or exchange fault, not a one-off.
          </span>
          <span className="shrink-0 font-semibold">View repeat faults →</span>
        </Link>
      )}

      {/* Pipeline */}
      <Panel title="Complaint pipeline" action={<Link href="/admin/complaints" className="text-sm font-semibold text-navy-700 hover:underline">Open list</Link>}>
        <div className="flex h-3 overflow-hidden rounded-full bg-slate-100" role="img" aria-label="Complaints by status">
          {STATUS_ORDER.map((k) => {
            const v = c.byStatus[k] ?? 0;
            return v ? <div key={k} className={`${STAGE_COLOR[k]} h-full`} style={{ width: `${(v / pipelineTotal) * 100}%` }} title={`${STATUS_LABELS[k]}: ${v}`} /> : null;
          })}
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {STATUS_ORDER.map((k) => (
            <Link key={k} href={`/admin/complaints?status=${k}`} className="rounded-lg border border-slate-200 px-3 py-2.5 hover:border-navy-300 hover:bg-slate-50">
              <span className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                <span className={`h-2 w-2 rounded-full ${STAGE_COLOR[k]}`} aria-hidden /> {STATUS_LABELS[k]}
              </span>
              <span className="mt-1 block font-display text-xl font-bold text-navy-900 tabular-nums">{c.byStatus[k] ?? 0}</span>
            </Link>
          ))}
        </div>
      </Panel>

      <div className="grid gap-6 xl:grid-cols-3">
        {/* Needs attention */}
        <Panel
          className="xl:col-span-2"
          title="Needs attention"
          subtitle="Overdue or due within the next 4 hours"
          action={<Link href="/admin/complaints?overdue=true" className="text-sm font-semibold text-navy-700 hover:underline">View overdue</Link>}
          flush
        >
          {data.atRisk.length === 0 ? (
            <p className="flex items-center gap-2 px-5 py-8 text-sm text-emerald-700">
              <CheckCircle2 className="h-5 w-5" aria-hidden /> Nothing at risk right now.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-sm">
                <thead className="text-xs tracking-wide text-slate-500 uppercase">
                  <tr className="border-b border-slate-100">
                    <th className="px-5 py-2.5 font-medium">Complaint</th>
                    <th className="px-5 py-2.5 font-medium">Owner</th>
                    <th className="px-5 py-2.5 font-medium">Status</th>
                    <th className="px-5 py-2.5 text-right font-medium">Due</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.atRisk.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50">
                      <td className="px-5 py-3">
                        <Link href={`/admin/complaints/${r.id}`} className="font-mono text-sm font-semibold text-navy-800 hover:underline">
                          {r.complaintNumber}
                        </Link>
                        <p className="text-xs text-slate-500">
                          {r.landline.landlineNumber} · {r.landline.officeName}
                        </p>
                      </td>
                      <td className="px-5 py-3">
                        {r.assignedTo ? (
                          <span className="inline-flex items-center gap-2">
                            <Avatar name={r.assignedTo.username} /> {r.assignedTo.username}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-amber-700">
                            <UserX className="h-4 w-4" aria-hidden /> Unassigned
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3">
                        <ComplaintStatusBadge status={r.status} />
                      </td>
                      <td className={`px-5 py-3 text-right text-xs font-semibold ${r.overdue ? 'text-rail-600' : 'text-amber-700'}`}>
                        {r.overdue ? 'Overdue ' : 'Due '}
                        {relTime(r.dueAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>

        {/* My queue */}
        <Panel title="My queue" subtitle={`${c.myOpen} open, assigned to you`} flush>
          {data.myQueue.length === 0 ? (
            <p className="flex items-center gap-2 px-5 py-8 text-sm text-slate-500">
              <UserCheck className="h-5 w-5" aria-hidden /> Nothing assigned to you.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {data.myQueue.map((q) => (
                <li key={q.id}>
                  <Link href={`/admin/complaints/${q.id}`} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-slate-50">
                    <span className="min-w-0">
                      <span className="block font-mono text-sm font-semibold text-navy-900">{q.complaintNumber}</span>
                      <span className="block truncate text-xs text-slate-500">{q.landline.officeName}</span>
                    </span>
                    <span className="shrink-0 text-right">
                      <ComplaintStatusBadge status={q.status} />
                      {q.dueAt && <span className="mt-0.5 block text-[11px] text-slate-500">due {relTime(q.dueAt)}</span>}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        {/* Activity feed */}
        <Panel className="xl:col-span-2" title="Recent activity" subtitle="Live — updates as your team works" flush>
          {data.activity.length === 0 ? (
            <p className="px-5 py-8 text-sm text-slate-500">No activity yet.</p>
          ) : (
            <ol className="relative px-5 py-4">
              {data.activity.map((a, i) => (
                <li key={a.id} className="relative flex gap-3 pb-4 last:pb-0">
                  {i < data.activity.length - 1 && <span className="absolute top-7 left-[13px] h-full w-px bg-slate-200" aria-hidden />}
                  {a.updatedBy ? <Avatar name={a.updatedBy.username} /> : <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-sky-100 text-sky-700"><CircleDot className="h-4 w-4" aria-hidden /></span>}
                  <div className="min-w-0 flex-1 text-sm">
                    <p className="text-slate-700">
                      <strong className="text-slate-900">{a.updatedBy?.username ?? 'Citizen'}</strong>{' '}
                      {a.previousStatus == null
                        ? 'registered'
                        : a.previousStatus === a.newStatus
                          ? 'updated'
                          : 'moved'}{' '}
                      <Link href={`/admin/complaints/${a.complaint.id}`} className="font-mono font-semibold text-navy-800 hover:underline">
                        {a.complaint.complaintNumber}
                      </Link>
                      {a.previousStatus && a.previousStatus !== a.newStatus && (
                        <>
                          {' '}
                          to <ComplaintStatusBadge status={a.newStatus} />
                        </>
                      )}
                    </p>
                    <p className="text-xs text-slate-400" title={formatDateTime(a.createdAt)}>
                      {relTime(a.createdAt)}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </Panel>

        <div className="space-y-6">
          {/* Directory health */}
          <Panel title="Landline directory" action={<Link href="/admin/landlines" className="text-sm font-semibold text-navy-700 hover:underline">Manage</Link>}>
            <div className="flex items-end justify-between">
              <span className="font-display text-3xl font-bold text-navy-900 tabular-nums">{data.landlines.total}</span>
              <span className="text-xs text-slate-500">lines on record</span>
            </div>
            <div className="mt-3 flex h-2 overflow-hidden rounded-full bg-slate-100" aria-hidden>
              <div className="bg-emerald-500" style={{ width: `${(data.landlines.active / Math.max(1, data.landlines.total)) * 100}%` }} />
            </div>
            <div className="mt-2 flex justify-between text-xs text-slate-600">
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden /> {data.landlines.active} active
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-slate-300" aria-hidden /> {data.landlines.inactive} inactive
              </span>
            </div>
          </Panel>

          {/* By category */}
          <Panel title="Complaints by type">
            {categoryRows.length === 0 ? (
              <p className="text-sm text-slate-500">No complaints yet.</p>
            ) : (
              <ul className="space-y-3">
                {categoryRows.map(([k, v]) => (
                  <li key={k}>
                    <div className="flex justify-between text-sm">
                      <span className="text-slate-600">{CATEGORY_LABELS[k as keyof typeof CATEGORY_LABELS]}</span>
                      <span className="font-semibold text-slate-900 tabular-nums">{v}</span>
                    </div>
                    <div className="mt-1 h-1.5 rounded-full bg-slate-100" aria-hidden>
                      <div className="h-1.5 rounded-full bg-navy-500" style={{ width: `${((v ?? 0) / maxCat) * 100}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}

const TONES = {
  navy: 'bg-navy-50 text-navy-700',
  green: 'bg-emerald-50 text-emerald-700',
  amber: 'bg-amber-50 text-amber-700',
  red: 'bg-rail-50 text-rail-600',
} as const;

function Kpi({
  label,
  value,
  icon,
  tone,
  href,
  foot,
  delta,
  lowerIsBetter,
}: {
  label: string;
  value: number;
  icon: React.ReactNode;
  tone: keyof typeof TONES;
  href?: string;
  foot?: string;
  delta?: [number, number];
  lowerIsBetter?: boolean;
}) {
  let deltaEl: React.ReactNode = null;
  if (delta) {
    const [now, prev] = delta;
    const diff = now - prev;
    const pct = prev ? Math.round((diff / prev) * 100) : null;
    const good = diff === 0 ? null : lowerIsBetter ? diff < 0 : diff > 0;
    deltaEl = (
      <span
        className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-semibold ${
          good == null ? 'bg-slate-100 text-slate-600' : good ? 'bg-emerald-50 text-emerald-700' : 'bg-rail-50 text-rail-700'
        }`}
      >
        {diff > 0 ? <ArrowUpRight className="h-3.5 w-3.5" aria-hidden /> : diff < 0 ? <ArrowDownRight className="h-3.5 w-3.5" aria-hidden /> : null}
        {pct == null ? (diff === 0 ? 'no change' : `${diff > 0 ? '+' : ''}${diff}`) : `${pct > 0 ? '+' : ''}${pct}%`}
        <span className="font-normal text-slate-500"> vs last week</span>
      </span>
    );
  }
  const body = (
    <>
      <div className="flex items-start justify-between">
        <p className="text-sm font-medium text-slate-500">{label}</p>
        <span className={`rounded-lg p-2 ${TONES[tone]}`}>{icon}</span>
      </div>
      <p className="mt-1 font-display text-3xl font-bold text-navy-900 tabular-nums">{value.toLocaleString('en-IN')}</p>
      <div className="mt-2 min-h-6">{deltaEl ?? (foot && <span className="text-xs text-slate-500">{foot}</span>)}</div>
    </>
  );
  const cls = 'block rounded-xl border border-slate-200 bg-white p-5 shadow-sm';
  return href ? (
    <Link href={href} className={`${cls} card-lift`}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

function Panel({
  title,
  subtitle,
  action,
  children,
  className = '',
  flush,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  flush?: boolean;
}) {
  return (
    <section className={`rounded-xl border border-slate-200 bg-white shadow-sm ${className}`}>
      <header className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
        <div>
          <h2 className="text-base font-semibold text-navy-900">{title}</h2>
          {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
        </div>
        {action}
      </header>
      <div className={flush ? '' : 'p-5'}>{children}</div>
    </section>
  );
}

function Avatar({ name }: { name: string }) {
  const palette = ['bg-navy-100 text-navy-800', 'bg-rail-100 text-rail-800', 'bg-emerald-100 text-emerald-800', 'bg-amber-100 text-amber-800', 'bg-sky-100 text-sky-800'];
  const idx = [...name].reduce((s, ch) => s + ch.charCodeAt(0), 0) % palette.length;
  return (
    <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold uppercase ${palette[idx]}`} aria-hidden>
      {name.slice(0, 2)}
    </span>
  );
}

