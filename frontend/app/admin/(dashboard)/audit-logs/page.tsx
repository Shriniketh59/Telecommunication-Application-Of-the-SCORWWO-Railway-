'use client';

import { useCallback, useEffect, useState } from 'react';
import { PageHeader } from '@/components/admin/PageHeader';
import { Card } from '@/components/ui/Card';
import { FilterSelect } from '@/components/ui/Field';
import { EmptyState, ErrorState, Spinner } from '@/components/ui/States';
import { Pagination } from '@/components/ui/Pagination';
import { useAdminSession } from '@/hooks/useAdminSession';
import { adminApi } from '@/services/adminApi';
import { errorMessage } from '@/services/api';
import { formatDateTime, humanize } from '@/services/constants';
import type { AuditLogEntry, Paginated } from '@/types';

export default function AuditLogsPage() {
  const { admin } = useAdminSession();
  const [entityType, setEntityType] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Paginated<AuditLogEntry> | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    setLoading(true);
    setError('');
    adminApi
      .auditLogs({ page, pageSize: 25, entityType: entityType || undefined })
      .then(setData)
      .catch((e) => setError(errorMessage(e)))
      .finally(() => setLoading(false));
  }, [page, entityType]);

  useEffect(() => {
    if (admin?.role === 'SUPER_ADMIN') load();
  }, [admin, load]);

  if (admin && admin.role !== 'SUPER_ADMIN') {
    return <EmptyState title="Restricted" description="Only super administrators can view audit logs." />;
  }

  return (
    <>
      <PageHeader title="Audit logs" description="Record of every administrative action, sign-in and data change." />
      <Card>
        <div className="flex gap-3 border-b border-slate-100 p-4">
          <FilterSelect
            value={entityType}
            onChange={(e) => {
              setEntityType(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by entity"
          >
            <option value="">All entities</option>
            <option value="Admin">Admin / sign-in</option>
            <option value="Landline">Landline</option>
            <option value="Complaint">Complaint</option>
          </FilterSelect>
        </div>
        {error ? (
          <ErrorState message={error} onRetry={load} />
        ) : loading && !data ? (
          <Spinner />
        ) : data && data.items.length === 0 ? (
          <EmptyState title="No audit entries" />
        ) : data ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[800px] text-left text-sm">
              <thead className="bg-slate-50 text-xs tracking-wide text-slate-500 uppercase">
                <tr>
                  <th scope="col" className="px-4 py-3 font-medium">When</th>
                  <th scope="col" className="px-4 py-3 font-medium">Admin</th>
                  <th scope="col" className="px-4 py-3 font-medium">Action</th>
                  <th scope="col" className="px-4 py-3 font-medium">Details</th>
                  <th scope="col" className="px-4 py-3 font-medium">IP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.items.map((a) => (
                  <tr key={a.id} className="align-top">
                    <td className="px-4 py-3 text-xs whitespace-nowrap text-slate-500">{formatDateTime(a.createdAt)}</td>
                    <td className="px-4 py-3">{a.admin?.username ?? <span className="text-slate-400">—</span>}</td>
                    <td className="px-4 py-3 font-medium text-slate-800">{humanize(a.action)}</td>
                    <td className="px-4 py-3">
                      {a.details ? (
                        <code className="block max-w-md text-xs break-all whitespace-pre-wrap text-slate-600">{JSON.stringify(a.details)}</code>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-500">{a.ipAddress ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pagination page={data.page} totalPages={data.totalPages} total={data.total} pageSize={data.pageSize} onChange={setPage} />
          </div>
        ) : null}
      </Card>
    </>
  );
}
