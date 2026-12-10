'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, X } from 'lucide-react';

const LINKS = [
  { href: '/', label: 'Home', exact: true },
  { href: '/about', label: 'About Us' },
  { href: '/search', label: 'Landline Directory' },
  { href: '/complaint', label: 'Register Complaint' },
  { href: '/track', label: 'Track Complaint' },
  { href: '/contact', label: 'Contact Us' },
];

/** Navy menu bar under the header, in the style of Indian Railways portals. */
export function MainNav() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);

  const active = (href: string, exact?: boolean) => (exact ? pathname === href : pathname.startsWith(href));

  return (
    <nav className="bg-navy-800 text-white" aria-label="Main">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 sm:px-6">
        <ul className="hidden md:flex">
          {LINKS.map((l) => (
            <li key={l.href}>
              <Link
                href={l.href}
                aria-current={active(l.href, l.exact) ? 'page' : undefined}
                className={`block border-b-4 px-4 py-3 text-sm font-semibold tracking-wide ${
                  active(l.href, l.exact) ? 'border-rail-500 bg-navy-900' : 'border-transparent hover:border-navy-400 hover:bg-navy-700'
                }`}
              >
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
        <button
          className="flex items-center gap-2 py-3 text-sm font-semibold md:hidden"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls="mobile-menu"
        >
          {open ? <X className="h-5 w-5" aria-hidden /> : <Menu className="h-5 w-5" aria-hidden />} Menu
        </button>
        <span className="hidden py-3 text-xs text-navy-200 lg:block">
          Railway Helpline: <strong className="text-white">139</strong>
        </span>
      </div>
      {open && (
        <ul id="mobile-menu" className="border-t border-navy-700 md:hidden">
          {LINKS.map((l) => (
            <li key={l.href}>
              <Link
                href={l.href}
                aria-current={active(l.href, l.exact) ? 'page' : undefined}
                className={`block border-l-4 px-5 py-3 text-sm font-medium ${active(l.href, l.exact) ? 'border-rail-500 bg-navy-900' : 'border-transparent'}`}
              >
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </nav>
  );
}
