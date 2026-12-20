import React, {useMemo, useState} from 'react';
import {Activity, Search} from 'lucide-react';
import {useSibuku} from '../context/SibukuContext';
import {EmptyState} from '../components/ui';
import {formatTanggalWaktuWIB} from '../lib/formatters';
import {ROLE_LABELS} from '../types/sibuku';

const AKSI_LABELS: Record<string, string> = {
  LOGIN: 'Masuk Sistem',
  TAMBAH_TAMU: 'Tambah Data Tamu',
  CATAT_KEDATANGAN: 'Catat Kedatangan',
  CATAT_KEPULANGAN: 'Catat Kepulangan',
  KOREKSI_KUNJUNGAN: 'Koreksi Data Kunjungan',
  TAMBAH_AKUN: 'Tambah Akun',
  UBAH_AKUN: 'Ubah Akun',
  RESET_SANDI: 'Reset Kata Sandi',
  UBAH_PENGATURAN: 'Ubah Pengaturan',
};

export function LogAktivitasPage() {
  const {logs} = useSibuku();
  const [search, setSearch] = useState('');
  const [aksiFilter, setAksiFilter] = useState('semua');

  const uniqueAksi = useMemo(() => {
    return Array.from(new Set(logs.map((l) => l.aksi)));
  }, [logs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((l) => {
      if (aksiFilter !== 'semua' && l.aksi !== aksiFilter) return false;
      if (!q) return true;
      const hay = `${l.user_nama ?? ''} ${l.aksi} ${l.tabel} ${JSON.stringify(l.detail)}`.toLowerCase();
      return hay.includes(q);
    });
  }, [logs, search, aksiFilter]);

  return (
    <div className="space-y-5">
      <section className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="sm:col-span-2 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama petugas, jenis aksi, atau keterangan..."
            aria-label="Cari catatan aktivitas"
            className="w-full pl-10 pr-4 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700"
          />
        </div>
        <select
          value={aksiFilter}
          onChange={(e) => setAksiFilter(e.target.value)}
          aria-label="Filter jenis aktivitas"
          className="px-3.5 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg"
        >
          <option value="semua">Semua Aktivitas</option>
          {uniqueAksi.map((a) => (
            <option key={a} value={a}>
              {AKSI_LABELS[a] ?? a}
            </option>
          ))}
        </select>
      </section>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Activity}
          title="Belum ada catatan aktivitas"
          description="Setiap aktivitas login, pendaftaran tamu, kepulangan, dan perubahan akun akan terekam di sini."
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3.5 px-4">Waktu (WIB)</th>
                  <th className="py-3.5 px-4">Pelaku</th>
                  <th className="py-3.5 px-4">Aktivitas</th>
                  <th className="py-3.5 px-4">Tabel</th>
                  <th className="py-3.5 px-4">Rincian</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((log) => {
                  const detailText = Object.entries(log.detail || {})
                    .filter(([, v]) => v !== null && v !== undefined && typeof v !== 'object')
                    .map(([k, v]) => `${k}: ${String(v)}`)
                    .join(' · ');

                  return (
                    <tr key={log.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                        {formatTanggalWaktuWIB(log.created_at)}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-medium text-slate-900">{log.user_nama ?? 'Sistem'}</p>
                        {log.user_peran && (
                          <p className="text-xs text-slate-500">{ROLE_LABELS[log.user_peran]}</p>
                        )}
                      </td>
                      <td className="py-3 px-4 font-medium text-emerald-900 whitespace-nowrap">
                        {AKSI_LABELS[log.aksi] ?? log.aksi}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-600">{log.tabel}</td>
                      <td className="py-3 px-4 text-xs text-slate-700 max-w-md">
                        {detailText || (log.record_id ? `ID: ${log.record_id}` : '—')}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
