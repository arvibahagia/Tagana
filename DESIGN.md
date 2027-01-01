# DESIGN.md — TAGANA Kota Bandung

> Format mengikuti standar **9-section `DESIGN.md`** dari [VoltAgent/awesome-design-md](https://github.com/voltagent/awesome-design-md) (Stitch `DESIGN.md`).

## 1. Visual Theme & Atmosphere

- **Gaya:** *Clean Modern Government & Tactical Command Center* — tegas, presisi tinggi, berwibawa, dan sangat terbaca di lapangan (outdoor-friendly Light Mode default).
- **Kepadatan Informasi:** Terstruktur dan efisien untuk operasional harian (KPI ringkas, tabel bergaris tipis presisi, peta sebaran interaktif).
- **Filosofi Desain:** Mengutamakan kejelasan hierarki, kontras tinggi, dan keandalan visual tanpa dekorasi berlebihan.

## 2. Color Palette & Roles

| Peran Semantik | Nama Token | Hex | Penggunaan |
| :--- | :--- | :--- | :--- |
| Primary Canvas | `canvas` | `#F8FAFC` | Latar belakang utama halaman (Light Mode default). |
| Surface | `white` | `#FFFFFF` | Kartu data, panel formulir, tabel, dan header konten. |
| Command Surface | `navy` | `#0B192C` | Sidebar navigasi, top bar institusional, panel hero taktis. |
| Command Surface Deep | `navy-900` | `#07111F` | Top institutional bar dan panel status Mako. |
| Primary Action | `rescue` | `#1D4ED8` | Aksi utama operasional, kategori **Kegiatan**, link aktif. |
| Emergency / Alert | `safety` | `#EA580C` | Status darurat, kategori **Assessment**, peringatan stok kritis. |
| Institutional Trim | `gold` | `#C5A059` | Garis aksen tipis (1px–2px) pada kop, border atas kartu prioritas, dan CTA resmi. |
| Hairline Border | `slate-200` | `#E2E8F0` | Pemisah grid, kartu, dan baris tabel tanpa bayangan tebal. |
| Piket Category | `teal-700` | `#0F766E` | Pin peta dan badge kategori **Piket Posko**. |
| Success / Verified | `emerald-700` | `#047857` | Status `VERIFIED`, `PAID`, `AKTIF`, dan di dalam radius geofence. |
| Text Primary | `slate-900` | `#0F172A` | Judul dan isi teks utama. |
| Text Secondary | `slate-600` | `#475569` | Label, metadata, deskripsi sekunder. |

## 3. Typography Rules

- **UI Sans:** `Plus Jakarta Sans` (fallback: `system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif`).
- **Data Monospace (`tabular-nums`):** `JetBrains Mono` khusus untuk nominal Rupiah (`Rp 150.000`), koordinat GPS, NIAT, SKU logistik, kode dokumen, dan timestamp **WIB (`Asia/Jakarta`)**.

| Level | Ukuran | Weight | Line Height | Font |
| :--- | :--- | :--- | :--- | :--- |
| Hero Title | `30px–48px` | `700` | `1.15` | Plus Jakarta Sans |
| Page Title (H1) | `24px` | `700` | `1.25` | Plus Jakarta Sans |
| Section Heading (H2) | `16px–20px` | `700` | `1.3` | Plus Jakarta Sans |
| Body | `14px` | `400–500` | `1.6` | Plus Jakarta Sans |
| Table Header / Eyebrow | `11px–12px` | `600` | `1.2` | JetBrains Mono (uppercase) |
| KPI Value | `24px` | `700` | `1.1` | JetBrains Mono (`tabular-nums`) |

## 4. Component Stylings

- **Tombol Utama:** Sudut tajam (`0px`), kontras tinggi (`bg-navy` dengan `border-gold/60`, `bg-rescue`, atau `bg-safety`).
- **Tombol Sekunder:** `bg-white border border-slate-300 text-slate-700 hover:border-navy`.
- **Kartu & Panel:** Datar (*flat*), `bg-white border border-slate-200`, aksen garis atas `border-t-2` (`navy` / `gold` / `safety`) untuk hierarki. Tanpa *card-inside-card*.
- **Input & Select:** `border border-slate-300 bg-white`, fokus tajam `focus:border-rescue focus:ring-1 focus:ring-rescue`.
- **Badge Status:** Border tipis 1px dengan latar tinted lembut (`bg-emerald-50`, `bg-amber-50`, `bg-red-50`, `bg-blue-50`), teks `JetBrains Mono` uppercase.
- **Navigasi:** Sidebar tetap Deep Tactical Navy (`#0B192C`) di desktop dan drawer responsif di mobile. Item aktif memakai `border-l-2 border-gold bg-navy-700`.

## 5. Layout Principles

- **Max Container (Landing Page):** `max-w-7xl mx-auto px-4 sm:px-6 lg:px-8`.
- **Dashboard Grid:** KPI 3 kolom (`md:grid-cols-3`), split form + peta/tabel 12 kolom (`lg:grid-cols-12`).
- **Spacing Scale:** Basis kelipatan `4px` (`gap-3`, `gap-4`, `gap-5`, `p-4 sm:p-6`).
- **Print Layout (`@media print`):** Ukuran A4 portrait, margin `14mm 12mm`, elemen chrome (`.no-print`) tersembunyi, blok foto & tanda tangan memakai `break-inside: avoid`.

## 6. Depth & Elevation

- **Datar & Presisi:** Tidak menggunakan `box-shadow` tebal atau *glow*.
- **Pemisahan Lapisan:** Dibentuk melalui kontras warna permukaan (`#0B192C` vs `#F8FAFC` vs `#FFFFFF`) dan garis tepi `1px solid #E2E8F0`.
- **Peta:** Marker pin memiliki outline putih `2px` dan bayangan mikro agar kontras di atas layer OpenStreetMap.

## 7. Do's and Don'ts

### Do's
- Gunakan ikon vektor `lucide-react` secara konsisten di label menu, tombol, dan tabel.
- Format semua waktu ke `WIB (Asia/Jakarta)` dan mata uang ke `Rp 150.000`.
- Pastikan tidak ada *horizontal overflow* di layar mobile `360px–430px`.
- Sediakan status `role="alert"` yang jelas untuk error maupun sukses.

### Don'ts (Anti-Slop)
- DILARANG menggunakan gradien neon/ungu ala template AI generik.
- DILARANG memakai *glowing orbs*, latar blur bercahaya, atau *glassmorphism* berlebih.
- DILARANG menaruh emoji di header, label menu, tombol, atau tabel formal.
- DILARANG menumpuk kartu di dalam kartu (*card-inside-card*).
- DILARANG menambah formulir laporan masyarakat publik atau registrasi mandiri.

## 8. Responsive Behavior

- **Mobile (`360px–767px`):** Sidebar menjadi drawer slide-in, KPI & filter reflow ke 1–2 kolom, tabel memakai `overflow-x-auto`, tidak ada overflow horizontal pada `body`.
- **Tablet (`768px–1023px`):** Grid 2 kolom proporsional dengan kontrol sentuh nyaman.
- **Desktop (`1024px–1920px`):** Sidebar sticky `w-64`, Command Center multi-kolom, peta interaktif `h-[460px]`.

## 9. Agent Prompt Guide

Saat menambah halaman atau komponen baru pada **TAGANA Kota Bandung**:
1. Gunakan latar `bg-canvas` (`#F8FAFC`) dan panel `bg-white border border-slate-200`.
2. Gunakan `bg-navy` (`#0B192C`) dengan aksen `border-gold` (`#C5A059`) untuk elemen institusional.
3. Terapkan `font-mono tabular-nums` pada seluruh angka uang, koordinat GPS, NIAT, SKU, dan timestamp WIB.
4. Lindungi setiap route/API dengan RBAC (`ADMIN_UTAMA`, `ADMIN_BENDAHARA`, `ADMIN_LOGISTIK`, `ADMIN_LAPORAN`, `ANGGOTA`).
5. Pastikan elemen navigasi/filter diberi kelas `no-print` pada halaman cetak A4.
