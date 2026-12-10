'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Palette } from 'lucide-react';

export const THEMES = [
  { id: 'classic', name: 'Classic Navy', note: 'Navy & railway red', colors: ['#10264b', '#c8102e', '#f8fafc'] },
  { id: 'heritage', name: 'Heritage', note: 'Maroon & gold, serif', colors: ['#5f1831', '#a86f0a', '#faf6ef'] },
  { id: 'indigo', name: 'Modern Indigo', note: 'Like the SCoRWWO site', colors: ['#312e81', '#059669', '#f8fafc'] },
  { id: 'coastal', name: 'Coastal Teal', note: 'Teal & orange, flat', colors: ['#12444b', '#d9560b', '#f4f8f8'] },
] as const;

export type ThemeId = (typeof THEMES)[number]['id'];
const KEY = 'rly-theme';

/** Runs before paint (inlined in <head>) so the saved style shows without a flash. */
export const themeInitScript = `try{var t=localStorage.getItem('${KEY}');if(t&&t!=='classic')document.documentElement.dataset.theme=t}catch(e){}`;

function apply(id: ThemeId) {
  if (id === 'classic') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = id;
  try {
    localStorage.setItem(KEY, id);
  } catch {
    /* private mode */
  }
}

/** Floating "Style" button to preview and pick a look. Choice is saved in this browser. */
export function ThemePicker() {
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState<ThemeId>('classic');
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setCurrent((document.documentElement.dataset.theme as ThemeId) || 'classic');
    const onClick = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  return (
    <div ref={ref} className="fixed bottom-4 left-4 z-40 print:hidden">
      {open && (
        <div role="dialog" aria-label="Choose a style" className="mb-2 w-64 rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
          <p className="px-2 pt-1 pb-2 text-xs font-semibold tracking-wider text-slate-500 uppercase">Website style</p>
          {THEMES.map((t) => (
            <button
              key={t.id}
              onClick={() => {
                apply(t.id);
                setCurrent(t.id);
              }}
              aria-pressed={current === t.id}
              className={`flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left hover:bg-slate-50 ${current === t.id ? 'bg-slate-100' : ''}`}
            >
              <span className="flex overflow-hidden rounded-md ring-1 ring-slate-200" aria-hidden>
                {t.colors.map((c) => (
                  <span key={c} className="h-7 w-4" style={{ backgroundColor: c }} />
                ))}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-slate-900">{t.name}</span>
                <span className="block text-xs text-slate-500">{t.note}</span>
              </span>
              {current === t.id && <Check className="h-4 w-4 text-slate-700" aria-hidden />}
            </button>
          ))}
        </div>
      )}
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="inline-flex items-center gap-2 rounded-full bg-navy-900 px-4 py-2.5 text-sm font-semibold text-white shadow-lg ring-2 ring-white hover:bg-navy-800"
      >
        <Palette className="h-4 w-4" aria-hidden /> Style
      </button>
    </div>
  );
}
