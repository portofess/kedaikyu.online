# Product Requirements Document (PRD)
## Website Toko Online & Landing Page — Kedai-Q (`kedaikyu.online`)

**Versi:** 1.0  
**Tanggal:** 29 Desember 2026  
**Client:** Kedai-Q (Kuliner / Tahu Bumbu)  
**Domain Target:** `kedaikyu.online`  
**Paket:** Paket Starter (Landing Page + Toko Online Ringan + Admin Panel)  
**Design System Reference:**
- Desktop: Skill `marketplace-ecommerce-desktop`
- Mobile: Skill `marketplace-ecommerce-mobile` (Preset *Crimson-Orange Deals* + sentuhan *Warm Terracotta*)

---

## 1. Ringkasan Proyek & Tujuan Bisnis

**Kedai-Q** adalah brand kuliner spesialis **tahu bumbu** yang ingin memiliki website toko online sekaligus landing page resmi di domain `kedaikyu.online`. Website harus menampilkan seluruh katalog, informasi produk, deskripsi lengkap, dan foto asli dari toko resmi Kedai-Q di Blibli (`https://s.blibli.com/GNtk/65i20czo`) **tanpa memotong (crop) gambar**, dengan tampilan modern berkonsep warna **Merah & Oranye 🍊** yang konsisten di Desktop maupun Mobile.

Sistem pembayaran menggunakan metode **manual tanpa payment gateway** (Transfer Bank & QRIS) yang tampil secara **kondisional** berdasarkan data yang sudah diinput/di-upload admin, lalu dilanjutkan dengan **konfirmasi pembayaran otomatis ke WhatsApp resmi Kedai-Q (`0819 3028 4485`)**.

### Identitas & Kontak Resmi
| Item | Detail |
| :--- | :--- |
| Nama Brand / Perusahaan | Kedai-Q |
| Kategori Usaha | Kuliner / Tahu Bumbu |
| Domain | `kedaikyu.online` |
| WhatsApp Resmi | `0819 3028 4485` (`https://wa.me/6281930284485`) |
| Email Resmi | `petanikota76@gmail.com` |
| Sumber Katalog & Aset | Toko Blibli (`https://s.blibli.com/GNtk/65i20czo`) |
| Skema Warna | Merah & Oranye 🍊 (di atas kanvas bersih putih/abu studio) |

---

## 2. Sistem Desain (Diselaraskan dengan Design Skills)

### 2.1 Palet Warna & Design Tokens (Merah & Oranye 🍊)
Mengadaptasi token `marketplace-ecommerce-desktop` dan `marketplace-ecommerce-mobile` (preset `crimson-deals` + aksen hangat):

```css
:root {
  /* Surfaces */
  --bg-page: #FFFFFF;
  --bg-hero: #FFF8F5;             /* Netral hangat sangat lembut */
  --bg-card: #FFFFFF;
  --bg-card-subtle: #F7F7F9;      /* Wadah foto produk tanpa crop */
  --bg-promo-dark: #111113;

  /* Ink / Text */
  --ink-primary: #111111;
  --ink-secondary: #52525B;
  --ink-muted: #71717A;
  --ink-inverse: #FFFFFF;

  /* Brand Merah & Oranye */
  --brand-red: #D71920;           /* Merah khas kuliner & flash promo */
  --brand-orange: #F25C19;        /* Oranye segar CTA utama & aksen */
  --brand-orange-hover: #D9480F;
  --brand-gradient: linear-gradient(135deg, #D71920 0%, #F25C19 60%, #FF8A3D 100%);
  --brand-tint: #FFF1EB;          /* Latar chip, ikon shortcut bulat */
  --accent-amber: #F59E0B;        /* Bintang rating & badge Terlaris */
  --accent-dark-btn: #111111;     /* Tombol Quick Add & ikon cart desktop */
  --success: #16A34A;             /* Status tersedia, sukses order, tombol WA */

  /* Borders & Radii */
  --border-subtle: #ECECEF;
  --radius-md: 12px;
  --radius-lg: 16px;
  --radius-xl: 24px;
  --radius-pill: 9999px;
}
```

### 2.2 Tipografi
- **Font Utama**: `Plus Jakarta Sans` atau `Inter` (Google Fonts).
- **Hero H1**: Desktop `clamp(2.5rem, 4vw, 3.5rem)` bold (`-0.03em`); Mobile `1.75rem–2rem`.
- **Section H2**: Desktop `1.5rem` (`24px`) bold; Mobile `1.125rem–1.25rem`.
- **Angka & Harga**: Wajib `font-variant-numeric: tabular-nums` agar nominal Rupiah & nomor rekening sejajar rapi.

### 2.3 Kebijakan Gambar & Konten Blibli (Zero-Crop Standard)
Sesuai permintaan khusus client agar **seluruh gambar, ukuran/proporsi gambar, judul, katalog, dan deskripsi dari Blibli disamakan utuh tanpa di-crop**:

1. **Penyimpanan Aset Asli**:
   - Semua gambar dari toko Blibli diunduh dan disimpan dalam **resolusi serta proporsi asli** tanpa pemotongan (`crop`) atau distorsi.
2. **Rendering Kartu Produk & Thumbnail (Anti-Crop)**:
   - Setiap frame gambar produk menggunakan wadah proporsional bersih (`bg-[#F7F7F9]` atau `bg-white` dengan `rounded-xl p-2`) dan CSS **`object-contain w-full h-full`** — **DILARANG** memakai `object-cover` pada foto produk karena berpotensi memotong sisi kemasan, teks promo, atau porsi tahu bumbu.
3. **Rendering Detail Produk (PDP) & Lightbox**:
   - Galeri multi-foto menampilkan gambar penuh menggunakan `object-contain` disertai indikator jumlah slide (`1/N`) serta **fitur klik zoom (Lightbox)** untuk melihat gambar dalam ukuran aslinya.
4. **Rendering Banner / Poster Promo Blibli**:
   - Jika memakai gambar banner/poster informasi dari Blibli, gunakan `w-full h-auto block` agar rasio tinggi mengikuti ukuran asli 100% tanpa terpotong di Desktop maupun Mobile.
5. **Sinkronisasi Teks Penuh**:
   - Seluruh judul produk, harga normal, harga coret/diskon, kategori/etalase, varian (rasa/level/ukuran/kemasan), berat, dan **deskripsi lengkap per produk** dari Blibli dimasukkan apa adanya ke database sehingga isi katalog identik dengan toko Blibli Kedai-Q (dan tetap dapat diperbarui kapan saja dari Admin Panel).

---

## 3. Arsitektur Halaman Pembeli (Frontend)

### 3.1 Pengalaman Desktop (`>= 1024px` — `marketplace-ecommerce-desktop`)
1. **Top Announcement Bar** (`bg-[#111113]` / `#B91C1C`, tinggi `36px`):
   - Menampilkan keunggulan singkat Kedai-Q (*Tahu Bumbu Fresh • Pembayaran Transfer Bank & QRIS • Konfirmasi Cepat via WhatsApp*).
2. **Sticky Navbar 3-Zona** (`h-[72px]`, putih transparan blur):
   - **Kiri**: Logo & wordmark **Kedai-Q**.
   - **Tengah**: Menu (`Beranda`, `Katalog Menu`, `Terlaris`, `Cara Pesan`, `Tentang Kami`, `Kontak`).
   - **Kanan**: Ikon Search, Keranjang Belanja (dengan badge jumlah oranye-merah), dan tombol pill kecil `Chat WA`.
3. **Editorial Split Hero Section** (`bg-[#FFF8F5]`):
   - **Kiri (45%)**: Eyebrow oranye (`KULINER KHAS • TAHU BUMBU`), Headline utama Kedai-Q, subdeskripsi dari profil toko Blibli, 2 tombol CTA (`Pesan Sekarang →` solid merah-oranye & `Lihat Katalog` putih berbingkai), serta strip social proof (rating & jumlah pembeli dari Blibli).
   - **Kanan (55%)**: Elemen bentuk lengkung/arch gradien merah-oranye (`--brand-gradient`) yang membingkai foto produk unggulan Kedai-Q (`object-contain`, tidak terpotong) + **2–3 Floating Product Callout Cards** (kartu putih melayang berisi thumbnail utuh, nama produk, dan harga yang bisa diklik langsung ke detail produk).
4. **Trust / Value Proposition Strip (4 Kolom)**:
   - 4 poin keunggulan produk & layanan Kedai-Q dengan ikon garis tipis rapi.
5. **Filter / Shop by Categories**:
   - Baris kartu kategori / etalase sesuai struktur toko Blibli Kedai-Q dengan link `Lihat Semua →`.
6. **Katalog Produk Lengkap (Grid 4–6 Kolom)**:
   - Fitur pencarian cepat & filter kategori.
   - Setiap kartu produk memuat: badge (`Baru` / `Diskon %` / `Terlaris`), wadah foto **`object-contain`** tanpa crop, judul produk asli Blibli, harga & harga coret (`tabular-nums`), rating bintang, dan tombol lingkaran hitam `+ Keranjang`.
7. **Menu Terlaris / Best Sellers (Grid Horizontal 3 Kolom)**:
   - Kartu horizontal berlatar `#F7F7F9` dengan badge amber `Terlaris`, foto produk utuh di kiri, nama + harga + kutipan deskripsi + tombol solid hitam **`Quick Add`** di kanan.
8. **Dual Promo Banner (50/50 Split)**:
   - **Kiri (Gradien Merah-Oranye)**: Promo paket hemat / info pesanan khusus + tombol `Pesan Sekarang`.
   - **Kanan (Dark Obsidian)**: Info resmi toko Blibli Kedai-Q & pemesanan partai/acara via WhatsApp.
9. **Cara Pesan (4 Langkah) & Testimoni Pembeli**:
   - Panduan ringkas alur beli → bayar → konfirmasi WA, plus ulasan asli dari pembeli Blibli.
10. **Footer Trust Bar & Footer Kontak**:
    - Alamat/info toko, tautan cepat, email `petanikota76@gmail.com`, tombol WhatsApp `0819 3028 4485`, serta tautan ke toko resmi Blibli.

### 3.2 Pengalaman Mobile (`360px–430px` — `marketplace-ecommerce-mobile`)
1. **Curved Brand Header** (`rounded-b-[28px]`, latar `--brand-gradient`):
   - Baris atas: Logo putih **Kedai-Q**, ikon Info/WA, dan ikon Keranjang dengan badge angka.
   - Baris bawah: **Search Bar Pill Putih** (`Cari tahu bumbu favoritmu...`).
2. **Hero Promo Card Mobile**:
   - Kartu promo merah-oranye/gelap dengan foto produk utuh tanpa crop dan tombol pill `Pesan Sekarang →`.
3. **Quick Category Shortcuts (4 Ikon Bulat)** & **Horizontal Filter Chips**:
   - Shortcut bulat berlatar `--brand-tint` + deretan pill kategori yang bisa digeser horizontal (`overflow-x-auto no-scrollbar`).
4. **Grid Katalog 2 Kolom**:
   - Kartu produk proporsional dengan wadah foto `object-contain`, badge diskon, harga tebal, rating, dan tombol tambah keranjang mudah disentuh (`min-h-[44px]`).
5. **Product Detail Page (PDP) Mobile**:
   - Galeri geser multi-foto (`object-contain` + zoom lightbox), tombol kembali & share melayang, indikator slide (`1/N`), judul lengkap, harga, stok, pilihan varian, **deskripsi lengkap asli Blibli** (format paragraf & poin terjaga), qty stepper (`− 1 +`), dan sticky bottom bar berisi 2 tombol pill **`Tambah ke Keranjang`** & **`Beli Langsung`**.
6. **My Cart (Keranjang) Mobile**:
   - Checklist item, thumbnail produk utuh, kontrol `− 1 +`, ringkasan Subtotal, dan tombol full-width pill **`Lanjut ke Checkout`**.
7. **Checkout (3-Step Stepper)**:
   - Indikator `1 Data Pemesan` → `2 Pembayaran` → `3 Konfirmasi WA`.
   - Pilihan metode pembayaran dinamis (Transfer Bank berlogo & QRIS kondisional).
8. **Halaman Instruksi Pembayaran & Konfirmasi WA (Track/Status Pesanan)**:
   - Ikon centang hijau **`Pesanan Berhasil Dibuat!`**, kode order, rincian nominal & detail transfer/QRIS, tombol **Salin No. Rek** / **Unduh QRIS**, dan tombol full-width **`Konfirmasi Pembayaran via WhatsApp`**.
9. **Fixed Bottom Tab Navigation (4 Tab)**:
   - `Beranda`, `Katalog`, `Keranjang` (dengan badge), dan `Pesanan / Kontak` (aman dengan `pb-24` agar konten bawah tidak tertutup).

---

## 4. Spesifikasi Fungsional Khusus Pembayaran (Tanpa Payment Gateway)

### 4.1 Aturan Tampil Kondisional (Conditional Visibility)
| Kondisi di Admin Panel | Tampilan di Halaman Checkout Pembeli |
| :--- | :--- |
| Belum upload QRIS **dan** belum ada rekening bank aktif | Opsi QRIS & Bank disembunyikan. Tampil tombol langsung **"Pesan & Konfirmasi via WhatsApp"**. |
| Sudah tambah ≥ 1 rekening bank aktif, belum upload QRIS | **Hanya** opsi **Transfer Bank** yang tampil (beserta logo masing-masing bank & no. rekening). Opsi QRIS tidak tampil. |
| Sudah upload & aktifkan QRIS, belum ada rekening bank aktif | **Hanya** opsi **QRIS** yang tampil (beserta gambar QRIS). Opsi Transfer Bank tidak tampil. |
| Keduanya sudah aktif (Rekening Bank + QRIS ter-upload) | Pembeli bisa memilih salah satu: **Transfer Bank** (pilih bank yang diinginkan) atau **QRIS**. |

### 4.2 Sistem Logo Bank Otomatis di Admin Panel
- Sistem menyediakan **katalog master bank lokal** (aset logo SVG/PNG tersimpan di `/assets/banks/`, tajam dan tidak bergantung link eksternal):
  - **Bank Utama**: BCA, BRI, BNI, Bank Mandiri, BSI (Bank Syariah Indonesia), CIMB Niaga, Bank Danamon, Bank Permata, BTN, Bank Mega, OCBC, Panin Bank, Bank Sinarmas.
  - **Bank Digital & E-Wallet (Opsional)**: Bank Jago, SeaBank, Blu by BCA Digital, Bank Neo Commerce (BNC), GoPay, OVO, DANA, ShopeePay.
- **Alur Input di Admin**:
  1. Admin klik **`+ Tambah Rekening Bank`**.
  2. Admin memilih bank dari dropdown/pilihan **Nama Bank**.
  3. **Logo bank otomatis muncul** di kotak preview secara *real-time* (admin tidak perlu mencari atau upload logo bank secara manual).
  4. Admin mengisi **Nomor Rekening** dan **Atas Nama (Pemilik Rekening)**, lalu klik **Simpan**.
  5. Rekening langsung tampil di checkout lengkap dengan logo bank, nomor rekening, atas nama, dan tombol **Salin No. Rek**.

### 4.3 Manajemen Upload QRIS di Admin Panel
- Admin masuk ke menu **Pengaturan Pembayaran → Tab QRIS**.
- Admin meng-upload gambar QRIS (`JPG/PNG/WEBP`, maks 5 MB), mengisi **Nama Merchant QRIS** (mis. *Kedai-Q*), dan mengaktifkan toggle **Tampilkan QRIS**.
- Gambar QRIS dirender utuh (`object-contain`, tanpa crop) agar barcode QR selalu 100% bisa dipindai kamera aplikasi e-wallet/m-banking, disertai tombol **Perbesar QRIS** & **Unduh Gambar QRIS**.
- Jika admin menghapus gambar QRIS atau mematikan toggle, metode QRIS langsung hilang dari halaman checkout.

### 4.4 Alur Konfirmasi Pembayaran via WhatsApp (`0819 3028 4485`)
1. Setelah pembeli mengisi form checkout (*Nama, No. WhatsApp, Alamat Lengkap, Catatan*) dan memilih metode bayar (*Transfer Bank [Nama Bank]* atau *QRIS*), pembeli klik **`Buat Pesanan`**.
2. Pesanan tersimpan ke database dengan nomor unik (format: `KQ-YYYYMMDD-XXX`) dan status `Menunggu Pembayaran`.
3. Muncul halaman **Instruksi Pembayaran** yang menampilkan:
   - Kode Pesanan & Total Pembayaran (`Rp ...`).
   - Detail pembayaran sesuai pilihan (Kartu Rekening dengan **Logo Bank + No. Rek + Atas Nama + Tombol Salin**, atau **Gambar QRIS utuh + Tombol Unduh**).
   - Tombol CTA utama berwarna hijau/merah-oranye: **`Konfirmasi Pembayaran via WhatsApp`**.
4. Saat tombol diklik, terbuka WhatsApp ke nomor `6281930284485` dengan isi pesan otomatis:
   ```text
   Halo Kedai-Q! Saya ingin konfirmasi pembayaran pesanan:

   No. Pesanan : KQ-20261229-001
   Nama        : [Nama Pemesan]
   No. WA      : [No HP Pemesan]
   Alamat      : [Alamat Lengkap]

   Rincian Pesanan:
   1. [Nama Produk] ([Varian]) x[Qty] = Rp[Subtotal]
   ...
   Total Bayar : Rp[Total]
   Metode Bayar: [Transfer Bank BCA - 1234567890 / QRIS]

   Berikut saya lampirkan bukti pembayarannya. Terima kasih!
   ```

---

## 5. Spesifikasi Admin Panel Tersembunyi (`/admin.html`) & Akun Google Pelanggan

- **Halaman Login Admin Tersembunyi**: Tidak ada tautan/tombol Admin di tampilan storefront publik (dilengkapi `noindex, nofollow`). Login awal menggunakan username `admin` dan password `admin123`, dan dapat diganti kapan saja di menu **Pengaturan → Ganti Username & Password Admin**.
- **Upload Logo Toko Otomatis**: Admin dapat meng-upload/mengganti foto logo toko (tanpa crop) yang otomatis tampil di Header Desktop, Header Mobile, Footer, dan Favicon.
- **Login & Buat Akun Pelanggan dengan Google (Gmail)**: Menggunakan **Supabase Auth Native Google OAuth** (`signInWithOAuth({ provider: 'google' })`) + pendaftaran Gmail & Password (lebih ringan & 0 MB RAM dibanding library PHP `thephpleague/oauth2-google`), lengkap dengan simpan profil alamat & riwayat pesanan pelanggan (`customer_profiles` & `orders.user_id`).

| Modul | Fitur Utama |
| :--- | :--- |
| **Autentikasi Admin** | Halaman login tersembunyi (`/admin.html`), username `admin` / `admin123` (bisa diganti di Pengaturan Admin), plus opsi Google Admin untuk email terdaftar di `admin_users`. |
| **Dashboard** | Ringkasan jumlah produk, total pesanan masuk, status aktif QRIS, dan jumlah rekening bank aktif. |
| **Kelola Produk (Full CRUD)** | CRUD produk, multi-upload gambar (disimpan asli tanpa crop) atau tempel URL gambar Blibli, harga normal/promo, varian, stok, kategori, deskripsi penuh, dan toggle `Best Seller`. |
| **Kelola Kategori** | CRUD kategori/etalase produk dan urutan tampilan. |
| **Pengaturan Bank** | Pilih bank (logo otomatis muncul), input nomor rekening, atas nama, urutan, dan toggle aktif/nonaktif. |
| **Pengaturan QRIS** | Upload/ganti/hapus gambar QRIS, nama merchant, catatan pembayaran, dan toggle aktif/nonaktif. |
| **Pesanan Masuk** | Lihat detail pesanan, ubah status (*Menunggu Pembayaran*, *Terkonfirmasi*, *Diproses*, *Dikirim*, *Selesai*, *Dibatalkan*), tombol cepat chat WA pembeli. |
| **Pengaturan Toko & Logo** | Upload/ganti **Foto Logo Toko** (otomatis update ke tampilan toko), ganti username & password admin, ubah nama brand, nomor WA (`0819 3028 4485`), email (`petanikota76@gmail.com`), tautan Blibli, dan banner hero. |

---

## 6. Arsitektur Teknis & Skema Database (Ultra-Ringan + Supabase)

Dirancang dengan pendekatan **Zero-Server-RAM & Hemat Memori Maksimal** agar super ringan di perangkat pembeli maupun hosting (langsung jalan di **Vercel / Cloudflare Pages / Netlify / GitHub Pages / XAMPP** tanpa backend server berat):
- **Frontend**: Pure Static **HTML5 + Modular Lean CSS (< 25KB, tanpa framework JS/CSS runtime berat) + Native ES6 Vanilla JavaScript**.
- **Database, Auth & Storage**: **Supabase** (`@supabase/supabase-js` v2 pinned):
  - **PostgreSQL + Row Level Security (RLS)**: Semua tabel terlindungi RLS dengan pemisahan peran `anon` (pembeli) dan `authenticated` admin terdaftar (`public.admin_users`).
  - **Supabase Auth**: Login admin aman berbasis email/password.
  - **Supabase Storage (`kedaikyu-media`)**: Penyimpanan gambar produk (ukuran asli tanpa crop) & gambar QRIS dengan akses baca publik dan tulis khusus admin.
- **Mode Preview Lokal Otomatis**: Jika kredensial Supabase di `js/config.js` belum diisi, aplikasi otomatis berjalan dalam mode preview lokal (`localStorage`) agar tampilan & fitur admin bisa langsung dicoba sebelum disambungkan ke proyek Supabase.
- **Keamanan**: Validasi MIME upload, HTML escaping anti-XSS, RLS ketat (pembeli anonim hanya bisa `INSERT` pesanan, tidak bisa `SELECT` data pesanan pelanggan lain), tanpa ekspos `service_role` key di frontend.

### Tabel Database Inti (Supabase PostgreSQL)
1. `admin_users` — `user_id (uuid PK -> auth.users)`, `email`, `created_at`
2. `store_settings` — `id`, `store_name`, `tagline`, `description`, `whatsapp`, `email`, `address`, `blibli_url`, `hero_title`, `hero_subtitle`, `hero_image`, `qris_image`, `qris_merchant_name`, `qris_notes`, `qris_active`, `updated_at`
3. `bank_accounts` — `id`, `bank_code`, `bank_name`, `account_number`, `account_holder`, `is_active`, `sort_order`, `created_at`
4. `categories` — `id`, `name`, `slug`, `icon`, `image`, `sort_order`, `is_active`
5. `products` — `id`, `category_id`, `name`, `slug`, `price`, `original_price`, `variants_json`, `weight_gram`, `stock`, `rating`, `sold_count`, `description`, `images_json`, `is_bestseller`, `is_new`, `is_active`, `blibli_product_url`, `created_at`
6. `orders` — `id`, `order_code`, `customer_name`, `customer_phone`, `customer_address`, `notes`, `payment_method` (`bank` / `qris` / `wa_only`), `bank_name`, `bank_account_number`, `bank_account_holder`, `items_json`, `total_amount`, `status`, `created_at`
7. `testimonials` — `id`, `customer_name`, `rating`, `comment`, `source`, `is_active`

---

## 7. Status & Rencana Sinkronisasi Data Blibli

| Item | Status | Keterangan |
| :--- | :--- | :--- |
| PRD & Arsitektur Desain | **Selesai** | Diselaraskan dengan `marketplace-ecommerce-desktop` & `marketplace-ecommerce-mobile`. |
| Pengambilan Data & Gambar Blibli (`https://s.blibli.com/GNtk/65i20czo`) | **Menunggu Akses Browser / File** | Chrome remote debugging belum aktif sehingga link Blibli belum dapat ditarik otomatis. |

### Cara Menyinkronkan 100% Data & Gambar Blibli (Tanpa Crop)
Pilih salah satu metode:
- **Opsi 1 (Otomatis via Browser)**: Jalankan Google Chrome → buka `chrome://inspect/#remote-debugging` dan aktifkan remote debugging → konfirmasi agar agent langsung membuka `https://s.blibli.com/GNtk/65i20czo`, mengekstrak seluruh teks katalog & deskripsi, serta mengunduh semua gambar aslinya ke folder proyek.
- **Opsi 2 (Ekspor Manual)**: Buka link Blibli di browser kamu → simpan halaman / salin daftar produk & deskripsi + simpan gambar-gambarnya ke `c:\xampp\htdocs\kedaikyu.online\blibli_assets\` → agent langsung memasukkannya ke database & tampilan tanpa crop.

---

## 8. Kriteria Penerimaan (Acceptance Criteria)
1. **Desktop & Mobile Parity**: Tampilan desktop mengikuti layout `marketplace-ecommerce-desktop` dan tampilan mobile (`360px–430px`) mengikuti `marketplace-ecommerce-mobile` tanpa horizontal overflow.
2. **Zero-Crop Verification**: Seluruh gambar produk, galeri PDP, dan gambar QRIS tampil utuh 100% (`object-contain` / `w-full h-auto`) tanpa ada bagian terpotong.
3. **Konten Blibli Identik**: Judul, harga, varian, deskripsi lengkap, dan gambar produk sama persis dengan toko Blibli Kedai-Q.
4. **Conditional Payment Verified**:
   - QRIS **tidak tampil** saat belum di-upload, dan langsung tampil setelah di-upload & diaktifkan di admin.
   - Daftar bank **tidak tampil** saat kosong, dan setiap bank yang dipilih di admin otomatis menampilkan **logo bank** + nomor rekening + tombol salin.
5. **WhatsApp Confirmation Verified**: Setelah checkout, tombol konfirmasi membuka WhatsApp ke `0819 3028 4485` dengan pesan terisi otomatis lengkap (Kode Order, Nama, Alamat, Daftar Produk, Total, dan Metode Pembayaran).
