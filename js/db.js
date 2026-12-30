/**
 * Dual-Mode Data & Auth Layer — Kedai-Q
 * 1. Supabase Mode (when SUPABASE_URL & SUPABASE_ANON_KEY are set in js/config.js)
 *    - Pinned @supabase/supabase-js@2.49.4 ESM loaded on demand
 *    - Native Google OAuth (`signInWithOAuth({ provider: 'google' })`) & Gmail Signup
 *    - Admin Login via Username (`admin`) / Email + Password (`admin123` default, editable in settings)
 *    - Zero-Crop Storage Uploads (Products, Store Logo, QRIS)
 * 2. Local Preview Mode (when config is blank)
 *    - Full interactive sandbox using localStorage + SHA-256 credential hashing
 */
import { KEDAIQ_CONFIG, isSupabaseConfigured } from './config.js';
import { SEED_DATA } from './seed-data.js';

const LOCAL_DB_KEY = 'kedaiq_local_db_v5';
const LOCAL_ADMIN_CRED_KEY = 'kedaiq_local_admin_cred_v1';
const LOCAL_ADMIN_SESSION_KEY = 'kedaiq_local_admin_session_v2';
const LOCAL_CUSTOMERS_KEY = 'kedaiq_local_customers_v1';
const LOCAL_CUSTOMER_SESSION_KEY = 'kedaiq_local_customer_session_v1';

const ALLOWED_IMAGE_MIME = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml'];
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
      detectSessionInUrl: true,
    },
  });
  return supabaseClient;
}

async function sha256Hex(text) {
  const data = new TextEncoder().encode(String(text));
  if (crypto?.subtle) {
    const hashBuf = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(hashBuf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback deterministic hash for non-HTTPS local preview contexts
  let h = 2166136261;
  for (let i = 0; i < data.length; i++) {
    h ^= data[i];
    h = Math.imul(h, 16777619);
  }
  return 'fnv-' + (h >>> 0).toString(16);
}

async function getLocalAdminCreds() {
  try {
    const raw = localStorage.getItem(LOCAL_ADMIN_CRED_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed.username && parsed.passwordHash) return parsed;
    }
  } catch {
    // ignore
  }
  const defaultCreds = {
    username: 'admin',
    email: 'admin@kedaikyu.online',
    passwordHash: await sha256Hex('admin123'),
  };
  localStorage.setItem(LOCAL_ADMIN_CRED_KEY, JSON.stringify(defaultCreds));
  return defaultCreds;
}

const LEGACY_LOCAL_DB_KEYS = [
  'kedaiq_local_db_v1',
  'kedaiq_local_db_v2',
  'kedaiq_local_db_v3',
  'kedaiq_local_db_v4',
  'kedaiq_local_admin_session_v1',
];

function cleanupLegacyLocalKeys() {
  for (const k of LEGACY_LOCAL_DB_KEYS) {
    try {
      localStorage.removeItem(k);
    } catch {
      // ignore
    }
  }
}

function readLocalDb() {
  cleanupLegacyLocalKeys();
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
    // fallback
  }
  const fresh = structuredClone(SEED_DATA);
  writeLocalDb(fresh);
  return fresh;
}

function writeLocalDb(data) {
  const json = JSON.stringify(data);
  try {
    localStorage.setItem(LOCAL_DB_KEY, json);
  } catch (err) {
    // Reclaim quota from any stale keys and retry once
    cleanupLegacyLocalKeys();
    try {
      localStorage.setItem(LOCAL_DB_KEY, json);
    } catch {
      throw new Error(
        'Memori penyimpanan browser (localStorage 5 MB) penuh karena gambar terlalu besar di Mode Preview Lokal. Upload ulang gambar agar otomatis terkompresi tanpa crop, atau sambungkan Supabase Storage agar kapasitas lega.'
      );
    }
  }
}

function readLocalCustomers() {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_CUSTOMERS_KEY) || '[]');
  } catch {
    return [];
  }
}

function writeLocalCustomers(list) {
  localStorage.setItem(LOCAL_CUSTOMERS_KEY, JSON.stringify(list));
}

function makeUuid() {
  if (crypto?.randomUUID) return crypto.randomUUID();
  return 'id-' + Date.now() + '-' + Math.random().toString(36).slice(2, 9);
}

export function getBackendMode() {
  return isSupabaseConfigured() ? 'supabase' : 'local';
}

/* ==========================================================================
   CUSTOMER AUTHENTICATION (GOOGLE OAUTH + GMAIL SIGNUP / SIGNIN)
   ========================================================================== */

export async function getCustomerUser() {
  const sb = await getSupabase();
  if (!sb) {
    try {
      const raw = localStorage.getItem(LOCAL_CUSTOMER_SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  const { data } = await sb.auth.getUser();
  const user = data?.user;
  if (!user) return null;

  const { data: profile } = await sb
    .from('customer_profiles')
    .select('*')
    .eq('user_id', user.id)
    .maybeSingle();

  const googleName = user.user_metadata?.full_name || user.user_metadata?.name || '';
  const googleAvatar = user.user_metadata?.avatar_url || user.user_metadata?.picture || '';

  const merged = {
    id: user.id,
    email: user.email || '',
    full_name: profile?.full_name || googleName || (user.email || '').split('@')[0],
    avatar_url: profile?.avatar_url || googleAvatar || '',
    phone: profile?.phone || '',
    address: profile?.address || '',
    provider: user.app_metadata?.provider || 'email',
  };

  if (!profile) {
    await sb.from('customer_profiles').upsert(
      {
        user_id: user.id,
        full_name: merged.full_name,
        email: merged.email,
        avatar_url: merged.avatar_url,
        phone: merged.phone,
        address: merged.address,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' }
    );
  }
  return merged;
}

export async function signInWithGoogleCustomer() {
  const sb = await getSupabase();
  if (!sb) {
    throw new Error(
      'Google OAuth asli membutuhkan SUPABASE_URL & SUPABASE_ANON_KEY di js/config.js serta Google Provider aktif di Supabase Dashboard.'
    );
  }

  const redirectTo = window.location.origin + window.location.pathname;
  const { error } = await sb.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo,
      queryParams: {
        prompt: 'select_account',
      },
    },
  });
  if (error) throw error;
  return { redirected: true, user: null };
}

export async function signUpCustomerWithEmail({ full_name, email, password, phone = '' }) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanName = String(full_name || '').trim();
  if (!cleanEmail || !cleanEmail.includes('@')) throw new Error('Masukkan alamat email Gmail yang valid.');
  if (String(password || '').length < 6) throw new Error('Password minimal 6 karakter.');

  const sb = await getSupabase();
  if (!sb) {
    const customers = readLocalCustomers();
    if (customers.some((c) => c.email === cleanEmail)) {
      throw new Error('Email ini sudah terdaftar. Silakan masuk.');
    }
    const rec = {
      id: makeUuid(),
      email: cleanEmail,
      full_name: cleanName || cleanEmail.split('@')[0],
      avatar_url: '',
      phone: String(phone || '').trim(),
      address: '',
      provider: 'email',
      passwordHash: await sha256Hex(password),
    };
    customers.push(rec);
    writeLocalCustomers(customers);
    const sessionUser = {
      id: rec.id,
      email: rec.email,
      full_name: rec.full_name,
      avatar_url: '',
      phone: rec.phone,
      address: rec.address,
      provider: 'email',
    };
    localStorage.setItem(LOCAL_CUSTOMER_SESSION_KEY, JSON.stringify(sessionUser));
    return { user: sessionUser, needsVerification: false };
  }

  const { data, error } = await sb.auth.signUp({
    email: cleanEmail,
    password,
    options: {
      data: { full_name: cleanName },
      emailRedirectTo: window.location.origin + window.location.pathname,
    },
  });
  if (error) throw error;

  if (data.user && data.session) {
    await sb.from('customer_profiles').upsert(
      {
        user_id: data.user.id,
        full_name: cleanName || cleanEmail.split('@')[0],
        email: cleanEmail,
        phone: String(phone || '').trim(),
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' }
    );
    return { user: await getCustomerUser(), needsVerification: false };
  }
  return { user: null, needsVerification: true };
}

export async function signInCustomerWithEmail(email, password) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const sb = await getSupabase();
  if (!sb) {
    const customers = readLocalCustomers();
    const found = customers.find((c) => c.email === cleanEmail);
    if (!found) throw new Error('Akun belum terdaftar. Silakan daftar atau masuk dengan Google.');
    const hash = await sha256Hex(password);
    if (found.passwordHash && found.passwordHash !== hash) {
      throw new Error('Password salah.');
    }
    const sessionUser = {
      id: found.id,
      email: found.email,
      full_name: found.full_name,
      avatar_url: found.avatar_url || '',
      phone: found.phone || '',
      address: found.address || '',
      provider: found.provider || 'email',
    };
    localStorage.setItem(LOCAL_CUSTOMER_SESSION_KEY, JSON.stringify(sessionUser));
    return sessionUser;
  }

  const { error } = await sb.auth.signInWithPassword({ email: cleanEmail, password });
  if (error) throw error;
  return getCustomerUser();
}

export async function saveCustomerProfile(patch) {
  const sb = await getSupabase();
  if (!sb) {
    const cur = await getCustomerUser();
    if (!cur) return null;
    const updated = { ...cur, ...patch };
    localStorage.setItem(LOCAL_CUSTOMER_SESSION_KEY, JSON.stringify(updated));
    const customers = readLocalCustomers().map((c) =>
      c.id === cur.id ? { ...c, ...patch } : c
    );
    writeLocalCustomers(customers);
    return updated;
  }

  const { data } = await sb.auth.getUser();
  if (!data?.user) return null;
  const payload = {
    user_id: data.user.id,
    full_name: String(patch.full_name || '').trim(),
    email: data.user.email || '',
    phone: String(patch.phone || '').trim(),
    address: String(patch.address || '').trim(),
    updated_at: new Date().toISOString(),
  };
  const { error } = await sb.from('customer_profiles').upsert(payload, { onConflict: 'user_id' });
  if (error) throw error;
  return getCustomerUser();
}

export async function signOutCustomer() {
  const sb = await getSupabase();
  if (!sb) {
    localStorage.removeItem(LOCAL_CUSTOMER_SESSION_KEY);
    return;
  }
  await sb.auth.signOut();
}

export async function getCustomerOrders() {
  const sb = await getSupabase();
  const user = await getCustomerUser();
  if (!user) return [];

  if (!sb) {
    const db = readLocalDb();
    return db.orders.filter((o) => o.user_id === user.id);
  }

  const { data, error } = await sb
    .from('orders')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) return [];
  return data || [];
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
    user_id: orderPayload.user_id || null,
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

  // Intentionally no .select() so anon buyers never need SELECT RLS on orders
  const { error } = await sb.from('orders').insert(cleanOrder);
  if (error) throw error;
  return { ...cleanOrder, created_at: new Date().toISOString() };
}

/* ==========================================================================
   HIDDEN ADMIN AUTHENTICATION (USERNAME `admin` / PASS `admin123` + CHANGEABLE)
   ========================================================================== */

export async function getAdminSession() {
  const sb = await getSupabase();
  if (!sb) {
    const raw = sessionStorage.getItem(LOCAL_ADMIN_SESSION_KEY);
    if (!raw) return null;
    const creds = await getLocalAdminCreds();
    const parsed = JSON.parse(raw);
    return { ...parsed, username: creds.username };
  }

  const { data } = await sb.auth.getUser();
  if (!data?.user) return null;

  const { data: adminRow, error } = await sb
    .from('admin_users')
    .select('user_id, username, email')
    .eq('user_id', data.user.id)
    .maybeSingle();

  if (error || !adminRow) return null;
  return {
    username: adminRow.username || 'admin',
    email: adminRow.email,
    user_id: adminRow.user_id,
    mode: 'supabase',
  };
}

export async function signInAdmin(identifier, password) {
  const idClean = String(identifier || '').trim();
  const pwClean = String(password || '');
  if (!idClean || !pwClean) throw new Error('Masukkan username dan password admin.');

  const sb = await getSupabase();
  if (!sb) {
    const creds = await getLocalAdminCreds();
    const inputHash = await sha256Hex(pwClean);
    const idMatches =
      idClean.toLowerCase() === creds.username.toLowerCase() ||
      idClean.toLowerCase() === (creds.email || '').toLowerCase();

    if (!idMatches || inputHash !== creds.passwordHash) {
      throw new Error('Username atau password admin salah.');
    }
    const session = { username: creds.username, email: creds.email, mode: 'local' };
    sessionStorage.setItem(LOCAL_ADMIN_SESSION_KEY, JSON.stringify(session));
    return session;
  }

  // Resolve username -> Supabase auth email if user entered a username (no @)
  let loginEmail = idClean;
  if (!idClean.includes('@')) {
    const { data: st } = await sb
      .from('store_settings')
      .select('admin_username, admin_auth_email')
      .eq('id', 1)
      .maybeSingle();

    const expectedUser = (st?.admin_username || 'admin').toLowerCase();
    if (idClean.toLowerCase() !== expectedUser) {
      throw new Error('Username atau password admin salah.');
    }
    loginEmail = st?.admin_auth_email || 'admin@kedaikyu.online';
  }

  const { data, error } = await sb.auth.signInWithPassword({
    email: loginEmail,
    password: pwClean,
  });
  if (error) throw new Error('Username atau password admin salah.');

  const { data: adminRow, error: adminErr } = await sb
    .from('admin_users')
    .select('user_id, username, email')
    .eq('user_id', data.user.id)
    .maybeSingle();

  if (adminErr || !adminRow) {
    await sb.auth.signOut();
    throw new Error('Akun ini belum terdaftar sebagai admin di public.admin_users.');
  }
  return {
    username: adminRow.username || 'admin',
    email: adminRow.email,
    user_id: adminRow.user_id,
    mode: 'supabase',
  };
}

// Google login intentionally removed per user request.

export async function updateAdminCredentials({ currentPassword, newUsername, newPassword }) {
  const cleanUser = String(newUsername || '').trim();
  if (cleanUser.length < 3) throw new Error('Username minimal 3 karakter.');
  if (/\s/.test(cleanUser)) throw new Error('Username tidak boleh mengandung spasi.');
  if (!currentPassword) throw new Error('Masukkan password saat ini untuk verifikasi.');
  if (newPassword && newPassword.length < 6) {
    throw new Error('Password baru minimal 6 karakter.');
  }

  const sb = await getSupabase();
  if (!sb) {
    const creds = await getLocalAdminCreds();
    const curHash = await sha256Hex(currentPassword);
    if (curHash !== creds.passwordHash) {
      throw new Error('Password saat ini tidak cocok.');
    }
    const updatedCreds = {
      ...creds,
      username: cleanUser,
      passwordHash: newPassword ? await sha256Hex(newPassword) : creds.passwordHash,
    };
    localStorage.setItem(LOCAL_ADMIN_CRED_KEY, JSON.stringify(updatedCreds));
    const db = readLocalDb();
    db.settings.admin_username = cleanUser;
    writeLocalDb(db);
    sessionStorage.setItem(
      LOCAL_ADMIN_SESSION_KEY,
      JSON.stringify({ username: cleanUser, email: creds.email, mode: 'local' })
    );
    return { username: cleanUser };
  }

  const session = await getAdminSession();
  if (!session) throw new Error('Sesi admin tidak valid.');

  // Verify current password first
  const { error: verifyErr } = await sb.auth.signInWithPassword({
    email: session.email,
    password: currentPassword,
  });
  if (verifyErr) throw new Error('Password saat ini tidak cocok.');

  if (newPassword) {
    const { error: pwErr } = await sb.auth.updateUser({ password: newPassword });
    if (pwErr) throw pwErr;
  }

  const { error: uErr } = await sb
    .from('admin_users')
    .update({ username: cleanUser })
    .eq('user_id', session.user_id);
  if (uErr) throw uErr;

  await saveStoreSettings({
    admin_username: cleanUser,
    admin_auth_email: session.email,
  });

  return { username: cleanUser };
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
  const orderViaWebsite = product.order_via_website !== false;
  const orderViaBlibli = Boolean(product.order_via_blibli);
  const blibliProductUrl = String(product.blibli_product_url || '').trim();

  if (!orderViaWebsite && !orderViaBlibli) {
    throw new Error('Pilih minimal satu metode order: Website (Transfer/QRIS) atau Blibli.');
  }
  if (orderViaBlibli && !(blibliProductUrl.startsWith('https://') || blibliProductUrl.startsWith('http://'))) {
    throw new Error('Masukkan link produk Blibli yang valid (diawali https://...).');
  }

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
    order_via_website: orderViaWebsite,
    order_via_blibli: orderViaBlibli,
    blibli_product_url: blibliProductUrl,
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

export async function saveTestimonial(item) {
  const sb = await getSupabase();
  const payload = {
    customer_name: String(item.customer_name || '').trim(),
    rating: Math.min(5, Math.max(1, Number(item.rating) || 5)),
    comment: String(item.comment || '').trim(),
    source: String(item.source || 'Pelanggan').trim(),
    is_active: item.is_active !== false,
  };

  if (!sb) {
    const db = readLocalDb();
    if (item.id) {
      db.testimonials = db.testimonials.map((t) =>
        t.id === item.id ? { ...t, ...payload } : t
      );
    } else {
      db.testimonials.push({
        id: makeUuid(),
        ...payload,
        created_at: new Date().toISOString(),
      });
    }
    writeLocalDb(db);
    return payload;
  }

  if (item.id) {
    const { data, error } = await sb
      .from('testimonials')
      .update(payload)
      .eq('id', item.id)
      .select()
      .single();
    if (error) throw error;
    return data;
  }
  const { data, error } = await sb.from('testimonials').insert(payload).select().single();
  if (error) throw error;
  return data;
}

export async function deleteTestimonial(id) {
  const sb = await getSupabase();
  if (!sb) {
    const db = readLocalDb();
    db.testimonials = db.testimonials.filter((t) => t.id !== id);
    writeLocalDb(db);
    return;
  }
  const { error } = await sb.from('testimonials').delete().eq('id', id);
  if (error) throw error;
}

/**
 * Proportionally compress image for Local Preview Mode (ZERO-CROP, keeps exact aspect ratio
 * and transparency via WebP) so uploads never hit browser localStorage 5 MB quota.
 */
function compressImageForLocal(file, maxDim = 960, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.onload = () => {
      const rawUrl = String(reader.result);
      if (file.type === 'image/svg+xml' || file.type === 'image/gif') {
        resolve(rawUrl);
        return;
      }
      const img = new Image();
      img.onerror = () => resolve(rawUrl);
      img.onload = () => {
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        const scale = Math.min(1, maxDim / Math.max(w, h));
        const outW = Math.max(1, Math.round(w * scale));
        const outH = Math.max(1, Math.round(h * scale));
        const canvas = document.createElement('canvas');
        canvas.width = outW;
        canvas.height = outH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, outW, outH);
        let compressed = canvas.toDataURL('image/webp', quality);
        if (!compressed.startsWith('data:image/webp')) {
          compressed = canvas.toDataURL(file.type === 'image/png' ? 'image/png' : 'image/jpeg', quality);
        }
        resolve(compressed.length < rawUrl.length ? compressed : rawUrl);
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Upload image (ZERO-CROP, original aspect ratio preserved).
 * - Supabase mode: uploads original untouched bytes to Supabase Storage.
 * - Local Preview mode: auto-cleans stale keys & compresses proportionally to avoid 5MB quota error.
 */
export async function uploadImage(file, folder = 'products') {
  if (!file) throw new Error('Pilih file gambar terlebih dahulu.');
  if (!ALLOWED_IMAGE_MIME.includes(file.type)) {
    throw new Error('Format harus JPG, PNG, WEBP, GIF, atau SVG.');
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error('Ukuran gambar maksimal 5 MB.');
  }

  const sb = await getSupabase();
  if (!sb) {
    const maxDim = folder === 'logos' ? 600 : folder === 'qris' ? 900 : 1000;
    return compressImageForLocal(file, maxDim, 0.82);
  }

  const ext = (file.name.split('.').pop() || 'png').toLowerCase().replace(/[^a-z0-9]/g, '');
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
