import { useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import {
  ShieldCheck,
  LayoutDashboard,
  Wallet,
  Users,
  Package,
  FileText,
  MapPin,
  History,
  UserCheck,
  LogOut,
  Menu,
  X,
  Clock,
} from 'lucide-preact';
import { Link, navigate, useLocation } from '@/lib/router';
import { ROLE_LABELS, type AppRole } from '@/lib/format';

interface NavItem {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  roles: AppRole[];
}

const NAV_ITEMS: NavItem[] = [
  { href: '/dashboard/command', label: 'Command Center', icon: LayoutDashboard, roles: ['ADMIN_UTAMA'] },
  { href: '/dashboard/keuangan', label: 'Keuangan & Pengerahan', icon: Wallet, roles: ['ADMIN_UTAMA', 'ADMIN_BENDAHARA'] },
  { href: '/dashboard/pengguna', label: 'Kelola Anggota', icon: Users, roles: ['ADMIN_UTAMA', 'ADMIN_BENDAHARA'] },
  { href: '/dashboard/logistik', label: 'Logistik Gudang', icon: Package, roles: ['ADMIN_UTAMA', 'ADMIN_LOGISTIK'] },
  { href: '/dashboard/laporan', label: 'Manajemen Laporan', icon: FileText, roles: ['ADMIN_UTAMA', 'ADMIN_LAPORAN'] },
  { href: '/dashboard/geofence', label: 'Zona Geofencing', icon: MapPin, roles: ['ADMIN_UTAMA'] },
  { href: '/dashboard/audit', label: 'Audit Log Sistem', icon: History, roles: ['ADMIN_UTAMA'] },
  { href: '/dashboard/anggota', label: 'Portal Anggota', icon: UserCheck, roles: ['ANGGOTA', 'ADMIN_UTAMA'] },
];

export interface AuthUser {
  id: string;
  name: string;
  niat: string;
  email: string;
  role: AppRole;
  kecamatan: string;
}

export default function DashboardShell({
  user,
  onLogout,
  children,
}: {
  user: AuthUser;
  onLogout: () => void;
  children: ComponentChildren;
}) {
  const pathname = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const visibleNav = NAV_ITEMS.filter((item) => item.roles.includes(user.role));

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } finally {
      onLogout();
      navigate('/login', true);
    }
  }

  return (
    <div class="min-h-screen bg-canvas flex flex-col lg:flex-row">
      {sidebarOpen && (
        <div
          class="fixed inset-0 bg-slate-900/50 z-40 lg:hidden no-print"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        class={`no-print fixed lg:sticky top-0 left-0 z-50 h-screen w-64 bg-navy text-white flex flex-col border-r border-slate-800 transition-transform duration-200 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div class="h-16 px-4 border-b-2 border-gold flex items-center justify-between gap-2 shrink-0">
          <Link href="/" class="flex items-center gap-2.5 min-w-0">
            <div class="w-8 h-8 bg-rescue border border-gold/70 flex items-center justify-center shrink-0">
              <ShieldCheck class="w-4 h-4 text-white" />
            </div>
            <div class="leading-tight min-w-0">
              <p class="text-sm font-bold tracking-tight truncate">TAGANA BANDUNG</p>
              <p class="text-[10px] text-gold-light font-mono truncate">PORTAL INTERNAL</p>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            class="lg:hidden p-1.5 text-slate-300 hover:text-white"
            aria-label="Tutup menu navigasi"
          >
            <X class="w-5 h-5" />
          </button>
        </div>

        <div class="px-4 py-4 border-b border-slate-800 bg-navy-900/60">
          <p class="text-[10px] font-mono text-gold-light uppercase tracking-wider">
            {ROLE_LABELS[user.role]}
          </p>
          <p class="text-sm font-semibold text-white truncate mt-0.5">{user.name}</p>
          <p class="text-xs font-mono text-slate-400 tabular-nums mt-0.5">{user.niat}</p>
        </div>

        <nav class="flex-1 overflow-y-auto py-3 px-2.5 space-y-1">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                class={`flex items-center gap-3 px-3 py-2.5 text-sm font-medium transition-colors border-l-2 ${
                  active
                    ? 'bg-navy-700 text-white border-gold'
                    : 'text-slate-300 hover:bg-navy-700/60 hover:text-white border-transparent'
                }`}
              >
                <Icon class={`w-4 h-4 shrink-0 ${active ? 'text-gold-light' : 'text-slate-400'}`} />
                <span class="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div class="p-3 border-t border-slate-800 shrink-0">
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            class="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-slate-200 bg-navy-900 hover:bg-red-950 hover:text-red-200 border border-slate-700 hover:border-red-800 transition-colors"
          >
            <LogOut class="w-3.5 h-3.5" />
            <span>{loggingOut ? 'Mengeluarkan...' : 'Keluar Sesi'}</span>
          </button>
        </div>
      </aside>

      <div class="flex-1 min-w-0 flex flex-col">
        <header class="no-print h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div class="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              class="lg:hidden p-2 -ml-2 text-slate-700 hover:text-navy"
              aria-label="Buka menu navigasi"
            >
              <Menu class="w-5 h-5" />
            </button>
            <div class="min-w-0">
              <p class="text-xs font-mono text-slate-500 uppercase tracking-wider truncate">
                Dinas Sosial Kota Bandung
              </p>
              <p class="text-sm font-bold text-navy truncate">{ROLE_LABELS[user.role]}</p>
            </div>
          </div>

          <div class="flex items-center gap-3 shrink-0">
            <div class="hidden sm:flex items-center gap-1.5 text-xs font-mono text-slate-600 bg-slate-100 border border-slate-200 px-2.5 py-1">
              <Clock class="w-3.5 h-3.5 text-rescue" />
              <span>WIB (Asia/Jakarta)</span>
            </div>
            <span class="px-2.5 py-1 bg-navy text-gold-light text-[11px] font-mono font-semibold border border-gold/50">
              {user.kecamatan}
            </span>
          </div>
        </header>

        <main class="flex-1 p-4 sm:p-6 min-w-0">{children}</main>
      </div>
    </div>
  );
}
