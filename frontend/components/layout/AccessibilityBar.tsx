'use client';

import { useEffect, useState } from 'react';
import { Contrast, PhoneCall } from 'lucide-react';
import { A11Y_KEY, CONTRAST_CLASS, SIZE_CLASSES } from './initScripts';

type Size = keyof typeof SIZE_CLASSES;
const KEY = A11Y_KEY;

function apply(size: Size, contrast: boolean) {
  const cl = document.documentElement.classList;
  Object.values(SIZE_CLASSES).forEach((c) => c && cl.remove(c));
  if (SIZE_CLASSES[size]) cl.add(SIZE_CLASSES[size]);
  cl.toggle(CONTRAST_CLASS, contrast);
  try {
    localStorage.setItem(KEY, JSON.stringify({ size, contrast }));
  } catch {
    /* ignore */
  }
}

/** Government-portal style utility bar: skip link, text size and contrast controls, helpline. */
export function AccessibilityBar() {
  const [size, setSize] = useState<Size>('md');
  const [contrast, setContrast] = useState(false);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
      if (saved.size in SIZE_CLASSES) setSize(saved.size);
      setContrast(Boolean(saved.contrast));
    } catch {
      /* ignore */
    }
  }, []);

  const change = (s: Size, c = contrast) => {
    setSize(s);
    setContrast(c);
    apply(s, c);
  };

  const order: Size[] = ['sm', 'md', 'lg', 'xl'];
  const idx = order.indexOf(size);
  const btn = 'flex h-7 min-w-7 items-center justify-center rounded px-1.5 font-semibold hover:bg-slate-200 disabled:opacity-40 disabled:hover:bg-transparent';

  return (
    <div className="border-b border-slate-200 bg-slate-100 text-xs text-slate-700">
      <div className="mx-auto flex h-9 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
        <a href="#main" className="font-medium hover:text-navy-800 hover:underline">
          Skip to main content
        </a>
        <div className="flex items-center gap-1 sm:gap-3">
          <span className="hidden items-center gap-1.5 font-medium sm:flex">
            <PhoneCall className="h-3.5 w-3.5 text-rail-600" aria-hidden /> Helpline 139
          </span>
          <span aria-hidden className="hidden h-4 w-px bg-slate-300 sm:block" />
          <div className="flex items-center" role="group" aria-label="Text size">
            <button type="button" className={btn} onClick={() => change(order[idx - 1])} disabled={idx === 0} aria-label="Decrease text size">
              A<sup>−</sup>
            </button>
            <button type="button" className={`${btn} ${size === 'md' ? 'bg-white shadow-sm' : ''}`} onClick={() => change('md')} aria-label="Normal text size">
              A
            </button>
            <button
              type="button"
              className={btn}
              onClick={() => change(order[idx + 1])}
              disabled={idx === order.length - 1}
              aria-label="Increase text size"
            >
              A<sup>+</sup>
            </button>
          </div>
          <span aria-hidden className="h-4 w-px bg-slate-300" />
          <button
            type="button"
            onClick={() => change(size, !contrast)}
            aria-pressed={contrast}
            className={`flex h-7 items-center gap-1 rounded px-2 font-semibold hover:bg-slate-200 ${contrast ? 'bg-navy-800 text-white hover:bg-navy-900' : ''}`}
          >
            <Contrast className="h-3.5 w-3.5" aria-hidden /> <span className="hidden sm:inline">High contrast</span>
          </button>
        </div>
      </div>
    </div>
  );
}
