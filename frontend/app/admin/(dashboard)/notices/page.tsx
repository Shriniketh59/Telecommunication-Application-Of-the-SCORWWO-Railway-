'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Eye, Pencil, Pin, Plus, Trash2 } from 'lucide-react';
import { PageHeader } from '@/components/admin/PageHeader';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { FilterSelect, SelectField, TextArea, TextField } from '@/components/ui/Field';
import { ConfirmDialog, Modal } from '@/components/ui/Modal';
import { EmptyState, ErrorState, Spinner } from '@/components/ui/States';
import { Pagination } from '@/components/ui/Pagination';
import { useToast } from '@/components/ui/Toast';
import { useAdminSession } from '@/hooks/useAdminSession';
import { adminApi, type NoticeInput } from '@/services/adminApi';
import { ApiError, errorMessage } from '@/services/api';
import { formatDate } from '@/services/constants';
import { NOTICE_CATEGORY_LABELS, NOTICE_CATEGORY_STYLES } from '@/services/noticeMeta';
import type { AdminNotice, NoticeCategory, Paginated } from '@/types';

const empty: NoticeInput = { title: '', body: '', category: 'NOTICE', linkUrl: null, isPinned: false, showInTicker: true, status: 'DRAFT', expiresAt: null };

export default function NoticesAdminPage() {
  const toast = useToast();
  const { canWrite } = useAdminSession();
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Paginated<AdminNotice> | null>(null);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState<AdminNotice | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [toDelete, setToDelete] = useState<AdminNotice | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    setError('');
    adminApi
      .notices({ page, pageSize: 15, status: status || undefined })
      .then(setData)
      .catch((e) => setError(errorMessage(e)));
  }, [page, status]);
  useEffect(load, [load]);

  if (!canWrite) return <EmptyState title="Restricted" description="Only administrators can manage notices." />;

  return (
    <>
      <PageHeader
        title="Notices & news"
        description="Publish announcements, circulars, news and events. Published items appear on the public Notices page and, if chosen, in the scrolling ticker."
        actions={
          <Button
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4" aria-hidden /> New notice
          </Button>
        }
      />
      <Card>
        <div className="flex gap-3 border-b border-slate-100 p-4">
          <FilterSelect value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by status">
            <option value="">All</option>
            <option value="PUBLISHED">Published</option>
            <option value="DRAFT">Drafts</option>
          </FilterSelect>
        </div>
        {error ? (
          <ErrorState message={error} onRetry={load} />
        ) : !data ? (
          <Spinner />
        ) : data.items.length === 0 ? (
          <EmptyState title="No notices yet" description="Create the first announcement for the public site." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-slate-50 text-xs tracking-wide text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-3 font-medium">Title</th>
                  <th className="px-4 py-3 font-medium">Category</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Published / expires</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.items.map((n) => (
                  <tr key={n.id}>
                    <td className="px-4 py-3">
                      <p className="flex items-center gap-1.5 font-semibold text-navy-900">
                        {n.isPinned && <Pin className="h-3.5 w-3.5 text-rail-600" aria-label="Pinned" />} {n.title}
                      </p>
                      <p className="text-xs text-slate-500">
                        by {n.createdBy?.username ?? '—'} · {n.showInTicker ? 'In ticker' : 'Not in ticker'}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${NOTICE_CATEGORY_STYLES[n.category]}`}>
                        {NOTICE_CATEGORY_LABELS[n.category]}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${n.status === 'PUBLISHED' ? 'bg-emerald-50 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}
                      >
                        {n.status === 'PUBLISHED' ? 'Published' : 'Draft'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {n.publishedAt ? formatDate(n.publishedAt) : '—'}
                      {n.expiresAt && <span className="block text-slate-400">until {formatDate(n.expiresAt)}</span>}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1">
                        {n.status === 'PUBLISHED' && (
                          <a href={`/notices/${n.id}`} target="_blank" className="rounded-md p-2 text-slate-600 hover:bg-slate-100" aria-label="View on site" title="View on site">
                            <Eye className="h-4 w-4" />
                          </a>
                        )}
                        <button
                          className="rounded-md p-2 text-slate-600 hover:bg-slate-100"
                          aria-label="Edit"
                          title="Edit"
                          onClick={() => {
                            setEditing(n);
                            setFormOpen(true);
                          }}
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button className="rounded-md p-2 text-red-600 hover:bg-red-50" aria-label="Delete" title="Delete" onClick={() => setToDelete(n)}>
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pagination page={data.page} totalPages={data.totalPages} total={data.total} pageSize={data.pageSize} onChange={setPage} />
          </div>
        )}
      </Card>

      <NoticeForm
        open={formOpen}
        notice={editing}
        onClose={() => setFormOpen(false)}
        onSaved={() => {
          setFormOpen(false);
          load();
        }}
      />
      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Delete notice?"
        danger
        confirmLabel="Delete"
        loading={busy}
        message={<p>“{toDelete?.title}” will be removed from the site permanently.</p>}
        onCancel={() => setToDelete(null)}
        onConfirm={async () => {
          if (!toDelete) return;
          setBusy(true);
          try {
            const r = await adminApi.deleteNotice(toDelete.id);
            toast.success(r.message);
            setToDelete(null);
            load();
          } catch (e) {
            toast.error(errorMessage(e));
          } finally {
            setBusy(false);
          }
        }}
      />
    </>
  );
}

function toDateInput(iso: string | null) {
  return iso ? iso.slice(0, 10) : '';
}

function NoticeForm({ open, notice, onClose, onSaved }: { open: boolean; notice: AdminNotice | null; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [form, setForm] = useState<NoticeInput>(empty);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setForm(
      notice
        ? {
            title: notice.title,
            body: notice.body,
            category: notice.category,
            linkUrl: notice.linkUrl,
            isPinned: notice.isPinned,
            showInTicker: notice.showInTicker,
            status: notice.status,
            expiresAt: toDateInput(notice.expiresAt) || null,
          }
        : empty,
    );
  }, [open, notice]);

  const set = <K extends keyof NoticeInput>(k: K, v: NoticeInput[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((e) => ({ ...e, [k]: '' }));
  };

  const submit = async (e: FormEvent, publish?: boolean) => {
    e.preventDefault();
    const er: Record<string, string> = {};
    if (form.title.trim().length < 3) er.title = 'At least 3 characters.';
    if (form.body.trim().length < 3) er.body = 'At least 3 characters.';
    if (form.linkUrl && !/^(https?:\/\/|\/)/.test(form.linkUrl)) er.linkUrl = 'Start with https:// or / (a page on this site).';
    setErrors(er);
    if (Object.keys(er).length) return;
    const payload: NoticeInput = {
      ...form,
      title: form.title.trim(),
      body: form.body.trim(),
      linkUrl: form.linkUrl?.trim() || null,
      status: publish === undefined ? form.status : publish ? 'PUBLISHED' : 'DRAFT',
      expiresAt: form.expiresAt ? new Date(`${form.expiresAt}T23:59:59`).toISOString() : null,
    };
    setSaving(true);
    try {
      const r = notice ? await adminApi.updateNotice(notice.id, payload) : await adminApi.createNotice(payload);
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
      title={notice ? 'Edit notice' : 'New notice'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button variant="secondary" onClick={(e) => submit(e, false)} loading={saving}>
            Save as draft
          </Button>
          <Button onClick={(e) => submit(e, true)} loading={saving}>
            Publish
          </Button>
        </>
      }
    >
      <form onSubmit={(e) => submit(e)} noValidate className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <TextField label="Title" required maxLength={200} value={form.title} onChange={(e) => set('title', e.target.value)} error={errors.title} />
        </div>
        <SelectField label="Category" value={form.category} onChange={(e) => set('category', e.target.value as NoticeCategory)}>
          {Object.entries(NOTICE_CATEGORY_LABELS).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </SelectField>
        <TextField
          label="Show until (optional)"
          type="date"
          value={form.expiresAt ?? ''}
          onChange={(e) => set('expiresAt', e.target.value || null)}
          hint="Hidden from the site after this date."
        />
        <div className="sm:col-span-2">
          <TextArea label="Details" required rows={6} maxLength={5000} value={form.body} onChange={(e) => set('body', e.target.value)} error={errors.body} />
        </div>
        <div className="sm:col-span-2">
          <TextField
            label="Link (optional)"
            placeholder="https://… or /complaint"
            maxLength={500}
            value={form.linkUrl ?? ''}
            onChange={(e) => set('linkUrl', e.target.value || null)}
            error={errors.linkUrl}
          />
        </div>
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" className="h-4 w-4 accent-navy-700" checked={form.isPinned} onChange={(e) => set('isPinned', e.target.checked)} />
          Pin to the top
        </label>
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" className="h-4 w-4 accent-navy-700" checked={form.showInTicker} onChange={(e) => set('showInTicker', e.target.checked)} />
          Show in the scrolling ticker
        </label>
      </form>
    </Modal>
  );
}
