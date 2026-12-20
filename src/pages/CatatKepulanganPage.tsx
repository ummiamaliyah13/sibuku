import React, {useMemo, useState} from 'react';
import {CheckCircle2, ClipboardCheck, Search} from 'lucide-react';
import {useSibuku} from '../context/SibukuContext';
import {ConfirmDialog, EmptyState, StatusBadge} from '../components/ui';
import {
  formatDuration,
  formatJamWIB,
  formatTanggalWaktuWIB,
  getDurationMinutes,
  getWibDateKey,
} from '../lib/formatters';
import type {KunjunganLengkap} from '../types/sibuku';

export function CatatKepulanganPage() {
  const {kunjunganList, settings, nowTick, checkoutVisit} = useSibuku();

  const [query, setQuery] = useState('');
  const [target, setTarget] = useState<KunjunganLengkap | null>(null);
  const [busy, setBusy] = useState(false);

  const todayKey = getWibDateKey(new Date(nowTick));

  const activeList = useMemo(() => {
    const q = query.trim().toLowerCase();
    return kunjunganList.filter((k) => {
      if (k.status !== 'sedang_berkunjung') return false;
      if (!q) return true;
      return `${k.tamu.nama} ${k.tamu.telepon} ${k.orang_dikunjungi}`.toLowerCase().includes(q);
    });
  }, [kunjunganList, query]);

  const checkedOutToday = useMemo(() => {
    return kunjunganList
      .filter((k) => k.status === 'sudah_pulang' && k.waktu_pulang && getWibDateKey(k.waktu_pulang) === todayKey)
      .slice(0, 5);
  }, [kunjunganList, todayKey]);

  const handleConfirm = async () => {
    if (!target) return;
    setBusy(true);
    await checkoutVisit(target.id);
    setBusy(false);
    setTarget(null);
  };

  return (
    <div className="space-y-6">
      <section className="bg-white border border-slate-200 rounded-xl p-5">
        <label htmlFor="checkout-search" className="block text-sm font-semibold text-slate-900">
          Cari Tamu yang Akan Pulang
        </label>
        <p className="text-xs text-slate-500 mt-0.5">
          Ketik nama tamu, nomor HP, atau nama pihak yang dikunjungi lalu tekan tombol Catat Kepulangan.
        </p>
        <div className="relative mt-3">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            id="checkout-search"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari nama atau nomor telepon tamu..."
            className="w-full pl-10 pr-4 py-3 text-sm bg-slate-50 border border-slate-300 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700"
          />
        </div>
      </section>

      {activeList.length === 0 ? (
        <EmptyState
          icon={ClipboardCheck}
          title="Tidak ada tamu aktif yang menunggu kepulangan"
          description="Semua tamu pada hasil pencarian telah dicatat kepulangannya."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {activeList.map((visit) => {
            const mins = getDurationMinutes(visit.waktu_datang, null, nowTick);
            const isOverdue = mins >= settings.batas_jam_peringatan * 60;
            return (
              <div
                key={visit.id}
                className={`rounded-xl border p-5 flex flex-col justify-between gap-4 ${
                  isOverdue ? 'bg-amber-50/50 border-amber-300' : 'bg-white border-slate-200'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-base font-bold text-slate-900">{visit.tamu.nama}</h3>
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

                  <div className="pt-2 border-t border-slate-200/70 text-xs text-slate-700 space-y-1">
                    <p>
                      <span className="text-slate-500">Menemui:</span>{' '}
                      <span className="font-medium text-slate-900">{visit.orang_dikunjungi}</span>
                    </p>
                    <p>
                      <span className="text-slate-500">Tujuan:</span> {visit.tujuan}
                    </p>
                    <p className="font-mono tabular-nums">
                      <span className="font-sans text-slate-500">Datang:</span>{' '}
                      {formatTanggalWaktuWIB(visit.waktu_datang)} ({formatDuration(mins)})
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setTarget(visit)}
                  className="w-full py-3 px-4 text-sm font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors min-h-[46px] flex items-center justify-center gap-2"
                >
                  <ClipboardCheck className="w-4 h-4" />
                  <span>Catat Kepulangan</span>
                </button>
              </div>
            );
          })}
        </div>
      )}

      {checkedOutToday.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center gap-2 mb-3">
            <CheckCircle2 className="w-4 h-4 text-emerald-700" />
            <h2 className="text-sm font-semibold text-slate-900">
              Baru Saja Pulang Hari Ini
            </h2>
          </div>
          <div className="divide-y divide-slate-100 text-sm">
            {checkedOutToday.map((v) => (
              <div key={v.id} className="py-2.5 flex items-center justify-between gap-3">
                <div>
                  <p className="font-medium text-slate-900">{v.tamu.nama}</p>
                  <p className="text-xs text-slate-500">
                    Dicatat pulang oleh {v.petugas_pulang_nama ?? 'Petugas'}
                  </p>
                </div>
                <span className="text-xs font-mono tabular-nums text-slate-600 whitespace-nowrap">
                  Pulang {formatJamWIB(v.waktu_pulang)}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      <ConfirmDialog
        open={Boolean(target)}
        title="Konfirmasi Kepulangan Tamu"
        confirmLabel="Ya, Catat Kepulangan"
        isBusy={busy}
        onCancel={() => setTarget(null)}
        onConfirm={() => void handleConfirm()}
        message={
          target && (
            <p>
              Catat kepulangan untuk <strong>{target.tamu.nama}</strong> (menemui{' '}
              {target.orang_dikunjungi}) sekarang?
            </p>
          )
        }
      />
    </div>
  );
}
