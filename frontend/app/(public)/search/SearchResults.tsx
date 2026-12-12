'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { PhoneOff } from 'lucide-react';
import { SearchBar } from '@/components/search/SearchBar';
import { LandlineCard } from '@/components/search/LandlineCard';
import { EmptyState, ErrorState, SkeletonRows } from '@/components/ui/States';
import { Pagination } from '@/components/ui/Pagination';
import { publicApi } from '@/services/publicApi';
import { ApiError, errorMessage } from '@/services/api';
import type { Outage, SearchResponse } from '@/types';

const PAGE_SIZE = 10;

export function SearchResults({ q, page }: { q: string; page: number }) {
  const router = useRouter();
  const [data, setData] = useState<SearchResponse | null>(null);
  const [error, setError] = useState<{ message: string; invalid: boolean } | null>(null);
  const [loading, setLoading] = useState(Boolean(q));
  const [outages, setOutages] = useState<Outage[]>([]);
  useEffect(() => {
    publicApi.outages().then((r) => setOutages(r.items)).catch(() => {});
  }, []);

  const load = useCallback(
    (signal?: AbortSignal) => {
      if (!q) return;
      setLoading(true);
      setError(null);
      publicApi
        .search(q, page, PAGE_SIZE, signal)
        .then(setData)
        .catch((err) => {
          if ((err as Error).name === 'AbortError') return;
          setData(null);
          setError({ message: errorMessage(err), invalid: err instanceof ApiError && err.status === 400 });
        })
        .finally(() => !signal?.aborted && setLoading(false));
    },
    [q, page],
  );

  useEffect(() => {
    const ctrl = new AbortController();
    load(ctrl.signal);
    return () => ctrl.abort();
  }, [load]);

  return (
    <>
    <section className="train-bg">
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <p className="mb-3 text-center text-sm font-medium text-navy-100">Search the railway landline directory</p>
        <SearchBar initialQuery={q} size="md" />
      </div>
    </section>
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <section aria-live="polite" aria-busy={loading}>
        {!q ? (
          <EmptyState title="Search the directory" description="Enter a full or partial landline number above." />
        ) : loading ? (
          <SkeletonRows rows={3} />
        ) : error ? (
          error.invalid ? (
            <EmptyState title="Check the number" description={error.message} icon={<PhoneOff className="h-6 w-6" />} />
          ) : (
            <ErrorState message={error.message} onRetry={() => load()} />
          )
        ) : data && data.total === 0 ? (
          <EmptyState
            title="No landline found"
            description={
              <>
                No public record matches <span className="font-mono font-semibold">{data.normalizedQuery}</span>. Check the number, or try fewer
                digits for a partial search.
              </>
            }
            icon={<PhoneOff className="h-6 w-6" />}
            action={
              <Link href="/complaint" className="text-sm font-medium text-navy-700 hover:underline">
                Need to report a problem? Register a complaint
              </Link>
            }
          />
        ) : data ? (
          <>
            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
              <h1 className="text-lg font-semibold text-navy-900">
                {data.total} result{data.total === 1 ? '' : 's'} for <span className="font-mono">{data.normalizedQuery}</span>
              </h1>
              <p className="text-xs text-slate-500">
                {data.exactMatch ? 'Exact match found · ' : data.results[0]?.matchType === 'name' ? 'Matches by office or department name · ' : 'Partial number matches · '}
                {data.tookMs} ms
              </p>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              {data.results.map((r) => (
                <LandlineCard key={r.landlineNumber} item={r} outages={outages} />
              ))}
            </div>
            {data.totalPages > 1 && (
              <div className="mt-6 rounded-xl border border-slate-200 bg-white">
                <Pagination
                  page={data.page}
                  totalPages={data.totalPages}
                  total={data.total}
                  pageSize={data.pageSize}
                  onChange={(p) => router.push(`/search?q=${encodeURIComponent(q)}&page=${p}`)}
                />
              </div>
            )}
          </>
        ) : null}
      </section>
    </div>
    </>
  );
}
