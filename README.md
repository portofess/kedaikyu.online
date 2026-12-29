# Kedai-Q (`kedaikyu.online`) — Website Toko Online & Landing Page Tahu Bumbu

Website toko online + landing page **ultra-ringan dan hemat memori (0 MB Server RAM)** menggunakan **Pure Static HTML5 + Lean CSS + Native ES Modules Vanilla JavaScript** dengan database, autentikasi (termasuk **Login & Daftar dengan Google / Gmail**), dan penyimpanan media berbasis **Supabase**.

Didesain dengan konsep warna **Merah & Oranye 🍊** yang diselaraskan dengan sistem desain `marketplace-ecommerce-desktop` dan `marketplace-ecommerce-mobile`.

---

## Fitur Utama

1. **Ultra-Ringan & Hemat Memori**
   - 0 MB server RAM, tanpa PHP runtime, tanpa Node.js daemon, tanpa framework JS berat.
   - Siap langsung di-deploy gratis & cepat di **Vercel, Cloudflare Pages, Netlify, GitHub Pages**, atau **XAMPP**.
2. **Login & Buat Akun Pelanggan dengan Google (Gmail)**
   - Pelanggan dapat **Masuk / Daftar 1-klik pakai akun Google (Gmail)** maupun daftar menggunakan Gmail & password.
   - Otomatis menyimpan profil pengiriman (Nama, WhatsApp, Alamat) dan menampilkan **Riwayat Pesanan Saya** yang dilindungi RLS Supabase.
   - **Analisis `thephpleague/oauth2-google`**: Repo `thephpleague/oauth2-google` adalah library OAuth khusus **backend PHP + Composer** (memerlukan server PHP 8+ dan `vendor/` untuk menyimpan `clientSecret`). Karena arsitektur website ini menggunakan **Static Frontend + Supabase** agar paling hemat memori, integrasi Google OAuth langsung menggunakan **Supabase Auth Native Google Provider (`signInWithOAuth({ provider: 'google' })`)** — jauh lebih ringan (0 KB library ekstra), lebih aman (`Client Secret` tersimpan di server Supabase), dan langsung terhubung dengan RLS PostgreSQL.
3. **Halaman Login Admin Tersembunyi & Kredensial Bisa Diganti**
   - Tidak ada tombol atau tautan "Admin" di tampilan toko pembeli (Header Desktop, Mobile, maupun Footer).
   - Akses langsung lewat URL tersembunyi: **`/admin.html`** (dilengkapi `noindex, nofollow`).
   - Kredensial awal: Username **`admin`** / Password **`admin123`** — dapat langsung diganti kapan saja di **Admin Panel → Pengaturan → Ganti Username & Password Admin**.
4. **Upload Logo Toko Otomatis Update ke Storefront**
   - Admin dapat meng-upload/mengganti foto logo toko (PNG/JPG/WEBP/SVG tanpa crop) di **Pengaturan Toko**, dan otomatis langsung berubah di Header Desktop, Header Mobile, Footer, Admin Topbar, dan Favicon browser.
5. **Full CRUD Produk & Katalog (Zero-Crop)**
   - Tambah/edit/hapus produk, harga, harga coret, varian, stok, berat, multi-foto tanpa crop (`object-fit: contain`), dan deskripsi lengkap.
6. **Pembayaran Manual Kondisional Tanpa Payment Gateway + Konfirmasi WA (`0819 3028 4485`)**
   - **Transfer Bank Berlogo Otomatis**: Pilih bank (18 bank & e-wallet Indonesia) → logo otomatis muncul → isi nomor rekening & atas nama.
   - **QRIS Kondisional**: Hanya tampil di checkout setelah admin meng-upload & mengaktifkan gambar QRIS.
   - **Konfirmasi via WhatsApp**: Setelah order dibuat, pembeli melihat detail transfer/QRIS lalu klik tombol konfirmasi WhatsApp dengan pesan rincian order terisi otomatis.

---

## Panduan Setup Supabase & Google OAuth (5 Menit)

### 1. Setup Database, RLS & Storage
1. Buat proyek baru di [Supabase Dashboard](https://supabase.com/dashboard).
2. Buka **SQL Editor → New Query**, jalankan seluruh isi [`supabase/schema.sql`](supabase/schema.sql).
3. Buat akun admin di **Authentication → Users → Add User**:
   - Email: `admin@kedaikyu.online`
   - Password: `admin123` *(bisa langsung diganti dari menu Pengaturan Admin)*
   - Centang **Auto Confirm User**
4. Daftarkan user tersebut ke tabel `admin_users` di **SQL Editor**:
   ```sql
   INSERT INTO public.admin_users (user_id, username, email)
   SELECT id, 'admin', email FROM auth.users WHERE email = 'admin@kedaikyu.online'
   ON CONFLICT (user_id) DO NOTHING;
   ```
5. Salin **Project URL** dan **Publishable / Anon Key** dari **Project Settings → API**, lalu isi di [`js/config.js`](js/config.js).

### 2. Aktifkan Login & Daftar dengan Google (Gmail)
1. Buka [Google Cloud Console](https://console.cloud.google.com/apis/credentials) → buat **OAuth 2.0 Client ID** (Web Application).
2. Pada **Authorized redirect URIs**, tambahkan URL callback dari Supabase Anda:
   `https://<PROJECT-REF>.supabase.co/auth/v1/callback`
3. Di **Supabase Dashboard → Authentication → Providers → Google**, aktifkan **Enable Sign in with Google**, lalu masukkan **Client ID** dan **Client Secret** dari Google Cloud.
4. Di **Authentication → URL Configuration**, tambahkan **Site URL** (`https://kedaikyu.online`) dan **Redirect URLs** (`https://kedaikyu.online/**`, `http://localhost/kedaikyu.online/**`).

---

## Kontak Client
- **Brand:** Kedai-Q (Kuliner / Tahu Bumbu)
- **Domain:** `kedaikyu.online`
- **WhatsApp:** `0819 3028 4485`
- **Email:** `petanikota76@gmail.com`
- **Toko Blibli:** https://s.blibli.com/GNtk/65i20czo
