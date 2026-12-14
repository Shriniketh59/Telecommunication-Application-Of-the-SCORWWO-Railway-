import type { Metadata, Viewport } from 'next';
import { Plus_Jakarta_Sans, Poppins } from 'next/font/google';
import { ToastProvider } from '@/components/ui/Toast';
import { ThemePicker } from '@/components/ui/ThemePicker';
import { PwaSetup } from '@/components/layout/PwaSetup';
import { themeInitScript } from '@/components/layout/initScripts';
import './globals.css';

const jakarta = Plus_Jakarta_Sans({ subsets: ['latin'], weight: ['400', '500', '600', '700', '800'], variable: '--font-jakarta', display: 'swap' });
const poppins = Poppins({ subsets: ['latin'], weight: ['500', '600', '700'], variable: '--font-poppins', display: 'swap' });

export const metadata: Metadata = {
  title: { default: 'Railway Landline Directory', template: '%s · Railway Landline Directory' },
  description: 'Search railway office landline numbers, register landline complaints and track their status.',
  manifest: '/manifest.webmanifest',
  icons: { icon: '/icons/icon-192.png', apple: '/icons/icon-180.png' },
  appleWebApp: { capable: true, title: 'Rly Landlines', statusBarStyle: 'default' },
};

export const viewport: Viewport = { themeColor: '#10264b' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${jakarta.variable} ${poppins.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-screen">
        <ToastProvider>{children}</ToastProvider>
        <ThemePicker />
        <PwaSetup />
      </body>
    </html>
  );
}
