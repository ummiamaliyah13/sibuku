import React, {useState} from 'react';
import {Eye, EyeOff, Lock, ShieldAlert, User} from 'lucide-react';
import {useSibuku} from '../context/SibukuContext';
import {DEMO_ACCOUNTS} from '../data/mockData';
import {ROLE_LABELS} from '../types/sibuku';

const EMBLEM_SRC = '/src/assets/images/sibuku_pesantren_emblem_1797586503209.jpg';
const COURTYARD_SRC = '/src/assets/images/pesantren_entrance_courtyard_1797586504243.jpg';

export function LoginPage() {
  const {login, settings, isDemoMode} = useSibuku();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  const logoSrc = settings.logo_url?.trim() ? settings.logo_url : EMBLEM_SRC;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    const res = await login(username, password);
    setSubmitting(false);
    if (!res.ok) {
      setErrorMsg(res.error ?? 'Gagal masuk ke sistem.');
    }
  };

  const handleDemoFill = (u: string, p: string) => {
    setUsername(u);
    setPassword(p);
    setErrorMsg(null);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      {isDemoMode && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-xs text-amber-900 flex items-center justify-center gap-2">
          <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0" />
          <span>
            <strong>Mode Demo Aktif</strong> — Data yang ditampilkan merupakan data ilustrasi karena variabel Supabase belum diisi.
          </span>
        </div>
      )}

      <div className="flex-1 grid lg:grid-cols-12 items-stretch">
        {/* Panel Kiri: Identitas Pesantren & Suasana */}
        <div className="hidden lg:flex lg:col-span-6 relative bg-emerald-950 text-white overflow-hidden flex-col justify-between p-12">
          {!imgFailed && (
            <img
              src={COURTYARD_SRC}
              alt="Gerbang utama pondok pesantren"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="absolute inset-0 w-full h-full object-cover opacity-35"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-emerald-950 via-emerald-950/75 to-emerald-950/55" />

          <div className="relative z-10 flex items-center gap-4">
            <img
              src={logoSrc}
              alt="Logo SIBUKU"
              referrerPolicy="no-referrer"
              className="w-14 h-14 rounded-xl object-cover bg-white border border-amber-400/60 shrink-0"
            />
            <div className="min-w-0">
              <p className="font-serif text-2xl font-bold tracking-tight text-white">SIBUKU</p>
              <p className="text-sm text-amber-200/90 leading-snug">{settings.nama_pondok}</p>
            </div>
          </div>

          <div className="relative z-10 max-w-lg">
            <h1 className="font-serif text-3xl xl:text-4xl font-bold leading-tight text-balance">
              Sistem Informasi Buku Tamu Pondok Pesantren
            </h1>
            <p className="mt-4 text-base text-emerald-100/90 leading-relaxed">
              Pencatatan kedatangan tamu yang tertib, pemantauan kunjungan aktif secara waktu nyata, pencatatan kepulangan, dan pelaporan administrasi pondok yang terpadu.
            </p>
            <div className="mt-8 pt-6 border-t border-emerald-800/80 grid grid-cols-3 gap-4 text-sm">
              <div>
                <p className="font-semibold text-amber-300">Tercatat Rapi</p>
                <p className="text-xs text-emerald-200/80 mt-1">Waktu datang otomatis sesuai standar WIB</p>
              </div>
              <div>
                <p className="font-semibold text-amber-300">Terpantau Jelas</p>
                <p className="text-xs text-emerald-200/80 mt-1">Pengingat durasi bagi petugas & keamanan</p>
              </div>
              <div>
                <p className="font-semibold text-amber-300">Aman & Terkontrol</p>
                <p className="text-xs text-emerald-200/80 mt-1">Hak akses 5 peran & catatan audit aktivitas</p>
              </div>
            </div>
          </div>

          <p className="relative z-10 text-xs text-emerald-200/75">
            Alat bantu administrasi kunjungan · {settings.nama_pondok}
          </p>
        </div>

        {/* Panel Kanan: Form Masuk */}
        <div className="lg:col-span-6 flex items-center justify-center p-6 sm:p-10">
          <div className="w-full max-w-md">
            <div className="lg:hidden flex items-center gap-3 mb-6">
              <img
                src={logoSrc}
                alt="Logo SIBUKU"
                referrerPolicy="no-referrer"
                className="w-12 h-12 rounded-xl object-cover bg-white border border-amber-400/60 shrink-0"
              />
              <div className="min-w-0">
                <p className="font-serif text-xl font-bold text-emerald-950">SIBUKU</p>
                <p className="text-xs text-slate-600 leading-snug">{settings.nama_pondok}</p>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 shadow-xs">
              <h2 className="text-xl font-bold text-slate-900">Masuk ke SIBUKU</h2>
              <p className="mt-1 text-sm text-slate-600">
                Sistem Informasi Buku Tamu {settings.nama_pondok}
              </p>

              {errorMsg && (
                <div
                  role="alert"
                  className="mt-5 p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-800"
                >
                  {errorMsg}
                </div>
              )}

              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                <div>
                  <label
                    htmlFor="login-username"
                    className="block text-sm font-medium text-slate-700 mb-1.5"
                  >
                    Nama Pengguna
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="login-username"
                      type="text"
                      autoComplete="username"
                      required
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="Masukkan nama pengguna"
                      className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:border-emerald-700"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="login-password"
                    className="block text-sm font-medium text-slate-700 mb-1.5"
                  >
                    Kata Sandi
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Masukkan kata sandi"
                      className="w-full pl-10 pr-11 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:border-emerald-700"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-500 hover:text-slate-800 rounded"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full mt-2 py-3 px-4 text-sm font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors min-h-[44px] disabled:opacity-60"
                >
                  {submitting ? 'Memeriksa Akun...' : 'Masuk'}
                </button>
              </form>
            </div>

            {/* Pilihan Akun Cepat khusus Mode Demo */}
            {isDemoMode && (
              <div className="mt-5 bg-white border border-slate-200 rounded-xl p-4">
                <p className="text-xs font-semibold text-slate-700">
                  Akun Uji Coba (Mode Demo — Data Ilustrasi)
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Pilih salah satu peran untuk mengisi formulir masuk secara otomatis:
                </p>
                <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {DEMO_ACCOUNTS.map((acc) => (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => handleDemoFill(acc.username, acc.password_demo)}
                      className="text-left px-3 py-2 rounded-lg border border-slate-200 hover:border-emerald-600 hover:bg-emerald-50/60 transition-colors"
                    >
                      <p className="text-xs font-semibold text-slate-900 truncate">
                        {ROLE_LABELS[acc.peran]}
                      </p>
                      <p className="text-[11px] font-mono text-slate-600 mt-0.5">
                        {acc.username} / {acc.password_demo}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
