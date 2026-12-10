import type { ComplaintCategory, ComplaintStatus } from '@/types';

export const CATEGORY_LABELS: Record<ComplaintCategory, string> = {
  LANDLINE_NOT_WORKING: 'Landline not working',
  INCOMING_NOT_WORKING: 'Incoming calls not working',
  OUTGOING_NOT_WORKING: 'Outgoing calls not working',
  VOICE_QUALITY: 'Voice quality issues',
  FREQUENT_DISCONNECTION: 'Frequent disconnection',
  OTHER: 'Other issues',
};

export const STATUS_LABELS: Record<ComplaintStatus, string> = {
  SUBMITTED: 'Submitted',
  UNDER_REVIEW: 'Under Review',
  IN_PROGRESS: 'In Progress',
  RESOLVED: 'Resolved',
  CLOSED: 'Closed',
  REJECTED: 'Rejected',
};

export const STATUS_ORDER: ComplaintStatus[] = ['SUBMITTED', 'UNDER_REVIEW', 'IN_PROGRESS', 'RESOLVED', 'CLOSED', 'REJECTED'];

/** Mirrors backend STATUS_TRANSITIONS. */
export const STATUS_TRANSITIONS: Record<ComplaintStatus, ComplaintStatus[]> = {
  SUBMITTED: ['UNDER_REVIEW', 'IN_PROGRESS', 'RESOLVED', 'REJECTED'],
  UNDER_REVIEW: ['IN_PROGRESS', 'RESOLVED', 'REJECTED'],
  IN_PROGRESS: ['UNDER_REVIEW', 'RESOLVED', 'REJECTED'],
  RESOLVED: ['IN_PROGRESS', 'CLOSED'],
  REJECTED: ['UNDER_REVIEW', 'CLOSED'],
  CLOSED: [],
};

export const LANDLINE_INPUT_PATTERN = /^[\d\s\-().+/]*$/;
export const COMPLAINT_ID_PATTERN = /^RLY-CMP-\d{4}-\d{4,}$/i;

export function normalizeDigits(value: string) {
  return value.replace(/[\s\-().+/]/g, '');
}

export function normalizeMobile(value: string): string | null {
  let v = normalizeDigits(value);
  if (!/^\d+$/.test(v)) return null;
  if (v.length === 12 && v.startsWith('91')) v = v.slice(2);
  else if (v.length === 11 && v.startsWith('0')) v = v.slice(1);
  return /^[6-9]\d{9}$/.test(v) ? v : null;
}

export function formatDateTime(iso: string) {
  return new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso));
}

export function formatDate(iso: string) {
  return new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' }).format(new Date(iso));
}

export function humanize(value: string) {
  return value
    .toLowerCase()
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}
