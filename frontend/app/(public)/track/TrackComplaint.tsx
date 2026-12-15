'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { Check, LogOut, MapPin, MessageSquareText, Phone, ShieldCheck, Star, XCircle } from 'lucide-react';
import { MapView } from '@/components/map/MapView';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { TextField } from '@/components/ui/Field';
import { ComplaintStatusBadge } from '@/components/ui/Badges';
import { pollWhileVisible } from '@/services/poll';
import { ComplaintTimeline } from '@/components/complaints/ComplaintTimeline';
import { PdfButton } from '@/components/complaints/PdfButton';
import { ChatThread } from '@/components/complaints/ChatThread';
import { MessagesSquare } from 'lucide-react';
import type { CitizenMessage } from '@/types';
import { Spinner } from '@/components/ui/States';
import { useToast } from '@/components/ui/Toast';
import { publicApi } from '@/services/publicApi';
import { errorMessage } from '@/services/api';
import { STATUS_LABELS, formatDateTime, normalizeDigits, normalizeMobile } from '@/services/constants';
import type { TrackedComplaint, TrackedSummary } from '@/types';

export function TrackComplaint({ initialLandline }: { initialLandline: string }) {
  const toast = useToast();
  const [checking, setChecking] = useState(true);
  const [landline, setLandline] = useState(initialLandline);
  const [mobile, setMobile] = useState('');
  const [errors, setErrors] = useState<{ landline?: string; mobile?: string; form?: string }>({});
  const [busy, setBusy] = useState(false);
  const [complaint, setComplaint] = useState<TrackedComplaint | null>(null);
  const [found, setFound] = useState<TrackedSummary[]>([]);

  // Keep showing the complaint after a page refresh, unless a landline was passed in to track.
  useEffect(() => {
    if (initialLandline) return setChecking(false);
    publicApi
      .trackedComplaint()
      .then((r) => setComplaint(r.complaint))
      .catch(() => {})
      .finally(() => setChecking(false));
  }, [initialLandline]);

  const track = async (complaintNumber?: string) => {
    const landlineNumber = normalizeDigits(landline);
    const mobileNumber = normalizeMobile(mobile);
    const e: typeof errors = {};
    if (!/^\d{6,15}$/.test(landlineNumber)) e.landline = 'Enter the landline number with its STD code.';
    if (!mobileNumber) e.mobile = 'Enter the 10-digit mobile number used for the complaint.';
    setErrors(e);
    if (e.landline || !mobileNumber) return;

    setBusy(true);
    try {
      const r = await publicApi.track({ landlineNumber, mobileNumber, complaintNumber });
      setComplaint(r.complaint);
      setFound(r.complaints);
    } catch (err) {
      if (complaint) toast.error(errorMessage(err));
      else setErrors({ form: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  const finish = async () => {
    await publicApi.endTracking().catch(() => {});
    setComplaint(null);
    setFound([]);
    setLandline('');
    setMobile('');
  };

  if (checking) return <Spinner />;

  if (complaint)
    return (
      <>
        {found.length > 1 && (
          <Card className="mt-6 p-5">
            <label htmlFor="pick-complaint" className="text-sm font-medium text-slate-700">
              You have {found.length} complaints for this landline
            </label>
            <select
              id="pick-complaint"
              value={complaint.complaintNumber}
              disabled={busy}
              onChange={(e) => track(e.target.value)}
              className="mt-2 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-navy-500 focus:ring-2 focus:ring-navy-200 focus:outline-none"
            >
              {found.map((c) => (
                <option key={c.complaintNumber} value={c.complaintNumber}>
                  {c.complaintNumber} · {STATUS_LABELS[c.status]} · {formatDateTime(c.createdAt)}
                </option>
              ))}
            </select>
          </Card>
        )}
        <ComplaintResult key={complaint.complaintNumber} complaint={complaint} onDone={finish} />
      </>
    );

  return (
    <Card className="mt-6 p-5 sm:p-6">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          track();
        }}
        noValidate
        className="space-y-5"
      >
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField
            label="Landline number"
            required
            type="tel"
            inputMode="numeric"
            placeholder="0866-2575038"
            maxLength={20}
            value={landline}
            onChange={(e) => {
              setLandline(e.target.value);
              setErrors((s) => ({ ...s, landline: undefined, form: undefined }));
            }}
            error={errors.landline}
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
              setErrors((s) => ({ ...s, mobile: undefined, form: undefined }));
            }}
            error={errors.mobile}
          />
        </div>
        {errors.form && (
          <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">
            {errors.form}
          </p>
        )}
        <div className="flex items-center justify-between gap-4 border-t border-slate-100 pt-5">
          <p className="flex items-center gap-1.5 text-xs text-slate-500">
            <ShieldCheck className="h-4 w-4 text-navy-500" aria-hidden /> Both numbers must match the complaint.
          </p>
          <Button type="submit" loading={busy}>
            Track
          </Button>
        </div>
      </form>
    </Card>
  );
}

const STEPS = ['SUBMITTED', 'UNDER_REVIEW', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'] as const;
const STEP_LABELS: Record<(typeof STEPS)[number], string> = {
  SUBMITTED: 'Submitted',
  UNDER_REVIEW: 'Under review',
  IN_PROGRESS: 'In progress',
  RESOLVED: 'Resolved',
  CLOSED: 'Closed',
};

/** Horizontal progress tracker, like a parcel tracker. */
function ProgressTracker({ status }: { status: TrackedComplaint['status'] }) {
  if (status === 'REJECTED') {
    return (
      <p className="mx-5 mb-5 flex items-center gap-2 rounded-lg bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">
        <XCircle className="h-5 w-5" aria-hidden /> This complaint was not accepted. See the reason below.
      </p>
    );
  }
  const current = STEPS.indexOf(status as (typeof STEPS)[number]);
  return (
    <ol className="mx-5 mb-6 grid grid-cols-5 gap-1" aria-label="Complaint progress">
      {STEPS.map((s, i) => {
        const done = i <= current;
        return (
          <li key={s} className="flex flex-col items-center text-center" aria-current={i === current ? 'step' : undefined}>
            <div className="flex w-full items-center">
              <span className={`h-1 flex-1 rounded ${i === 0 ? 'invisible' : done ? 'bg-navy-700' : 'bg-slate-200'}`} />
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                  i === current ? 'bg-rail-600 text-white ring-4 ring-rail-100' : done ? 'bg-navy-700 text-white' : 'bg-slate-200 text-slate-500'
                }`}
              >
                {done && i !== current ? <Check className="h-4 w-4" aria-hidden /> : i + 1}
              </span>
              <span className={`h-1 flex-1 rounded ${i === STEPS.length - 1 ? 'invisible' : i < current ? 'bg-navy-700' : 'bg-slate-200'}`} />
            </div>
            <span className={`mt-1.5 text-[11px] leading-tight font-semibold sm:text-xs ${done ? 'text-navy-900' : 'text-slate-400'}`}>{STEP_LABELS[s]}</span>
          </li>
        );
      })}
    </ol>
  );
}

function FeedbackForm({ onDone }: { onDone: (c: TrackedComplaint) => void }) {
  const toast = useToast();
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!rating) return setError('Choose a rating from 1 to 5 stars.');
    setBusy(true);
    try {
      const r = await publicApi.submitFeedback(rating, comment.trim());
      toast.success(r.message);
      onDone(r.complaint);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const labels = ['', 'Very poor', 'Poor', 'Okay', 'Good', 'Excellent'];
  return (
    <form onSubmit={submit} className="space-y-4 px-5 py-5">
      <fieldset>
        <legend className="text-sm font-medium text-slate-700">How satisfied are you with how this complaint was handled?</legend>
        <div className="mt-2 flex items-center gap-1" onMouseLeave={() => setHover(0)}>
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => {
                setRating(n);
                setError('');
              }}
              onMouseEnter={() => setHover(n)}
              aria-label={`${n} star${n > 1 ? 's' : ''} — ${labels[n]}`}
              aria-pressed={rating === n}
              className="rounded p-0.5"
            >
              <Star className={`h-8 w-8 ${(hover || rating) >= n ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`} aria-hidden />
            </button>
          ))}
          <span className="ml-2 text-sm font-medium text-slate-600">{labels[hover || rating]}</span>
        </div>
      </fieldset>
      <TextField label="Comment (optional)" maxLength={1000} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Tell us what went well or what could be better" />
      {error && (
        <p className="text-sm text-red-600" role="alert">
          {error}
        </p>
      )}
      <Button type="submit" loading={busy}>
        Submit feedback
      </Button>
    </form>
  );
}

function ComplaintResult({ complaint: initial, onDone }: { complaint: TrackedComplaint; onDone: () => void }) {
  const [c, setC] = useState(initial);
  return (
    <div className="mt-6 space-y-5">
      <Card>
        <CardHeader
          title={<span className="font-mono">{c.complaintNumber}</span>}
          description={`Submitted ${formatDateTime(c.submittedAt)} · Last updated ${formatDateTime(c.updatedAt)}`}
          action={<ComplaintStatusBadge status={c.status} />}
        />
        <div className="pt-6">
          <ProgressTracker status={c.status} />
        </div>
        <dl className="grid gap-4 border-t border-slate-100 px-5 py-4 text-sm sm:grid-cols-2">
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
        <CardHeader
          title={
            <span className="inline-flex items-center gap-2">
              <MapPin className="h-5 w-5 text-rail-600" aria-hidden /> Office location
            </span>
          }
          description={`${c.officeName} · ${c.officeLocation}`}
        />
        <div className="p-4">
          {c.coordinates ? (
            <MapView
              height={280}
              points={[{ id: c.landlineNumber, lat: c.coordinates.lat, lng: c.coordinates.lng, title: c.landlineNumber, subtitle: `${c.officeName} · ${c.officeLocation}` }]}
            />
          ) : (
            <p className="rounded-lg bg-slate-50 px-4 py-6 text-center text-sm text-slate-500">The map location for this office has not been added yet.</p>
          )}
        </div>
      </Card>

      <Card>
        <CardHeader title="Status timeline" />
        <div className="px-5 py-5">
          <ComplaintTimeline entries={c.timeline.map((t) => ({ status: t.status, at: t.at, remarks: t.remarks }))} />
        </div>
      </Card>

      <CitizenChat closed={c.status === 'CLOSED' || c.status === 'REJECTED'} />

      {(c.canGiveFeedback || c.feedback) && (
        <Card>
          <CardHeader title="Your feedback" description={c.feedback ? 'Thank you — your rating has been recorded.' : 'Your complaint is resolved. Please rate the service.'} />
          {c.feedback ? (
            <div className="px-5 py-5">
              <div className="flex items-center gap-1" aria-label={`${c.feedback.rating} out of 5 stars`}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <Star key={n} className={`h-6 w-6 ${c.feedback!.rating >= n ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`} aria-hidden />
                ))}
              </div>
              {c.feedback.comment && <p className="mt-2 text-sm text-slate-700">“{c.feedback.comment}”</p>}
            </div>
          ) : (
            <FeedbackForm onDone={setC} />
          )}
        </Card>
      )}

      <div className="flex flex-wrap justify-end gap-3">
        <PdfButton path="/track/complaint/pdf" complaintNumber={c.complaintNumber} />
        <Button variant="secondary" onClick={onDone}>
          <LogOut className="h-4 w-4" aria-hidden /> Done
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

function CitizenChat({ closed }: { closed: boolean }) {
  const toast = useToast();
  const [items, setItems] = useState<CitizenMessage[] | null>(null);
  useEffect(() => {
    const load = () => publicApi.trackMessages().then((r) => setItems(r.items)).catch(() => setItems((v) => v ?? []));
    load();
    return pollWhileVisible(load, 30_000);
  }, []);
  return (
    <Card>
      <CardHeader
        title={
          <span className="inline-flex items-center gap-2">
            <MessagesSquare className="h-5 w-5 text-rail-600" aria-hidden /> Messages with the railway
          </span>
        }
        description="Add details or a photo, or answer a question from the lineman. You get an SMS when the railway replies."
      />
      {items === null ? (
        <div className="flex justify-center py-6"><Spinner /></div>
      ) : (
        <ChatThread
          items={items.map((m) => ({
            id: m.id,
            mine: m.from === 'you',
            who: m.from === 'you' ? 'You' : 'Railway',
            body: m.body,
            at: m.createdAt,
            attachment: m.attachmentName ? <span>📎 {m.attachmentName}</span> : undefined,
          }))}
          disabledReason={closed ? 'This complaint is closed, so new messages are turned off.' : undefined}
          placeholder="Type your message (max 1000 characters)"
          onSend={async (body, file) => {
            const form = new FormData();
            form.set('body', body);
            if (file) form.set('attachment', file);
            try {
              const r = await publicApi.sendTrackMessage(form);
              setItems((v) => [...(v ?? []), r.message]);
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
