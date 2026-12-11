'use client';

import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, CalendarDays, ExternalLink } from 'lucide-react';
import { ErrorState, Spinner } from '@/components/ui/States';
import { publicApi } from '@/services/publicApi';
import { errorMessage } from '@/services/api';
import { formatDate } from '@/services/constants';
import { NOTICE_CATEGORY_LABELS, NOTICE_CATEGORY_STYLES } from '@/services/noticeMeta';
import type { PublicNotice } from '@/types';

export default function NoticeDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [notice, setNotice] = useState<PublicNotice | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    publicApi
      .notice(id)
      .then((r) => setNotice(r.notice))
      .catch((e) => setError(errorMessage(e)));
  }, [id]);

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <Link href="/notices" className="inline-flex items-center gap-1.5 text-sm font-medium text-navy-700 hover:underline">
        <ArrowLeft className="h-4 w-4" aria-hidden /> All notices
      </Link>
      {error ? (
        <ErrorState message={error} />
      ) : !notice ? (
        <Spinner />
      ) : (
        <article className="mt-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className={`rounded-full px-2.5 py-0.5 font-semibold ring-1 ring-inset ${NOTICE_CATEGORY_STYLES[notice.category]}`}>
              {NOTICE_CATEGORY_LABELS[notice.category]}
            </span>
            <span className="inline-flex items-center gap-1 text-slate-500">
              <CalendarDays className="h-3.5 w-3.5" aria-hidden /> Published {formatDate(notice.publishedAt)}
            </span>
            {notice.expiresAt && <span className="text-slate-500">· Valid until {formatDate(notice.expiresAt)}</span>}
          </div>
          <h1 className="mt-3 text-2xl font-bold text-navy-900 sm:text-3xl">{notice.title}</h1>
          <div className="mt-2 h-1 w-14 rounded bg-rail-600" aria-hidden />
          <div className="mt-6 text-base leading-relaxed whitespace-pre-line text-slate-700">{notice.body}</div>
          {notice.linkUrl && (
            <a
              href={notice.linkUrl}
              {...(notice.linkUrl.startsWith('http') ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
              className="mt-6 inline-flex items-center gap-2 rounded-full bg-navy-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-navy-900"
            >
              Open link <ExternalLink className="h-4 w-4" aria-hidden />
            </a>
          )}
        </article>
      )}
    </div>
  );
}
