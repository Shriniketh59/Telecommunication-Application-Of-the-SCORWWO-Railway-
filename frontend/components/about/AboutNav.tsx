'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ABOUT_SECTIONS } from './sections';

/** Tab bar for the About Us sub-pages (scrolls sideways on small screens). */
export function AboutNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="About Us sections" className="border-b border-slate-200 bg-white">
      <ul className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 sm:px-6">
        {ABOUT_SECTIONS.map((s) => {
          const active = pathname === s.href;
          return (
            <li key={s.href} className="shrink-0">
              <Link
                href={s.href}
                aria-current={active ? 'page' : undefined}
                className={`block border-b-[3px] px-4 py-3.5 text-sm font-semibold whitespace-nowrap ${
                  active ? 'border-rail-600 text-navy-900' : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-navy-800'
                }`}
              >
                {s.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
