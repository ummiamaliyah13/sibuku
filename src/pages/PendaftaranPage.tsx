import React, {useEffect, useMemo, useState} from 'react';
import {Camera, Check, Clock, Search, UserPlus, X} from 'lucide-react';
import {useSibuku} from '../context/SibukuContext';
import {formatTanggalWaktuWIB, isValidIndonesianPhone} from '../lib/formatters';
import {GUEST_CATEGORIES, type AppPage, type GuestCategory, type Tamu} from '../types/sibuku';

export function PendaftaranPage({onNavigate}: {onNavigate: (page: AppPage) => void}) {
  const {tamuList, settings, registerGuestAndVisit} = useSibuku();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedExisting, setSelectedExisting] = useState<Tamu | null>(null);

  const [nama, setNama] = useState('');
  const [telepon, setTelepon] = useState('');
  const [alamat, setAlamat] = useState('');
  const [kategori, setKategori] = useState<GuestCategory>('Wali santri');
  const [orangDikunjungi, setOrangDikunjungi] = useState('');
  const [tujuan, setTujuan] = useState('');
  const [fotoFile, setFotoFile] = useState<File | null>(null);
  const [fotoPreview, setFotoPreview] = useState<string | null>(null);

  const [clockNow, setClockNow] = useState(() => new Date());
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [lastSavedGuest, setLastSavedGuest] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => setClockNow(new Date()), 10000);
    return () => window.clearInterval(timer);
  }, []);

  const suggestions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q.length < 2) return [];
    return tamuList
      .filter(
        (t) =>
          t.nama.toLowerCase().includes(q) ||
          t.telepon.includes(q) ||
          t.alamat.toLowerCase().includes(q),
      )
      .slice(0, 6);
  }, [searchQuery, tamuList]);

  const handleSelectSuggestion = (guest: Tamu) => {
    setSelectedExisting(guest);
    setNama(guest.nama);
    setTelepon(guest.telepon);
    setAlamat(guest.alamat);
    setKategori(guest.kategori);
    setSearchQuery('');
    setFormError(null);
  };

  const handleClearExisting = () => {
    setSelectedExisting(null);
    setNama('');
    setTelepon('');
    setAlamat('');
    setKategori('Wali santri');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    if (!file) {
      setFotoFile(null);
      setFotoPreview(null);
      return;
    }
    if (!file.type.startsWith('image/')) {
      setFormError('File foto harus berupa gambar (JPG, PNG, atau WebP).');
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      setFormError('Ukuran foto maksimal 3 MB.');
      return;
    }
    setFotoFile(file);
    setFotoPreview(URL.createObjectURL(file));
    setFormError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!nama.trim()) {
      setFormError('Nama lengkap tamu wajib diisi.');
      return;
    }
    if (!isValidIndonesianPhone(telepon)) {
      setFormError(
        'Format nomor telepon Indonesia tidak valid. Contoh: 081234567890 atau +6281234567890.',
      );
      return;
    }
    if (!alamat.trim()) {
      setFormError('Alamat atau asal daerah tamu wajib diisi.');
      return;
    }
    if (!orangDikunjungi.trim()) {
      setFormError('Nama orang atau bagian yang dikunjungi wajib diisi.');
      return;
    }
    if (!tujuan.trim()) {
      setFormError('Tujuan kunjungan wajib diisi.');
      return;
    }

    setSubmitting(true);
    const savedName = nama.trim();
    const res = await registerGuestAndVisit({
      nama,
      telepon,
      alamat,
      kategori,
      orang_dikunjungi: orangDikunjungi,
      tujuan,
      foto_file: settings.aktifkan_foto_tamu ? fotoFile : null,
    });
    setSubmitting(false);

    if (!res.ok) {
      setFormError(res.error ?? 'Gagal menyimpan data kunjungan.');
      return;
    }

    setLastSavedGuest(savedName);
    setSelectedExisting(null);
    setNama('');
    setTelepon('');
    setAlamat('');
    setKategori('Wali santri');
    setOrangDikunjungi('');
    setTujuan('');
    setFotoFile(null);
    setFotoPreview(null);
  };

  return (
    <div className="max-w-3xl space-y-6">
      {/* Pencarian Tamu Lama (Autocomplete) */}
      <section className="bg-white border border-slate-200 rounded-xl p-5">
        <label
          htmlFor="search-returning-guest"
          className="block text-sm font-semibold text-slate-900"
        >
          Cari Tamu yang Pernah Berkunjung (Opsional)
        </label>
        <p className="text-xs text-slate-500 mt-0.5">
          Ketik minimal 2 huruf nama atau nomor telepon untuk mengisi identitas tamu secara otomatis tanpa membuat data duplikat.
        </p>

        <div className="relative mt-3">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            id="search-returning-guest"
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama atau nomor HP tamu sebelumnya..."
            className="w-full pl-10 pr-4 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700"
          />

          {suggestions.length > 0 && (
            <div className="absolute z-20 left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-xl shadow-lg divide-y divide-slate-100 max-h-64 overflow-y-auto">
              {suggestions.map((guest) => (
                <button
                  key={guest.id}
                  type="button"
                  onClick={() => handleSelectSuggestion(guest)}
                  className="w-full px-4 py-3 text-left hover:bg-emerald-50/70 transition-colors flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">{guest.nama}</p>
                    <p className="text-xs text-slate-600 truncate">
                      {guest.telepon} · {guest.alamat}
                    </p>
                  </div>
                  <span className="text-xs font-medium text-emerald-800 whitespace-nowrap">
                    {guest.kategori}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {selectedExisting && (
          <div className="mt-3 flex items-center justify-between gap-3 px-3.5 py-2.5 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900">
            <span className="flex items-center gap-2">
              <Check className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>
                Menggunakan data tamu lama: <strong>{selectedExisting.nama}</strong>. Kunjungan baru tetap akan dibuat terpisah.
              </span>
            </span>
            <button
              type="button"
              onClick={handleClearExisting}
              className="text-emerald-900 underline font-medium whitespace-nowrap"
            >
              Reset
            </button>
          </div>
        )}
      </section>

      {lastSavedGuest && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-sm text-emerald-950">
            <strong>{lastSavedGuest}</strong> berhasil didaftarkan sebagai tamu sedang berkunjung.
          </div>
          <button
            type="button"
            onClick={() => onNavigate('tamu-aktif')}
            className="px-3.5 py-2 text-xs font-semibold text-emerald-900 bg-white border border-emerald-300 rounded-lg hover:bg-emerald-100 whitespace-nowrap self-start sm:self-auto"
          >
            Lihat Daftar Tamu Aktif →
          </button>
        </div>
      )}

      {/* Form Pendaftaran Tamu & Kunjungan Baru */}
      <form
        onSubmit={handleSubmit}
        className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5"
      >
        <div>
          <h2 className="text-base font-semibold text-slate-900">Formulir Kedatangan Tamu</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Kolom bertanda bintang (<span className="text-rose-600">*</span>) wajib diisi sebelum menyimpan data kunjungan.
          </p>
        </div>

        {formError && (
          <div
            role="alert"
            className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-800"
          >
            {formError}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="guest-name" className="block text-sm font-medium text-slate-700 mb-1.5">
              Nama Lengkap <span className="text-rose-600">*</span>
            </label>
            <input
              id="guest-name"
              type="text"
              required
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              placeholder="Contoh: Ahmad Fauzi"
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
            />
          </div>

          <div>
            <label htmlFor="guest-phone" className="block text-sm font-medium text-slate-700 mb-1.5">
              Nomor Telepon / WhatsApp <span className="text-rose-600">*</span>
            </label>
            <input
              id="guest-phone"
              type="tel"
              required
              value={telepon}
              onChange={(e) => setTelepon(e.target.value)}
              placeholder="Contoh: 081234567890"
              className="w-full px-3.5 py-2.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="guest-category"
              className="block text-sm font-medium text-slate-700 mb-1.5"
            >
              Kategori Tamu <span className="text-rose-600">*</span>
            </label>
            <select
              id="guest-category"
              value={kategori}
              onChange={(e) => setKategori(e.target.value as GuestCategory)}
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
            >
              {GUEST_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="arrival-time"
              className="block text-sm font-medium text-slate-700 mb-1.5"
            >
              Waktu Datang (Otomatis Sistem)
            </label>
            <div className="relative">
              <Clock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="arrival-time"
                type="text"
                readOnly
                value={formatTanggalWaktuWIB(clockNow)}
                className="w-full pl-10 pr-3.5 py-2.5 text-sm font-mono tabular-nums bg-slate-100 text-slate-700 border border-slate-200 rounded-lg cursor-not-allowed"
              />
            </div>
          </div>
        </div>

        <div>
          <label htmlFor="guest-address" className="block text-sm font-medium text-slate-700 mb-1.5">
            Alamat / Asal <span className="text-rose-600">*</span>
          </label>
          <input
            id="guest-address"
            type="text"
            required
            value={alamat}
            onChange={(e) => setAlamat(e.target.value)}
            placeholder="Contoh: Jl. Merdeka No. 14, Kab. Sleman, DIY"
            className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
          />
        </div>

        <div>
          <label htmlFor="guest-host" className="block text-sm font-medium text-slate-700 mb-1.5">
            Orang / Bagian yang Dikunjungi <span className="text-rose-600">*</span>
          </label>
          <input
            id="guest-host"
            type="text"
            required
            value={orangDikunjungi}
            onChange={(e) => setOrangDikunjungi(e.target.value)}
            placeholder="Contoh: KH. Abdul Wahid Mansur / Ananda Farhan (Kelas 2 Aliyah)"
            className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
          />
        </div>

        <div>
          <label htmlFor="guest-purpose" className="block text-sm font-medium text-slate-700 mb-1.5">
            Tujuan Kunjungan <span className="text-rose-600">*</span>
          </label>
          <textarea
            id="guest-purpose"
            rows={3}
            required
            value={tujuan}
            onChange={(e) => setTujuan(e.target.value)}
            placeholder="Tuliskan keperluan kunjungan secara singkat dan jelas"
            className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
          />
        </div>

        {settings.aktifkan_foto_tamu && (
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Foto Tamu (Opsional)
            </label>
            <div className="flex flex-wrap items-center gap-4">
              <label className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-slate-50 border border-slate-300 rounded-lg hover:bg-slate-100 cursor-pointer">
                <Camera className="w-4 h-4 text-emerald-800" />
                <span>{fotoFile ? 'Ganti Foto' : 'Pilih / Ambil Foto'}</span>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleFileChange}
                  className="sr-only"
                />
              </label>
              {fotoPreview && (
                <div className="flex items-center gap-3">
                  <img
                    src={fotoPreview}
                    alt="Pratinjau foto tamu"
                    className="w-14 h-14 rounded-lg object-cover border border-slate-200"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setFotoFile(null);
                      setFotoPreview(null);
                    }}
                    className="p-1.5 text-slate-500 hover:text-rose-700 rounded-lg border border-slate-200"
                    aria-label="Hapus foto"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-slate-100">
          <p className="text-xs text-slate-500">
            Waktu kedatangan otomatis ditetapkan oleh server saat data disimpan.
          </p>
          <button
            type="submit"
            disabled={submitting}
            className="px-6 py-3 text-sm font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors min-h-[46px] flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <UserPlus className="w-4 h-4" />
            <span>{submitting ? 'Menyimpan...' : 'Simpan Data Tamu'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
