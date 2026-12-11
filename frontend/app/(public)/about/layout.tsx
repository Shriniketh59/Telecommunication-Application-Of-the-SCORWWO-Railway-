import { PageBanner } from '@/components/layout/PageBanner';
import { AboutNav } from '@/components/about/AboutNav';

export default function AboutLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <PageBanner
        crumb="About Us"
        title="About Us"
        description="South Coast Railway, the Vijayawada Division, SCoRWWO and this landline directory."
      />
      <AboutNav />
      {children}
    </>
  );
}
