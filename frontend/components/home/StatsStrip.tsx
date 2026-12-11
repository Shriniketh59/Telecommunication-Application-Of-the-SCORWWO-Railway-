'use client';

import { useEffect, useState } from 'react';
import { Building2, CheckCircle2, Phone, PhoneCall } from 'lucide-react';
import { publicApi } from '@/services/publicApi';
import type { PublicStats } from '@/types';

/** Live numbers from the directory database (aggregates only). Hidden if the API is unreachable. */
export function StatsStrip() {
  const [stats, setStats] = useState<PublicStats | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    publicApi
      .stats()
      .then(setStats)
      .catch(() => setFailed(true));
  }, []);

  if (failed) return null;

  const n = (v: number | undefined) => (v === undefined ? '—' : v.toLocaleString('en-IN'));
  const tiles = [
    { icon: <Phone className="h-5 w-5" />, value: n(stats?.landlines), label: 'Landlines in the directory' },
    { icon: <PhoneCall className="h-5 w-5" />, value: n(stats?.activeLandlines), label: 'Lines currently active' },
    { icon: <Building2 className="h-5 w-5" />, value: n(stats?.departments), label: `Departments · ${n(stats?.divisions)} division(s)` },
    {
      icon: <CheckCircle2 className="h-5 w-5" />,
      value: n(stats?.complaintsResolved),
      label: `Complaints resolved of ${n(stats?.complaintsRegistered)} registered`,
    },
  ];

  return (
    <section aria-label="Directory at a glance" className="mx-auto mt-10 max-w-6xl px-4 sm:px-6">
      <ul className="grid grid-cols-2 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg lg:grid-cols-4">
        {tiles.map((t, i) => (
          <li
            key={t.label}
            className={`flex items-center gap-3 p-4 sm:p-5 ${i % 2 ? 'border-l border-slate-100' : ''} ${i > 1 ? 'border-t border-slate-100 lg:border-t-0' : ''} ${
              i === 2 ? 'lg:border-l' : ''
            }`}
          >
            <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${i === 3 ? 'bg-rail-50 text-rail-600' : 'bg-navy-50 text-navy-700'}`}>
              {t.icon}
            </span>
            <span className="min-w-0">
              <span className={`block font-display text-2xl font-bold tabular-nums text-navy-900 ${stats ? '' : 'animate-pulse text-slate-300'}`}>
                {t.value}
              </span>
              <span className="block text-xs leading-snug text-slate-500">{t.label}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
