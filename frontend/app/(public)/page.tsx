import Link from 'next/link';
import { ArrowRight, ClipboardList, Compass, HandHeart, Info, Mail, MessageSquareWarning, PhoneCall, Search, ShieldCheck, Users } from 'lucide-react';
import { SearchBar } from '@/components/search/SearchBar';
import { BrandLogos } from '@/components/layout/Brand';
import { StatsStrip } from '@/components/home/StatsStrip';

const PILLARS = [
  {
    icon: <HandHeart className="h-6 w-6" />,
    title: 'Service with care',
    text: 'Welfare is not a programme for us — it is how we look after the people who keep the railway moving, and the families who stand behind them.',
  },
  {
    icon: <Users className="h-6 w-6" />,
    title: 'One railway family',
    text: 'From the station master to the lineman, every employee belongs to one community. We build the bonds that make that community strong.',
  },
  {
    icon: <ShieldCheck className="h-6 w-6" />,
    title: 'Every voice is heard',
    text: 'A complaint is a chance to do better. Each one gets an ID, an owner and an answer — and you can follow it until it is closed.',
  },
  {
    icon: <Compass className="h-6 w-6" />,
    title: 'Towards tomorrow',
    text: 'Digital services, transparent records and modern tools — so that help is always one search or one click away.',
  },
];

const QUICK = [
  { href: '/search', label: 'Landline Directory', icon: <Search className="h-5 w-5" /> },
  { href: '/complaint', label: 'Register Complaint', icon: <MessageSquareWarning className="h-5 w-5" /> },
  { href: '/track', label: 'Track Complaint', icon: <ClipboardList className="h-5 w-5" /> },
  { href: '/about', label: 'About Us', icon: <Info className="h-5 w-5" /> },
  { href: '/contact', label: 'Contact Us', icon: <Mail className="h-5 w-5" /> },
];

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
            Search by full or partial number, or by office or department name, to see the office, division and line status.
          </p>
          <div className="mt-8 w-full max-w-3xl rounded-2xl bg-white/10 p-2 shadow-2xl ring-1 ring-white/20 backdrop-blur-md sm:p-3">
            <SearchBar autoFocus />
          </div>
          <p className="mt-4 text-xs text-navy-100">Tip: type part of a number (last 4–6 digits) or an office name, such as “booking office”.</p>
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

      <StatsStrip />

      {/* Message */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20">
        <div className="grid gap-12 lg:grid-cols-5 lg:items-center">
          <div className="lg:col-span-3">
            <p className="text-xs font-semibold tracking-wider text-rail-600 uppercase">South Coast Railway Women&apos;s Welfare Organisation</p>
            <h2 className="mt-2 text-3xl leading-tight font-bold text-navy-900 sm:text-4xl">Beyond tracks. Towards tomorrow.</h2>
            <div className="mt-4 h-1 w-16 rounded bg-rail-600" aria-hidden />
            <div className="mt-6 space-y-4 text-lg leading-relaxed text-slate-700">
              <p>
                A railway is more than steel and timetables. It is thousands of people — and their families — working day and night so that others
                can travel safely. SCoRWWO exists for them.
              </p>
              <p>
                In the Vijayawada Division we support railway employees, women staff and children through education, healthcare, skills and
                community. This portal carries the same spirit: when an office line goes silent, it should be quick to report, clear to follow and
                fixed without delay.
              </p>
            </div>
            <p className="mt-6 text-sm font-semibold text-navy-800">— SCoRWWO, Vijayawada Division</p>
          </div>

          <figure className="rounded-2xl bg-navy-900 p-8 text-white shadow-xl lg:col-span-2">
            <BrandLogos size={56} />
            <blockquote className="mt-6 text-xl leading-snug font-semibold sm:text-2xl">
              “Driving progress. Connecting people. Building a sustainable and stronger tomorrow.”
            </blockquote>
            <figcaption className="mt-6 border-t border-white/15 pt-4 text-sm text-navy-200">Our guiding thought</figcaption>
          </figure>
        </div>
      </section>

      {/* Pillars */}
      <section className="bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="text-center">
            <p className="text-xs font-semibold tracking-wider text-rail-600 uppercase">What we believe</p>
            <h2 className="mt-1 text-2xl font-bold text-navy-900 sm:text-3xl">Our principles</h2>
            <div className="mx-auto mt-3 h-1 w-14 rounded bg-rail-600" aria-hidden />
          </div>
          <div className="mt-12 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
            {PILLARS.map((p, i) => (
              <div key={p.title} className="relative rounded-2xl border border-slate-200 bg-slate-50 p-6 pt-10">
                <span
                  className={`absolute -top-6 left-6 flex h-12 w-12 items-center justify-center rounded-xl text-white shadow-lg ${i % 2 ? 'bg-rail-600' : 'bg-navy-800'}`}
                >
                  {p.icon}
                </span>
                <h3 className="text-lg font-bold text-navy-900">{p.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{p.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Quote band */}
      <section className="train-bg text-white">
        <div className="mx-auto max-w-5xl px-4 py-16 text-center sm:px-6 sm:py-20">
          <p className="text-2xl leading-snug font-semibold sm:text-3xl">
            “Behind every working line is a railway family. Keeping them connected is how we keep India moving.”
          </p>
          <div className="mx-auto mt-6 h-1 w-16 rounded bg-rail-600" aria-hidden />
          <Link href="/about/scorwwo" className="mt-8 inline-flex items-center gap-2 rounded-md bg-white px-5 py-2.5 text-sm font-semibold text-navy-900 hover:bg-navy-50">
            Learn about SCoRWWO <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>
      </section>

      {/* Quick access */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <p className="text-center text-xs font-semibold tracking-wider text-slate-500 uppercase">Quick access</p>
        <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {QUICK.map((q) => (
            <li key={q.href}>
              <Link
                href={q.href}
                className="flex h-full flex-col items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-5 text-center text-sm font-semibold text-navy-900 shadow-sm card-lift hover:border-navy-300"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-navy-50 text-navy-700">{q.icon}</span>
                {q.label}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
