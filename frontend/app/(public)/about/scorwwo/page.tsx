import type { Metadata } from 'next';
import {
  Baby,
  BookOpen,
  Briefcase,
  CheckCircle2,
  GraduationCap,
  HandHeart,
  HeartPulse,
  Laptop,
  Music,
  ShoppingBag,
  Sparkles,
  Train,
  Users,
  UtensilsCrossed,
} from 'lucide-react';
import { IconCard, NextSection, SectionHeading } from '@/components/about/AboutParts';

export const metadata: Metadata = { title: 'SCoRWWO · About us' };

const OBJECTIVES = [
  { icon: <Users className="h-5 w-5" />, title: 'Employee & family welfare', text: 'Support for railway employees, women staff and their families.' },
  { icon: <HandHeart className="h-5 w-5" />, title: 'Women empowerment', text: 'Awareness programmes, sports, cultural events and support for women.' },
  { icon: <GraduationCap className="h-5 w-5" />, title: 'Education', text: 'Schools and learning centres for children of railway families.' },
  { icon: <HeartPulse className="h-5 w-5" />, title: 'Healthcare', text: 'Equipment and support for railway hospitals, and health awareness.' },
  { icon: <Baby className="h-5 w-5" />, title: 'Child welfare', text: 'Care and special-needs support for children.' },
  { icon: <Music className="h-5 w-5" />, title: 'Skills & culture', text: 'Skill development, recreation and cultural activities.' },
];

const INSTITUTIONS = [
  { icon: <Laptop className="h-5 w-5" />, name: 'E-World', text: 'Digital skills and internship opportunities.' },
  { icon: <Briefcase className="h-5 w-5" />, name: 'Career World', text: 'Classes that help young people prepare for careers.' },
  { icon: <BookOpen className="h-5 w-5" />, name: 'Jack & Jill School', text: 'A school for children of railway families.' },
  { icon: <Sparkles className="h-5 w-5" />, name: 'Asha Kiran', text: 'A centre for specially challenged children.' },
  { icon: <UtensilsCrossed className="h-5 w-5" />, name: 'Canteen', text: 'Canteen services run by the organisation.' },
  { icon: <ShoppingBag className="h-5 w-5" />, name: 'Sakhi Mart', text: 'A store run under SCoRWWO.' },
];

const INITIATIVES = [
  'Sanitary napkin vending machines and incinerators installed at Vijayawada Railway Station.',
  'Advanced physiotherapy equipment donated to the Divisional Railway Hospital, Vijayawada.',
  "International Women's Day celebrations honouring women employees at the Diesel Loco Shed.",
  'Welfare support during emergencies and employee assistance programmes.',
];

export default function ScorwwoPage() {
  return (
    <>
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="grid gap-10 lg:grid-cols-5 lg:items-start">
          <div className="lg:col-span-3">
            <SectionHeading eyebrow="SCoRWWO · Vijayawada Division" title="South Coast Railway Women's Welfare Organisation" />
            <div className="mt-5 space-y-4 text-slate-700">
              <p>
                SCoRWWO is a registered welfare and social service organisation working under South Coast Railway for railway employees, women staff,
                children and railway families in the Vijayawada Division.
              </p>
              <p>
                It runs educational, healthcare, cultural and social welfare activities across the division, and works with railway officials to
                improve facilities for women passengers and staff.
              </p>
              <p>
                The organisation is traditionally headed by the spouse of the Divisional Railway Manager (DRM), with office-bearers drawn from the
                railway community.
              </p>
            </div>
          </div>
          <blockquote className="rounded-2xl border-l-4 border-rail-600 bg-white p-6 shadow-md lg:col-span-2">
            <Train className="h-6 w-6 text-rail-600" aria-hidden />
            <p className="mt-3 text-xl font-semibold leading-snug text-navy-900">“Beyond tracks. Towards tomorrow.”</p>
            <p className="mt-2 text-sm text-slate-600">
              Caring for the people who keep the railway running — and the families behind them.
            </p>
          </blockquote>
        </div>
      </section>

      <section className="bg-white py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <SectionHeading center eyebrow="What we work for" title="Main objectives" />
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {OBJECTIVES.map((o, i) => (
              <IconCard key={o.title} icon={o.icon} title={o.title} tone={i % 2 ? 'rail' : 'navy'}>
                {o.text}
              </IconCard>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <SectionHeading center eyebrow="Institutions & welfare centres" title="What SCoRWWO runs" />
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {INSTITUTIONS.map((i) => (
            <div key={i.name} className="flex gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-navy-50 text-navy-700">{i.icon}</span>
              <div>
                <h3 className="font-bold text-navy-900">{i.name}</h3>
                <p className="mt-0.5 text-sm text-slate-600">{i.text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-white py-14">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 lg:grid-cols-2">
          <div>
            <SectionHeading eyebrow="In action" title="Recent welfare initiatives" />
            <ul className="mt-6 space-y-4">
              {INITIATIVES.map((t) => (
                <li key={t} className="flex gap-3 text-slate-700">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-rail-600" aria-hidden /> {t}
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-2xl bg-slate-50 p-6 sm:p-8">
            <h3 className="text-lg font-bold text-navy-900">Our role in the railway family</h3>
            <p className="mt-3 text-slate-700">
              SCoRWWO plays a humanitarian and social role in the railway ecosystem: supporting women employees, giving children educational
              opportunities, running healthcare and awareness programmes, and building community among railway families.
            </p>
            <p className="mt-3 text-slate-700">
              This landline directory and complaint portal is part of that work — making it easier for staff and the public to reach railway offices
              and get faults fixed quickly.
            </p>
          </div>
        </div>
      </section>

      <div className="pt-14">
        <NextSection href="/about/vision" label="Vision & Milestones" blurb="What we aim for and how far we have come" />
      </div>
    </>
  );
}
