import type { Metadata } from 'next';
import { PageBanner } from '@/components/layout/PageBanner';
import { TrackComplaint } from './TrackComplaint';

export const metadata: Metadata = { title: 'Track a complaint' };

export default async function TrackPage({ searchParams }: { searchParams: Promise<{ landline?: string }> }) {
  const { landline = '' } = await searchParams;
  return (
    <>
      <PageBanner
        crumb="Track complaint"
        title="Track your complaint"
        description="Enter the landline number and the mobile number you used when registering the complaint."
      />
      <div className="relative mx-auto -mt-12 max-w-3xl px-4 pb-12 sm:px-6">
        <TrackComplaint initialLandline={String(landline).replace(/[^0-9-]/g, '').slice(0, 20)} />
      </div>
    </>
  );
}
