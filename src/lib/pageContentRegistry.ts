export interface EditableTextField {
  key: string;
  label: string;
  placeholder: string;
  multiline?: boolean;
  hint?: string;
}

export interface ToggleableSection {
  key: string;
  label: string;
  hint?: string;
}

export interface PageContentGroup {
  id: string;
  pageLabel: string;
  routeHint: string;
  texts: EditableTextField[];
  toggles: ToggleableSection[];
}

export const PAGE_CONTENT_GROUPS: PageContentGroup[] = [
  {
    id: 'home',
    pageLabel: 'Beranda',
    routeHint: '/',
    texts: [
      {
        key: 'home.badge',
        label: 'Teks Badge Atas Judul',
        placeholder: 'TAGANA Kota Bandung',
      },
      {
        key: 'home.heroTitle',
        label: 'Judul Utama Hero',
        placeholder: 'Siap siaga bencana di',
      },
      {
        key: 'home.heroAccent',
        label: 'Kata Sorotan Judul Hero',
        placeholder: 'Kota Bandung.',
      },
      {
        key: 'home.heroDesc',
        label: 'Deskripsi Hero',
        placeholder:
          'Portal resmi Taruna Siaga Bencana (TAGANA) Dinas Sosial Kota Bandung untuk pelaporan kebencanaan, evakuasi, dapur umum lapangan, logistik sosial, dan sistem absensi anggota.',
        multiline: true,
      },
      {
        key: 'home.ctaPrimary',
        label: 'Tombol Utama Hero',
        placeholder: 'Buat Laporan',
      },
      {
        key: 'home.ctaSecondary',
        label: 'Tombol Kedua Hero',
        placeholder: 'Lacak Laporan',
      },
      {
        key: 'home.tickerItems',
        label: 'Daftar Teks Berjalan (pisahkan dengan baris baru)',
        placeholder:
          'Banjir & luapan sungai\nTanah longsor & pergerakan tanah\nPohon tumbang & evakuasi jalur\nDapur umum lapangan (DUL)\nDistribusi logistik bantuan sosial\nPiket siaga 24 jam · 30 Kecamatan Kota Bandung',
        multiline: true,
        hint: 'Satu baris untuk satu kalimat di pita teks berjalan beranda.',
      },
    ],
    toggles: [
      {
        key: 'home.factsStrip',
        label: 'Tampilkan baris info operasional (Piket 24 Jam, 30 Kecamatan)',
      },
      {
        key: 'home.ticker',
        label: 'Tampilkan pita teks berjalan (marquee)',
      },
      {
        key: 'home.analytics',
        label: 'Tampilkan bagian Analitik Kinerja Wilayah (kartu KPI)',
      },
      {
        key: 'home.heatmap',
        label: 'Tampilkan Peta Heatmap & Sebaran Kejadian',
      },
      {
        key: 'home.workflow',
        label: 'Tampilkan bagian alur penanganan laporan',
      },
      {
        key: 'home.news',
        label: 'Tampilkan bagian berita & informasi publik',
      },
    ],
  },
  {
    id: 'footer',
    pageLabel: 'Footer Website',
    routeHint: 'Semua halaman publik',
    texts: [
      {
        key: 'footer.eyebrow',
        label: 'Label Kecil Footer CTA',
        placeholder: 'Kanal pengaduan resmi',
      },
      {
        key: 'footer.title',
        label: 'Judul Footer CTA',
        placeholder: 'Ada kejadian di lingkungan Anda?',
      },
      {
        key: 'footer.accent',
        label: 'Kata Sorotan Footer CTA',
        placeholder: 'Jangan diamkan.',
      },
      {
        key: 'footer.desc',
        label: 'Deskripsi Footer CTA',
        placeholder:
          'Taruna Siaga Bencana (TAGANA) Kota Bandung — Sigap Tanggap di 30 Kecamatan se-Kota Bandung.',
        multiline: true,
      },
    ],
    toggles: [
      {
        key: 'footer.cta',
        label: 'Tampilkan bagian ajakan melapor di atas footer',
      },
      {
        key: 'footer.operationalStatus',
        label: 'Tampilkan kartu Status Operasional di footer',
      },
      {
        key: 'footer.kelurahanChips',
        label: 'Tampilkan badge wilayah di footer',
      },
      {
        key: 'footer.officialCards',
        label: 'Tampilkan kartu WhatsApp Piket & Email Resmi di footer',
      },
      {
        key: 'footer.brandDesc',
        label: 'Tampilkan deskripsi Sistem Informasi di footer',
      },
      {
        key: 'footer.ctaWhatsapp',
        label: 'Tampilkan tombol WhatsApp Piket di banner atas footer',
      },
    ],
  },
  {
    id: 'about',
    pageLabel: 'Tentang',
    routeHint: '/tentang',
    texts: [
      {
        key: 'about.eyebrow',
        label: 'Label Kecil Hero',
        placeholder: 'Profil Layanan',
      },
      {
        key: 'about.title',
        label: 'Judul Hero',
        placeholder: 'TAGANA Kota Bandung: Taruna Siaga Bencana',
      },
      {
        key: 'about.accent',
        label: 'Kata Sorotan Judul',
        placeholder: 'Kota Bandung.',
      },
      {
        key: 'about.desc',
        label: 'Deskripsi Hero',
        placeholder:
          'Portal Operasional Taruna Siaga Bencana (TAGANA) Kota Bandung, Dinas Sosial Kota Bandung untuk 30 Kecamatan.',
        multiline: true,
      },
    ],
    toggles: [],
  },
  {
    id: 'contact',
    pageLabel: 'Kontak Darurat',
    routeHint: '/pusat-bantuan',
    texts: [
      {
        key: 'contact.eyebrow',
        label: 'Label Kecil Hero',
        placeholder: 'Kontak Darurat',
      },
      {
        key: 'contact.title',
        label: 'Judul Hero',
        placeholder: 'Hubungi Mako TAGANA',
      },
      {
        key: 'contact.accent',
        label: 'Kata Sorotan Judul',
        placeholder: 'Kota Bandung.',
      },
      {
        key: 'contact.desc',
        label: 'Deskripsi Hero',
        placeholder:
          'Hubungi Mako TAGANA Kota Bandung dan nomor layanan darurat 24 jam Kota Bandung melalui kanal resmi di bawah ini.',
        multiline: true,
      },
    ],
    toggles: [
      {
        key: 'contact.panicStrip',
        label: 'Tampilkan pita peringatan darurat 112',
      },
      {
        key: 'contact.emergencyList',
        label: 'Tampilkan daftar nomor layanan darurat',
      },
    ],
  },
  {
    id: 'track',
    pageLabel: 'Verifikasi Dokumen',
    routeHint: '/verifikasi',
    texts: [
      {
        key: 'track.eyebrow',
        label: 'Label Kecil Hero',
        placeholder: 'Verifikasi Dokumen TAGANA',
      },
      {
        key: 'track.title',
        label: 'Judul Hero',
        placeholder: 'Cek keaslian dokumen',
      },
      {
        key: 'track.accent',
        label: 'Kata Sorotan Judul',
        placeholder: 'TAGANA.',
      },
      {
        key: 'track.desc',
        label: 'Deskripsi Hero',
        placeholder:
          'Masukkan kode dokumen atau pindai QR Code TTE Elektronik resmi TAGANA Kota Bandung.',
        multiline: true,
      },
    ],
    toggles: [
      {
        key: 'track.guideCards',
        label: 'Tampilkan kartu panduan verifikasi dokumen',
      },
    ],
  },
  {
    id: 'stats',
    pageLabel: 'Statistik',
    routeHint: '/statistik',
    texts: [
      {
        key: 'stats.eyebrow',
        label: 'Label Kecil Hero',
        placeholder: 'Data Laporan Wilayah',
      },
      {
        key: 'stats.title',
        label: 'Judul Hero',
        placeholder: 'Statistik penanganan laporan',
      },
      {
        key: 'stats.accent',
        label: 'Kata Sorotan Judul',
        placeholder: 'masyarakat.',
      },
      {
        key: 'stats.desc',
        label: 'Deskripsi Hero',
        placeholder:
          'Ringkasan data kebencanaan, performa respons, dan pemetaan wilayah rawan di seluruh 30 Kecamatan Kota Bandung.',
        multiline: true,
      },
    ],
    toggles: [],
  },
  {
    id: 'legal',
    pageLabel: 'Privasi & Syarat',
    routeHint: '/privasi & /syarat-ketentuan',
    texts: [
      {
        key: 'legal.updatedDate',
        label: 'Teks Tanggal Pembaruan Terakhir',
        placeholder: 'Diperbarui terakhir: 29 Desember 2026',
      },
    ],
    toggles: [],
  },
];
