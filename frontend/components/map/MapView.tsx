'use client';

import dynamic from 'next/dynamic';
import type { LeafletMapProps } from './LeafletMap';

export type { MapPoint } from './LeafletMap';

// Leaflet touches `window`, so the map is loaded only in the browser.
const LeafletMap = dynamic(() => import('./LeafletMap'), {
  ssr: false,
  loading: () => <div className="flex h-full min-h-48 items-center justify-center rounded-xl bg-slate-100 text-sm text-slate-500">Loading map…</div>,
});

export function MapView(props: LeafletMapProps) {
  return (
    <div className="relative isolate overflow-hidden rounded-xl border border-slate-200 shadow-sm" style={{ height: props.height ?? 420 }}>
      <LeafletMap {...props} />
    </div>
  );
}
