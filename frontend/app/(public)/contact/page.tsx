import type { Metadata } from 'next';
import Link from 'next/link';
import { Clock, ExternalLink, Mail, MapPin, MessageSquareWarning, Phone, PhoneCall, Search } from 'lucide-react';
import { PageBanner } from '@/components/layout/PageBanner';
import { CONTACT } from '@/components/layout/contactInfo';
import { EmailForm } from './EmailForm';

export const metadata: Metadata = { title: 'Contact us' };

export default function ContactPage() {
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(CONTACT.mapsQuery)}`;
  return (
    <>
      <PageBanner crumb="Contact Us" title="Contact Us" description={`Get in touch with the ${CONTACT.orgName}, Vijayawada Division.`} />

      {/* Helpline strip */}
      <div className="bg-rail-600 text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <p className="flex items-center gap-3 text-lg font-bold">
            <PhoneCall className="h-6 w-6" aria-hidden /> Railway Helpline: <a href="tel:139" className="underline-offset-4 hover:underline">139</a>
          </p>
          <p className="text-sm text-rail-50">For faulty railway landlines, register an online complaint for the fastest response.</p>
        </div>
      </div>

      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <InfoCard icon={<MapPin className="h-5 w-5" />} title="Office address">
            <p className="font-semibold text-navy-900">{CONTACT.orgName}</p>
            <p className="mt-1">{CONTACT.address}</p>
            <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-navy-700 hover:underline">
              Open in Google Maps <ExternalLink className="h-3.5 w-3.5" aria-hidden />
            </a>
          </InfoCard>
          <InfoCard icon={<Phone className="h-5 w-5" />} title="Phone">
            <Row label="Railway helpline" value="139" href="tel:139" />
            <Row label="Office" value={CONTACT.officePhone} href={`tel:${CONTACT.officePhoneTel}`} />
            {CONTACT.mobiles.map((m, i) => (
              <Row key={m.tel} label={i === 0 ? 'Mobile support' : ''} value={m.label} href={`tel:${m.tel}`} />
            ))}
          </InfoCard>
          <InfoCard icon={<Mail className="h-5 w-5" />} title="Email">
            <Row label="All enquiries" value={CONTACT.email} href={`mailto:${CONTACT.email}`} />
          </InfoCard>
          <InfoCard icon={<Clock className="h-5 w-5" />} title="Working hours">
            {CONTACT.hours.map((h) => (
              <div key={h.days} className="flex justify-between gap-3 border-b border-slate-100 py-1.5 last:border-0">
                <span>{h.days}</span>
                <span className={`font-semibold ${h.time === 'Closed' ? 'text-rail-600' : 'text-navy-900'}`}>{h.time}</span>
              </div>
            ))}
          </InfoCard>
        </div>

        <div className="mt-10 grid gap-8 lg:grid-cols-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8 lg:col-span-3">
            <h2 className="text-xl font-bold text-navy-900">Write to us</h2>
            <p className="mt-1 text-sm text-slate-500">
              Fill in the form and we will open your email app with the message ready to send to {CONTACT.email}.
            </p>
            <EmailForm to={CONTACT.email} />
          </div>

          <div className="space-y-5 lg:col-span-2">
            <div className="rounded-2xl bg-navy-900 p-6 text-white sm:p-8">
              <h2 className="text-xl font-bold">Landline not working?</h2>
              <p className="mt-2 text-sm text-navy-100">
                Use the online complaint service instead of email. You get a complaint ID straight away and can follow every status update.
              </p>
              <div className="mt-5 flex flex-col gap-3">
                <Link href="/complaint" className="inline-flex items-center justify-center gap-2 rounded-md bg-rail-600 px-4 py-2.5 text-sm font-semibold hover:bg-rail-700">
                  <MessageSquareWarning className="h-4 w-4" aria-hidden /> Register a complaint
                </Link>
                <Link href="/track" className="inline-flex items-center justify-center gap-2 rounded-md border border-white/30 px-4 py-2.5 text-sm font-semibold hover:bg-white/10">
                  Track a complaint
                </Link>
                <Link href="/search" className="inline-flex items-center justify-center gap-2 rounded-md border border-white/30 px-4 py-2.5 text-sm font-semibold hover:bg-white/10">
                  <Search className="h-4 w-4" aria-hidden /> Find an office landline
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

function InfoCard({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border-t-4 border-navy-700 bg-white p-6 shadow-md">
      <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-navy-50 text-navy-700">{icon}</span>
      <h2 className="mt-4 font-bold text-navy-900">{title}</h2>
      <div className="mt-2 text-sm text-slate-600">{children}</div>
    </div>
  );
}

function Row({ label, value, href }: { label: string; value: string; href: string }) {
  return (
    <div className="py-1">
      {label && <p className="text-xs text-slate-500">{label}</p>}
      <a href={href} className="font-semibold break-all text-navy-900 hover:text-rail-600">
        {value}
      </a>
    </div>
  );
}
