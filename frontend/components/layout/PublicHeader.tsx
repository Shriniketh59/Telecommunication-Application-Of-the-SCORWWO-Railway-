import Link from 'next/link';
import { Building2, Clock, Mail, MapPin, MessageSquareWarning, Phone, ShieldCheck } from 'lucide-react';
import { Brand, BrandLogos } from './Brand';
import { CONTACT } from './contactInfo';

export function PublicHeader() {
  return (
    <header className="bg-white">
      <div className="mx-auto flex min-h-24 max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Brand />
        <div className="flex shrink-0 items-center gap-2">
          <Link
            href="/admin/login"
            className="inline-flex items-center gap-1.5 rounded-md border-2 border-navy-700 px-3 py-2 text-sm font-semibold text-navy-800 hover:bg-navy-50"
          >
            <ShieldCheck className="h-4 w-4" aria-hidden /> Admin
          </Link>
          <Link
            href="/complaint"
            className="inline-flex items-center gap-1.5 rounded-md border-2 border-rail-600 bg-rail-600 px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-rail-700"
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
    <footer className="mt-auto bg-navy-950 text-navy-200">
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
            <li><Link href="/search" className="hover:text-white">Landline directory</Link></li>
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
      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-7xl flex-col gap-1 px-4 py-4 text-xs text-navy-300 sm:flex-row sm:justify-between sm:px-6">
          <p>© {new Date().getFullYear()} South Coast Railway Women&apos;s Welfare Organisation (SCoRWWO), Vijayawada Division.</p>
          <p>Railway Helpline: 139</p>
        </div>
      </div>
    </footer>
  );
}
