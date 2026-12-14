'use client';

import Link from 'next/link';
import { Contact, Copy, PhoneCall, Search, Share2, Star, Trash2 } from 'lucide-react';
import { removeSaved, useSavedNumbers, vCard, type SavedNumber } from '@/services/savedNumbers';
import { useToast } from '@/components/ui/Toast';

export function SavedNumbers() {
  const list = useSavedNumbers();
  const toast = useToast();

  const copy = (n: string) =>
    navigator.clipboard?.writeText(n).then(() => toast.success(`Copied ${n}`), () => toast.error('Could not copy'));

  const share = async (s: SavedNumber) => {
    const text = `${s.officeName}${s.location ? `, ${s.location}` : ''}: ${s.landlineNumber}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: s.officeName, text });
      } catch {
        /* user cancelled */
      }
    } else copy(text);
  };

  const download = (items: SavedNumber[], name: string) => {
    const blob = new Blob([items.map(vCard).join('\r\n')], { type: 'text/vcard' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  return (
    <section className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      {list.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
          <Star className="mx-auto h-8 w-8 text-amber-400" aria-hidden />
          <h2 className="mt-3 font-semibold text-slate-900">No saved numbers yet</h2>
          <p className="mt-1 text-sm text-slate-600">Tap the star next to any number in search or the directory to keep it here.</p>
          <Link href="/directory" className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-navy-800 px-4 py-2 text-sm font-semibold text-white hover:bg-navy-900">
            <Search className="h-4 w-4" aria-hidden /> Browse directory
          </Link>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-slate-600">{list.length} saved on this device</p>
            <button
              type="button"
              onClick={() => download(list, 'railway-numbers.vcf')}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Contact className="h-3.5 w-3.5" aria-hidden /> Add all to phone contacts
            </button>
          </div>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {list.map((s) => (
              <li key={s.landlineNumber} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <p className="font-mono text-lg font-semibold text-navy-900">{s.landlineNumber}</p>
                <p className="font-medium text-slate-800">{s.officeName}</p>
                <p className="text-xs text-slate-500">{[s.department, s.location, s.railwayDivision].filter(Boolean).join(' · ')}</p>
                <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                  <a href={`tel:${s.landlineNumber}`} className="inline-flex items-center gap-1.5 rounded-full bg-navy-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-navy-900">
                    <PhoneCall className="h-3.5 w-3.5" aria-hidden /> Call
                  </a>
                  <Btn onClick={() => copy(s.landlineNumber)} icon={<Copy className="h-3.5 w-3.5" />} label="Copy" />
                  <Btn onClick={() => share(s)} icon={<Share2 className="h-3.5 w-3.5" />} label="Share" />
                  <Btn onClick={() => download([s], `${s.landlineNumber}.vcf`)} icon={<Contact className="h-3.5 w-3.5" />} label="Contact card" />
                  <Btn
                    onClick={() => {
                      removeSaved(s.landlineNumber);
                      toast.success(`Removed ${s.landlineNumber}`);
                    }}
                    icon={<Trash2 className="h-3.5 w-3.5" />}
                    label="Remove"
                  />
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function Btn({ onClick, icon, label }: { onClick: () => void; icon: React.ReactNode; label: string }) {
  return (
    <button type="button" onClick={onClick} className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
      <span aria-hidden>{icon}</span> {label}
    </button>
  );
}
