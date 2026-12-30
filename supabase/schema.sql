-- ============================================================================
-- Kedai-Q (kedaikyu.online) — Supabase PostgreSQL Schema & Security Policies
-- Ultra-lightweight E-Commerce Storefront + Google OAuth + Manual Bank/QRIS + WA
-- ============================================================================
-- Cara pakai:
-- 1. Buka Supabase Dashboard -> SQL Editor -> New Query
-- 2. Copy-paste seluruh isi file ini lalu klik RUN.
-- 3. Buat akun admin di Authentication -> Users -> Add User:
--      Email    : admin@kedaikyu.online
--      Password : admin123  (ganti nanti di Admin Panel -> Pengaturan)
--      Centang "Auto Confirm User"
-- 4. Daftarkan user tersebut ke tabel public.admin_users:
--      INSERT INTO public.admin_users (user_id, username, email)
--      SELECT id, 'admin', email FROM auth.users WHERE email = 'admin@kedaikyu.online'
--      ON CONFLICT (user_id) DO NOTHING;
-- 5. Untuk Login & Daftar dengan Google (Gmail):
--      Buka Authentication -> Providers -> Google -> Enable,
--      masukkan Google Client ID & Client Secret dari Google Cloud Console.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Admin Users Whitelist (Authorization via dedicated table, not JWT user meta)
CREATE TABLE IF NOT EXISTS public.admin_users (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT NOT NULL UNIQUE DEFAULT 'admin',
  email TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Customer Profiles (Google / Gmail Auth Users)
CREATE TABLE IF NOT EXISTS public.customer_profiles (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  avatar_url TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Store Settings (Single-row config + Custom Store Logo + Conditional QRIS + Admin Username)
CREATE TABLE IF NOT EXISTS public.store_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  store_name TEXT NOT NULL DEFAULT 'Kedai-Q',
  store_logo TEXT NOT NULL DEFAULT '',
  brand_niche TEXT NOT NULL DEFAULT 'Kuliner • Tahu Bumbu',
  tagline TEXT NOT NULL DEFAULT 'Gurihnya Tahu Bumbu Kedai-Q, Fresh & Bikin Nagih',
  description TEXT NOT NULL DEFAULT 'Kedai-Q menghadirkan olahan tahu bumbu racikan khas dengan bahan segar pilihan, kemasan higienis, dan cita rasa gurih pedas yang pas untuk santapan keluarga maupun camilan harian.',
  whatsapp TEXT NOT NULL DEFAULT '0819 3028 4485',
  email TEXT NOT NULL DEFAULT 'petanikota76@gmail.com',
  address TEXT NOT NULL DEFAULT 'Indonesia • Pengiriman Instant, Same Day & Reguler',
  hours TEXT NOT NULL DEFAULT 'Setiap Hari, 08.00 – 21.00 WIB',
  blibli_url TEXT NOT NULL DEFAULT '',
  hero_eyebrow TEXT NOT NULL DEFAULT 'KULINER KHAS • TAHU BUMBU',
  hero_title TEXT NOT NULL DEFAULT 'Nikmati Tahu Bumbu Racikan Khas Kedai-Q',
  hero_subtitle TEXT NOT NULL DEFAULT 'Dibuat segar setiap hari dengan bumbu rempah pilihan. Pesan praktis, bayar lewat Transfer Bank atau QRIS, dan konfirmasi langsung ke WhatsApp.',
  hero_image TEXT NOT NULL DEFAULT 'assets/images/hero-tahu-bumbu.jpg',
  announcement_text TEXT NOT NULL DEFAULT 'Tahu Bumbu Fresh Setiap Hari • Pembayaran Transfer Bank & QRIS • Konfirmasi Cepat via WhatsApp 0819 3028 4485',
  qris_image TEXT NOT NULL DEFAULT '',
  qris_merchant_name TEXT NOT NULL DEFAULT 'Kedai-Q',
  qris_notes TEXT NOT NULL DEFAULT 'Scan QRIS di atas melalui m-Banking atau E-Wallet (GoPay, OVO, DANA, ShopeePay, LinkAja), lalu kirim bukti bayar ke WhatsApp.',
  qris_active BOOLEAN NOT NULL DEFAULT FALSE,
  admin_username TEXT NOT NULL DEFAULT 'admin',
  admin_auth_email TEXT NOT NULL DEFAULT 'admin@kedaikyu.online',
  banner_slides_json JSONB NOT NULL DEFAULT '[]'::JSONB,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Safe column upgrades for existing databases
ALTER TABLE public.admin_users ADD COLUMN IF NOT EXISTS username TEXT NOT NULL DEFAULT 'admin';
ALTER TABLE public.store_settings ADD COLUMN IF NOT EXISTS banner_slides_json JSONB NOT NULL DEFAULT '[]'::JSONB;
ALTER TABLE public.store_settings ADD COLUMN IF NOT EXISTS store_logo TEXT NOT NULL DEFAULT '';
ALTER TABLE public.store_settings ADD COLUMN IF NOT EXISTS admin_username TEXT NOT NULL DEFAULT 'admin';
ALTER TABLE public.store_settings ADD COLUMN IF NOT EXISTS admin_auth_email TEXT NOT NULL DEFAULT 'admin@kedaikyu.online';

-- 4. Bank Accounts (Auto-logo mapped by bank_code; only active rows appear on checkout)
CREATE TABLE IF NOT EXISTS public.bank_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bank_code TEXT NOT NULL,
  bank_name TEXT NOT NULL,
  account_number TEXT NOT NULL,
  account_holder TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Categories
CREATE TABLE IF NOT EXISTS public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  icon TEXT NOT NULL DEFAULT 'flame',
  image TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Products (Full Blibli-compatible description, variants & multi-image JSON, zero-crop)
CREATE TABLE IF NOT EXISTS public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  price INTEGER NOT NULL CHECK (price >= 0),
  original_price INTEGER CHECK (original_price IS NULL OR original_price >= 0),
  variants_json JSONB NOT NULL DEFAULT '[]'::JSONB,
  weight_gram INTEGER NOT NULL DEFAULT 250,
  stock INTEGER NOT NULL DEFAULT 50 CHECK (stock >= 0),
  rating NUMERIC(2,1) NOT NULL DEFAULT 4.9 CHECK (rating >= 0 AND rating <= 5),
  sold_count INTEGER NOT NULL DEFAULT 0 CHECK (sold_count >= 0),
  short_desc TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  images_json JSONB NOT NULL DEFAULT '[]'::JSONB,
  is_bestseller BOOLEAN NOT NULL DEFAULT FALSE,
  is_new BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  order_via_website BOOLEAN NOT NULL DEFAULT TRUE,
  order_via_blibli BOOLEAN NOT NULL DEFAULT FALSE,
  blibli_product_url TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Safe column upgrades for existing products table
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS order_via_website BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS order_via_blibli BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS blibli_product_url TEXT NOT NULL DEFAULT '';

-- 7. Orders (Public INSERT; Customer reads own orders via user_id; Admin manages all)
CREATE TABLE IF NOT EXISTS public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  order_code TEXT NOT NULL UNIQUE,
  customer_name TEXT NOT NULL CHECK (char_length(trim(customer_name)) >= 2),
  customer_phone TEXT NOT NULL CHECK (char_length(trim(customer_phone)) >= 6),
  customer_address TEXT NOT NULL CHECK (char_length(trim(customer_address)) >= 5),
  notes TEXT NOT NULL DEFAULT '',
  payment_method TEXT NOT NULL CHECK (payment_method IN ('bank', 'qris', 'wa_only')),
  bank_code TEXT NOT NULL DEFAULT '',
  bank_name TEXT NOT NULL DEFAULT '',
  bank_account_number TEXT NOT NULL DEFAULT '',
  bank_account_holder TEXT NOT NULL DEFAULT '',
  items_json JSONB NOT NULL DEFAULT '[]'::JSONB,
  total_amount INTEGER NOT NULL CHECK (total_amount >= 0),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'processing', 'shipped', 'completed', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL;

-- 8. Testimonials
CREATE TABLE IF NOT EXISTS public.testimonials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_name TEXT NOT NULL,
  rating INTEGER NOT NULL DEFAULT 5 CHECK (rating >= 1 AND rating <= 5),
  comment TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'Blibli',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- Indexes
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_bank_accounts_active_order ON public.bank_accounts (is_active, sort_order, created_at);
CREATE INDEX IF NOT EXISTS idx_categories_active_order ON public.categories (is_active, sort_order);
CREATE INDEX IF NOT EXISTS idx_products_active_cat ON public.products (is_active, category_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_products_bestseller ON public.products (is_active, is_bestseller);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON public.orders (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_user_id ON public.orders (user_id, created_at DESC);

-- ============================================================================
-- Explicit Grants for Supabase Data API
-- ============================================================================
GRANT USAGE ON SCHEMA public TO anon, authenticated;

GRANT SELECT ON public.store_settings TO anon, authenticated;
GRANT UPDATE, INSERT ON public.store_settings TO authenticated;

GRANT SELECT ON public.bank_accounts TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.bank_accounts TO authenticated;

GRANT SELECT ON public.categories TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.categories TO authenticated;

GRANT SELECT ON public.products TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.products TO authenticated;

GRANT SELECT ON public.testimonials TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.testimonials TO authenticated;

GRANT INSERT ON public.orders TO anon, authenticated;
GRANT SELECT, UPDATE, DELETE ON public.orders TO authenticated;

GRANT SELECT, UPDATE ON public.admin_users TO authenticated;

GRANT SELECT, INSERT, UPDATE ON public.customer_profiles TO authenticated;

-- ============================================================================
-- Row Level Security (RLS) on Every Public Table
-- ============================================================================
ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bank_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.testimonials ENABLE ROW LEVEL SECURITY;

-- admin_users: authenticated users can only verify & update their own username
DROP POLICY IF EXISTS "admin_users_select_self" ON public.admin_users;
CREATE POLICY "admin_users_select_self" ON public.admin_users
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "admin_users_update_self" ON public.admin_users;
CREATE POLICY "admin_users_update_self" ON public.admin_users
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

-- customer_profiles: each logged-in customer accesses ONLY their own profile
DROP POLICY IF EXISTS "customer_profiles_select_own" ON public.customer_profiles;
CREATE POLICY "customer_profiles_select_own" ON public.customer_profiles
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "customer_profiles_insert_own" ON public.customer_profiles;
CREATE POLICY "customer_profiles_insert_own" ON public.customer_profiles
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "customer_profiles_update_own" ON public.customer_profiles;
CREATE POLICY "customer_profiles_update_own" ON public.customer_profiles
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

-- store_settings: public read, admin write
DROP POLICY IF EXISTS "store_settings_public_read" ON public.store_settings;
CREATE POLICY "store_settings_public_read" ON public.store_settings
  FOR SELECT TO anon, authenticated
  USING (TRUE);

DROP POLICY IF EXISTS "store_settings_admin_update" ON public.store_settings;
CREATE POLICY "store_settings_admin_update" ON public.store_settings
  FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.admin_users au WHERE au.user_id = (SELECT auth.uid())))
  WITH CHECK (EXISTS (SELECT 1 FROM public.admin_users au WHERE au.user_id = (SELECT auth.uid())));

DROP POLICY IF EXISTS "store_settings_admin_insert" ON public.store_settings;
CREATE POLICY "store_settings_admin_insert" ON public.store_settings
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.admin_users au WHERE au.user_id = (SELECT auth.uid())));

-- bank_accounts: anon sees active only; admin manages all
DROP POLICY IF EXISTS "bank_accounts_public_read_active" ON public.bank_accounts;
CREATE POLICY "bank_accounts_public_read_active" ON public.bank_accounts
  FOR SELECT TO anon
  USING (is_active = TRUE AND char_length(trim(account_number)) > 0);

DROP POLICY IF EXISTS "bank_accounts_auth_read" ON public.bank_accounts;
CREATE POLICY "bank_accounts_auth_read" ON public.bank_accounts
  FOR SELECT TO authenticated
  USING (
    (is_active = TRUE AND char_length(trim(account_number)) > 0)
    OR EXISTS (SELECT 1 FROM public.admin_users au WHERE au.user_id = (SELECT auth.uid()))
  );

DROP POLICY IF EXISTS "bank_accounts_admin_insert" ON public.bank_accounts;
CREATE POLICY "bank_accounts_admin_insert" ON public.bank_accounts
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.admin_users au WHERE au.user_id = (SELECT auth.uid())));

DROP POLICY IF EXISTS "bank_accounts_admin_update" ON public.bank_accounts;
CREATE POLICY "bank_accounts_admin_update" ON public.bank_accounts
  FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.admin_users au WHERE au.user_id = (SELECT auth.uid())))
  WITH CHECK (EXISTS (SELECT 1 FROM public.admin_users au WHERE au.user_id = (SELECT auth.uid())));

DROP POLICY IF EXISTS "bank_accounts_admin_delete" ON public.bank_accounts;
CREATE POLICY "bank_accounts_admin_delete" ON public.bank_accounts
  FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.admin_users au WHERE au.user_id = (SELECT auth.uid())));

-- categories: public read active, admin full CRUD
DROP POLICY IF EXISTS "categories_public_read" ON public.categories;
CREATE POLICY "categories_public_read" ON public.categories
  FOR SELECT TO anon
  USING (is_active = TRUE);

DROP POLICY IF EXISTS "categories_auth_read" ON public.categories;
CREATE POLICY "categories_auth_read" ON public.categories
  FOR SELECT TO authenticated
  USING (is_active = TRUE OR EXISTS (SELECT 1 FROM public.admin_users au WHERE au.user_id = (SELECT auth.uid())));

DROP POLICY IF EXISTS "categories_admin_insert" ON public.categories;
CREATE POLICY "categories_admin_insert" ON public.categories
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.admin_users au WHERE au.user_id = (SELECT auth.uid())));

DROP POLICY IF EXISTS "categories_admin_update" ON public.categories;
CREATE POLICY "categories_admin_update" ON public.categories
  FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.admin_users au WHERE au.user_id = (SELECT auth.uid())))
  WITH CHECK (EXISTS (SELECT 1 FROM public.admin_users au WHERE au.user_id = (SELECT auth.uid())));

DROP POLICY IF EXISTS "categories_admin_delete" ON public.categories;
CREATE POLICY "categories_admin_delete" ON public.categories
  FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.admin_users au WHERE au.user_id = (SELECT auth.uid())));

-- products: public read active, admin full CRUD
DROP POLICY IF EXISTS "products_public_read" ON public.products;
CREATE POLICY "products_public_read" ON public.products
  FOR SELECT TO anon
  USING (is_active = TRUE);

DROP POLICY IF EXISTS "products_auth_read" ON public.products;
CREATE POLICY "products_auth_read" ON public.products
  FOR SELECT TO authenticated
  USING (is_active = TRUE OR EXISTS (SELECT 1 FROM public.admin_users au WHERE au.user_id = (SELECT auth.uid())));

DROP POLICY IF EXISTS "products_admin_insert" ON public.products;
CREATE POLICY "products_admin_insert" ON public.products
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.admin_users au WHERE au.user_id = (SELECT auth.uid())));

DROP POLICY IF EXISTS "products_admin_update" ON public.products;
CREATE POLICY "products_admin_update" ON public.products
  FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.admin_users au WHERE au.user_id = (SELECT auth.uid())))
  WITH CHECK (EXISTS (SELECT 1 FROM public.admin_users au WHERE au.user_id = (SELECT auth.uid())));

DROP POLICY IF EXISTS "products_admin_delete" ON public.products;
CREATE POLICY "products_admin_delete" ON public.products
  FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.admin_users au WHERE au.user_id = (SELECT auth.uid())));

-- orders: anon/auth INSERT; logged-in customer reads OWN orders; admin manages ALL
DROP POLICY IF EXISTS "orders_public_insert" ON public.orders;
CREATE POLICY "orders_public_insert" ON public.orders
  FOR INSERT TO anon
  WITH CHECK (
    user_id IS NULL
    AND status = 'pending'
    AND total_amount >= 0
    AND jsonb_typeof(items_json) = 'array'
    AND jsonb_array_length(items_json) > 0
  );

DROP POLICY IF EXISTS "orders_auth_insert" ON public.orders;
CREATE POLICY "orders_auth_insert" ON public.orders
  FOR INSERT TO authenticated
  WITH CHECK (
    (user_id IS NULL OR user_id = (SELECT auth.uid()))
    AND status = 'pending'
    AND total_amount >= 0
    AND jsonb_typeof(items_json) = 'array'
    AND jsonb_array_length(items_json) > 0
  );

DROP POLICY IF EXISTS "orders_customer_select_own" ON public.orders;
CREATE POLICY "orders_customer_select_own" ON public.orders
  FOR SELECT TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    OR EXISTS (SELECT 1 FROM public.admin_users au WHERE au.user_id = (SELECT auth.uid()))
  );

DROP POLICY IF EXISTS "orders_admin_update" ON public.orders;
CREATE POLICY "orders_admin_update" ON public.orders
  FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.admin_users au WHERE au.user_id = (SELECT auth.uid())))
  WITH CHECK (EXISTS (SELECT 1 FROM public.admin_users au WHERE au.user_id = (SELECT auth.uid())));

DROP POLICY IF EXISTS "orders_admin_delete" ON public.orders;
CREATE POLICY "orders_admin_delete" ON public.orders
  FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.admin_users au WHERE au.user_id = (SELECT auth.uid())));

-- testimonials
DROP POLICY IF EXISTS "testimonials_public_read" ON public.testimonials;
CREATE POLICY "testimonials_public_read" ON public.testimonials
  FOR SELECT TO anon, authenticated
  USING (is_active = TRUE OR EXISTS (SELECT 1 FROM public.admin_users au WHERE au.user_id = (SELECT auth.uid())));

DROP POLICY IF EXISTS "testimonials_admin_insert" ON public.testimonials;
CREATE POLICY "testimonials_admin_insert" ON public.testimonials
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.admin_users au WHERE au.user_id = (SELECT auth.uid())));

DROP POLICY IF EXISTS "testimonials_admin_update" ON public.testimonials;
CREATE POLICY "testimonials_admin_update" ON public.testimonials
  FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.admin_users au WHERE au.user_id = (SELECT auth.uid())))
  WITH CHECK (EXISTS (SELECT 1 FROM public.admin_users au WHERE au.user_id = (SELECT auth.uid())));

DROP POLICY IF EXISTS "testimonials_admin_delete" ON public.testimonials;
CREATE POLICY "testimonials_admin_delete" ON public.testimonials
  FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.admin_users au WHERE au.user_id = (SELECT auth.uid())));

-- ============================================================================
-- Supabase Storage Bucket & Policies (kedaikyu-media: Products, Logo, QRIS)
-- Upsert requires INSERT + SELECT + UPDATE
-- ============================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'kedaikyu-media',
  'kedaikyu-media',
  TRUE,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml']
)
ON CONFLICT (id) DO UPDATE
  SET allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "kedaikyu_media_public_read" ON storage.objects;
CREATE POLICY "kedaikyu_media_public_read" ON storage.objects
  FOR SELECT TO anon, authenticated
  USING (bucket_id = 'kedaikyu-media');

DROP POLICY IF EXISTS "kedaikyu_media_admin_insert" ON storage.objects;
CREATE POLICY "kedaikyu_media_admin_insert" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'kedaikyu-media'
    AND EXISTS (SELECT 1 FROM public.admin_users au WHERE au.user_id = (SELECT auth.uid()))
  );

DROP POLICY IF EXISTS "kedaikyu_media_admin_update" ON storage.objects;
CREATE POLICY "kedaikyu_media_admin_update" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'kedaikyu-media'
    AND EXISTS (SELECT 1 FROM public.admin_users au WHERE au.user_id = (SELECT auth.uid()))
  )
  WITH CHECK (
    bucket_id = 'kedaikyu-media'
    AND EXISTS (SELECT 1 FROM public.admin_users au WHERE au.user_id = (SELECT auth.uid()))
  );

DROP POLICY IF EXISTS "kedaikyu_media_admin_delete" ON storage.objects;
CREATE POLICY "kedaikyu_media_admin_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'kedaikyu-media'
    AND EXISTS (SELECT 1 FROM public.admin_users au WHERE au.user_id = (SELECT auth.uid()))
  );

-- ============================================================================
-- Seed Default Store Settings, Categories & Starter Products
-- Note: bank_accounts stays EMPTY and qris_active stays FALSE by default so
-- payment options ONLY appear after admin adds a bank or uploads QRIS.
-- ============================================================================
INSERT INTO public.store_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

INSERT INTO public.categories (name, slug, icon, image, sort_order) VALUES
  ('Tahu Bumbu Siap Saji', 'tahu-bumbu-siap-saji', 'flame', 'assets/images/tahu-bumbu-original.jpg', 1),
  ('Varian Pedas', 'varian-pedas', 'chili', 'assets/images/tahu-bumbu-pedas.jpg', 2),
  ('Paket Hemat & Frozen', 'paket-frozen', 'box', 'assets/images/tahu-bumbu-frozen.jpg', 3),
  ('Bumbu & Sambal', 'bumbu-sambal', 'jar', 'assets/images/sambal-bumbu-botol.jpg', 4),
  ('Lauk Pendamping', 'lauk-pendamping', 'utensils', 'assets/images/tempe-bumbu-pedas.jpg', 5)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.products (category_id, name, slug, price, original_price, variants_json, weight_gram, stock, rating, sold_count, short_desc, description, images_json, is_bestseller, is_new, blibli_product_url, sort_order)
SELECT c.id, p.name, p.slug, p.price, p.original_price, p.variants_json, p.weight_gram, p.stock, p.rating, p.sold_count, p.short_desc, p.description, p.images_json, p.is_bestseller, p.is_new, '', p.sort_order
FROM (VALUES
  ('tahu-bumbu-siap-saji', 'Tahu Bumbu Original Kedai-Q (Isi 10 Pcs)', 'tahu-bumbu-original-kedai-q', 25000, 30000, '["Original Gurih","Sedang","Extra Bawang Goreng"]'::JSONB, 350, 80, 4.9, 320, 'Tahu goreng renyah di luar, lembut di dalam, disiram racikan bumbu khas Kedai-Q.', 'Tahu Bumbu Original khas Kedai-Q dibuat setiap hari dari tahu pilihan tanpa pengawet, dipadukan racikan bumbu rempah gurih-manis yang meresap sempurna.

Keunggulan:
• Isi 10 potong tahu siap santap + bumbu terpisah agar tetap renyah
• Kemasan food-grade higienis & rapat
• Cocok untuk camilan keluarga, lauk nasi hangat, maupun sajian acara', '["assets/images/tahu-bumbu-original.jpg","assets/images/hero-tahu-bumbu.jpg"]'::JSONB, true, true, 1),
  ('varian-pedas', 'Tahu Bumbu Pedas Mantap Kedai-Q (Isi 10 Pcs)', 'tahu-bumbu-pedas-mantap', 27000, 32000, '["Pedas Level 1","Pedas Level 2","Pedas Gila Level 3"]'::JSONB, 350, 65, 4.9, 245, 'Sensasi pedas cabai rawit segar berpadu bumbu gurih aromatik.', 'Untuk pencinta pedas! Diracik dari cabai rawit merah segar, bawang putih goreng renyah, dan rempah pilihan.

Detail:
• Isi 10 potong tahu goreng hangat + saus bumbu pedas
• Pilihan kepedasan Level 1 hingga Level 3
• Tanpa pengawet buatan, dibuat fresh sesuai pesanan', '["assets/images/tahu-bumbu-pedas.jpg","assets/images/hero-tahu-bumbu.jpg"]'::JSONB, true, false, 2),
  ('varian-pedas', 'Tahu Bumbu Balado Kedai-Q (Isi 10 Pcs)', 'tahu-bumbu-balado', 28000, 33000, '["Balado Sedang","Balado Pedas"]'::JSONB, 350, 60, 4.8, 190, 'Bumbu balado merah menggoda dengan cabai segar dan sedikit manis.', 'Tahu goreng disiram bumbu balado khas Padang dari cabai merah, bawang merah, tomat, dan jeruk nipis.

Isi 10 potong tahu. Nikmat dengan nasi hangat.', '["assets/images/tahu-bumbu-balado.jpg"]'::JSONB, false, true, 3),
  ('tahu-bumbu-siap-saji', 'Tahu Bumbu Kuning Kedai-Q (Isi 10 Pcs)', 'tahu-bumbu-kuning', 26000, 30000, '["Original","Extra Kuah"]'::JSONB, 350, 55, 4.8, 150, 'Bumbu kuning kunyit gurih, tidak pedas, ramah untuk anak-anak.', 'Bumbu kuning khas dengan kunyit, kemiri, serai, dan daun jeruk. Rasa gurih lembut, cocok untuk keluarga dan anak-anak.

Isi 10 potong tahu + bumbu kuning terpisah.', '["assets/images/tahu-bumbu-kuning.jpg"]'::JSONB, false, false, 4),
  ('tahu-bumbu-siap-saji', 'Tahu Crispy Bumbu Keju (Isi 10 Pcs)', 'tahu-crispy-bumbu-keju', 30000, 35000, '["Keju Original","Keju Pedas Manis"]'::JSONB, 300, 45, 4.9, 120, 'Tahu crispy ditabur bubuk keju gurih, camilan favorit anak muda.', 'Tahu crispy garing ditaburi bumbu keju gurih. Dapat dipilih rasa original atau pedas manis.

Isi 10 potong. Paling enak dimakan selagi hangat.', '["assets/images/tahu-bumbu-keju.jpg"]'::JSONB, false, true, 5),
  ('paket-frozen', 'Paket Hemat Keluarga Tahu Bumbu (Isi 30 Pcs)', 'paket-hemat-keluarga-30', 69000, 80000, '["Original","Pedas","Campur"]'::JSONB, 1000, 40, 4.9, 210, 'Paket hemat 30 potong + bumbu, pas untuk keluarga dan arisan kecil.', 'Paket hemat keluarga isi 30 potong tahu bumbu dengan 3 pouch bumbu.

• Tersedia varian original, pedas, atau campur
• Dikemas rapat dan aman untuk pengiriman
• Lebih hemat dibanding beli satuan', '["assets/images/paket-keluarga.jpg"]'::JSONB, true, false, 6),
  ('paket-frozen', 'Paket Tahu Bumbu Frozen Siap Masak (Isi 20 Pcs)', 'paket-tahu-bumbu-frozen-20', 45000, 52000, '["Bumbu Original","Bumbu Pedas","Mix Original + Pedas"]'::JSONB, 700, 50, 5, 180, 'Stok di freezer! Goreng/air-fryer 5 menit lalu siram bumbu.', 'Tahu bumbu frozen dikemas vakum kedap udara.

Isi: 20 potong tahu + 2 pouch bumbu.
Cara saji: goreng/air-fryer 4–5 menit, tiriskan, tuang bumbu.
Awet: hingga 1 bulan di freezer.', '["assets/images/tahu-bumbu-frozen.jpg"]'::JSONB, true, true, 7),
  ('paket-frozen', 'Paket Frozen Mix 40 Pcs (Original + Pedas)', 'paket-frozen-mix-40', 82000, 96000, '["Mix 20+20","Original Semua","Pedas Semua"]'::JSONB, 1400, 30, 4.9, 95, 'Stok besar untuk usaha kecil atau keluarga besar, vakum higienis.', 'Paket besar 40 potong tahu bumbu frozen dengan 4 pouch bumbu.

Cocok untuk reseller kecil, katering, atau stok keluarga besar.', '["assets/images/frozen-mix-40.jpg"]'::JSONB, false, true, 8),
  ('bumbu-sambal', 'Bumbu & Sambal Tahu Spesial Kedai-Q (Jar 200gr)', 'bumbu-sambal-tahu-spesial-200gr', 22000, 26000, '["Original Gurih","Pedas Rawit"]'::JSONB, 250, 90, 4.8, 140, 'Bumbu & sambal khas Kedai-Q dalam jar rapat, serbaguna.', 'Gurih, harum rempah, serbaguna untuk tahu, tempe, bakwan, dan cocolan lauk.

Berat bersih 200 gram. Simpan di kulkas setelah dibuka (tahan hingga 3 minggu).', '["assets/images/sambal-bumbu-botol.jpg"]'::JSONB, false, false, 9),
  ('bumbu-sambal', 'Sambal Bawang Kedai-Q (Jar 100gr)', 'sambal-bawang-kedai-q-100gr', 18000, 22000, '["Pedas Sedang","Pedas Banget"]'::JSONB, 150, 70, 4.9, 175, 'Sambal bawang segar dengan aroma bawang goreng yang kuat.', 'Sambal bawang dari cabai rawit, bawang merah, dan bawang putih. Pedas segar, cocok untuk lauk apa saja.

Berat bersih 100 gram.', '["assets/images/sambal-bawang.jpg"]'::JSONB, false, true, 10),
  ('bumbu-sambal', 'Bumbu Tabur Instan Kedai-Q (Isi 3 Sachet)', 'bumbu-tabur-instan-3-sachet', 15000, 18000, '["Original","Pedas","Balado"]'::JSONB, 90, 120, 4.7, 88, 'Bumbu tabur praktis untuk gorengan, kentang, dan camilan.', 'Bumbu tabur instan untuk gorengan, kentang goreng, dan camilan lainnya.

Isi 3 sachet @30gr.', '["assets/images/bumbu-tabur.jpg"]'::JSONB, false, false, 11),
  ('lauk-pendamping', 'Tempe Bumbu Pedas Kedai-Q (Isi 8 Pcs)', 'tempe-bumbu-pedas', 24000, 28000, '["Pedas Sedang","Pedas Gurih"]'::JSONB, 300, 50, 4.8, 110, 'Pendamping tahu bumbu: tempe goreng dengan bumbu pedas gurih.', 'Tempe goreng kering renyah disiram bumbu pedas gurih khas Kedai-Q.

Isi 8 potong. Nikmat untuk teman nasi.', '["assets/images/tempe-bumbu-pedas.jpg"]'::JSONB, false, false, 12)
) AS p(cat_slug, name, slug, price, original_price, variants_json, weight_gram, stock, rating, sold_count, short_desc, description, images_json, is_bestseller, is_new, sort_order)
JOIN public.categories c ON c.slug = p.cat_slug
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.testimonials (customer_name, rating, comment, source)
SELECT * FROM (VALUES
  ('Rina Kusuma', 5, 'Tahu bumbunya gurih banget dan bumbunya meresap! Kemasan rapi, sampai rumah masih fresh.', 'Pelanggan'),
  ('Budi Santoso', 5, 'Varian pedas mantapnya nagih, cocok buat cemilan sore sama keluarga. Admin WA ramah dan cepat.', 'WhatsApp'),
  ('Siti Rahmawati', 5, 'Pesan paket frozen buat stok di rumah, praktis tinggal air-fryer lalu siram bumbunya. Anak-anak suka semua!', 'Pelanggan')
) AS t(customer_name, rating, comment, source)
WHERE NOT EXISTS (SELECT 1 FROM public.testimonials LIMIT 1);
