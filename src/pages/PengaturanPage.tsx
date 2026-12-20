import React, {useState} from 'react';
import {Save} from 'lucide-react';
import {useSibuku} from '../context/SibukuContext';

export function PengaturanPage() {
  const {settings, updateSettings} = useSibuku();

  const [batasJam, setBatasJam] = useState<number>(settings.batas_jam_peringatan);
  const [aktifkanFoto, setAktifkanFoto] = useState<boolean>(settings.aktifkan_foto_tamu);
  const [izinkanKeamanan, setIzinkanKeamanan] = useState<boolean>(settings.izinkan_keamanan_kelola);
  const [koordinatorTerbatas, setKoordinatorTerbatas] = useState<boolean>(
    settings.koordinator_laporan_terbatas,
  );
  const [namaPondok, setNamaPondok] = useState<string>(settings.nama_pondok);
  const [logoUrl, setLogoUrl] = useState<string>(settings.logo_url);
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    await updateSettings({
      batas_jam_peringatan: Math.max(1, Math.min(24, Number(batasJam) || 4)),
      aktifkan_foto_tamu: aktifkanFoto,
      izinkan_keamanan_kelola: izinkanKeamanan,
      koordinator_laporan_terbatas: koordinatorTerbatas,
      nama_pondok:
        namaPondok.trim() ||
        "Pondok Pesantren Modern Al-Mu'minien Lohbener-Indramayu-Jawa Barat",
      logo_url: logoUrl.trim(),
    });
    setSaving(false);
  };

  return (
    <form onSubmit={handleSave} className="max-w-2xl space-y-6">
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Identitas Pondok Pesantren</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Tampil pada halaman masuk, bilah navigasi, dan kop laporan cetak SIBUKU.
          </p>
        </div>

        <div>
          <label htmlFor="nama-pondok" className="block text-sm font-medium text-slate-700 mb-1.5">
            Nama Pondok Pesantren
          </label>
          <input
            id="nama-pondok"
            type="text"
            required
            value={namaPondok}
            onChange={(e) => setNamaPondok(e.target.value)}
            className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
          />
        </div>

        <div>
          <label htmlFor="logo-url" className="block text-sm font-medium text-slate-700 mb-1.5">
            URL Logo Pondok (Opsional)
          </label>
          <input
            id="logo-url"
            type="text"
            value={logoUrl}
            onChange={(e) => setLogoUrl(e.target.value)}
            placeholder="Kosongkan untuk menggunakan lambang bawaan SIBUKU"
            className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
          />
        </div>
      </section>

      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Aturan Pemantauan & Hak Akses</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Mengatur batas waktu peringatan kunjungan dan wewenang peran operasional.
          </p>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-2">
            Batas Waktu Peringatan Kunjungan (Jam)
          </label>
          <div className="flex flex-wrap items-center gap-2 mb-2.5">
            {[2, 3, 4, 6].map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => setBatasJam(h)}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors ${
                  batasJam === h
                    ? 'bg-emerald-800 text-white border-emerald-800'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                {h} Jam
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2 max-w-xs">
            <input
              type="number"
              min={1}
              max={24}
              value={batasJam}
              onChange={(e) => setBatasJam(Number(e.target.value))}
              aria-label="Batas jam kustom"
              className="w-24 px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
            />
            <span className="text-xs text-slate-600">jam (nilai kustom 1–24)</span>
          </div>
        </div>

        <label className="flex items-start gap-3 p-3.5 rounded-lg border border-slate-200 cursor-pointer hover:bg-slate-50">
          <input
            type="checkbox"
            checked={izinkanKeamanan}
            onChange={(e) => setIzinkanKeamanan(e.target.checked)}
            className="mt-0.5 w-4 h-4 accent-emerald-800"
          />
          <div>
            <p className="text-sm font-medium text-slate-900">
              Izinkan peran Keamanan mendaftarkan tamu & mencatat kepulangan
            </p>
            <p className="text-xs text-slate-500 mt-0.5">
              Jika dimatikan, peran Keamanan hanya dapat memantau daftar tamu aktif dan laporan.
            </p>
          </div>
        </label>

        <label className="flex items-start gap-3 p-3.5 rounded-lg border border-slate-200 cursor-pointer hover:bg-slate-50">
          <input
            type="checkbox"
            checked={aktifkanFoto}
            onChange={(e) => setAktifkanFoto(e.target.checked)}
            className="mt-0.5 w-4 h-4 accent-emerald-800"
          />
          <div>
            <p className="text-sm font-medium text-slate-900">
              Aktifkan unggah foto tamu pada formulir pendaftaran
            </p>
            <p className="text-xs text-slate-500 mt-0.5">
              Opsional (bawaan nonaktif). Foto akan disimpan di penyimpanan gambar Supabase.
            </p>
          </div>
        </label>

        <label className="flex items-start gap-3 p-3.5 rounded-lg border border-slate-200 cursor-pointer hover:bg-slate-50">
          <input
            type="checkbox"
            checked={koordinatorTerbatas}
            onChange={(e) => setKoordinatorTerbatas(e.target.checked)}
            className="mt-0.5 w-4 h-4 accent-emerald-800"
          />
          <div>
            <p className="text-sm font-medium text-slate-900">
              Batasi laporan Koordinator (ISTAMA/ISMAIEN)
            </p>
            <p className="text-xs text-slate-500 mt-0.5">
              Jika aktif, koordinator hanya melihat laporan dari catatan yang terkait langsung; jika nonaktif, melihat seluruh ringkasan laporan secara read-only.
            </p>
          </div>
        </label>
      </section>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors min-h-[44px] disabled:opacity-60"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'Menyimpan...' : 'Simpan Pengaturan'}</span>
        </button>
      </div>
    </form>
  );
}
