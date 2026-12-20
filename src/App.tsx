import React, {useEffect, useState} from 'react';
import {SibukuProvider, useSibuku} from './context/SibukuContext';
import {Layout} from './components/Layout';
import {ToastContainer} from './components/ui';
import {canAccessPage} from './lib/permissions';
import {LoginPage} from './pages/LoginPage';
import {DashboardPage} from './pages/DashboardPage';
import {PendaftaranPage} from './pages/PendaftaranPage';
import {TamuAktifPage} from './pages/TamuAktifPage';
import {CatatKepulanganPage} from './pages/CatatKepulanganPage';
import {RiwayatPage} from './pages/RiwayatPage';
import {LaporanPage} from './pages/LaporanPage';
import {KelolaAkunPage} from './pages/KelolaAkunPage';
import {PengaturanPage} from './pages/PengaturanPage';
import {LogAktivitasPage} from './pages/LogAktivitasPage';
import type {AppPage} from './types/sibuku';

function SibukuRouter() {
  const {currentUser, settings, isLoading, toasts, dismissToast} = useSibuku();
  const [currentPage, setCurrentPage] = useState<AppPage>('dashboard');

  // Route guard otomatis: kembalikan ke dashboard jika hak akses halaman berubah
  useEffect(() => {
    if (!currentUser) {
      setCurrentPage('dashboard');
      return;
    }
    if (!canAccessPage(currentPage, currentUser.peran, settings)) {
      setCurrentPage('dashboard');
    }
  }, [currentUser, currentPage, settings]);

  const handleNavigate = (page: AppPage) => {
    if (!currentUser) return;
    if (!canAccessPage(page, currentUser.peran, settings)) {
      setCurrentPage('dashboard');
      return;
    }
    setCurrentPage(page);
  };

  if (isLoading && !currentUser) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-center space-y-2">
          <div className="w-8 h-8 border-2 border-emerald-800 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm text-slate-600">Memuat SIBUKU...</p>
        </div>
      </div>
    );
  }

  return (
    <>
      {!currentUser ? (
        <LoginPage />
      ) : (
        <Layout currentPage={currentPage} onNavigate={handleNavigate}>
          {currentPage === 'dashboard' && <DashboardPage onNavigate={handleNavigate} />}
          {currentPage === 'pendaftaran' && <PendaftaranPage onNavigate={handleNavigate} />}
          {currentPage === 'tamu-aktif' && <TamuAktifPage onNavigate={handleNavigate} />}
          {currentPage === 'catat-kepulangan' && <CatatKepulanganPage />}
          {currentPage === 'riwayat' && <RiwayatPage />}
          {currentPage === 'laporan' && <LaporanPage />}
          {currentPage === 'kelola-akun' && <KelolaAkunPage />}
          {currentPage === 'pengaturan' && <PengaturanPage />}
          {currentPage === 'log-aktivitas' && <LogAktivitasPage />}
        </Layout>
      )}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}

export default function App() {
  return (
    <SibukuProvider>
      <SibukuRouter />
    </SibukuProvider>
  );
}
