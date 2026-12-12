'use client';

/* eslint-disable @next/next/no-img-element */
import { Suspense, useEffect, useState, type FormEvent } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { History, KeyRound, ShieldCheck, ShieldOff, Smartphone, UserRound } from 'lucide-react';
import { PageHeader } from '@/components/admin/PageHeader';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { TextField } from '@/components/ui/Field';
import { useToast } from '@/components/ui/Toast';
import { useAdminSession } from '@/hooks/useAdminSession';
import { authApi } from '@/services/adminApi';
import { errorMessage } from '@/services/api';
import { formatDateTime, humanize } from '@/services/constants';

const POLICY = 'At least 10 characters with upper case, lower case and a digit.';
const strong = (p: string) => p.length >= 10 && /[a-z]/.test(p) && /[A-Z]/.test(p) && /\d/.test(p);

export default function ProfilePage() {
  return (
    <Suspense>
      <ProfileInner />
    </Suspense>
  );
}

function ProfileInner() {
  const { admin, refresh } = useAdminSession();
  const mustChange = useSearchParams().get('mustChange') === '1' || admin?.mustChangePassword;
  if (!admin) return null;

  return (
    <>
      <PageHeader title="My profile" description="Your account, password and two-step login." />
      {mustChange && (
        <p className="mb-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900" role="alert">
          You signed in with a temporary password. Please set your own password to continue.
        </p>
      )}
      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="p-6">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-navy-50 text-navy-700">
            <UserRound className="h-6 w-6" aria-hidden />
          </span>
          <h2 className="mt-3 text-lg font-bold text-navy-900">{admin.username}</h2>
          <p className="text-sm text-slate-600">{admin.email}</p>
          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-slate-500">Role</dt>
              <dd className="font-semibold">{humanize(admin.role)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Two-step login</dt>
              <dd className={`font-semibold ${admin.totpEnabled ? 'text-emerald-700' : 'text-slate-600'}`}>{admin.totpEnabled ? 'On' : 'Off'}</dd>
            </div>
            {admin.lastLoginAt && (
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Last sign-in</dt>
                <dd className="text-right">{formatDateTime(admin.lastLoginAt)}</dd>
              </div>
            )}
          </dl>
        </Card>
        <ChangePassword />
        {!mustChange && <TwoFactor enabled={admin.totpEnabled} onChange={refresh} />}
      </div>
      {!mustChange && <SignInHistory />}
    </>
  );
}

function ChangePassword() {
  const toast = useToast();
  const router = useRouter();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const er: Record<string, string> = {};
    if (!current) er.current = 'Enter your current password.';
    if (!strong(next)) er.next = POLICY;
    if (next !== confirm) er.confirm = 'Passwords do not match.';
    setErrors(er);
    if (Object.keys(er).length) return;
    setBusy(true);
    try {
      const r = await authApi.changePassword(current, next);
      toast.success(r.message);
      router.replace('/admin/login?loggedOut=1');
    } catch (err) {
      setErrors({ current: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardHeader
        title={
          <span className="inline-flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-navy-700" aria-hidden /> Change password
          </span>
        }
        description="You will be signed out everywhere and asked to sign in again."
      />
      <form onSubmit={submit} noValidate className="space-y-4 p-5">
        <TextField label="Current password" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} error={errors.current} />
        <TextField label="New password" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} error={errors.next} hint={POLICY} />
        <TextField label="Confirm new password" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} error={errors.confirm} />
        <Button type="submit" loading={busy}>
          Update password
        </Button>
      </form>
    </Card>
  );
}

function TwoFactor({ enabled, onChange }: { enabled: boolean; onChange: () => Promise<void> }) {
  const toast = useToast();
  const [setup, setSetup] = useState<{ qrDataUrl: string; secret: string } | null>(null);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await fn();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardHeader
        title={
          <span className="inline-flex items-center gap-2">
            <Smartphone className="h-5 w-5 text-navy-700" aria-hidden /> Two-step login
          </span>
        }
        description="Ask for a code from an authenticator app (Google Authenticator, Microsoft Authenticator, Authy…) after your password."
      />
      <div className="space-y-4 p-5">
        {error && (
          <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
            {error}
          </p>
        )}

        {enabled ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              run(async () => {
                const r = await authApi.disable2fa(password, code);
                toast.success(r.message);
                setPassword('');
                setCode('');
                await onChange();
              });
            }}
            className="space-y-4"
          >
            <p className="flex items-center gap-2 text-sm font-semibold text-emerald-700">
              <ShieldCheck className="h-5 w-5" aria-hidden /> Two-step login is on.
            </p>
            <TextField label="Password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
            <TextField label="Current code" inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
            <Button type="submit" variant="danger" loading={busy}>
              <ShieldOff className="h-4 w-4" aria-hidden /> Turn off
            </Button>
          </form>
        ) : !setup ? (
          <Button
            loading={busy}
            onClick={() =>
              run(async () => {
                const r = await authApi.setup2fa();
                setSetup({ qrDataUrl: r.qrDataUrl, secret: r.secret });
              })
            }
          >
            <ShieldCheck className="h-4 w-4" aria-hidden /> Set up two-step login
          </Button>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              run(async () => {
                const r = await authApi.enable2fa(code);
                toast.success(r.message);
                setSetup(null);
                setCode('');
                await onChange();
              });
            }}
            className="space-y-4"
          >
            <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-700">
              <li>Scan this QR code with your authenticator app.</li>
              <li>Enter the 6-digit code it shows.</li>
            </ol>
            <img src={setup.qrDataUrl} alt="QR code for your authenticator app" width={180} height={180} className="rounded-lg border border-slate-200" />
            <p className="text-xs text-slate-500">
              Can&apos;t scan? Enter this key manually: <code className="rounded bg-slate-100 px-1 font-mono break-all">{setup.secret}</code>
            </p>
            <TextField label="Code from app" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
            <div className="flex gap-2">
              <Button type="submit" loading={busy}>
                Turn on
              </Button>
              <Button variant="ghost" onClick={() => setSetup(null)}>
                Cancel
              </Button>
            </div>
          </form>
        )}
      </div>
    </Card>
  );
}

function browserName(ua: string | null) {
  if (!ua) return 'Unknown device';
  const b = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Browser';
  const os = /Windows/.test(ua) ? 'Windows' : /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' : /Mac OS/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : '';
  return os ? `${b} on ${os}` : b;
}

/** Your own recent sign-ins and security changes, so you can spot logins that were not you. */
function SignInHistory() {
  const [items, setItems] = useState<{ id: string; action: string; ipAddress: string | null; userAgent: string | null; createdAt: string }[] | null>(null);
  useEffect(() => {
    authApi.activity().then((r) => setItems(r.items)).catch(() => setItems([]));
  }, []);
  return (
    <Card className="mt-6">
      <CardHeader
        title={
          <span className="inline-flex items-center gap-2">
            <History className="h-5 w-5 text-navy-700" aria-hidden /> Recent sign-ins &amp; security activity
          </span>
        }
        description="If you see a sign-in you do not recognise, change your password and turn on two-step login."
      />
      {!items ? (
        <p className="p-5 text-sm text-slate-500">Loading…</p>
      ) : items.length === 0 ? (
        <p className="p-5 text-sm text-slate-500">No activity recorded yet.</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {items.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm">
              <span className="font-medium text-slate-800">{humanize(a.action.replace('AUTH_', ''))}</span>
              <span className="text-slate-500">
                {browserName(a.userAgent)} · {a.ipAddress ?? '—'} · {formatDateTime(a.createdAt)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
