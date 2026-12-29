# Kedai-Q (`kedaikyu.online`) — Website Toko Online & Landing Page Tahu Bumbu

Website toko online + landing page **ultra-ringan dan hemat memori (0 MB Server RAM)** menggunakan **Pure Static HTML5 + Lean CSS + Native ES Modules Vanilla JavaScript** dengan database & penyimpanan media berbasis **Supabase**.

Didesain dengan **latar putih bersih (`#FFFFFF`)**, **kartu timbul ber-shadow dengan efek membesar halus saat hover**, dan aksen selingan **Oranye (`#F25C19`) & Merah (`#D71920`)**.

---

## Struktur Halaman Terpisah (Multi-Page)
| File | Menu | Isi Utama |
| :--- | :--- | :--- |
| `index.html` | **Beranda** | Hero putih dengan judul 2 warna tidak tebal (hitam & oranye), kartu produk kanan-kiri mengambang naik turun, keunggulan, preview kategori, pilihan menu, terlaris, promo split, testimoni. |
| `menu.html` | **Menu Tahu Bumbu** | **Banner thumbnail slideshow** otomatis & bisa digeser (touch/drag), kategori bulat bergaris merah aktif, pencarian cepat, dan katalog lengkap. Klik `+` otomatis membuka **sidebar keranjang**. |
| `kategori.html` | **Kategori** | Etalase seluruh kategori beserta jumlah menu. |
| `terlaris.html` | **Terlaris** | Daftar produk terlaris & ulasan pelanggan. |
| `cara-pesan.html` | **Cara Pesan** | Panduan 4 langkah pemesanan, metode pembayaran aktif, dan FAQ. |
| `kontak.html` | **Kontak** | WhatsApp (`0819 3028 4485`), email (`petanikota76@gmail.com`), jam operasional, kirim pesan cepat ke WA, dan testimoni. |
| `admin.html` | **Hidden Visual Admin** | Tampilan **identik dengan website asli**! Klik teks, logo, foto hero, kategori, produk, atau testimoni untuk membuka **sidebar kanan (PC geser kiri) / pop-up (HP)** untuk edit, upload gambar tanpa crop, atau hapus. Klik tombol **`+`** di tiap bagian untuk menambah konten — web otomatis memanjang & tersusun rapi. Akses lewat **`/.admin`**, **`/admin`**, atau **`/admin.html`**. |

---

## Login Admin & Setup Supabase

- **Login Admin**: Username **`admin`**, Password **`admin123`** *(login dengan Google sudah dihapus; username & password bisa diganti kapan saja di Admin → tab Akun)*.
- **Sambungkan Supabase**:
  1. Jalankan seluruh isi [`supabase/schema.sql`](supabase/schema.sql) di **Supabase SQL Editor**.
  2. Buat akun admin di **Authentication → Users → Add User** (`admin@kedaikyu.online` / `admin123`, centang *Auto Confirm User*).
  3. Daftarkan ke tabel `public.admin_users`:
     ```sql
     INSERT INTO public.admin_users (user_id, username, email)
     SELECT id, 'admin', email FROM auth.users WHERE email = 'admin@kedaikyu.online'
     ON CONFLICT (user_id) DO NOTHING;
     ```
  4. Isi `SUPABASE_URL` dan `SUPABASE_ANON_KEY` dari **Project Settings → API** di [`js/config.js`](js/config.js).

---

## Kontak Client
- **Brand:** Kedai-Q (Kuliner / Tahu Bumbu)
- **Domain:** `kedaikyu.online`
- **WhatsApp:** `0819 3028 4485`
- **Email:** `petanikota76@gmail.com`
