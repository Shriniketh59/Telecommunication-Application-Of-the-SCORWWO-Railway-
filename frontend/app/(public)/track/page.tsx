import type { Metadata } from 'next';
import { PageBanner } from '@/components/layout/PageBanner';
import { TrackComplaint } from './TrackComplaint';

export const metadata: Metadata = { title: 'Track a complaint' };

export default async function TrackPage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const { id = '' } = await searchParams;
  return (
    <>
      <PageBanner
        crumb="Track complaint"
        title="Track your complaint"
        description="Enter your complaint ID and the mobile number used when registering. We will send a one-time password (OTP) to that number."
      />
      <div className="relative mx-auto -mt-12 max-w-3xl px-4 pb-12 sm:px-6">
        <TrackComplaint initialId={id.replace(/[^A-Za-z0-9-]/g, '').slice(0, 30)} />
      </div>
    </>
  );
}
