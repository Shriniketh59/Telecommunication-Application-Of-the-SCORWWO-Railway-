'use client';

import Link from 'next/link';
import { Building2, Copy, Map as MapIcon, MapPin, MessageSquareWarning, Network, Phone, PhoneCall, Users } from 'lucide-react';
import { LineStatusBadge } from '@/components/ui/Badges';
import { useToast } from '@/components/ui/Toast';
import { SaveButton } from '@/components/saved/SaveButton';
import type { LandlineSearchResult, Outage } from '@/types';
import { outageCovers } from '@/services/outages';
import { formatDateTime } from '@/services/constants';

export function LandlineCard({ item, outages = [] }: { item: LandlineSearchResult; outages?: Outage[] }) {
  const outage = outages.find((o) => outageCovers(o, item.landlineNumber, item.railwayDivision));
  const exact = item.matchType === 'exact';
  const toast = useToast();
  const copy = () =>
    navigator.clipboard
      ?.writeText(item.landlineNumber)
      .then(() => toast.success(`Copied ${item.landlineNumber}`))
      .catch(() => toast.error('Could not copy — please copy the number manually.'));
  return (
    <article
      className={`flex flex-col rounded-xl border bg-white p-5 shadow-sm ${exact ? 'border-navy-400 ring-1 ring-navy-200' : 'border-slate-200'}`}
      aria-label={`Landline ${item.landlineNumber}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-navy-50 text-navy-700">
            <Phone className="h-5 w-5" aria-hidden />
          </span>
          <div>
            <p className="font-mono text-lg font-semibold tracking-wide text-navy-900">{item.landlineNumber}</p>
            {exact && <p className="text-xs font-medium text-navy-600">Exact match</p>}
          </div>
        </div>
        <LineStatusBadge status={item.operationalStatus} />
      </div>

      {outage && (
        <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900" role="status">
          <strong>Known outage:</strong> {outage.title}
          {outage.expectedRestoreAt ? ` · expected back ${formatDateTime(outage.expectedRestoreAt)}` : ''}. No need to report it.
        </p>
      )}

      <dl className="mt-4 grid grid-cols-1 gap-x-4 gap-y-3 text-sm sm:grid-cols-2">
        <Detail icon={<Building2 className="h-4 w-4" />} label="Office" value={item.officeName} />
        <Detail icon={<Users className="h-4 w-4" />} label="Department" value={item.department} />
        <Detail icon={<Network className="h-4 w-4" />} label="Railway division" value={item.railwayDivision} />
        <Detail icon={<MapPin className="h-4 w-4" />} label="Location" value={item.location} />
        {item.section && <Detail icon={<Building2 className="h-4 w-4" />} label="Section / building" value={item.section} wide />}
      </dl>

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
        <a
          href={`tel:${item.landlineNumber}`}
          className="inline-flex items-center gap-1.5 rounded-full bg-navy-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-navy-900"
          aria-label={`Call ${item.landlineNumber}`}
        >
          <PhoneCall className="h-3.5 w-3.5" aria-hidden /> Call
        </a>
        <SaveButton item={{ landlineNumber: item.landlineNumber, officeName: item.officeName, department: item.department, railwayDivision: item.railwayDivision, location: item.location }} />
        <button
          type="button"
          onClick={copy}
          className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 px-3 py-1.5 text-xs font-semibold text-navy-800 hover:bg-slate-50"
          aria-label={`Copy ${item.landlineNumber}`}
        >
          <Copy className="h-3.5 w-3.5" aria-hidden /> Copy
        </button>
        {item.latitude != null && item.longitude != null && (
          <Link
            href={`/directory?view=map&focus=${item.landlineNumber}`}
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 px-3 py-1.5 text-xs font-semibold text-navy-800 hover:bg-slate-50"
          >
            <MapIcon className="h-3.5 w-3.5" aria-hidden /> Map
          </Link>
        )}
        <Link
          href={`/complaint?landline=${encodeURIComponent(item.landlineNumber)}`}
          className="ml-auto inline-flex items-center gap-1.5 text-xs font-semibold text-rail-600 hover:text-rail-700 hover:underline"
        >
          <MessageSquareWarning className="h-3.5 w-3.5" aria-hidden /> Report a problem
        </Link>
      </div>
    </article>
  );
}

function Detail({ icon, label, value, wide }: { icon: React.ReactNode; label: string; value: string; wide?: boolean }) {
  return (
    <div className={`flex gap-2 ${wide ? 'sm:col-span-2' : ''}`}>
      <span className="mt-0.5 text-slate-400" aria-hidden>
        {icon}
      </span>
      <div className="min-w-0">
        <dt className="text-xs text-slate-500">{label}</dt>
        <dd className="font-medium break-words text-slate-800">{value}</dd>
      </div>
    </div>
  );
}
