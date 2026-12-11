'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Megaphone, Pause, Play } from 'lucide-react';
import { ANNOUNCEMENTS as FALLBACK } from './announcements';
import { publicApi } from '@/services/publicApi';

/** Scrolling announcements strip with a pause/play control (as on government portals). */
export function AnnouncementTicker() {
  const [stopped, setStopped] = useState(false); // pause button
  const [hover, setHover] = useState(false);
  const paused = stopped || hover;
  // Published notices from the admin "Notices" manager; built-in list until they load or if there are none.
  const [ANNOUNCEMENTS, setAnnouncements] = useState<{ text: string; href?: string }[]>(FALLBACK);
  useEffect(() => {
    publicApi
      .noticeTicker()
      .then(({ items }) => {
        if (items.length) setAnnouncements(items.map((n) => ({ text: n.title, href: n.linkUrl ?? `/notices/${n.id}` })));
      })
      .catch(() => {});
  }, []);
  // Rendered twice back-to-back so the loop is seamless (animation moves -50%).
  const items = [...ANNOUNCEMENTS, ...ANNOUNCEMENTS];

  return (
    <section aria-label="Announcements" className="border-b border-slate-200 bg-white print:hidden">
      <div className="mx-auto flex max-w-7xl items-stretch">
        <h2 className="flex shrink-0 items-center gap-2 bg-rail-600 px-4 py-2 text-xs font-bold tracking-wider text-white uppercase sm:px-5 sm:text-sm">
          <Megaphone className="h-4 w-4" aria-hidden /> <span className="hidden sm:inline">Announcements</span>
        </h2>
        <div className="group relative flex-1 overflow-hidden" onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}>
          <ul
            className={`flex w-max animate-marquee items-center gap-10 py-2 pl-6 text-sm whitespace-nowrap text-slate-700 motion-reduce:animate-none ${
              paused ? '[animation-play-state:paused]' : ''
            }`}
          >
            {items.map((a, i) => (
              <li key={i} aria-hidden={i >= ANNOUNCEMENTS.length || undefined} className="flex items-center gap-10">
                {a.href ? (
                  <Link href={a.href} tabIndex={i >= ANNOUNCEMENTS.length ? -1 : undefined} className="hover:text-navy-800 hover:underline">
                    {a.text}
                  </Link>
                ) : (
                  <span>{a.text}</span>
                )}
                <span className="h-1.5 w-1.5 rounded-full bg-rail-600" aria-hidden />
              </li>
            ))}
          </ul>
        </div>
        <button
          type="button"
          onClick={() => setStopped((p) => !p)}
          className="flex shrink-0 items-center border-l border-slate-200 px-3 text-navy-800 hover:bg-slate-50"
          aria-label={stopped ? 'Play announcements' : 'Pause announcements'}
          aria-pressed={stopped}
        >
          {stopped ? <Play className="h-4 w-4" aria-hidden /> : <Pause className="h-4 w-4" aria-hidden />}
        </button>
      </div>
    </section>
  );
}
