import { useEffect, useState } from 'preact/hooks';
import { navigate, useLocation } from '@/lib/router';
import { ROLE_HOME_PATHS } from '@/lib/format';
import DashboardShell, { type AuthUser } from '@/components/DashboardShell';
import HomePage from '@/pages/HomePage';
import LoginPage from '@/pages/LoginPage';
import CommandCenterPage from '@/pages/CommandCenterPage';
import KeuanganPage from '@/pages/KeuanganPage';
import PenggunaPage from '@/pages/PenggunaPage';
import LogistikPage from '@/pages/LogistikPage';
import LaporanPage from '@/pages/LaporanPage';
import GeofencePage from '@/pages/GeofencePage';
import AuditLogPage from '@/pages/AuditLogPage';
import AnggotaPortalPage from '@/pages/AnggotaPortalPage';

export default function App() {
  const path = useLocation();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    fetch('/api/auth/me', { cache: 'no-store' })
      .then(async (res) => {
        if (res.ok) {
          const data = await res.json();
          setUser(data.user);
        } else {
          setUser(null);
        }
      })
      .catch(() => setUser(null))
      .finally(() => setChecked(true));
  }, []);

  // Redirect guards for /dashboard/* and /login
  useEffect(() => {
    if (!checked) return;

    if (path.startsWith('/dashboard') && !user) {
      navigate('/login', true);
      return;
    }

    if (user && (path === '/login' || path === '/dashboard' || path === '/dashboard/')) {
      navigate(ROLE_HOME_PATHS[user.role], true);
      return;
    }
  }, [checked, path, user]);

  if (path === '/') return <HomePage />;

  if (!checked && path.startsWith('/dashboard')) {
    return (
      <div class="min-h-screen bg-canvas flex items-center justify-center text-sm font-mono text-slate-600">
        Memuat sesi TAGANA Kota Bandung...
      </div>
    );
  }

  if (path === '/login') {
    return <LoginPage onLoggedIn={(u) => setUser(u)} />;
  }

  if (path.startsWith('/dashboard') && user) {
    let content = <AnggotaPortalPage />;
    if (path.startsWith('/dashboard/command')) {
      content = user.role === 'ADMIN_UTAMA' ? <CommandCenterPage /> : <AnggotaPortalPage />;
    } else if (path.startsWith('/dashboard/keuangan')) {
      content = <KeuanganPage />;
    } else if (path.startsWith('/dashboard/pengguna')) {
      content = <PenggunaPage />;
    } else if (path.startsWith('/dashboard/logistik')) {
      content = <LogistikPage />;
    } else if (path.startsWith('/dashboard/laporan')) {
      content = <LaporanPage />;
    } else if (path.startsWith('/dashboard/geofence')) {
      content = <GeofencePage />;
    } else if (path.startsWith('/dashboard/audit')) {
      content = <AuditLogPage />;
    } else if (path.startsWith('/dashboard/anggota')) {
      content = <AnggotaPortalPage />;
    }

    return (
      <DashboardShell user={user} onLogout={() => setUser(null)}>
        {content}
      </DashboardShell>
    );
  }

  return <HomePage />;
}
