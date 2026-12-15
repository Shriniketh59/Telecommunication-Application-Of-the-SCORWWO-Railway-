import { apiFetch } from './api';
import type {
  Admin,
  AdminAccount,
  AdminNotice,
  AdminMessage,
  AdminOutage,
  DataQuality,
  FieldJob,
  RepeatFault,
  HistoryEntry,
  QuickSearchResult,
  ReplyTemplate,
  WorkloadRow,
  Outage,
  AdminRole,
  ComplaintReport,
  NoticeCategory,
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
    apiFetch<{ admin?: Admin; expiresInMinutes?: number; requires2fa?: boolean; challenge?: string }>('/auth/login', {
      method: 'POST',
      json: { identifier, password },
    }),
  login2fa: (challenge: string, code: string) =>
    apiFetch<{ admin: Admin; expiresInMinutes: number }>('/auth/login/2fa', { method: 'POST', json: { challenge, code } }),
  changePassword: (currentPassword: string, newPassword: string) =>
    apiFetch<{ message: string }>('/auth/change-password', { method: 'POST', json: { currentPassword, newPassword } }),
  setup2fa: () => apiFetch<{ otpauthUrl: string; secret: string; qrDataUrl: string }>('/auth/2fa/setup', { method: 'POST' }),
  enable2fa: (code: string) => apiFetch<{ message: string }>('/auth/2fa/enable', { method: 'POST', json: { code } }),
  activity: () =>
    apiFetch<{ items: { id: string; action: string; ipAddress: string | null; userAgent: string | null; createdAt: string }[] }>('/auth/activity'),
  disable2fa: (password: string, code: string) => apiFetch<{ message: string }>('/auth/2fa/disable', { method: 'POST', json: { password, code } }),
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
  complaintsExportUrl: (params: { q?: string; status?: string; category?: string; assigned?: string; overdue?: string }) => `/api/admin/complaints/export?${qs(params)}`,

  // Complaints
  complaints: (params: { page?: number; pageSize?: number; q?: string; status?: string; category?: string; assigned?: string; overdue?: string }) =>
    apiFetch<Paginated<AdminComplaint>>(`/admin/complaints?${qs(params)}`, opts),
  complaint: (id: string) => apiFetch<{ complaint: AdminComplaint }>(`/admin/complaints/${id}`, opts),
  assignable: () => apiFetch<{ items: { id: string; username: string; role: AdminRole }[] }>('/admin/complaints/assignable', opts),
  updateComplaint: (
    id: string,
    data: {
      status?: ComplaintStatus;
      internalRemarks?: string;
      resolutionRemarks?: string;
      rejectionReason?: string;
      assignedToId?: string | null;
      dueAt?: string | null;
    },
  ) => apiFetch<{ complaint: AdminComplaint; message: string }>(`/admin/complaints/${id}`, { ...opts, method: 'PATCH', json: data }),
  attachmentUrl: (id: string) => `/api/admin/complaints/${id}/attachment`,

  // Chat, field work, quality
  messages: (id: string) => apiFetch<{ items: AdminMessage[] }>(`/admin/complaints/${id}/messages`, opts),
  sendMessage: (id: string, form: FormData) => apiFetch<{ message: AdminMessage }>(`/admin/complaints/${id}/messages`, { ...opts, method: 'POST', form }),
  messageAttachmentUrl: (id: string, mid: string) => `/api/admin/complaints/${id}/messages/${mid}/attachment`,
  myJobs: () => apiFetch<{ items: FieldJob[] }>('/admin/my-jobs', opts),
  fieldAction: (id: string, form: FormData) =>
    apiFetch<{ complaint: AdminComplaint; message: string }>(`/admin/complaints/${id}/field`, { ...opts, method: 'POST', form }),
  repeatFaults: (days = 30, min = 3) => apiFetch<{ days: number; min: number; items: RepeatFault[] }>(`/admin/repeat-faults?${qs({ days, min })}`, opts),
  dataQuality: () => apiFetch<DataQuality>('/admin/data-quality', opts),

  // Productivity tools
  bulkComplaints: (data: {
    ids: string[];
    status?: ComplaintStatus;
    assignedToId?: string | null;
    resolutionRemarks?: string;
    internalRemarks?: string;
    rejectionReason?: string;
  }) =>
    apiFetch<{ updated: number; failed: number; message: string; results: { id: string; ok: boolean; error?: string; complaintNumber?: string }[] }>(
      '/admin/complaints/bulk',
      { ...opts, method: 'POST', json: data },
    ),
  templates: () => apiFetch<{ items: ReplyTemplate[] }>('/admin/reply-templates', opts),
  createTemplate: (data: { title: string; body: string }) =>
    apiFetch<{ template: ReplyTemplate; message: string }>('/admin/reply-templates', { ...opts, method: 'POST', json: data }),
  updateTemplate: (id: string, data: { title?: string; body?: string }) =>
    apiFetch<{ template: ReplyTemplate; message: string }>(`/admin/reply-templates/${id}`, { ...opts, method: 'PUT', json: data }),
  deleteTemplate: (id: string) => apiFetch<{ message: string }>(`/admin/reply-templates/${id}`, { ...opts, method: 'DELETE' }),
  workload: () => apiFetch<{ unassigned: number; items: WorkloadRow[] }>('/admin/workload', opts),
  landlineHistory: (id: string) => apiFetch<{ items: HistoryEntry[] }>(`/admin/landlines/${id}/history`, opts),
  quickSearch: (q: string, signal?: AbortSignal) => apiFetch<QuickSearchResult>(`/admin/quick-search?${qs({ q })}`, { ...opts, signal }),

  // Outages
  outages: (status?: 'ACTIVE' | 'RESOLVED') => apiFetch<{ items: AdminOutage[] }>(`/admin/outages?${qs({ status })}`, opts),
  createOutage: (data: { title: string; details: string | null; railwayDivision: string | null; numberPrefixes: string[]; expectedRestoreAt: string | null }) =>
    apiFetch<{ outage: Outage; message: string }>('/admin/outages', { ...opts, method: 'POST', json: data }),
  updateOutage: (id: string, data: Partial<{ status: 'ACTIVE' | 'RESOLVED'; expectedRestoreAt: string | null; details: string | null }>) =>
    apiFetch<{ outage: Outage; message: string }>(`/admin/outages/${id}`, { ...opts, method: 'PATCH', json: data }),

  // Notices
  notices: (params: { page?: number; pageSize?: number; status?: string; category?: string; q?: string }) =>
    apiFetch<Paginated<AdminNotice>>(`/admin/notices?${qs(params)}`, opts),
  createNotice: (data: NoticeInput) => apiFetch<{ notice: AdminNotice; message: string }>('/admin/notices', { ...opts, method: 'POST', json: data }),
  updateNotice: (id: string, data: Partial<NoticeInput>) =>
    apiFetch<{ notice: AdminNotice; message: string }>(`/admin/notices/${id}`, { ...opts, method: 'PUT', json: data }),
  deleteNotice: (id: string) => apiFetch<{ message: string }>(`/admin/notices/${id}`, { ...opts, method: 'DELETE' }),

  // Reports
  report: (params: { from?: string; to?: string }) => apiFetch<ComplaintReport>(`/admin/reports?${qs(params)}`, opts),
  reportExportUrl: (params: { from?: string; to?: string }) => `/api/admin/reports/export?${qs(params)}`,

  // Admin accounts
  users: () => apiFetch<{ items: AdminAccount[] }>('/admin/users', opts),
  createUser: (data: { username: string; email: string; role: AdminRole }) =>
    apiFetch<{ admin: AdminAccount; temporaryPassword: string; message: string }>('/admin/users', { ...opts, method: 'POST', json: data }),
  updateUser: (id: string, data: { role?: AdminRole; isActive?: boolean; homeDivision?: string | null }) =>
    apiFetch<{ admin: AdminAccount; message: string }>(`/admin/users/${id}`, { ...opts, method: 'PATCH', json: data }),
  resetUserPassword: (id: string) =>
    apiFetch<{ temporaryPassword: string; message: string }>(`/admin/users/${id}/reset-password`, { ...opts, method: 'POST' }),
  resetUser2fa: (id: string) => apiFetch<{ message: string }>(`/admin/users/${id}/reset-2fa`, { ...opts, method: 'POST' }),

  auditLogs: (params: { page?: number; pageSize?: number; action?: string; entityType?: string }) =>
    apiFetch<Paginated<AuditLogEntry>>(`/admin/audit-logs?${qs(params)}`, opts),
};

export interface NoticeInput {
  title: string;
  body: string;
  category: NoticeCategory;
  linkUrl: string | null;
  isPinned: boolean;
  showInTicker: boolean;
  status: 'DRAFT' | 'PUBLISHED';
  expiresAt: string | null;
}
