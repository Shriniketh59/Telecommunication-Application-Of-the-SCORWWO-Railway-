import type { Metadata } from 'next';
import { PageBanner } from '@/components/layout/PageBanner';
import { ComplaintForm } from './ComplaintForm';

export const metadata: Metadata = { title: 'Register a complaint' };

export default async function ComplaintPage({ searchParams }: { searchParams: Promise<{ landline?: string }> }) {
  const { landline = '' } = await searchParams;
  return (
    <>
      <PageBanner
        crumb="Register complaint"
        title="Register a landline complaint"
        description="No account needed. Track progress any time with the landline number and your mobile number."
      />
      <div className="relative mx-auto -mt-12 max-w-3xl px-4 pb-12 sm:px-6">
        <ComplaintForm initialLandline={landline.replace(/[^\d\s\-()+]/g, '').slice(0, 20)} />
      </div>
    </>
  );
}
