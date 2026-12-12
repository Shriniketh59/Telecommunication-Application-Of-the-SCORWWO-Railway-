'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Clock, Plus, RotateCcw, Zap } from 'lucide-react';
import { PageHeader } from '@/components/admin/PageHeader';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { FilterSelect, TextArea, TextField } from '@/components/ui/Field';
import { ConfirmDialog, Modal } from '@/components/ui/Modal';
import { EmptyState, ErrorState, Spinner } from '@/components/ui/States';
import { useToast } from '@/components/ui/Toast';
import { useAdminSession } from '@/hooks/useAdminSession';
import { useLiveRefresh } from '@/hooks/useLiveRefresh';
import { adminApi } from '@/services/adminApi';
import { ApiError, errorMessage } from '@/services/api';
import { formatDateTime } from '@/services/constants';
import { outageScope } from '@/services/outages';
import type { AdminOutage } from '@/types';

export default function OutagesPage() {
  const toast = useToast();
  const { canWrite } = useAdminSession();
  const [status, setStatus] = useState<'ACTIVE' | 'RESOLVED' | ''>('ACTIVE');
  const [items, setItems] = useState<AdminOutage[] | null>(null);
  const [error, setError] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [toResolve, setToResolve] = useState<AdminOutage | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    setError('');
    adminApi
      .outages(status || undefined)
      .then((r) => setItems(r.items))
      .catch((e) => setError(errorMessage(e)));
  }, [status]);
  useEffect(load, [load]);
  useLiveRefresh(() => load(), ['outage.changed', 'complaint.created', 'complaint.updated']);

  const setOutageStatus = async (o: AdminOutage, next: 'ACTIVE' | 'RESOLVED') => {
    setBusy(true);
    try {
      const r = await adminApi.updateOutage(o.id, { status: next });
      toast.success(r.message);
      setToResolve(null);
      load();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Outages"
        description="Post known faults (cable cut, exchange down) so the public sees them at once and does not file duplicate complaints. Resolve them when service is back."
        actions={
          canWrite && (
            <Button onClick={() => setFormOpen(true)}>
              <Plus className="h-4 w-4" aria-hidden /> Report outage
            </Button>
          )
        }
      />
      <Card>
        <div className="flex gap-3 border-b border-slate-100 p-4">
          <FilterSelect value={status} onChange={(e) => setStatus(e.target.value as typeof status)} aria-label="Filter by status">
            <option value="ACTIVE">Active</option>
            <option value="RESOLVED">Resolved</option>
            <option value="">All</option>
          </FilterSelect>
        </div>
        {error ? (
          <ErrorState message={error} onRetry={load} />
        ) : !items ? (
          <Spinner />
        ) : items.length === 0 ? (
          <EmptyState
            icon={<Zap className="h-6 w-6" />}
            title={status === 'ACTIVE' ? 'No active outages' : 'No outages'}
            description="When many lines fail at once, post an outage here. It appears on the public site immediately."
          />
        ) : (
          <ul className="divide-y divide-slate-100">
            {items.map((o) => {
              const overdue = o.status === 'ACTIVE' && o.expectedRestoreAt && new Date(o.expectedRestoreAt) < new Date();
              return (
                <li key={o.id} className="flex flex-col gap-3 p-5 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${o.status === 'ACTIVE' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-50 text-emerald-700'}`}
                      >
                        {o.status === 'ACTIVE' ? 'Active' : 'Resolved'}
                      </span>
                      <h2 className="font-semibold text-navy-900">{o.title}</h2>
                    </div>
                    {o.details && <p className="mt-1 text-sm text-slate-600">{o.details}</p>}
                    <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                      <span>Affects: {outageScope(o)}</span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" aria-hidden /> Since {formatDateTime(o.startedAt)}
                      </span>
                      {o.expectedRestoreAt && (
                        <span className={overdue ? 'font-semibold text-rail-600' : ''}>
                          {overdue ? 'Restore time passed · ' : 'Expected back '}
                          {formatDateTime(o.expectedRestoreAt)}
                        </span>
                      )}
                      {o.resolvedAt && <span>Resolved {formatDateTime(o.resolvedAt)}</span>}
                      <span>by {o.createdBy?.username ?? '—'}</span>
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    {o.status === 'ACTIVE' && (
                      <span className="text-right text-xs text-slate-500">
                        <span className="block text-lg font-bold text-navy-900 tabular-nums">{o.openComplaints}</span>
                        open complaint(s) covered
                      </span>
                    )}
                    {canWrite &&
                      (o.status === 'ACTIVE' ? (
                        <Button size="sm" onClick={() => setToResolve(o)}>
                          <CheckCircle2 className="h-4 w-4" aria-hidden /> Mark resolved
                        </Button>
                      ) : (
                        <Button size="sm" variant="secondary" loading={busy} onClick={() => setOutageStatus(o, 'ACTIVE')}>
                          <RotateCcw className="h-4 w-4" aria-hidden /> Reopen
                        </Button>
                      ))}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <OutageForm open={formOpen} onClose={() => setFormOpen(false)} onSaved={() => { setFormOpen(false); setStatus('ACTIVE'); load(); }} />
      <ConfirmDialog
        open={Boolean(toResolve)}
        title="Mark outage resolved?"
        confirmLabel="Mark resolved"
        loading={busy}
        onCancel={() => setToResolve(null)}
        onConfirm={() => toResolve && setOutageStatus(toResolve, 'RESOLVED')}
        message={
          <p>
            “{toResolve?.title}” will disappear from the public site.
            {toResolve && toResolve.openComplaints > 0 && ` ${toResolve.openComplaints} open complaint(s) for these lines still need to be closed in Complaints.`}
          </p>
        }
      />
    </>
  );
}

function OutageForm({ open, onClose, onSaved }: { open: boolean; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [division, setDivision] = useState('');
  const [prefixes, setPrefixes] = useState('');
  const [restore, setRestore] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setTitle('');
      setDetails('');
      setDivision('');
      setPrefixes('');
      setRestore('');
      setErrors({});
    }
  }, [open]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const list = prefixes.split(/[,\s]+/).map((p) => p.replace(/[-()]/g, '')).filter(Boolean);
    const er: Record<string, string> = {};
    if (title.trim().length < 3) er.title = 'At least 3 characters.';
    if (list.some((p) => !/^\d{2,15}$/.test(p))) er.numberPrefixes = 'Each prefix must be 2–15 digits.';
    if (!list.length && !division.trim()) er.numberPrefixes = 'Give number prefixes or a division, so the right lines are matched.';
    setErrors(er);
    if (Object.keys(er).length) return;
    setSaving(true);
    try {
      const r = await adminApi.createOutage({
        title: title.trim(),
        details: details.trim() || null,
        railwayDivision: division.trim() || null,
        numberPrefixes: list,
        expectedRestoreAt: restore ? new Date(restore).toISOString() : null,
      });
      toast.success(r.message);
      onSaved();
    } catch (err) {
      if (err instanceof ApiError && err.details?.length) setErrors(Object.fromEntries(err.details.map((d) => [d.field, d.message])));
      else toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title="Report an outage"
      description="It shows on the public site right away, and complaint forms for matching lines warn people that it is already known."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="outage-form" loading={saving}>
            Publish outage
          </Button>
        </>
      }
    >
      <form id="outage-form" onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <TextField label="Title" required maxLength={200} placeholder="Cable cut near Vijayawada yard" value={title} onChange={(e) => setTitle(e.target.value)} error={errors.title} />
        </div>
        <div className="sm:col-span-2">
          <TextArea label="Details (optional)" rows={3} maxLength={2000} value={details} onChange={(e) => setDetails(e.target.value)} />
        </div>
        <TextField
          label="Affected number prefixes"
          placeholder="0866257, 0866258"
          value={prefixes}
          onChange={(e) => setPrefixes(e.target.value)}
          error={errors.numberPrefixes}
          hint="Lines whose number starts with any of these."
        />
        <TextField label="Or whole division" placeholder="Vijayawada" maxLength={120} value={division} onChange={(e) => setDivision(e.target.value)} hint="Used only if no prefixes are given." />
        <TextField label="Expected back (optional)" type="datetime-local" value={restore} onChange={(e) => setRestore(e.target.value)} />
      </form>
    </Modal>
  );
}
