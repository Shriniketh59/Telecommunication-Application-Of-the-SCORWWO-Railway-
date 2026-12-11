import Link from 'next/link';
import { ChevronRight } from 'lucide-react';

/** Title band with the train photograph, used on inner public pages. */
export function PageBanner({ title, description, crumb }: { title: string; description?: string; crumb: string }) {
  return (
    <section className="train-bg text-white print:hidden">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14">
        <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-xs text-navy-200">
          <Link href="/" className="hover:text-white">Home</Link>
          <ChevronRight className="h-3 w-3" aria-hidden />
          <span className="text-white">{crumb}</span>
        </nav>
        <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
        {description && <p className="mt-2 max-w-2xl text-sm text-navy-100 sm:text-base">{description}</p>}
        <div className="mt-4 h-1 w-16 rounded bg-rail-600" aria-hidden />
      </div>
    </section>
  );
}
