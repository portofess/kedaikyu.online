/**
 * Starter data (Preview Lokal). Generated catalog: produk kuliner / tahu bumbu Kedai-Q.
 * bank_accounts sengaja kosong & QRIS nonaktif: pembayaran tampil hanya setelah admin mengisi.
 */
export const SEED_DATA = {
  "settings": {
    "id": 1,
    "store_name": "Kedai-Q",
    "store_logo": "",
    "brand_niche": "Kuliner • Tahu Bumbu",
    "tagline": "Gurihnya Tahu Bumbu Kedai-Q, Fresh & Bikin Nagih",
    "description": "Kedai-Q menghadirkan olahan tahu bumbu racikan khas dengan bahan segar pilihan, kemasan higienis, dan cita rasa gurih pedas yang pas untuk santapan keluarga maupun camilan harian.",
    "whatsapp": "0819 3028 4485",
    "email": "petanikota76@gmail.com",
    "address": "Indonesia • Pengiriman Instant, Same Day & Reguler",
    "hours": "Setiap Hari, 08.00 – 21.00 WIB",
    "blibli_url": "",
    "hero_eyebrow": "KULINER KHAS • TAHU BUMBU",
    "hero_title": "Nikmati Tahu Bumbu Racikan Khas Kedai-Q",
    "hero_subtitle": "Dibuat segar setiap hari dengan bumbu rempah pilihan. Pesan praktis, bayar lewat Transfer Bank atau QRIS, dan konfirmasi langsung ke WhatsApp.",
    "hero_image": "assets/images/hero-tahu-bumbu.jpg",
    "announcement_text": "Tahu Bumbu Fresh Setiap Hari • Pembayaran Transfer Bank & QRIS • Konfirmasi Cepat via WhatsApp 0819 3028 4485",
    "qris_image": "",
    "qris_merchant_name": "Kedai-Q",
    "qris_notes": "Scan QRIS di atas melalui m-Banking atau E-Wallet (GoPay, OVO, DANA, ShopeePay, LinkAja), lalu kirim bukti bayar ke WhatsApp.",
    "qris_active": false,
    "admin_username": "admin",
    "admin_auth_email": "admin@kedaikyu.online",
    "banner_slides_json": []
  },
  "bank_accounts": [],
  "categories": [
    {
      "id": "cat-1",
      "name": "Tahu Bumbu Siap Saji",
      "slug": "tahu-bumbu-siap-saji",
      "icon": "flame",
      "image": "assets/images/tahu-bumbu-original.jpg",
      "sort_order": 1,
      "is_active": true
    },
    {
      "id": "cat-2",
      "name": "Varian Pedas",
      "slug": "varian-pedas",
      "icon": "chili",
      "image": "assets/images/tahu-bumbu-pedas.jpg",
      "sort_order": 2,
      "is_active": true
    },
    {
      "id": "cat-3",
      "name": "Paket Hemat & Frozen",
      "slug": "paket-frozen",
      "icon": "box",
      "image": "assets/images/tahu-bumbu-frozen.jpg",
      "sort_order": 3,
      "is_active": true
    },
    {
      "id": "cat-4",
      "name": "Bumbu & Sambal",
      "slug": "bumbu-sambal",
      "icon": "jar",
      "image": "assets/images/sambal-bumbu-botol.jpg",
      "sort_order": 4,
      "is_active": true
    },
    {
      "id": "cat-5",
      "name": "Lauk Pendamping",
      "slug": "lauk-pendamping",
      "icon": "utensils",
      "image": "assets/images/tempe-bumbu-pedas.jpg",
      "sort_order": 5,
      "is_active": true
    }
  ],
  "products": [
    {
      "id": "prod-1",
      "category_id": "cat-1",
      "name": "Tahu Bumbu Original Kedai-Q (Isi 10 Pcs)",
      "slug": "tahu-bumbu-original-kedai-q",
      "price": 25000,
      "original_price": 30000,
      "variants_json": [
        "Original Gurih",
        "Sedang",
        "Extra Bawang Goreng"
      ],
      "weight_gram": 350,
      "stock": 80,
      "rating": 4.9,
      "sold_count": 320,
      "short_desc": "Tahu goreng renyah di luar, lembut di dalam, disiram racikan bumbu khas Kedai-Q.",
      "description": "Tahu Bumbu Original khas Kedai-Q dibuat setiap hari dari tahu pilihan tanpa pengawet, dipadukan racikan bumbu rempah gurih-manis yang meresap sempurna.\n\nKeunggulan:\n• Isi 10 potong tahu siap santap + bumbu terpisah agar tetap renyah\n• Kemasan food-grade higienis & rapat\n• Cocok untuk camilan keluarga, lauk nasi hangat, maupun sajian acara",
      "images_json": [
        "assets/images/tahu-bumbu-original.jpg",
        "assets/images/hero-tahu-bumbu.jpg"
      ],
      "is_bestseller": true,
      "is_new": true,
      "is_active": true,
      "blibli_product_url": "",
      "sort_order": 1
    },
    {
      "id": "prod-2",
      "category_id": "cat-2",
      "name": "Tahu Bumbu Pedas Mantap Kedai-Q (Isi 10 Pcs)",
      "slug": "tahu-bumbu-pedas-mantap",
      "price": 27000,
      "original_price": 32000,
      "variants_json": [
        "Pedas Level 1",
        "Pedas Level 2",
        "Pedas Gila Level 3"
      ],
      "weight_gram": 350,
      "stock": 65,
      "rating": 4.9,
      "sold_count": 245,
      "short_desc": "Sensasi pedas cabai rawit segar berpadu bumbu gurih aromatik.",
      "description": "Untuk pencinta pedas! Diracik dari cabai rawit merah segar, bawang putih goreng renyah, dan rempah pilihan.\n\nDetail:\n• Isi 10 potong tahu goreng hangat + saus bumbu pedas\n• Pilihan kepedasan Level 1 hingga Level 3\n• Tanpa pengawet buatan, dibuat fresh sesuai pesanan",
      "images_json": [
        "assets/images/tahu-bumbu-pedas.jpg",
        "assets/images/hero-tahu-bumbu.jpg"
      ],
      "is_bestseller": true,
      "is_new": false,
      "is_active": true,
      "blibli_product_url": "",
      "sort_order": 2
    },
    {
      "id": "prod-3",
      "category_id": "cat-2",
      "name": "Tahu Bumbu Balado Kedai-Q (Isi 10 Pcs)",
      "slug": "tahu-bumbu-balado",
      "price": 28000,
      "original_price": 33000,
      "variants_json": [
        "Balado Sedang",
        "Balado Pedas"
      ],
      "weight_gram": 350,
      "stock": 60,
      "rating": 4.8,
      "sold_count": 190,
      "short_desc": "Bumbu balado merah menggoda dengan cabai segar dan sedikit manis.",
      "description": "Tahu goreng disiram bumbu balado khas Padang dari cabai merah, bawang merah, tomat, dan jeruk nipis.\n\nIsi 10 potong tahu. Nikmat dengan nasi hangat.",
      "images_json": [
        "assets/images/tahu-bumbu-balado.jpg"
      ],
      "is_bestseller": false,
      "is_new": true,
      "is_active": true,
      "blibli_product_url": "",
      "sort_order": 3
    },
    {
      "id": "prod-4",
      "category_id": "cat-1",
      "name": "Tahu Bumbu Kuning Kedai-Q (Isi 10 Pcs)",
      "slug": "tahu-bumbu-kuning",
      "price": 26000,
      "original_price": 30000,
      "variants_json": [
        "Original",
        "Extra Kuah"
      ],
      "weight_gram": 350,
      "stock": 55,
      "rating": 4.8,
      "sold_count": 150,
      "short_desc": "Bumbu kuning kunyit gurih, tidak pedas, ramah untuk anak-anak.",
      "description": "Bumbu kuning khas dengan kunyit, kemiri, serai, dan daun jeruk. Rasa gurih lembut, cocok untuk keluarga dan anak-anak.\n\nIsi 10 potong tahu + bumbu kuning terpisah.",
      "images_json": [
        "assets/images/tahu-bumbu-kuning.jpg"
      ],
      "is_bestseller": false,
      "is_new": false,
      "is_active": true,
      "blibli_product_url": "",
      "sort_order": 4
    },
    {
      "id": "prod-5",
      "category_id": "cat-1",
      "name": "Tahu Crispy Bumbu Keju (Isi 10 Pcs)",
      "slug": "tahu-crispy-bumbu-keju",
      "price": 30000,
      "original_price": 35000,
      "variants_json": [
        "Keju Original",
        "Keju Pedas Manis"
      ],
      "weight_gram": 300,
      "stock": 45,
      "rating": 4.9,
      "sold_count": 120,
      "short_desc": "Tahu crispy ditabur bubuk keju gurih, camilan favorit anak muda.",
      "description": "Tahu crispy garing ditaburi bumbu keju gurih. Dapat dipilih rasa original atau pedas manis.\n\nIsi 10 potong. Paling enak dimakan selagi hangat.",
      "images_json": [
        "assets/images/tahu-bumbu-keju.jpg"
      ],
      "is_bestseller": false,
      "is_new": true,
      "is_active": true,
      "blibli_product_url": "",
      "sort_order": 5
    },
    {
      "id": "prod-6",
      "category_id": "cat-3",
      "name": "Paket Hemat Keluarga Tahu Bumbu (Isi 30 Pcs)",
      "slug": "paket-hemat-keluarga-30",
      "price": 69000,
      "original_price": 80000,
      "variants_json": [
        "Original",
        "Pedas",
        "Campur"
      ],
      "weight_gram": 1000,
      "stock": 40,
      "rating": 4.9,
      "sold_count": 210,
      "short_desc": "Paket hemat 30 potong + bumbu, pas untuk keluarga dan arisan kecil.",
      "description": "Paket hemat keluarga isi 30 potong tahu bumbu dengan 3 pouch bumbu.\n\n• Tersedia varian original, pedas, atau campur\n• Dikemas rapat dan aman untuk pengiriman\n• Lebih hemat dibanding beli satuan",
      "images_json": [
        "assets/images/paket-keluarga.jpg"
      ],
      "is_bestseller": true,
      "is_new": false,
      "is_active": true,
      "blibli_product_url": "",
      "sort_order": 6
    },
    {
      "id": "prod-7",
      "category_id": "cat-3",
      "name": "Paket Tahu Bumbu Frozen Siap Masak (Isi 20 Pcs)",
      "slug": "paket-tahu-bumbu-frozen-20",
      "price": 45000,
      "original_price": 52000,
      "variants_json": [
        "Bumbu Original",
        "Bumbu Pedas",
        "Mix Original + Pedas"
      ],
      "weight_gram": 700,
      "stock": 50,
      "rating": 5,
      "sold_count": 180,
      "short_desc": "Stok di freezer! Goreng/air-fryer 5 menit lalu siram bumbu.",
      "description": "Tahu bumbu frozen dikemas vakum kedap udara.\n\nIsi: 20 potong tahu + 2 pouch bumbu.\nCara saji: goreng/air-fryer 4–5 menit, tiriskan, tuang bumbu.\nAwet: hingga 1 bulan di freezer.",
      "images_json": [
        "assets/images/tahu-bumbu-frozen.jpg"
      ],
      "is_bestseller": true,
      "is_new": true,
      "is_active": true,
      "blibli_product_url": "",
      "sort_order": 7
    },
    {
      "id": "prod-8",
      "category_id": "cat-3",
      "name": "Paket Frozen Mix 40 Pcs (Original + Pedas)",
      "slug": "paket-frozen-mix-40",
      "price": 82000,
      "original_price": 96000,
      "variants_json": [
        "Mix 20+20",
        "Original Semua",
        "Pedas Semua"
      ],
      "weight_gram": 1400,
      "stock": 30,
      "rating": 4.9,
      "sold_count": 95,
      "short_desc": "Stok besar untuk usaha kecil atau keluarga besar, vakum higienis.",
      "description": "Paket besar 40 potong tahu bumbu frozen dengan 4 pouch bumbu.\n\nCocok untuk reseller kecil, katering, atau stok keluarga besar.",
      "images_json": [
        "assets/images/frozen-mix-40.jpg"
      ],
      "is_bestseller": false,
      "is_new": true,
      "is_active": true,
      "blibli_product_url": "",
      "sort_order": 8
    },
    {
      "id": "prod-9",
      "category_id": "cat-4",
      "name": "Bumbu & Sambal Tahu Spesial Kedai-Q (Jar 200gr)",
      "slug": "bumbu-sambal-tahu-spesial-200gr",
      "price": 22000,
      "original_price": 26000,
      "variants_json": [
        "Original Gurih",
        "Pedas Rawit"
      ],
      "weight_gram": 250,
      "stock": 90,
      "rating": 4.8,
      "sold_count": 140,
      "short_desc": "Bumbu & sambal khas Kedai-Q dalam jar rapat, serbaguna.",
      "description": "Gurih, harum rempah, serbaguna untuk tahu, tempe, bakwan, dan cocolan lauk.\n\nBerat bersih 200 gram. Simpan di kulkas setelah dibuka (tahan hingga 3 minggu).",
      "images_json": [
        "assets/images/sambal-bumbu-botol.jpg"
      ],
      "is_bestseller": false,
      "is_new": false,
      "is_active": true,
      "blibli_product_url": "",
      "sort_order": 9
    },
    {
      "id": "prod-10",
      "category_id": "cat-4",
      "name": "Sambal Bawang Kedai-Q (Jar 100gr)",
      "slug": "sambal-bawang-kedai-q-100gr",
      "price": 18000,
      "original_price": 22000,
      "variants_json": [
        "Pedas Sedang",
        "Pedas Banget"
      ],
      "weight_gram": 150,
      "stock": 70,
      "rating": 4.9,
      "sold_count": 175,
      "short_desc": "Sambal bawang segar dengan aroma bawang goreng yang kuat.",
      "description": "Sambal bawang dari cabai rawit, bawang merah, dan bawang putih. Pedas segar, cocok untuk lauk apa saja.\n\nBerat bersih 100 gram.",
      "images_json": [
        "assets/images/sambal-bawang.jpg"
      ],
      "is_bestseller": false,
      "is_new": true,
      "is_active": true,
      "blibli_product_url": "",
      "sort_order": 10
    },
    {
      "id": "prod-11",
      "category_id": "cat-4",
      "name": "Bumbu Tabur Instan Kedai-Q (Isi 3 Sachet)",
      "slug": "bumbu-tabur-instan-3-sachet",
      "price": 15000,
      "original_price": 18000,
      "variants_json": [
        "Original",
        "Pedas",
        "Balado"
      ],
      "weight_gram": 90,
      "stock": 120,
      "rating": 4.7,
      "sold_count": 88,
      "short_desc": "Bumbu tabur praktis untuk gorengan, kentang, dan camilan.",
      "description": "Bumbu tabur instan untuk gorengan, kentang goreng, dan camilan lainnya.\n\nIsi 3 sachet @30gr.",
      "images_json": [
        "assets/images/bumbu-tabur.jpg"
      ],
      "is_bestseller": false,
      "is_new": false,
      "is_active": true,
      "blibli_product_url": "",
      "sort_order": 11
    },
    {
      "id": "prod-12",
      "category_id": "cat-5",
      "name": "Tempe Bumbu Pedas Kedai-Q (Isi 8 Pcs)",
      "slug": "tempe-bumbu-pedas",
      "price": 24000,
      "original_price": 28000,
      "variants_json": [
        "Pedas Sedang",
        "Pedas Gurih"
      ],
      "weight_gram": 300,
      "stock": 50,
      "rating": 4.8,
      "sold_count": 110,
      "short_desc": "Pendamping tahu bumbu: tempe goreng dengan bumbu pedas gurih.",
      "description": "Tempe goreng kering renyah disiram bumbu pedas gurih khas Kedai-Q.\n\nIsi 8 potong. Nikmat untuk teman nasi.",
      "images_json": [
        "assets/images/tempe-bumbu-pedas.jpg"
      ],
      "is_bestseller": false,
      "is_new": false,
      "is_active": true,
      "blibli_product_url": "",
      "sort_order": 12
    }
  ],
  "orders": [],
  "testimonials": [
    {
      "id": "testi-1",
      "customer_name": "Rina Kusuma",
      "rating": 5,
      "comment": "Tahu bumbunya gurih banget dan bumbunya meresap! Kemasan rapi, sampai rumah masih fresh.",
      "source": "Pelanggan",
      "is_active": true
    },
    {
      "id": "testi-2",
      "customer_name": "Budi Santoso",
      "rating": 5,
      "comment": "Varian pedas mantapnya nagih, cocok buat cemilan sore sama keluarga. Admin WA ramah dan cepat.",
      "source": "WhatsApp",
      "is_active": true
    },
    {
      "id": "testi-3",
      "customer_name": "Siti Rahmawati",
      "rating": 5,
      "comment": "Pesan paket frozen buat stok di rumah, praktis tinggal air-fryer lalu siram bumbunya. Anak-anak suka semua!",
      "source": "Pelanggan",
      "is_active": true
    }
  ]
};
