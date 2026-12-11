import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { ReactNode } from 'react';

export function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <p className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.14em] text-rail-600 uppercase">
      <span className="h-px w-6 bg-rail-600" aria-hidden />
      {children}
    </p>
  );
}

export function Rule({ center }: { center?: boolean }) {
  return <div className={`mt-3 h-1 w-14 rounded bg-rail-600 ${center ? 'mx-auto' : ''}`} aria-hidden />;
}

export function SectionHeading({ eyebrow, title, intro, center }: { eyebrow: string; title: string; intro?: ReactNode; center?: boolean }) {
  return (
    <div className={center ? 'text-center' : ''}>
      <Eyebrow>{eyebrow}</Eyebrow>
      <h2 className="mt-1 text-2xl font-bold text-navy-900 sm:text-3xl">{title}</h2>
      <Rule center={center} />
      {intro && <p className={`mt-4 text-slate-600 ${center ? 'mx-auto max-w-3xl' : 'max-w-3xl'}`}>{intro}</p>}
    </div>
  );
}

export function IconCard({ icon, title, children, tone = 'navy' }: { icon: ReactNode; title: string; children: ReactNode; tone?: 'navy' | 'rail' }) {
  return (
    <div className={`rounded-2xl border-t-4 bg-white p-6 shadow-md ${tone === 'rail' ? 'border-rail-600' : 'border-navy-700'}`}>
      <span className={`flex h-11 w-11 items-center justify-center rounded-lg text-white ${tone === 'rail' ? 'bg-rail-600' : 'bg-navy-800'}`}>{icon}</span>
      <h3 className="mt-4 text-lg font-bold text-navy-900">{title}</h3>
      <div className="mt-2 text-sm leading-relaxed text-slate-600">{children}</div>
    </div>
  );
}

/** "Continue to the next page" link at the bottom of each About page. */
export function NextSection({ href, label, blurb }: { href: string; label: string; blurb: string }) {
  return (
    <div className="mx-auto max-w-7xl px-4 pb-14 sm:px-6">
      <Link href={href} className="group flex items-center justify-between gap-4 rounded-2xl bg-navy-900 p-6 text-white hover:bg-navy-800 sm:p-8">
        <span>
          <span className="block text-xs font-semibold tracking-wider text-navy-200 uppercase">Next in About Us</span>
          <span className="mt-1 block text-xl font-bold">{label}</span>
          <span className="block text-sm text-navy-200">{blurb}</span>
        </span>
        <ArrowRight className="h-6 w-6 shrink-0 transition-transform group-hover:translate-x-1" aria-hidden />
      </Link>
    </div>
  );
}
