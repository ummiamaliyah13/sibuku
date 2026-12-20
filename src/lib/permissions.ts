import type {AppPage, SystemSettings, UserRole} from '../types/sibuku';

export function canRegisterGuest(role: UserRole, settings: SystemSettings): boolean {
  if (role === 'admin' || role === 'petugas') return true;
  if (role === 'keamanan') return settings.izinkan_keamanan_kelola;
  return false;
}

export function canCheckoutGuest(role: UserRole, settings: SystemSettings): boolean {
  if (role === 'admin' || role === 'petugas') return true;
  if (role === 'keamanan') return settings.izinkan_keamanan_kelola;
  return false;
}

export function canAccessPage(
  page: AppPage,
  role: UserRole,
  settings: SystemSettings,
): boolean {
  switch (page) {
    case 'dashboard':
    case 'tamu-aktif':
    case 'riwayat':
    case 'laporan':
      return true;
    case 'pendaftaran':
      return canRegisterGuest(role, settings);
    case 'catat-kepulangan':
      return canCheckoutGuest(role, settings);
    case 'kelola-akun':
    case 'pengaturan':
      return role === 'admin';
    case 'log-aktivitas':
      return role === 'admin' || role === 'pimpinan';
    default:
      return false;
  }
}

export function isReportScopedToOwnRecords(
  role: UserRole,
  settings: SystemSettings,
): boolean {
  if (role === 'petugas') return true;
  if (role === 'koordinator') return settings.koordinator_laporan_terbatas;
  return false;
}
