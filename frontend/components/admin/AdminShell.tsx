'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Zap, Wrench, Repeat2, ShieldAlert, BarChart3, MessageSquareText, Search, UsersRound, Bell, ClipboardList, Globe, LayoutDashboard, LogOut, Megaphone, Menu, Phone, UserRound, Users, X } from 'lucide-react';
import { BrandLogos } from '@/components/layout/Brand';
import { useAdminSession } from '@/hooks/useAdminSession';
import { adminApi } from '@/services/adminApi';
import { formatDateTime, humanize } from '@/services/constants';
import { Spinner } from '@/components/ui/States';
import { useToast } from '@/components/ui/Toast';
import { useLiveRefresh } from '@/hooks/useLiveRefresh';
import { pollWhileVisible } from '@/services/poll';
import { QuickSearch } from './QuickSearch';
import type { AdminNotification } from '@/types';

type Role = 'SUPER_ADMIN' | 'ADMIN' | 'STAFF' | 'VIEWER';
const ALL: Role[] = ['SUPER_ADMIN', 'ADMIN', 'STAFF', 'VIEWER'];
const NAV: { href: string; label: string; icon: typeof Phone; exact?: boolean; roles: Role[] }[] = [
  { href: '/admin', label: 'Dashboard', icon: LayoutDashboard, exact: true, roles: ALL },
  { href: '/admin/complaints', label: 'Complaints', icon: ClipboardList, roles: ALL },
  { href: '/admin/jobs', label: 'My field jobs', icon: Wrench, roles: ['SUPER_ADMIN', 'ADMIN', 'STAFF'] },
  { href: '/admin/repeat-faults', label: 'Repeat faults', icon: Repeat2, roles: ALL },
  { href: '/admin/landlines', label: 'Landlines', icon: Phone, roles: ALL },
  { href: '/admin/outages', label: 'Outages', icon: Zap, roles: ALL },
  { href: '/admin/notices', label: 'Notices & news', icon: Megaphone, roles: ['SUPER_ADMIN', 'ADMIN'] },
  { href: '/admin/reports', label: 'Reports', icon: BarChart3, roles: ['SUPER_ADMIN', 'ADMIN', 'VIEWER'] },
  { href: '/admin/team', label: 'Team workload', icon: UsersRound, roles: ['SUPER_ADMIN', 'ADMIN', 'VIEWER'] },
  { href: '/admin/templates', label: 'Saved replies', icon: MessageSquareText, roles: ['SUPER_ADMIN', 'ADMIN', 'STAFF'] },
  { href: '/admin/data-quality', label: 'Data checks', icon: ShieldAlert, roles: ['SUPER_ADMIN', 'ADMIN', 'VIEWER'] },
  { href: '/admin/users', label: 'Users', icon: Users, roles: ['SUPER_ADMIN'] },
  { href: '/admin/profile', label: 'My profile', icon: UserRound, roles: ALL },
];

const LIVE_TYPES = ['complaint.created', 'complaint.updated', 'complaint.escalated', 'complaint.message', 'outage.changed'];

/** Opens the server-sent event stream and re-broadcasts events inside the page. */
function useLiveStream(enabled: boolean) {
  const toast = useToast();
  const [connected, setConnected] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    const es = new EventSource('/api/admin/events');
    es.onopen = () => setConnected(true);
    es.onerror = () => setConnected(false);
    for (const type of LIVE_TYPES) {
      es.addEventListener(type, (msg) => {
        const data = JSON.parse((msg as MessageEvent).data);
        window.dispatchEvent(new CustomEvent('rly-live', { detail: { type, data } }));
        if (type === 'complaint.created') toast.info(`New complaint ${data.complaintNumber} for line ${data.landlineNumber}`);
        if (type === 'complaint.message' && data.from === 'CITIZEN') toast.info(`New citizen message on ${data.complaintNumber}`);
        if (type === 'complaint.escalated') toast.error(`${data.count} complaint(s) just went past their deadline`);
      });
    }
    return () => es.close();
    // toast is stable enough for this purpose
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled]);
  return connected;
}

export function AdminShell({ children }: { children: ReactNode }) {
  const { admin, loading, logout } = useAdminSession();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const live = useLiveStream(Boolean(admin && !admin.mustChangePassword));
  const [paletteOpen, setPaletteOpen] = useState(false);

  // Ctrl+K / ⌘+K opens quick search anywhere in the admin console
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((o) => !o);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => setMobileOpen(false), [pathname]);

  if (loading || !admin) return <Spinner label="Checking session…" className="min-h-screen" />;

  const nav = admin.mustChangePassword ? NAV.filter((n) => n.href === '/admin/profile') : NAV.filter((n) => n.roles.includes(admin.role));
  const isActive = (href: string, exact?: boolean) => (exact ? pathname === href : pathname.startsWith(href));

  const sidebar = (
    <nav className="flex flex-1 flex-col gap-1 px-3 py-4" aria-label="Admin">
      {nav.map(({ href, label, icon: Icon, exact }) => (
        <Link
          key={href}
          href={href}
          aria-current={isActive(href, exact) ? 'page' : undefined}
          className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium ${
            isActive(href, exact) ? 'border-l-4 border-rail-500 bg-white/15 pl-2 text-white' : 'text-navy-100 hover:bg-white/10 hover:text-white'
          }`}
        >
          <Icon className="h-4 w-4" aria-hidden /> {label}
        </Link>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen lg:flex">
      {!admin.mustChangePassword && (
        <QuickSearch open={paletteOpen} onClose={() => setPaletteOpen(false)} pages={nav.map((n) => ({ href: n.href, label: n.label }))} />
      )}
      {/* Desktop sidebar */}
      <aside className="hidden w-60 shrink-0 flex-col bg-navy-900 lg:flex">
        <Brand />
        {sidebar}
        <Link href="/" className="mx-3 mb-2 flex items-center gap-2 rounded-lg px-3 py-2 text-xs text-navy-200 hover:bg-white/10 hover:text-white">
          <Globe className="h-4 w-4" aria-hidden /> View public site
        </Link>
        <p className="px-6 pb-4 text-xs text-navy-400">Secure admin console</p>
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
          <div className="absolute inset-0 bg-navy-950/50" onClick={() => setMobileOpen(false)} />
          <aside className="relative flex h-full w-64 flex-col bg-navy-900">
            <div className="flex items-center justify-between pr-3">
              <Brand />
              <button onClick={() => setMobileOpen(false)} className="rounded p-1 text-navy-100 hover:bg-white/10" aria-label="Close menu">
                <X className="h-5 w-5" />
              </button>
            </div>
            {sidebar}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 sm:px-6">
          <button onClick={() => setMobileOpen(true)} className="rounded-md p-2 text-slate-600 hover:bg-slate-100 lg:hidden" aria-label="Open menu">
            <Menu className="h-5 w-5" />
          </button>
          {admin.mustChangePassword ? (
            <div className="hidden lg:block" />
          ) : (
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="hidden h-9 w-72 items-center gap-2 rounded-lg border border-slate-300 bg-slate-50 px-3 text-sm text-slate-500 hover:bg-white sm:flex"
            >
              <Search className="h-4 w-4" aria-hidden /> Search complaints, lines…
              <kbd className="ml-auto rounded border border-slate-300 bg-white px-1.5 text-[10px] font-semibold text-slate-500">Ctrl K</kbd>
            </button>
          )}
          <div className="flex items-center gap-2 sm:gap-4">
            <span
              className={`hidden items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold sm:inline-flex ${live ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}
              title={live ? 'Receiving live updates' : 'Reconnecting…'}
            >
              <span className={`h-2 w-2 rounded-full ${live ? 'animate-pulse bg-emerald-500' : 'bg-slate-400'}`} aria-hidden />
              {live ? 'Live' : 'Offline'}
            </span>
            <Notifications />
            <div className="hidden text-right sm:block">
              <p className="text-sm font-medium text-slate-900">{admin.username}</p>
              <p className="text-xs text-slate-500">{humanize(admin.role)}</p>
            </div>
            <button
              onClick={logout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50"
            >
              <LogOut className="h-4 w-4" aria-hidden /> <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </header>
        <main id="main" className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}

function Brand() {
  return (
    <Link href="/admin" className="flex h-20 items-center gap-2.5 border-b border-white/10 px-4 text-white">
      <BrandLogos size={36} />
      <span className="text-sm leading-tight font-semibold">
        Landline Directory
        <span className="block text-xs font-normal text-navy-200">SCoR · Vijayawada</span>
      </span>
    </Link>
  );
}

function Notifications() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<AdminNotification[]>([]);
  const [unread, setUnread] = useState(0);
  const ref = useRef<HTMLDivElement>(null);

  const load = useCallback(() => {
    adminApi
      .notifications()
      .then((r) => {
        setItems(r.items);
        setUnread(r.unreadCount);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    load();
    // New notices arrive on the live stream; this is only a backup.
    return pollWhileVisible(load, 5 * 60_000);
  }, [load]);
  useLiveRefresh(load, ['complaint.created', 'complaint.escalated', 'complaint.message']);

  useEffect(() => {
    const onClick = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const markRead = async () => {
    await adminApi.markNotificationsRead().catch(() => {});
    load();
  };

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        className="relative rounded-lg p-2 text-slate-600 hover:bg-slate-100"
        aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}
        aria-expanded={open}
      >
        <Bell className="h-5 w-5" />
        {unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-semibold text-white">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 z-40 mt-2 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5">
            <p className="text-sm font-semibold text-navy-900">Notifications</p>
            {unread > 0 && (
              <button onClick={markRead} className="text-xs font-medium text-navy-700 hover:underline">
                Mark all read
              </button>
            )}
          </div>
          <ul className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
            {items.length === 0 && <li className="px-4 py-6 text-center text-sm text-slate-500">No notifications yet</li>}
            {items.map((n) => (
              <li key={n.id} className={n.isRead ? '' : 'bg-navy-50/60'}>
                <Link href={n.complaint ? `/admin/complaints/${n.complaint.id}` : '/admin/complaints'} onClick={() => setOpen(false)} className="block px-4 py-3 hover:bg-slate-50">
                  <p className="text-sm font-medium text-slate-900">{n.title}</p>
                  <p className="text-xs text-slate-600">{n.message}</p>
                  <p className="mt-1 text-[11px] text-slate-400">{formatDateTime(n.createdAt)}</p>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
