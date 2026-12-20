import React, {useMemo} from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {useSibuku} from '../context/SibukuContext';
import {StatusBadge, TableSkeleton} from '../components/ui';
import {
  formatDuration,
  formatJamWIB,
  formatTanggalWIB,
  getDurationMinutes,
  getWibDateKey,
} from '../lib/formatters';
import {GUEST_CATEGORIES, type AppPage} from '../types/sibuku';

const PIE_COLORS = [
  '#065f46', // emerald-800
  '#0d9488', // teal-600
  '#d97706', // amber-600
  '#059669', // emerald-600
  '#b45309', // amber-700
  '#0f766e', // teal-700
  '#64748b', // slate-500
];

export function DashboardPage({onNavigate}: {onNavigate: (page: AppPage) => void}) {
  const {kunjunganList, settings, isLoading, isDemoMode, nowTick} = useSibuku();

  const todayKey = getWibDateKey(new Date(nowTick));

  const stats = useMemo(() => {
    const todayVisits = kunjunganList.filter((k) => getWibDateKey(k.waktu_datang) === todayKey);
    const activeVisits = kunjunganList.filter((k) => k.status === 'sedang_berkunjung');
    const doneToday = todayVisits.filter((k) => k.status === 'sudah_pulang');
    const overdueVisits = activeVisits.filter((k) => {
      const minutes = getDurationMinutes(k.waktu_datang, null, nowTick);
      return minutes >= settings.batas_jam_peringatan * 60;
    });
    return {
      totalToday: todayVisits.length,
      activeCount: activeVisits.length,
      doneTodayCount: doneToday.length,
      overdueVisits,
    };
  }, [kunjunganList, todayKey, nowTick, settings.batas_jam_peringatan]);

  // Grafik batang 7 hari terakhir
  const sevenDayData = useMemo(() => {
    const result: Array<{tanggal: string; jumlah: number}> = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(nowTick - i * 24 * 3600 * 1000);
      const key = getWibDateKey(d);
      const labelShort = formatTanggalWIB(d).split(' ').slice(0, 2).join(' ');
      const count = kunjunganList.filter((k) => getWibDateKey(k.waktu_datang) === key).length;
      result.push({tanggal: labelShort, jumlah: count});
    }
    return result;
  }, [kunjunganList, nowTick]);

  // Grafik donat kategori tamu
  const categoryData = useMemo(() => {
    const counts = new Map<string, number>();
    for (const cat of GUEST_CATEGORIES) {
      counts.set(cat, 0);
    }
    for (const k of kunjunganList) {
      counts.set(k.tamu.kategori, (counts.get(k.tamu.kategori) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([name, value]) => ({name, value}))
      .filter((d) => d.value > 0);
  }, [kunjunganList]);

  const recentVisits = useMemo(() => kunjunganList.slice(0, 8), [kunjunganList]);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-28 bg-white border border-slate-200 rounded-xl animate-pulse" />
          ))}
        </div>
        <TableSkeleton rows={6} cols={5} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {isDemoMode && (
        <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 text-xs text-slate-600 flex items-center justify-between gap-3">
          <span>
            Data pada ringkasan ini adalah <strong>data ilustrasi</strong> untuk demonstrasi SIBUKU.
          </span>
          <span className="font-mono text-slate-500 whitespace-nowrap">
            Batas peringatan: {settings.batas_jam_peringatan} jam
          </span>
        </div>
      )}

      {/* 4 Kartu Ringkasan */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-600">Total Kunjungan Hari Ini</span>
            <Users className="w-5 h-5 text-emerald-700" />
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900 font-mono tabular-nums">
            {stats.totalToday}
          </p>
          <p className="mt-1 text-xs text-slate-500">Tercatat hari ini (WIB)</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-600">Tamu Sedang Berkunjung</span>
            <UserCheck className="w-5 h-5 text-emerald-700" />
          </div>
          <p className="mt-3 text-3xl font-bold text-emerald-800 font-mono tabular-nums">
            {stats.activeCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">Belum mencatat kepulangan</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-600">Tamu Sudah Pulang</span>
            <CheckCircle2 className="w-5 h-5 text-slate-600" />
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900 font-mono tabular-nums">
            {stats.doneTodayCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">Kunjungan selesai hari ini</p>
        </div>

        <div
          className={`rounded-xl p-5 border ${
            stats.overdueVisits.length > 0
              ? 'bg-amber-50 border-amber-300'
              : 'bg-white border-slate-200'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-700">Perlu Diperiksa</span>
            <AlertTriangle
              className={`w-5 h-5 ${
                stats.overdueVisits.length > 0 ? 'text-amber-700' : 'text-slate-400'
              }`}
            />
          </div>
          <p
            className={`mt-3 text-3xl font-bold font-mono tabular-nums ${
              stats.overdueVisits.length > 0 ? 'text-amber-900' : 'text-slate-900'
            }`}
          >
            {stats.overdueVisits.length}
          </p>
          <p className="mt-1 text-xs text-slate-600">
            Melewati batas {settings.batas_jam_peringatan} jam
          </p>
        </div>
      </div>

      {/* Panel Pemberitahuan Kunjungan Melewati Batas Waktu */}
      {stats.overdueVisits.length > 0 && (
        <div className="bg-amber-50 border border-amber-300 rounded-xl p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Clock className="w-5 h-5 text-amber-800 shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-semibold text-amber-950">
                  Pemberitahuan: {stats.overdueVisits.length} tamu melewati batas waktu {settings.batas_jam_peringatan} jam
                </h2>
                <p className="text-xs text-amber-900 mt-1">
                  {stats.overdueVisits
                    .map(
                      (v) =>
                        `${v.tamu.nama} (${formatDuration(getDurationMinutes(v.waktu_datang, null, nowTick))})`,
                    )
                    .join(' · ')}
                  . Petugas keamanan perlu memeriksa langsung atau memperbarui status kepulangan.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('tamu-aktif')}
              className="px-4 py-2 text-xs font-semibold text-amber-950 bg-amber-200/80 hover:bg-amber-300 rounded-lg transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
            >
              <span>Periksa Tamu Aktif</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Grafik Batang 7 Hari & Grafik Donat Kategori */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Kunjungan 7 Hari Terakhir
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Jumlah tamu masuk per hari (zona waktu WIB)
              </p>
            </div>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={sevenDayData} margin={{top: 8, right: 12, left: -16, bottom: 0}}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="tanggal" tick={{fontSize: 12, fill: '#475569'}} />
                <YAxis allowDecimals={false} tick={{fontSize: 12, fill: '#475569'}} />
                <Tooltip
                  formatter={(value: unknown) => [`${value} kunjungan`, 'Jumlah']}
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="jumlah" fill="#065f46" radius={[6, 6, 0, 0]} maxBarSize={42} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-slate-900">
              Komposisi Kategori Tamu
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Sebaran seluruh kunjungan berdasarkan kategori
            </p>
          </div>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={categoryData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={52}
                  outerRadius={80}
                  paddingAngle={2}
                >
                  {categoryData.map((_, idx) => (
                    <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value: unknown, name: unknown) => [`${value} tamu`, String(name)]}
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12px',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
            {categoryData.map((entry, idx) => (
              <div key={entry.name} className="flex items-center justify-between gap-2 min-w-0">
                <span className="flex items-center gap-1.5 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-xs shrink-0"
                    style={{backgroundColor: PIE_COLORS[idx % PIE_COLORS.length]}}
                  />
                  <span className="text-slate-700 truncate">{entry.name}</span>
                </span>
                <span className="font-mono tabular-nums text-slate-900 font-medium">
                  {entry.value}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Daftar Kunjungan Terbaru */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Kunjungan Terbaru</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              8 catatan kedatangan terakhir di pondok pesantren
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('riwayat')}
            className="text-sm font-medium text-emerald-800 hover:text-emerald-950 whitespace-nowrap"
          >
            Lihat Semua Riwayat →
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Nama Tamu</th>
                <th className="py-3 px-4">Kategori</th>
                <th className="py-3 px-4">Orang Dikunjungi</th>
                <th className="py-3 px-4">Waktu Datang</th>
                <th className="py-3 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {recentVisits.map((visit) => {
                const mins = getDurationMinutes(visit.waktu_datang, visit.waktu_pulang, nowTick);
                const isOverdue =
                  visit.status === 'sedang_berkunjung' &&
                  mins >= settings.batas_jam_peringatan * 60;

                return (
                  <tr key={visit.id} className="hover:bg-slate-50/80">
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-900">{visit.tamu.nama}</p>
                      <p className="text-xs text-slate-500 truncate max-w-xs">{visit.tujuan}</p>
                    </td>
                    <td className="py-3 px-4 text-slate-700 whitespace-nowrap">
                      {visit.tamu.kategori}
                    </td>
                    <td className="py-3 px-4 text-slate-700">{visit.orang_dikunjungi}</td>
                    <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                      {formatTanggalWIB(visit.waktu_datang)}, {formatJamWIB(visit.waktu_datang)}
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
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
