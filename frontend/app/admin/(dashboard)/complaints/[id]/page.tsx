'use client';

import { use, useCallback, useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { AlarmClock, ArrowLeft, CheckCircle2, Download, Lock, MapPin, Phone, Star, UserCheck, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { SelectField, TextArea, TextField } from '@/components/ui/Field';
import { MapView } from '@/components/map/MapView';
import { ComplaintStatusBadge } from '@/components/ui/Badges';
import { ComplaintTimeline } from '@/components/complaints/ComplaintTimeline';
import { PdfButton } from '@/components/complaints/PdfButton';
import { ChatThread } from '@/components/complaints/ChatThread';
import { useLiveRefresh } from '@/hooks/useLiveRefresh';
import { ErrorState, Spinner } from '@/components/ui/States';
import { ConfirmDialog } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { useAdminSession } from '@/hooks/useAdminSession';
import { adminApi } from '@/services/adminApi';
import { ApiError, errorMessage } from '@/services/api';
import { CATEGORY_LABELS, STATUS_LABELS, STATUS_TRANSITIONS, formatDateTime } from '@/services/constants';
import type { AdminComplaint, AdminMessage, ComplaintStatus, ReplyTemplate } from '@/types';

export default function ComplaintDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { canWrite, canWorkComplaints } = useAdminSession();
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
        {c.fieldStatus && (
          <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-semibold text-sky-800 ring-1 ring-sky-200">
            Field: {FIELD_LABEL[c.fieldStatus]}
            {c.fieldUpdatedAt ? ` · ${formatDateTime(c.fieldUpdatedAt)}` : ''}
          </span>
        )}
        <div className="ml-auto">
          <PdfButton path={`/admin/complaints/${c.id}/pdf`} complaintNumber={c.complaintNumber} />
        </div>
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
                    canWorkComplaints ? (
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

          {c.feedback && (
            <Card>
              <CardHeader title="Citizen feedback" description={`Received ${formatDateTime(c.feedback.createdAt)}`} />
              <div className="px-5 py-4">
                <div className="flex items-center gap-1" aria-label={`${c.feedback.rating} out of 5 stars`}>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Star key={n} className={`h-5 w-5 ${c.feedback!.rating >= n ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`} aria-hidden />
                  ))}
                  <span className="ml-2 text-sm font-semibold text-slate-700">{c.feedback.rating}/5</span>
                </div>
                {c.feedback.comment && <p className="mt-2 text-sm text-slate-700">“{c.feedback.comment}”</p>}
              </div>
            </Card>
          )}

          {c.landline.latitude != null && c.landline.longitude != null && (
            <Card>
              <CardHeader
                title={
                  <span className="inline-flex items-center gap-2">
                    <MapPin className="h-5 w-5 text-rail-600" aria-hidden /> Office location
                  </span>
                }
                description={`${c.landline.officeName} · ${c.landline.location}${c.landline.section ? ` · ${c.landline.section}` : ''}`}
              />
              <div className="p-4">
                <MapView
                  height={260}
                  points={[{ id: c.landline.landlineNumber, lat: c.landline.latitude, lng: c.landline.longitude, title: c.landline.landlineNumber, subtitle: c.landline.officeName }]}
                />
              </div>
            </Card>
          )}

          <MessagesPanel complaintId={c.id} canWrite={canWorkComplaints} closed={c.status === 'CLOSED' || c.status === 'REJECTED'} />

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

        <div className="space-y-6 xl:col-span-2">
          <AssignmentPanel complaint={c} canAssign={canWrite} onUpdated={setComplaint} />
          {canWorkComplaints ? (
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

const FIELD_LABEL = { EN_ROUTE: 'On the way', ON_SITE: 'On site', FIXED: 'Fixed' } as const;

function MessagesPanel({ complaintId, canWrite, closed }: { complaintId: string; canWrite: boolean; closed: boolean }) {
  const toast = useToast();
  const [items, setItems] = useState<AdminMessage[] | null>(null);
  const load = useCallback(() => {
    adminApi.messages(complaintId).then((r) => setItems(r.items)).catch(() => setItems((v) => v ?? []));
  }, [complaintId]);
  useEffect(load, [load]);
  useLiveRefresh(load, ['complaint.message'], complaintId);

  return (
    <Card>
      <CardHeader title="Messages with citizen" description="Public replies are sent to the citizen with an SMS alert. Internal notes stay inside the team." />
      {items === null ? (
        <Spinner label="Loading messages…" />
      ) : (
        <ChatThread
          allowInternal
          items={items.map((m) => ({
            id: m.id,
            mine: m.sender === 'STAFF',
            who: m.sender === 'CITIZEN' ? 'Citizen' : (m.author?.username ?? 'Staff'),
            body: m.body,
            at: m.createdAt,
            internal: m.internal,
            attachment: m.attachment ? (
              <a href={adminApi.messageAttachmentUrl(complaintId, m.id)} target="_blank" rel="noopener noreferrer" className="font-semibold underline">
                📎 {m.attachment.name}
              </a>
            ) : undefined,
          }))}
          disabledReason={!canWrite ? 'Your role can read messages but not reply.' : undefined}
          placeholder={closed ? 'Complaint closed — internal notes only' : 'Reply to the citizen…'}
          onSend={async (body, file, internal) => {
            const form = new FormData();
            form.set('body', body);
            form.set('internal', String(internal || closed));
            if (file) form.set('attachment', file);
            try {
              const r = await adminApi.sendMessage(complaintId, form);
              setItems((v) => [...(v ?? []), r.message]);
              toast.success(r.message.internal ? 'Note added' : 'Reply sent — citizen notified by SMS');
              return true;
            } catch (err) {
              toast.error(errorMessage(err));
              return false;
            }
          }}
        />
      )}
    </Card>
  );
}

function toLocalInput(iso: string | null) {
  if (!iso) return '';
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

function AssignmentPanel({ complaint: c, canAssign, onUpdated }: { complaint: AdminComplaint; canAssign: boolean; onUpdated: (c: AdminComplaint) => void }) {
  const toast = useToast();
  const [people, setPeople] = useState<{ id: string; username: string; role: string }[]>([]);
  const [assignee, setAssignee] = useState(c.assignedTo?.id ?? '');
  const [due, setDue] = useState(toLocalInput(c.dueAt));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setAssignee(c.assignedTo?.id ?? '');
    setDue(toLocalInput(c.dueAt));
  }, [c.assignedTo?.id, c.dueAt]);

  useEffect(() => {
    if (canAssign) adminApi.assignable().then((r) => setPeople(r.items)).catch(() => {});
  }, [canAssign]);

  const changed = assignee !== (c.assignedTo?.id ?? '') || due !== toLocalInput(c.dueAt);
  const save = async () => {
    setSaving(true);
    try {
      const data: { assignedToId?: string | null; dueAt?: string | null } = {};
      if (assignee !== (c.assignedTo?.id ?? '')) data.assignedToId = assignee || null;
      if (due !== toLocalInput(c.dueAt)) data.dueAt = due ? new Date(due).toISOString() : null;
      const r = await adminApi.updateComplaint(c.id, data);
      toast.success('Assignment updated');
      onUpdated(r.complaint);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader
        title={
          <span className="inline-flex items-center gap-2">
            <UserCheck className="h-5 w-5 text-navy-700" aria-hidden /> Assignment &amp; SLA
          </span>
        }
      />
      <div className="space-y-4 px-5 py-4 text-sm">
        <div className="flex flex-wrap gap-2">
          {c.overdue ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-rail-50 px-3 py-1 text-xs font-bold text-rail-700 ring-1 ring-rail-100">
              <AlarmClock className="h-3.5 w-3.5" aria-hidden /> Overdue{c.escalatedAt ? ' · escalated' : ''}
            </span>
          ) : c.dueAt && !c.resolvedAt ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-navy-50 px-3 py-1 text-xs font-semibold text-navy-800">
              <AlarmClock className="h-3.5 w-3.5" aria-hidden /> Due {formatDateTime(c.dueAt)}
            </span>
          ) : null}
          {c.resolvedAt && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
              Resolved {formatDateTime(c.resolvedAt)}
              {c.dueAt && ` · ${new Date(c.resolvedAt) <= new Date(c.dueAt) ? 'within SLA' : 'after SLA'}`}
            </span>
          )}
        </div>
        {canAssign ? (
          <>
            <SelectField label="Assigned to" value={assignee} onChange={(e) => setAssignee(e.target.value)}>
              <option value="">— Unassigned —</option>
              {people.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.username} ({p.role.replace('_', ' ').toLowerCase()})
                </option>
              ))}
            </SelectField>
            <TextField label="Resolution target (due)" type="datetime-local" value={due} onChange={(e) => setDue(e.target.value)} />
            <Button onClick={save} disabled={!changed} loading={saving} className="w-full">
              Save assignment
            </Button>
          </>
        ) : (
          <dl className="space-y-1">
            <div className="flex justify-between">
              <dt className="text-slate-500">Assigned to</dt>
              <dd className="font-semibold">{c.assignedTo?.username ?? 'Unassigned'}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Due</dt>
              <dd className="font-semibold">{c.dueAt ? formatDateTime(c.dueAt) : '—'}</dd>
            </div>
          </dl>
        )}
      </div>
    </Card>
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
  const [templates, setTemplates] = useState<ReplyTemplate[]>([]);
  useEffect(() => {
    adminApi.templates().then((r) => setTemplates(r.items)).catch(() => {});
  }, []);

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
    <Card>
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

        {complaint.status !== 'CLOSED' && templates.length > 0 && (
          <SelectField
            label="Insert a saved reply"
            value=""
            onChange={(e) => {
              const t = templates.find((x) => x.id === e.target.value);
              if (t) setResolution((r) => (r.trim() ? `${r.trim()} ${t.body}` : t.body));
            }}
            hint="Adds the text below; you can still edit it."
          >
            <option value="">Choose a saved reply…</option>
            {templates.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title}
              </option>
            ))}
          </SelectField>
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
