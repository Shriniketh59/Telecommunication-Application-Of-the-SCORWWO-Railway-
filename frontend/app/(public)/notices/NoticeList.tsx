'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, CalendarDays, Pin } from 'lucide-react';
import { EmptyState, ErrorState, SkeletonRows } from '@/components/ui/States';
import { Pagination } from '@/components/ui/Pagination';
import { publicApi } from '@/services/publicApi';
import { errorMessage } from '@/services/api';
import { formatDate } from '@/services/constants';
import { NOTICE_CATEGORY_LABELS, NOTICE_CATEGORY_STYLES } from '@/services/noticeMeta';
import type { NoticeCategory, Paginated, PublicNotice } from '@/types';

const TABS: (NoticeCategory | '')[] = ['', 'NOTICE', 'CIRCULAR', 'NEWS', 'EVENT'];

export function NoticeList() {
  const [category, setCategory] = useState<NoticeCategory | ''>('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Paginated<PublicNotice> | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setError('');
    publicApi
      .notices({ page, pageSize: 10, category })
      .then(setData)
      .catch((e) => setError(errorMessage(e)));
  }, [page, category]);

  useEffect(load, [load]);

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Category">
        {TABS.map((t) => (
          <button
            key={t || 'all'}
            role="tab"
            aria-selected={category === t}
            onClick={() => {
              setCategory(t);
              setPage(1);
            }}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold ${category === t ? 'bg-navy-800 text-white' : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'}`}
          >
            {t ? NOTICE_CATEGORY_LABELS[t] : 'All'}
          </button>
        ))}
      </div>

      <div className="mt-6">
        {error ? (
          <ErrorState message={error} onRetry={load} />
        ) : !data ? (
          <SkeletonRows rows={3} />
        ) : data.items.length === 0 ? (
          <EmptyState title="No notices yet" description="New announcements from the division will appear here." />
        ) : (
          <>
            <ul className="space-y-4">
              {data.items.map((n) => (
                <li key={n.id}>
                  <Link href={`/notices/${n.id}`} className="group card-lift block rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className={`rounded-full px-2.5 py-0.5 font-semibold ring-1 ring-inset ${NOTICE_CATEGORY_STYLES[n.category]}`}>
                        {NOTICE_CATEGORY_LABELS[n.category]}
                      </span>
                      {n.isPinned && (
                        <span className="inline-flex items-center gap-1 font-semibold text-rail-600">
                          <Pin className="h-3.5 w-3.5" aria-hidden /> Pinned
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 text-slate-500">
                        <CalendarDays className="h-3.5 w-3.5" aria-hidden /> {formatDate(n.publishedAt)}
                      </span>
                    </div>
                    <h2 className="mt-2 text-lg font-bold text-navy-900 group-hover:text-rail-600">{n.title}</h2>
                    <p className="mt-1 line-clamp-2 text-sm text-slate-600">{n.body}</p>
                    <span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-navy-700">
                      Read more <ArrowRight className="h-4 w-4" aria-hidden />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            {data.totalPages > 1 && (
              <div className="mt-6 rounded-xl border border-slate-200 bg-white">
                <Pagination page={data.page} totalPages={data.totalPages} total={data.total} pageSize={data.pageSize} onChange={setPage} />
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
