'use client';

import { SaveButton } from '@/components/saved/SaveButton';
import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Download, List, LocateFixed, MapPin, Map as MapIcon, Phone, Search } from 'lucide-react';
import { MapView, type MapPoint } from '@/components/map/MapView';
import { LineStatusBadge } from '@/components/ui/Badges';
import { FilterSelect } from '@/components/ui/Field';
import { EmptyState, ErrorState, SkeletonRows } from '@/components/ui/States';
import { publicApi } from '@/services/publicApi';
import { errorMessage } from '@/services/api';
import type { DirectoryEntry, DirectoryResponse } from '@/types';

type View = 'list' | 'map';

/** Great-circle distance in kilometres between two lat/lng points. */
function distanceKm(lat1: number, lng1: number, lat2: number, lng2: number) {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

export function DirectoryBrowser({ initialView, focus, initialDivision }: { initialView: View; focus: string | null; initialDivision: string }) {
  const [view, setView] = useState<View>(initialView);
  const [focused, setFocused] = useState<string | null>(focus);
  const [nearby, setNearby] = useState<{ item: DirectoryEntry; km: number }[] | null>(null);
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState('');
  const [division, setDivision] = useState(initialDivision);
  const [department, setDepartment] = useState('');
  const [filter, setFilter] = useState('');
  const [data, setData] = useState<DirectoryResponse | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    setLoading(true);
    setError('');
    publicApi
      .directory()
      .then(setData)
      .catch((e) => setError(errorMessage(e)))
      .finally(() => setLoading(false));
  }, []);

  useEffect(load, [load]);

  const findNearest = () => {
    setLocError('');
    if (!navigator.geolocation) return setLocError('Your browser does not support location.');
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        const list = items
          .filter((i) => i.latitude != null && i.longitude != null)
          .map((i) => ({ item: i, km: distanceKm(latitude, longitude, i.latitude!, i.longitude!) }))
          .sort((a, b) => a.km - b.km)
          .slice(0, 5);
        setNearby(list);
        setLocating(false);
      },
      () => {
        setLocError('Location permission was not given. You can still browse the list and map.');
        setLocating(false);
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    );
  };

  const items = useMemo(() => {
    const f = filter.trim().toLowerCase();
    const d = division.toLowerCase();
    return (data?.items ?? []).filter(
      (i) =>
        (!d || i.railwayDivision.toLowerCase() === d) &&
        (!department || i.department === department) &&
        (!f || [i.landlineNumber, i.officeName, i.department, i.location, i.section ?? ''].some((v) => v.toLowerCase().includes(f))),
    );
  }, [data, division, department, filter]);

  // division -> department -> entries
  const grouped = useMemo(() => {
    const g = new Map<string, Map<string, DirectoryEntry[]>>();
    for (const i of items) {
      if (!g.has(i.railwayDivision)) g.set(i.railwayDivision, new Map());
      const d = g.get(i.railwayDivision)!;
      if (!d.has(i.department)) d.set(i.department, []);
      d.get(i.department)!.push(i);
    }
    return g;
  }, [items]);

  const points: MapPoint[] = useMemo(
    () =>
      items
        .filter((i) => i.latitude != null && i.longitude != null)
        .map((i) => ({
          id: i.landlineNumber,
          lat: i.latitude!,
          lng: i.longitude!,
          title: i.landlineNumber,
          subtitle: `${i.officeName} · ${i.department} · ${i.location}`,
          active: i.operationalStatus === 'ACTIVE',
        })),
    [items],
  );

  const tab = (v: View, label: string, Icon: typeof List) => (
    <button
      type="button"
      role="tab"
      aria-selected={view === v}
      onClick={() => setView(v)}
      className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold ${view === v ? 'bg-navy-800 text-white' : 'text-navy-800 hover:bg-navy-50'}`}
    >
      <Icon className="h-4 w-4" aria-hidden /> {label}
    </button>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
          <input
            type="search"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filter by number, office, department or location…"
            aria-label="Filter directory"
            maxLength={60}
            className="h-10 w-full rounded-lg border border-slate-300 pr-3 pl-9 text-sm focus:border-navy-500 focus:ring-2 focus:ring-navy-200 focus:outline-none"
          />
        </div>
        <FilterSelect value={division} onChange={(e) => setDivision(e.target.value)} aria-label="Division">
          <option value="">All divisions</option>
          {data?.divisions.map((d) => (
            <option key={d}>{d}</option>
          ))}
        </FilterSelect>
        <FilterSelect value={department} onChange={(e) => setDepartment(e.target.value)} aria-label="Department">
          <option value="">All departments</option>
          {data?.departments.map((d) => (
            <option key={d}>{d}</option>
          ))}
        </FilterSelect>
        <div className="flex items-center gap-1 rounded-full bg-slate-100 p-1" role="tablist" aria-label="View">
          {tab('list', 'List', List)}
          {tab('map', 'Map', MapIcon)}
        </div>
        <button
          type="button"
          onClick={findNearest}
          disabled={locating}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-full border border-navy-800 px-4 text-sm font-semibold text-navy-800 hover:bg-navy-50 disabled:opacity-60"
        >
          <LocateFixed className="h-4 w-4" aria-hidden /> {locating ? 'Finding…' : 'Nearest to me'}
        </button>
        <a
          href={publicApi.directoryPdfUrl({ division: division || undefined, department: department || undefined })}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-rail-600 px-4 text-sm font-semibold text-white hover:bg-rail-700"
        >
          <Download className="h-4 w-4" aria-hidden /> PDF
        </a>
      </div>

      <p className="mt-3 text-sm text-slate-500" aria-live="polite">
        {loading ? 'Loading…' : `${items.length} landline${items.length === 1 ? '' : 's'}${view === 'map' ? ` · ${points.length} shown on map` : ''}`}
      </p>

      {locError && <p className="mt-3 text-sm text-red-600" role="alert">{locError}</p>}
      {nearby && (
        <section aria-labelledby="nearest-title" className="mt-4 rounded-xl border border-navy-200 bg-navy-50/60 p-4">
          <div className="flex items-center justify-between">
            <h2 id="nearest-title" className="flex items-center gap-2 font-bold text-navy-900">
              <LocateFixed className="h-4 w-4 text-rail-600" aria-hidden /> Nearest offices to you
            </h2>
            <button type="button" onClick={() => setNearby(null)} className="text-xs font-semibold text-navy-700 hover:underline">Clear</button>
          </div>
          {nearby.length === 0 ? (
            <p className="mt-2 text-sm text-slate-600">No offices with map locations are available yet.</p>
          ) : (
            <ol className="mt-3 grid gap-2 sm:grid-cols-2">
              {nearby.map(({ item, km }) => (
                <li key={item.landlineNumber} className="flex items-center justify-between gap-3 rounded-lg bg-white px-4 py-3 shadow-sm">
                  <div className="min-w-0">
                    <p className="font-mono text-sm font-semibold text-navy-900">{item.landlineNumber}</p>
                    <p className="truncate text-xs text-slate-600">{item.officeName} · {item.location}</p>
                  </div>
                  <SaveButton compact item={{ landlineNumber: item.landlineNumber, officeName: item.officeName, department: item.department, railwayDivision: item.railwayDivision, location: item.location }} />
                  <div className="shrink-0 text-right">
                    <p className="text-sm font-bold text-rail-600 tabular-nums">{km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1)} km`}</p>
                    <button
                      type="button"
                      onClick={() => {
                        setView('map');
                        setFocused(item.landlineNumber);
                      }}
                      className="text-xs font-semibold text-navy-700 hover:underline"
                    >
                      Show on map
                    </button>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>
      )}

      <div className="mt-4">
        {error ? (
          <ErrorState message={error} onRetry={load} />
        ) : loading && !data ? (
          <SkeletonRows rows={4} />
        ) : items.length === 0 ? (
          <EmptyState title="No landlines found" description="Try another division, department or filter." />
        ) : view === 'map' ? (
          <>
            <MapView points={points} focusId={focused} height={560} />
            {points.length < items.length && (
              <p className="mt-2 text-xs text-slate-500">
                {items.length - points.length} record(s) do not have a map location yet and are only shown in the list.
              </p>
            )}
          </>
        ) : (
          <div className="space-y-8">
            {[...grouped.entries()].map(([div, depts]) => (
              <section key={div} aria-labelledby={`div-${div}`}>
                <h2 id={`div-${div}`} className="flex items-center gap-2 border-b-2 border-navy-800 pb-2 text-lg font-bold text-navy-900">
                  <span className="h-5 w-1.5 rounded bg-rail-600" aria-hidden /> {div} Division
                </h2>
                {[...depts.entries()].map(([dept, rows]) => (
                  <div key={dept} className="mt-4">
                    <h3 className="text-xs font-semibold tracking-wider text-slate-500 uppercase">{dept}</h3>
                    <div className="mt-2 overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
                      <table className="w-full min-w-[640px] text-left text-sm">
                        <tbody className="divide-y divide-slate-100">
                          {rows.map((r) => (
                            <tr key={r.landlineNumber} className={r.landlineNumber === focused ? 'bg-navy-50' : 'hover:bg-slate-50'}>
                              <td className="w-40 px-4 py-3">
                                <a href={`tel:${r.landlineNumber}`} className="inline-flex items-center gap-1.5 font-mono font-semibold text-navy-900 hover:text-rail-600">
                                  <Phone className="h-3.5 w-3.5 text-slate-400" aria-hidden /> {r.landlineNumber}
                                </a>
                              </td>
                              <td className="px-4 py-3">
                                <p className="font-medium text-slate-900">{r.officeName}</p>
                                <p className="text-xs text-slate-500">
                                  {r.location}
                                  {r.section ? ` · ${r.section}` : ''}
                                </p>
                              </td>
                              <td className="w-28 px-4 py-3">
                                <LineStatusBadge status={r.operationalStatus} />
                              </td>
                              <td className="w-10 py-3">
                                <SaveButton compact item={{ landlineNumber: r.landlineNumber, officeName: r.officeName, department: r.department, railwayDivision: r.railwayDivision, location: r.location }} />
                              </td>
                              <td className="w-32 px-4 py-3 text-right">
                                {r.latitude != null ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setView('map');
                                      setFocused(r.landlineNumber);
                                      window.history.replaceState(null, '', `/directory?view=map&focus=${r.landlineNumber}`);
                                    }}
                                    className="inline-flex items-center gap-1 text-xs font-semibold text-navy-700 hover:underline"
                                  >
                                    <MapPin className="h-3.5 w-3.5" aria-hidden /> Map
                                  </button>
                                ) : (
                                  <span className="text-xs text-slate-400">No location</span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ))}
              </section>
            ))}
          </div>
        )}
      </div>

      <p className="mt-8 text-center text-sm text-slate-500">
        Line not working?{' '}
        <Link href="/complaint" className="font-semibold text-rail-600 hover:underline">
          Register a complaint
        </Link>
      </p>
    </div>
  );
}
