'use client';

import { useEffect, useRef, useState } from 'react';
import { Download, FileSpreadsheet, Upload } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { FilterSelect } from '@/components/ui/Field';
import { useToast } from '@/components/ui/Toast';
import { adminApi } from '@/services/adminApi';
import { errorMessage } from '@/services/api';
import type { ImportSummary } from '@/types';

export function ImportModal({ open, onClose, onImported }: { open: boolean; onClose: () => void; onImported: () => void }) {
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [mode, setMode] = useState<'skip' | 'upsert'>('skip');
  const [uploading, setUploading] = useState(false);
  const [summary, setSummary] = useState<ImportSummary | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setFile(null);
      setSummary(null);
      setError('');
    }
  }, [open]);

  const upload = async () => {
    if (!file) return setError('Choose a .csv or .xlsx file first.');
    const name = file.name.toLowerCase();
    if (!name.endsWith('.csv') && !name.endsWith('.xlsx')) return setError('Only .csv and .xlsx files are supported.');
    if (file.size > 5 * 1024 * 1024) return setError('File must be under 5 MB.');
    setUploading(true);
    setError('');
    try {
      const res = await adminApi.importLandlines(file, mode);
      setSummary(res);
      if (res.created || res.updated) {
        toast.success(`Import finished: ${res.created} added, ${res.updated} updated.`);
        onImported();
      } else toast.info('Import finished with no new records.');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setUploading(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Bulk import landlines"
      description="Upload an Excel (.xlsx) or CSV file. Every row is validated before it is saved."
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {summary ? 'Close' : 'Cancel'}
          </Button>
          {!summary && (
            <Button onClick={upload} loading={uploading} disabled={!file}>
              <Upload className="h-4 w-4" aria-hidden /> Upload &amp; import
            </Button>
          )}
        </>
      }
    >
      {!summary ? (
        <div className="space-y-4">
          <a href={adminApi.importTemplateUrl} className="inline-flex items-center gap-1.5 text-sm font-medium text-navy-700 hover:underline" download>
            <Download className="h-4 w-4" aria-hidden /> Download CSV template
          </a>
          <p className="text-xs text-slate-500">
            Required columns: landline_number, department, office_name, railway_division, location. Optional: section, operational_status (ACTIVE/INACTIVE), is_public
            (true/false). Max 5,000 rows.
          </p>

          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 px-4 py-8 text-sm text-slate-600 hover:border-navy-400 hover:bg-navy-50/40"
          >
            <FileSpreadsheet className="h-8 w-8 text-navy-500" aria-hidden />
            {file ? (
              <span className="font-medium text-slate-900">
                {file.name} ({(file.size / 1024).toFixed(0)} KB)
              </span>
            ) : (
              <span>Click to choose a .xlsx or .csv file</span>
            )}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".csv,.xlsx"
            className="sr-only"
            aria-label="Import file"
            onChange={(e) => {
              setFile(e.target.files?.[0] ?? null);
              setError('');
              e.target.value = '';
            }}
          />

          <div className="flex flex-wrap items-center gap-3">
            <label htmlFor="import-mode" className="text-sm font-medium text-slate-700">
              Existing numbers:
            </label>
            <FilterSelect id="import-mode" value={mode} onChange={(e) => setMode(e.target.value as 'skip' | 'upsert')}>
              <option value="skip">Skip (keep existing records)</option>
              <option value="upsert">Update existing records</option>
            </FilterSelect>
          </div>

          {error && (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
              {error}
            </p>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat label="Rows" value={summary.totalRows} />
            <Stat label="Added" value={summary.created} tone="text-emerald-700" />
            <Stat label="Updated / skipped" value={`${summary.updated} / ${summary.skipped}`} />
            <Stat label="Failed" value={summary.failed} tone={summary.failed ? 'text-red-700' : undefined} />
          </div>
          {summary.errors.length > 0 && (
            <div>
              <p className="mb-2 text-sm font-medium text-slate-700">Row messages</p>
              <ul className="max-h-60 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200 text-sm">
                {summary.errors.map((e, i) => (
                  <li key={i} className="flex gap-3 px-3 py-2">
                    <span className="w-14 shrink-0 font-mono text-xs text-slate-500">Row {e.row}</span>
                    <span className={e.level === 'warning' ? 'text-amber-800' : 'text-red-700'}>{e.message}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}

function Stat({ label, value, tone }: { label: string; value: number | string; tone?: string }) {
  return (
    <div className="rounded-lg bg-slate-50 px-3 py-2">
      <p className="text-xs text-slate-500">{label}</p>
      <p className={`text-xl font-bold ${tone ?? 'text-navy-900'}`}>{value}</p>
    </div>
  );
}
