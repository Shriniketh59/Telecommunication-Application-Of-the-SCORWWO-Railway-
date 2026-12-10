import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, Lock } from 'lucide-react';
import { BrandLogos } from '@/components/layout/Brand';
import { LoginForm } from './LoginForm';

export const metadata: Metadata = { title: 'Admin sign in', robots: { index: false } };

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; expired?: string; loggedOut?: string }>;
}) {
  const sp = await searchParams;
  // Only allow redirects back into the admin area (no open redirects).
  const next = sp.next && sp.next.startsWith('/admin') && !sp.next.startsWith('//') ? sp.next : '/admin';
  const notice = sp.expired ? 'Your session has expired. Please sign in again.' : sp.loggedOut ? 'You have been signed out.' : '';

  return (
    <main id="main" className="train-bg-soft flex min-h-screen flex-col px-4">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-12">
        <div className="overflow-hidden rounded-2xl bg-white shadow-2xl">
          <div className="flex flex-col items-center border-b border-slate-100 bg-slate-50 px-6 pt-7 pb-5 text-center">
            <BrandLogos size={64} />
            <p className="mt-3 text-base font-bold text-navy-900">Railway Landline Directory</p>
            <p className="text-xs text-slate-500">South Coast Railway · Vijayawada Division</p>
          </div>
          <div className="rail-band" aria-hidden />
          <div className="p-6 sm:p-8">
            <h1 className="flex items-center gap-2 text-lg font-bold text-navy-900">
              <Lock className="h-4 w-4 text-rail-600" aria-hidden /> Administrator sign in
            </h1>
            <p className="mt-1 text-sm text-slate-500">Authorised railway staff only. All activity is logged.</p>
            {notice && (
              <p className="mt-4 rounded-lg bg-navy-50 px-3 py-2 text-sm text-navy-900" role="status">
                {notice}
              </p>
            )}
            <LoginForm next={next} />
          </div>
        </div>
        <Link href="/" className="mt-6 inline-flex items-center justify-center gap-1.5 text-sm text-navy-100 hover:text-white">
          <ArrowLeft className="h-4 w-4" aria-hidden /> Back to public directory
        </Link>
      </div>
    </main>
  );
}
