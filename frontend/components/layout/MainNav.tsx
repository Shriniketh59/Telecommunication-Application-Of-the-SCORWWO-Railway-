'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronDown, Menu, X } from 'lucide-react';
import { ABOUT_SECTIONS } from '@/components/about/sections';

const LINKS = [
  { href: '/', label: 'Home', exact: true },
  { href: '/about', label: 'About Us', children: ABOUT_SECTIONS },
  { href: '/directory', label: 'Directory' },
  { href: '/notices', label: 'Notices' },
  { href: '/complaint', label: 'Register Complaint' },
  { href: '/track', label: 'Track Complaint' },
  { href: '/saved', label: 'My Numbers' },
  { href: '/contact', label: 'Contact Us' },
] as const;

/** Navy menu bar under the header, in the style of Indian Railways portals. */
export function MainNav() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [dropdown, setDropdown] = useState(false);
  const dropRef = useRef<HTMLLIElement>(null);

  useEffect(() => {
    setOpen(false);
    setDropdown(false);
  }, [pathname]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => !dropRef.current?.contains(e.target as Node) && setDropdown(false);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setDropdown(false);
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  const active = (href: string, exact?: boolean) => (exact ? pathname === href : pathname.startsWith(href));
  const linkCls = (on: boolean) =>
    `flex items-center gap-1 border-b-4 px-3 py-3.5 text-[12px] font-semibold tracking-[0.06em] whitespace-nowrap uppercase lg:px-4 lg:text-[12.5px] ${
      on ? 'border-rail-500 bg-navy-900' : 'border-transparent hover:border-navy-400 hover:bg-navy-700'
    }`;

  return (
    <nav className="bg-navy-800 text-white" aria-label="Main">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 sm:px-6">
        <ul className="hidden md:flex">
          {LINKS.map((l) =>
            'children' in l ? (
              <li
                key={l.href}
                ref={dropRef}
                className="relative"
                onMouseEnter={() => setDropdown(true)}
                onMouseLeave={() => setDropdown(false)}
              >
                <button
                  type="button"
                  className={linkCls(active(l.href))}
                  aria-expanded={dropdown}
                  aria-haspopup="true"
                  onClick={() => setDropdown(true)}
                >
                  {l.label} <ChevronDown className={`h-4 w-4 transition-transform ${dropdown ? 'rotate-180' : ''}`} aria-hidden />
                </button>
                {dropdown && (
                  <div className="absolute top-full left-0 z-40 w-72 pt-0">
                    <ul className="overflow-hidden rounded-b-xl border-t-4 border-rail-600 bg-white py-2 text-slate-800 shadow-xl">
                      {l.children.map((c) => (
                        <li key={c.href}>
                          <Link
                            href={c.href}
                            aria-current={pathname === c.href ? 'page' : undefined}
                            className={`block px-4 py-2.5 hover:bg-navy-50 ${pathname === c.href ? 'bg-navy-50' : ''}`}
                          >
                            <span className="block text-sm font-semibold text-navy-900">{c.label}</span>
                            <span className="block text-xs text-slate-500">{c.blurb}</span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </li>
            ) : (
              <li key={l.href}>
                <Link href={l.href} aria-current={active(l.href, 'exact' in l) ? 'page' : undefined} className={linkCls(active(l.href, 'exact' in l))}>
                  {l.label}
                </Link>
              </li>
            ),
          )}
        </ul>
        <button
          className="flex items-center gap-2 py-3 text-sm font-semibold md:hidden"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls="mobile-menu"
        >
          {open ? <X className="h-5 w-5" aria-hidden /> : <Menu className="h-5 w-5" aria-hidden />} Menu
        </button>
        <span className="hidden py-3 text-xs whitespace-nowrap text-navy-200 xl:block">
          Railway Helpline: <strong className="text-white">139</strong>
        </span>
      </div>

      {open && (
        <ul id="mobile-menu" className="max-h-[70vh] overflow-y-auto border-t border-navy-700 md:hidden">
          {LINKS.map((l) => (
            <li key={l.href}>
              <Link
                href={l.href}
                aria-current={active(l.href, 'exact' in l) ? 'page' : undefined}
                className={`block border-l-4 px-5 py-3 text-sm font-medium ${active(l.href, 'exact' in l) ? 'border-rail-500 bg-navy-900' : 'border-transparent'}`}
              >
                {l.label}
              </Link>
              {'children' in l && (
                <ul className="bg-navy-900/60">
                  {l.children
                    .filter((c) => c.href !== '/about')
                    .map((c) => (
                      <li key={c.href}>
                        <Link
                          href={c.href}
                          className={`block py-2.5 pr-5 pl-10 text-sm ${pathname === c.href ? 'text-white' : 'text-navy-200'}`}
                        >
                          {c.label}
                        </Link>
                      </li>
                    ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}
    </nav>
  );
}
