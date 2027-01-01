import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ClipboardCheck,
  Clock,
  Info,
  LifeBuoy,
  Map as MapIcon,
  MapPin,
  PackageCheck,
  ShieldCheck,
  UserCheck,
  Users,
  UtensilsCrossed,
  Wallet,
} from 'lucide-react';
import { PageHero } from '../components/ui/PageHero';
import { Reveal } from '../components/ui/motion';

const MANDATE_PILLARS = [
  {
    code: '01',
    icon: ClipboardCheck,
    title: 'Assessment & Kaji Cepat',
    desc: 'Pendataan awal dampak bencana di lapangan mencakup lokasi terdampak, jumlah KK/jiwa, kerusakan, dan identifikasi kebutuhan mendesak.',
  },
  {
    code: '02',
    icon: LifeBuoy,
    title: 'Evakuasi & Penyelamatan',
    desc: 'Mobilisasi personel penyelamatan pada kejadian banjir, tanah longsor, pohon tumbang, kebakaran, serta evakuasi kelompok rentan.',
  },
  {
    code: '03',
    icon: UtensilsCrossed,
    title: 'Dapur Umum Lapangan (DUL)',
    desc: 'Pengolahan dan distribusi makanan siap saji secara higienis dan terukur bagi warga terdampak maupun posko pengungsian.',
  },
  {
    code: '04',
    icon: PackageCheck,
    title: 'Logistik & Gudang Sosial',
    desc: 'Pengelolaan stok pangan, sandang, shelter, family kit, dan obat P3K secara tertib menggunakan scan QR/barcode serta pemantauan kadaluwarsa.',
  },
];

const SYSTEM_ROLES = [
  {
    icon: ShieldCheck,
    role: 'Super Admin',
    desc: 'Mengelola seluruh modul pada Command Center termasuk CRUD pengguna, laporan, bendahara, logistik, absensi, dan informasi publik.',
  },
  {
    icon: Wallet,
    role: 'Admin Bendahara',
    desc: 'Mengelola kas operasional dan perhitungan otomatis uang pengerahan Rp 150.000 per Assessment, Kegiatan, dan Piket terverifikasi.',
  },
  {
    icon: ClipboardCheck,
    role: 'Admin Laporan Anggota',
    desc: 'Memverifikasi laporan Assessment, Kegiatan, dan Piket anggota serta memantau rekapitulasi kehadiran lapangan.',
  },
  {
    icon: PackageCheck,
    role: 'Admin Logistik',
    desc: 'Mengelola keluar-masuk barang bencana (scan QR/barcode & input manual), dorong logistik, serta peringatan kadaluwarsa.',
  },
  {
    icon: UserCheck,
    role: 'Anggota TAGANA',
    desc: 'Membuat laporan Assessment, Kegiatan, dan Piket serta melakukan absensi biometrik & geofence Mako TAGANA tanpa terikat jadwal.',
  },
];

export function AboutPage() {
  return (
    <div className="theme-page-bg">
      <PageHero
        eyebrow="Profil Resmi Korps Relawan"
        title={
          <>
            TAGANA Kota Bandung:{' '}
            <span className="text-mint-300">Sigap Tanggap Bencana.</span>
          </>
        }
        description="Taruna Siaga Bencana (TAGANA) Kota Bandung di bawah naungan Dinas Sosial Kota Bandung. Relawan sosial penanggulangan bencana yang melayani seluruh 30 Kecamatan Kota Bandung."
        icon={ShieldCheck}
        meta={
          <div className="flex flex-wrap gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1 text-[11px] font-medium text-slate-200">
              <MapPin className="h-3 w-3 text-mint-300" />
              30 Kecamatan Kota Bandung
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1 text-[11px] font-medium text-slate-200">
              <Clock className="h-3 w-3 text-mint-300" />
              Piket Siaga 24 Jam
            </span>
          </div>
        }
        actions={
          <Link
            to="/peta-rawan-bencana"
            className="group inline-flex items-center gap-2 rounded-xl bg-mint-500 px-5 py-3 text-sm font-bold whitespace-nowrap text-white transition-colors hover:bg-mint-600"
          >
            <MapIcon className="h-4 w-4" />
            Peta Rawan Bencana
          </Link>
        }
      />

      <div className="container-shell space-y-6 py-10 sm:py-12">
        {/* Gambaran Umum */}
        <Reveal>
          <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm sm:p-8">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100">
                <Info className="h-5 w-5" />
              </span>
              <div>
                <p className="eyebrow text-emerald-700">Gambaran Umum</p>
                <h2 className="font-display text-xl font-bold text-ink-950">
                  Tentang TAGANA Kota Bandung
                </h2>
              </div>
            </div>
            <div className="mt-5 space-y-3 text-sm leading-relaxed text-slate-600 sm:text-[15px]">
              <p>
                <strong className="font-semibold text-ink-950">
                  Taruna Siaga Bencana (TAGANA) Kota Bandung
                </strong>{' '}
                adalah relawan sosial yang berasal dari masyarakat dan memiliki kepedulian serta
                aktif dalam penanggulangan bencana bidang perlindungan sosial di bawah koordinasi
                Dinas Sosial Kota Bandung.
              </p>
              <p>
                Portal ini digunakan secara internal oleh pengurus dan anggota TAGANA Kota Bandung
                untuk koordinasi operasional, pencatatan absensi biometrik &amp; geofence, pelaporan
                Assessment/Kegiatan/Piket, pengelolaan logistik gudang sosial, serta pengelolaan kas
                pengerahan di seluruh 30 Kecamatan Kota Bandung.
              </p>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <p className="flex items-center gap-1.5 text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
                  <MapPin className="h-3 w-3 text-emerald-700" />
                  Alamat Mako TAGANA
                </p>
                <p className="mt-1.5 text-sm leading-snug font-semibold text-ink-950">
                  Belakang Rusunawa Rancacili, Jl. Babakan Karet, Derwati, Kec. Rancasari, Kota
                  Bandung, Jawa Barat 40292
                </p>
                <p className="font-mono mt-1 text-[11px] text-slate-500">
                  -6.961661, 107.681213
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <p className="flex items-center gap-1.5 text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
                  <Clock className="h-3 w-3 text-emerald-700" />
                  Operasional Piket Siaga
                </p>
                <p className="mt-1.5 text-sm leading-snug font-semibold text-ink-950">
                  Siaga 24 Jam · Wilayah Cakupan 30 Kecamatan Kota Bandung
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  Absensi anggota tidak terikat jadwal resmi.
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <p className="flex items-center gap-1.5 text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
                  <Users className="h-3 w-3 text-emerald-700" />
                  Ketua FK.TAGANA Kota Bandung
                </p>
                <p className="mt-1.5 text-sm leading-snug font-extrabold text-ink-950">
                  ROMLAH
                </p>
                <p className="font-mono mt-1 text-[11px] text-slate-600">
                  NIAT : 13.06.0421
                </p>
              </div>
            </div>
          </section>
        </Reveal>

        {/* 4 Mandat Utama */}
        <Reveal delay={0.05}>
          <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm sm:p-8">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="eyebrow text-emerald-700">Mandat &amp; Tugas Pokok</p>
                <h2 className="font-display mt-1.5 text-xl font-bold text-ink-950">
                  4 pilar layanan kebencanaan TAGANA
                </h2>
              </div>
              <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 font-mono text-[10px] font-bold text-slate-500">
                SIGAP TANGGAP
              </span>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
              {MANDATE_PILLARS.map(({ code, icon: Icon, title, desc }) => (
                <div
                  key={code}
                  className="flex items-start gap-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ink-900 text-mint-300">
                    <Icon className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="font-mono text-[10px] font-bold text-emerald-700 uppercase">
                      Pilar {code}
                    </p>
                    <h3 className="font-display mt-0.5 text-sm font-bold text-ink-950">{title}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">{desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </Reveal>

        {/* 5 Role Sistem */}
        <Reveal delay={0.1}>
          <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm sm:p-8">
            <div>
              <p className="eyebrow text-emerald-700">Struktur Sistem Internal</p>
              <h2 className="font-display mt-1.5 text-xl font-bold text-ink-950">
                5 role resmi pada portal TAGANA Kota Bandung
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Setiap role memiliki 1 dashboard khusus sesuai tugas dan kewenangannya.
              </p>
            </div>

            <div className="mt-5 divide-y divide-slate-100">
              {SYSTEM_ROLES.map(({ icon: Icon, role, desc }) => (
                <div key={role} className="flex items-start gap-4 py-4 first:pt-1 last:pb-1">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="font-display text-sm leading-snug font-bold text-ink-950">
                      {role}
                    </h3>
                    <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-600 sm:text-[13px]">
                      {desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-6 flex flex-col justify-between gap-4 rounded-2xl bg-ink-900 p-5 text-white sm:flex-row sm:items-center">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-mint-500/20 text-mint-300">
                  <MapIcon className="h-5 w-5" />
                </span>
                <div>
                  <p className="font-display text-sm font-bold">
                    Pemantauan Peta Rawan Bencana Kota Bandung
                  </p>
                  <p className="mt-0.5 text-xs text-slate-300">
                    Pantau prakiraan cuaca dan sebaran titik rawan bencana di 30 Kecamatan Kota Bandung.
                  </p>
                </div>
              </div>
              <Link
                to="/peta-rawan-bencana"
                className="group inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-mint-500 px-4 py-2.5 text-xs font-bold whitespace-nowrap text-white transition-colors hover:bg-mint-600"
              >
                Buka Peta Bencana
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </Link>
            </div>
          </section>
        </Reveal>
      </div>
    </div>
  );
}
export default AboutPage;
