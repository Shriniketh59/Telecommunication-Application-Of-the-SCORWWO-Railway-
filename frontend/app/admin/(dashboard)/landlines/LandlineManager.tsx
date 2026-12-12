'use client';

import { useCallback, useEffect, useState } from 'react';
import { Download, EyeOff, FileUp, History, Pencil, Plus, Power, Search, Trash2 } from 'lucide-react';
import { PageHeader } from '@/components/admin/PageHeader';
import { LandlineFormModal } from '@/components/admin/LandlineFormModal';
import { ImportModal } from '@/components/admin/ImportModal';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { FilterSelect } from '@/components/ui/Field';
import { ConfirmDialog, Modal } from '@/components/ui/Modal';
import { LineStatusBadge } from '@/components/ui/Badges';
import { EmptyState, ErrorState, Spinner } from '@/components/ui/States';
import { Pagination } from '@/components/ui/Pagination';
import { useToast } from '@/components/ui/Toast';
import { useAdminSession } from '@/hooks/useAdminSession';
import { useDebounce } from '@/hooks/useDebounce';
import { adminApi } from '@/services/adminApi';
import { errorMessage } from '@/services/api';
import { formatDate, formatDateTime, humanize } from '@/services/constants';
import type { HistoryEntry, Landline, Paginated } from '@/types';

const PAGE_SIZE = 15;

export function LandlineManager({ initialStatus, initialQuery = '' }: { initialStatus: string; initialQuery?: string }) {
  const toast = useToast();
  const { canWrite } = useAdminSession();
  const [q, setQ] = useState(initialQuery);
  const [status, setStatus] = useState(initialStatus);
  const [division, setDivision] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Paginated<Landline> | null>(null);
  const [divisions, setDivisions] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState<Landline | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [toDelete, setToDelete] = useState<Landline | null>(null);
  const [toToggle, setToToggle] = useState<Landline | null>(null);
  const [busy, setBusy] = useState(false);
  const [historyFor, setHistoryFor] = useState<Landline | null>(null);
  const debouncedQ = useDebounce(q, 300);

  const load = useCallback(() => {
    setLoading(true);
    setError('');
    adminApi
      .landlines({ page, pageSize: PAGE_SIZE, q: debouncedQ.trim() || undefined, status: status || undefined, division: division || undefined })
      .then(setData)
      .catch((e) => setError(errorMessage(e)))
      .finally(() => setLoading(false));
  }, [page, debouncedQ, status, division]);

  useEffect(load, [load]);
  useEffect(() => setPage(1), [debouncedQ, status, division]);

  const loadFilters = useCallback(() => {
    adminApi
      .landlineFilters()
      .then((f) => setDivisions(f.divisions))
      .catch(() => {});
  }, []);
  useEffect(loadFilters, [loadFilters]);

  const confirmDelete = async () => {
    if (!toDelete) return;
    setBusy(true);
    try {
      const r = await adminApi.deleteLandline(toDelete.id);
      toast.success(r.message);
      setToDelete(null);
      load();
    } catch (e) {
      toast.error(errorMessage(e));
      setToDelete(null);
    } finally {
      setBusy(false);
    }
  };

  const confirmToggle = async () => {
    if (!toToggle) return;
    setBusy(true);
    try {
      const r = await adminApi.setLandlineStatus(toToggle.id, toToggle.operationalStatus === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE');
      toast.success(r.message);
      setToToggle(null);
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
        title="Landline management"
        description="Add, edit, activate or remove directory records."
        actions={
          <>
            <a
              href={adminApi.landlinesExportUrl({ q: debouncedQ.trim() || undefined, status: status || undefined, division: division || undefined })}
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-navy-800 hover:bg-slate-50"
              download
            >
              <Download className="h-4 w-4" aria-hidden /> Export CSV
            </a>
            {canWrite && (
            <>
              <Button variant="secondary" onClick={() => setImportOpen(true)}>
                <FileUp className="h-4 w-4" aria-hidden /> Import Excel/CSV
              </Button>
              <Button
                onClick={() => {
                  setEditing(null);
                  setFormOpen(true);
                }}
              >
                <Plus className="h-4 w-4" aria-hidden /> Add landline
              </Button>
            </>
            )}
          </>
        }
      />

      <Card>
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search number, office, department, division, location…"
              aria-label="Search landlines"
              maxLength={100}
              className="h-10 w-full rounded-lg border border-slate-300 pr-3 pl-9 text-sm focus:border-navy-500 focus:ring-2 focus:ring-navy-200 focus:outline-none"
            />
          </div>
          <FilterSelect value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by status">
            <option value="">All statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </FilterSelect>
          <FilterSelect value={division} onChange={(e) => setDivision(e.target.value)} aria-label="Filter by division">
            <option value="">All divisions</option>
            {divisions.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </FilterSelect>
        </div>

        {error ? (
          <ErrorState message={error} onRetry={load} />
        ) : loading && !data ? (
          <Spinner />
        ) : data && data.items.length === 0 ? (
          <EmptyState
            title="No landline records"
            description={q || status || division ? 'No records match these filters.' : 'Add a record or import a spreadsheet to get started.'}
          />
        ) : data ? (
          <div className={`overflow-x-auto ${loading ? 'opacity-60' : ''}`}>
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="bg-slate-50 text-xs tracking-wide text-slate-500 uppercase">
                <tr>
                  <th scope="col" className="px-4 py-3 font-medium">Landline</th>
                  <th scope="col" className="px-4 py-3 font-medium">Office / Department</th>
                  <th scope="col" className="px-4 py-3 font-medium">Division</th>
                  <th scope="col" className="px-4 py-3 font-medium">Location / Section</th>
                  <th scope="col" className="px-4 py-3 font-medium">Status</th>
                  <th scope="col" className="px-4 py-3 font-medium">Updated</th>
                  <th scope="col" className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.items.map((l) => (
                  <tr key={l.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3">
                      <p className="font-mono font-semibold text-navy-900">{l.landlineNumber}</p>
                      {!l.isPublic && (
                        <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-amber-700">
                          <EyeOff className="h-3 w-3" aria-hidden /> Hidden from public
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{l.officeName}</p>
                      <p className="text-xs text-slate-500">{l.department}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-700">{l.railwayDivision}</td>
                    <td className="px-4 py-3">
                      <p className="text-slate-700">{l.location}</p>
                      {l.section && <p className="text-xs text-slate-500">{l.section}</p>}
                    </td>
                    <td className="px-4 py-3">
                      <LineStatusBadge status={l.operationalStatus} />
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {formatDate(l.updatedAt)}
                      <span className="block text-slate-400">Created {formatDate(l.createdAt)}</span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1">
                        <IconButton label="Change history" onClick={() => setHistoryFor(l)}>
                          <History className="h-4 w-4" />
                        </IconButton>
                        {canWrite && (
                          <>
                          <IconButton label={l.operationalStatus === 'ACTIVE' ? 'Deactivate' : 'Activate'} onClick={() => setToToggle(l)}>
                            <Power className={`h-4 w-4 ${l.operationalStatus === 'ACTIVE' ? 'text-emerald-600' : 'text-slate-400'}`} />
                          </IconButton>
                          <IconButton
                            label="Edit"
                            onClick={() => {
                              setEditing(l);
                              setFormOpen(true);
                            }}
                          >
                            <Pencil className="h-4 w-4" />
                          </IconButton>
                          <IconButton label="Delete" onClick={() => setToDelete(l)}>
                            <Trash2 className="h-4 w-4 text-red-600" />
                          </IconButton>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pagination page={data.page} totalPages={data.totalPages} total={data.total} pageSize={data.pageSize} onChange={setPage} />
          </div>
        ) : null}
      </Card>

      <HistoryModal landline={historyFor} onClose={() => setHistoryFor(null)} />
      <LandlineFormModal
        open={formOpen}
        landline={editing}
        divisions={divisions}
        onClose={() => setFormOpen(false)}
        onSaved={() => {
          setFormOpen(false);
          load();
          loadFilters();
        }}
      />
      <ImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImported={() => {
          load();
          loadFilters();
        }}
      />
      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Delete landline record?"
        danger
        confirmLabel="Delete permanently"
        loading={busy}
        onCancel={() => setToDelete(null)}
        onConfirm={confirmDelete}
        message={
          <>
            <p>
              This permanently removes <span className="font-mono font-semibold">{toDelete?.landlineNumber}</span> ({toDelete?.officeName}) from the directory.
            </p>
            {toDelete?._count?.complaints ? (
              <p className="mt-2 text-amber-800">This line has {toDelete._count.complaints} complaint(s) and cannot be deleted — deactivate it instead.</p>
            ) : (
              <p className="mt-2">This cannot be undone.</p>
            )}
          </>
        }
      />
      <ConfirmDialog
        open={Boolean(toToggle)}
        title={toToggle?.operationalStatus === 'ACTIVE' ? 'Deactivate landline?' : 'Activate landline?'}
        confirmLabel={toToggle?.operationalStatus === 'ACTIVE' ? 'Deactivate' : 'Activate'}
        loading={busy}
        onCancel={() => setToToggle(null)}
        onConfirm={confirmToggle}
        message={
          <p>
            <span className="font-mono font-semibold">{toToggle?.landlineNumber}</span> will be shown as{' '}
            <strong>{toToggle?.operationalStatus === 'ACTIVE' ? 'Inactive' : 'Active'}</strong> in the public directory.
          </p>
        }
      />
    </>
  );
}

function IconButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} title={label} aria-label={label} className="rounded-md p-2 text-slate-600 hover:bg-slate-100">
      {children}
    </button>
  );
}

const FIELD_LABELS: Record<string, string> = {
  landlineNumber: 'Number',
  department: 'Department',
  officeName: 'Office',
  railwayDivision: 'Division',
  location: 'Location',
  section: 'Section',
  operationalStatus: 'Status',
  isPublic: 'Public',
  latitude: 'Latitude',
  longitude: 'Longitude',
};

/** Who changed this landline record, when, and what changed. */
function HistoryModal({ landline, onClose }: { landline: Landline | null; onClose: () => void }) {
  const [items, setItems] = useState<HistoryEntry[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!landline) return;
    setItems(null);
    setError('');
    adminApi
      .landlineHistory(landline.id)
      .then((r) => setItems(r.items))
      .catch((e) => setError(errorMessage(e)));
  }, [landline]);

  return (
    <Modal open={Boolean(landline)} onClose={onClose} title="Change history" description={landline ? `${landline.landlineNumber} · ${landline.officeName}` : ''} size="lg">
      {error ? (
        <p className="text-sm text-red-600">{error}</p>
      ) : !items ? (
        <Spinner />
      ) : items.length === 0 ? (
        <p className="py-6 text-center text-sm text-slate-500">No recorded changes yet (records imported in bulk show under the import entry in Audit logs).</p>
      ) : (
        <ol className="space-y-4">
          {items.map((h) => {
            const changes = (h.details?.changes ?? {}) as Record<string, { from: unknown; to: unknown }>;
            return (
              <li key={h.id} className="rounded-lg border border-slate-200 p-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="text-sm font-semibold text-navy-900">{humanize(h.action.replace('LANDLINE_', ''))}</p>
                  <p className="text-xs text-slate-500">
                    {formatDateTime(h.createdAt)} · {h.admin?.username ?? 'system'}
                  </p>
                </div>
                {Object.keys(changes).length > 0 && (
                  <ul className="mt-2 space-y-1 text-xs">
                    {Object.entries(changes).map(([field, c]) => (
                      <li key={field} className="text-slate-600">
                        <span className="font-semibold text-slate-800">{FIELD_LABELS[field] ?? field}:</span>{' '}
                        <span className="text-red-700 line-through">{String(c.from ?? '—')}</span> → <span className="text-emerald-700">{String(c.to ?? '—')}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </Modal>
  );
}
