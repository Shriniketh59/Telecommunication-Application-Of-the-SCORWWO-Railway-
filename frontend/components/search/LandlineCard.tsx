import Link from 'next/link';
import { Building2, MapPin, MessageSquareWarning, Network, Phone, Users } from 'lucide-react';
import { LineStatusBadge } from '@/components/ui/Badges';
import type { LandlineSearchResult } from '@/types';

export function LandlineCard({ item }: { item: LandlineSearchResult }) {
  const exact = item.matchType === 'exact';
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

      <dl className="mt-4 grid grid-cols-1 gap-x-4 gap-y-3 text-sm sm:grid-cols-2">
        <Detail icon={<Building2 className="h-4 w-4" />} label="Office" value={item.officeName} />
        <Detail icon={<Users className="h-4 w-4" />} label="Department" value={item.department} />
        <Detail icon={<Network className="h-4 w-4" />} label="Railway division" value={item.railwayDivision} />
        <Detail icon={<MapPin className="h-4 w-4" />} label="Location" value={item.location} />
        {item.section && <Detail icon={<Building2 className="h-4 w-4" />} label="Section / building" value={item.section} wide />}
      </dl>

      <div className="mt-4 border-t border-slate-100 pt-3">
        <Link
          href={`/complaint?landline=${encodeURIComponent(item.landlineNumber)}`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-navy-700 hover:text-navy-900 hover:underline"
        >
          <MessageSquareWarning className="h-4 w-4" aria-hidden /> Report a problem with this line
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
