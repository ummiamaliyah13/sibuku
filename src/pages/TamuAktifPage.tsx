import React, {useMemo, useState} from 'react';
import {AlertTriangle, ClipboardCheck, Search, UserCheck} from 'lucide-react';
import {useSibuku} from '../context/SibukuContext';
import {ConfirmDialog, EmptyState, StatusBadge, TableSkeleton} from '../components/ui';
import {
  formatDuration,
  formatTanggalWaktuWIB,
  getDurationMinutes,
  getWibDateKey,
} from '../lib/formatters';
import {canCheckoutGuest, canRegisterGuest} from '../lib/permissions';
import {GUEST_CATEGORIES, type AppPage, type KunjunganLengkap} from '../types/sibuku';

export function TamuAktifPage({onNavigate}: {onNavigate: (page: AppPage) => void}) {
  const {kunjunganList, settings, currentUser, isLoading, nowTick, checkoutVisit} = useSibuku();

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('semua');
  const [dateFilter, setDateFilter] = useState<string>('');
  const [checkoutTarget, setCheckoutTarget] = useState<KunjunganLengkap | null>(null);
  const [processing, setProcessing] = useState(false);

  const canCheckout = currentUser ? canCheckoutGuest(currentUser.peran, settings) : false;
  const canRegister = currentUser ? canRegisterGuest(currentUser.peran, settings) : false;

  const activeVisits = useMemo(() => {
    const q = search.trim().toLowerCase();
    return kunjunganList.filter((k) => {
      if (k.status !== 'sedang_berkunjung') return false;
      if (categoryFilter !== 'semua' && k.tamu.kategori !== categoryFilter) return false;
      if (dateFilter && getWibDateKey(k.waktu_datang) !== dateFilter) return false;
      if (q) {
        const hay = `${k.tamu.nama} ${k.orang_dikunjungi} ${k.tujuan} ${k.tamu.telepon}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [kunjunganList, search, categoryFilter, dateFilter]);

  const handleConfirmCheckout = async () => {
    if (!checkoutTarget) return;
    setProcessing(true);
    await checkoutVisit(checkoutTarget.id);
    setProcessing(false);
    setCheckoutTarget(null);
  };

  if (isLoading) {
    return <TableSkeleton rows={6} cols={6} />;
  }

  return (
    <div className="space-y-5">
      {/* Catatan Keamanan Wajib */}
      <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-start gap-3">
        <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
        <div className="text-xs sm:text-sm text-amber-950 leading-relaxed">
          <strong>Perhatian:</strong> Status peringatan hanya berarti belum ada pencatatan kepulangan; petugas keamanan tetap perlu memeriksa langsung.
        </div>
      </div>

      {/* Filter & Pencarian */}
      <section className="bg-white border border-slate-200 rounded-xl p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="lg:col-span-2 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama tamu, orang dikunjungi, atau tujuan..."
              aria-label="Cari tamu aktif"
              className="w-full pl-10 pr-4 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700"
            />
          </div>

          <div>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filter kategori tamu"
              className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700"
            >
              <option value="semua">Semua Kategori</option>
              {GUEST_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              aria-label="Filter tanggal kedatangan"
              className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700"
            />
            {dateFilter && (
              <button
                type="button"
                onClick={() => setDateFilter('')}
                className="px-2.5 py-2.5 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-100 whitespace-nowrap"
              >
                Reset
              </button>
            )}
          </div>
        </div>
      </section>

      {activeVisits.length === 0 ? (
        <EmptyState
          icon={UserCheck}
          title="Tidak ada tamu yang sedang berkunjung"
          description="Semua tamu yang terdaftar sudah mencatat kepulangan atau tidak ada data yang cocok dengan filter pencarian."
          action={
            canRegister ? (
              <button
                type="button"
                onClick={() => onNavigate('pendaftaran')}
                className="px-4 py-2.5 text-sm font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg"
              >
                Daftarkan Tamu Baru
              </button>
            ) : undefined
          }
        />
      ) : (
        <>
          {/* Tampilan Tabel Desktop */}
          <div className="hidden md:block bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <th className="py-3.5 px-4">Tamu</th>
                    <th className="py-3.5 px-4">Kategori</th>
                    <th className="py-3.5 px-4">Orang Dikunjungi & Tujuan</th>
                    <th className="py-3.5 px-4">Waktu Datang</th>
                    <th className="py-3.5 px-4">Durasi</th>
                    <th className="py-3.5 px-4">Status</th>
                    {canCheckout && <th className="py-3.5 px-4 text-right">Aksi</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {activeVisits.map((visit) => {
                    const mins = getDurationMinutes(visit.waktu_datang, null, nowTick);
                    const isOverdue = mins >= settings.batas_jam_peringatan * 60;
                    return (
                      <tr
                        key={visit.id}
                        className={isOverdue ? 'bg-amber-50/40 hover:bg-amber-50/70' : 'hover:bg-slate-50'}
                      >
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-3">
                            {visit.tamu.foto_url && (
                              <img
                                src={visit.tamu.foto_url}
                                alt={visit.tamu.nama}
                                referrerPolicy="no-referrer"
                                className="w-9 h-9 rounded-lg object-cover border border-slate-200 shrink-0"
                              />
                            )}
                            <div>
                              <p className="font-semibold text-slate-900">{visit.tamu.nama}</p>
                              <p className="text-xs font-mono text-slate-500">{visit.tamu.telepon}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-slate-700 whitespace-nowrap">
                          {visit.tamu.kategori}
                        </td>
                        <td className="py-3.5 px-4 max-w-xs">
                          <p className="font-medium text-slate-900">{visit.orang_dikunjungi}</p>
                          <p className="text-xs text-slate-600 line-clamp-2">{visit.tujuan}</p>
                        </td>
                        <td className="py-3.5 px-4 font-mono tabular-nums text-xs text-slate-700 whitespace-nowrap">
                          {formatTanggalWaktuWIB(visit.waktu_datang)}
                        </td>
                        <td className="py-3.5 px-4 font-mono tabular-nums text-xs font-medium text-slate-900 whitespace-nowrap">
                          {formatDuration(mins)}
                        </td>
                        <td className="py-3.5 px-4">
                          {isOverdue ? (
                            <StatusBadge variant="warning" label="Perlu diperiksa" />
                          ) : (
                            <StatusBadge variant="active" label="Aktif" />
                          )}
                        </td>
                        {canCheckout && (
                          <td className="py-3.5 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => setCheckoutTarget(visit)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors whitespace-nowrap"
                            >
                              <ClipboardCheck className="w-4 h-4" />
                              <span>Catat Kepulangan</span>
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Tampilan Kartu Mobile / Tablet */}
          <div className="grid grid-cols-1 gap-3 md:hidden">
            {activeVisits.map((visit) => {
              const mins = getDurationMinutes(visit.waktu_datang, null, nowTick);
              const isOverdue = mins >= settings.batas_jam_peringatan * 60;
              return (
                <article
                  key={visit.id}
                  className={`rounded-xl border p-4 space-y-3 ${
                    isOverdue ? 'bg-amber-50/50 border-amber-300' : 'bg-white border-slate-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-semibold text-slate-900">{visit.tamu.nama}</h3>
                      <p className="text-xs text-slate-600 mt-0.5">
                        {visit.tamu.kategori} · {visit.tamu.telepon}
                      </p>
                    </div>
                    {isOverdue ? (
                      <StatusBadge variant="warning" label="Perlu diperiksa" />
                    ) : (
                      <StatusBadge variant="active" label="Aktif" />
                    )}
                  </div>

                  <div className="text-xs text-slate-700 space-y-1">
                    <p>
                      <span className="text-slate-500">Menemui:</span>{' '}
                      <span className="font-medium text-slate-900">{visit.orang_dikunjungi}</span>
                    </p>
                    <p>
                      <span className="text-slate-500">Tujuan:</span> {visit.tujuan}
                    </p>
                    <p className="font-mono tabular-nums">
                      <span className="text-slate-500 font-sans">Datang:</span>{' '}
                      {formatTanggalWaktuWIB(visit.waktu_datang)}
                    </p>
                    <p className="font-mono tabular-nums font-semibold text-slate-900">
                      <span className="text-slate-500 font-sans font-normal">Durasi:</span>{' '}
                      {formatDuration(mins)}
                    </p>
                  </div>

                  {canCheckout && (
                    <button
                      type="button"
                      onClick={() => setCheckoutTarget(visit)}
                      className="w-full py-3 px-4 text-sm font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg flex items-center justify-center gap-2 min-h-[44px]"
                    >
                      <ClipboardCheck className="w-4 h-4" />
                      <span>Catat Kepulangan</span>
                    </button>
                  )}
                </article>
              );
            })}
          </div>
        </>
      )}

      <ConfirmDialog
        open={Boolean(checkoutTarget)}
        title="Konfirmasi Kepulangan Tamu"
        confirmLabel="Ya, Catat Kepulangan"
        isBusy={processing}
        onCancel={() => setCheckoutTarget(null)}
        onConfirm={() => void handleConfirmCheckout()}
        message={
          checkoutTarget && (
            <div className="space-y-2">
              <p>
                Apakah Anda yakin ingin mencatat kepulangan untuk tamu berikut?
              </p>
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs space-y-1">
                <p className="font-semibold text-slate-900">{checkoutTarget.tamu.nama}</p>
                <p className="text-slate-600">Menemui: {checkoutTarget.orang_dikunjungi}</p>
                <p className="font-mono text-slate-600">
                  Datang: {formatTanggalWaktuWIB(checkoutTarget.waktu_datang)}
                </p>
              </div>
              <p className="text-xs text-slate-500">
                Pencatatan kepulangan hanya dapat dilakukan satu kali dan waktu pulang ditetapkan otomatis oleh sistem.
              </p>
            </div>
          )
        }
      />
    </div>
  );
}
