/**
 * Dual-Mode Data Layer — Kedai-Q
 * 1. Supabase Mode (when SUPABASE_URL & SUPABASE_ANON_KEY are configured in js/config.js)
 *    Loads pinned @supabase/supabase-js@2.49.4 ESM on demand (zero memory bloat).
 * 2. Local Preview Mode (when config is blank)
 *    Uses localStorage seeded from js/seed-data.js so the storefront + admin panel
 *    (bank auto-logo, conditional QRIS, zero-crop images, WA checkout) work instantly.
 */
import { KEDAIQ_CONFIG, isSupabaseConfigured } from './config.js';
import { SEED_DATA } from './seed-data.js';

const LOCAL_DB_KEY = 'kedaiq_local_db_v1';
const LOCAL_ADMIN_SESSION_KEY = 'kedaiq_local_admin_session_v1';
const ALLOWED_IMAGE_MIME = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5MB

let supabaseClient = null;

async function getSupabase() {
  if (!isSupabaseConfigured()) return null;
  if (supabaseClient) return supabaseClient;
  const { createClient } = await import(
    'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/+esm'
  );
  supabaseClient = createClient(KEDAIQ_CONFIG.SUPABASE_URL, KEDAIQ_CONFIG.SUPABASE_ANON_KEY, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
    },
  });
  return supabaseClient;
}

function readLocalDb() {
  try {
    const raw = localStorage.getItem(LOCAL_DB_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        settings: { ...SEED_DATA.settings, ...(parsed.settings || {}) },
        bank_accounts: Array.isArray(parsed.bank_accounts) ? parsed.bank_accounts : [],
        categories: Array.isArray(parsed.categories) ? parsed.categories : SEED_DATA.categories,
        products: Array.isArray(parsed.products) ? parsed.products : SEED_DATA.products,
        orders: Array.isArray(parsed.orders) ? parsed.orders : [],
        testimonials: Array.isArray(parsed.testimonials)
          ? parsed.testimonials
          : SEED_DATA.testimonials,
      };
    }
  } catch {
    // fallback to seed
  }
  const fresh = structuredClone(SEED_DATA);
  writeLocalDb(fresh);
  return fresh;
}

function writeLocalDb(data) {
  localStorage.setItem(LOCAL_DB_KEY, JSON.stringify(data));
}

function makeUuid() {
  if (crypto?.randomUUID) return crypto.randomUUID();
  return 'id-' + Date.now() + '-' + Math.random().toString(36).slice(2, 9);
}

export function getBackendMode() {
  return isSupabaseConfigured() ? 'supabase' : 'local';
}

/* ==========================================================================
   PUBLIC STOREFRONT API
   ========================================================================== */

export async function getStoreBundle() {
  const sb = await getSupabase();
  if (!sb) {
    const db = readLocalDb();
    return {
      mode: 'local',
      settings: db.settings,
      banks: db.bank_accounts
        .filter((b) => b.is_active && String(b.account_number || '').trim().length > 0)
        .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0)),
      categories: db.categories
        .filter((c) => c.is_active)
        .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0)),
      products: db.products
        .filter((p) => p.is_active)
        .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0)),
      testimonials: db.testimonials.filter((t) => t.is_active),
    };
  }

  const [settingsRes, banksRes, catsRes, prodsRes, testiRes] = await Promise.all([
    sb.from('store_settings').select('*').eq('id', 1).maybeSingle(),
    sb
      .from('bank_accounts')
      .select('id, bank_code, bank_name, account_number, account_holder, is_active, sort_order')
      .eq('is_active', true)
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true }),
    sb
      .from('categories')
      .select('id, name, slug, icon, image, sort_order, is_active')
      .eq('is_active', true)
      .order('sort_order', { ascending: true }),
    sb
      .from('products')
      .select('*')
      .eq('is_active', true)
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: false }),
    sb
      .from('testimonials')
      .select('id, customer_name, rating, comment, source, is_active')
      .eq('is_active', true)
      .order('created_at', { ascending: false }),
  ]);

  if (prodsRes.error) throw prodsRes.error;

  return {
    mode: 'supabase',
    settings: { ...SEED_DATA.settings, ...(settingsRes.data || {}) },
    banks: (banksRes.data || []).filter((b) => String(b.account_number || '').trim().length > 0),
    categories: catsRes.data || [],
    products: prodsRes.data || [],
    testimonials: testiRes.data || [],
  };
}

export async function createOrder(orderPayload) {
  const cleanOrder = {
    order_code: orderPayload.order_code,
    customer_name: String(orderPayload.customer_name || '').trim(),
    customer_phone: String(orderPayload.customer_phone || '').trim(),
    customer_address: String(orderPayload.customer_address || '').trim(),
    notes: String(orderPayload.notes || '').trim(),
    payment_method: orderPayload.payment_method,
    bank_code: orderPayload.bank_code || '',
    bank_name: orderPayload.bank_name || '',
    bank_account_number: orderPayload.bank_account_number || '',
    bank_account_holder: orderPayload.bank_account_holder || '',
    items_json: orderPayload.items_json || [],
    total_amount: Math.max(0, Math.round(Number(orderPayload.total_amount) || 0)),
    status: 'pending',
  };

  const sb = await getSupabase();
  if (!sb) {
    const db = readLocalDb();
    const record = {
      id: makeUuid(),
      ...cleanOrder,
      created_at: new Date().toISOString(),
    };
    db.orders.unshift(record);
    writeLocalDb(db);
    return record;
  }

  // Note: intentionally no .select() so anon users never need SELECT RLS on orders (protects PII)
  const { error } = await sb.from('orders').insert(cleanOrder);
  if (error) throw error;
  return { ...cleanOrder, created_at: new Date().toISOString() };
}

/* ==========================================================================
   ADMIN AUTHENTICATION
   ========================================================================== */

export async function getAdminSession() {
  const sb = await getSupabase();
  if (!sb) {
    const raw = sessionStorage.getItem(LOCAL_ADMIN_SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  }

  const { data } = await sb.auth.getUser();
  if (!data?.user) return null;

  // Verify user is registered in public.admin_users
  const { data: adminRow, error } = await sb
    .from('admin_users')
    .select('user_id, email')
    .eq('user_id', data.user.id)
    .maybeSingle();

  if (error || !adminRow) return null;
  return { email: adminRow.email, user_id: adminRow.user_id, mode: 'supabase' };
}

export async function signInAdmin(email, password) {
  const sb = await getSupabase();
  if (!sb) {
    if (!email || !password) throw new Error('Masukkan email dan password admin.');
    const session = { email: email.trim(), mode: 'local' };
    sessionStorage.setItem(LOCAL_ADMIN_SESSION_KEY, JSON.stringify(session));
    return session;
  }

  const { data, error } = await sb.auth.signInWithPassword({
    email: email.trim(),
    password,
  });
  if (error) throw error;

  const { data: adminRow, error: adminErr } = await sb
    .from('admin_users')
    .select('user_id, email')
    .eq('user_id', data.user.id)
    .maybeSingle();

  if (adminErr || !adminRow) {
    await sb.auth.signOut();
    throw new Error(
      'Akun berhasil login, tetapi belum terdaftar di tabel public.admin_users di Supabase.'
    );
  }
  return { email: adminRow.email, user_id: adminRow.user_id, mode: 'supabase' };
}

export async function signOutAdmin() {
  const sb = await getSupabase();
  if (!sb) {
    sessionStorage.removeItem(LOCAL_ADMIN_SESSION_KEY);
    return;
  }
  await sb.auth.signOut();
}

/* ==========================================================================
   ADMIN CRUD OPERATIONS
   ========================================================================== */

export async function getAdminBundle() {
  const sb = await getSupabase();
  if (!sb) {
    const db = readLocalDb();
    return { mode: 'local', ...db };
  }

  const [settingsRes, banksRes, catsRes, prodsRes, ordersRes, testiRes] = await Promise.all([
    sb.from('store_settings').select('*').eq('id', 1).maybeSingle(),
    sb
      .from('bank_accounts')
      .select('*')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true }),
    sb.from('categories').select('*').order('sort_order', { ascending: true }),
    sb
      .from('products')
      .select('*')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: false }),
    sb.from('orders').select('*').order('created_at', { ascending: false }).limit(200),
    sb.from('testimonials').select('*').order('created_at', { ascending: false }),
  ]);

  if (prodsRes.error) throw prodsRes.error;
  if (ordersRes.error) throw ordersRes.error;

  return {
    mode: 'supabase',
    settings: { ...SEED_DATA.settings, ...(settingsRes.data || {}) },
    bank_accounts: banksRes.data || [],
    categories: catsRes.data || [],
    products: prodsRes.data || [],
    orders: ordersRes.data || [],
    testimonials: testiRes.data || [],
  };
}

export async function saveStoreSettings(patch) {
  const sb = await getSupabase();
  if (!sb) {
    const db = readLocalDb();
    db.settings = { ...db.settings, ...patch, id: 1, updated_at: new Date().toISOString() };
    writeLocalDb(db);
    return db.settings;
  }
  const { data, error } = await sb
    .from('store_settings')
    .upsert({ id: 1, ...patch, updated_at: new Date().toISOString() }, { onConflict: 'id' })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function saveBankAccount(account) {
  const sb = await getSupabase();
  const payload = {
    bank_code: account.bank_code,
    bank_name: account.bank_name,
    account_number: String(account.account_number || '').trim(),
    account_holder: String(account.account_holder || '').trim(),
    is_active: Boolean(account.is_active),
    sort_order: Number(account.sort_order) || 0,
  };

  if (!sb) {
    const db = readLocalDb();
    if (account.id) {
      db.bank_accounts = db.bank_accounts.map((b) =>
        b.id === account.id ? { ...b, ...payload } : b
      );
    } else {
      db.bank_accounts.push({
        id: makeUuid(),
        ...payload,
        created_at: new Date().toISOString(),
      });
    }
    writeLocalDb(db);
    return payload;
  }

  if (account.id) {
    const { data, error } = await sb
      .from('bank_accounts')
      .update(payload)
      .eq('id', account.id)
      .select()
      .single();
    if (error) throw error;
    return data;
  }
  const { data, error } = await sb.from('bank_accounts').insert(payload).select().single();
  if (error) throw error;
  return data;
}

export async function deleteBankAccount(id) {
  const sb = await getSupabase();
  if (!sb) {
    const db = readLocalDb();
    db.bank_accounts = db.bank_accounts.filter((b) => b.id !== id);
    writeLocalDb(db);
    return;
  }
  const { error } = await sb.from('bank_accounts').delete().eq('id', id);
  if (error) throw error;
}

export async function saveProduct(product) {
  const sb = await getSupabase();
  const payload = {
    category_id: product.category_id || null,
    name: String(product.name || '').trim(),
    slug: String(product.slug || '').trim(),
    price: Math.max(0, Math.round(Number(product.price) || 0)),
    original_price: product.original_price ? Math.max(0, Math.round(Number(product.original_price))) : null,
    variants_json: Array.isArray(product.variants_json) ? product.variants_json : [],
    weight_gram: Math.max(0, Math.round(Number(product.weight_gram) || 250)),
    stock: Math.max(0, Math.round(Number(product.stock) || 0)),
    rating: Math.min(5, Math.max(0, Number(product.rating) || 4.9)),
    sold_count: Math.max(0, Math.round(Number(product.sold_count) || 0)),
    short_desc: String(product.short_desc || '').trim(),
    description: String(product.description || '').trim(),
    images_json: Array.isArray(product.images_json) ? product.images_json : [],
    is_bestseller: Boolean(product.is_bestseller),
    is_new: Boolean(product.is_new),
    is_active: product.is_active !== false,
    blibli_product_url: String(product.blibli_product_url || KEDAIQ_CONFIG.BLIBLI_URL).trim(),
    sort_order: Number(product.sort_order) || 0,
    updated_at: new Date().toISOString(),
  };

  if (!sb) {
    const db = readLocalDb();
    if (product.id) {
      db.products = db.products.map((p) => (p.id === product.id ? { ...p, ...payload } : p));
    } else {
      db.products.unshift({
        id: makeUuid(),
        ...payload,
        created_at: new Date().toISOString(),
      });
    }
    writeLocalDb(db);
    return payload;
  }

  if (product.id) {
    const { data, error } = await sb
      .from('products')
      .update(payload)
      .eq('id', product.id)
      .select()
      .single();
    if (error) throw error;
    return data;
  }
  const { data, error } = await sb.from('products').insert(payload).select().single();
  if (error) throw error;
  return data;
}

export async function deleteProduct(id) {
  const sb = await getSupabase();
  if (!sb) {
    const db = readLocalDb();
    db.products = db.products.filter((p) => p.id !== id);
    writeLocalDb(db);
    return;
  }
  const { error } = await sb.from('products').delete().eq('id', id);
  if (error) throw error;
}

export async function saveCategory(cat) {
  const sb = await getSupabase();
  const payload = {
    name: String(cat.name || '').trim(),
    slug: String(cat.slug || '').trim(),
    icon: cat.icon || 'flame',
    image: String(cat.image || '').trim(),
    sort_order: Number(cat.sort_order) || 0,
    is_active: cat.is_active !== false,
  };

  if (!sb) {
    const db = readLocalDb();
    if (cat.id) {
      db.categories = db.categories.map((c) => (c.id === cat.id ? { ...c, ...payload } : c));
    } else {
      db.categories.push({ id: makeUuid(), ...payload });
    }
    writeLocalDb(db);
    return payload;
  }

  if (cat.id) {
    const { data, error } = await sb
      .from('categories')
      .update(payload)
      .eq('id', cat.id)
      .select()
      .single();
    if (error) throw error;
    return data;
  }
  const { data, error } = await sb.from('categories').insert(payload).select().single();
  if (error) throw error;
  return data;
}

export async function deleteCategory(id) {
  const sb = await getSupabase();
  if (!sb) {
    const db = readLocalDb();
    db.categories = db.categories.filter((c) => c.id !== id);
    writeLocalDb(db);
    return;
  }
  const { error } = await sb.from('categories').delete().eq('id', id);
  if (error) throw error;
}

export async function updateOrderStatus(id, status) {
  const sb = await getSupabase();
  if (!sb) {
    const db = readLocalDb();
    db.orders = db.orders.map((o) => (o.id === id ? { ...o, status } : o));
    writeLocalDb(db);
    return;
  }
  const { error } = await sb.from('orders').update({ status }).eq('id', id);
  if (error) throw error;
}

export async function deleteOrder(id) {
  const sb = await getSupabase();
  if (!sb) {
    const db = readLocalDb();
    db.orders = db.orders.filter((o) => o.id !== id);
    writeLocalDb(db);
    return;
  }
  const { error } = await sb.from('orders').delete().eq('id', id);
  if (error) throw error;
}

/**
 * Upload image untouched (ZERO-CROP, original dimensions preserved).
 */
export async function uploadImage(file, folder = 'products') {
  if (!file) throw new Error('Pilih file gambar terlebih dahulu.');
  if (!ALLOWED_IMAGE_MIME.includes(file.type)) {
    throw new Error('Format harus JPG, PNG, WEBP, atau GIF.');
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error('Ukuran gambar maksimal 5 MB.');
  }

  const sb = await getSupabase();
  if (!sb) {
    // Local preview mode: keep exact original image without cropping/resizing
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
      reader.readAsDataURL(file);
    });
  }

  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
  const filePath = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

  const { error: uploadErr } = await sb.storage
    .from(KEDAIQ_CONFIG.STORAGE_BUCKET)
    .upload(filePath, file, {
      cacheControl: '3600',
      upsert: true,
      contentType: file.type,
    });

  if (uploadErr) throw uploadErr;

  const { data } = sb.storage.from(KEDAIQ_CONFIG.STORAGE_BUCKET).getPublicUrl(filePath);
  return data.publicUrl;
}

export function resetLocalPreviewData() {
  localStorage.removeItem(LOCAL_DB_KEY);
}
