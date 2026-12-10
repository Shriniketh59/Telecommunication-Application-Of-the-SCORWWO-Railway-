import { LandlineManager } from './LandlineManager';

export default async function LandlinesPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;
  return <LandlineManager initialStatus={status === 'ACTIVE' || status === 'INACTIVE' ? status : ''} />;
}
