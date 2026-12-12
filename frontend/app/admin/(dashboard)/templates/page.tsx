'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { MessageSquareText, Pencil, Plus, Trash2 } from 'lucide-react';
import { PageHeader } from '@/components/admin/PageHeader';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { TextArea, TextField } from '@/components/ui/Field';
import { ConfirmDialog, Modal } from '@/components/ui/Modal';
import { EmptyState, ErrorState, Spinner } from '@/components/ui/States';
import { useToast } from '@/components/ui/Toast';
import { useAdminSession } from '@/hooks/useAdminSession';
import { adminApi } from '@/services/adminApi';
import { errorMessage } from '@/services/api';
import { formatDate } from '@/services/constants';
import type { ReplyTemplate } from '@/types';

export default function TemplatesPage() {
  const toast = useToast();
  const { canWrite } = useAdminSession();
  const [items, setItems] = useState<ReplyTemplate[] | null>(null);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState<ReplyTemplate | null>(null);
  const [open, setOpen] = useState(false);
  const [toDelete, setToDelete] = useState<ReplyTemplate | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    setError('');
    adminApi
      .templates()
      .then((r) => setItems(r.items))
      .catch((e) => setError(errorMessage(e)));
  }, []);
  useEffect(load, [load]);

  return (
    <>
      <PageHeader
        title="Saved replies"
        description="Standard messages for citizens. Insert them when updating a complaint, then edit as needed — faster and consistent."
        actions={
          canWrite && (
            <Button
              onClick={() => {
                setEditing(null);
                setOpen(true);
              }}
            >
              <Plus className="h-4 w-4" aria-hidden /> New reply
            </Button>
          )
        }
      />
      <Card>
        {error ? (
          <ErrorState message={error} onRetry={load} />
        ) : !items ? (
          <Spinner />
        ) : items.length === 0 ? (
          <EmptyState icon={<MessageSquareText className="h-6 w-6" />} title="No saved replies yet" />
        ) : (
          <ul className="divide-y divide-slate-100">
            {items.map((t) => (
              <li key={t.id} className="flex items-start justify-between gap-4 p-5">
                <div className="min-w-0">
                  <p className="font-semibold text-navy-900">{t.title}</p>
                  <p className="mt-1 text-sm text-slate-600">{t.body}</p>
                  <p className="mt-1 text-xs text-slate-400">
                    {t.createdBy ? `by ${t.createdBy.username} · ` : ''}updated {formatDate(t.updatedAt)}
                  </p>
                </div>
                {canWrite && (
                  <div className="flex shrink-0 gap-1">
                    <button
                      className="rounded-md p-2 text-slate-600 hover:bg-slate-100"
                      aria-label={`Edit ${t.title}`}
                      onClick={() => {
                        setEditing(t);
                        setOpen(true);
                      }}
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button className="rounded-md p-2 text-red-600 hover:bg-red-50" aria-label={`Delete ${t.title}`} onClick={() => setToDelete(t)}>
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <TemplateForm
        open={open}
        template={editing}
        onClose={() => setOpen(false)}
        onSaved={() => {
          setOpen(false);
          load();
        }}
      />
      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Delete saved reply?"
        danger
        confirmLabel="Delete"
        loading={busy}
        message={<p>“{toDelete?.title}” will be removed. Complaints that already used it are not affected.</p>}
        onCancel={() => setToDelete(null)}
        onConfirm={async () => {
          if (!toDelete) return;
          setBusy(true);
          try {
            const r = await adminApi.deleteTemplate(toDelete.id);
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

function TemplateForm({ open, template, onClose, onSaved }: { open: boolean; template: ReplyTemplate | null; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setTitle(template?.title ?? '');
      setBody(template?.body ?? '');
      setErrors({});
    }
  }, [open, template]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const er: Record<string, string> = {};
    if (title.trim().length < 3) er.title = 'At least 3 characters.';
    if (body.trim().length < 5) er.body = 'At least 5 characters.';
    setErrors(er);
    if (Object.keys(er).length) return;
    setSaving(true);
    try {
      const r = template
        ? await adminApi.updateTemplate(template.id, { title: title.trim(), body: body.trim() })
        : await adminApi.createTemplate({ title: title.trim(), body: body.trim() });
      toast.success(r.message);
      onSaved();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={template ? 'Edit saved reply' : 'New saved reply'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="template-form" loading={saving}>
            Save
          </Button>
        </>
      }
    >
      <form id="template-form" onSubmit={submit} noValidate className="space-y-4">
        <TextField label="Short name" required maxLength={120} placeholder="Cable fault repaired" value={title} onChange={(e) => setTitle(e.target.value)} error={errors.title} />
        <TextArea label="Message to the citizen" required rows={4} maxLength={2000} value={body} onChange={(e) => setBody(e.target.value)} error={errors.body} />
      </form>
    </Modal>
  );
}
