import Link from 'next/link';
import {
  ShieldCheck,
  Radio,
  MapPin,
  ClipboardCheck,
  UtensilsCrossed,
  PackageCheck,
  LifeBuoy,
  Phone,
  Clock,
  Lock,
  ArrowRight,
  Building2,
  Camera,
} from 'lucide-react';

const MANDATE_UNITS = [
  {
    code: 'UNIT-01',
    title: 'Assessment & Kaji Cepat',
    description:
      'Pendataan dampak bencana di lapangan berbasis koordinat GPS akurat, estimasi KK/jiwa terdampak, dan identifikasi kebutuhan mendesak.',
    icon: ClipboardCheck,
  },
  {
    code: 'UNIT-02',
    title: 'Evakuasi & Penyelamatan',
    description:
      'Mobilisasi personel penyelamatan pada kejadian banjir, tanah longsor, pohon tumbang, dan dukungan evakuasi kelompok rentan.',
    icon: LifeBuoy,
  },
  {
    code: 'UNIT-03',
    title: 'Dapur Umum Lapangan (DUL)',
    description:
      'Pengolahan dan distribusi makanan siap saji secara higienis dan cepat untuk warga terdampak maupun posko pengungsian.',
    icon: UtensilsCrossed,
  },
  {
    code: 'UNIT-04',
    title: 'Logistik & Gudang Sosial',
    description:
      'Pengendalian stok pangan, sandang, shelter, family kit, dan alat rescue secara tertib dengan Berita Acara Serah Terima (BAST).',
    icon: PackageCheck,
  },
];

const GALLERY_ITEMS = [
  {
    tag: 'SIMULASI',
    title: 'Uji Kesiapan Dapur Umum Lapangan',
    meta: 'Antapani Tengah • Zona Bandung Timur',
    summary:
      'Pelatihan produksi 500 porsi makanan siap saji dan tata kelola distribusi posko pengungsian.',
  },
  {
    tag: 'APEL SIAGA',
    title: 'Pemeriksaan Armada & Peralatan SAR',
    meta: 'Mako TAGANA • Sumur Bandung',
    summary:
      'Inspeksi berkala perahu karet, tenda keluarga, genset lapangan, dan perangkat komunikasi radio.',
  },
  {
    tag: 'MITIGASI',
    title: 'Pemantauan Daerah Rawan Longsor',
    meta: 'Ciumbuleuit • Zona Bandung Utara',
    summary:
      'Koordinasi lintas unsur kewilayahan guna pemetaan dini titik rawan pergerakan tanah saat hujan lebat.',
  },
];

export default function HomePage() {
  return (
    <div className="min-h-screen bg-canvas text-slate-900 flex flex-col">
      {/* Top Institutional Bar */}
      <div className="bg-navy-900 text-slate-300 border-b border-gold/40 text-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-9 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 min-w-0">
            <Building2 className="w-3.5 h-3.5 text-gold shrink-0" />
            <span className="truncate font-medium tracking-wide">
              DINAS SOSIAL KOTA BANDUNG — PORTAL RESMI INTERNAL
            </span>
          </div>
          <div className="hidden sm:flex items-center gap-4 font-mono tabular-nums text-[11px] shrink-0">
            <span className="flex items-center gap-1.5 text-slate-200">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              STATUS MAKO: SIAGA AKTIF
            </span>
            <span className="text-slate-500">|</span>
            <span>ZONA WAKTU: WIB (ASIA/JAKARTA)</span>
          </div>
        </div>
      </div>

      {/* Main Header */}
      <header className="bg-navy text-white border-b-2 border-gold sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 bg-rescue border border-gold/70 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5 text-white" />
            </div>
            <div className="leading-tight min-w-0">
              <p className="text-sm sm:text-base font-bold tracking-tight truncate">
                TAGANA KOTA BANDUNG
              </p>
              <p className="text-[11px] text-slate-300 truncate">
                Taruna Siaga Bencana • Dinas Sosial
              </p>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm text-slate-200">
            <a href="#mandat" className="hover:text-white transition-colors">
              Mandat & Unit
            </a>
            <a href="#status" className="hover:text-white transition-colors">
              Kesiapsiagaan
            </a>
            <a href="#dokumentasi" className="hover:text-white transition-colors">
              Informasi Korps
            </a>
            <a href="#kontak" className="hover:text-white transition-colors">
              Kontak Mako
            </a>
          </nav>

          <Link
            href="/login"
            className="inline-flex items-center gap-2 bg-safety hover:bg-safety-hover text-white text-xs sm:text-sm font-semibold px-3.5 sm:px-4 py-2 border border-orange-400/40 transition-colors shrink-0"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Masuk Portal Anggota</span>
          </Link>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Taktis */}
        <section className="bg-navy text-white border-b border-slate-800">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 px-3 py-1 bg-navy-700 border border-gold/50 text-gold-light text-xs font-mono tracking-wider">
                <Radio className="w-3.5 h-3.5 text-safety" />
                <span>SISTEM KOMANDO & ADMINISTRASI INTERNAL</span>
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold leading-tight tracking-tight text-white">
                Taruna Siaga Bencana
                <span className="block text-gold-light mt-1">
                  Dinas Sosial Kota Bandung
                </span>
              </h1>

              <p className="text-sm sm:text-base text-slate-300 max-w-2xl leading-relaxed">
                Platform terpadu khusus personel dan jajaran pengurus internal TAGANA Kota Bandung
                untuk koordinasi kesiapsiagaan lapangan, absensi biometrik berbasis geofencing,
                pencatatan logistik gudang, verifikasi laporan resmi, dan pengelolaan uang pengerahan.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  href="/login"
                  className="inline-flex items-center gap-2 bg-safety hover:bg-safety-hover text-white font-semibold text-sm px-6 py-3 border border-orange-400/40 transition-colors"
                >
                  <span>Masuk Portal Anggota</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <a
                  href="#mandat"
                  className="inline-flex items-center gap-2 bg-navy-700 hover:bg-navy-600 text-slate-100 font-medium text-sm px-5 py-3 border border-slate-600 transition-colors"
                >
                  <span>Tinjau Unit Layanan</span>
                </a>
              </div>

              <p className="text-xs text-slate-400 border-l-2 border-gold pl-3 max-w-xl">
                Akses terbatas: Sistem ini hanya diperuntukkan bagi Anggota dan Admin resmi
                TAGANA Kota Bandung. Pendaftaran mandiri dan pelaporan masyarakat publik tidak tersedia
                pada portal ini.
              </p>
            </div>

            {/* Panel Status Kesiapsiagaan Mako */}
            <div id="status" className="lg:col-span-5">
              <div className="bg-navy-900 border border-slate-700 border-t-2 border-t-gold p-5 sm:p-6 space-y-5">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <div>
                    <p className="text-[11px] font-mono text-gold-light tracking-wider uppercase">
                      Panel Status Korps
                    </p>
                    <h2 className="text-base font-bold text-white mt-0.5">
                      Kesiapsiagaan Mako Utama
                    </h2>
                  </div>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-emerald-950 border border-emerald-700 text-emerald-300 text-xs font-mono">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                    SIAGA
                  </span>
                </div>

                <dl className="grid grid-cols-2 gap-4 text-sm">
                  <div className="border border-slate-800 p-3 bg-navy/50">
                    <dt className="text-[11px] text-slate-400 font-mono">CAKUPAN WILAYAH</dt>
                    <dd className="text-lg font-bold text-white font-mono tabular-nums mt-1">
                      30 Kecamatan
                    </dd>
                  </div>
                  <div className="border border-slate-800 p-3 bg-navy/50">
                    <dt className="text-[11px] text-slate-400 font-mono">PIKET HARIAN</dt>
                    <dd className="text-lg font-bold text-white font-mono tabular-nums mt-1">
                      3 Shift / 24 Jam
                    </dd>
                  </div>
                  <div className="border border-slate-800 p-3 bg-navy/50">
                    <dt className="text-[11px] text-slate-400 font-mono">TITIK KOORDINAT</dt>
                    <dd className="text-xs font-semibold text-gold-light font-mono tabular-nums mt-2">
                      -6.917500, 107.619100
                    </dd>
                  </div>
                  <div className="border border-slate-800 p-3 bg-navy/50">
                    <dt className="text-[11px] text-slate-400 font-mono">OTENTIKASI</dt>
                    <dd className="text-xs font-semibold text-slate-200 font-mono mt-2">
                      NIAT + RBAC Ketat
                    </dd>
                  </div>
                </dl>

                <div className="border-t border-slate-800 pt-3 flex items-center justify-between text-xs text-slate-400">
                  <span className="flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-gold" />
                    Operasional: 24/7 Non-Stop
                  </span>
                  <span className="font-mono text-slate-300">WIB</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Mandat & Unit Layanan */}
        <section id="mandat" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-4 mb-8">
            <div>
              <p className="text-xs font-mono font-semibold text-safety tracking-wider uppercase">
                Struktur Operasional
              </p>
              <h2 className="text-2xl font-bold text-navy mt-1">
                Mandat & Unit Layanan Penanggulangan
              </h2>
            </div>
            <p className="text-sm text-slate-600 max-w-md">
              Empat pilar utama operasional TAGANA Kota Bandung dalam penanganan darurat sosial dan
              mitigasi bencana.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {MANDATE_UNITS.map((unit) => {
              const Icon = unit.icon;
              return (
                <article
                  key={unit.code}
                  className="bg-white border border-slate-200 border-t-2 border-t-navy p-5 flex flex-col gap-3"
                >
                  <div className="flex items-center justify-between">
                    <div className="w-9 h-9 bg-slate-100 border border-slate-200 flex items-center justify-center text-rescue">
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="text-[11px] font-mono font-semibold text-slate-500">
                      {unit.code}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-navy">{unit.title}</h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{unit.description}</p>
                </article>
              );
            })}
          </div>
        </section>

        {/* Galeri Informasi Korps (Read-Only) */}
        <section id="dokumentasi" className="bg-white border-y border-slate-200 py-14">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
              <div>
                <p className="text-xs font-mono font-semibold text-rescue tracking-wider uppercase">
                  Arsip Ringkas Read-Only
                </p>
                <h2 className="text-2xl font-bold text-navy mt-1">
                  Informasi Kegiatan & Kesiapsiagaan
                </h2>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs text-slate-500 font-mono">
                <Camera className="w-3.5 h-3.5" />
                Dokumentasi Terkurasi Internal
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {GALLERY_ITEMS.map((item) => (
                <article
                  key={item.title}
                  className="bg-canvas border border-slate-200 p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2 py-0.5 text-[11px] font-mono font-semibold bg-navy text-gold-light">
                        {item.tag}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-navy">{item.title}</h3>
                    <p className="text-xs font-mono text-slate-500">{item.meta}</p>
                    <p className="text-sm text-slate-600 leading-relaxed">{item.summary}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Kontak Internal Mako */}
        <section id="kontak" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
          <div className="bg-white border border-slate-200 border-l-4 border-l-gold p-6 sm:p-8 grid grid-cols-1 md:grid-cols-3 gap-6 items-start">
            <div className="md:col-span-2 space-y-2">
              <p className="text-xs font-mono font-semibold text-navy tracking-wider uppercase">
                Informasi Sekretariat & Mako
              </p>
              <h2 className="text-xl font-bold text-navy">
                Mako TAGANA Dinas Sosial Kota Bandung
              </h2>
              <p className="text-sm text-slate-600 flex items-start gap-2 pt-1">
                <MapPin className="w-4 h-4 text-safety shrink-0 mt-0.5" />
                <span>
                  Jl. Sindang Sirna No. 40, Kelurahan Gegerkalong, Kecamatan Sukasari, Kota Bandung,
                  Jawa Barat 40153
                </span>
              </p>
              <p className="text-sm text-slate-600 flex items-center gap-2 font-mono tabular-nums">
                <Phone className="w-4 h-4 text-rescue shrink-0" />
                <span>Pusdalops Internal: (022) 2011-000 • Kanal Radio VHF Korps</span>
              </p>
            </div>

            <div className="flex flex-col gap-3 md:items-end justify-center">
              <p className="text-xs text-slate-500 md:text-right">
                Personel aktif dapat mengakses absensi, laporan, dan logistik melalui gerbang login.
              </p>
              <Link
                href="/login"
                className="inline-flex items-center justify-center gap-2 bg-navy hover:bg-navy-700 text-white text-sm font-semibold px-5 py-2.5 border border-gold/60 transition-colors"
              >
                <Lock className="w-4 h-4 text-gold-light" />
                <span>Masuk Portal Anggota</span>
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-navy text-slate-400 border-t border-gold/40 text-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-3">
          <p>
            &copy; {new Date().getFullYear()} TAGANA Kota Bandung — Dinas Sosial Kota Bandung.
          </p>
          <p className="font-mono text-[11px] text-slate-500">
            PORTAL INTERNAL TERPROTEKSI • WIB (ASIA/JAKARTA)
          </p>
        </div>
      </footer>
    </div>
  );
}
