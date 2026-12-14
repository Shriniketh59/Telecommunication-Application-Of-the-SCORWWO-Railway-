import type { Metadata } from 'next';
import { PageBanner } from '@/components/layout/PageBanner';
import { SavedNumbers } from './SavedNumbers';

export const metadata: Metadata = { title: 'My saved numbers' };

export default function SavedPage() {
  return (
    <>
      <PageBanner
        crumb="My Numbers"
        title="My saved numbers"
        description="Numbers you starred are kept on this device only — no sign-in needed. They work offline once the app is installed."
      />
      <SavedNumbers />
    </>
  );
}
