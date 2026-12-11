import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Building2, HelpCircle, Map, Milestone, Phone, Users } from 'lucide-react';
import { BrandLogos } from '@/components/layout/Brand';
import { NextSection, SectionHeading } from '@/components/about/AboutParts';
import { ABOUT_SECTIONS } from '@/components/about/sections';

export const metadata: Metadata = { title: 'About us' };

const ICONS: Record<string, React.ReactNode> = {
  '/about/scorwwo': <Users className="h-5 w-5" />,
  '/about/vision': <Milestone className="h-5 w-5" />,
  '/about/divisions': <Building2 className="h-5 w-5" />,
  '/about/network': <Map className="h-5 w-5" />,
  '/about/faq': <HelpCircle className="h-5 w-5" />,
};

export default function AboutOverviewPage() {
  const explore = ABOUT_SECTIONS.filter((s) => s.href !== '/about');
  return (
    <>
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="grid gap-10 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <SectionHeading eyebrow="History" title="South Coast Railway (SCoR)" />
            <div className="mt-5 space-y-4 text-slate-700">
              <p>
                South Coast Railway was created as the <strong>18th railway zone of Indian Railways</strong> to strengthen railway administration and
                transport services in Andhra Pradesh. The zone was announced on <strong>27 February 2019</strong>, with its headquarters at{' '}
                <strong>Visakhapatnam</strong>.
              </p>
              <p>
                The zone aims for better operational efficiency, better passenger amenities, faster project delivery and stronger freight handling. Its
                work since then has focused on modernisation, safety, digital services and the passenger.
              </p>
              <p>
                Its network connects cities, towns, industrial centres, ports and tourist destinations across Andhra Pradesh and neighbouring regions,
                with major routes through <strong>Vijayawada, Visakhapatnam, Guntur and Guntakal</strong>.
              </p>
            </div>
          </div>
          <aside className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <BrandLogos size={64} />
            <h3 className="mt-4 font-bold text-navy-900">Quick facts</h3>
            <dl className="mt-3 divide-y divide-slate-100 text-sm">
              <Fact label="Zone" value="South Coast Railway (SCoR)" />
              <Fact label="Zone number" value="18th of Indian Railways" />
              <Fact label="Announced" value="27 February 2019" />
              <Fact label="Headquarters" value="Visakhapatnam (VSKP)" />
              <Fact label="This division" value="Vijayawada (BZA)" />
              <Fact label="Helpline" value="139" />
            </dl>
          </aside>
        </div>
      </section>

      <section className="bg-white py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <SectionHeading center eyebrow="Explore" title="Learn more about us" intro="Each topic has its own page. Pick one to read more." />
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {explore.map((s) => (
              <Link
                key={s.href}
                href={s.href}
                className="group flex flex-col rounded-2xl border border-slate-200 bg-slate-50 p-6 transition-shadow hover:bg-white hover:shadow-lg"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-navy-800 text-white">{ICONS[s.href]}</span>
                <h3 className="mt-4 text-lg font-bold text-navy-900">{s.label}</h3>
                <p className="mt-1 flex-1 text-sm text-slate-600">{s.blurb}</p>
                <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-rail-600">
                  Read more <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
                </span>
              </Link>
            ))}
            <div className="flex flex-col rounded-2xl bg-navy-900 p-6 text-white">
              <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-rail-600">
                <Phone className="h-5 w-5" aria-hidden />
              </span>
              <h3 className="mt-4 text-lg font-bold">About this portal</h3>
              <p className="mt-1 flex-1 text-sm text-navy-100">
                Find the landline of any approved railway office in the division, report a faulty line, and follow the repair to resolution.
              </p>
              <Link href="/search" className="mt-4 inline-flex items-center gap-1 text-sm font-semibold hover:underline">
                Search the directory <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </div>
          </div>
        </div>
      </section>

      <div className="pt-14">
        <NextSection href="/about/scorwwo" label="SCoRWWO" blurb="Women's Welfare Organisation, Vijayawada Division" />
      </div>
    </>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3 py-2">
      <dt className="text-slate-500">{label}</dt>
      <dd className="text-right font-semibold text-navy-900">{value}</dd>
    </div>
  );
}
