import Link from 'next/link';
import { NetworkMap } from '@/components/about/NetworkMap';
import { ArrowRight, ClipboardList, Mail, MapPin, MessageSquareWarning, Phone, PhoneCall, Search, ShieldCheck, Zap } from 'lucide-react';
import { SearchBar } from '@/components/search/SearchBar';
import { BrandLogos } from '@/components/layout/Brand';
import { CONTACT } from '@/components/layout/contactInfo';

export default function HomePage() {
  return (
    <>
      {/* Hero */}
      <section className="train-bg-center text-white">
        <div className="mx-auto flex min-h-[540px] max-w-4xl flex-col items-center justify-center px-4 py-14 text-center sm:px-6 sm:py-20">
          <BrandLogos size={84} gap="gap-4" />
          <p className="mt-5 text-xs font-semibold tracking-[0.2em] text-rail-100 uppercase drop-shadow">South Coast Railway · Vijayawada Division</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight drop-shadow sm:text-5xl">Railway Landline Directory</h1>
          <p className="mt-3 max-w-2xl text-base text-navy-100 drop-shadow sm:text-lg">
            Search by full or partial number to see the office, department, division and line status.
          </p>
          <div className="mt-8 w-full max-w-3xl rounded-2xl bg-white/10 p-2 shadow-2xl ring-1 ring-white/20 backdrop-blur-md sm:p-3">
            <SearchBar autoFocus />
          </div>
          <p className="mt-4 text-xs text-navy-100">Tip: type part of a number, such as the last 4–6 digits.</p>
        </div>
      </section>

      {/* Info strip */}
      <div className="bg-rail-600 text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-8 gap-y-1 px-4 py-2.5 text-sm sm:px-6">
          <span className="flex items-center gap-2 font-semibold">
            <PhoneCall className="h-4 w-4" aria-hidden /> Railway Helpline 139
          </span>
          <span className="hidden sm:inline">Landline faulty? Register a complaint online — no account needed.</span>
          <Link href="/complaint" className="font-semibold underline underline-offset-2 hover:no-underline">
            Register now →
          </Link>
        </div>
      </div>

      {/* Services */}
      <section className="mx-auto max-w-7xl px-4 pt-12 sm:px-6">
        <SectionTitle eyebrow="Online services" title="What you can do here" />
        <div className="mt-8 grid gap-5 sm:grid-cols-3">
          <ServiceCard href="/search" icon={<Search className="h-6 w-6" />} title="Landline directory" text="Exact and partial number search with instant suggestions." />
          <ServiceCard
            href="/complaint"
            icon={<MessageSquareWarning className="h-6 w-6" />}
            title="Register a complaint"
            text="Report a dead line, call problems or poor voice quality. No account needed."
            accent
          />
          <ServiceCard href="/track" icon={<ClipboardList className="h-6 w-6" />} title="Track a complaint" text="Use your complaint ID and registered mobile number with an OTP." />
        </div>
      </section>

      {/* About teaser with map */}
      <section className="mx-auto mt-16 max-w-7xl px-4 sm:px-6">
        <div className="grid items-center gap-10 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm lg:grid-cols-2">
          <div className="p-6 sm:p-10">
            <p className="text-xs font-semibold tracking-wider text-rail-600 uppercase">About us</p>
            <h2 className="mt-2 text-2xl font-bold text-navy-900 sm:text-3xl">South Coast Railway, Vijayawada Division</h2>
            <p className="mt-4 text-slate-600">
              South Coast Railway (SCoR) is the 18th zone of Indian Railways, with its headquarters at Visakhapatnam. The Vijayawada Division sits at the
              heart of its network, where the main lines from Visakhapatnam, Chennai and Guntur meet.
            </p>
            <p className="mt-3 text-slate-600">
              This portal, run with SCoRWWO, keeps the division&apos;s office landlines easy to find and gets faults reported and fixed quickly.
            </p>
            <Link href="/about" className="mt-6 inline-flex items-center gap-2 rounded-md bg-navy-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-navy-900">
              Read more &amp; view network map <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
          <Link href="/about#network-map" className="group block border-t border-slate-200 lg:border-t-0 lg:border-l" aria-label="View the SCoR network map">
            <NetworkMap compact />
          </Link>
        </div>
      </section>

      {/* Why */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="grid gap-8 md:grid-cols-3">
          <Feature icon={<Zap className="h-5 w-5" />} title="Fast search" text="Results appear in milliseconds, with the closest match shown first." />
          <Feature icon={<ShieldCheck className="h-5 w-5" />} title="Private and secure" text="Mobile numbers are encrypted. Complaint details open only after OTP verification." />
          <Feature icon={<ClipboardList className="h-5 w-5" />} title="Clear status updates" text="Follow your complaint from Submitted to Resolved, with remarks from railway staff." />
        </div>
      </section>

      {/* Contact band */}
      <section className="train-bg text-white">
        <div className="mx-auto grid max-w-7xl gap-6 px-4 py-12 sm:px-6 md:grid-cols-4 md:items-center">
          <div className="md:col-span-1">
            <h2 className="text-2xl font-bold">Need help?</h2>
            <p className="mt-1 text-sm text-navy-100">Reach the SCoRWWO office, Vijayawada.</p>
          </div>
          <ContactTile icon={<Phone className="h-5 w-5" />} label="Office phone" value={CONTACT.officePhone} href={`tel:${CONTACT.officePhoneTel}`} />
          <ContactTile icon={<Mail className="h-5 w-5" />} label="Email" value={CONTACT.email} href={`mailto:${CONTACT.email}`} />
          <ContactTile icon={<MapPin className="h-5 w-5" />} label="Address" value={CONTACT.addressShort} href="/contact" />
        </div>
      </section>
    </>
  );
}

function SectionTitle({ eyebrow, title }: { eyebrow: string; title: string }) {
  return (
    <div className="text-center">
      <p className="text-xs font-semibold tracking-wider text-rail-600 uppercase">{eyebrow}</p>
      <h2 className="mt-1 text-2xl font-bold text-navy-900 sm:text-3xl">{title}</h2>
      <div className="mx-auto mt-3 h-1 w-14 rounded bg-rail-600" aria-hidden />
    </div>
  );
}

function ServiceCard({ href, icon, title, text, accent }: { href: string; icon: React.ReactNode; title: string; text: string; accent?: boolean }) {
  return (
    <Link
      href={href}
      className={`group block rounded-xl border-t-4 bg-white p-6 shadow-md transition-transform hover:-translate-y-0.5 hover:shadow-lg ${accent ? 'border-rail-600' : 'border-navy-700'}`}
    >
      <span className={`flex h-12 w-12 items-center justify-center rounded-lg ${accent ? 'bg-rail-50 text-rail-600' : 'bg-navy-50 text-navy-700'}`}>{icon}</span>
      <h3 className="mt-4 text-lg font-semibold text-navy-900">{title}</h3>
      <p className="mt-1 text-sm text-slate-600">{text}</p>
      <span className={`mt-4 inline-flex items-center gap-1 text-sm font-semibold ${accent ? 'text-rail-600' : 'text-navy-700'}`}>
        Open <ArrowRight className="h-4 w-4" aria-hidden />
      </span>
    </Link>
  );
}

function Feature({ icon, title, text }: { icon: React.ReactNode; title: string; text: string }) {
  return (
    <div className="flex gap-4">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-navy-900 text-white">{icon}</span>
      <div>
        <h3 className="font-semibold text-navy-900">{title}</h3>
        <p className="mt-1 text-sm text-slate-600">{text}</p>
      </div>
    </div>
  );
}

function ContactTile({ icon, label, value, href }: { icon: React.ReactNode; label: string; value: string; href: string }) {
  return (
    <a href={href} className="flex items-start gap-3 rounded-xl bg-white/10 p-4 ring-1 ring-white/15 backdrop-blur-sm hover:bg-white/15">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-rail-600">{icon}</span>
      <span className="min-w-0">
        <span className="block text-xs text-navy-200">{label}</span>
        <span className="block text-sm font-semibold break-words">{value}</span>
      </span>
    </a>
  );
}
