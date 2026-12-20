import React, {createContext, useCallback, useContext, useEffect, useMemo, useState} from 'react';
import {createClient} from '@supabase/supabase-js';
import {isSupabaseConfigured, supabase} from '../lib/supabase';
import {
  DEFAULT_SETTINGS,
  DEMO_ACCOUNTS,
  DEMO_KUNJUNGAN,
  DEMO_LOGS,
  DEMO_TAMU,
  type DemoAccount,
} from '../data/mockData';
import {normalizeIndonesianPhone, toInternalEmail} from '../lib/formatters';
import type {
  GuestCategory,
  Kunjungan,
  KunjunganLengkap,
  LogAktivitas,
  Profile,
  SystemSettings,
  Tamu,
  ToastMessage,
  UserRole,
} from '../types/sibuku';

interface RegisterGuestInput {
  nama: string;
  telepon: string;
  alamat: string;
  kategori: GuestCategory;
  orang_dikunjungi: string;
  tujuan: string;
  foto_file?: File | null;
}

interface CreateAccountInput {
  nama_lengkap: string;
  username: string;
  peran: UserRole;
  password: string;
}

interface UpdateAccountInput {
  id: string;
  nama_lengkap: string;
  peran: UserRole;
  aktif: boolean;
}

interface CorrectionInput {
  kunjungan_id: string;
  orang_dikunjungi: string;
  tujuan: string;
  status: 'sedang_berkunjung' | 'sudah_pulang';
  waktu_pulang: string | null;
  alasan: string;
}

interface SibukuContextValue {
  isDemoMode: boolean;
  isLoading: boolean;
  currentUser: Profile | null;
  profiles: Profile[];
  tamuList: Tamu[];
  kunjunganList: KunjunganLengkap[];
  settings: SystemSettings;
  logs: LogAktivitas[];
  toasts: ToastMessage[];
  nowTick: number;
  addToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;
  login: (username: string, password: string) => Promise<{ok: boolean; error?: string}>;
  logout: () => Promise<void>;
  refreshData: () => Promise<void>;
  registerGuestAndVisit: (input: RegisterGuestInput) => Promise<{ok: boolean; error?: string}>;
  checkoutVisit: (kunjunganId: string) => Promise<{ok: boolean; error?: string}>;
  correctVisit: (input: CorrectionInput) => Promise<{ok: boolean; error?: string}>;
  createAccount: (input: CreateAccountInput) => Promise<{ok: boolean; error?: string}>;
  updateAccount: (input: UpdateAccountInput) => Promise<{ok: boolean; error?: string}>;
  resetAccountPassword: (userId: string, newPassword: string) => Promise<{ok: boolean; error?: string}>;
  updateSettings: (next: Partial<SystemSettings>) => Promise<{ok: boolean; error?: string}>;
}

const SibukuContext = createContext<SibukuContextValue | null>(null);

export function SibukuProvider({children}: {children: React.ReactNode}) {
  const isDemoMode = !isSupabaseConfigured;

  const [isLoading, setIsLoading] = useState<boolean>(!isDemoMode);
  const [currentUser, setCurrentUser] = useState<Profile | null>(null);
  const [demoAccounts, setDemoAccounts] = useState<DemoAccount[]>(DEMO_ACCOUNTS);
  const [profiles, setProfiles] = useState<Profile[]>(
    DEMO_ACCOUNTS.map(({password_demo: _pw, ...p}) => p),
  );
  const [tamuList, setTamuList] = useState<Tamu[]>(isDemoMode ? DEMO_TAMU : []);
  const [rawKunjungan, setRawKunjungan] = useState<Kunjungan[]>(
    isDemoMode ? DEMO_KUNJUNGAN : [],
  );
  const [settings, setSettings] = useState<SystemSettings>(DEFAULT_SETTINGS);
  const [logs, setLogs] = useState<LogAktivitas[]>(isDemoMode ? DEMO_LOGS : []);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [nowTick, setNowTick] = useState<number>(() => Date.now());

  // Perbarui durasi kunjungan otomatis setiap 30 detik
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowTick(Date.now());
    }, 30000);
    return () => window.clearInterval(timer);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    (toast: Omit<ToastMessage, 'id'>) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, {...toast, id}]);
      window.setTimeout(() => {
        dismissToast(id);
      }, 4500);
    },
    [dismissToast],
  );

  const appendDemoLog = useCallback(
    (
      user: Profile,
      aksi: string,
      tabel: string,
      record_id: string | null,
      detail: Record<string, unknown>,
    ) => {
      const entry: LogAktivitas = {
        id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        user_id: user.id,
        user_nama: user.nama_lengkap,
        user_peran: user.peran,
        aksi,
        tabel,
        record_id,
        detail,
        created_at: new Date().toISOString(),
      };
      setLogs((prev) => [entry, ...prev]);
    },
    [],
  );

  const loadSupabaseData = useCallback(async (activeProfile: Profile) => {
    if (!supabase) return;
    setIsLoading(true);
    try {
      const [profilesRes, tamuRes, kunjunganRes, settingsRes] = await Promise.all([
        supabase.from('profiles').select('*').order('created_at', {ascending: true}),
        supabase.from('tamu').select('*').order('created_at', {ascending: false}),
        supabase.from('kunjungan').select('*').order('waktu_datang', {ascending: false}),
        supabase.from('pengaturan').select('*'),
      ]);

      if (profilesRes.data) setProfiles(profilesRes.data as Profile[]);
      if (tamuRes.data) setTamuList(tamuRes.data as Tamu[]);
      if (kunjunganRes.data) setRawKunjungan(kunjunganRes.data as Kunjungan[]);

      if (settingsRes.data) {
        const mapped = {...DEFAULT_SETTINGS};
        for (const row of settingsRes.data as Array<{key: string; value: unknown}>) {
          if (row.key === 'batas_jam_peringatan') mapped.batas_jam_peringatan = Number(row.value) || 4;
          if (row.key === 'aktifkan_foto_tamu') mapped.aktifkan_foto_tamu = Boolean(row.value);
          if (row.key === 'izinkan_keamanan_kelola') mapped.izinkan_keamanan_kelola = Boolean(row.value);
          if (row.key === 'koordinator_laporan_terbatas')
            mapped.koordinator_laporan_terbatas = Boolean(row.value);
          if (row.key === 'nama_pondok') mapped.nama_pondok = String(row.value || DEFAULT_SETTINGS.nama_pondok);
          if (row.key === 'logo_url') mapped.logo_url = String(row.value || '');
        }
        setSettings(mapped);
      }

      if (activeProfile.peran === 'admin' || activeProfile.peran === 'pimpinan') {
        const logsRes = await supabase
          .from('log_aktivitas')
          .select('*')
          .order('created_at', {ascending: false})
          .limit(200);
        if (logsRes.data) {
          setLogs(logsRes.data as LogAktivitas[]);
        }
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Cek sesi Supabase saat pertama kali dibuka
  useEffect(() => {
    if (isDemoMode || !supabase) {
      setIsLoading(false);
      return;
    }

    const client = supabase;
    let mounted = true;
    const initAuth = async () => {
      try {
        const {data} = await client.auth.getSession();
        const userId = data.session?.user?.id;
        if (!userId) {
          if (mounted) setIsLoading(false);
          return;
        }
        const {data: profileData} = await client
          .from('profiles')
          .select('*')
          .eq('id', userId)
          .single();

        if (!profileData || !(profileData as Profile).aktif) {
          await client.auth.signOut();
          if (mounted) {
            setCurrentUser(null);
            setIsLoading(false);
          }
          return;
        }
        const prof = profileData as Profile;
        if (mounted) {
          setCurrentUser(prof);
          await loadSupabaseData(prof);
        }
      } catch {
        if (mounted) setIsLoading(false);
      }
    };

    initAuth();

    return () => {
      mounted = false;
    };
  }, [isDemoMode, loadSupabaseData]);

  // Supabase Realtime untuk tabel kunjungan
  useEffect(() => {
    if (isDemoMode || !supabase || !currentUser) return;

    const client = supabase;
    const channel = client
      .channel('sibuku-kunjungan-realtime')
      .on(
        'postgres_changes',
        {event: '*', schema: 'public', table: 'kunjungan'},
        () => {
          void loadSupabaseData(currentUser);
        },
      )
      .subscribe();

    return () => {
      void client.removeChannel(channel);
    };
  }, [isDemoMode, currentUser, loadSupabaseData]);

  const refreshData = useCallback(async () => {
    if (isDemoMode || !currentUser) return;
    await loadSupabaseData(currentUser);
  }, [isDemoMode, currentUser, loadSupabaseData]);

  const login = useCallback(
    async (username: string, password: string) => {
      const cleanUser = username.trim().toLowerCase();
      if (!cleanUser || !password) {
        return {ok: false, error: 'Nama pengguna dan kata sandi wajib diisi.'};
      }

      if (isDemoMode) {
        const found = demoAccounts.find(
          (a) => a.username.toLowerCase() === cleanUser,
        );
        if (!found || found.password_demo !== password) {
          return {ok: false, error: 'Nama pengguna atau kata sandi tidak sesuai.'};
        }
        if (!found.aktif) {
          return {
            ok: false,
            error:
              'Akun Anda sedang dinonaktifkan. Hubungi Administrator untuk mengaktifkan kembali.',
          };
        }
        const {password_demo: _pw, ...profile} = found;
        setCurrentUser(profile);
        appendDemoLog(profile, 'LOGIN', 'profiles', profile.id, {
          keterangan: 'Masuk ke sistem SIBUKU (Mode Demo)',
        });
        addToast({
          type: 'success',
          title: 'Berhasil masuk',
          description: `Selamat bertugas, ${profile.nama_lengkap}.`,
        });
        return {ok: true};
      }

      if (!supabase) {
        return {ok: false, error: 'Konfigurasi Supabase tidak tersedia.'};
      }

      const email = toInternalEmail(cleanUser);
      const {data, error} = await supabase.auth.signInWithPassword({email, password});
      if (error || !data.user) {
        return {ok: false, error: 'Nama pengguna atau kata sandi salah.'};
      }

      const {data: profileData, error: profileErr} = await supabase
        .from('profiles')
        .select('*')
        .eq('id', data.user.id)
        .single();

      if (profileErr || !profileData) {
        await supabase.auth.signOut();
        return {ok: false, error: 'Profil pengguna tidak ditemukan di database.'};
      }

      const prof = profileData as Profile;
      if (!prof.aktif) {
        await supabase.auth.signOut();
        return {
          ok: false,
          error:
            'Akun Anda sedang dinonaktifkan. Hubungi Administrator untuk mengaktifkan kembali.',
        };
      }

      setCurrentUser(prof);
      await supabase.from('log_aktivitas').insert({
        user_id: prof.id,
        aksi: 'LOGIN',
        tabel: 'profiles',
        record_id: prof.id,
        detail: {username: prof.username},
      });
      await loadSupabaseData(prof);
      addToast({
        type: 'success',
        title: 'Berhasil masuk',
        description: `Selamat bertugas, ${prof.nama_lengkap}.`,
      });
      return {ok: true};
    },
    [isDemoMode, demoAccounts, appendDemoLog, addToast, loadSupabaseData],
  );

  const logout = useCallback(async () => {
    if (!isDemoMode && supabase) {
      await supabase.auth.signOut();
    }
    setCurrentUser(null);
    addToast({type: 'info', title: 'Sesi berakhir', description: 'Anda telah keluar dari SIBUKU.'});
  }, [isDemoMode, addToast]);

  const registerGuestAndVisit = useCallback(
    async (input: RegisterGuestInput) => {
      if (!currentUser) return {ok: false, error: 'Sesi tidak valid.'};

      const cleanNama = input.nama.trim();
      const cleanPhone = normalizeIndonesianPhone(input.telepon);
      const cleanAlamat = input.alamat.trim();
      const cleanOrang = input.orang_dikunjungi.trim();
      const cleanTujuan = input.tujuan.trim();

      if (isDemoMode) {
        let fotoUrl: string | null = null;
        if (input.foto_file) {
          fotoUrl = URL.createObjectURL(input.foto_file);
        }

        const existingTamu = tamuList.find(
          (t) =>
            normalizeIndonesianPhone(t.telepon) === cleanPhone &&
            t.nama.trim().toLowerCase() === cleanNama.toLowerCase(),
        );

        let tamuId = existingTamu?.id;
        if (existingTamu) {
          setTamuList((prev) =>
            prev.map((t) =>
              t.id === existingTamu.id
                ? {
                    ...t,
                    alamat: cleanAlamat,
                    kategori: input.kategori,
                    foto_url: fotoUrl ?? t.foto_url,
                  }
                : t,
            ),
          );
        } else {
          tamuId = `t-${Date.now()}`;
          const newTamu: Tamu = {
            id: tamuId,
            nama: cleanNama,
            telepon: cleanPhone,
            alamat: cleanAlamat,
            kategori: input.kategori,
            foto_url: fotoUrl,
            created_at: new Date().toISOString(),
          };
          setTamuList((prev) => [newTamu, ...prev]);
          appendDemoLog(currentUser, 'TAMBAH_TAMU', 'tamu', tamuId, {
            nama: cleanNama,
            kategori: input.kategori,
          });
        }

        const nowIso = new Date().toISOString();
        const visitId = `k-${Date.now()}`;
        const newVisit: Kunjungan = {
          id: visitId,
          tamu_id: tamuId!,
          petugas_masuk_id: currentUser.id,
          petugas_pulang_id: null,
          orang_dikunjungi: cleanOrang,
          tujuan: cleanTujuan,
          waktu_datang: nowIso,
          waktu_pulang: null,
          status: 'sedang_berkunjung',
          catatan_koreksi: null,
          created_at: nowIso,
        };
        setRawKunjungan((prev) => [newVisit, ...prev]);
        appendDemoLog(currentUser, 'CATAT_KEDATANGAN', 'kunjungan', visitId, {
          tamu: cleanNama,
          orang_dikunjungi: cleanOrang,
          tujuan: cleanTujuan,
        });
        addToast({
          type: 'success',
          title: 'Data tamu tersimpan',
          description: `${cleanNama} telah tercatat sebagai tamu sedang berkunjung.`,
        });
        return {ok: true};
      }

      if (!supabase) return {ok: false, error: 'Koneksi Supabase tidak tersedia.'};

      let uploadedFotoUrl: string | null = null;
      if (input.foto_file) {
        const ext = input.foto_file.name.split('.').pop() || 'jpg';
        const filePath = `tamu/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
        const {error: uploadErr} = await supabase.storage
          .from('foto-tamu')
          .upload(filePath, input.foto_file, {upsert: false});
        if (uploadErr) {
          return {ok: false, error: `Gagal mengunggah foto: ${uploadErr.message}`};
        }
        const {data: pub} = supabase.storage.from('foto-tamu').getPublicUrl(filePath);
        uploadedFotoUrl = pub.publicUrl;
      }

      // Cek tamu lama berdasarkan telepon + nama agar tidak duplikat
      const {data: candidateGuests} = await supabase
        .from('tamu')
        .select('*')
        .eq('telepon', cleanPhone);

      const matched = (candidateGuests as Tamu[] | null)?.find(
        (g) => g.nama.trim().toLowerCase() === cleanNama.toLowerCase(),
      );

      let tamuId = matched?.id;
      if (matched) {
        await supabase
          .from('tamu')
          .update({
            alamat: cleanAlamat,
            kategori: input.kategori,
            ...(uploadedFotoUrl ? {foto_url: uploadedFotoUrl} : {}),
          })
          .eq('id', matched.id);
      } else {
        const {data: insertedTamu, error: tamuErr} = await supabase
          .from('tamu')
          .insert({
            nama: cleanNama,
            telepon: cleanPhone,
            alamat: cleanAlamat,
            kategori: input.kategori,
            foto_url: uploadedFotoUrl,
          })
          .select()
          .single();

        if (tamuErr || !insertedTamu) {
          return {ok: false, error: tamuErr?.message || 'Gagal menyimpan profil tamu.'};
        }
        tamuId = (insertedTamu as Tamu).id;
      }

      // Selalu buat catatan kunjungan baru (waktu_datang otomatis oleh trigger server)
      const {error: visitErr} = await supabase.from('kunjungan').insert({
        tamu_id: tamuId,
        petugas_masuk_id: currentUser.id,
        orang_dikunjungi: cleanOrang,
        tujuan: cleanTujuan,
      });

      if (visitErr) {
        return {ok: false, error: visitErr.message};
      }

      await loadSupabaseData(currentUser);
      addToast({
        type: 'success',
        title: 'Data tamu tersimpan',
        description: `${cleanNama} telah tercatat sebagai tamu sedang berkunjung.`,
      });
      return {ok: true};
    },
    [currentUser, isDemoMode, tamuList, appendDemoLog, addToast, loadSupabaseData],
  );

  const checkoutVisit = useCallback(
    async (kunjunganId: string) => {
      if (!currentUser) return {ok: false, error: 'Sesi tidak valid.'};

      const target = rawKunjungan.find((k) => k.id === kunjunganId);
      if (!target) {
        return {ok: false, error: 'Data kunjungan tidak ditemukan.'};
      }
      if (target.status === 'sudah_pulang') {
        return {ok: false, error: 'Kepulangan tamu ini sudah tercatat sebelumnya.'};
      }

      if (isDemoMode) {
        const nowIso = new Date().toISOString();
        setRawKunjungan((prev) =>
          prev.map((k) =>
            k.id === kunjunganId && k.status === 'sedang_berkunjung'
              ? {
                  ...k,
                  status: 'sudah_pulang',
                  waktu_pulang: nowIso,
                  petugas_pulang_id: currentUser.id,
                }
              : k,
          ),
        );
        const guest = tamuList.find((t) => t.id === target.tamu_id);
        appendDemoLog(currentUser, 'CATAT_KEPULANGAN', 'kunjungan', kunjunganId, {
          tamu: guest?.nama ?? target.tamu_id,
        });
        addToast({
          type: 'success',
          title: 'Kepulangan tercatat',
          description: `${guest?.nama ?? 'Tamu'} telah ditandai sudah pulang.`,
        });
        return {ok: true};
      }

      if (!supabase) return {ok: false, error: 'Koneksi Supabase tidak tersedia.'};

      const {error} = await supabase
        .from('kunjungan')
        .update({
          status: 'sudah_pulang',
          waktu_pulang: new Date().toISOString(),
          petugas_pulang_id: currentUser.id,
        })
        .eq('id', kunjunganId)
        .eq('status', 'sedang_berkunjung');

      if (error) {
        return {ok: false, error: error.message};
      }

      await loadSupabaseData(currentUser);
      addToast({
        type: 'success',
        title: 'Kepulangan tercatat',
        description: 'Status kunjungan telah diperbarui menjadi sudah pulang.',
      });
      return {ok: true};
    },
    [currentUser, rawKunjungan, isDemoMode, tamuList, appendDemoLog, addToast, loadSupabaseData],
  );

  const correctVisit = useCallback(
    async (input: CorrectionInput) => {
      if (!currentUser || currentUser.peran !== 'admin') {
        return {ok: false, error: 'Hanya administrator yang dapat mengoreksi data kunjungan.'};
      }
      if (!input.alasan.trim()) {
        return {ok: false, error: 'Alasan koreksi wajib diisi.'};
      }

      if (isDemoMode) {
        setRawKunjungan((prev) =>
          prev.map((k) =>
            k.id === input.kunjungan_id
              ? {
                  ...k,
                  orang_dikunjungi: input.orang_dikunjungi.trim(),
                  tujuan: input.tujuan.trim(),
                  status: input.status,
                  waktu_pulang:
                    input.status === 'sudah_pulang'
                      ? input.waktu_pulang || k.waktu_pulang || new Date().toISOString()
                      : null,
                  petugas_pulang_id:
                    input.status === 'sudah_pulang'
                      ? k.petugas_pulang_id || currentUser.id
                      : null,
                  catatan_koreksi: input.alasan.trim(),
                }
              : k,
          ),
        );
        appendDemoLog(currentUser, 'KOREKSI_KUNJUNGAN', 'kunjungan', input.kunjungan_id, {
          alasan: input.alasan.trim(),
          status: input.status,
        });
        addToast({
          type: 'success',
          title: 'Koreksi tersimpan',
          description: 'Perubahan data kunjungan telah dicatat ke log aktivitas.',
        });
        return {ok: true};
      }

      if (!supabase) return {ok: false, error: 'Koneksi Supabase tidak tersedia.'};

      const {error} = await supabase
        .from('kunjungan')
        .update({
          orang_dikunjungi: input.orang_dikunjungi.trim(),
          tujuan: input.tujuan.trim(),
          status: input.status,
          waktu_pulang: input.status === 'sudah_pulang' ? input.waktu_pulang : null,
          petugas_pulang_id: input.status === 'sudah_pulang' ? currentUser.id : null,
          catatan_koreksi: input.alasan.trim(),
        })
        .eq('id', input.kunjungan_id);

      if (error) {
        return {ok: false, error: error.message};
      }

      await loadSupabaseData(currentUser);
      addToast({
        type: 'success',
        title: 'Koreksi tersimpan',
        description: 'Perubahan data kunjungan telah dicatat ke log aktivitas.',
      });
      return {ok: true};
    },
    [currentUser, isDemoMode, appendDemoLog, addToast, loadSupabaseData],
  );

  const createAccount = useCallback(
    async (input: CreateAccountInput) => {
      if (!currentUser || currentUser.peran !== 'admin') {
        return {ok: false, error: 'Hanya administrator yang dapat menambah akun.'};
      }
      const cleanUsername = input.username.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
      if (!cleanUsername || !input.nama_lengkap.trim() || input.password.length < 6) {
        return {
          ok: false,
          error: 'Nama lengkap, username valid, dan kata sandi minimal 6 karakter wajib diisi.',
        };
      }
      if (profiles.some((p) => p.username.toLowerCase() === cleanUsername)) {
        return {ok: false, error: `Username "${cleanUsername}" sudah digunakan.`};
      }

      if (isDemoMode) {
        const newAcc: DemoAccount = {
          id: `00000000-0000-0000-0000-${Date.now().toString().slice(-12)}`,
          nama_lengkap: input.nama_lengkap.trim(),
          username: cleanUsername,
          peran: input.peran,
          aktif: true,
          created_at: new Date().toISOString(),
          password_demo: input.password,
        };
        setDemoAccounts((prev) => [...prev, newAcc]);
        const {password_demo: _pw, ...prof} = newAcc;
        setProfiles((prev) => [...prev, prof]);
        appendDemoLog(currentUser, 'TAMBAH_AKUN', 'profiles', prof.id, {
          username: prof.username,
          peran: prof.peran,
        });
        addToast({
          type: 'success',
          title: 'Akun dibuat',
          description: `Akun ${prof.nama_lengkap} (${prof.username}) siap digunakan.`,
        });
        return {ok: true};
      }

      const url = import.meta.env.VITE_SUPABASE_URL as string;
      const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string;
      const tempClient = createClient(url, key, {
        auth: {persistSession: false, autoRefreshToken: false},
      });
      const {data: signUpData, error: signUpErr} = await tempClient.auth.signUp({
        email: toInternalEmail(cleanUsername),
        password: input.password,
      });

      if (signUpErr || !signUpData.user) {
        return {
          ok: false,
          error:
            signUpErr?.message ||
            'Gagal membuat user Auth. Pastikan konfirmasi email dimatikan di pengaturan Auth Supabase.',
        };
      }

      const {error: profErr} = await supabase!.from('profiles').insert({
        id: signUpData.user.id,
        nama_lengkap: input.nama_lengkap.trim(),
        username: cleanUsername,
        peran: input.peran,
        aktif: true,
      });

      if (profErr) {
        return {ok: false, error: profErr.message};
      }

      await loadSupabaseData(currentUser);
      addToast({
        type: 'success',
        title: 'Akun dibuat',
        description: `Akun ${input.nama_lengkap.trim()} (${cleanUsername}) berhasil ditambahkan.`,
      });
      return {ok: true};
    },
    [currentUser, profiles, isDemoMode, appendDemoLog, addToast, loadSupabaseData],
  );

  const updateAccount = useCallback(
    async (input: UpdateAccountInput) => {
      if (!currentUser || currentUser.peran !== 'admin') {
        return {ok: false, error: 'Hanya administrator yang dapat mengubah akun.'};
      }
      if (input.id === currentUser.id) {
        if (!input.aktif) {
          return {ok: false, error: 'Admin tidak boleh menonaktifkan akun dirinya sendiri.'};
        }
        if (input.peran !== currentUser.peran) {
          return {ok: false, error: 'Admin tidak boleh menurunkan peran dirinya sendiri.'};
        }
      }

      if (isDemoMode) {
        setDemoAccounts((prev) =>
          prev.map((a) =>
            a.id === input.id
              ? {...a, nama_lengkap: input.nama_lengkap.trim(), peran: input.peran, aktif: input.aktif}
              : a,
          ),
        );
        setProfiles((prev) =>
          prev.map((p) =>
            p.id === input.id
              ? {...p, nama_lengkap: input.nama_lengkap.trim(), peran: input.peran, aktif: input.aktif}
              : p,
          ),
        );
        if (input.id === currentUser.id) {
          setCurrentUser((prev) =>
            prev ? {...prev, nama_lengkap: input.nama_lengkap.trim()} : prev,
          );
        }
        appendDemoLog(currentUser, 'UBAH_AKUN', 'profiles', input.id, {
          nama_lengkap: input.nama_lengkap.trim(),
          peran: input.peran,
          aktif: input.aktif,
        });
        addToast({type: 'success', title: 'Akun diperbarui'});
        return {ok: true};
      }

      const {error} = await supabase!
        .from('profiles')
        .update({
          nama_lengkap: input.nama_lengkap.trim(),
          peran: input.peran,
          aktif: input.aktif,
        })
        .eq('id', input.id);

      if (error) return {ok: false, error: error.message};

      await loadSupabaseData(currentUser);
      addToast({type: 'success', title: 'Akun diperbarui'});
      return {ok: true};
    },
    [currentUser, isDemoMode, appendDemoLog, addToast, loadSupabaseData],
  );

  const resetAccountPassword = useCallback(
    async (userId: string, newPassword: string) => {
      if (!currentUser || currentUser.peran !== 'admin') {
        return {ok: false, error: 'Hanya administrator yang dapat mereset kata sandi.'};
      }
      if (newPassword.length < 6) {
        return {ok: false, error: 'Kata sandi baru minimal 6 karakter.'};
      }

      if (isDemoMode) {
        setDemoAccounts((prev) =>
          prev.map((a) => (a.id === userId ? {...a, password_demo: newPassword} : a)),
        );
        appendDemoLog(currentUser, 'RESET_SANDI', 'profiles', userId, {
          keterangan: 'Administrator mereset kata sandi akun',
        });
        addToast({
          type: 'success',
          title: 'Kata sandi direset',
          description: 'Kata sandi baru telah disimpan tanpa ditampilkan di daftar akun.',
        });
        return {ok: true};
      }

      if (userId === currentUser.id) {
        const {error} = await supabase!.auth.updateUser({password: newPassword});
        if (error) return {ok: false, error: error.message};
        addToast({type: 'success', title: 'Kata sandi Anda berhasil diperbarui'});
        return {ok: true};
      }

      const target = profiles.find((p) => p.id === userId);
      return {
        ok: false,
        error: `Untuk keamanan Supabase Auth, reset sandi akun "${target?.username ?? ''}" dilakukan melalui Supabase Dashboard → Authentication → Users atau Edge Function admin.`,
      };
    },
    [currentUser, isDemoMode, profiles, appendDemoLog, addToast],
  );

  const updateSettings = useCallback(
    async (next: Partial<SystemSettings>) => {
      if (!currentUser || currentUser.peran !== 'admin') {
        return {ok: false, error: 'Hanya administrator yang dapat mengubah pengaturan.'};
      }
      const merged = {...settings, ...next};

      if (isDemoMode) {
        setSettings(merged);
        appendDemoLog(currentUser, 'UBAH_PENGATURAN', 'pengaturan', 'sistem', next);
        addToast({type: 'success', title: 'Pengaturan disimpan'});
        return {ok: true};
      }

      const upserts = Object.entries(next).map(([key, value]) => ({
        key,
        value,
        updated_at: new Date().toISOString(),
      }));

      const {error} = await supabase!.from('pengaturan').upsert(upserts);
      if (error) return {ok: false, error: error.message};

      setSettings(merged);
      addToast({type: 'success', title: 'Pengaturan disimpan'});
      return {ok: true};
    },
    [currentUser, settings, isDemoMode, appendDemoLog, addToast],
  );

  const kunjunganList = useMemo<KunjunganLengkap[]>(() => {
    const tamuMap = new Map(tamuList.map((t) => [t.id, t]));
    const profileMap = new Map(profiles.map((p) => [p.id, p]));

    return rawKunjungan
      .map((k) => {
        const tamu = tamuMap.get(k.tamu_id) ?? {
          id: k.tamu_id,
          nama: 'Tamu Tidak Diketahui',
          telepon: '-',
          alamat: '-',
          kategori: 'Tamu lainnya' as GuestCategory,
          foto_url: null,
          created_at: k.created_at,
        };
        return {
          ...k,
          tamu,
          petugas_masuk_nama: profileMap.get(k.petugas_masuk_id)?.nama_lengkap ?? 'Petugas',
          petugas_pulang_nama: k.petugas_pulang_id
            ? profileMap.get(k.petugas_pulang_id)?.nama_lengkap ?? 'Petugas'
            : null,
        };
      })
      .sort((a, b) => new Date(b.waktu_datang).getTime() - new Date(a.waktu_datang).getTime());
  }, [rawKunjungan, tamuList, profiles]);

  const enrichedLogs = useMemo<LogAktivitas[]>(() => {
    const profileMap = new Map(profiles.map((p) => [p.id, p]));
    return logs.map((l) => {
      const p = l.user_id ? profileMap.get(l.user_id) : undefined;
      return {
        ...l,
        user_nama: l.user_nama || p?.nama_lengkap || 'Sistem',
        user_peran: l.user_peran || p?.peran,
      };
    });
  }, [logs, profiles]);

  const value: SibukuContextValue = {
    isDemoMode,
    isLoading,
    currentUser,
    profiles,
    tamuList,
    kunjunganList,
    settings,
    logs: enrichedLogs,
    toasts,
    nowTick,
    addToast,
    dismissToast,
    login,
    logout,
    refreshData,
    registerGuestAndVisit,
    checkoutVisit,
    correctVisit,
    createAccount,
    updateAccount,
    resetAccountPassword,
    updateSettings,
  };

  return <SibukuContext.Provider value={value}>{children}</SibukuContext.Provider>;
}

export function useSibuku(): SibukuContextValue {
  const ctx = useContext(SibukuContext);
  if (!ctx) {
    throw new Error('useSibuku harus digunakan di dalam SibukuProvider.');
  }
  return ctx;
}
