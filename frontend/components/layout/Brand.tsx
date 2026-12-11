/* eslint-disable @next/next/no-img-element */
import Link from 'next/link';

/** Indian Railways + SCoRWWO logos, each on a white disc with a ring so they stay visible on any background. */
export function BrandLogos({ size = 56, gap = 'gap-2.5' }: { size?: number; gap?: string }) {
  // Source images are pre-cropped to centred 512px circles, so both render at exactly the same size.
  const cls = 'block shrink-0 rounded-full bg-white object-cover shadow-md ring-2 ring-white';
  return (
    <span className={`flex shrink-0 items-center ${gap}`}>
      <img src="/images/indian-railways-logo.png" alt="Indian Railways logo" width={size} height={size} className={cls} style={{ width: size, height: size }} />
      <img src="/images/scorwwo-logo.png" alt="SCoRWWO Vijayawada Division logo" width={size} height={size} className={cls} style={{ width: size, height: size }} />
    </span>
  );
}

export function Brand({ dark = false, compact = false }: { dark?: boolean; compact?: boolean }) {
  return (
    <Link href="/" className="flex min-w-0 items-center gap-3 sm:gap-4" aria-label="Railway Landline Directory home">
      <BrandLogos size={compact ? 40 : 64} />
      <span className="min-w-0 leading-tight">
        <span className={`block text-[11px] font-semibold tracking-wider uppercase ${dark ? 'text-rail-100' : 'text-rail-600'}`}>
          South Coast Railway · Vijayawada Division
        </span>
        <span className={`font-display block truncate font-bold tracking-tight ${compact ? 'text-sm' : 'text-lg sm:text-2xl'} ${dark ? 'text-white' : 'text-navy-900'}`}>
          Railway Landline Directory
        </span>
        <span className={`hidden truncate text-xs sm:block ${dark ? 'text-navy-200' : 'text-slate-500'}`}>
          Landline search &amp; complaint management · SCoRWWO
        </span>
      </span>
    </Link>
  );
}
