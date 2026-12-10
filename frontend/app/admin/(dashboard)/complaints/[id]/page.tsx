'use client';

import { use, useCallback, useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { ArrowLeft, CheckCircle2, Download, Lock, Phone, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { SelectField, TextArea } from '@/components/ui/Field';
import { ComplaintStatusBadge } from '@/components/ui/Badges';
import { ComplaintTimeline } from '@/components/complaints/ComplaintTimeline';
import { ErrorState, Spinner } from '@/components/ui/States';
import { ConfirmDialog } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { useAdminSession } from '@/hooks/useAdminSession';
import { adminApi } from '@/services/adminApi';
import { ApiError, errorMessage } from '@/services/api';
import { CATEGORY_LABELS, STATUS_LABELS, STATUS_TRANSITIONS, formatDateTime } from '@/services/constants';
import type { AdminComplaint, ComplaintStatus } from '@/types';

export default function ComplaintDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { canWrite } = useAdminSession();
  const [complaint, setComplaint] = useState<AdminComplaint | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setError('');
    adminApi
      .complaint(id)
      .then((r) => setComplaint(r.complaint))
      .catch((e) => setError(errorMessage(e)));
  }, [id]);

  useEffect(load, [load]);

  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!complaint) return <Spinner label="Loading complaint…" />;
  const c = complaint;

  return (
    <>
      <Link href="/admin/complaints" className="mb-4 inline-flex items-center gap-1.5 text-sm text-navy-700 hover:underline">
        <ArrowLeft className="h-4 w-4" aria-hidden /> All complaints
      </Link>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <h1 className="font-mono text-2xl font-bold text-navy-900">{c.complaintNumber}</h1>
        <ComplaintStatusBadge status={c.status} />
      </div>

      <div className="grid gap-6 xl:grid-cols-5">
        <div className="space-y-6 xl:col-span-3">
          <Card>
            <CardHeader title="Complaint details" description={`Submitted ${formatDateTime(c.createdAt)} · Updated ${formatDateTime(c.updatedAt)}`} />
            <dl className="grid gap-4 px-5 py-4 text-sm sm:grid-cols-2">
              <Item label="Landline number" value={<span className="inline-flex items-center gap-1.5 font-mono"><Phone className="h-4 w-4 text-slate-400" aria-hidden />{c.landline.landlineNumber}</span>} />
              <Item label="Registered mobile" value={<span className="font-mono">{c.mobileNumber}</span>} />
              <Item label="Office" value={`${c.landline.officeName} (${c.landline.department})`} />
              <Item label="Division / location" value={`${c.landline.railwayDivision} · ${c.landline.location}`} />
              <Item label="Category" value={CATEGORY_LABELS[c.complaintCategory]} />
              <Item
                label="Attachment"
                value={
                  c.attachment ? (
                    canWrite ? (
                      <a href={adminApi.attachmentUrl(c.id)} className="inline-flex items-center gap-1.5 text-navy-700 hover:underline">
                        <Download className="h-4 w-4" aria-hidden /> {c.attachment.name} ({Math.ceil(c.attachment.size / 1024)} KB)
                      </a>
                    ) : (
                      c.attachment.name
                    )
                  ) : (
                    <span className="text-slate-400">None</span>
                  )
                }
              />
              <div className="sm:col-span-2">
                <Item label="Description" value={<span className="whitespace-pre-line">{c.description}</span>} />
              </div>
              {c.resolutionRemarks && (
                <div className="sm:col-span-2">
                  <Item label="Latest user-visible remarks" value={c.resolutionRemarks} />
                </div>
              )}
              {c.adminRemarks && (
                <div className="sm:col-span-2">
                  <Item label="Latest internal remarks" value={c.adminRemarks} />
                </div>
              )}
              {c.rejectionReason && (
                <div className="sm:col-span-2">
                  <Item label="Rejection reason" value={c.rejectionReason} />
                </div>
              )}
            </dl>
          </Card>

          <Card>
            <CardHeader title="Status history" description="Every change with timestamp and responsible admin." />
            <div className="px-5 py-5">
              <ComplaintTimeline
                entries={(c.history ?? []).map((h) => ({
                  status: h.newStatus,
                  at: h.createdAt,
                  remarks: h.publicRemarks,
                  internal: h.remarks,
                  by: h.updatedBy?.username ?? null,
                }))}
              />
            </div>
          </Card>
        </div>

        <div className="xl:col-span-2">
          {canWrite ? (
            <UpdatePanel complaint={c} onUpdated={setComplaint} />
          ) : (
            <Card className="p-5 text-sm text-slate-600">
              <Lock className="mb-2 h-5 w-5 text-slate-400" aria-hidden />
              Your role has read-only access. Ask an administrator to update this complaint.
            </Card>
          )}
        </div>
      </div>
    </>
  );
}

function UpdatePanel({ complaint, onUpdated }: { complaint: AdminComplaint; onUpdated: (c: AdminComplaint) => void }) {
  const toast = useToast();
  const allowed = STATUS_TRANSITIONS[complaint.status];
  const [status, setStatus] = useState<ComplaintStatus | ''>('');
  const [internalRemarks, setInternal] = useState('');
  const [resolutionRemarks, setResolution] = useState('');
  const [rejectionReason, setReason] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);

  useEffect(() => {
    setStatus('');
    setInternal('');
    setResolution('');
    setReason('');
    setErrors({});
  }, [complaint.status, complaint.updatedAt]);

  const submit = async (override?: { status: ComplaintStatus }) => {
    const next = override?.status ?? status;
    const e: Record<string, string> = {};
    if (!next && !internalRemarks.trim() && !resolutionRemarks.trim()) e.form = 'Choose a new status or add a remark.';
    if (next === 'REJECTED' && rejectionReason.trim().length < 5) e.rejectionReason = 'Give a reason (at least 5 characters).';
    setErrors(e);
    if (Object.keys(e).length) return;

    setSaving(true);
    try {
      const res = await adminApi.updateComplaint(complaint.id, {
        ...(next ? { status: next } : {}),
        ...(internalRemarks.trim() ? { internalRemarks: internalRemarks.trim() } : {}),
        ...(resolutionRemarks.trim() ? { resolutionRemarks: resolutionRemarks.trim() } : {}),
        ...(next === 'REJECTED' ? { rejectionReason: rejectionReason.trim() } : {}),
      });
      toast.success(next ? `Status changed to ${STATUS_LABELS[next]}` : 'Remarks added');
      onUpdated(res.complaint);
    } catch (err) {
      if (err instanceof ApiError && err.details?.length) {
        setErrors(Object.fromEntries(err.details.map((d) => [d.field, d.message])));
      } else toast.error(errorMessage(err));
    } finally {
      setSaving(false);
      setConfirmClose(false);
    }
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    submit();
  };

  return (
    <Card className="sticky top-20">
      <CardHeader title="Update complaint" description={allowed.length ? 'Change status and add remarks.' : 'This complaint is closed.'} />
      <form onSubmit={onSubmit} noValidate className="space-y-4 px-5 py-4">
        {allowed.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {allowed.includes('RESOLVED') && (
              <Button size="sm" variant="secondary" onClick={() => setStatus('RESOLVED')}>
                <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden /> Mark resolved
              </Button>
            )}
            {allowed.includes('CLOSED') && (
              <Button size="sm" variant="secondary" onClick={() => setConfirmClose(true)}>
                <XCircle className="h-4 w-4 text-slate-500" aria-hidden /> Close complaint
              </Button>
            )}
          </div>
        )}

        {allowed.length > 0 && (
          <SelectField label="New status" value={status} onChange={(e) => setStatus(e.target.value as ComplaintStatus | '')}>
            <option value="">Keep as {STATUS_LABELS[complaint.status]}</option>
            {allowed.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABELS[s]}
              </option>
            ))}
          </SelectField>
        )}

        {status === 'REJECTED' && (
          <TextArea
            label="Reason for rejection"
            required
            rows={3}
            maxLength={1000}
            value={rejectionReason}
            onChange={(e) => setReason(e.target.value)}
            error={errors.rejectionReason}
            hint="Shown to the citizen."
          />
        )}

        {complaint.status !== 'CLOSED' && (
          <TextArea
            label="Resolution remarks (visible to citizen)"
            rows={3}
            maxLength={2000}
            value={resolutionRemarks}
            onChange={(e) => setResolution(e.target.value)}
            error={errors.resolutionRemarks}
            placeholder="e.g. Cable fault repaired; line tested OK."
          />
        )}

        <TextArea
          label="Internal remarks (admins only)"
          rows={3}
          maxLength={2000}
          value={internalRemarks}
          onChange={(e) => setInternal(e.target.value)}
          error={errors.internalRemarks}
          placeholder="Notes for staff — never shown to the citizen."
        />

        {errors.form && (
          <p className="text-sm text-red-600" role="alert">
            {errors.form}
          </p>
        )}

        <Button type="submit" className="w-full" loading={saving}>
          Save update
        </Button>
      </form>

      <ConfirmDialog
        open={confirmClose}
        title="Close this complaint?"
        message="Closed complaints cannot be reopened or changed further (internal remarks can still be added)."
        confirmLabel="Close complaint"
        loading={saving}
        onCancel={() => setConfirmClose(false)}
        onConfirm={() => submit({ status: 'CLOSED' })}
      />
    </Card>
  );
}

function Item({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="mt-0.5 font-medium break-words text-slate-800">{value}</dd>
    </div>
  );
}
