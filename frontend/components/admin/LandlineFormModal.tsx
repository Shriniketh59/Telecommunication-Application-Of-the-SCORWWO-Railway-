'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { SelectField, TextField } from '@/components/ui/Field';
import { useToast } from '@/components/ui/Toast';
import { adminApi } from '@/services/adminApi';
import { ApiError, errorMessage } from '@/services/api';
import { normalizeDigits } from '@/services/constants';
import { MapView } from '@/components/map/MapView';
import type { Landline, LandlineInput } from '@/types';

type FormState = Omit<LandlineInput, 'section' | 'latitude' | 'longitude'> & { section: string; latitude: string; longitude: string };
type Errors = Partial<Record<keyof FormState, string>>;

const empty: FormState = {
  landlineNumber: '',
  department: '',
  officeName: '',
  railwayDivision: '',
  location: '',
  section: '',
  operationalStatus: 'ACTIVE',
  isPublic: true,
  latitude: '',
  longitude: '',
};

interface Props {
  open: boolean;
  landline: Landline | null; // null = create
  divisions: string[];
  onClose: () => void;
  onSaved: (l: Landline) => void;
}

export function LandlineFormModal({ open, landline, divisions, onClose, onSaved }: Props) {
  const toast = useToast();
  const [form, setForm] = useState<FormState>(empty);
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const [checkingDup, setCheckingDup] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setForm(
      landline
        ? { ...landline, section: landline.section ?? '', latitude: landline.latitude?.toString() ?? '', longitude: landline.longitude?.toString() ?? '' }
        : empty,
    );
  }, [open, landline]);

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((e) => ({ ...e, [k]: undefined }));
  };

  const validate = (): Errors => {
    const e: Errors = {};
    if (!/^\d{6,15}$/.test(normalizeDigits(form.landlineNumber))) e.landlineNumber = 'Enter 6–15 digits (spaces and dashes allowed).';
    for (const [k, label, max] of [
      ['department', 'Department', 120],
      ['officeName', 'Office name', 160],
      ['railwayDivision', 'Railway division', 120],
      ['location', 'Location', 200],
    ] as const) {
      const v = form[k].trim();
      if (v.length < 2) e[k] = `${label} is required.`;
      else if (v.length > max) e[k] = `${label} must be at most ${max} characters.`;
    }
    if (form.section.trim().length > 160) e.section = 'At most 160 characters.';
    const lat = form.latitude.trim();
    const lng = form.longitude.trim();
    if (Boolean(lat) !== Boolean(lng)) e.latitude = 'Enter both latitude and longitude, or leave both empty.';
    if (lat && !(Number(lat) >= -90 && Number(lat) <= 90)) e.latitude = 'Latitude must be between -90 and 90.';
    if (lng && !(Number(lng) >= -180 && Number(lng) <= 180)) e.longitude = 'Longitude must be between -180 and 180.';
    return e;
  };

  const checkDuplicate = async () => {
    const digits = normalizeDigits(form.landlineNumber);
    if (!/^\d{6,15}$/.test(digits)) return;
    if (landline && digits === landline.landlineNumber) return;
    setCheckingDup(true);
    try {
      const r = await adminApi.checkDuplicate(digits, landline?.id);
      if (r.duplicate) setErrors((e) => ({ ...e, landlineNumber: `Landline ${digits} already exists in the directory.` }));
    } catch {
      /* server will validate on save */
    } finally {
      setCheckingDup(false);
    }
  };

  const onSubmit = async (ev: FormEvent) => {
    ev.preventDefault();
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) return;

    const payload: LandlineInput = {
      landlineNumber: normalizeDigits(form.landlineNumber),
      department: form.department.trim(),
      officeName: form.officeName.trim(),
      railwayDivision: form.railwayDivision.trim(),
      location: form.location.trim(),
      section: form.section.trim() || null,
      operationalStatus: form.operationalStatus,
      isPublic: form.isPublic,
      latitude: form.latitude.trim() ? Number(form.latitude) : null,
      longitude: form.longitude.trim() ? Number(form.longitude) : null,
    };

    setSaving(true);
    try {
      const res = landline ? await adminApi.updateLandline(landline.id, payload) : await adminApi.createLandline(payload);
      toast.success(res.message);
      onSaved(res.landline);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) setErrors({ landlineNumber: err.message });
      else if (err instanceof ApiError && err.details?.length) {
        const fe: Errors = {};
        err.details.forEach((d) => (fe[d.field as keyof FormState] = d.message));
        setErrors(fe);
      } else toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={landline ? 'Edit landline record' : 'Add landline record'}
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="landline-form" loading={saving}>
            {landline ? 'Save changes' : 'Add landline'}
          </Button>
        </>
      }
    >
      <form id="landline-form" onSubmit={onSubmit} noValidate className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="Landline number"
          required
          inputMode="tel"
          maxLength={20}
          value={form.landlineNumber}
          onChange={(e) => set('landlineNumber', e.target.value)}
          onBlur={checkDuplicate}
          error={errors.landlineNumber}
          hint={checkingDup ? 'Checking for duplicates…' : 'Stored as digits only, e.g. 04425361234'}
        />
        <TextField label="Department" required maxLength={120} value={form.department} onChange={(e) => set('department', e.target.value)} error={errors.department} />
        <TextField label="Office name" required maxLength={160} value={form.officeName} onChange={(e) => set('officeName', e.target.value)} error={errors.officeName} />
        <TextField
          label="Railway division"
          required
          maxLength={120}
          list="division-options"
          value={form.railwayDivision}
          onChange={(e) => set('railwayDivision', e.target.value)}
          error={errors.railwayDivision}
        />
        <datalist id="division-options">
          {divisions.map((d) => (
            <option key={d} value={d} />
          ))}
        </datalist>
        <TextField label="Location" required maxLength={200} value={form.location} onChange={(e) => set('location', e.target.value)} error={errors.location} />
        <TextField label="Section / building" maxLength={160} value={form.section} onChange={(e) => set('section', e.target.value)} error={errors.section} hint="Optional" />
        <SelectField
          label="Operational status"
          value={form.operationalStatus}
          onChange={(e) => set('operationalStatus', e.target.value as FormState['operationalStatus'])}
        >
          <option value="ACTIVE">Active</option>
          <option value="INACTIVE">Inactive</option>
        </SelectField>
        <div className="flex items-end pb-2">
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-slate-300 accent-navy-700"
              checked={form.isPublic}
              onChange={(e) => set('isPublic', e.target.checked)}
            />
            Approved for public directory search
          </label>
        </div>

        <div className="space-y-3 border-t border-slate-100 pt-4 sm:col-span-2">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-sm font-medium text-slate-700">Office location on map (optional)</p>
              <p className="text-xs text-slate-500">Click the map to drop the pin, or type the coordinates.</p>
            </div>
            {(form.latitude || form.longitude) && (
              <button
                type="button"
                className="text-xs font-semibold text-red-600 hover:underline"
                onClick={() => setForm((f) => ({ ...f, latitude: '', longitude: '' }))}
              >
                Remove location
              </button>
            )}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Latitude" inputMode="decimal" placeholder="16.5175" value={form.latitude} onChange={(e) => set('latitude', e.target.value)} error={errors.latitude} />
            <TextField label="Longitude" inputMode="decimal" placeholder="80.6198" value={form.longitude} onChange={(e) => set('longitude', e.target.value)} error={errors.longitude} />
          </div>
          {open && (
            <MapView
              height={240}
              zoom={form.latitude ? 15 : 7}
              points={
                form.latitude && form.longitude && Number.isFinite(Number(form.latitude)) && Number.isFinite(Number(form.longitude))
                  ? [{ id: 'pin', lat: Number(form.latitude), lng: Number(form.longitude), title: form.landlineNumber || 'Office' }]
                  : []
              }
              onPick={(lat, lng) => {
                setForm((f) => ({ ...f, latitude: String(lat), longitude: String(lng) }));
                setErrors((er) => ({ ...er, latitude: undefined, longitude: undefined }));
              }}
            />
          )}
        </div>
      </form>
    </Modal>
  );
}
