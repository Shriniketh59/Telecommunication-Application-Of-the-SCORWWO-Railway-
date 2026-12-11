import { apiFetch } from './api';
import type {
  Admin,
  AdminComplaint,
  AdminNotification,
  AuditLogEntry,
  ComplaintStatus,
  DashboardOverview,
  ImportSummary,
  Landline,
  LandlineInput,
  OperationalStatus,
  Paginated,
} from '@/types';

const opts = { adminAuth: true } as const;
const qs = (params: Record<string, string | number | undefined>) =>
  new URLSearchParams(
    Object.entries(params)
      .filter(([, v]) => v !== undefined && v !== '')
      .map(([k, v]) => [k, String(v)]),
  ).toString();

export const authApi = {
  login: (identifier: string, password: string) =>
    apiFetch<{ admin: Admin; expiresInMinutes: number }>('/auth/login', { method: 'POST', json: { identifier, password } }),
  me: () => apiFetch<{ admin: Admin }>('/auth/me'),
  logout: () => apiFetch<{ message: string }>('/auth/logout', { method: 'POST' }),
};

export const adminApi = {
  dashboard: () => apiFetch<DashboardOverview>('/admin/dashboard', opts),
  notifications: () => apiFetch<{ items: AdminNotification[]; unreadCount: number }>('/admin/notifications', opts),
  markNotificationsRead: () => apiFetch<{ updated: number }>('/admin/notifications/read-all', { ...opts, method: 'POST' }),

  // Landlines
  landlines: (params: { page?: number; pageSize?: number; q?: string; status?: string; division?: string; sortBy?: string; sortDir?: string }) =>
    apiFetch<Paginated<Landline>>(`/admin/landlines?${qs(params)}`, opts),
  landlineFilters: () => apiFetch<{ divisions: string[]; departments: string[] }>('/admin/landlines/filters', opts),
  checkDuplicate: (number: string, excludeId?: string) =>
    apiFetch<{ duplicate: boolean; landlineNumber: string }>(`/admin/landlines/check-duplicate?${qs({ number, excludeId })}`, opts),
  createLandline: (data: LandlineInput) =>
    apiFetch<{ landline: Landline; message: string }>('/admin/landlines', { ...opts, method: 'POST', json: data }),
  updateLandline: (id: string, data: Partial<LandlineInput>) =>
    apiFetch<{ landline: Landline; message: string }>(`/admin/landlines/${id}`, { ...opts, method: 'PUT', json: data }),
  setLandlineStatus: (id: string, operationalStatus: OperationalStatus) =>
    apiFetch<{ landline: Landline; message: string }>(`/admin/landlines/${id}/status`, {
      ...opts,
      method: 'PATCH',
      json: { operationalStatus },
    }),
  deleteLandline: (id: string) => apiFetch<{ message: string }>(`/admin/landlines/${id}`, { ...opts, method: 'DELETE' }),
  importLandlines: (file: File, mode: 'skip' | 'upsert') => {
    const form = new FormData();
    form.set('file', file);
    return apiFetch<ImportSummary>(`/admin/landlines/import?mode=${mode}`, { ...opts, method: 'POST', form });
  },
  importTemplateUrl: '/api/admin/landlines/import/template',
  landlinesExportUrl: (params: { q?: string; status?: string; division?: string }) => `/api/admin/landlines/export?${qs(params)}`,
  complaintsExportUrl: (params: { q?: string; status?: string; category?: string }) => `/api/admin/complaints/export?${qs(params)}`,

  // Complaints
  complaints: (params: { page?: number; pageSize?: number; q?: string; status?: string; category?: string }) =>
    apiFetch<Paginated<AdminComplaint>>(`/admin/complaints?${qs(params)}`, opts),
  complaint: (id: string) => apiFetch<{ complaint: AdminComplaint }>(`/admin/complaints/${id}`, opts),
  updateComplaint: (
    id: string,
    data: { status?: ComplaintStatus; internalRemarks?: string; resolutionRemarks?: string; rejectionReason?: string },
  ) => apiFetch<{ complaint: AdminComplaint; message: string }>(`/admin/complaints/${id}`, { ...opts, method: 'PATCH', json: data }),
  attachmentUrl: (id: string) => `/api/admin/complaints/${id}/attachment`,

  auditLogs: (params: { page?: number; pageSize?: number; action?: string; entityType?: string }) =>
    apiFetch<Paginated<AuditLogEntry>>(`/admin/audit-logs?${qs(params)}`, opts),
};
