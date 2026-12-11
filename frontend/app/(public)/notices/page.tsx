import type { Metadata } from 'next';
import { PageBanner } from '@/components/layout/PageBanner';
import { NoticeList } from './NoticeList';

export const metadata: Metadata = { title: 'Notices & news' };

export default function NoticesPage() {
  return (
    <>
      <PageBanner crumb="Notices" title="Notices & news" description="Announcements, circulars, news and events from SCoRWWO and the Vijayawada Division." />
      <NoticeList />
    </>
  );
}
