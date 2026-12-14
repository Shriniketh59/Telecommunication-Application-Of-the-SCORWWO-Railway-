import { apiFetch } from './api';
import type {
  CitizenMessage,
  ComplaintCheck,
  ComplaintCreated,
  Outage,
  ComplaintMeta,
  DirectoryResponse,
  NoticeCategory,
  Paginated,
  PublicNotice,
  PublicStats,
  SearchResponse,
  Suggestion,
  TrackedComplaint,
} from '@/types';

const qs = (p: Record<string, string | number | undefined>) =>
  new URLSearchParams(Object.entries(p).filter(([, v]) => v !== undefined && v !== '').map(([k, v]) => [k, String(v)])).toString();

export const publicApi = {
  search: (q: string, page = 1, pageSize = 10, signal?: AbortSignal) =>
    apiFetch<SearchResponse>(`/search?${new URLSearchParams({ q, page: String(page), pageSize: String(pageSize) })}`, { signal }),

  suggest: (q: string, signal?: AbortSignal) =>
    apiFetch<{ suggestions: Suggestion[] }>(`/search/suggest?${new URLSearchParams({ q })}`, { signal }),

  stats: () => apiFetch<PublicStats>('/stats'),
  outages: () => apiFetch<{ items: Outage[] }>('/outages'),
  checkLandline: (landline: string, signal?: AbortSignal) =>
    apiFetch<ComplaintCheck>(`/complaints/check?${qs({ landline })}`, { signal }),

  complaintMeta: () => apiFetch<ComplaintMeta>('/complaints/meta'),

  createComplaint: (form: FormData) =>
    apiFetch<{ message: string; complaint: ComplaintCreated }>('/complaints', { method: 'POST', form }),

  requestOtp: (complaintNumber: string, mobileNumber: string) =>
    apiFetch<{ message: string }>('/track/request-otp', { method: 'POST', json: { complaintNumber, mobileNumber } }),

  verifyOtp: (complaintNumber: string, mobileNumber: string, otp: string) =>
    apiFetch<{ complaint: TrackedComplaint }>('/track/verify', { method: 'POST', json: { complaintNumber, mobileNumber, otp } }),

  trackedComplaint: () => apiFetch<{ complaint: TrackedComplaint }>('/track/complaint'),

  endTracking: () => apiFetch<{ message: string }>('/track/end', { method: 'POST' }),

  trackMessages: () => apiFetch<{ items: CitizenMessage[] }>('/track/messages'),
  sendTrackMessage: (form: FormData) => apiFetch<{ message: CitizenMessage }>('/track/messages', { method: 'POST', form }),

  submitFeedback: (rating: number, comment: string) =>
    apiFetch<{ complaint: TrackedComplaint; message: string }>('/track/feedback', { method: 'POST', json: { rating, comment } }),

  notices: (params: { page?: number; pageSize?: number; category?: NoticeCategory | '' }) =>
    apiFetch<Paginated<PublicNotice>>(`/notices?${qs(params)}`),
  notice: (id: string) => apiFetch<{ notice: PublicNotice }>(`/notices/${id}`),
  noticeTicker: () => apiFetch<{ items: { id: string; title: string; linkUrl: string | null }[] }>('/notices/ticker'),

  directory: (params: { division?: string; department?: string }) => apiFetch<DirectoryResponse>(`/directory?${qs(params)}`),
  directoryPdfUrl: (params: { division?: string; department?: string }) => `/api/directory/pdf?${qs(params)}`,
};
