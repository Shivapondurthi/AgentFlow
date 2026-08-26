import Link from 'next/link';
import { useRouter } from 'next/router';
import { useEffect, useState } from 'react';
import {
  Activity,
  Bell,
  LayoutDashboard,
  LogOut,
  PlugZap,
  Settings,
  Workflow,
} from 'lucide-react';
import useAuthStore from '@/store/authStore';

const NAV_ITEMS = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/workflows', label: 'Workflows', icon: Workflow },
  { href: '/executions', label: 'Executions', icon: Activity },
  { href: '/integrations', label: 'Integrations', icon: PlugZap },
  { href: '/settings', label: 'Settings', icon: Settings },
];

export default function AppShell({ children }) {
  const router = useRouter();
  const { user, logout } = useAuthStore();
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    const closeOnEsc = (e) => e.key === 'Escape' && setDrawerOpen(false);
    window.addEventListener('keydown', closeOnEsc);
    return () => window.removeEventListener('keydown', closeOnEsc);
  }, []);

  const handleLogout = () => {
    logout();
    router.replace('/login');
  };

  return (
    <div className="flex min-h-screen">
      <aside className="hidden w-60 shrink-0 flex-col border-r border-slate-200 bg-white md:flex">
        <div className="flex h-14 items-center gap-2 border-b border-slate-200 px-5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-sm font-bold text-white">AF</span>
          <span className="text-base font-semibold">Agentflow</span>
        </div>
        <nav className="flex-1 space-y-1 p-3">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active = router.pathname === href || router.pathname.startsWith(`${href}/`);
            return (
              <Link
                key={href}
                href={href}
                className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
                  active ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Icon size={18} />
                {label}
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-slate-200 p-3">
          <button onClick={handleLogout} className="btn-secondary w-full">
            <LogOut size={16} /> Sign out
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-10 flex h-14 items-center justify-between border-b border-slate-200 bg-white px-4 md:px-6">
          <div className="md:hidden flex items-center gap-2 text-sm font-semibold">Agentflow</div>
          <div className="ml-auto flex items-center gap-3">
            <button
              onClick={() => setDrawerOpen((v) => !v)}
              className="relative rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              aria-label="Notifications"
            >
              <Bell size={18} />
            </button>
            <div className="text-right">
              <p className="text-sm font-medium leading-tight">{user?.name || 'Operator'}</p>
              <p className="text-xs text-slate-500">{user?.role || 'operator'}</p>
            </div>
          </div>
        </header>

        <main className="min-w-0 flex-1 p-4 md:p-6">{children}</main>
      </div>

      {drawerOpen && (
        <div className="fixed inset-0 z-20" onClick={() => setDrawerOpen(false)}>
          <div
            className="absolute right-0 top-0 h-full w-80 border-l border-slate-200 bg-white p-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">Notifications</h2>
            <p className="text-sm text-slate-400">No notifications yet. Execution alerts appear here.</p>
          </div>
        </div>
      )}
    </div>
  );
}
