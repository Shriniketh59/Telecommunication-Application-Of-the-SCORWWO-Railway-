import type { Metadata } from 'next';
import Link from 'next/link';
import { Building2, CheckCircle2, Eye, GraduationCap, HeartPulse, MapPinned, Phone, Target, TrainFront, Users } from 'lucide-react';
import { PageBanner } from '@/components/layout/PageBanner';
import { BrandLogos } from '@/components/layout/Brand';
import { MAP_LEGEND, NetworkMap } from '@/components/about/NetworkMap';

export const metadata: Metadata = { title: 'About us' };

const MAJOR = [
  { code: 'VSKP', name: 'Visakhapatnam', note: 'Zonal headquarters' },
  { code: 'BZA', name: 'Vijayawada', note: 'Major junction · this division' },
  { code: 'GNT', name: 'Guntur', note: 'Divisional headquarters' },
  { code: 'GTL', name: 'Guntakal', note: 'Divisional headquarters' },
];

export default function AboutPage() {
  return (
    <>
      <PageBanner
        crumb="About Us"
        title="About Us"
        description="South Coast Railway, its Vijayawada Division, SCoRWWO and this landline directory."
      />

      {/* Intro */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="grid gap-10 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <Eyebrow>History</Eyebrow>
            <h2 className="mt-1 text-2xl font-bold text-navy-900 sm:text-3xl">South Coast Railway (SCoR)</h2>
            <Rule />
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
              <Fact label="Zone number" value="18th zone of Indian Railways" />
              <Fact label="Announced" value="27 February 2019" />
              <Fact label="Headquarters" value="Visakhapatnam (VSKP)" />
              <Fact label="This division" value="Vijayawada (BZA)" />
              <Fact label="Helpline" value="139" />
            </dl>
          </aside>
        </div>
      </section>

      {/* Vision & mission */}
      <section className="bg-white py-14">
        <div className="mx-auto grid max-w-7xl gap-6 px-4 sm:px-6 md:grid-cols-2">
          <div className="rounded-2xl border-t-4 border-navy-700 bg-slate-50 p-6 sm:p-8">
            <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-navy-800 text-white">
              <Eye className="h-5 w-5" aria-hidden />
            </span>
            <h3 className="mt-4 text-xl font-bold text-navy-900">Vision</h3>
            <p className="mt-2 text-slate-700">
              To be a leading railway zone that delivers safe, efficient, reliable and sustainable transport, contributing to national development and
              customer satisfaction.
            </p>
          </div>
          <div className="rounded-2xl border-t-4 border-rail-600 bg-slate-50 p-6 sm:p-8">
            <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-rail-600 text-white">
              <Target className="h-5 w-5" aria-hidden />
            </span>
            <h3 className="mt-4 text-xl font-bold text-navy-900">Mission</h3>
            <ul className="mt-2 space-y-1.5 text-slate-700">
              {[
                'The highest standards of safety in railway operations',
                'Punctual, comfortable and affordable travel',
                'Efficiency through modern technology',
                'Better passenger amenities and customer support',
                'Environmentally sustainable railway practices',
                'Strong links between cities, industries, ports and tourist destinations',
              ].map((m) => (
                <li key={m} className="flex gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-rail-600" aria-hidden /> {m}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Network map */}
      <section id="network-map" className="mx-auto max-w-7xl scroll-mt-16 px-4 py-14 sm:px-6">
        <div className="text-center">
          <Eyebrow>Our network</Eyebrow>
          <h2 className="mt-1 text-2xl font-bold text-navy-900 sm:text-3xl">SCoR network map</h2>
          <Rule center />
          <p className="mx-auto mt-4 max-w-3xl text-slate-600">
            A schematic diagram of the South Coast Railway network along the Andhra Pradesh coast, from Srikakulam in the north-east down to Renigunta,
            and west to Guntakal. Coloured lines show the main routes; starred stations are the zonal and divisional headquarters.
          </p>
        </div>

        <div className="mt-8 grid gap-8 lg:grid-cols-5">
          <figure className="lg:col-span-3">
            <div className="overflow-hidden rounded-2xl border-4 border-navy-800 bg-white shadow-lg">
              <div className="flex items-center justify-between bg-navy-800 px-4 py-2 text-white">
                <span className="text-sm font-bold tracking-wide">SOUTH COAST RAILWAY (SCoR) · Network diagram</span>
                <span className="text-xs text-navy-200">Schematic</span>
              </div>
              <NetworkMap />
            </div>
            <figcaption className="mt-2 text-xs text-slate-500">Schematic diagram for orientation only — not to scale. Arrows show lines continuing beyond the zone.</figcaption>
          </figure>

          <div className="space-y-6 lg:col-span-2">
            <div>
              <h3 className="flex items-center gap-2 font-bold text-navy-900">
                <MapPinned className="h-5 w-5 text-rail-600" aria-hidden /> How to read the map
              </h3>
              <ul className="mt-3 space-y-4">
                {MAP_LEGEND.map((r) => (
                  <li key={r.name} className="flex gap-3">
                    <span className="mt-1.5 h-1.5 w-8 shrink-0 rounded-full" style={{ backgroundColor: r.color }} aria-hidden />
                    <div>
                      <p className="text-sm font-semibold text-navy-900">{r.name}</p>
                      <p className="mt-0.5 text-sm text-slate-600">{r.path}</p>
                    </div>
                  </li>
                ))}
                <li className="flex gap-3 border-t border-slate-100 pt-3 text-sm text-slate-600">
                  <span className="mt-0.5 flex h-4 w-8 shrink-0 items-center justify-center">
                    <span className="h-3.5 w-3.5 rounded-full border-[2.5px] border-navy-900 bg-white" aria-hidden />
                  </span>
                  Station &nbsp;·&nbsp; large coloured circles with a star are zonal or divisional headquarters.
                </li>
              </ul>
            </div>
            <div className="rounded-xl bg-navy-50 p-4">
              <h3 className="text-sm font-bold text-navy-900">Major stations (★ on the map)</h3>
              <ul className="mt-2 grid grid-cols-2 gap-3">
                {MAJOR.map((s) => (
                  <li key={s.code} className="rounded-lg bg-white p-3 shadow-sm">
                    <p className="font-mono text-xs font-bold text-rail-600">{s.code}</p>
                    <p className="text-sm font-semibold text-navy-900">{s.name}</p>
                    <p className="text-xs text-slate-500">{s.note}</p>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h3 className="flex items-center gap-2 font-bold text-navy-900">
            <TrainFront className="h-5 w-5 text-navy-700" aria-hidden /> Why Vijayawada matters
          </h3>
          <p className="mt-2 text-slate-700">
            Vijayawada (BZA) is where the coastal main line from Visakhapatnam, the line south towards Chennai, the line west to Guntur and Guntakal,
            and the delta branches to Bhimavaram, Narasapur and Machilipatnam all meet. That makes it one of the busiest junctions in South India — and
            why the division&apos;s offices, stations and control rooms depend on working landlines every day.
          </p>
        </div>
      </section>

      {/* SCoRWWO */}
      <section className="bg-white py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="grid gap-10 lg:grid-cols-2 lg:items-center">
            <div>
              <Eyebrow>SCoRWWO · Vijayawada Division</Eyebrow>
              <h2 className="mt-1 text-2xl font-bold text-navy-900 sm:text-3xl">South Coast Railway Women&apos;s Welfare Organisation</h2>
              <Rule />
              <p className="mt-5 text-slate-700">
                SCoRWWO is a registered welfare and social service organisation working under South Coast Railway for railway employees, women staff,
                children and railway families in the Vijayawada Division. It runs educational, healthcare, cultural and social welfare activities across
                the division.
              </p>
              <p className="mt-3 text-slate-700">
                Its institutions include <strong>E-World</strong>, <strong>Career World</strong>, <strong>Jack &amp; Jill School</strong>,{' '}
                <strong>Asha Kiran</strong> (for specially challenged children), the <strong>Canteen</strong> and <strong>Sakhi Mart</strong>.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Objective icon={<Users className="h-5 w-5" />} title="Employee & family welfare" text="Support for railway employees, women staff and their families." />
              <Objective icon={<GraduationCap className="h-5 w-5" />} title="Education" text="Schools and centres for children, including special-needs support." />
              <Objective icon={<HeartPulse className="h-5 w-5" />} title="Healthcare" text="Equipment and support for railway hospitals and awareness drives." />
              <Objective icon={<Building2 className="h-5 w-5" />} title="Passenger amenities" text="Better facilities for women passengers and staff at stations." />
            </div>
          </div>
        </div>
      </section>

      {/* This portal */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="rounded-2xl bg-navy-900 p-8 text-white sm:p-10">
          <div className="grid gap-6 md:grid-cols-3 md:items-center">
            <div className="md:col-span-2">
              <p className="text-xs font-semibold tracking-wider text-rail-100 uppercase">About this portal</p>
              <h2 className="mt-1 text-2xl font-bold">Railway Landline Directory &amp; Complaints</h2>
              <p className="mt-3 text-navy-100">
                Find the landline of any approved railway office in the division, report a faulty line, and follow the repair from submission to
                resolution. Only information approved for public access is shown, and your mobile number stays private.
              </p>
            </div>
            <div className="flex flex-col gap-3">
              <Link href="/search" className="inline-flex items-center justify-center gap-2 rounded-md bg-white px-4 py-2.5 text-sm font-semibold text-navy-900 hover:bg-navy-50">
                <Phone className="h-4 w-4" aria-hidden /> Search the directory
              </Link>
              <Link href="/complaint" className="inline-flex items-center justify-center gap-2 rounded-md bg-rail-600 px-4 py-2.5 text-sm font-semibold hover:bg-rail-700">
                Register a complaint
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

function Eyebrow({ children }: { children: React.ReactNode }) {
  return <p className="text-xs font-semibold tracking-wider text-rail-600 uppercase">{children}</p>;
}

function Rule({ center }: { center?: boolean }) {
  return <div className={`mt-3 h-1 w-14 rounded bg-rail-600 ${center ? 'mx-auto' : ''}`} aria-hidden />;
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3 py-2">
      <dt className="text-slate-500">{label}</dt>
      <dd className="text-right font-semibold text-navy-900">{value}</dd>
    </div>
  );
}

function Objective({ icon, title, text }: { icon: React.ReactNode; title: string; text: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-5">
      <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-navy-800 text-white">{icon}</span>
      <h3 className="mt-3 font-semibold text-navy-900">{title}</h3>
      <p className="mt-1 text-sm text-slate-600">{text}</p>
    </div>
  );
}
