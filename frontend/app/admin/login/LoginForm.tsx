'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, LogIn, ShieldCheck, Smartphone } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/Field';
import { authApi } from '@/services/adminApi';
import { errorMessage } from '@/services/api';

export function LoginForm({ next }: { next: string }) {
  const router = useRouter();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [challenge, setChallenge] = useState<string | null>(null);
  const [code, setCode] = useState('');

  // Already signed in? Go straight to the dashboard.
  useEffect(() => {
    authApi
      .me()
      .then(() => router.replace(next))
      .catch(() => {});
  }, [next, router]);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!identifier.trim() || !password) return setError('Enter your username/email and password.');
    setLoading(true);
    setError('');
    try {
      const r = await authApi.login(identifier.trim(), password);
      if (r.requires2fa && r.challenge) {
        setChallenge(r.challenge);
        setPassword('');
        return;
      }
      router.replace(next);
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
      setPassword('');
    } finally {
      setLoading(false);
    }
  };

  const onVerify = async (e: FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(code)) return setError('Enter the 6-digit code from your authenticator app.');
    setLoading(true);
    setError('');
    try {
      await authApi.login2fa(challenge!, code);
      router.replace(next);
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
      setCode('');
      if (/expired/i.test(errorMessage(err))) setChallenge(null);
    } finally {
      setLoading(false);
    }
  };

  if (challenge) {
    return (
      <form onSubmit={onVerify} noValidate className="mt-6 space-y-4">
        <div className="flex items-start gap-3 rounded-lg bg-navy-50 px-3 py-3 text-sm text-navy-900">
          <Smartphone className="mt-0.5 h-5 w-5 shrink-0 text-navy-700" aria-hidden />
          <p>Two-step login is on for this account. Open your authenticator app and enter the 6-digit code.</p>
        </div>
        {error && (
          <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
            {error}
          </p>
        )}
        <TextField
          label="Authentication code"
          inputMode="numeric"
          autoComplete="one-time-code"
          autoFocus
          maxLength={6}
          className="font-mono text-lg tracking-[0.4em]"
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
        />
        <Button type="submit" size="lg" className="w-full" loading={loading}>
          <ShieldCheck className="h-4 w-4" aria-hidden /> Verify &amp; sign in
        </Button>
        <button type="button" className="w-full text-center text-sm text-slate-500 hover:underline" onClick={() => setChallenge(null)}>
          Back to password
        </button>
      </form>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="mt-6 space-y-4">
      {error && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
          {error}
        </p>
      )}
      <TextField
        label="Username or email"
        autoComplete="username"
        autoFocus
        maxLength={255}
        value={identifier}
        onChange={(e) => setIdentifier(e.target.value)}
      />
      <div className="relative">
        <TextField
          label="Password"
          type={show ? 'text' : 'password'}
          autoComplete="current-password"
          maxLength={200}
          className="pr-10"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          className="absolute right-2 bottom-2 rounded p-1 text-slate-400 hover:text-slate-600"
          aria-label={show ? 'Hide password' : 'Show password'}
        >
          {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
      <Button type="submit" size="lg" className="w-full" loading={loading}>
        <LogIn className="h-4 w-4" aria-hidden /> Sign in
      </Button>
    </form>
  );
}
