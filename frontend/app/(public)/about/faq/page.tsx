import type { Metadata } from 'next';
import Link from 'next/link';
import { ChevronDown, MessageSquareWarning } from 'lucide-react';
import { SectionHeading } from '@/components/about/AboutParts';

export const metadata: Metadata = { title: 'FAQ · About us' };

const FAQ: { q: string; a: React.ReactNode }[] = [
  {
    q: 'What is the Railway Landline Directory?',
    a: 'A public directory of railway office landline numbers in the Vijayawada Division. You can search by full or partial number and see the office, department, division, location and whether the line is active.',
  },
  {
    q: 'Do I need an account to search or register a complaint?',
    a: 'No. Searching, registering a complaint and tracking it are all open to the public without an account.',
  },
  {
    q: 'How do I report a landline that is not working?',
    a: (
      <>
        Go to <Link href="/complaint" className="font-semibold text-navy-700 hover:underline">Register Complaint</Link>, enter the landline number,
        your mobile number, the type of problem and a short description. You will get a complaint ID such as RLY-CMP-2026-0001 straight away.
      </>
    ),
  },
  {
    q: 'How do I track my complaint?',
    a: (
      <>
        Open <Link href="/track" className="font-semibold text-navy-700 hover:underline">Track Complaint</Link>, enter your complaint ID and the
        mobile number you used. We send a 6-digit OTP to that number. After you enter it you can see the status, remarks and full timeline.
      </>
    ),
  },
  {
    q: 'Why do I need an OTP?',
    a: 'So that only the person who registered the complaint can see its details. Someone who knows only the complaint ID cannot open it.',
  },
  {
    q: 'What do the complaint statuses mean?',
    a: 'Submitted → received. Under Review → being checked. In Progress → work has started. Resolved → the fault has been fixed. Closed → finished. Rejected → could not be accepted; the reason is shown.',
  },
  {
    q: 'Is my mobile number safe?',
    a: 'Yes. It is stored encrypted, is never shown publicly, and only authorised railway administrators can see it.',
  },
  {
    q: 'Can I attach a photo or document?',
    a: 'Yes, if attachments are enabled you can add one JPG, PNG or PDF file (up to 5 MB) when registering a complaint.',
  },
  {
    q: 'A number in the directory is wrong. Who do I tell?',
    a: (
      <>
        Please write to us from the <Link href="/contact" className="font-semibold text-navy-700 hover:underline">Contact Us</Link> page with the
        correct details.
      </>
    ),
  },
  {
    q: 'Who manages the directory?',
    a: 'Authorised administrators of the Vijayawada Division. Every change they make is recorded in an audit log.',
  },
];

export default function FaqPage() {
  return (
    <>
      <section className="mx-auto max-w-4xl px-4 py-14 sm:px-6">
        <SectionHeading center eyebrow="Help" title="Frequently asked questions" intro="Quick answers about the directory and the complaint service." />
        <div className="mt-10 divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          {FAQ.map((f, i) => (
            <details key={f.q} className="group" open={i === 0}>
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 font-semibold text-navy-900 hover:bg-slate-50 [&::-webkit-details-marker]:hidden">
                {f.q}
                <ChevronDown className="h-5 w-5 shrink-0 text-slate-400 transition-transform group-open:rotate-180" aria-hidden />
              </summary>
              <div className="px-5 pb-5 text-slate-700">{f.a}</div>
            </details>
          ))}
        </div>
      </section>

      <div className="mx-auto max-w-4xl px-4 pb-14 sm:px-6">
        <div className="flex flex-col items-start justify-between gap-4 rounded-2xl bg-rail-600 p-6 text-white sm:flex-row sm:items-center sm:p-8">
          <div>
            <h2 className="text-xl font-bold">Still need help?</h2>
            <p className="mt-1 text-sm text-rail-50">Register a complaint online, or call the Railway Helpline 139.</p>
          </div>
          <Link href="/complaint" className="inline-flex items-center gap-2 rounded-md bg-white px-5 py-2.5 text-sm font-semibold text-rail-700 hover:bg-rail-50">
            <MessageSquareWarning className="h-4 w-4" aria-hidden /> Register a complaint
          </Link>
        </div>
      </div>
    </>
  );
}
