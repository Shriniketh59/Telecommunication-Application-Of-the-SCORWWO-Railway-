'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Copy, KeyRound, Plus, ShieldCheck, ShieldOff, UserCheck, UserX } from 'lucide-react';
import { PageHeader } from '@/components/admin/PageHeader';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { FilterSelect, SelectField, TextField } from '@/components/ui/Field';
import { ConfirmDialog, Modal } from '@/components/ui/Modal';
import { EmptyState, ErrorState, Spinner } from '@/components/ui/States';
import { useToast } from '@/components/ui/Toast';
import { useAdminSession } from '@/hooks/useAdminSession';
import { adminApi } from '@/services/adminApi';
import { ApiError, errorMessage } from '@/services/api';
import { formatDateTime, humanize } from '@/services/constants';
import type { AdminAccount, AdminRole } from '@/types';

const ROLES: { value: AdminRole; note: string }[] = [
  { value: 'SUPER_ADMIN', note: 'Everything, incl. users and audit logs' },
  { value: 'ADMIN', note: 'Landlines, notices, all complaints, assigning' },
  { value: 'STAFF', note: 'Field staff — only complaints assigned to them' },
  { value: 'VIEWER', note: 'Read-only, mobile numbers masked' },
];

type Pending = { kind: 'toggle' | 'reset' | 'reset2fa'; user: AdminAccount } | null;

const DIVISIONS = ['Vijayawada', 'Guntur', 'Guntakal', 'Visakhapatnam'];

export default function UsersPage() {
  const toast = useToast();
  const { admin, isSuper } = useAdminSession();
  const [users, setUsers] = useState<AdminAccount[] | null>(null);
  const [error, setError] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [secret, setSecret] = useState<{ username: string; password: string } | null>(null);
  const [pending, setPending] = useState<Pending>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    setError('');
    adminApi
      .users()
      .then((r) => setUsers(r.items))
      .catch((e) => setError(errorMessage(e)));
  }, []);
  useEffect(() => {
    if (isSuper) load();
  }, [isSuper, load]);

  if (admin && !isSuper) return <EmptyState title="Restricted" description="Only super administrators can manage accounts." />;

  const changeRole = async (u: AdminAccount, role: AdminRole) => {
    try {
      const r = await adminApi.updateUser(u.id, { role });
      toast.success(r.message);
      load();
    } catch (e) {
      toast.error(errorMessage(e));
      load();
    }
  };

  const changeDivision = async (u: AdminAccount, homeDivision: string) => {
    try {
      await adminApi.updateUser(u.id, { homeDivision: homeDivision || null });
      toast.success(homeDivision ? `${u.username} now gets new ${homeDivision} complaints` : `${u.username} removed from auto-assign`);
      load();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  const confirm = async () => {
    if (!pending) return;
    setBusy(true);
    try {
      if (pending.kind === 'toggle') {
        const r = await adminApi.updateUser(pending.user.id, { isActive: !pending.user.isActive });
        toast.success(r.message);
      } else if (pending.kind === 'reset') {
        const r = await adminApi.resetUserPassword(pending.user.id);
        setSecret({ username: pending.user.username, password: r.temporaryPassword });
      } else {
        const r = await adminApi.resetUser2fa(pending.user.id);
        toast.success(r.message);
      }
      setPending(null);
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
        title="Users & roles"
        description="Create accounts for administrators and field staff, change roles, and reset passwords or two-step login."
        actions={
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" aria-hidden /> New account
          </Button>
        }
      />
      <Card>
        {error ? (
          <ErrorState message={error} onRetry={load} />
        ) : !users ? (
          <Spinner />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="bg-slate-50 text-xs tracking-wide text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-3 font-medium">Account</th>
                  <th className="px-4 py-3 font-medium">Role</th>
                  <th className="px-4 py-3 font-medium">Security</th>
                  <th className="px-4 py-3 font-medium">Last sign-in</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => {
                  const self = u.id === admin?.id;
                  return (
                    <tr key={u.id} className={u.isActive ? '' : 'bg-slate-50 text-slate-400'}>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-navy-900">
                          {u.username} {self && <span className="ml-1 rounded bg-navy-50 px-1.5 py-0.5 text-[10px] font-bold text-navy-700">YOU</span>}
                        </p>
                        <p className="text-xs text-slate-500">{u.email}</p>
                        {!u.isActive && <p className="text-xs font-semibold text-red-600">Deactivated</p>}
                      </td>
                      <td className="px-4 py-3">
                        <FilterSelect value={u.role} disabled={self || !u.isActive} onChange={(e) => changeRole(u, e.target.value as AdminRole)} aria-label={`Role for ${u.username}`}>
                          {ROLES.map((r) => (
                            <option key={r.value} value={r.value}>
                              {humanize(r.value)}
                            </option>
                          ))}
                        </FilterSelect>
                        {u.role === 'STAFF' && (
                          <>
                            <FilterSelect
                              className="mt-1.5"
                              value={u.homeDivision ?? ''}
                              disabled={!u.isActive}
                              onChange={(e) => changeDivision(u, e.target.value)}
                              aria-label={`Auto-assign division for ${u.username}`}
                            >
                              <option value="">No division (manual only)</option>
                              {DIVISIONS.map((d) => (
                                <option key={d} value={d}>Auto-assign: {d}</option>
                              ))}
                            </FilterSelect>
                            <p className="mt-1 text-xs text-slate-500">{u._count?.assignedComplaints ?? 0} assigned complaint(s)</p>
                          </>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <p className={u.totpEnabled ? 'font-semibold text-emerald-700' : 'text-slate-500'}>{u.totpEnabled ? '2-step on' : '2-step off'}</p>
                        {u.mustChangePassword && <p className="text-amber-700">Temporary password</p>}
                        {u.lockedUntil && new Date(u.lockedUntil) > new Date() && <p className="text-red-600">Locked</p>}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">{u.lastLoginAt ? formatDateTime(u.lastLoginAt) : 'Never'}</td>
                      <td className="px-4 py-3">
                        {!self && (
                          <div className="flex justify-end gap-1">
                            <IconBtn label="Reset password" onClick={() => setPending({ kind: 'reset', user: u })}>
                              <KeyRound className="h-4 w-4" />
                            </IconBtn>
                            {u.totpEnabled && (
                              <IconBtn label="Turn off two-step login" onClick={() => setPending({ kind: 'reset2fa', user: u })}>
                                <ShieldOff className="h-4 w-4" />
                              </IconBtn>
                            )}
                            <IconBtn label={u.isActive ? 'Deactivate' : 'Reactivate'} onClick={() => setPending({ kind: 'toggle', user: u })}>
                              {u.isActive ? <UserX className="h-4 w-4 text-red-600" /> : <UserCheck className="h-4 w-4 text-emerald-600" />}
                            </IconBtn>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {ROLES.map((r) => (
          <div key={r.value} className="rounded-xl border border-slate-200 bg-white p-4 text-sm">
            <p className="flex items-center gap-1.5 font-semibold text-navy-900">
              <ShieldCheck className="h-4 w-4 text-navy-600" aria-hidden /> {humanize(r.value)}
            </p>
            <p className="mt-1 text-slate-600">{r.note}</p>
          </div>
        ))}
      </div>

      <CreateUser
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={(username, password) => {
          setCreateOpen(false);
          setSecret({ username, password });
          load();
        }}
      />

      <ConfirmDialog
        open={Boolean(pending)}
        title={
          pending?.kind === 'reset' ? 'Reset password?' : pending?.kind === 'reset2fa' ? 'Turn off two-step login?' : pending?.user.isActive ? 'Deactivate account?' : 'Reactivate account?'
        }
        danger={pending?.kind === 'toggle' && pending.user.isActive}
        confirmLabel="Confirm"
        loading={busy}
        onCancel={() => setPending(null)}
        onConfirm={confirm}
        message={
          <p>
            {pending?.kind === 'reset'
              ? `A new temporary password will be created for ${pending.user.username}. Their current sessions end and they must choose a new password at next sign-in.`
              : pending?.kind === 'reset2fa'
                ? `${pending?.user.username} will be able to sign in with just their password until they set up two-step login again.`
                : pending?.user.isActive
                  ? `${pending?.user.username} will be signed out and can no longer sign in. Their assigned complaints become unassigned.`
                  : `${pending?.user.username} will be able to sign in again.`}
          </p>
        }
      />

      <Modal open={Boolean(secret)} onClose={() => setSecret(null)} title="Temporary password" size="sm" footer={<Button onClick={() => setSecret(null)}>Done</Button>}>
        <p className="text-sm text-slate-600">
          Share this with <strong>{secret?.username}</strong> through a secure channel. It is shown only once; they must change it when they first sign in.
        </p>
        <div className="mt-4 flex items-center justify-between gap-2 rounded-lg border-2 border-dashed border-navy-200 bg-navy-50 px-4 py-3">
          <code className="font-mono text-lg font-bold tracking-wider text-navy-900">{secret?.password}</code>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => secret && navigator.clipboard?.writeText(secret.password).then(() => toast.success('Copied'))}
          >
            <Copy className="h-4 w-4" aria-hidden /> Copy
          </Button>
        </div>
      </Modal>
    </>
  );
}

function IconBtn({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} title={label} aria-label={label} className="rounded-md p-2 text-slate-600 hover:bg-slate-100">
      {children}
    </button>
  );
}

function CreateUser({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (username: string, password: string) => void }) {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<AdminRole>('STAFF');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setUsername('');
      setEmail('');
      setRole('STAFF');
      setErrors({});
    }
  }, [open]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const er: Record<string, string> = {};
    if (!/^[A-Za-z0-9_.-]{3,50}$/.test(username)) er.username = '3–50 letters, digits, dot, dash or underscore.';
    if (!/^\S+@\S+\.\S+$/.test(email)) er.email = 'Enter a valid email.';
    setErrors(er);
    if (Object.keys(er).length) return;
    setSaving(true);
    try {
      const r = await adminApi.createUser({ username, email, role });
      onCreated(r.admin.username, r.temporaryPassword);
    } catch (err) {
      if (err instanceof ApiError && err.details?.length) setErrors(Object.fromEntries(err.details.map((d) => [d.field, d.message])));
      else setErrors({ username: errorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="New account"
      description="A temporary password is generated. The person must change it at first sign-in."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="create-user" loading={saving}>
            Create account
          </Button>
        </>
      }
    >
      <form id="create-user" onSubmit={submit} noValidate className="space-y-4">
        <TextField label="Username" required autoComplete="off" value={username} onChange={(e) => setUsername(e.target.value)} error={errors.username} />
        <TextField label="Email" required type="email" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} error={errors.email} />
        <SelectField label="Role" value={role} onChange={(e) => setRole(e.target.value as AdminRole)} hint={ROLES.find((r) => r.value === role)?.note}>
          {ROLES.map((r) => (
            <option key={r.value} value={r.value}>
              {humanize(r.value)}
            </option>
          ))}
        </SelectField>
      </form>
    </Modal>
  );
}
