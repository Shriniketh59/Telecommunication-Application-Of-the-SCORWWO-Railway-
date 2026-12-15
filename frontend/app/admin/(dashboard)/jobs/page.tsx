'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { AlarmClock, Camera, CheckCircle2, MapPin, Navigation, PhoneCall, Truck } from 'lucide-react';
import { PageHeader } from '@/components/admin/PageHeader';
import { Card } from '@/components/ui/Card';
import { EmptyState, ErrorState, Spinner } from '@/components/ui/States';
import { useToast } from '@/components/ui/Toast';
import { useLiveRefresh } from '@/hooks/useLiveRefresh';
import { adminApi } from '@/services/adminApi';
import { errorMessage } from '@/services/api';
import { CATEGORY_LABELS, formatDateTime } from '@/services/constants';
import type { FieldJob } from '@/types';

type Step = 'EN_ROUTE' | 'ON_SITE' | 'FIXED';

export default function MyJobsPage() {
  const [items, setItems] = useState<FieldJob[] | null>(null);
  const [error, setError] = useState('');
  const load = useCallback(() => {
    setError('');
    adminApi
      .myJobs()
      .then((r) => setItems(r.items))
      .catch((e) => setError(errorMessage(e)));
  }, []);
  useEffect(load, [load]);
  useLiveRefresh(load, ['complaint.created', 'complaint.updated']);

  return (
    <>
      <PageHeader title="My field jobs" description="Open complaints assigned to you. Tap a step as you go — the citizen sees each update and gets an SMS." />
      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : !items ? (
        <Spinner label="Loading jobs…" />
      ) : items.length === 0 ? (
        <EmptyState title="No open jobs" description="Nothing is assigned to you right now." />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {items.map((j) => (
            <JobCard key={j.id} job={j} onChanged={load} />
          ))}
        </div>
      )}
    </>
  );
}

function JobCard({ job: j, onChanged }: { job: FieldJob; onChanged: () => void }) {
  const toast = useToast();
  const [busy, setBusy] = useState<Step | null>(null);
  const [fixing, setFixing] = useState(false);
  const [note, setNote] = useState('');
  const [photo, setPhoto] = useState<File | null>(null);
  const l = j.landline;

  const send = async (step: Step) => {
    setBusy(step);
    const form = new FormData();
    form.set('step', step);
    if (step === 'FIXED') {
      if (note.trim()) form.set('note', note.trim());
      if (photo) form.set('photo', photo);
    }
    try {
      const r = await adminApi.fieldAction(j.id, form);
      toast.success(step === 'FIXED' ? `${j.complaintNumber} marked fixed` : r.message);
      onChanged();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const reached = j.fieldStatus === 'ON_SITE';
  const onWay = j.fieldStatus === 'EN_ROUTE' || reached;

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <Link href={`/admin/complaints/${j.id}`} className="font-mono font-semibold text-navy-800 hover:underline">
            {j.complaintNumber}
          </Link>
          <p className="text-sm font-medium text-slate-900">{CATEGORY_LABELS[j.complaintCategory]}</p>
        </div>
        {j.dueAt && (
          <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${j.overdue ? 'bg-red-50 text-red-700' : 'bg-slate-100 text-slate-700'}`}>
            <AlarmClock className="h-3.5 w-3.5" aria-hidden /> {j.overdue ? 'Overdue' : 'Due'} {formatDateTime(j.dueAt)}
          </span>
        )}
      </div>
      <p className="mt-2 line-clamp-3 text-sm text-slate-600">{j.description}</p>
      <div className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-sm">
        <p className="font-mono font-semibold text-navy-900">{l.landlineNumber}</p>
        <p className="text-slate-700">
          {l.officeName} · {l.location}
          {l.section ? ` · ${l.section}` : ''}
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          <a href={`tel:${l.landlineNumber}`} className="inline-flex items-center gap-1 text-xs font-semibold text-navy-700 hover:underline">
            <PhoneCall className="h-3.5 w-3.5" aria-hidden /> Test call
          </a>
          {l.latitude != null && l.longitude != null && (
            <a
              href={`https://www.google.com/maps/dir/?api=1&destination=${l.latitude},${l.longitude}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-semibold text-navy-700 hover:underline"
            >
              <Navigation className="h-3.5 w-3.5" aria-hidden /> Directions
            </a>
          )}
        </div>
      </div>

      {!fixing ? (
        <div className="mt-4 grid grid-cols-3 gap-2">
          <StepBtn done={onWay} busy={busy === 'EN_ROUTE'} onClick={() => send('EN_ROUTE')} icon={<Truck className="h-5 w-5" />} label="On the way" />
          <StepBtn done={reached} busy={busy === 'ON_SITE'} onClick={() => send('ON_SITE')} icon={<MapPin className="h-5 w-5" />} label="Reached" />
          <StepBtn done={false} busy={false} onClick={() => setFixing(true)} icon={<CheckCircle2 className="h-5 w-5" />} label="Fixed" primary />
        </div>
      ) : (
        <div className="mt-4 space-y-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3">
          <label htmlFor={`note-${j.id}`} className="text-xs font-semibold text-emerald-900">What was done? (shown to the citizen)</label>
          <textarea
            id={`note-${j.id}`}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={2}
            maxLength={1000}
            className="w-full rounded-lg border border-emerald-300 bg-white px-3 py-2 text-sm"
            placeholder="e.g. Replaced wet junction box; line tested OK."
          />
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-emerald-300 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-900">
            <Camera className="h-3.5 w-3.5" aria-hidden /> {photo ? photo.name : 'Add repair photo'}
            <input type="file" accept="image/jpeg,image/png" capture="environment" className="sr-only" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
          </label>
          <div className="flex gap-2 pt-1">
            <button
              type="button"
              disabled={busy !== null || (!note.trim() && !photo)}
              onClick={() => send('FIXED')}
              className="flex-1 rounded-lg bg-emerald-600 px-3 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              {busy === 'FIXED' ? 'Saving…' : 'Mark as fixed'}
            </button>
            <button type="button" onClick={() => setFixing(false)} className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm font-semibold text-slate-700">
              Cancel
            </button>
          </div>
        </div>
      )}
    </Card>
  );
}

function StepBtn({ done, busy, onClick, icon, label, primary }: { done: boolean; busy: boolean; onClick: () => void; icon: React.ReactNode; label: string; primary?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      aria-pressed={done}
      className={`flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2 text-xs font-semibold transition ${
        primary
          ? 'border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700'
          : done
            ? 'border-sky-300 bg-sky-50 text-sky-800'
            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
      }`}
    >
      <span aria-hidden>{icon}</span>
      {busy ? 'Saving…' : label}
    </button>
  );
}
