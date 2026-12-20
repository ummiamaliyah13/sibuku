const WIB_TIMEZONE = 'Asia/Jakarta';

const BULAN_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

function getWibParts(dateInput: string | Date) {
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: WIB_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const parts = formatter.formatToParts(date);
  const map: Record<string, string> = {};
  for (const p of parts) {
    if (p.type !== 'literal') {
      map[p.type] = p.value;
    }
  }
  return {
    year: Number(map.year),
    month: Number(map.month),
    day: Number(map.day),
    hour: map.hour === '24' ? '00' : map.hour,
    minute: map.minute,
    dateKey: `${map.year}-${map.month}-${map.day}`,
  };
}

/**
 * Format: 18 Desember 2026, 09.00 WIB
 */
export function formatTanggalWaktuWIB(dateInput: string | Date | null | undefined): string {
  if (!dateInput) return '—';
  const p = getWibParts(dateInput);
  const bulan = BULAN_ID[p.month - 1] ?? '';
  return `${p.day} ${bulan} ${p.year}, ${p.hour}.${p.minute} WIB`;
}

/**
 * Format: 18 Desember 2026
 */
export function formatTanggalWIB(dateInput: string | Date | null | undefined): string {
  if (!dateInput) return '—';
  const p = getWibParts(dateInput);
  const bulan = BULAN_ID[p.month - 1] ?? '';
  return `${p.day} ${bulan} ${p.year}`;
}

/**
 * Format: 09.00 WIB
 */
export function formatJamWIB(dateInput: string | Date | null | undefined): string {
  if (!dateInput) return '—';
  const p = getWibParts(dateInput);
  return `${p.hour}.${p.minute} WIB`;
}

export function getWibDateKey(dateInput: string | Date): string {
  return getWibParts(dateInput).dateKey;
}

export function getDurationMinutes(startIso: string, endIso: string | null, nowMs: number = Date.now()): number {
  const start = new Date(startIso).getTime();
  const end = endIso ? new Date(endIso).getTime() : nowMs;
  return Math.max(0, Math.floor((end - start) / 60000));
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) {
    return `${minutes} menit`;
  }
  const jam = Math.floor(minutes / 60);
  const sisa = minutes % 60;
  if (sisa === 0) {
    return `${jam} jam`;
  }
  return `${jam} jam ${sisa} menit`;
}

/**
 * Validasi dan normalisasi nomor telepon Indonesia:
 * Menerima 08xxxxxxxxxx, +628xxxxxxxxxx, 628xxxxxxxxxx, atau nomor telepon rumah/kantor 02x-07x (9-15 digit).
 */
export function normalizeIndonesianPhone(raw: string): string {
  const cleaned = raw.replace(/[\s\-().]/g, '');
  if (cleaned.startsWith('+62')) {
    return '0' + cleaned.slice(3);
  }
  if (cleaned.startsWith('62') && cleaned.length >= 10) {
    return '0' + cleaned.slice(2);
  }
  return cleaned;
}

export function isValidIndonesianPhone(raw: string): boolean {
  const normalized = normalizeIndonesianPhone(raw);
  return /^0[2-9][0-9]{7,12}$/.test(normalized);
}

export function toInternalEmail(username: string): string {
  const clean = username.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
  return `${clean}@sibuku.local`;
}
