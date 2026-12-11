import type { Metadata } from 'next';
import { PageBanner } from '@/components/layout/PageBanner';
import { DirectoryBrowser } from './DirectoryBrowser';

export const metadata: Metadata = { title: 'Browse directory' };

export default async function DirectoryPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; focus?: string; division?: string }>;
}) {
  const sp = await searchParams;
  return (
    <>
      <PageBanner
        crumb="Directory"
        title="Browse the landline directory"
        description="All public railway office landlines, grouped by division and department. Switch to the map to see where each office is, or download the directory as a PDF."
      />
      <DirectoryBrowser
        initialView={sp.view === 'map' ? 'map' : 'list'}
        focus={sp.focus?.replace(/\D/g, '').slice(0, 15) || null}
        initialDivision={sp.division?.slice(0, 120) ?? ''}
      />
    </>
  );
}
