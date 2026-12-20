export type UserRole = 'admin' | 'pimpinan' | 'keamanan' | 'petugas' | 'koordinator';

export type GuestCategory =
  | 'Wali santri'
  | 'Keluarga ustaz/ustazah'
  | 'Keluarga pimpinan pondok'
  | 'Alumni'
  | 'Instansi/lembaga'
  | 'Masyarakat umum'
  | 'Tamu lainnya';

export type VisitStatus = 'sedang_berkunjung' | 'sudah_pulang';

export type AppPage =
  | 'dashboard'
  | 'pendaftaran'
  | 'tamu-aktif'
  | 'catat-kepulangan'
  | 'riwayat'
  | 'laporan'
  | 'kelola-akun'
  | 'pengaturan'
  | 'log-aktivitas';

export interface Profile {
  id: string;
  nama_lengkap: string;
  username: string;
  peran: UserRole;
  aktif: boolean;
  created_at: string;
}

export interface Tamu {
  id: string;
  nama: string;
  telepon: string;
  alamat: string;
  kategori: GuestCategory;
  foto_url: string | null;
  created_at: string;
}

export interface Kunjungan {
  id: string;
  tamu_id: string;
  petugas_masuk_id: string;
  petugas_pulang_id: string | null;
  orang_dikunjungi: string;
  tujuan: string;
  waktu_datang: string;
  waktu_pulang: string | null;
  status: VisitStatus;
  catatan_koreksi: string | null;
  created_at: string;
}

export interface KunjunganLengkap extends Kunjungan {
  tamu: Tamu;
  petugas_masuk_nama: string;
  petugas_pulang_nama: string | null;
}

export interface SystemSettings {
  batas_jam_peringatan: number;
  aktifkan_foto_tamu: boolean;
  izinkan_keamanan_kelola: boolean;
  koordinator_laporan_terbatas: boolean;
  nama_pondok: string;
  logo_url: string;
}

export interface LogAktivitas {
  id: string;
  user_id: string | null;
  user_nama?: string;
  user_peran?: UserRole;
  aksi: string;
  tabel: string;
  record_id: string | null;
  detail: Record<string, unknown>;
  created_at: string;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  title: string;
  description?: string;
}

export const GUEST_CATEGORIES: GuestCategory[] = [
  'Wali santri',
  'Keluarga ustaz/ustazah',
  'Keluarga pimpinan pondok',
  'Alumni',
  'Instansi/lembaga',
  'Masyarakat umum',
  'Tamu lainnya',
];

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Administrator',
  pimpinan: 'Pimpinan Pondok',
  keamanan: 'Keamanan',
  petugas: 'Petugas Penerima Tamu',
  koordinator: 'Koordinator (ISTAMA/ISMAIEN)',
};
