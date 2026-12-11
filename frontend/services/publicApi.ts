import { apiFetch } from './api';
import type { ComplaintCreated, ComplaintMeta, PublicStats, SearchResponse, Suggestion, TrackedComplaint } from '@/types';

export const publicApi = {
  search: (q: string, page = 1, pageSize = 10, signal?: AbortSignal) =>
    apiFetch<SearchResponse>(`/search?${new URLSearchParams({ q, page: String(page), pageSize: String(pageSize) })}`, { signal }),

  suggest: (q: string, signal?: AbortSignal) =>
    apiFetch<{ suggestions: Suggestion[] }>(`/search/suggest?${new URLSearchParams({ q })}`, { signal }),

  stats: () => apiFetch<PublicStats>('/stats'),

  complaintMeta: () => apiFetch<ComplaintMeta>('/complaints/meta'),

  createComplaint: (form: FormData) =>
    apiFetch<{ message: string; complaint: ComplaintCreated }>('/complaints', { method: 'POST', form }),

  requestOtp: (complaintNumber: string, mobileNumber: string) =>
    apiFetch<{ message: string }>('/track/request-otp', { method: 'POST', json: { complaintNumber, mobileNumber } }),

  verifyOtp: (complaintNumber: string, mobileNumber: string, otp: string) =>
    apiFetch<{ complaint: TrackedComplaint }>('/track/verify', { method: 'POST', json: { complaintNumber, mobileNumber, otp } }),

  trackedComplaint: () => apiFetch<{ complaint: TrackedComplaint }>('/track/complaint'),

  endTracking: () => apiFetch<{ message: string }>('/track/end', { method: 'POST' }),
};
