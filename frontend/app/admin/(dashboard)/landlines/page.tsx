import { LandlineManager } from './LandlineManager';

export default async function LandlinesPage({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  const { status, q } = await searchParams;
  return <LandlineManager initialQuery={(q ?? '').slice(0, 100)} initialStatus={status === 'ACTIVE' || status === 'INACTIVE' ? status : ''} />;
}
