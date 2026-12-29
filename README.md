# Kedai-Q (`kedaikyu.online`) — Website Toko Online & Landing Page Tahu Bumbu

Website toko online + landing page **ultra-ringan dan hemat memori (0 MB Server RAM)** menggunakan **Pure Static HTML5 + Lean CSS + Native ES Modules Vanilla JavaScript** dengan database, autentikasi, dan penyimpanan media berbasis **Supabase**.

Didesain dengan konsep warna **Merah & Oranye 🍊** yang diselaraskan dengan sistem desain `marketplace-ecommerce-desktop` (tampilan desktop editorial + floating product cards) dan `marketplace-ecommerce-mobile` (curved crimson-orange header, bottom tab bar, 3-step checkout).

---

## Fitur Utama

1. **Ultra-Ringan & Hemat Memori**
   - Tanpa Node.js server runtime, tanpa framework JS berat, tanpa build step wajib.
   - Siap langsung di-deploy gratis & cepat di **Vercel, Cloudflare Pages, Netlify, GitHub Pages**, atau **XAMPP / cPanel**.
2. **Standar Gambar Tanpa Crop (Zero-Crop)**
   - Semua foto produk, galeri detail, dan QRIS disimpan dalam proporsi aslinya dan dirender menggunakan `object-fit: contain` + **Lightbox Zoom**, sehingga gambar katalog dari toko Blibli tidak akan terpotong.
3. **Pembayaran Manual Kondisional (Tanpa Payment Gateway)**
   - **Transfer Bank Berlogo Otomatis**: Di `/admin.html`, cukup pilih bank (*BCA, BRI, BNI, Mandiri, BSI, CIMB Niaga, Permata, Danamon, BTN, Mega, OCBC, Bank Jago, SeaBank, blu, GoPay, OVO, DANA, ShopeePay*) → **logo bank otomatis muncul**, lalu masukkan nomor rekening & atas nama.
   - **QRIS Kondisional**: Opsi QRIS di halaman checkout **hanya tampil setelah gambar QRIS di-upload dan diaktifkan** di Admin Panel.
   - **Konfirmasi via WhatsApp (`0819 3028 4485`)**: Setelah pembeli membuat pesanan, tampil detail rekening (berlogo bank + tombol Salin) atau gambar QRIS utuh + tombol konfirmasi WhatsApp dengan pesan rincian pesanan terisi otomatis.
4. **Database & Storage Supabase Aman (RLS Aktif)**
   - Seluruh tabel memakai **Row Level Security (RLS)**.
   - Pembeli anonim hanya bisa melihat katalog/rekening aktif dan membuat (`INSERT`) pesanan baru tanpa bisa membaca data pesanan pelanggan lain.

---

## Panduan Setup Supabase (5 Menit)

1. Buat proyek baru di [Supabase](https://supabase.com/dashboard).
2. Buka **SQL Editor → New Query**, salin seluruh isi file [`supabase/schema.sql`](supabase/schema.sql), lalu klik **Run**.
   - Ini otomatis membuat semua tabel (`store_settings`, `bank_accounts`, `categories`, `products`, `orders`, `testimonials`, `admin_users`), kebijakan **RLS**, serta Storage Bucket publik `kedaikyu-media`.
3. Buat akun admin di **Authentication → Users → Add User** (masukkan email mis. `petanikota76@gmail.com` & password kuat, centang *Auto Confirm User*).
4. Daftarkan user tersebut ke tabel `admin_users` lewat **SQL Editor**:
   ```sql
   INSERT INTO public.admin_users (user_id, email)
   SELECT id, email FROM auth.users WHERE email = 'petanikota76@gmail.com';
   ```
5. Buka **Project Settings → API**, salin **Project URL** dan **Publishable / Anon Key**, lalu isi di [`js/config.js`](js/config.js):
   ```js
   export const KEDAIQ_CONFIG = {
     SUPABASE_URL: 'https://PROJECT-REF.supabase.co',
     SUPABASE_ANON_KEY: 'PUBLISHABLE-OR-ANON-KEY-ANDA',
     ...
   };
   ```
   *(Catatan: Jangan pernah menaruh `service_role` key di frontend).*
6. Buka `/admin.html`, login, lalu:
   - Masuk tab **Pembayaran** untuk memilih bank (logo otomatis muncul) & upload gambar **QRIS**.
   - Masuk tab **Produk & Katalog** untuk melengkapi/mengganti foto & deskripsi persis dari toko Blibli (`https://s.blibli.com/GNtk/65i20czo`).

---

## Mode Preview Lokal (Tanpa Setup Supabase Dulu)

Selama `SUPABASE_URL` di `js/config.js` masih kosong, website otomatis berjalan dalam **Mode Preview Lokal (`localStorage`)**, sehingga Anda dapat langsung membuka `index.html` dan `admin.html` lewat XAMPP (`http://localhost/kedaikyu.online/`) untuk menguji tampilan Desktop/Mobile, Auto Bank Logo Picker, Conditional QRIS Upload, dan Checkout WhatsApp.

---

## Kontak Client
- **Brand:** Kedai-Q (Kuliner / Tahu Bumbu)
- **Domain:** `kedaikyu.online`
- **WhatsApp:** `0819 3028 4485`
- **Email:** `petanikota76@gmail.com`
- **Toko Blibli:** https://s.blibli.com/GNtk/65i20czo
