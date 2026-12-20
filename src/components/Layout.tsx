import React, {useState} from 'react';
import {
  Activity,
  BarChart3,
  ClipboardCheck,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  ShieldAlert,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {useSibuku} from '../context/SibukuContext';
import {canAccessPage} from '../lib/permissions';
import {ROLE_LABELS, type AppPage} from '../types/sibuku';

const EMBLEM_SRC = '/src/assets/images/sibuku_pesantren_emblem_1797586503209.jpg';

interface NavItem {
  id: AppPage;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{className?: string}>;
}

const NAV_ITEMS: NavItem[] = [
  {id: 'dashboard', label: 'Dashboard', shortLabel: 'Beranda', icon: LayoutDashboard},
  {id: 'pendaftaran', label: 'Pendaftaran Tamu', shortLabel: 'Daftar', icon: UserPlus},
  {id: 'tamu-aktif', label: 'Tamu Aktif', shortLabel: 'Aktif', icon: UserCheck},
  {id: 'catat-kepulangan', label: 'Catat Kepulangan', shortLabel: 'Pulang', icon: ClipboardCheck},
  {id: 'riwayat', label: 'Riwayat Kunjungan', shortLabel: 'Riwayat', icon: History},
  {id: 'laporan', label: 'Laporan', shortLabel: 'Laporan', icon: BarChart3},
  {id: 'kelola-akun', label: 'Kelola Akun', shortLabel: 'Akun', icon: Users},
  {id: 'pengaturan', label: 'Pengaturan', shortLabel: 'Atur', icon: Settings},
  {id: 'log-aktivitas', label: 'Catatan Aktivitas', shortLabel: 'Log', icon: Activity},
];

export function Layout({
  currentPage,
  onNavigate,
  children,
}: {
  currentPage: AppPage;
  onNavigate: (page: AppPage) => void;
  children: React.ReactNode;
}) {
  const {currentUser, settings, isDemoMode, logout, kunjunganList, nowTick} = useSibuku();
  const [drawerOpen, setDrawerOpen] = useState(false);

  if (!currentUser) return null;

  const allowedNavItems = NAV_ITEMS.filter((item) =>
    canAccessPage(item.id, currentUser.peran, settings),
  );

  // Hitung tamu aktif & perlu diperiksa untuk badge angka fungsional pada navigasi
  const activeCount = kunjunganList.filter((k) => k.status === 'sedang_berkunjung').length;
  const overdueCount = kunjunganList.filter((k) => {
    if (k.status !== 'sedang_berkunjung') return false;
    const hours = (nowTick - new Date(k.waktu_datang).getTime()) / 3600000;
    return hours >= settings.batas_jam_peringatan;
  }).length;

  const activeNav = NAV_ITEMS.find((n) => n.id === currentPage);
  const logoSrc = settings.logo_url?.trim() ? settings.logo_url : EMBLEM_SRC;

  const handleSelectPage = (page: AppPage) => {
    onNavigate(page);
    setDrawerOpen(false);
  };

  // Maksimum 4 item cepat di bottom bar mobile, sisanya lewat drawer
  const mobileQuickItems = allowedNavItems.slice(0, 4);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Banner Mode Demo jika kredensial Supabase belum diisi */}
      {isDemoMode && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-xs text-amber-900 flex items-center justify-center gap-2 no-print">
          <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0" />
          <span>
            <strong>Mode Demo</strong> — Aplikasi berjalan dengan data ilustrasi di memori karena kredensial Supabase belum dikonfigurasi.
          </span>
        </div>
      )}

      <div className="flex-1 flex min-h-0">
        {/* Sidebar Desktop */}
        <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-emerald-950 text-emerald-50 border-r border-emerald-900 no-print">
          <div className="p-5 border-b border-emerald-900/80 flex items-center gap-3">
            <img
              src={logoSrc}
              alt="Logo Pondok Pesantren"
              referrerPolicy="no-referrer"
              className="w-10 h-10 rounded-lg object-cover bg-white border border-amber-400/50 shrink-0"
            />
            <div className="min-w-0">
              <p className="font-serif text-base font-bold tracking-tight text-white truncate">
                SIBUKU
              </p>
              <p className="text-xs text-emerald-200/80 truncate">{settings.nama_pondok}</p>
            </div>
          </div>

          <nav className="flex-1 p-3 space-y-1 overflow-y-auto" aria-label="Menu utama">
            {allowedNavItems.map((item) => {
              const Icon = item.icon;
              const isActive = currentPage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectPage(item.id)}
                  className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors text-left ${
                    isActive
                      ? 'bg-emerald-800 text-white shadow-xs'
                      : 'text-emerald-100/85 hover:bg-emerald-900/80 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-amber-300' : 'text-emerald-300/80'}`} />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.id === 'tamu-aktif' && activeCount > 0 && (
                    <span
                      className={`text-xs font-mono tabular-nums px-1.5 py-0.5 rounded ${
                        overdueCount > 0
                          ? 'bg-amber-500 text-slate-950 font-semibold'
                          : 'bg-emerald-900 text-emerald-100'
                      }`}
                    >
                      {activeCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="p-4 border-t border-emerald-900/80">
            <div className="px-2 py-2 rounded-lg bg-emerald-900/50 border border-emerald-800/60">
              <p className="text-sm font-semibold text-white truncate">{currentUser.nama_lengkap}</p>
              <p className="text-xs text-amber-300/90 mt-0.5 truncate">
                {ROLE_LABELS[currentUser.peran]}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void logout()}
              className="mt-3 w-full flex items-center justify-center gap-2 px-3.5 py-2.5 text-sm font-medium text-emerald-100 bg-emerald-900/60 hover:bg-emerald-800 rounded-lg border border-emerald-800 transition-colors"
            >
              <LogOut className="w-4 h-4" />
              <span>Keluar</span>
            </button>
          </div>
        </aside>

        {/* Drawer Navigasi Mobile/Tablet */}
        {drawerOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex no-print">
            <div
              className="fixed inset-0 bg-slate-900/50"
              onClick={() => setDrawerOpen(false)}
              aria-hidden="true"
            />
            <aside className="relative w-72 max-w-[85vw] bg-emerald-950 text-emerald-50 flex flex-col h-full shadow-xl">
              <div className="p-4 border-b border-emerald-900 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <img
                    src={logoSrc}
                    alt="Logo Pondok Pesantren"
                    referrerPolicy="no-referrer"
                    className="w-9 h-9 rounded-lg object-cover bg-white shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="font-serif text-base font-bold text-white">SIBUKU</p>
                    <p className="text-xs text-emerald-200/80 truncate">{settings.nama_pondok}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Tutup menu"
                  className="p-2 text-emerald-200 hover:text-white rounded-lg"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
                {allowedNavItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = currentPage === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectPage(item.id)}
                      className={`w-full flex items-center justify-between gap-2 px-3.5 py-3 rounded-lg text-sm font-medium transition-colors text-left ${
                        isActive
                          ? 'bg-emerald-800 text-white'
                          : 'text-emerald-100/90 hover:bg-emerald-900'
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <Icon className="w-4 h-4 shrink-0" />
                        <span>{item.label}</span>
                      </span>
                      {item.id === 'tamu-aktif' && activeCount > 0 && (
                        <span className="text-xs font-mono tabular-nums px-1.5 py-0.5 rounded bg-emerald-900 text-emerald-100">
                          {activeCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>
              <div className="p-4 border-t border-emerald-900">
                <p className="text-sm font-semibold text-white">{currentUser.nama_lengkap}</p>
                <p className="text-xs text-amber-300 mt-0.5">{ROLE_LABELS[currentUser.peran]}</p>
                <button
                  type="button"
                  onClick={() => void logout()}
                  className="mt-3 w-full flex items-center justify-center gap-2 px-3.5 py-2.5 text-sm font-medium text-white bg-emerald-800 rounded-lg"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Keluar</span>
                </button>
              </div>
            </aside>
          </div>
        )}

        {/* Area Konten Utama */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Header Kontekstual (1 baris, ringkas) */}
          <header className="bg-white border-b border-slate-200 px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4 no-print">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-label="Buka menu navigasi"
                className="lg:hidden p-2 -ml-1 rounded-lg text-slate-700 hover:bg-slate-100"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <span className="truncate">{settings.nama_pondok}</span>
                  <span aria-hidden="true">/</span>
                  <span className="text-emerald-800 font-medium whitespace-nowrap">
                    {activeNav?.label}
                  </span>
                </div>
                <h1 className="text-lg sm:text-xl font-bold text-slate-900 truncate">
                  {activeNav?.label}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              {canAccessPage('pendaftaran', currentUser.peran, settings) &&
                currentPage !== 'pendaftaran' && (
                  <button
                    type="button"
                    onClick={() => onNavigate('pendaftaran')}
                    className="px-4 py-2 text-sm font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors whitespace-nowrap shrink-0 flex items-center gap-2"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span className="hidden sm:inline">Daftar Tamu Baru</span>
                    <span className="sm:hidden">Daftar</span>
                  </button>
                )}
            </div>
          </header>

          <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 lg:pb-8 max-w-7xl w-full mx-auto">
            {children}
          </main>

          {/* Footer Catatan Penting */}
          <footer className="border-t border-slate-200 bg-white px-4 sm:px-6 py-4 text-xs text-slate-600 no-print mb-16 lg:mb-0">
            <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <p>
                <strong>Catatan Penting:</strong> SIBUKU adalah alat bantu pemantauan administrasi. Aplikasi tidak mengetahui posisi fisik tamu dan tidak menggantikan pengawasan langsung petugas keamanan.
              </p>
              <p className="text-slate-500 sm:text-right">
                SIBUKU · {settings.nama_pondok}
              </p>
            </div>
          </footer>
        </div>
      </div>

      {/* Navigasi Bawah Mobile */}
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-slate-200 grid grid-cols-4 no-print"
        aria-label="Navigasi cepat mobile"
      >
        {mobileQuickItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentPage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectPage(item.id)}
              className={`flex flex-col items-center justify-center py-2 px-1 text-[11px] font-medium min-h-[56px] ${
                isActive ? 'text-emerald-800 bg-emerald-50/70' : 'text-slate-600'
              }`}
            >
              <Icon className="w-5 h-5 mb-0.5" />
              <span className="truncate max-w-full">{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
