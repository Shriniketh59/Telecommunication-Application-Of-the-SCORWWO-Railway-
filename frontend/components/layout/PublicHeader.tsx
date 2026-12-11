import Link from 'next/link';
import { Building2, Clock, Mail, MapPin, MessageSquareWarning, Phone, ShieldCheck } from 'lucide-react';
import { Brand, BrandLogos } from './Brand';
import { CONTACT } from './contactInfo';

export function PublicHeader() {
  return (
    <header className="bg-white print:hidden">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2 focus:shadow">
        Skip to main content
      </a>
      <div className="mx-auto flex min-h-24 max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Brand />
        {/* Outlined pill buttons, in the style of india.gov.in / Ministry of Railways */}
        <div className="flex shrink-0 items-center gap-2">
          <Link
            href="/admin/login"
            className="inline-flex items-center gap-1.5 rounded-full border-2 border-navy-700 bg-white px-3.5 py-1.5 text-sm font-semibold text-navy-800 hover:bg-navy-50"
          >
            <ShieldCheck className="h-4 w-4" aria-hidden /> Admin
          </Link>
          <Link
            href="/complaint"
            className="inline-flex items-center gap-1.5 rounded-full border-2 border-rail-600 bg-rail-600 px-3.5 py-1.5 text-sm font-semibold text-white shadow-sm hover:border-rail-700 hover:bg-rail-700"
          >
            <MessageSquareWarning className="h-4 w-4" aria-hidden /> Complaint
          </Link>
        </div>
      </div>
      <div className="rail-band" aria-hidden />
    </header>
  );
}

export function PublicFooter() {
  return (
    <footer className="mt-auto bg-navy-950 text-navy-200 print:hidden">
      <div className="rail-band" aria-hidden />
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-2 lg:grid-cols-4">
        <div className="lg:col-span-1">
          <BrandLogos size={56} />
          <p className="mt-4 text-sm font-semibold text-white">Railway Landline Directory</p>
          <p className="mt-1 text-xs leading-relaxed">
            Landline search and complaint management for South Coast Railway, Vijayawada Division, with the South Coast Railway Women&apos;s Welfare
            Organisation (SCoRWWO).
          </p>
        </div>
        <div>
          <p className="text-xs font-semibold tracking-wider text-white uppercase">Quick links</p>
          <ul className="mt-4 space-y-2 text-sm">
            <li><Link href="/" className="hover:text-white">Home</Link></li>
            <li><Link href="/about" className="hover:text-white">About us &amp; network map</Link></li>
            <li><Link href="/directory" className="hover:text-white">Browse directory &amp; map</Link></li>
            <li><Link href="/notices" className="hover:text-white">Notices &amp; news</Link></li>
            <li><Link href="/contact" className="hover:text-white">Contact us</Link></li>
          </ul>
        </div>
        <div>
          <p className="text-xs font-semibold tracking-wider text-white uppercase">Complaints</p>
          <ul className="mt-4 space-y-2 text-sm">
            <li><Link href="/complaint" className="hover:text-white">Register a complaint</Link></li>
            <li><Link href="/track" className="hover:text-white">Track complaint status</Link></li>
            <li><Link href="/admin/login" className="hover:text-white">Admin sign in</Link></li>
          </ul>
        </div>
        <div>
          <p className="text-xs font-semibold tracking-wider text-white uppercase">Contact</p>
          <ul className="mt-4 space-y-3 text-sm">
            <li className="flex gap-2">
              <Building2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> <span className="font-semibold text-white">{CONTACT.orgName}</span>
            </li>
            <li className="flex gap-2">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> <span>{CONTACT.addressShort}</span>
            </li>
            <li className="flex gap-2">
              <Phone className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              <a href={`tel:${CONTACT.officePhoneTel}`} className="hover:text-white">{CONTACT.officePhone}</a>
            </li>
            <li className="flex gap-2">
              <Mail className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              <a href={`mailto:${CONTACT.email}`} className="break-all hover:text-white">{CONTACT.email}</a>
            </li>
            <li className="flex gap-2">
              <Clock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> <span>Mon–Fri 9 AM–5 PM · Sat 9 AM–1 PM</span>
            </li>
          </ul>
        </div>
      </div>
      {/* Government-portal style footer link row */}
      <div className="border-t border-white/10 bg-navy-900">
        <ul className="mx-auto flex max-w-7xl flex-wrap justify-center gap-x-1 gap-y-1 px-4 py-3 text-xs sm:px-6">
          {[
            ['/about', 'About Us'],
            ['/about/faq', 'Help & FAQ'],
            ['/contact', 'Feedback'],
            ['/contact', 'Contact Us'],
            ['/about/network', 'Network Map'],
            ['/admin/login', 'Admin Login'],
          ].map(([href, label], i) => (
            <li key={label} className="flex items-center">
              {i > 0 && <span aria-hidden className="mx-2 h-3 w-px bg-navy-600" />}
              <Link href={href} className="hover:text-white hover:underline">
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-7xl flex-col items-center gap-1 px-4 py-4 text-center text-xs text-navy-300 sm:px-6">
          <p>
            Content owned and maintained by the South Coast Railway Women&apos;s Welfare Organisation (SCoRWWO), Vijayawada Division.
          </p>
          <p>
            © {new Date().getFullYear()} SCoRWWO · Railway Helpline 139 · Last updated:{' '}
            {new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' }).format(new Date())}
          </p>
        </div>
      </div>
    </footer>
  );
}
