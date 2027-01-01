import { useState } from 'preact/hooks';
import { ShieldCheck, Radio, MapPin, Lock, ArrowLeft, AlertCircle, Eye, EyeOff, Loader2 } from 'lucide-preact';
import { Link, navigate } from '@/lib/router';
import type { AuthUser } from '@/components/DashboardShell';

export default function LoginPage({ onLoggedIn }: { onLoggedIn: (u: AuthUser, redirectTo: string) => void }) {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: Event) {
    e.preventDefault();
    setError(null);
    if (!identifier.trim() || !password) {
      setError('Masukkan NIAT atau Email beserta kata sandi Anda.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: identifier.trim(), password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Kredensial tidak valid.');
        return;
      }
      onLoggedIn(data.user, data.redirectTo || '/dashboard');
      navigate(data.redirectTo || '/dashboard', true);
    } catch {
      setError('Terjadi gangguan koneksi ke server.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div class="min-h-screen bg-canvas flex flex-col lg:grid lg:grid-cols-12">
      <aside class="hidden lg:flex lg:col-span-6 bg-navy text-white flex-col justify-between p-12 border-r-2 border-gold">
        <Link href="/" class="flex items-center gap-3 w-fit">
          <div class="w-10 h-10 bg-rescue border border-gold/70 flex items-center justify-center">
            <ShieldCheck class="w-5 h-5 text-white" />
          </div>
          <div class="leading-tight">
            <p class="text-base font-bold tracking-tight">TAGANA KOTA BANDUNG</p>
            <p class="text-xs text-slate-300">Dinas Sosial Kota Bandung</p>
          </div>
        </Link>

        <div class="space-y-6 max-w-lg">
          <div class="inline-flex items-center gap-2 px-3 py-1 bg-navy-700 border border-gold/50 text-gold-light text-xs font-mono tracking-wider">
            <Radio class="w-3.5 h-3.5 text-safety" />
            <span>AKSES INTERNAL TERBATAS</span>
          </div>
          <h1 class="text-3xl xl:text-4xl font-bold leading-tight">
            Gerbang Autentikasi
            <span class="block text-gold-light mt-1">Portal Komando &amp; Administrasi</span>
          </h1>
          <p class="text-sm text-slate-300 leading-relaxed">
            Satu akses aman berbasis Hono + SQLite untuk lima peran operasional TAGANA Kota Bandung.
          </p>

          <div class="grid grid-cols-2 gap-4 pt-2 text-xs">
            <div class="border border-slate-700 bg-navy-900 p-3.5 space-y-1">
              <div class="flex items-center gap-1.5 text-gold-light font-mono font-semibold">
                <Lock class="w-3.5 h-3.5" />
                <span>KEAMANAN</span>
              </div>
              <p class="text-slate-300">
                HTTP-only cookie, JWT, bcrypt, rate-limiting, dan verifikasi RBAC sisi server.
              </p>
            </div>
            <div class="border border-slate-700 bg-navy-900 p-3.5 space-y-1">
              <div class="flex items-center gap-1.5 text-gold-light font-mono font-semibold">
                <MapPin class="w-3.5 h-3.5" />
                <span>KOORDINAT MAKO</span>
              </div>
              <p class="text-slate-300 font-mono tabular-nums">-6.917500, 107.619100</p>
            </div>
          </div>
        </div>

        <p class="text-xs text-slate-400 font-mono">
          TAGANA — DINAS SOSIAL KOTA BANDUNG &bull; NON-PUBLIK
        </p>
      </aside>

      <main class="flex-1 lg:col-span-6 flex flex-col">
        <div class="lg:hidden bg-navy text-white border-b-2 border-gold px-4 h-14 flex items-center justify-between">
          <Link href="/" class="flex items-center gap-2.5">
            <div class="w-8 h-8 bg-rescue border border-gold/70 flex items-center justify-center">
              <ShieldCheck class="w-4 h-4 text-white" />
            </div>
            <span class="text-sm font-bold">TAGANA KOTA BANDUNG</span>
          </Link>
        </div>

        <div class="flex-1 flex items-center justify-center p-4 sm:p-8">
          <div class="w-full max-w-md bg-white border border-slate-200 border-t-2 border-t-gold p-6 sm:p-8">
            <div class="mb-6">
              <div class="flex items-center gap-2 text-xs font-mono font-semibold text-rescue tracking-wider uppercase mb-2">
                <Lock class="w-3.5 h-3.5" />
                <span>Autentikasi Personel</span>
              </div>
              <h2 class="text-xl font-bold text-navy">Masuk Portal Anggota</h2>
              <p class="text-sm text-slate-600 mt-1">
                Gunakan Nomor Induk Anggota TAGANA (NIAT) atau email resmi internal.
              </p>
            </div>

            {error && (
              <div role="alert" class="mb-5 p-3 bg-red-50 border border-red-200 text-red-800 text-sm flex items-start gap-2.5">
                <AlertCircle class="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} class="space-y-4">
              <div>
                <label class="block text-xs font-semibold text-slate-700 uppercase tracking-wide mb-1.5">
                  NIAT atau Email Internal
                </label>
                <input
                  type="text"
                  required
                  value={identifier}
                  onInput={(e) => setIdentifier(e.currentTarget.value)}
                  placeholder="Contoh: 3273.01.0001 atau email"
                  class="w-full px-3.5 py-2.5 border border-slate-300 bg-white text-slate-900 text-sm font-mono focus:outline-none focus:border-rescue focus:ring-1 focus:ring-rescue"
                />
              </div>

              <div>
                <label class="block text-xs font-semibold text-slate-700 uppercase tracking-wide mb-1.5">
                  Kata Sandi
                </label>
                <div class="relative">
                  <input
                    {...(showPassword ? { type: 'text' as const } : { type: 'password' as const })}
                    required
                    value={password}
                    onInput={(e) => setPassword(e.currentTarget.value)}
                    placeholder="Masukkan kata sandi"
                    class="w-full px-3.5 py-2.5 pr-10 border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:border-rescue focus:ring-1 focus:ring-rescue"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    class="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800 p-1"
                  >
                    {showPassword ? <EyeOff class="w-4 h-4" /> : <Eye class="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                class="w-full inline-flex items-center justify-center gap-2 bg-navy hover:bg-navy-700 disabled:bg-slate-400 text-white font-semibold text-sm py-2.5 px-4 border border-gold/50 transition-colors"
              >
                {loading ? (
                  <>
                    <Loader2 class="w-4 h-4 animate-spin" />
                    <span>Memverifikasi...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck class="w-4 h-4 text-gold-light" />
                    <span>Masuk ke Workspace</span>
                  </>
                )}
              </button>
            </form>

            <div class="mt-6 pt-5 border-t border-slate-200 flex items-center justify-between text-xs">
              <Link href="/" class="inline-flex items-center gap-1.5 text-slate-600 hover:text-navy font-medium">
                <ArrowLeft class="w-3.5 h-3.5" />
                <span>Kembali ke Beranda</span>
              </Link>
              <span class="text-slate-400 font-mono">HONO &bull; SQLITE</span>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
