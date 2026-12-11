import { PublicFooter, PublicHeader } from '@/components/layout/PublicHeader';
import { MainNav } from '@/components/layout/MainNav';
import { AnnouncementTicker } from '@/components/layout/AnnouncementTicker';

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <PublicHeader />
      <div className="sticky top-0 z-30 shadow-md">
        <MainNav />
      </div>
      <AnnouncementTicker />
      <main id="main" className="flex-1">
        {children}
      </main>
      <PublicFooter />
    </div>
  );
}
