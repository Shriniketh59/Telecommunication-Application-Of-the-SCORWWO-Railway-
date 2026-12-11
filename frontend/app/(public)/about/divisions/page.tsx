import type { Metadata } from 'next';
import { Building2, MapPin, Star } from 'lucide-react';
import { NextSection, SectionHeading } from '@/components/about/AboutParts';

export const metadata: Metadata = { title: 'Divisions · About us' };

const DIVISIONS = [
  {
    name: 'Vijayawada',
    code: 'BZA',
    highlight: true,
    role: 'This portal’s division',
    text: 'Centred on Vijayawada Junction, where the coastal main line from Visakhapatnam, the line south towards Chennai, the line west to Guntur and the delta branches meet. Home of SCoRWWO Vijayawada and this landline directory.',
    places: ['Vijayawada', 'Eluru', 'Rajahmundry', 'Bhimavaram', 'Machilipatnam', 'Ongole'],
  },
  {
    name: 'Visakhapatnam',
    code: 'VSKP',
    role: 'Zonal headquarters city',
    text: 'The port city on the north coast that hosts the South Coast Railway headquarters, linking the zone towards Odisha.',
    places: ['Visakhapatnam', 'Vizianagaram', 'Srikakulam', 'Anakapalle'],
  },
  {
    name: 'Guntur',
    code: 'GNT',
    role: 'Divisional headquarters',
    text: 'Covers Guntur and the routes running west across the state towards the Rayalaseema region.',
    places: ['Guntur', 'Tenali', 'Markapur Road', 'Nandyal'],
  },
  {
    name: 'Guntakal',
    code: 'GTL',
    role: 'Divisional headquarters',
    text: 'The western gateway of the zone, connecting towards Bengaluru and the Rayalaseema region.',
    places: ['Guntakal', 'Dhone', 'Kurnool', 'Kadapa', 'Renigunta'],
  },
];

export default function DivisionsPage() {
  return (
    <>
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <SectionHeading
          center
          eyebrow="Across Andhra Pradesh"
          title="Divisions of South Coast Railway"
          intro="Railway zones are run through divisions, each managed by a Divisional Railway Manager (DRM). These are the divisions referred to across SCoR and SCoRWWO."
        />
        <div className="mt-10 grid gap-6 md:grid-cols-2">
          {DIVISIONS.map((d) => (
            <article
              key={d.code}
              className={`flex flex-col rounded-2xl bg-white p-6 shadow-md sm:p-8 ${d.highlight ? 'ring-2 ring-rail-600' : 'border border-slate-200'}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className={`flex h-12 w-12 items-center justify-center rounded-xl text-white ${d.highlight ? 'bg-rail-600' : 'bg-navy-800'}`}>
                    <Building2 className="h-6 w-6" aria-hidden />
                  </span>
                  <div>
                    <h2 className="text-xl font-bold text-navy-900">{d.name} Division</h2>
                    <p className="text-sm text-slate-500">{d.role}</p>
                  </div>
                </div>
                <span className="rounded-md bg-navy-50 px-2 py-1 font-mono text-xs font-bold text-navy-800">{d.code}</span>
              </div>
              {d.highlight && (
                <p className="mt-4 inline-flex w-fit items-center gap-1 rounded-full bg-rail-50 px-3 py-1 text-xs font-semibold text-rail-700">
                  <Star className="h-3.5 w-3.5" aria-hidden /> You are here
                </p>
              )}
              <p className="mt-4 flex-1 text-slate-700">{d.text}</p>
              <div className="mt-5 border-t border-slate-100 pt-4">
                <p className="text-xs font-semibold tracking-wider text-slate-500 uppercase">Key stations</p>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {d.places.map((p) => (
                    <li key={p} className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-sm text-slate-700">
                      <MapPin className="h-3.5 w-3.5 text-slate-400" aria-hidden /> {p}
                    </li>
                  ))}
                </ul>
              </div>
            </article>
          ))}
        </div>
        <p className="mt-6 text-center text-xs text-slate-500">Station lists are indicative, for orientation only. Exact divisional boundaries follow official railway notifications.</p>
      </section>

      <NextSection href="/about/network" label="Network Map" blurb="Main lines and junctions" />
    </>
  );
}
