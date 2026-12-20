import React, {useMemo, useState} from 'react';
import {Download, FileText, Info, Printer} from 'lucide-react';
import {jsPDF} from 'jspdf';
import autoTable from 'jspdf-autotable';
import {useSibuku} from '../context/SibukuContext';
import {EmptyState} from '../components/ui';
import {
  formatDuration,
  formatTanggalWaktuWIB,
  formatTanggalWIB,
  getDurationMinutes,
  getWibDateKey,
} from '../lib/formatters';
import {isReportScopedToOwnRecords} from '../lib/permissions';
import {GUEST_CATEGORIES} from '../types/sibuku';

type PeriodeType = 'harian' | 'mingguan' | 'bulanan' | 'rentang';

export function LaporanPage() {
  const {kunjunganList, currentUser, settings, nowTick, addToast} = useSibuku();

  const todayKey = getWibDateKey(new Date(nowTick));
  const [periode, setPeriode] = useState<PeriodeType>('mingguan');
  const [kategori, setKategori] = useState<string>('semua');
  const [customFrom, setCustomFrom] = useState<string>(todayKey);
  const [customTo, setCustomTo] = useState<string>(todayKey);

  const isScoped = currentUser ? isReportScopedToOwnRecords(currentUser.peran, settings) : false;

  const {startDateKey, endDateKey, periodeLabel} = useMemo(() => {
    const now = new Date(nowTick);
    if (periode === 'harian') {
      return {
        startDateKey: todayKey,
        endDateKey: todayKey,
        periodeLabel: `Harian (${formatTanggalWIB(now)})`,
      };
    }
    if (periode === 'mingguan') {
      const start = new Date(nowTick - 6 * 24 * 3600 * 1000);
      return {
        startDateKey: getWibDateKey(start),
        endDateKey: todayKey,
        periodeLabel: `Mingguan (${formatTanggalWIB(start)} – ${formatTanggalWIB(now)})`,
      };
    }
    if (periode === 'bulanan') {
      const monthPrefix = todayKey.slice(0, 7);
      return {
        startDateKey: `${monthPrefix}-01`,
        endDateKey: `${monthPrefix}-31`,
        periodeLabel: `Bulanan (${formatTanggalWIB(now).split(' ').slice(1).join(' ')})`,
      };
    }
    return {
      startDateKey: customFrom || '2000-01-01',
      endDateKey: customTo || '2099-12-31',
      periodeLabel: `Rentang (${customFrom || '...'} s.d. ${customTo || '...'})`,
    };
  }, [periode, todayKey, nowTick, customFrom, customTo]);

  const reportRows = useMemo(() => {
    return kunjunganList.filter((k) => {
      if (isScoped && currentUser) {
        if (k.petugas_masuk_id !== currentUser.id) return false;
      }
      if (kategori !== 'semua' && k.tamu.kategori !== kategori) return false;
      const dKey = getWibDateKey(k.waktu_datang);
      if (dKey < startDateKey || dKey > endDateKey) return false;
      return true;
    });
  }, [kunjunganList, isScoped, currentUser, kategori, startDateKey, endDateKey]);

  const summary = useMemo(() => {
    const byCategory = new Map<string, number>();
    for (const cat of GUEST_CATEGORIES) {
      byCategory.set(cat, 0);
    }
    let completedCount = 0;
    let totalCompletedMins = 0;

    for (const k of reportRows) {
      byCategory.set(k.tamu.kategori, (byCategory.get(k.tamu.kategori) ?? 0) + 1);
      if (k.status === 'sudah_pulang' && k.waktu_pulang) {
        completedCount += 1;
        totalCompletedMins += getDurationMinutes(k.waktu_datang, k.waktu_pulang, nowTick);
      }
    }

    const avgMins = completedCount > 0 ? Math.round(totalCompletedMins / completedCount) : 0;
    return {
      total: reportRows.length,
      completedCount,
      avgDurationLabel: completedCount > 0 ? formatDuration(avgMins) : '—',
      categoryBreakdown: Array.from(byCategory.entries()).filter(([, v]) => v > 0),
    };
  }, [reportRows, nowTick]);

  const handleExportPdf = () => {
    const doc = new jsPDF({orientation: 'landscape', unit: 'mm', format: 'a4'});

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text(`SIBUKU — ${settings.nama_pondok}`, 14, 15);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text(`Laporan Kunjungan Tamu · Periode: ${periodeLabel}`, 14, 21);
    doc.text(
      `Kategori: ${kategori === 'semua' ? 'Semua Kategori' : kategori} · Dicetak: ${formatTanggalWaktuWIB(new Date())}`,
      14,
      26,
    );
    doc.text(
      `Total Kunjungan: ${summary.total} · Rata-rata Durasi (Selesai): ${summary.avgDurationLabel}`,
      14,
      31,
    );

    autoTable(doc, {
      startY: 36,
      head: [['No', 'Nama Tamu', 'Kategori', 'Orang Dikunjungi', 'Tujuan', 'Waktu Datang', 'Waktu Pulang', 'Durasi']],
      body: reportRows.map((row, idx) => [
        String(idx + 1),
        row.tamu.nama,
        row.tamu.kategori,
        row.orang_dikunjungi,
        row.tujuan,
        formatTanggalWaktuWIB(row.waktu_datang),
        row.waktu_pulang ? formatTanggalWaktuWIB(row.waktu_pulang) : 'Masih berkunjung',
        formatDuration(getDurationMinutes(row.waktu_datang, row.waktu_pulang, nowTick)),
      ]),
      styles: {fontSize: 8, cellPadding: 2.5},
      headStyles: {fillColor: [6, 95, 70], textColor: 255},
    });

    doc.save(`Laporan-SIBUKU-${todayKey}.pdf`);
    addToast({type: 'success', title: 'Laporan PDF diunduh'});
  };

  const handleExportCsv = () => {
    const headers = [
      'No',
      'Nama Tamu',
      'Telepon',
      'Kategori',
      'Alamat',
      'Orang Dikunjungi',
      'Tujuan',
      'Waktu Datang (WIB)',
      'Waktu Pulang (WIB)',
      'Durasi',
      'Status',
      'Petugas Pencatat',
    ];

    const escapeCsv = (val: string) => `"${val.replace(/"/g, '""')}"`;

    const lines = [
      headers.map(escapeCsv).join(','),
      ...reportRows.map((row, idx) => {
        const mins = getDurationMinutes(row.waktu_datang, row.waktu_pulang, nowTick);
        const cols = [
          String(idx + 1),
          row.tamu.nama,
          row.tamu.telepon,
          row.tamu.kategori,
          row.tamu.alamat,
          row.orang_dikunjungi,
          row.tujuan,
          formatTanggalWaktuWIB(row.waktu_datang),
          row.waktu_pulang ? formatTanggalWaktuWIB(row.waktu_pulang) : '-',
          formatDuration(mins),
          row.status === 'sudah_pulang' ? 'Sudah Pulang' : 'Sedang Berkunjung',
          row.petugas_masuk_nama,
        ];
        return cols.map(escapeCsv).join(',');
      }),
    ];

    const bom = '\uFEFF';
    const blob = new Blob([bom + lines.join('\n')], {type: 'text/csv;charset=utf-8;'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Laporan-SIBUKU-${todayKey}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    addToast({type: 'success', title: 'Laporan CSV diekspor'});
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6 print-container">
      {/* Kop Cetak (Hanya tampil saat print) */}
      <div className="hidden print-only border-b-2 border-emerald-900 pb-4 mb-4">
        <h1 className="font-serif text-xl font-bold text-slate-900">
          SIBUKU — {settings.nama_pondok}
        </h1>
        <p className="text-sm text-slate-700 mt-1">
          Laporan Kunjungan Tamu · Periode: {periodeLabel}
        </p>
        <p className="text-xs text-slate-600 mt-0.5">
          Dicetak pada {formatTanggalWaktuWIB(new Date())} oleh {currentUser?.nama_lengkap}
        </p>
      </div>

      {isScoped && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex items-start gap-3 no-print">
          <Info className="w-5 h-5 text-emerald-800 shrink-0 mt-0.5" />
          <p className="text-xs sm:text-sm text-emerald-950">
            <strong>Cakupan Laporan Terbatas:</strong> Sesuai peran Anda, laporan ini hanya menampilkan kunjungan yang Anda catat sendiri.
          </p>
        </div>
      )}

      {/* Kontrol Filter & Ekspor */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 no-print">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(
              [
                ['harian', 'Harian'],
                ['mingguan', 'Mingguan'],
                ['bulanan', 'Bulanan'],
                ['rentang', 'Rentang Tanggal'],
              ] as Array<[PeriodeType, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setPeriode(key)}
                className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  periode === key
                    ? 'bg-white text-emerald-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={reportRows.length === 0}
              onClick={handleExportPdf}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg disabled:opacity-50 whitespace-nowrap"
            >
              <FileText className="w-4 h-4" />
              <span>Unduh PDF</span>
            </button>
            <button
              type="button"
              disabled={reportRows.length === 0}
              onClick={handlePrint}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg disabled:opacity-50 whitespace-nowrap"
            >
              <Printer className="w-4 h-4" />
              <span>Cetak</span>
            </button>
            <button
              type="button"
              disabled={reportRows.length === 0}
              onClick={handleExportCsv}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg disabled:opacity-50 whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              <span>Ekspor CSV</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Kategori Tamu
            </label>
            <select
              value={kategori}
              onChange={(e) => setKategori(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg"
            >
              <option value="semua">Semua Kategori</option>
              {GUEST_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          {periode === 'rentang' && (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Dari Tanggal
                </label>
                <input
                  type="date"
                  value={customFrom}
                  onChange={(e) => setCustomFrom(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Sampai Tanggal
                </label>
                <input
                  type="date"
                  value={customTo}
                  onChange={(e) => setCustomTo(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg"
                />
              </div>
            </>
          )}
        </div>
      </section>

      {/* Ringkasan Laporan */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-600">Jumlah Kunjungan</p>
          <p className="mt-2 text-2xl font-bold text-slate-900 font-mono tabular-nums">
            {summary.total}
          </p>
          <p className="mt-1 text-xs text-slate-500">{periodeLabel}</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-600">Rata-rata Durasi Kunjungan</p>
          <p className="mt-2 text-2xl font-bold text-emerald-800 font-mono tabular-nums">
            {summary.avgDurationLabel}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Dari {summary.completedCount} kunjungan selesai
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-600">Jumlah per Kategori</p>
          {summary.categoryBreakdown.length === 0 ? (
            <p className="mt-2 text-xs text-slate-500">Belum ada data pada periode ini.</p>
          ) : (
            <div className="mt-2 space-y-1 text-xs">
              {summary.categoryBreakdown.map(([cat, count]) => (
                <div key={cat} className="flex items-center justify-between gap-2">
                  <span className="text-slate-700 truncate">{cat}</span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900">
                    {count}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Tabel Detail Laporan */}
      {reportRows.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="Tidak ada kunjungan pada periode ini"
          description="Silakan ubah filter periode atau kategori untuk menampilkan data laporan."
        />
      ) : (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Tabel Detail Laporan Kunjungan</h2>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              {reportRows.length} baris
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">No</th>
                  <th className="py-3 px-4">Nama Tamu</th>
                  <th className="py-3 px-4">Kategori</th>
                  <th className="py-3 px-4">Orang Dikunjungi</th>
                  <th className="py-3 px-4">Tujuan</th>
                  <th className="py-3 px-4">Waktu Datang</th>
                  <th className="py-3 px-4">Waktu Pulang</th>
                  <th className="py-3 px-4">Durasi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {reportRows.map((row, idx) => {
                  const mins = getDurationMinutes(row.waktu_datang, row.waktu_pulang, nowTick);
                  return (
                    <tr key={row.id}>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                        {row.tamu.nama}
                      </td>
                      <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                        {row.tamu.kategori}
                      </td>
                      <td className="py-3 px-4 text-slate-700">{row.orang_dikunjungi}</td>
                      <td className="py-3 px-4 text-slate-700">{row.tujuan}</td>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                        {formatTanggalWaktuWIB(row.waktu_datang)}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                        {row.waktu_pulang ? formatTanggalWaktuWIB(row.waktu_pulang) : 'Masih berkunjung'}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-800 whitespace-nowrap">
                        {formatDuration(mins)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
