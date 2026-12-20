import React, {useState} from 'react';
import {Edit2, KeyRound, Plus, ShieldCheck, UserCheck, UserX, X} from 'lucide-react';
import {useSibuku} from '../context/SibukuContext';
import {ConfirmDialog, StatusBadge} from '../components/ui';
import {formatTanggalWIB} from '../lib/formatters';
import {ROLE_LABELS, type Profile, type UserRole} from '../types/sibuku';

const ALL_ROLES: UserRole[] = ['admin', 'pimpinan', 'keamanan', 'petugas', 'koordinator'];

export function KelolaAkunPage() {
  const {
    profiles,
    currentUser,
    createAccount,
    updateAccount,
    resetAccountPassword,
  } = useSibuku();

  const [showCreate, setShowCreate] = useState(false);
  const [newNama, setNewNama] = useState('');
  const [newUsername, setNewUsername] = useState('');
  const [newPeran, setNewPeran] = useState<UserRole>('petugas');
  const [newPassword, setNewPassword] = useState('');
  const [createErr, setCreateErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [editTarget, setEditTarget] = useState<Profile | null>(null);
  const [editNama, setEditNama] = useState('');
  const [editPeran, setEditPeran] = useState<UserRole>('petugas');
  const [editErr, setEditErr] = useState<string | null>(null);

  const [toggleTarget, setToggleTarget] = useState<Profile | null>(null);

  const [resetTarget, setResetTarget] = useState<Profile | null>(null);
  const [resetPasswordVal, setResetPasswordVal] = useState('');
  const [resetErr, setResetErr] = useState<string | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateErr(null);
    setBusy(true);
    const res = await createAccount({
      nama_lengkap: newNama,
      username: newUsername,
      peran: newPeran,
      password: newPassword,
    });
    setBusy(false);
    if (!res.ok) {
      setCreateErr(res.error ?? 'Gagal menambahkan akun.');
      return;
    }
    setShowCreate(false);
    setNewNama('');
    setNewUsername('');
    setNewPeran('petugas');
    setNewPassword('');
  };

  const openEdit = (p: Profile) => {
    setEditTarget(p);
    setEditNama(p.nama_lengkap);
    setEditPeran(p.peran);
    setEditErr(null);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    setEditErr(null);
    setBusy(true);
    const res = await updateAccount({
      id: editTarget.id,
      nama_lengkap: editNama,
      peran: editPeran,
      aktif: editTarget.aktif,
    });
    setBusy(false);
    if (!res.ok) {
      setEditErr(res.error ?? 'Gagal memperbarui akun.');
      return;
    }
    setEditTarget(null);
  };

  const handleConfirmToggle = async () => {
    if (!toggleTarget) return;
    setBusy(true);
    await updateAccount({
      id: toggleTarget.id,
      nama_lengkap: toggleTarget.nama_lengkap,
      peran: toggleTarget.peran,
      aktif: !toggleTarget.aktif,
    });
    setBusy(false);
    setToggleTarget(null);
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    setResetErr(null);
    setBusy(true);
    const res = await resetAccountPassword(resetTarget.id, resetPasswordVal);
    setBusy(false);
    if (!res.ok) {
      setResetErr(res.error ?? 'Gagal mereset kata sandi.');
      return;
    }
    setResetTarget(null);
    setResetPasswordVal('');
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Daftar Akun Pengguna</h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Kata sandi disimpan terenkripsi melalui autentikasi sistem dan tidak pernah ditampilkan kembali.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setShowCreate(true);
            setCreateErr(null);
          }}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>Tambah Akun</span>
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3.5 px-4">Nama Lengkap</th>
                <th className="py-3.5 px-4">Username</th>
                <th className="py-3.5 px-4">Peran</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4">Dibuat</th>
                <th className="py-3.5 px-4 text-right">Kelola</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {profiles.map((p) => {
                const isSelf = currentUser?.id === p.id;
                return (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-900">{p.nama_lengkap}</span>
                        {isSelf && (
                          <span className="text-[11px] font-medium text-emerald-800 inline-flex items-center gap-1">
                            <ShieldCheck className="w-3.5 h-3.5" />
                            Akun Anda
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-slate-700">{p.username}</td>
                    <td className="py-3.5 px-4 text-slate-700">{ROLE_LABELS[p.peran]}</td>
                    <td className="py-3.5 px-4">
                      {p.aktif ? (
                        <StatusBadge variant="active" label="Aktif" />
                      ) : (
                        <StatusBadge variant="inactive" label="Nonaktif" />
                      )}
                    </td>
                    <td className="py-3.5 px-4 font-mono tabular-nums text-xs text-slate-500 whitespace-nowrap">
                      {formatTanggalWIB(p.created_at)}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => openEdit(p)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                          <span>Ubah</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setResetTarget(p);
                            setResetPasswordVal('');
                            setResetErr(null);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                          <span>Reset Sandi</span>
                        </button>
                        <button
                          type="button"
                          disabled={isSelf}
                          title={
                            isSelf
                              ? 'Admin tidak boleh menonaktifkan dirinya sendiri'
                              : p.aktif
                                ? 'Nonaktifkan akun'
                                : 'Aktifkan akun'
                          }
                          onClick={() => setToggleTarget(p)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border disabled:opacity-40 disabled:cursor-not-allowed ${
                            p.aktif
                              ? 'text-rose-800 bg-rose-50 border-rose-200 hover:bg-rose-100'
                              : 'text-emerald-800 bg-emerald-50 border-emerald-200 hover:bg-emerald-100'
                          }`}
                        >
                          {p.aktif ? (
                            <>
                              <UserX className="w-3.5 h-3.5" />
                              <span>Nonaktifkan</span>
                            </>
                          ) : (
                            <>
                              <UserCheck className="w-3.5 h-3.5" />
                              <span>Aktifkan</span>
                            </>
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Tambah Akun */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md bg-white rounded-xl border border-slate-200 shadow-xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-900">Tambah Akun Baru</h3>
              <button type="button" onClick={() => setShowCreate(false)} className="p-1 text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            {createErr && (
              <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
                {createErr}
              </div>
            )}
            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Nama Lengkap</label>
                <input
                  type="text"
                  required
                  value={newNama}
                  onChange={(e) => setNewNama(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Nama Pengguna (Username)</label>
                <input
                  type="text"
                  required
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  placeholder="Huruf kecil tanpa spasi, contoh: petugas2"
                  className="w-full px-3.5 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Peran</label>
                <select
                  value={newPeran}
                  onChange={(e) => setNewPeran(e.target.value as UserRole)}
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
                >
                  {ALL_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {ROLE_LABELS[r]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Kata Sandi Awal (min. 6 karakter)</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 rounded-lg"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 text-sm font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg disabled:opacity-60"
                >
                  {busy ? 'Menyimpan...' : 'Simpan Akun'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Ubah Nama & Peran */}
      {editTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md bg-white rounded-xl border border-slate-200 shadow-xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-900">Ubah Data Akun</h3>
              <button type="button" onClick={() => setEditTarget(null)} className="p-1 text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            {editErr && (
              <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
                {editErr}
              </div>
            )}
            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Username</label>
                <input
                  type="text"
                  readOnly
                  value={editTarget.username}
                  className="w-full px-3.5 py-2 text-sm font-mono bg-slate-100 text-slate-600 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Nama Lengkap</label>
                <input
                  type="text"
                  required
                  value={editNama}
                  onChange={(e) => setEditNama(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Peran</label>
                <select
                  value={editPeran}
                  disabled={editTarget.id === currentUser?.id}
                  onChange={(e) => setEditPeran(e.target.value as UserRole)}
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-100"
                >
                  {ALL_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {ROLE_LABELS[r]}
                    </option>
                  ))}
                </select>
                {editTarget.id === currentUser?.id && (
                  <p className="text-[11px] text-slate-500 mt-1">
                    Anda tidak dapat mengubah peran akun Anda sendiri.
                  </p>
                )}
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditTarget(null)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 rounded-lg"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 text-sm font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg disabled:opacity-60"
                >
                  {busy ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Reset Kata Sandi */}
      {resetTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md bg-white rounded-xl border border-slate-200 shadow-xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-900">
                Reset Kata Sandi ({resetTarget.username})
              </h3>
              <button type="button" onClick={() => setResetTarget(null)} className="p-1 text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            {resetErr && (
              <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
                {resetErr}
              </div>
            )}
            <form onSubmit={handleResetPassword} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Kata Sandi Baru (min. 6 karakter)
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={resetPasswordVal}
                  onChange={(e) => setResetPasswordVal(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setResetTarget(null)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 rounded-lg"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 text-sm font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg disabled:opacity-60"
                >
                  {busy ? 'Memproses...' : 'Simpan Sandi Baru'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(toggleTarget)}
        title={toggleTarget?.aktif ? 'Nonaktifkan Akun?' : 'Aktifkan Akun?'}
        confirmLabel={toggleTarget?.aktif ? 'Ya, Nonaktifkan' : 'Ya, Aktifkan'}
        confirmTone={toggleTarget?.aktif ? 'rose' : 'emerald'}
        isBusy={busy}
        onCancel={() => setToggleTarget(null)}
        onConfirm={() => void handleConfirmToggle()}
        message={
          toggleTarget && (
            <p>
              {toggleTarget.aktif
                ? `Akun ${toggleTarget.nama_lengkap} (${toggleTarget.username}) tidak akan bisa masuk ke SIBUKU setelah dinonaktifkan.`
                : `Aktifkan kembali akun ${toggleTarget.nama_lengkap} (${toggleTarget.username})?`}
            </p>
          )
        }
      />
    </div>
  );
}
