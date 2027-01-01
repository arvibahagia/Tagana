'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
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
} from 'lucide-react';
import { ROLE_LABELS, type AppRole } from '@/lib/format';

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: AppRole[];
}

const NAV_ITEMS: NavItem[] = [
  {
    href: '/dashboard/command',
    label: 'Command Center',
    icon: LayoutDashboard,
    roles: ['ADMIN_UTAMA'],
  },
  {
    href: '/dashboard/keuangan',
    label: 'Keuangan & Pengerahan',
    icon: Wallet,
    roles: ['ADMIN_UTAMA', 'ADMIN_BENDAHARA'],
  },
  {
    href: '/dashboard/pengguna',
    label: 'Kelola Anggota',
    icon: Users,
    roles: ['ADMIN_UTAMA', 'ADMIN_BENDAHARA'],
  },
  {
    href: '/dashboard/logistik',
    label: 'Logistik Gudang',
    icon: Package,
    roles: ['ADMIN_UTAMA', 'ADMIN_LOGISTIK'],
  },
  {
    href: '/dashboard/laporan',
    label: 'Manajemen Laporan',
    icon: FileText,
    roles: ['ADMIN_UTAMA', 'ADMIN_LAPORAN'],
  },
  {
    href: '/dashboard/geofence',
    label: 'Zona Geofencing',
    icon: MapPin,
    roles: ['ADMIN_UTAMA'],
  },
  {
    href: '/dashboard/audit',
    label: 'Audit Log Sistem',
    icon: History,
    roles: ['ADMIN_UTAMA'],
  },
  {
    href: '/dashboard/anggota',
    label: 'Portal Anggota',
    icon: UserCheck,
    roles: ['ANGGOTA', 'ADMIN_UTAMA'],
  },
];

interface DashboardShellProps {
  user: {
    name: string;
    niat: string;
    email: string;
    role: AppRole;
    kecamatan: string;
  };
  children: React.ReactNode;
}

export default function DashboardShell({ user, children }: DashboardShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const visibleNav = NAV_ITEMS.filter((item) => item.roles.includes(user.role));

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } finally {
      router.push('/login');
      router.refresh();
    }
  }

  return (
    <div className="min-h-screen bg-canvas flex flex-col lg:flex-row">
      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-slate-900/50 z-40 lg:hidden no-print"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`no-print fixed lg:sticky top-0 left-0 z-50 h-screen w-64 bg-navy text-white flex flex-col border-r border-slate-800 transition-transform duration-200 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        {/* Brand */}
        <div className="h-16 px-4 border-b-2 border-gold flex items-center justify-between gap-2 shrink-0">
          <Link href="/" className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 bg-rescue border border-gold/70 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4 text-white" />
            </div>
            <div className="leading-tight min-w-0">
              <p className="text-sm font-bold tracking-tight truncate">TAGANA BANDUNG</p>
              <p className="text-[10px] text-gold-light font-mono truncate">PORTAL INTERNAL</p>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1.5 text-slate-300 hover:text-white"
            aria-label="Tutup menu navigasi"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* User Summary */}
        <div className="px-4 py-4 border-b border-slate-800 bg-navy-900/60">
          <p className="text-[10px] font-mono text-gold-light uppercase tracking-wider">
            {ROLE_LABELS[user.role]}
          </p>
          <p className="text-sm font-semibold text-white truncate mt-0.5">{user.name}</p>
          <p className="text-xs font-mono text-slate-400 tabular-nums mt-0.5">{user.niat}</p>
        </div>

        {/* Nav Links */}
        <nav className="flex-1 overflow-y-auto py-3 px-2.5 space-y-1">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-3 px-3 py-2.5 text-sm font-medium transition-colors border-l-2 ${
                  active
                    ? 'bg-navy-700 text-white border-gold'
                    : 'text-slate-300 hover:bg-navy-700/60 hover:text-white border-transparent'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-gold-light' : 'text-slate-400'}`} />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Logout */}
        <div className="p-3 border-t border-slate-800 shrink-0">
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-slate-200 bg-navy-900 hover:bg-red-950 hover:text-red-200 border border-slate-700 hover:border-red-800 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{loggingOut ? 'Mengeluarkan...' : 'Keluar Sesi'}</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Header */}
        <header className="no-print h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-700 hover:text-navy"
              aria-label="Buka menu navigasi"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <p className="text-xs font-mono text-slate-500 uppercase tracking-wider truncate">
                Dinas Sosial Kota Bandung
              </p>
              <p className="text-sm font-bold text-navy truncate">
                {ROLE_LABELS[user.role]}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="hidden sm:flex items-center gap-1.5 text-xs font-mono text-slate-600 bg-slate-100 border border-slate-200 px-2.5 py-1">
              <Clock className="w-3.5 h-3.5 text-rescue" />
              <span>WIB (Asia/Jakarta)</span>
            </div>
            <span className="px-2.5 py-1 bg-navy text-gold-light text-[11px] font-mono font-semibold border border-gold/50">
              {user.kecamatan}
            </span>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 p-4 sm:p-6 min-w-0">{children}</main>
      </div>
    </div>
  );
}
