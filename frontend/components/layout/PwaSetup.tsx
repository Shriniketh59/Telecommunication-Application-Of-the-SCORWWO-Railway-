'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Download, WifiOff, X } from 'lucide-react';

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

/** Registers the service worker, offers "Install app" and shows an offline notice. */
export function PwaSetup() {
  const pathname = usePathname();
  const [installEvt, setInstallEvt] = useState<InstallEvent | null>(null);
  const [offline, setOffline] = useState(false);
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
    setDismissed(localStorage.getItem('rly_install_dismissed') === '1');
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstallEvt(e as InstallEvent);
    };
    const net = () => setOffline(!navigator.onLine);
    net();
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('online', net);
    window.addEventListener('offline', net);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('online', net);
      window.removeEventListener('offline', net);
    };
  }, []);

  if (pathname.startsWith('/admin')) return null;

  return (
    <>
      {offline && (
        <div role="status" className="fixed inset-x-0 top-0 z-50 flex items-center justify-center gap-2 bg-amber-500 px-4 py-1.5 text-xs font-semibold text-amber-950">
          <WifiOff className="h-3.5 w-3.5" aria-hidden /> You are offline — showing saved data
        </div>
      )}
      {installEvt && !dismissed && (
        <div className="fixed bottom-4 left-4 z-40 flex max-w-xs items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-lg">
          <img src="/icons/icon-192.png" alt="" className="h-10 w-10 rounded-lg" />
          <div className="text-sm">
            <p className="font-semibold text-slate-900">Install the app</p>
            <p className="text-xs text-slate-600">Quick access and offline numbers.</p>
          </div>
          <button
            type="button"
            onClick={async () => {
              await installEvt.prompt();
              setInstallEvt(null);
            }}
            className="inline-flex items-center gap-1 rounded-full bg-navy-800 px-3 py-1.5 text-xs font-semibold text-white"
          >
            <Download className="h-3.5 w-3.5" aria-hidden /> Install
          </button>
          <button
            type="button"
            aria-label="Dismiss"
            onClick={() => {
              localStorage.setItem('rly_install_dismissed', '1');
              setDismissed(true);
            }}
            className="text-slate-400 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </>
  );
}
