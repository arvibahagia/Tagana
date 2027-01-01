'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ShieldCheck, Lock, ArrowLeft, AlertCircle, Eye, EyeOff, Loader2 } from 'lucide-react';

export default function LoginForm({ nextPath }: { nextPath?: string }) {
  const router = useRouter();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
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
        body: JSON.stringify({
          identifier: identifier.trim(),
          password,
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setError(data.error || 'Kredensial tidak valid. Periksa kembali NIAT/Email dan kata sandi.');
        return;
      }

      const target =
        nextPath && nextPath.startsWith('/dashboard') ? nextPath : data.redirectTo || '/dashboard';
      router.push(target);
      router.refresh();
    } catch {
      setError('Terjadi gangguan koneksi ke server. Silakan coba kembali.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-md bg-white border border-slate-200 border-t-2 border-t-gold p-6 sm:p-8">
      <div className="mb-6">
        <div className="flex items-center gap-2 text-xs font-mono font-semibold text-rescue tracking-wider uppercase mb-2">
          <Lock className="w-3.5 h-3.5" />
          <span>Autentikasi Personel</span>
        </div>
        <h2 className="text-xl font-bold text-navy">Masuk Portal Anggota</h2>
        <p className="text-sm text-slate-600 mt-1">
          Gunakan Nomor Induk Anggota TAGANA (NIAT) atau email resmi internal Anda.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-5 p-3 bg-red-50 border border-red-200 text-red-800 text-sm flex items-start gap-2.5"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="identifier"
            className="block text-xs font-semibold text-slate-700 uppercase tracking-wide mb-1.5"
          >
            NIAT atau Email Internal
          </label>
          <input
            id="identifier"
            name="identifier"
            type="text"
            autoComplete="username"
            required
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder="Contoh: 3273.01.0001 atau email"
            className="w-full px-3.5 py-2.5 border border-slate-300 bg-white text-slate-900 text-sm font-mono focus:outline-none focus:border-rescue focus:ring-1 focus:ring-rescue"
          />
        </div>

        <div>
          <label
            htmlFor="password"
            className="block text-xs font-semibold text-slate-700 uppercase tracking-wide mb-1.5"
          >
            Kata Sandi
          </label>
          <div className="relative">
            <input
              id="password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Masukkan kata sandi"
              className="w-full px-3.5 py-2.5 pr-10 border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:border-rescue focus:ring-1 focus:ring-rescue"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800 p-1"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full inline-flex items-center justify-center gap-2 bg-navy hover:bg-navy-700 disabled:bg-slate-400 text-white font-semibold text-sm py-2.5 px-4 border border-gold/50 transition-colors"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Memverifikasi...</span>
            </>
          ) : (
            <>
              <ShieldCheck className="w-4 h-4 text-gold-light" />
              <span>Masuk ke Workspace</span>
            </>
          )}
        </button>
      </form>

      <div className="mt-6 pt-5 border-t border-slate-200 flex items-center justify-between gap-3 text-xs">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-slate-600 hover:text-navy font-medium"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Kembali ke Beranda</span>
        </Link>
        <span className="text-slate-400 font-mono">TLS • RBAC</span>
      </div>

      <p className="mt-4 text-[11px] text-slate-500 leading-relaxed">
        Tidak memiliki akun atau lupa kata sandi? Hubungi Admin Bendahara / Pengurus Mako TAGANA
        Kota Bandung untuk penerbitan atau reset kredensial personel.
      </p>
    </div>
  );
}
