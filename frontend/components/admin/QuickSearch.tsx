'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ClipboardList, CornerDownLeft, LayoutGrid, Phone, Search, X } from 'lucide-react';
import { useDebounce } from '@/hooks/useDebounce';
import { adminApi } from '@/services/adminApi';
import type { QuickSearchResult } from '@/types';

interface Item {
  key: string;
  group: 'Pages' | 'Complaints' | 'Landlines';
  title: string;
  subtitle?: string;
  href: string;
}

/** Ctrl/⌘+K command palette: jump to any admin page, complaint or landline. */
export function QuickSearch({ pages, open, onClose }: { pages: { href: string; label: string }[]; open: boolean; onClose: () => void }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState('');
  const [res, setRes] = useState<QuickSearchResult | null>(null);
  const [active, setActive] = useState(0);
  const dq = useDebounce(q.trim(), 200);

  useEffect(() => {
    if (open) {
      setQ('');
      setRes(null);
      setActive(0);
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [open]);

  useEffect(() => {
    if (dq.length < 2) {
      setRes(null);
      return;
    }
    const ctrl = new AbortController();
    adminApi
      .quickSearch(dq, ctrl.signal)
      .then(setRes)
      .catch(() => {});
    return () => ctrl.abort();
  }, [dq]);

  const items: Item[] = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const pageItems = pages
      .filter((p) => !needle || p.label.toLowerCase().includes(needle))
      .slice(0, needle ? 4 : 8)
      .map((p) => ({ key: `p-${p.href}`, group: 'Pages' as const, title: p.label, href: p.href }));
    const complaints = (res?.complaints ?? []).map((c) => ({
      key: `c-${c.id}`,
      group: 'Complaints' as const,
      title: c.complaintNumber,
      subtitle: `${c.landline.landlineNumber} · ${c.landline.officeName} · ${c.statusLabel}`,
      href: `/admin/complaints/${c.id}`,
    }));
    const lines = (res?.landlines ?? []).map((l) => ({
      key: `l-${l.id}`,
      group: 'Landlines' as const,
      title: l.landlineNumber,
      subtitle: `${l.officeName} · ${l.railwayDivision}`,
      href: `/admin/landlines?q=${encodeURIComponent(l.landlineNumber)}`,
    }));
    return [...complaints, ...lines, ...pageItems];
  }, [q, res, pages]);

  useEffect(() => setActive(0), [items.length]);

  const go = (it?: Item) => {
    if (!it) return;
    onClose();
    router.push(it.href);
  };

  if (!open) return null;

  const icon = { Pages: LayoutGrid, Complaints: ClipboardList, Landlines: Phone };
  let lastGroup = '';

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-navy-950/40 p-4 pt-[12vh]" onMouseDown={onClose} role="presentation">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Quick search"
        className="w-full max-w-xl overflow-hidden rounded-xl bg-white shadow-2xl"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-slate-200 px-4">
          <Search className="h-5 w-5 text-slate-400" aria-hidden />
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose();
              else if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActive((a) => Math.min(a + 1, items.length - 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActive((a) => Math.max(a - 1, 0));
              } else if (e.key === 'Enter') {
                e.preventDefault();
                go(items[active]);
              }
            }}
            placeholder="Complaint ID, landline number, office or page…"
            aria-label="Search"
            maxLength={60}
            className="h-14 flex-1 bg-transparent text-base outline-none placeholder:text-slate-400"
          />
          <button onClick={onClose} aria-label="Close" className="rounded p-1 text-slate-400 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>
        <ul className="max-h-[50vh] overflow-y-auto py-2" role="listbox">
          {items.length === 0 && <li className="px-4 py-6 text-center text-sm text-slate-500">{dq.length >= 2 ? 'Nothing found' : 'Type to search'}</li>}
          {items.map((it, i) => {
            const Icon = icon[it.group];
            const header = it.group !== lastGroup ? it.group : null;
            lastGroup = it.group;
            return (
              <li key={it.key} role="option" aria-selected={i === active}>
                {header && <p className="px-4 pt-2 pb-1 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">{header}</p>}
                <button
                  onMouseEnter={() => setActive(i)}
                  onClick={() => go(it)}
                  className={`flex w-full items-center gap-3 px-4 py-2 text-left ${i === active ? 'bg-navy-50' : ''}`}
                >
                  <Icon className="h-4 w-4 shrink-0 text-navy-600" aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className={`block text-sm font-semibold text-navy-900 ${it.group !== 'Pages' ? 'font-mono' : ''}`}>{it.title}</span>
                    {it.subtitle && <span className="block truncate text-xs text-slate-500">{it.subtitle}</span>}
                  </span>
                  {i === active && <CornerDownLeft className="h-4 w-4 text-slate-400" aria-hidden />}
                </button>
              </li>
            );
          })}
        </ul>
        <p className="border-t border-slate-100 bg-slate-50 px-4 py-2 text-[11px] text-slate-500">↑ ↓ to move · Enter to open · Esc to close</p>
      </div>
    </div>
  );
}
