'use client';

import { useEffect, useState } from 'react';
import { AlertTriangle, ChevronDown, Clock } from 'lucide-react';
import { publicApi } from '@/services/publicApi';
import { formatDateTime } from '@/services/constants';
import { outageScope } from '@/services/outages';
import type { Outage } from '@/types';

const REFRESH_MS = 60_000;

/** Site-wide strip showing known outages. Refreshes every minute; hidden when there are none. */
export function OutageBanner() {
  const [items, setItems] = useState<Outage[]>([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let alive = true;
    const load = () =>
      publicApi
        .outages()
        .then((r) => alive && setItems(r.items))
        .catch(() => {});
    load();
    const t = setInterval(load, REFRESH_MS);
    const onFocus = () => load();
    window.addEventListener('focus', onFocus);
    return () => {
      alive = false;
      clearInterval(t);
      window.removeEventListener('focus', onFocus);
    };
  }, []);

  if (!items.length) return null;
  const first = items[0];

  return (
    <section aria-label="Known outages" className="border-b border-amber-300 bg-amber-50 text-amber-950 print:hidden">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="flex w-full items-center gap-3 py-2.5 text-left text-sm"
        >
          <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600" aria-hidden />
          <span className="min-w-0 flex-1">
            <strong className="font-semibold">Known outage{items.length > 1 ? `s (${items.length})` : ''}:</strong> {first.title}
            {first.expectedRestoreAt && <span className="text-amber-800"> · expected back {formatDateTime(first.expectedRestoreAt)}</span>}
          </span>
          <span className="hidden shrink-0 text-xs font-semibold text-amber-800 sm:inline">No need to report these lines</span>
          <ChevronDown className={`h-4 w-4 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden />
        </button>
        {open && (
          <ul className="space-y-2 pb-3">
            {items.map((o) => (
              <li key={o.id} className="rounded-lg border border-amber-200 bg-white px-4 py-3 text-sm">
                <p className="font-semibold text-slate-900">{o.title}</p>
                {o.details && <p className="mt-0.5 text-slate-600">{o.details}</p>}
                <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                  <span>Affects: {outageScope(o)}</span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" aria-hidden /> Since {formatDateTime(o.startedAt)}
                  </span>
                  {o.expectedRestoreAt && <span>Expected back {formatDateTime(o.expectedRestoreAt)}</span>}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
