'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, Star } from 'lucide-react';
import { PageHeader } from '@/components/admin/PageHeader';
import { Card, CardHeader } from '@/components/ui/Card';
import { EmptyState, ErrorState, Spinner } from '@/components/ui/States';
import { useAdminSession } from '@/hooks/useAdminSession';
import { adminApi } from '@/services/adminApi';
import { errorMessage } from '@/services/api';
import type { ComplaintReport, ReportItem } from '@/types';

// Validated categorical pair (light surface): navy-500 / rail-500 — CVD ΔE 16, contrast ≥ 3:1.
const SERIES = { registered: 'var(--color-navy-500)', resolved: 'var(--color-rail-500)' };

const iso = (d: Date) => d.toISOString().slice(0, 10);
const monthsAgo = (n: number) => {
  const d = new Date();
  return iso(new Date(d.getFullYear(), d.getMonth() - n + 1, 1));
};
const PRESETS = [
  { label: '3 months', from: () => monthsAgo(3) },
  { label: '6 months', from: () => monthsAgo(6) },
  { label: '12 months', from: () => monthsAgo(12) },
];
const monthLabel = (m: string) => new Intl.DateTimeFormat('en-IN', { month: 'short', year: '2-digit' }).format(new Date(`${m}-01T00:00:00`));
const fmt = (n: number | null, suffix = '') => (n == null ? '—' : `${n.toLocaleString('en-IN')}${suffix}`);

export default function ReportsPage() {
  const { canSeeReports, admin } = useAdminSession();
  const [from, setFrom] = useState(monthsAgo(6));
  const [to, setTo] = useState(iso(new Date()));
  const [data, setData] = useState<ComplaintReport | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    setLoading(true);
    setError('');
    adminApi
      .report({ from, to })
      .then(setData)
      .catch((e) => setError(errorMessage(e)))
      .finally(() => setLoading(false));
  }, [from, to]);
  useEffect(() => {
    if (canSeeReports) load();
  }, [canSeeReports, load]);

  if (admin && !canSeeReports) return <EmptyState title="Restricted" description="Reports are available to administrators and viewers." />;

  const t = data?.totals;
  const resolvedPct = t && t.registered ? Math.round((t.resolved / t.registered) * 100) : null;

  return (
    <>
      <PageHeader title="Reports & analytics" description="Complaints registered in the selected period, how fast they were resolved, and what citizens thought." />

      {/* Filters — one row above the charts */}
      <Card className="mb-6 flex flex-wrap items-end gap-3 p-4">
        <label className="text-sm">
          <span className="mb-1 block font-medium text-slate-700">From</span>
          <input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} className="h-10 rounded-lg border border-slate-300 px-3 text-sm" />
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium text-slate-700">To</span>
          <input type="date" value={to} min={from} max={iso(new Date())} onChange={(e) => setTo(e.target.value)} className="h-10 rounded-lg border border-slate-300 px-3 text-sm" />
        </label>
        <div className="flex gap-1" role="group" aria-label="Quick ranges">
          {PRESETS.map((p) => {
            const active = from === p.from() && to === iso(new Date());
            return (
              <button
                key={p.label}
                type="button"
                onClick={() => {
                  setFrom(p.from());
                  setTo(iso(new Date()));
                }}
                className={`h-10 rounded-lg px-3 text-sm font-medium ${active ? 'bg-navy-800 text-white' : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'}`}
              >
                {p.label}
              </button>
            );
          })}
        </div>
        <a
          href={adminApi.reportExportUrl({ from, to })}
          className="ml-auto inline-flex h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-navy-800 hover:bg-slate-50"
        >
          <Download className="h-4 w-4" aria-hidden /> Export CSV
        </a>
      </Card>

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : !data ? (
        <Spinner label="Building report…" />
      ) : (
        <div className={`space-y-6 ${loading ? 'opacity-60' : ''}`}>
          {/* Headline numbers */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            <Kpi label="Registered" value={fmt(t!.registered)} />
            <Kpi label="Resolved / closed" value={fmt(t!.resolved)} note={resolvedPct != null ? `${resolvedPct}% of registered` : undefined} />
            <Kpi label="Avg. time to resolve" value={fmt(t!.avgResolutionHours, ' h')} />
            <Kpi label="Median time to resolve" value={fmt(t!.medianResolutionHours, ' h')} />
            <Kpi label="Resolved within SLA" value={fmt(t!.slaCompliancePercent, '%')} />
            <Kpi
              label="Citizen rating"
              value={data.feedback.averageRating == null ? '—' : `${data.feedback.averageRating} / 5`}
              note={`${data.feedback.count} rating(s)`}
            />
          </div>

          {data.totals.registered === 0 ? (
            <EmptyState title="No complaints in this period" description="Choose a wider date range." />
          ) : (
            <>
              <Card>
                <CardHeader title="Complaints per month" description="Registered vs resolved, by the month the complaint was registered." />
                <MonthlyChart data={data.monthly} />
              </Card>

              <div className="grid gap-6 xl:grid-cols-2">
                <Card>
                  <CardHeader title="By category" />
                  <BarList items={data.byCategory} />
                </Card>
                <Card>
                  <CardHeader title="By railway division" />
                  <BarList items={data.byDivision} />
                </Card>
                <Card>
                  <CardHeader title="By current status" />
                  <BarList items={data.byStatus} />
                </Card>
                <Card>
                  <CardHeader title="Citizen ratings" description={`${data.feedback.count} rating(s) in this period`} />
                  <BarList
                    items={[5, 4, 3, 2, 1].map((r) => ({ key: String(r), label: `${r} star${r > 1 ? 's' : ''}`, count: data.feedback.distribution[r] ?? 0 }))}
                    icon={<Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" aria-hidden />}
                    keepZero
                  />
                </Card>
              </div>

              <Card>
                <CardHeader title="Landlines with the most complaints" description="Lines that may need a permanent fix." />
                {data.topLandlines.length === 0 ? (
                  <EmptyState title="No data" />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[560px] text-left text-sm">
                      <thead className="bg-slate-50 text-xs tracking-wide text-slate-500 uppercase">
                        <tr>
                          <th className="px-4 py-3 font-medium">#</th>
                          <th className="px-4 py-3 font-medium">Landline</th>
                          <th className="px-4 py-3 font-medium">Office</th>
                          <th className="px-4 py-3 font-medium">Division</th>
                          <th className="px-4 py-3 text-right font-medium">Complaints</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {data.topLandlines.map((l, i) => (
                          <tr key={l.landlineNumber}>
                            <td className="px-4 py-3 text-slate-500">{i + 1}</td>
                            <td className="px-4 py-3 font-mono font-semibold text-navy-900">{l.landlineNumber}</td>
                            <td className="px-4 py-3">{l.officeName}</td>
                            <td className="px-4 py-3 text-slate-600">{l.railwayDivision}</td>
                            <td className="px-4 py-3 text-right font-semibold tabular-nums">{l.count}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>
            </>
          )}
        </div>
      )}
    </>
  );
}

function Kpi({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className="mt-1 font-display text-2xl font-bold text-navy-900 tabular-nums">{value}</p>
      {note && <p className="text-xs text-slate-500">{note}</p>}
    </div>
  );
}

/** Grouped vertical bars, two series, shared y-scale, legend + per-month hover tooltip + table view. */
function MonthlyChart({ data }: { data: ComplaintReport['monthly'] }) {
  const max = useMemo(() => Math.max(1, ...data.flatMap((d) => [d.registered, d.resolved])), [data]);
  const ticks = useMemo(() => {
    const step = Math.max(1, Math.ceil(max / 4));
    return Array.from({ length: 5 }, (_, i) => i * step).filter((v, i, a) => i === 0 || v <= Math.max(max, a[1]));
  }, [max]);
  const top = ticks[ticks.length - 1] || 1;
  const [hover, setHover] = useState<number | null>(null);

  return (
    <div className="px-5 py-4">
      <div className="mb-3 flex gap-4 text-xs text-slate-600" aria-hidden>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: SERIES.registered }} /> Registered
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: SERIES.resolved }} /> Resolved
        </span>
      </div>
      <div className="relative flex h-56 gap-2 pl-8" role="img" aria-label="Complaints per month — see the table below for values">
        {/* y grid */}
        {ticks.map((v) => (
          <div key={v} className="absolute right-0 left-8 border-t border-slate-100" style={{ bottom: `${(v / top) * 100}%` }}>
            <span className="absolute -top-2 -left-8 w-6 text-right text-[10px] text-slate-400 tabular-nums">{v}</span>
          </div>
        ))}
        {data.map((m, i) => (
          <div
            key={m.month}
            className="relative z-10 flex flex-1 items-end justify-center gap-[2px]"
            onMouseEnter={() => setHover(i)}
            onMouseLeave={() => setHover(null)}
          >
            {hover === i && <div className="absolute inset-y-0 -inset-x-1 rounded bg-slate-100/70" aria-hidden />}
            {(['registered', 'resolved'] as const).map((k) => (
              <div
                key={k}
                className="relative w-full max-w-5 rounded-t-[4px]"
                style={{ height: `${(m[k] / top) * 100}%`, minHeight: m[k] ? 2 : 0, background: SERIES[k] }}
              />
            ))}
            {hover === i && (
              <div className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-2 w-36 -translate-x-1/2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg">
                <p className="font-semibold text-slate-900">{monthLabel(m.month)}</p>
                <p className="mt-1 flex justify-between text-slate-600">
                  Registered <span className="font-semibold text-slate-900 tabular-nums">{m.registered}</span>
                </p>
                <p className="flex justify-between text-slate-600">
                  Resolved <span className="font-semibold text-slate-900 tabular-nums">{m.resolved}</span>
                </p>
              </div>
            )}
          </div>
        ))}
      </div>
      <div className="flex gap-2 pl-8">
        {data.map((m) => (
          <span key={m.month} className="flex-1 pt-1 text-center text-[11px] text-slate-500">
            {monthLabel(m.month)}
          </span>
        ))}
      </div>
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-xs font-semibold text-navy-700">Show as table</summary>
        <table className="mt-2 w-full max-w-md text-left text-xs">
          <thead className="text-slate-500">
            <tr>
              <th className="py-1">Month</th>
              <th className="py-1 text-right">Registered</th>
              <th className="py-1 text-right">Resolved</th>
            </tr>
          </thead>
          <tbody>
            {data.map((m) => (
              <tr key={m.month} className="border-t border-slate-100">
                <td className="py-1">{monthLabel(m.month)}</td>
                <td className="py-1 text-right tabular-nums">{m.registered}</td>
                <td className="py-1 text-right tabular-nums">{m.resolved}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}

/** Horizontal single-series bars with direct value labels. */
function BarList({ items, icon, keepZero }: { items: ReportItem[]; icon?: React.ReactNode; keepZero?: boolean }) {
  const shown = keepZero ? items : items.filter((i) => i.count > 0);
  const max = Math.max(1, ...shown.map((i) => i.count));
  if (!shown.length) return <EmptyState title="No data" />;
  return (
    <ul className="space-y-3 px-5 py-4">
      {shown.map((i) => (
        <li key={i.key} title={`${i.label}: ${i.count}`}>
          <div className="flex items-center justify-between text-sm">
            <span className="inline-flex items-center gap-1 text-slate-700">
              {icon}
              {i.label}
            </span>
            <span className="font-semibold text-slate-900 tabular-nums">{i.count}</span>
          </div>
          <div className="mt-1 h-2 rounded-full bg-slate-100" aria-hidden>
            <div className="h-2 rounded-full" style={{ width: `${(i.count / max) * 100}%`, background: SERIES.registered }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
