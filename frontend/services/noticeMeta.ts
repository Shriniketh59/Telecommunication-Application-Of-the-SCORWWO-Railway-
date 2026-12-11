import type { NoticeCategory } from '@/types';

export const NOTICE_CATEGORY_LABELS: Record<NoticeCategory, string> = {
  NOTICE: 'Notice',
  NEWS: 'News',
  CIRCULAR: 'Circular',
  EVENT: 'Event',
};

export const NOTICE_CATEGORY_STYLES: Record<NoticeCategory, string> = {
  NOTICE: 'bg-navy-50 text-navy-800 ring-navy-200',
  NEWS: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
  CIRCULAR: 'bg-amber-50 text-amber-800 ring-amber-200',
  EVENT: 'bg-rail-50 text-rail-700 ring-rail-100',
};
