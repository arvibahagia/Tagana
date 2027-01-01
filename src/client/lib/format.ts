export const WIB_TIMEZONE = 'Asia/Jakarta';

export const STANDARD_DEPLOYMENT_ALLOWANCE = 150000;

export const BANDUNG_CENTER: [number, number] = [-6.9175, 107.6191];

export const KECAMATAN_KOTA_BANDUNG = [
  'Andir',
  'Antapani',
  'Arcamanik',
  'Astana Anyar',
  'Babakan Ciparay',
  'Bandung Kidul',
  'Bandung Kulon',
  'Bandung Wetan',
  'Batununggal',
  'Bojongloa Kaler',
  'Bojongloa Kidul',
  'Buahbatu',
  'Cibeunying Kaler',
  'Cibeunying Kidul',
  'Cibiru',
  'Cicendo',
  'Cidadap',
  'Cinambo',
  'Coblong',
  'Gedebage',
  'Kiaracondong',
  'Lengkong',
  'Mandalajati',
  'Panyileukan',
  'Rancasari',
  'Regol',
  'Sukajadi',
  'Sukasari',
  'Sumur Bandung',
  'Ujungberung',
] as const;

export type AppRole =
  | 'ADMIN_UTAMA'
  | 'ADMIN_BENDAHARA'
  | 'ADMIN_LOGISTIK'
  | 'ADMIN_LAPORAN'
  | 'ANGGOTA';

export const ROLE_LABELS: Record<AppRole, string> = {
  ADMIN_UTAMA: 'Admin Utama',
  ADMIN_BENDAHARA: 'Admin Bendahara',
  ADMIN_LOGISTIK: 'Admin Logistik',
  ADMIN_LAPORAN: 'Admin Laporan Anggota',
  ANGGOTA: 'Anggota TAGANA',
};

export const ROLE_HOME_PATHS: Record<AppRole, string> = {
  ADMIN_UTAMA: '/dashboard/command',
  ADMIN_BENDAHARA: '/dashboard/keuangan',
  ADMIN_LOGISTIK: '/dashboard/logistik',
  ADMIN_LAPORAN: '/dashboard/laporan',
  ANGGOTA: '/dashboard/anggota',
};

export function formatRupiah(amount: number | string | null | undefined): string {
  const num = Number(amount ?? 0);
  if (Number.isNaN(num)) return 'Rp 0';
  return (
    'Rp ' +
    new Intl.NumberFormat('id-ID', {
      maximumFractionDigits: 0,
    }).format(Math.round(num))
  );
}

export function formatWIB(
  dateInput: Date | string | null | undefined,
  options?: { includeSeconds?: boolean; dateOnly?: boolean }
): string {
  if (!dateInput) return '-';
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) return '-';

  if (options?.dateOnly) {
    return new Intl.DateTimeFormat('id-ID', {
      timeZone: WIB_TIMEZONE,
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(date);
  }

  const formatted = new Intl.DateTimeFormat('id-ID', {
    timeZone: WIB_TIMEZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: options?.includeSeconds ? '2-digit' : undefined,
    hour12: false,
  }).format(date);

  return `${formatted.replace(/\./g, ':')} WIB`;
}

export function formatCoords(lat: number | null | undefined, lng: number | null | undefined): string {
  if (lat == null || lng == null || Number.isNaN(lat) || Number.isNaN(lng)) return '-';
  return `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
}

export function sanitizeCsvCell(value: unknown): string {
  const str = String(value ?? '').replace(/"/g, '""');
  return `"${str}"`;
}
