'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { KeyRound, LogOut, MessageSquareText, Phone, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { TextField } from '@/components/ui/Field';
import { ComplaintStatusBadge } from '@/components/ui/Badges';
import { ComplaintTimeline } from '@/components/complaints/ComplaintTimeline';
import { Spinner } from '@/components/ui/States';
import { useToast } from '@/components/ui/Toast';
import { publicApi } from '@/services/publicApi';
import { errorMessage } from '@/services/api';
import { COMPLAINT_ID_PATTERN, formatDateTime, normalizeMobile } from '@/services/constants';
import type { TrackedComplaint } from '@/types';

type Step = 'checking' | 'details' | 'otp' | 'result';
const RESEND_SECONDS = 60;

export function TrackComplaint({ initialId }: { initialId: string }) {
  const toast = useToast();
  const [step, setStep] = useState<Step>('checking');
  const [complaintNumber, setComplaintNumber] = useState(initialId.toUpperCase());
  const [mobile, setMobile] = useState('');
  const [otp, setOtp] = useState('');
  const [errors, setErrors] = useState<{ id?: string; mobile?: string; otp?: string }>({});
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [complaint, setComplaint] = useState<TrackedComplaint | null>(null);

  // Resume a still-valid verification (e.g. after a page refresh).
  useEffect(() => {
    publicApi
      .trackedComplaint()
      .then(({ complaint }) => {
        setComplaint(complaint);
        setStep('result');
      })
      .catch(() => setStep('details'));
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const requestOtp = async (ev?: FormEvent) => {
    ev?.preventDefault();
    const e: typeof errors = {};
    const id = complaintNumber.trim().toUpperCase();
    if (!COMPLAINT_ID_PATTERN.test(id)) e.id = 'Complaint ID looks like RLY-CMP-2026-0001.';
    if (!normalizeMobile(mobile)) e.mobile = 'Enter the 10-digit mobile number used for the complaint.';
    setErrors(e);
    if (Object.keys(e).length) return;

    setBusy(true);
    try {
      const res = await publicApi.requestOtp(id, normalizeMobile(mobile)!);
      setComplaintNumber(id);
      setNotice(res.message);
      setStep('otp');
      setOtp('');
      setCooldown(RESEND_SECONDS);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const verify = async (ev: FormEvent) => {
    ev.preventDefault();
    if (!/^\d{6}$/.test(otp)) return setErrors({ otp: 'Enter the 6-digit OTP.' });
    setBusy(true);
    try {
      const res = await publicApi.verifyOtp(complaintNumber, normalizeMobile(mobile)!, otp);
      setComplaint(res.complaint);
      setStep('result');
      setErrors({});
    } catch (err) {
      setErrors({ otp: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  const finish = async () => {
    await publicApi.endTracking().catch(() => {});
    setComplaint(null);
    setOtp('');
    setMobile('');
    setNotice('');
    setStep('details');
  };

  if (step === 'checking') return <Spinner />;

  if (step === 'result' && complaint) return <ComplaintResult complaint={complaint} onDone={finish} />;

  return (
    <Card className="mt-6 p-5 sm:p-6">
      {step === 'details' && (
        <form onSubmit={requestOtp} noValidate className="space-y-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <TextField
              label="Complaint ID"
              required
              placeholder="RLY-CMP-2026-0001"
              autoCapitalize="characters"
              maxLength={30}
              value={complaintNumber}
              onChange={(e) => {
                setComplaintNumber(e.target.value.toUpperCase());
                setErrors((s) => ({ ...s, id: undefined }));
              }}
              error={errors.id}
            />
            <TextField
              label="Registered mobile number"
              required
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              maxLength={16}
              value={mobile}
              onChange={(e) => {
                setMobile(e.target.value);
                setErrors((s) => ({ ...s, mobile: undefined }));
              }}
              error={errors.mobile}
            />
          </div>
          <div className="flex items-center justify-between gap-4 border-t border-slate-100 pt-5">
            <p className="flex items-center gap-1.5 text-xs text-slate-500">
              <ShieldCheck className="h-4 w-4 text-navy-500" aria-hidden /> Details are shown only after OTP verification.
            </p>
            <Button type="submit" loading={busy}>
              Send OTP
            </Button>
          </div>
        </form>
      )}

      {step === 'otp' && (
        <form onSubmit={verify} noValidate className="space-y-5">
          <div className="rounded-lg bg-navy-50 px-4 py-3 text-sm text-navy-900" role="status">
            {notice}
          </div>
          <TextField
            label="Enter OTP"
            required
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            placeholder="6-digit code"
            className="max-w-48 font-mono text-lg tracking-[0.4em]"
            value={otp}
            onChange={(e) => {
              setOtp(e.target.value.replace(/\D/g, ''));
              setErrors((s) => ({ ...s, otp: undefined }));
            }}
            error={errors.otp}
            autoFocus
          />
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
            <div className="flex gap-2">
              <Button variant="ghost" onClick={() => setStep('details')}>
                Change details
              </Button>
              <Button variant="ghost" disabled={cooldown > 0 || busy} onClick={() => requestOtp()}>
                {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend OTP'}
              </Button>
            </div>
            <Button type="submit" loading={busy}>
              <KeyRound className="h-4 w-4" aria-hidden /> Verify &amp; view
            </Button>
          </div>
        </form>
      )}
    </Card>
  );
}

function ComplaintResult({ complaint: c, onDone }: { complaint: TrackedComplaint; onDone: () => void }) {
  return (
    <div className="mt-6 space-y-5">
      <Card>
        <CardHeader
          title={<span className="font-mono">{c.complaintNumber}</span>}
          description={`Submitted ${formatDateTime(c.submittedAt)} · Last updated ${formatDateTime(c.updatedAt)}`}
          action={<ComplaintStatusBadge status={c.status} />}
        />
        <dl className="grid gap-4 px-5 py-4 text-sm sm:grid-cols-2">
          <Item label="Landline number" value={<span className="inline-flex items-center gap-1.5 font-mono"><Phone className="h-4 w-4 text-slate-400" aria-hidden />{c.landlineNumber}</span>} />
          <Item label="Office" value={`${c.officeName}, ${c.railwayDivision}`} />
          <Item label="Category" value={c.complaintCategoryLabel} />
          <Item label="Registered mobile" value={c.mobileMasked} />
          <div className="sm:col-span-2">
            <Item label="Description" value={<span className="whitespace-pre-line">{c.description}</span>} />
          </div>
        </dl>
        {(c.latestRemarks || c.rejectionReason) && (
          <div className={`mx-5 mb-5 rounded-lg px-4 py-3 text-sm ${c.status === 'REJECTED' ? 'bg-red-50 text-red-900' : 'bg-emerald-50 text-emerald-900'}`}>
            <p className="flex items-center gap-1.5 font-semibold">
              <MessageSquareText className="h-4 w-4" aria-hidden /> {c.status === 'REJECTED' ? 'Reason for rejection' : 'Latest remarks from the railway'}
            </p>
            <p className="mt-1 whitespace-pre-line">{c.status === 'REJECTED' ? c.rejectionReason : c.latestRemarks}</p>
          </div>
        )}
      </Card>

      <Card>
        <CardHeader title="Status timeline" />
        <div className="px-5 py-5">
          <ComplaintTimeline entries={c.timeline.map((t) => ({ status: t.status, at: t.at, remarks: t.remarks }))} />
        </div>
      </Card>

      <div className="flex justify-end">
        <Button variant="secondary" onClick={onDone}>
          <LogOut className="h-4 w-4" aria-hidden /> Done — clear verification
        </Button>
      </div>
    </div>
  );
}

function Item({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="mt-0.5 font-medium text-slate-800">{value}</dd>
    </div>
  );
}
