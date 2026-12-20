# SIBUKU — Sistem Informasi Buku Tamu Pondok Pesantren

SIBUKU adalah aplikasi buku tamu digital untuk mencatat kedatangan tamu, memantau tamu yang sedang berkunjung secara waktu nyata, mencatat kepulangan, menyusun laporan, dan mengaudit aktivitas petugas di lingkungan pondok pesantren.

## Menjalankan dalam Mode Demo
Jika variabel lingkungan `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` belum diisi, aplikasi otomatis berjalan dalam **Mode Demo** menggunakan data ilustrasi di memori browser lengkap dengan 5 akun peran (`admin`, `pimpinan`, `keamanan`, `petugas`, `koordinator`).

## Menghubungkan ke Supabase

1. Buat proyek baru di [Supabase](https://supabase.com).
2. Buka **SQL Editor** di dasbor Supabase, lalu salin dan jalankan seluruh isi file `supabase/schema.sql`.
3. Salin kredensial proyek dari **Project Settings → API** ke file `.env` (berdasarkan `.env.example`):
   ```env
   VITE_SUPABASE_URL="https://nama-proyek-anda.supabase.co"
   VITE_SUPABASE_ANON_KEY="anon-public-key-anda"
   ```
4. Pastikan **Realtime** aktif pada tabel `public.kunjungan` (sudah disertakan di `schema.sql`).

## Membuat Akun Admin Pertama

SIBUKU memetakan nama pengguna (*username*) ke format email internal `<username>@sibuku.local`.

1. Di dasbor Supabase, buka menu **Authentication → Users → Add user → Create new user**.
2. Isi **Email**: `admin@sibuku.local` dan buat kata sandi yang kuat, serta centang *Auto Confirm User*.
3. Salin **User UID** yang baru terbentuk, lalu jalankan perintah SQL berikut di **SQL Editor**:
   ```sql
   INSERT INTO public.profiles (id, nama_lengkap, username, peran, aktif)
   VALUES (
     'MASUKKAN-UUID-USER-DI-SINI',
     'Administrator Utama',
     'admin',
     'admin',
     true
   );
   ```
4. Masuk ke aplikasi SIBUKU menggunakan username `admin` dan kata sandi yang telah Anda buat. Setelah masuk sebagai admin, Anda dapat menambahkan akun petugas, keamanan, pimpinan, dan koordinator melalui menu **Kelola Akun**.
