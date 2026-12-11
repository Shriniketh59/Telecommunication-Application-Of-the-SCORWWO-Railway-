import type { Metadata } from 'next';
import { CheckCircle2, Eye, Gauge, Handshake, Leaf, ShieldCheck, Target, Users } from 'lucide-react';
import { IconCard, NextSection, SectionHeading } from '@/components/about/AboutParts';

export const metadata: Metadata = { title: 'Vision & milestones · About us' };

const MISSION = [
  'The highest standards of safety in railway operations',
  'Punctual, comfortable and affordable travel',
  'Efficiency through modern technology',
  'Better passenger amenities and customer support',
  'Environmentally sustainable railway practices',
  'Economic growth through efficient freight transport',
  'Strong links between cities, industries, ports and tourist destinations',
  'Innovation and continuous improvement in every activity',
];

const VALUES = [
  { icon: <ShieldCheck className="h-5 w-5" />, title: 'Safety first', text: 'Every decision starts with the safety of passengers and staff.' },
  { icon: <Users className="h-5 w-5" />, title: 'People-centred', text: 'Passengers, employees and their families come first.' },
  { icon: <Gauge className="h-5 w-5" />, title: 'Efficiency', text: 'Modern tools and clear processes that save time.' },
  { icon: <Handshake className="h-5 w-5" />, title: 'Accountability', text: 'Every complaint is tracked, answered and closed.' },
  { icon: <Leaf className="h-5 w-5" />, title: 'Sustainability', text: 'Greener stations and responsible operations.' },
];

const MILESTONES = [
  { tag: '2019', title: 'Zone announced', text: 'South Coast Railway announced as the 18th zone of Indian Railways on 27 February 2019.' },
  { tag: '2019', title: 'Headquarters', text: 'Zonal headquarters established at Visakhapatnam.' },
  { tag: 'Focus', title: 'Passenger amenities', text: 'Expansion of passenger amenities across major stations.' },
  { tag: 'Focus', title: 'Digitalisation', text: 'Digital ticketing and passenger information systems.' },
  { tag: 'Focus', title: 'Safety', text: 'Stronger safety through advanced signalling technology.' },
  { tag: 'Focus', title: 'Infrastructure & freight', text: 'Modern infrastructure projects and stronger freight capacity.' },
  { tag: 'Focus', title: 'Modernisation', text: 'Station modernisation and environmental sustainability.' },
  { tag: 'Focus', title: 'Grievance redressal', text: 'Customer-focused services — including online complaint tracking like this portal.' },
];

export default function VisionPage() {
  return (
    <>
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="grid gap-6 md:grid-cols-2">
          <div className="rounded-2xl border-t-4 border-navy-700 bg-white p-6 shadow-md sm:p-8">
            <span className="flex h-12 w-12 items-center justify-center rounded-lg bg-navy-800 text-white">
              <Eye className="h-6 w-6" aria-hidden />
            </span>
            <h2 className="mt-4 text-2xl font-bold text-navy-900">Vision</h2>
            <p className="mt-3 text-lg leading-relaxed text-slate-700">
              To be a leading railway zone that delivers safe, efficient, reliable and sustainable transport, contributing to national development and
              customer satisfaction.
            </p>
          </div>
          <div className="rounded-2xl border-t-4 border-rail-600 bg-white p-6 shadow-md sm:p-8">
            <span className="flex h-12 w-12 items-center justify-center rounded-lg bg-rail-600 text-white">
              <Target className="h-6 w-6" aria-hidden />
            </span>
            <h2 className="mt-4 text-2xl font-bold text-navy-900">Mission</h2>
            <ul className="mt-3 space-y-2 text-slate-700">
              {MISSION.map((m) => (
                <li key={m} className="flex gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-rail-600" aria-hidden /> {m}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="bg-white py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <SectionHeading center eyebrow="What guides us" title="Core values" />
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
            {VALUES.map((v, i) => (
              <IconCard key={v.title} icon={v.icon} title={v.title} tone={i % 2 ? 'rail' : 'navy'}>
                {v.text}
              </IconCard>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-4xl px-4 py-14 sm:px-6">
        <SectionHeading center eyebrow="Our journey" title="Milestones & focus areas" />
        <ol className="relative mt-10 space-y-8 border-l-2 border-navy-200 pl-8 sm:mx-auto sm:max-w-2xl">
          {MILESTONES.map((m) => (
            <li key={m.title} className="relative">
              <span
                className={`absolute top-1 -left-[41px] flex h-5 w-5 items-center justify-center rounded-full ring-4 ring-slate-50 ${
                  m.tag === 'Focus' ? 'bg-navy-600' : 'bg-rail-600'
                }`}
                aria-hidden
              />
              <span
                className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-bold ${
                  m.tag === 'Focus' ? 'bg-navy-50 text-navy-700' : 'bg-rail-50 text-rail-700'
                }`}
              >
                {m.tag === 'Focus' ? 'Ongoing focus' : m.tag}
              </span>
              <h3 className="mt-2 text-lg font-bold text-navy-900">{m.title}</h3>
              <p className="mt-1 text-slate-600">{m.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <NextSection href="/about/divisions" label="Divisions" blurb="The four divisions of the zone" />
    </>
  );
}
