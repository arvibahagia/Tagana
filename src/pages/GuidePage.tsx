import React from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, FilePlus2, Search, Clock, ShieldCheck, PhoneCall, HelpCircle } from 'lucide-react';
import { PageHero } from '../components/ui/PageHero';

const STEPS = [
  {
    icon: ShieldCheck,
    title: '1. Masuk Akun Resmi TAGANA',
    desc: 'Login melalui menu Masuk menggunakan akun yang diterbitkan Super Admin sesuai peran (Anggota, Admin Laporan, Bendahara, Logistik, atau Super Admin).',
  },
  {
    icon: Clock,
    title: '2. Absensi Biometrik & Jadwal Piket',
    desc: 'Anggota melakukan presensi Shift Pagi (07:00-19:00 WIB) atau Shift Malam (19:00-07:00 WIB) di Mako TAGANA tanpa terikat jadwal tetap.',
  },
  {
    icon: FilePlus2,
    title: '3. Laporan Assessment, Kegiatan & Piket',
    desc: 'Anggota mengirim laporan Assessment, Kegiatan, atau Piket beserta bukti foto. Admin Laporan Anggota memverifikasi dan meneruskannya otomatis ke Bendahara (Rp 150.000/giat).',
  },
  {
    icon: Search,
    title: '4. Logistik POS & Peta Bencana 30 Kecamatan',
    desc: 'Admin Logistik mencatat keluar-masuk barang via scan barcode/QR kasir & Pilih Cepat, sementara tim memantau sebaran rawan bencana se-Kota Bandung.',
  },
];

const SLA_ROWS = [
  { level: 'Darurat', target: '≤ 15 Menit', note: 'Banjir bandang, longsor, gempa, kebakaran permukiman, evakuasi cepat' },
  { level: 'Tinggi', target: '≤ 2 Jam', note: 'Pendirian dapur umum lapangan, shelter darurat, dorong logistik awal' },
  { level: 'Sedang', target: '≤ 12 Jam', note: 'Assessment dampak bencana, pendataan pengungsi, distribusi bantuan' },
  { level: 'Rutin', target: '24 Jam', note: 'Piket siaga Mako TAGANA, kesiapsiagaan peralatan, dan pemetaan wilayah' },
];

const FAQS = [
  {
    q: 'Siapa saja yang dapat mengakses portal TAGANA Kota Bandung?',
    a: 'Portal ini khusus internal personel dan admin TAGANA Kota Bandung (5 peran: Super Admin, Admin Bendahara, Admin Laporan Anggota, Admin Logistik, dan Anggota).',
  },
  {
    q: 'Bagaimana perhitungan uang pengerahan anggota TAGANA?',
    a: 'Setiap laporan Assessment, Kegiatan, atau Piket yang disetujui oleh Admin Laporan Anggota otomatis terhitung Rp 150.000 pada Dashboard Admin Bendahara.',
  },
  {
    q: 'Apakah absensi anggota TAGANA terikat jadwal piket?',
    a: 'Tidak. Jadwal piket TAGANA tetap tersedia sebagai acuan operasional, namun anggota dapat melakukan absensi biometrik kapan saja sesuai pengerahan lapangan.',
  },
  {
    q: 'Bagaimana cara melaporkan kejadian bencana darurat di Kota Bandung?',
    a: 'Gunakan tombol Kontak Darurat atau WhatsApp Mako TAGANA Kota Bandung serta panggilan darurat 112 untuk penanganan segera.',
  },
];

export function GuidePage() {
  return (
    <div className="min-h-screen theme-page-bg pb-16">
      <PageHero
        eyebrow="Panduan Operasional TAGANA"
        title={
          <>
            Cara Menggunakan Portal <span className="text-orange-300">TAGANA Kota Bandung</span>
          </>
        }
        description="Panduan alur operasional 5 peran internal TAGANA Kota Bandung, absensi biometrik, pelaporan anggota, keuangan, dan logistik."
        icon={BookOpen}
        actions={
          <div className="flex flex-wrap gap-2">
            <Link
              to="/masuk"
              className="rounded-xl bg-white px-4 py-2 text-xs font-bold text-ink-950 hover:bg-orange-50"
            >
              Masuk Portal TAGANA
            </Link>
            <Link
              to="/darurat"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-4 py-2 text-xs font-semibold text-white hover:bg-white/20"
            >
              <PhoneCall className="h-3.5 w-3.5" />
              Kontak Darurat
            </Link>
          </div>
        }
      />

      <div className="container-shell -mt-8 relative z-10 space-y-6">
        <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm sm:p-7">
          <ol className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((st) => {
              const Icon = st.icon;
              return (
                <li
                  key={st.title}
                  className="flex items-start gap-3.5"
                >
                  <div className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-orange-700">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 space-y-1">
                    <h2 className="text-sm font-extrabold text-ink-950">{st.title}</h2>
                    <p className="text-xs leading-relaxed text-slate-600 sm:text-[13px]">
                      {st.desc}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>

        <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm space-y-3">
          <h2 className="text-base font-extrabold text-ink-950">Standar Target Waktu Respon Kebencanaan</h2>
          <p className="text-[11px] text-slate-500 sm:hidden">
            Geser ke samping untuk melihat seluruh kolom.
          </p>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[460px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-2 pr-3">Urgensi</th>
                  <th className="py-2 px-3">Target Respon Awal</th>
                  <th className="py-2 pl-3">Contoh Kejadian</th>
                </tr>
              </thead>
              <tbody>
                {SLA_ROWS.map((row) => (
                  <tr key={row.level} className="border-b border-slate-100 last:border-0">
                    <td className="py-2.5 pr-3 font-extrabold text-emerald-900">{row.level}</td>
                    <td className="py-2.5 px-3 font-mono font-bold text-slate-800">{row.target}</td>
                    <td className="py-2.5 pl-3 text-slate-600">{row.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2">
            <HelpCircle className="h-5 w-5 text-emerald-700" aria-hidden="true" />
            <h2 className="text-base font-extrabold text-ink-950">Pertanyaan Umum (FAQ)</h2>
          </div>
          <div className="grid grid-cols-1 gap-x-8 divide-y divide-slate-100 sm:grid-cols-2 sm:divide-y-0">
            {FAQS.map((f) => (
              <div
                key={f.q}
                className="space-y-1 py-3.5 sm:border-b sm:border-slate-100"
              >
                <p className="text-xs font-extrabold text-ink-950">{f.q}</p>
                <p className="text-xs leading-relaxed text-slate-600">{f.a}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
