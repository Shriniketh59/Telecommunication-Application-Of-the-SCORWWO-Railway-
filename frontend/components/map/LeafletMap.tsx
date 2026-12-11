'use client';

import 'leaflet/dist/leaflet.css';
import { useEffect } from 'react';
import { CircleMarker, MapContainer, Popup, TileLayer, Tooltip, useMap, useMapEvents } from 'react-leaflet';
import type { LatLngBoundsExpression } from 'leaflet';

export interface MapPoint {
  id: string;
  lat: number;
  lng: number;
  title: string;
  subtitle?: string;
  active?: boolean;
  href?: string;
}

export interface LeafletMapProps {
  points: MapPoint[];
  focusId?: string | null;
  height?: number;
  /** When set, clicking the map reports the coordinates (used by the admin location picker). */
  onPick?: (lat: number, lng: number) => void;
  /** Fallback centre when there are no points (Vijayawada). */
  center?: [number, number];
  zoom?: number;
}

const VIJAYAWADA: [number, number] = [16.5175, 80.6198];

function FitToPoints({ points, focusId }: { points: MapPoint[]; focusId?: string | null }) {
  const map = useMap();
  useEffect(() => {
    const focus = focusId ? points.find((p) => p.id === focusId) : undefined;
    if (focus) {
      map.setView([focus.lat, focus.lng], 15);
    } else if (points.length === 1) {
      map.setView([points[0].lat, points[0].lng], 14);
    } else if (points.length > 1) {
      const bounds: LatLngBoundsExpression = points.map((p) => [p.lat, p.lng] as [number, number]);
      map.fitBounds(bounds, { padding: [32, 32], maxZoom: 14 });
    }
  }, [map, points, focusId]);
  return null;
}

function ClickToPick({ onPick }: { onPick: (lat: number, lng: number) => void }) {
  useMapEvents({ click: (e) => onPick(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6))) });
  return null;
}

/** OpenStreetMap map with circle markers (no image assets needed). Client-only. */
export default function LeafletMap({ points, focusId, height = 420, onPick, center = VIJAYAWADA, zoom = 6 }: LeafletMapProps) {
  return (
    <MapContainer center={center} zoom={zoom} scrollWheelZoom={false} style={{ height, width: '100%' }} className="z-0 rounded-xl">
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        maxZoom={19}
      />
      <FitToPoints points={points} focusId={focusId} />
      {onPick && <ClickToPick onPick={onPick} />}
      {points.map((p) => {
        const focused = p.id === focusId;
        const color = p.active === false ? '#64748b' : '#c8102e';
        return (
          <CircleMarker
            key={p.id}
            center={[p.lat, p.lng]}
            radius={focused ? 11 : 8}
            pathOptions={{ color: '#ffffff', weight: 2, fillColor: focused ? '#10264b' : color, fillOpacity: 0.95 }}
          >
            <Tooltip direction="top" offset={[0, -6]}>
              {p.title}
            </Tooltip>
            <Popup>
              <div className="min-w-44">
                <p className="font-mono text-sm font-bold text-navy-900">{p.title}</p>
                {p.subtitle && <p className="mt-0.5 text-xs text-slate-600">{p.subtitle}</p>}
                <a
                  href={`https://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lng}#map=17/${p.lat}/${p.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1 inline-block text-xs font-semibold"
                >
                  Open larger map ↗
                </a>
              </div>
            </Popup>
          </CircleMarker>
        );
      })}
    </MapContainer>
  );
}
