import type { Outage } from '@/types';

/** Same rule as the API: number prefixes first, otherwise the whole division. */
export function outageCovers(o: Outage, landlineNumber: string, railwayDivision?: string | null) {
  if (o.numberPrefixes.length) return o.numberPrefixes.some((p) => landlineNumber.startsWith(p));
  if (o.railwayDivision) return o.railwayDivision.toLowerCase() === String(railwayDivision ?? '').toLowerCase();
  return false;
}

export function outageScope(o: Outage) {
  if (o.numberPrefixes.length) return `Numbers starting ${o.numberPrefixes.join(', ')}`;
  if (o.railwayDivision) return `${o.railwayDivision} Division`;
  return 'General';
}
