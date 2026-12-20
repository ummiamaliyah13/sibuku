-- ============================================================================
-- SIBUKU (Sistem Informasi Buku Tamu Pondok Pesantren)
-- Skema Database PostgreSQL, Trigger, View, Storage, dan Kebijakan RLS
-- Jalankan skema ini di SQL Editor Supabase Anda.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. ENUMS
DO $$ BEGIN
  CREATE TYPE public.user_role AS ENUM (
    'admin',
    'pimpinan',
    'keamanan',
    'petugas',
    'koordinator'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.guest_category AS ENUM (
    'Wali santri',
    'Keluarga ustaz/ustazah',
    'Keluarga pimpinan pondok',
    'Alumni',
    'Instansi/lembaga',
    'Masyarakat umum',
    'Tamu lainnya'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.visit_status AS ENUM (
    'sedang_berkunjung',
    'sudah_pulang'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- 2. TABEL UTAMA
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  nama_lengkap text NOT NULL,
  username text NOT NULL UNIQUE,
  peran public.user_role NOT NULL DEFAULT 'petugas',
  aktif boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.tamu (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nama text NOT NULL,
  telepon text NOT NULL,
  alamat text NOT NULL,
  kategori public.guest_category NOT NULL,
  foto_url text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Indeks untuk pencarian cepat tamu kembali (telepon + nama)
CREATE INDEX IF NOT EXISTS idx_tamu_telepon_nama
  ON public.tamu (telepon, lower(nama));

CREATE TABLE IF NOT EXISTS public.kunjungan (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tamu_id uuid NOT NULL REFERENCES public.tamu(id) ON DELETE RESTRICT,
  petugas_masuk_id uuid NOT NULL REFERENCES public.profiles(id),
  petugas_pulang_id uuid REFERENCES public.profiles(id),
  orang_dikunjungi text NOT NULL,
  tujuan text NOT NULL,
  waktu_datang timestamptz NOT NULL DEFAULT now(),
  waktu_pulang timestamptz,
  status public.visit_status NOT NULL DEFAULT 'sedang_berkunjung',
  catatan_koreksi text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_waktu_pulang_valid CHECK (
    waktu_pulang IS NULL OR waktu_pulang >= waktu_datang
  ),
  CONSTRAINT chk_status_pulang_konsisten CHECK (
    (status = 'sedang_berkunjung' AND waktu_pulang IS NULL)
    OR (status = 'sudah_pulang' AND waktu_pulang IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_kunjungan_status_datang
  ON public.kunjungan (status, waktu_datang DESC);

CREATE TABLE IF NOT EXISTS public.pengaturan (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.log_aktivitas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES public.profiles(id),
  aksi text NOT NULL,
  tabel text NOT NULL,
  record_id text,
  detail jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_log_aktivitas_created
  ON public.log_aktivitas (created_at DESC);

-- Pengaturan bawaan sistem
INSERT INTO public.pengaturan (key, value) VALUES
  ('batas_jam_peringatan', '4'::jsonb),
  ('aktifkan_foto_tamu', 'false'::jsonb),
  ('izinkan_keamanan_kelola', 'true'::jsonb),
  ('koordinator_laporan_terbatas', 'false'::jsonb),
  ('nama_pondok', '"Pondok Pesantren Modern Al-Mu''minien Lohbener-Indramayu-Jawa Barat"'::jsonb),
  ('logo_url', '""'::jsonb)
ON CONFLICT (key) DO NOTHING;

-- 3. FUNGSI PEMBANTU KEAMANAN & ATURAN SISTEM
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS public.user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT peran FROM public.profiles WHERE id = auth.uid() AND aktif = true;
$$;

CREATE OR REPLACE FUNCTION public.is_user_active()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles WHERE id = auth.uid() AND aktif = true
  );
$$;

CREATE OR REPLACE FUNCTION public.get_setting_boolean(setting_key text, fallback boolean)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT (value::text)::boolean FROM public.pengaturan WHERE key = setting_key),
    fallback
  );
$$;

-- 4. TRIGGER ATURAN KUNJUNGAN
-- Aturan 2 & 3: waktu_datang otomatis oleh server (now()), status awal selalu sedang_berkunjung
CREATE OR REPLACE FUNCTION public.fn_kunjungan_before_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  NEW.waktu_datang := now();
  NEW.waktu_pulang := NULL;
  NEW.status := 'sedang_berkunjung';
  NEW.petugas_pulang_id := NULL;
  IF NEW.petugas_masuk_id IS NULL THEN
    NEW.petugas_masuk_id := auth.uid();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_kunjungan_before_insert ON public.kunjungan;
CREATE TRIGGER trg_kunjungan_before_insert
  BEFORE INSERT ON public.kunjungan
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_kunjungan_before_insert();

-- Aturan 4 & 11: Catat kepulangan sekali saja; koreksi data selesai hanya oleh admin dengan catatan_koreksi
CREATE OR REPLACE FUNCTION public.fn_kunjungan_before_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role public.user_role;
BEGIN
  v_role := public.current_user_role();

  -- Tidak boleh mengubah waktu_datang kecuali admin saat koreksi
  IF NEW.waktu_datang IS DISTINCT FROM OLD.waktu_datang AND v_role <> 'admin' THEN
    RAISE EXCEPTION 'Waktu datang dicatat otomatis oleh sistem dan tidak dapat diubah.';
  END IF;

  -- Jika kunjungan sudah berstatus sudah_pulang
  IF OLD.status = 'sudah_pulang' THEN
    IF v_role <> 'admin' THEN
      RAISE EXCEPTION 'Kepulangan sudah tercatat sebelumnya dan tidak dapat dicatat ganda.';
    END IF;
    IF COALESCE(trim(NEW.catatan_koreksi), '') = '' THEN
      RAISE EXCEPTION 'Koreksi data kunjungan oleh admin wajib menyertakan alasan koreksi.';
    END IF;
    RETURN NEW;
  END IF;

  -- Proses catat kepulangan normal dari sedang_berkunjung -> sudah_pulang
  IF OLD.status = 'sedang_berkunjung' AND NEW.status = 'sudah_pulang' THEN
    NEW.waktu_pulang := COALESCE(NEW.waktu_pulang, now());
    NEW.petugas_pulang_id := COALESCE(NEW.petugas_pulang_id, auth.uid());
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_kunjungan_before_update ON public.kunjungan;
CREATE TRIGGER trg_kunjungan_before_update
  BEFORE UPDATE ON public.kunjungan
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_kunjungan_before_update();

-- Larang admin menonaktifkan atau menurunkan peran diri sendiri
CREATE OR REPLACE FUNCTION public.fn_profiles_protect_self()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF OLD.id = auth.uid() THEN
    IF NEW.aktif = false THEN
      RAISE EXCEPTION 'Admin tidak dapat menonaktifkan akun dirinya sendiri.';
    END IF;
    IF NEW.peran <> OLD.peran THEN
      RAISE EXCEPTION 'Admin tidak dapat menurunkan atau mengubah peran dirinya sendiri.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_protect_self ON public.profiles;
CREATE TRIGGER trg_profiles_protect_self
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_profiles_protect_self();

-- 5. TRIGGER AUDIT LOG OTOMATIS
CREATE OR REPLACE FUNCTION public.fn_write_audit_log()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_aksi text;
  v_record_id text;
  v_detail jsonb;
BEGIN
  IF TG_OP = 'INSERT' THEN
    v_aksi := CASE TG_TABLE_NAME
      WHEN 'tamu' THEN 'TAMBAH_TAMU'
      WHEN 'kunjungan' THEN 'CATAT_KEDATANGAN'
      WHEN 'profiles' THEN 'TAMBAH_AKUN'
      ELSE 'INSERT_' || upper(TG_TABLE_NAME)
    END;
    v_record_id := NEW.id::text;
    v_detail := to_jsonb(NEW);
  ELSIF TG_OP = 'UPDATE' THEN
    IF TG_TABLE_NAME = 'kunjungan' THEN
      IF OLD.status = 'sedang_berkunjung' AND NEW.status = 'sudah_pulang' THEN
        v_aksi := 'CATAT_KEPULANGAN';
      ELSE
        v_aksi := 'KOREKSI_KUNJUNGAN';
      END IF;
      v_record_id := NEW.id::text;
      v_detail := jsonb_build_object(
        'sebelum', to_jsonb(OLD),
        'sesudah', to_jsonb(NEW),
        'alasan', NEW.catatan_koreksi
      );
    ELSIF TG_TABLE_NAME = 'profiles' THEN
      v_aksi := 'UBAH_AKUN';
      v_record_id := NEW.id::text;
      v_detail := jsonb_build_object('sebelum', to_jsonb(OLD), 'sesudah', to_jsonb(NEW));
    ELSIF TG_TABLE_NAME = 'pengaturan' THEN
      v_aksi := 'UBAH_PENGATURAN';
      v_record_id := NEW.key;
      v_detail := jsonb_build_object('key', NEW.key, 'value', NEW.value);
    ELSE
      v_aksi := 'UPDATE_' || upper(TG_TABLE_NAME);
      v_record_id := '';
      v_detail := to_jsonb(NEW);
    END IF;
  END IF;

  INSERT INTO public.log_aktivitas (user_id, aksi, tabel, record_id, detail)
  VALUES (auth.uid(), v_aksi, TG_TABLE_NAME, v_record_id, v_detail);

  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_tamu ON public.tamu;
CREATE TRIGGER trg_audit_tamu
  AFTER INSERT ON public.tamu
  FOR EACH ROW EXECUTE FUNCTION public.fn_write_audit_log();

DROP TRIGGER IF EXISTS trg_audit_kunjungan ON public.kunjungan;
CREATE TRIGGER trg_audit_kunjungan
  AFTER INSERT OR UPDATE ON public.kunjungan
  FOR EACH ROW EXECUTE FUNCTION public.fn_write_audit_log();

DROP TRIGGER IF EXISTS trg_audit_profiles ON public.profiles;
CREATE TRIGGER trg_audit_profiles
  AFTER INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.fn_write_audit_log();

DROP TRIGGER IF EXISTS trg_audit_pengaturan ON public.pengaturan;
CREATE TRIGGER trg_audit_pengaturan
  AFTER INSERT OR UPDATE ON public.pengaturan
  FOR EACH ROW EXECUTE FUNCTION public.fn_write_audit_log();

-- 6. VIEW LENGKAP KUNJUNGAN
CREATE OR REPLACE VIEW public.v_kunjungan_lengkap AS
SELECT
  k.id,
  k.tamu_id,
  t.nama AS tamu_nama,
  t.telepon AS tamu_telepon,
  t.alamat AS tamu_alamat,
  t.kategori AS tamu_kategori,
  t.foto_url AS tamu_foto_url,
  k.orang_dikunjungi,
  k.tujuan,
  k.waktu_datang,
  k.waktu_pulang,
  k.status,
  k.catatan_koreksi,
  k.petugas_masuk_id,
  pm.nama_lengkap AS petugas_masuk_nama,
  k.petugas_pulang_id,
  pp.nama_lengkap AS petugas_pulang_nama,
  FLOOR(EXTRACT(EPOCH FROM (COALESCE(k.waktu_pulang, now()) - k.waktu_datang)) / 60)::integer AS durasi_menit,
  (
    k.status = 'sedang_berkunjung'
    AND EXTRACT(EPOCH FROM (now() - k.waktu_datang)) / 3600.0 >= COALESCE(
      (SELECT (value::text)::numeric FROM public.pengaturan WHERE key = 'batas_jam_peringatan'),
      4
    )
  ) AS melewati_batas
FROM public.kunjungan k
JOIN public.tamu t ON t.id = k.tamu_id
JOIN public.profiles pm ON pm.id = k.petugas_masuk_id
LEFT JOIN public.profiles pp ON pp.id = k.petugas_pulang_id;

-- 7. ROW LEVEL SECURITY (RLS)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tamu ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kunjungan ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pengaturan ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.log_aktivitas ENABLE ROW LEVEL SECURITY;

-- Kebijakan PROFILES
DROP POLICY IF EXISTS "profiles_select_active" ON public.profiles;
CREATE POLICY "profiles_select_active" ON public.profiles
  FOR SELECT TO authenticated
  USING (public.is_user_active() OR id = auth.uid());

DROP POLICY IF EXISTS "profiles_insert_admin" ON public.profiles;
CREATE POLICY "profiles_insert_admin" ON public.profiles
  FOR INSERT TO authenticated
  WITH CHECK (public.current_user_role() = 'admin');

DROP POLICY IF EXISTS "profiles_update_admin" ON public.profiles;
CREATE POLICY "profiles_update_admin" ON public.profiles
  FOR UPDATE TO authenticated
  USING (public.current_user_role() = 'admin')
  WITH CHECK (public.current_user_role() = 'admin');

-- Kebijakan TAMU
DROP POLICY IF EXISTS "tamu_select_active" ON public.tamu;
CREATE POLICY "tamu_select_active" ON public.tamu
  FOR SELECT TO authenticated
  USING (public.is_user_active());

DROP POLICY IF EXISTS "tamu_insert_authorized" ON public.tamu;
CREATE POLICY "tamu_insert_authorized" ON public.tamu
  FOR INSERT TO authenticated
  WITH CHECK (
    public.current_user_role() IN ('admin', 'petugas')
    OR (
      public.current_user_role() = 'keamanan'
      AND public.get_setting_boolean('izinkan_keamanan_kelola', true)
    )
  );

DROP POLICY IF EXISTS "tamu_update_authorized" ON public.tamu;
CREATE POLICY "tamu_update_authorized" ON public.tamu
  FOR UPDATE TO authenticated
  USING (public.current_user_role() IN ('admin', 'petugas'))
  WITH CHECK (public.current_user_role() IN ('admin', 'petugas'));

-- Kebijakan KUNJUNGAN (TIDAK ADA HAK DELETE UNTUK SIAPA PUN)
DROP POLICY IF EXISTS "kunjungan_select_active" ON public.kunjungan;
CREATE POLICY "kunjungan_select_active" ON public.kunjungan
  FOR SELECT TO authenticated
  USING (public.is_user_active());

DROP POLICY IF EXISTS "kunjungan_insert_authorized" ON public.kunjungan;
CREATE POLICY "kunjungan_insert_authorized" ON public.kunjungan
  FOR INSERT TO authenticated
  WITH CHECK (
    public.current_user_role() IN ('admin', 'petugas')
    OR (
      public.current_user_role() = 'keamanan'
      AND public.get_setting_boolean('izinkan_keamanan_kelola', true)
    )
  );

DROP POLICY IF EXISTS "kunjungan_update_authorized" ON public.kunjungan;
CREATE POLICY "kunjungan_update_authorized" ON public.kunjungan
  FOR UPDATE TO authenticated
  USING (
    public.current_user_role() = 'admin'
    OR (
      status = 'sedang_berkunjung'
      AND (
        public.current_user_role() = 'petugas'
        OR (
          public.current_user_role() = 'keamanan'
          AND public.get_setting_boolean('izinkan_keamanan_kelola', true)
        )
      )
    )
  )
  WITH CHECK (
    public.current_user_role() = 'admin'
    OR public.current_user_role() = 'petugas'
    OR (
      public.current_user_role() = 'keamanan'
      AND public.get_setting_boolean('izinkan_keamanan_kelola', true)
    )
  );

-- Kebijakan PENGATURAN
DROP POLICY IF EXISTS "pengaturan_select_active" ON public.pengaturan;
CREATE POLICY "pengaturan_select_active" ON public.pengaturan
  FOR SELECT TO authenticated
  USING (public.is_user_active());

DROP POLICY IF EXISTS "pengaturan_write_admin" ON public.pengaturan;
CREATE POLICY "pengaturan_write_admin" ON public.pengaturan
  FOR ALL TO authenticated
  USING (public.current_user_role() = 'admin')
  WITH CHECK (public.current_user_role() = 'admin');

-- Kebijakan LOG AKTIVITAS (Hanya admin dan pimpinan yang boleh membaca)
DROP POLICY IF EXISTS "log_select_admin_pimpinan" ON public.log_aktivitas;
CREATE POLICY "log_select_admin_pimpinan" ON public.log_aktivitas
  FOR SELECT TO authenticated
  USING (public.current_user_role() IN ('admin', 'pimpinan'));

DROP POLICY IF EXISTS "log_insert_authenticated" ON public.log_aktivitas;
CREATE POLICY "log_insert_authenticated" ON public.log_aktivitas
  FOR INSERT TO authenticated
  WITH CHECK (public.is_user_active() AND user_id = auth.uid());

-- 8. REALTIME PUBLICATION
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.kunjungan;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- 9. STORAGE BUCKET UNTUK FOTO TAMU (OPSIONAL)
INSERT INTO storage.buckets (id, name, public)
VALUES ('foto-tamu', 'foto-tamu', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "foto_tamu_select_authenticated" ON storage.objects;
CREATE POLICY "foto_tamu_select_authenticated" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'foto-tamu');

DROP POLICY IF EXISTS "foto_tamu_insert_authorized" ON storage.objects;
CREATE POLICY "foto_tamu_insert_authorized" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'foto-tamu'
    AND (
      public.current_user_role() IN ('admin', 'petugas')
      OR (
        public.current_user_role() = 'keamanan'
        AND public.get_setting_boolean('izinkan_keamanan_kelola', true)
      )
    )
  );
