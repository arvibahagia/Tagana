import { redirect } from 'next/navigation';
import Link from 'next/link';
import { ShieldCheck, Radio, MapPin, Lock } from 'lucide-react';
import { getSession } from '@/lib/auth';
import { ROLE_HOME_PATHS } from '@/lib/format';
import LoginForm from '@/components/LoginForm';

export default async function LoginPage({
  searchParams,
}: {
  searchParams?: { next?: string };
}) {
  const session = await getSession();
  if (session) {
    redirect(ROLE_HOME_PATHS[session.role]);
  }

  return (
    <div className="min-h-screen bg-canvas flex flex-col lg:grid lg:grid-cols-12">
      {/* Desktop Left Tactical Identity Panel */}
      <aside className="hidden lg:flex lg:col-span-6 bg-navy text-white flex-col justify-between p-12 border-r-2 border-gold">
        <Link href="/" className="flex items-center gap-3 w-fit">
          <div className="w-10 h-10 bg-rescue border border-gold/70 flex items-center justify-center">
            <ShieldCheck className="w-5 h-5 text-white" />
          </div>
          <div className="leading-tight">
            <p className="text-base font-bold tracking-tight">TAGANA KOTA BANDUNG</p>
            <p className="text-xs text-slate-300">Dinas Sosial Kota Bandung</p>
          </div>
        </Link>

        <div className="space-y-6 max-w-lg">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-navy-700 border border-gold/50 text-gold-light text-xs font-mono tracking-wider">
            <Radio className="w-3.5 h-3.5 text-safety" />
            <span>AKSES INTERNAL TERBATAS</span>
          </div>
          <h1 className="text-3xl xl:text-4xl font-bold leading-tight">
            Gerbang Autentikasi
            <span className="block text-gold-light mt-1">
              Portal Komando & Administrasi
            </span>
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            Satu akses aman untuk lima peran operasional: Admin Utama, Admin Bendahara, Admin
            Logistik, Admin Laporan Anggota, dan Anggota TAGANA di seluruh 30 kecamatan Kota
            Bandung.
          </p>

          <div className="grid grid-cols-2 gap-4 pt-2 text-xs">
            <div className="border border-slate-700 bg-navy-900 p-3.5 space-y-1">
              <div className="flex items-center gap-1.5 text-gold-light font-mono font-semibold">
                <Lock className="w-3.5 h-3.5" />
                <span>KEAMANAN</span>
              </div>
              <p className="text-slate-300">
                Sesi HTTP-only cookie, rate-limiting percobaan login, dan verifikasi RBAC sisi server.
              </p>
            </div>
            <div className="border border-slate-700 bg-navy-900 p-3.5 space-y-1">
              <div className="flex items-center gap-1.5 text-gold-light font-mono font-semibold">
                <MapPin className="w-3.5 h-3.5" />
                <span>KOORDINAT MAKO</span>
              </div>
              <p className="text-slate-300 font-mono tabular-nums">
                -6.917500, 107.619100
                <span className="block text-slate-400 font-sans mt-0.5">WIB (Asia/Jakarta)</span>
              </p>
            </div>
          </div>
        </div>

        <p className="text-xs text-slate-400 font-mono">
          TAGANA — DINAS SOSIAL KOTA BANDUNG &bull; NON-PUBLIK
        </p>
      </aside>

      {/* Mobile Header + Centered Login Form */}
      <main className="flex-1 lg:col-span-6 flex flex-col">
        <div className="lg:hidden bg-navy text-white border-b-2 border-gold px-4 h-14 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="w-8 h-8 bg-rescue border border-gold/70 flex items-center justify-center">
              <ShieldCheck className="w-4 h-4 text-white" />
            </div>
            <div className="leading-tight">
              <p className="text-sm font-bold">TAGANA KOTA BANDUNG</p>
              <p className="text-[10px] text-slate-300">Portal Internal</p>
            </div>
          </Link>
        </div>

        <div className="flex-1 flex items-center justify-center p-4 sm:p-8">
          <LoginForm nextPath={searchParams?.next} />
        </div>
      </main>
    </div>
  );
}
