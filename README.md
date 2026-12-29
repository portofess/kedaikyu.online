# Kedai-Q (`kedaikyu.online`) — Website Toko Online & Landing Page Tahu Bumbu

Website toko online + landing page **ultra-ringan dan hemat memori (0 MB Server RAM)** menggunakan **Pure Static HTML5 + Lean CSS + Native ES Modules Vanilla JavaScript** dengan database, autentikasi (termasuk **Google OAuth asli via Supabase Auth**), dan penyimpanan media berbasis **Supabase**.

Didesain dengan **latar putih bersih (`#FFFFFF`)** dan aksen selingan **Oranye (`#F25C19`) & Merah (`#D71920`)**.

---

## Struktur Halaman Terpisah (Multi-Page)
| File | Menu | Isi Utama |
| :--- | :--- | :--- |
| `index.html` | **Beranda** | Hero putih dengan judul 2 warna tidak tebal (hitam & oranye), kartu produk kanan-kiri mengambang naik turun, keunggulan, preview kategori, pilihan menu, terlaris, promo split, testimoni. |
| `menu.html` | **Menu Tahu Bumbu** | **Banner thumbnail slideshow** otomatis & bisa digeser (touch/drag), tombol kategori bulat bergaris merah aktif, pencarian cepat, dan katalog lengkap dengan tombol `+` merah. |
| `kategori.html` | **Kategori** | Etalase seluruh kategori beserta jumlah menu (klik langsung menuju `menu.html?cat=...`). |
| `terlaris.html` | **Terlaris** | Daftar produk terlaris & ulasan pelanggan. |
| `cara-pesan.html` | **Cara Pesan** | Panduan 4 langkah pemesanan, metode pembayaran aktif (Transfer Bank berlogo & QRIS kondisional), dan FAQ. |
| `kontak.html` | **Kontak** | WhatsApp (`0819 3028 4485`), email (`petanikota76@gmail.com`), jam operasional, kirim pesan cepat ke WA, dan testimoni. |
| `admin.html` | **Hidden Admin** | **Tidak tampil** tombol/link Masuk/Daftar di halaman publik. Akses melalui **`/.admin`**, **`/admin`**, atau **`/admin.html`** (sudah disiapkan `.htaccess`, `vercel.json`, dan `_redirects`). |

---

## Setup Google OAuth Asli (Bukan Simulasi) & Supabase

1. Buat proyek baru di [Supabase Dashboard](https://supabase.com/dashboard).
2. Buka **SQL Editor → New Query**, jalankan seluruh isi [`supabase/schema.sql`](supabase/schema.sql).
3. Buat akun admin awal di **Authentication → Users → Add User**:
   - Email: `admin@kedaikyu.online`
   - Password: `admin123` *(bisa diganti di Admin Panel → Pengaturan)*
   - Centang **Auto Confirm User**
4. Daftarkan user ke tabel `public.admin_users`:
   ```sql
   INSERT INTO public.admin_users (user_id, username, email)
   SELECT id, 'admin', email FROM auth.users WHERE email = 'admin@kedaikyu.online'
   ON CONFLICT (user_id) DO NOTHING;
   ```
5. Salin **Project URL** dan **Publishable / Anon Key** dari **Project Settings → API**, lalu isi di [`js/config.js`](js/config.js).
6. **Aktifkan Login Google Asli**:
   - Buka [Google Cloud Console](https://console.cloud.google.com/apis/credentials) → buat **OAuth 2.0 Client ID** (Web Application).
   - Tambahkan **Authorized redirect URI**:
     `https://<PROJECT-REF>.supabase.co/auth/v1/callback`
   - Di **Supabase Dashboard → Authentication → Providers → Google**, aktifkan **Enable Sign in with Google** lalu tempel **Client ID** dan **Client Secret**.
   - Di **Authentication → URL Configuration**, isi **Site URL** (`https://kedaikyu.online`) dan **Redirect URLs** (`https://kedaikyu.online/**`, `http://localhost/kedaikyu.online/**`).
   - Daftarkan email Gmail admin Anda di `public.admin_users` agar bisa masuk admin dengan akun Google asli tersebut.

---

## Kontak Client
- **Brand:** Kedai-Q (Kuliner / Tahu Bumbu)
- **Domain:** `kedaikyu.online`
- **WhatsApp:** `0819 3028 4485`
- **Email:** `petanikota76@gmail.com`
