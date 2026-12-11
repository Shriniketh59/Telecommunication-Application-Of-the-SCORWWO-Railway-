import type { Metadata } from 'next';
import { SearchResults } from './SearchResults';

export const metadata: Metadata = { title: 'Search results' };

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  const { q = '', page = '1' } = await searchParams;
  const pageNum = Math.max(1, Number.parseInt(page, 10) || 1);
  return <SearchResults q={q.slice(0, 60)} page={pageNum} />;
}
