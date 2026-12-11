import type { Metadata } from 'next';
import { MapPinned, TrainFront } from 'lucide-react';
import { MAP_LEGEND, NetworkMap } from '@/components/about/NetworkMap';
import { NextSection, SectionHeading } from '@/components/about/AboutParts';

export const metadata: Metadata = { title: 'Network map · About us' };

const MAJOR = [
  { code: 'VSKP', name: 'Visakhapatnam', note: 'Zonal headquarters' },
  { code: 'BZA', name: 'Vijayawada', note: 'Major junction · this division' },
  { code: 'GNT', name: 'Guntur', note: 'Divisional headquarters' },
  { code: 'GTL', name: 'Guntakal', note: 'Divisional headquarters' },
];

export default function NetworkPage() {
  return (
    <>
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <SectionHeading
          center
          eyebrow="Our network"
          title="SCoR network map"
          intro="A schematic diagram of the South Coast Railway network along the Andhra Pradesh coast, from Srikakulam in the north-east down to Renigunta, and west to Guntakal. Coloured lines show the main routes; starred stations are the zonal and divisional headquarters."
        />

        <div className="mt-10 grid gap-8 lg:grid-cols-5">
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
                  Station · large coloured circles with a star are zonal or divisional headquarters.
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

      <NextSection href="/about/faq" label="FAQ" blurb="Questions about this portal" />
    </>
  );
}
