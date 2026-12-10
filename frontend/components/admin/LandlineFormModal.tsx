'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { SelectField, TextField } from '@/components/ui/Field';
import { useToast } from '@/components/ui/Toast';
import { adminApi } from '@/services/adminApi';
import { ApiError, errorMessage } from '@/services/api';
import { normalizeDigits } from '@/services/constants';
import type { Landline, LandlineInput } from '@/types';

type FormState = Omit<LandlineInput, 'section'> & { section: string };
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
    setForm(landline ? { ...landline, section: landline.section ?? '' } : empty);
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
      </form>
    </Modal>
  );
}
