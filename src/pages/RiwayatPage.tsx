import React, {useMemo, useState} from 'react';
import {ChevronLeft, ChevronRight, Edit3, History, Search, X} from 'lucide-react';
import {useSibuku} from '../context/SibukuContext';
import {EmptyState, StatusBadge, TableSkeleton} from '../components/ui';
import {
  formatDuration,
  formatTanggalWaktuWIB,
  getDurationMinutes,
  getWibDateKey,
} from '../lib/formatters';
import {GUEST_CATEGORIES, type KunjunganLengkap, type VisitStatus} from '../types/sibuku';

const PAGE_SIZE = 10;

export function RiwayatPage() {
  const {kunjunganList, settings, currentUser, isLoading, nowTick, correctVisit} = useSibuku();

  const [searchNama, setSearchNama] = useState('');
  const [searchOrang, setSearchOrang] = useState('');
  const [searchTujuan, setSearchTujuan] = useState('');
  const [kategoriFilter, setKategoriFilter] = useState('semua');
  const [statusFilter, setStatusFilter] = useState<'semua' | VisitStatus>('semua');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);

  const [selectedVisit, setSelectedVisit] = useState<KunjunganLengkap | null>(null);
  const [isEditingCorrection, setIsEditingCorrection] = useState(false);
  const [corrOrang, setCorrOrang] = useState('');
  const [corrTujuan, setCorrTujuan] = useState('');
  const [corrStatus, setCorrStatus] = useState<VisitStatus>('sudah_pulang');
  const [corrWaktuPulang, setCorrWaktuPulang] = useState('');
  const [corrAlasan, setCorrAlasan] = useState('');
  const [corrError, setCorrError] = useState<string | null>(null);
  const [savingCorr, setSavingCorr] = useState(false);

  const filtered = useMemo(() => {
    const qNama = searchNama.trim().toLowerCase();
    const qOrang = searchOrang.trim().toLowerCase();
    const qTujuan = searchTujuan.trim().toLowerCase();

    return kunjunganList.filter((k) => {
      if (qNama && !k.tamu.nama.toLowerCase().includes(qNama)) return false;
      if (qOrang && !k.orang_dikunjungi.toLowerCase().includes(qOrang)) return false;
      if (qTujuan && !k.tujuan.toLowerCase().includes(qTujuan)) return false;
      if (kategoriFilter !== 'semua' && k.tamu.kategori !== kategoriFilter) return false;
      if (statusFilter !== 'semua' && k.status !== statusFilter) return false;

      const dateKey = getWibDateKey(k.waktu_datang);
      if (dateFrom && dateKey < dateFrom) return false;
      if (dateTo && dateKey > dateTo) return false;
      return true;
    });
  }, [kunjunganList, searchNama, searchOrang, searchTujuan, kategoriFilter, statusFilter, dateFrom, dateTo]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pagedRows = useMemo(
    () => filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE),
    [filtered, currentPage],
  );

  const openDetail = (visit: KunjunganLengkap) => {
    setSelectedVisit(visit);
    setIsEditingCorrection(false);
    setCorrError(null);
  };

  const startCorrection = () => {
    if (!selectedVisit) return;
    setCorrOrang(selectedVisit.orang_dikunjungi);
    setCorrTujuan(selectedVisit.tujuan);
    setCorrStatus(selectedVisit.status);
    const localIso = selectedVisit.waktu_pulang
      ? new Date(new Date(selectedVisit.waktu_pulang).getTime() + 7 * 3600 * 1000)
          .toISOString()
          .slice(0, 16)
      : new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 16);
    setCorrWaktuPulang(localIso);
    setCorrAlasan('');
    setCorrError(null);
    setIsEditingCorrection(true);
  };

  const handleSaveCorrection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedVisit) return;
    setCorrError(null);

    let isoPulang: string | null = null;
    if (corrStatus === 'sudah_pulang') {
      if (!corrWaktuPulang) {
        setCorrError('Waktu pulang wajib diisi jika status sudah pulang.');
        return;
      }
      // Konversi input WIB (UTC+7) ke UTC ISO
      isoPulang = new Date(`${corrWaktuPulang}:00+07:00`).toISOString();
      if (new Date(isoPulang).getTime() < new Date(selectedVisit.waktu_datang).getTime()) {
        setCorrError('Waktu pulang tidak boleh lebih awal dari waktu datang.');
        return;
      }
    }

    setSavingCorr(true);
    const res = await correctVisit({
      kunjungan_id: selectedVisit.id,
      orang_dikunjungi: corrOrang,
      tujuan: corrTujuan,
      status: corrStatus,
      waktu_pulang: isoPulang,
      alasan: corrAlasan,
    });
    setSavingCorr(false);

    if (!res.ok) {
      setCorrError(res.error ?? 'Gagal menyimpan koreksi.');
      return;
    }

    setSelectedVisit(null);
    setIsEditingCorrection(false);
  };

  const resetFilters = () => {
    setSearchNama('');
    setSearchOrang('');
    setSearchTujuan('');
    setKategoriFilter('semua');
    setStatusFilter('semua');
    setDateFrom('');
    setDateTo('');
    setPage(1);
  };

  if (isLoading) {
    return <TableSkeleton rows={8} cols={7} />;
  }

  return (
    <div className="space-y-5">
      {/* Filter Lengkap */}
      <section className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchNama}
              onChange={(e) => {
                setSearchNama(e.target.value);
                setPage(1);
              }}
              placeholder="Cari nama tamu..."
              aria-label="Filter nama tamu"
              className="w-full pl-10 pr-3.5 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700"
            />
          </div>
          <input
            type="text"
            value={searchOrang}
            onChange={(e) => {
              setSearchOrang(e.target.value);
              setPage(1);
            }}
            placeholder="Filter orang yang dikunjungi..."
            aria-label="Filter orang yang dikunjungi"
            className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700"
          />
          <input
            type="text"
            value={searchTujuan}
            onChange={(e) => {
              setSearchTujuan(e.target.value);
              setPage(1);
            }}
            placeholder="Filter tujuan kunjungan..."
            aria-label="Filter tujuan kunjungan"
            className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-center">
          <select
            value={kategoriFilter}
            onChange={(e) => {
              setKategoriFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter kategori"
            className="px-3.5 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700"
          >
            <option value="semua">Semua Kategori</option>
            {GUEST_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as 'semua' | VisitStatus);
              setPage(1);
            }}
            aria-label="Filter status"
            className="px-3.5 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700"
          >
            <option value="semua">Semua Status</option>
            <option value="sedang_berkunjung">Sedang Berkunjung</option>
            <option value="sudah_pulang">Sudah Pulang</option>
          </select>

          <input
            type="date"
            value={dateFrom}
            onChange={(e) => {
              setDateFrom(e.target.value);
              setPage(1);
            }}
            aria-label="Tanggal mulai"
            className="px-3.5 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700"
          />

          <input
            type="date"
            value={dateTo}
            onChange={(e) => {
              setDateTo(e.target.value);
              setPage(1);
            }}
            aria-label="Tanggal akhir"
            className="px-3.5 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700"
          />

          <button
            type="button"
            onClick={resetFilters}
            className="px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
          >
            Atur Ulang Filter
          </button>
        </div>
      </section>

      {filtered.length === 0 ? (
        <EmptyState
          icon={History}
          title="Riwayat kunjungan tidak ditemukan"
          description="Tidak ada catatan kunjungan yang sesuai dengan kriteria filter saat ini."
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3.5 px-4">Nama Tamu</th>
                  <th className="py-3.5 px-4">Kategori</th>
                  <th className="py-3.5 px-4">Tujuan</th>
                  <th className="py-3.5 px-4">Orang Dikunjungi</th>
                  <th className="py-3.5 px-4">Waktu Datang</th>
                  <th className="py-3.5 px-4">Waktu Pulang</th>
                  <th className="py-3.5 px-4">Durasi</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4">Petugas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {pagedRows.map((visit) => {
                  const mins = getDurationMinutes(visit.waktu_datang, visit.waktu_pulang, nowTick);
                  const isOverdue =
                    visit.status === 'sedang_berkunjung' &&
                    mins >= settings.batas_jam_peringatan * 60;

                  return (
                    <tr
                      key={visit.id}
                      onClick={() => openDetail(visit)}
                      className="hover:bg-emerald-50/50 cursor-pointer transition-colors"
                    >
                      <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                        {visit.tamu.nama}
                      </td>
                      <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                        {visit.tamu.kategori}
                      </td>
                      <td className="py-3 px-4 text-slate-700 max-w-xs truncate">
                        {visit.tujuan}
                      </td>
                      <td className="py-3 px-4 text-slate-700 whitespace-nowrap">
                        {visit.orang_dikunjungi}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                        {formatTanggalWaktuWIB(visit.waktu_datang)}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                        {formatTanggalWaktuWIB(visit.waktu_pulang)}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-800 whitespace-nowrap">
                        {formatDuration(mins)}
                      </td>
                      <td className="py-3 px-4">
                        {visit.status === 'sudah_pulang' ? (
                          <StatusBadge variant="done" label="Sudah Pulang" />
                        ) : isOverdue ? (
                          <StatusBadge variant="warning" label="Perlu diperiksa" />
                        ) : (
                          <StatusBadge variant="active" label="Aktif" />
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                        {visit.petugas_masuk_nama}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="px-4 py-3 border-t border-slate-200 bg-slate-50/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-600">
            <span className="font-mono tabular-nums">
              Menampilkan {(currentPage - 1) * PAGE_SIZE + 1}–
              {Math.min(currentPage * PAGE_SIZE, filtered.length)} dari {filtered.length} kunjungan
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50 flex items-center gap-1"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Sebelumnya</span>
              </button>
              <span className="font-mono tabular-nums px-2">
                Hal {currentPage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-3 py-1.5 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50 flex items-center gap-1"
              >
                <span>Berikutnya</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Detail Kunjungan & Koreksi Admin */}
      {selectedVisit && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg bg-white rounded-xl border border-slate-200 shadow-xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Detail Catatan Kunjungan</h3>
              <button
                type="button"
                onClick={() => setSelectedVisit(null)}
                aria-label="Tutup detail"
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 text-sm">
              {!isEditingCorrection ? (
                <>
                  <div className="flex items-start gap-4">
                    {selectedVisit.tamu.foto_url && (
                      <img
                        src={selectedVisit.tamu.foto_url}
                        alt={selectedVisit.tamu.nama}
                        referrerPolicy="no-referrer"
                        className="w-16 h-16 rounded-xl object-cover border border-slate-200 shrink-0"
                      />
                    )}
                    <div>
                      <p className="text-lg font-bold text-slate-900">{selectedVisit.tamu.nama}</p>
                      <p className="text-xs text-slate-600 mt-0.5">
                        {selectedVisit.tamu.kategori} · {selectedVisit.tamu.telepon}
                      </p>
                      <p className="text-xs text-slate-500 mt-1">{selectedVisit.tamu.alamat}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-slate-100 text-xs">
                    <div>
                      <p className="text-slate-500">Orang yang Dikunjungi</p>
                      <p className="font-semibold text-slate-900 mt-0.5">
                        {selectedVisit.orang_dikunjungi}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500">Status</p>
                      <div className="mt-0.5">
                        {selectedVisit.status === 'sudah_pulang' ? (
                          <StatusBadge variant="done" label="Sudah Pulang" />
                        ) : (
                          <StatusBadge variant="active" label="Sedang Berkunjung" />
                        )}
                      </div>
                    </div>
                    <div>
                      <p className="text-slate-500">Waktu Datang</p>
                      <p className="font-mono text-slate-900 mt-0.5">
                        {formatTanggalWaktuWIB(selectedVisit.waktu_datang)}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500">Waktu Pulang</p>
                      <p className="font-mono text-slate-900 mt-0.5">
                        {formatTanggalWaktuWIB(selectedVisit.waktu_pulang)}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500">Petugas Pencatat Masuk</p>
                      <p className="font-medium text-slate-900 mt-0.5">
                        {selectedVisit.petugas_masuk_nama}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500">Petugas Pencatat Pulang</p>
                      <p className="font-medium text-slate-900 mt-0.5">
                        {selectedVisit.petugas_pulang_nama ?? '—'}
                      </p>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 text-xs">
                    <p className="text-slate-500">Tujuan Kunjungan</p>
                    <p className="text-slate-900 mt-1 leading-relaxed">{selectedVisit.tujuan}</p>
                  </div>

                  {selectedVisit.catatan_koreksi && (
                    <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-950">
                      <strong>Catatan Koreksi Admin:</strong> {selectedVisit.catatan_koreksi}
                    </div>
                  )}

                  {currentUser?.peran === 'admin' && (
                    <div className="pt-3 border-t border-slate-100 flex justify-end">
                      <button
                        type="button"
                        onClick={startCorrection}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-amber-900 bg-amber-50 border border-amber-300 rounded-lg hover:bg-amber-100"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Koreksi Data Kunjungan</span>
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <form onSubmit={handleSaveCorrection} className="space-y-4">
                  <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900">
                    Koreksi data hanya boleh dilakukan oleh Administrator dan alasan koreksi akan tersimpan pada log aktivitas.
                  </div>

                  {corrError && (
                    <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800">
                      {corrError}
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Orang yang Dikunjungi
                    </label>
                    <input
                      type="text"
                      required
                      value={corrOrang}
                      onChange={(e) => setCorrOrang(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Tujuan Kunjungan
                    </label>
                    <textarea
                      rows={2}
                      required
                      value={corrTujuan}
                      onChange={(e) => setCorrTujuan(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Status Kunjungan
                      </label>
                      <select
                        value={corrStatus}
                        onChange={(e) => setCorrStatus(e.target.value as VisitStatus)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      >
                        <option value="sedang_berkunjung">Sedang Berkunjung</option>
                        <option value="sudah_pulang">Sudah Pulang</option>
                      </select>
                    </div>

                    {corrStatus === 'sudah_pulang' && (
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Waktu Pulang (WIB)
                        </label>
                        <input
                          type="datetime-local"
                          value={corrWaktuPulang}
                          onChange={(e) => setCorrWaktuPulang(e.target.value)}
                          className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                        />
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Alasan Koreksi <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={corrAlasan}
                      onChange={(e) => setCorrAlasan(e.target.value)}
                      placeholder="Contoh: Petugas shift sebelumnya lupa mencatat kepulangan pukul 15.00 WIB"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setIsEditingCorrection(false)}
                      className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      disabled={savingCorr}
                      className="px-4 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg disabled:opacity-60"
                    >
                      {savingCorr ? 'Menyimpan...' : 'Simpan Koreksi'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
