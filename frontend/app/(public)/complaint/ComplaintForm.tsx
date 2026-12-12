'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { AlertTriangle, CheckCircle2, Copy, Info, Paperclip, Printer } from 'lucide-react';
import { BrandLogos } from '@/components/layout/Brand';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { SelectField, TextArea, TextField } from '@/components/ui/Field';
import { useToast } from '@/components/ui/Toast';
import { publicApi } from '@/services/publicApi';
import { ApiError, errorMessage } from '@/services/api';
import { CATEGORY_LABELS, LANDLINE_INPUT_PATTERN, formatDateTime, normalizeDigits, normalizeMobile } from '@/services/constants';
import type { ComplaintCheck, ComplaintCreated, ComplaintMeta } from '@/types';
import { useDebounce } from '@/hooks/useDebounce';
import { outageScope } from '@/services/outages';

type Errors = Partial<Record<'landlineNumber' | 'mobileNumber' | 'complaintCategory' | 'description' | 'attachment', string>>;

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'application/pdf'];

export function ComplaintForm({ initialLandline }: { initialLandline: string }) {
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [meta, setMeta] = useState<ComplaintMeta | null>(null);
  const [values, setValues] = useState({ landlineNumber: initialLandline, mobileNumber: '', complaintCategory: '', description: '' });
  const [file, setFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);
  const [created, setCreated] = useState<ComplaintCreated | null>(null);
  const [check, setCheck] = useState<ComplaintCheck | null>(null);
  const lineDigits = useDebounce(normalizeDigits(values.landlineNumber), 400);

  // Live check while typing: is the line known, already reported, or under a known outage?
  useEffect(() => {
    if (!/^\d{6,15}$/.test(lineDigits)) {
      setCheck(null);
      return;
    }
    const ctrl = new AbortController();
    publicApi
      .checkLandline(lineDigits, ctrl.signal)
      .then(setCheck)
      .catch(() => setCheck(null));
    return () => ctrl.abort();
  }, [lineDigits]);

  useEffect(() => {
    publicApi.complaintMeta().then(setMeta).catch(() => setMeta(null));
  }, []);

  const set = (k: keyof typeof values, v: string) => {
    setValues((s) => ({ ...s, [k]: v }));
    setErrors((e) => ({ ...e, [k]: undefined }));
  };

  const validate = (): Errors => {
    const e: Errors = {};
    const digits = normalizeDigits(values.landlineNumber);
    if (!LANDLINE_INPUT_PATTERN.test(values.landlineNumber) || !/^\d{6,15}$/.test(digits)) e.landlineNumber = 'Enter a valid landline number (6–15 digits).';
    if (!normalizeMobile(values.mobileNumber)) e.mobileNumber = 'Enter a valid 10-digit mobile number.';
    if (!values.complaintCategory) e.complaintCategory = 'Select a complaint category.';
    const len = values.description.trim().length;
    if (len < 10) e.description = 'Describe the problem in at least 10 characters.';
    else if (len > 2000) e.description = 'Description must be at most 2000 characters.';
    if (file && meta?.attachments.enabled) {
      if (!ALLOWED_TYPES.includes(file.type)) e.attachment = 'Attach a JPG, PNG or PDF file.';
      else if (file.size > meta.attachments.maxMb * 1024 * 1024) e.attachment = `File must be under ${meta.attachments.maxMb} MB.`;
    }
    return e;
  };

  const onSubmit = async (ev: FormEvent) => {
    ev.preventDefault();
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) return;

    const form = new FormData();
    form.set('landlineNumber', normalizeDigits(values.landlineNumber));
    form.set('mobileNumber', normalizeMobile(values.mobileNumber)!);
    form.set('complaintCategory', values.complaintCategory);
    form.set('description', values.description.trim());
    if (file && meta?.attachments.enabled) form.set('attachment', file);

    setSubmitting(true);
    try {
      const res = await publicApi.createComplaint(form);
      setCreated(res.complaint);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      if (err instanceof ApiError && err.details?.length) {
        const fieldErrors: Errors = {};
        for (const d of err.details) fieldErrors[d.field as keyof Errors] = d.message;
        setErrors(fieldErrors);
      } else if (err instanceof ApiError && err.status === 404) {
        setErrors({ landlineNumber: err.message });
      } else {
        toast.error(errorMessage(err));
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (created) {
    return (
      <Card className="mt-6 p-6 text-center sm:p-8 print:mt-0 print:border-0 print:shadow-none">
        {/* Printed acknowledgement header */}
        <div className="mb-6 hidden items-center justify-between border-b-2 border-navy-800 pb-3 text-left print:flex">
          <div>
            <p className="text-xs font-semibold tracking-wider text-rail-600 uppercase">South Coast Railway · Vijayawada Division</p>
            <p className="text-lg font-bold text-navy-900">Railway Landline Directory — Complaint Acknowledgement</p>
          </div>
          <BrandLogos size={48} />
        </div>
        <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" aria-hidden />
        <h2 className="mt-3 text-xl font-semibold text-navy-900">Complaint registered</h2>
        <p className="mt-1 text-sm text-slate-600">Status: Submitted · {formatDateTime(created.createdAt)}</p>
        <div className="mx-auto mt-6 max-w-sm rounded-xl border-2 border-dashed border-navy-200 bg-navy-50 px-4 py-5">
          <p className="text-xs font-medium tracking-wide text-navy-600 uppercase">Your complaint ID</p>
          <p className="mt-1 font-mono text-2xl font-bold tracking-wider text-navy-900" data-testid="complaint-id">
            {created.complaintNumber}
          </p>
          <Button
            variant="ghost"
            size="sm"
            className="mt-2 print:hidden"
            onClick={() => navigator.clipboard?.writeText(created.complaintNumber).then(() => toast.success('Complaint ID copied'))}
          >
            <Copy className="h-4 w-4" aria-hidden /> Copy ID
          </Button>
        </div>
        <dl className="mx-auto mt-6 grid max-w-md grid-cols-2 gap-x-4 gap-y-2 rounded-lg border border-slate-200 p-4 text-left text-sm">
          <dt className="text-slate-500">Landline number</dt>
          <dd className="font-mono font-semibold text-navy-900">{created.landlineNumber}</dd>
          <dt className="text-slate-500">Category</dt>
          <dd className="font-semibold text-navy-900">{CATEGORY_LABELS[values.complaintCategory as keyof typeof CATEGORY_LABELS] ?? '—'}</dd>
          <dt className="text-slate-500">Registered on</dt>
          <dd className="font-semibold text-navy-900">{formatDateTime(created.createdAt)}</dd>
          <dt className="text-slate-500">Current status</dt>
          <dd className="font-semibold text-navy-900">Submitted</dd>
        </dl>
        <p className="mx-auto mt-4 max-w-md text-sm text-slate-600">
          Save this ID. To check progress you will need it together with the mobile number you entered; we will send an OTP to that number.
        </p>
        <p className="mt-4 hidden text-xs text-slate-500 print:block">Track online at this website (Track Complaint) · Railway Helpline 139</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3 print:hidden">
          <Button variant="secondary" onClick={() => window.print()}>
            <Printer className="h-4 w-4" aria-hidden /> Print / Save as PDF
          </Button>
          <Link href={`/track?id=${encodeURIComponent(created.complaintNumber)}`} className="inline-flex h-10 items-center rounded-lg bg-navy-700 px-4 text-sm font-medium text-white hover:bg-navy-800">
            Track this complaint
          </Link>
          <Button
            variant="secondary"
            onClick={() => {
              setCreated(null);
              setValues({ landlineNumber: '', mobileNumber: '', complaintCategory: '', description: '' });
              setFile(null);
            }}
          >
            Register another
          </Button>
        </div>
      </Card>
    );
  }

  const categories = meta?.categories ?? Object.entries(CATEGORY_LABELS).map(([value, label]) => ({ value, label }));

  return (
    <Card className="mt-6 p-5 sm:p-6">
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField
            label="Landline number"
            required
            inputMode="tel"
            placeholder="e.g. 044-2536 1234"
            maxLength={20}
            value={values.landlineNumber}
            onChange={(e) => set('landlineNumber', e.target.value)}
            error={errors.landlineNumber}
          />
          <TextField
            label="Your mobile number"
            required
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            placeholder="10-digit mobile"
            maxLength={16}
            value={values.mobileNumber}
            onChange={(e) => set('mobileNumber', e.target.value)}
            error={errors.mobileNumber}
            hint="Used only to verify you when tracking. Never shown publicly."
          />
        </div>

        {check && <LineCheckPanel check={check} />}

        <SelectField
          label="Complaint category"
          required
          value={values.complaintCategory}
          onChange={(e) => set('complaintCategory', e.target.value)}
          error={errors.complaintCategory}
        >
          <option value="">Select a category…</option>
          {categories.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </SelectField>

        <TextArea
          label="Describe the problem"
          required
          rows={5}
          maxLength={2000}
          placeholder="When did it start? What happens when you call?"
          value={values.description}
          onChange={(e) => set('description', e.target.value)}
          error={errors.description}
          hint={`${values.description.trim().length}/2000 characters`}
        />

        {meta?.attachments.enabled && (
          <div className="space-y-1.5">
            <p className="text-sm font-medium text-slate-700">Supporting attachment (optional)</p>
            <div className="flex flex-wrap items-center gap-3">
              <Button variant="secondary" size="sm" onClick={() => fileRef.current?.click()}>
                <Paperclip className="h-4 w-4" aria-hidden /> {file ? 'Change file' : 'Choose file'}
              </Button>
              <span className="text-sm text-slate-600">{file ? `${file.name} (${(file.size / 1024).toFixed(0)} KB)` : 'No file chosen'}</span>
              {file && (
                <button type="button" className="text-sm text-red-600 hover:underline" onClick={() => setFile(null)}>
                  Remove
                </button>
              )}
            </div>
            <input
              ref={fileRef}
              type="file"
              accept=".jpg,.jpeg,.png,.pdf"
              className="sr-only"
              aria-label="Supporting attachment"
              onChange={(e) => {
                setFile(e.target.files?.[0] ?? null);
                setErrors((s) => ({ ...s, attachment: undefined }));
                e.target.value = '';
              }}
            />
            {errors.attachment ? (
              <p className="text-xs text-red-600" role="alert">
                {errors.attachment}
              </p>
            ) : (
              <p className="text-xs text-slate-500">JPG, PNG or PDF, up to {meta.attachments.maxMb} MB.</p>
            )}
          </div>
        )}

        <div className="flex justify-end border-t border-slate-100 pt-5">
          <Button type="submit" size="lg" loading={submitting}>
            Submit complaint
          </Button>
        </div>
      </form>
    </Card>
  );
}

/** Shown under the landline field: unknown line, known outage, or already reported. */
function LineCheckPanel({ check }: { check: ComplaintCheck }) {
  if (!check.found) {
    return (
      <p className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800" role="status">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> This number is not in the railway directory. Check the number before submitting.
      </p>
    );
  }
  return (
    <div className="space-y-2" role="status">
      {check.officeName && (
        <p className="flex items-center gap-2 text-sm text-emerald-800">
          <CheckCircle2 className="h-4 w-4" aria-hidden /> {check.officeName}
        </p>
      )}
      {check.outages.map((o) => (
        <div key={o.id} className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          <p className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="h-4 w-4 text-amber-600" aria-hidden /> Known outage on this line: {o.title}
          </p>
          <p className="mt-1 text-amber-900">
            {o.details ? `${o.details} ` : ''}
            {o.expectedRestoreAt ? `Expected back ${formatDateTime(o.expectedRestoreAt)}. ` : ''}
            Railway staff are already working on it ({outageScope(o)}), so you do not need to report it.
          </p>
        </div>
      ))}
      {check.openReports > 0 && check.latest && (
        <div className="rounded-lg border border-navy-200 bg-navy-50 px-4 py-3 text-sm text-navy-900">
          <p className="flex items-center gap-2 font-semibold">
            <Info className="h-4 w-4 text-navy-600" aria-hidden /> Already reported {check.openReports === 1 ? 'once' : `${check.openReports} times`}
          </p>
          <p className="mt-1">
            A complaint for this line was registered on {formatDateTime(check.latest.reportedAt)} and is now <strong>{check.latest.statusLabel}</strong>. If your
            problem is the same, there is no need to report again. If it is different, you can still submit.
          </p>
        </div>
      )}
    </div>
  );
}
