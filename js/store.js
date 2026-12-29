import {
  getStoreBundle,
  createOrder,
  getCustomerUser,
  signInWithGoogleCustomer,
  signUpCustomerWithEmail,
  signInCustomerWithEmail,
  saveCustomerProfile,
  signOutCustomer,
  getCustomerOrders,
} from './db.js';
import { getBankLogoPath } from './banks.js';
import {
  escapeHtml,
  formatRupiah,
  calcDiscountPercent,
  generateOrderCode,
  buildOrderWaLink,
  buildGeneralWaLink,
  copyToClipboard,
  formatDateTime,
  showToast,
  safeUrl,
} from './utils.js';

const CART_KEY = 'kedaiq_cart_v1';

const GOOGLE_ICON_SVG = `<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.6 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.3-2.3 4.3-4.1 5.6l6.2 5.2C36.9 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>`;

const state = {
  mode: 'local',
  settings: null,
  banks: [],
  categories: [],
  products: [],
  testimonials: [],
  customer: null,
  customerOrders: [],
  authTab: 'login', // login | signup
  activeCategory: 'all',
  searchQuery: '',
  cart: loadCart(),
  pdp: {
    productId: null,
    imageIndex: 0,
    variant: '',
    qty: 1,
  },
  checkout: {
    step: 1,
    customerName: '',
    customerPhone: '',
    customerAddress: '',
    notes: '',
    paymentMethod: '',
    selectedBankId: '',
    placedOrder: null,
  },
};

function loadCart() {
  try {
    const raw = localStorage.getItem(CART_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveCart() {
  localStorage.setItem(CART_KEY, JSON.stringify(state.cart));
  updateCartBadges();
}

function updateCartBadges() {
  const totalQty = state.cart.reduce((sum, item) => sum + item.qty, 0);
  document.querySelectorAll('[data-cart-count]').forEach((el) => {
    el.textContent = String(totalQty);
    el.classList.toggle('is-empty', totalQty === 0);
  });
}

function getProductImages(prod) {
  const imgs = Array.isArray(prod.images_json) ? prod.images_json.filter(Boolean) : [];
  return imgs.length ? imgs : ['assets/images/tahu-bumbu-original.jpg'];
}

function getProductVariants(prod) {
  return Array.isArray(prod.variants_json) ? prod.variants_json.filter(Boolean) : [];
}

function hasActiveBanks() {
  return Array.isArray(state.banks) && state.banks.length > 0;
}

function hasActiveQris() {
  return Boolean(state.settings?.qris_active && String(state.settings?.qris_image || '').trim());
}

/* ==========================================================================
   INITIALIZATION
   ========================================================================== */

async function init() {
  document.getElementById('yearNow').textContent = String(new Date().getFullYear());
  bindGlobalEvents();
  updateCartBadges();

  try {
    const [bundle, customer] = await Promise.all([getStoreBundle(), getCustomerUser()]);
    state.mode = bundle.mode;
    state.settings = bundle.settings;
    state.banks = bundle.banks;
    state.categories = bundle.categories;
    state.products = bundle.products;
    state.testimonials = bundle.testimonials;
    state.customer = customer;
    renderAll();
  } catch (err) {
    console.error(err);
    showToast('Gagal memuat katalog. Pastikan konfigurasi Supabase benar.', 'error');
  }
}

function renderAll() {
  applyStoreSettings();
  renderAccountHeaderSlot();
  renderHeroFloatCards();
  renderMobileShortcuts();
  renderCategories();
  renderFilterPills();
  renderProducts();
  renderBestSellers();
  renderTestimonials();
}

function renderBrandLogoEl(el, logoUrl, storeName) {
  if (!el) return;
  const cleanLogo = safeUrl(logoUrl);
  if (cleanLogo) {
    el.classList.add('has-logo');
    el.innerHTML = `<img src="${escapeHtml(cleanLogo)}" alt="Logo ${escapeHtml(storeName)}">`;
  } else {
    el.classList.remove('has-logo');
    el.textContent = (storeName || 'Q').trim().charAt(0).toUpperCase() || 'Q';
  }
}

function applyStoreSettings() {
  const s = state.settings;
  if (!s) return;

  document.title = `${s.store_name} — ${s.brand_niche || 'Tahu Bumbu'} | kedaikyu.online`;
  const setTxt = (id, val) => {
    const el = document.getElementById(id);
    if (el && val) el.textContent = val;
  };

  setTxt('announcementText', s.announcement_text);
  setTxt('desktopBrandName', s.store_name);
  setTxt('desktopBrandNiche', s.brand_niche);
  setTxt('mobileBrandName', s.store_name);
  setTxt('heroEyebrow', s.hero_eyebrow);
  setTxt('heroTitle', s.hero_title);
  setTxt('mobileHeroTitle', s.hero_title);
  setTxt('heroSubtitle', s.hero_subtitle);
  setTxt('footerBrandName', s.store_name);
  setTxt('footerDesc', s.description);
  setTxt('footerWaText', s.whatsapp);
  setTxt('footerHours', s.hours);
  setTxt('footerAddress', s.address);

  // Auto-update custom uploaded store logo across Desktop, Mobile, Footer & Favicon
  renderBrandLogoEl(document.getElementById('desktopBrandLogo'), s.store_logo, s.store_name);
  renderBrandLogoEl(document.getElementById('mobileBrandLogo'), s.store_logo, s.store_name);
  renderBrandLogoEl(document.getElementById('footerBrandLogo'), s.store_logo, s.store_name);
  const fav = document.getElementById('siteFavicon');
  if (fav && safeUrl(s.store_logo)) {
    fav.href = safeUrl(s.store_logo);
  }

  const heroSrc = safeUrl(s.hero_image, 'assets/images/hero-tahu-bumbu.jpg');
  document.getElementById('heroMainImg').src = heroSrc;
  document.getElementById('mobileHeroImg').src = heroSrc;

  const waUrl = buildGeneralWaLink(
    s.whatsapp,
    `Halo ${s.store_name}, saya ingin bertanya / pesan Tahu Bumbu dari website kedaikyu.online.`
  );
  ['desktopWaBtn', 'promoWaLink', 'footerWaBtn', 'fabWaLink'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.href = waUrl;
  });
  const footerWaBtn = document.getElementById('footerWaBtn');
  if (footerWaBtn) footerWaBtn.textContent = `WhatsApp: ${s.whatsapp}`;

  const emailEl = document.getElementById('footerEmailLink');
  if (emailEl) {
    emailEl.href = `mailto:${s.email}`;
    emailEl.textContent = s.email;
  }

  const extStore = safeUrl(s.blibli_url, '');
  ['blibliCatalogLink', 'promoBlibliLink', 'footerBlibliLink', 'footerBlibliItem'].forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    if (el.tagName === 'A' && extStore) el.href = extStore;
    el.hidden = !extStore;
  });

  const badge = document.getElementById('dbModeBadge');
  if (badge) {
    badge.textContent =
      state.mode === 'supabase' ? 'Database: Supabase Live' : 'Mode Preview Lokal';
  }
}

function renderAccountHeaderSlot() {
  const slot = document.getElementById('desktopAccountSlot');
  const mobileLabel = document.getElementById('mobileAccountLabel');
  if (!slot) return;

  if (!state.customer) {
    slot.innerHTML = `<button type="button" class="btn btn-outline btn-sm btn-pill" data-open-account>Masuk / Daftar</button>`;
    if (mobileLabel) mobileLabel.textContent = 'Akun';
    return;
  }

  const nameShort = (state.customer.full_name || state.customer.email || 'Akun').split(' ')[0];
  const avatar = safeUrl(state.customer.avatar_url);
  const initial = nameShort.charAt(0).toUpperCase();
  slot.innerHTML = `
    <button type="button" class="user-chip-btn" data-open-account title="Akun & Pesanan Saya">
      <span class="user-chip-avatar">${avatar ? `<img src="${escapeHtml(avatar)}" alt="${escapeHtml(nameShort)}">` : escapeHtml(initial)}</span>
      <span>${escapeHtml(nameShort)}</span>
    </button>
  `;
  if (mobileLabel) mobileLabel.textContent = nameShort.slice(0, 10);
}

/* ==========================================================================
   CUSTOMER ACCOUNT MODAL (GOOGLE OAUTH + GMAIL SIGNUP + PROFILE + MY ORDERS)
   ========================================================================== */

async function openAccountModal() {
  if (state.customer) {
    state.customerOrders = await getCustomerOrders();
  }
  renderAccountModal();
  openOverlay('accountOverlay');
}

function renderAccountModal() {
  const titleEl = document.getElementById('accountModalTitle');
  const body = document.getElementById('accountContent');

  if (!state.customer) {
    titleEl.textContent = state.authTab === 'signup' ? 'Daftar Akun Pelanggan' : 'Masuk ke Akun Kedai-Q';
    const isLocal = state.mode === 'local';

    body.innerHTML = `
      <p style="margin:0 0 14px;font-size:13px;color:var(--ink-muted);">
        Masuk atau buat akun baru pakai <strong>Google (Gmail)</strong> agar data pengiriman otomatis tersimpan dan kamu bisa melihat riwayat pesanan.
      </p>

      <button type="button" class="btn btn-google btn-pill btn-block" id="googleAuthBtn">
        ${GOOGLE_ICON_SVG}
        <span>${state.authTab === 'signup' ? 'Daftar Cepat dengan Google (Gmail)' : 'Masuk dengan Google (Gmail)'}</span>
      </button>

      ${
        isLocal
          ? `<div style="margin-top:8px;font-size:11.5px;color:var(--ink-muted);text-align:center;">Mode preview lokal aktif — login Google live otomatis aktif setelah Google Provider dinyalakan di Supabase.</div>`
          : ''
      }

      <div class="auth-divider">atau gunakan Gmail &amp; Password</div>

      <div class="auth-tab-row">
        <button type="button" class="auth-tab ${state.authTab === 'login' ? 'is-active' : ''}" data-auth-tab="login">Masuk</button>
        <button type="button" class="auth-tab ${state.authTab === 'signup' ? 'is-active' : ''}" data-auth-tab="signup">Daftar Akun Baru</button>
      </div>

      ${
        state.authTab === 'login'
          ? `<form id="customerLoginForm">
              <div class="form-group">
                <label class="form-label" for="custLoginEmail">Email Gmail</label>
                <input class="form-input" id="custLoginEmail" type="email" required placeholder="nama@gmail.com">
              </div>
              <div class="form-group">
                <label class="form-label" for="custLoginPass">Password</label>
                <input class="form-input" id="custLoginPass" type="password" required placeholder="Masukkan password">
              </div>
              <button type="submit" class="btn btn-primary btn-pill btn-block">Masuk</button>
            </form>`
          : `<form id="customerSignupForm">
              <div class="form-group">
                <label class="form-label" for="custRegName">Nama Lengkap *</label>
                <input class="form-input" id="custRegName" required placeholder="Contoh: Rina Kusuma">
              </div>
              <div class="form-group">
                <label class="form-label" for="custRegEmail">Email Gmail *</label>
                <input class="form-input" id="custRegEmail" type="email" required placeholder="nama@gmail.com">
              </div>
              <div class="form-group">
                <label class="form-label" for="custRegPhone">Nomor WhatsApp</label>
                <input class="form-input" id="custRegPhone" type="tel" placeholder="081234567890">
              </div>
              <div class="form-group">
                <label class="form-label" for="custRegPass">Password (min. 6 karakter) *</label>
                <input class="form-input" id="custRegPass" type="password" minlength="6" required placeholder="Buat password akun">
              </div>
              <button type="submit" class="btn btn-primary btn-pill btn-block">Buat Akun Sekarang</button>
            </form>`
      }
    `;
    return;
  }

  // Logged-in customer view (Mobile Account Screen Style)
  titleEl.textContent = 'Akun & Pesanan Saya';
  const u = state.customer;
  const avatar = safeUrl(u.avatar_url);
  const initial = (u.full_name || u.email || 'U').charAt(0).toUpperCase();
  const statusLabels = {
    pending: 'Menunggu Pembayaran',
    confirmed: 'Terkonfirmasi',
    processing: 'Diproses',
    shipped: 'Dikirim',
    completed: 'Selesai',
    cancelled: 'Dibatalkan',
  };

  body.innerHTML = `
    <div class="account-hero">
      <div class="account-avatar">${avatar ? `<img src="${escapeHtml(avatar)}" alt="${escapeHtml(u.full_name)}">` : escapeHtml(initial)}</div>
      <div style="font-size:18px;font-weight:800;">${escapeHtml(u.full_name)}</div>
      <div style="font-size:12.5px;opacity:0.9;">${escapeHtml(u.email)}</div>
      <span class="member-pill">★ Member Kedai-Q ${u.provider === 'google' ? '• Google' : ''}</span>
    </div>

    <form id="customerProfileForm" style="margin-bottom:20px;">
      <h3 style="margin:0 0 10px;font-size:14.5px;font-weight:800;">Data Pengiriman Tersimpan</h3>
      <div class="form-group">
        <label class="form-label" for="profName">Nama Lengkap</label>
        <input class="form-input" id="profName" required value="${escapeHtml(u.full_name || '')}">
      </div>
      <div class="form-group">
        <label class="form-label" for="profPhone">Nomor WhatsApp</label>
        <input class="form-input" id="profPhone" type="tel" value="${escapeHtml(u.phone || '')}" placeholder="081234567890">
      </div>
      <div class="form-group">
        <label class="form-label" for="profAddr">Alamat Lengkap</label>
        <textarea class="form-textarea" id="profAddr" style="min-height:68px;" placeholder="Alamat lengkap pengiriman...">${escapeHtml(u.address || '')}</textarea>
      </div>
      <button type="submit" class="btn btn-dark btn-sm btn-pill">Simpan Profil</button>
    </form>

    <div style="margin-bottom:18px;">
      <h3 style="margin:0 0 10px;font-size:14.5px;font-weight:800;">Riwayat Pesanan Saya (${state.customerOrders.length})</h3>
      ${
        state.customerOrders.length
          ? state.customerOrders
              .map(
                (o) => `
                  <div class="my-order-card">
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:4px;">
                      <strong class="tabular-nums" style="font-size:13.5px;">${escapeHtml(o.order_code)}</strong>
                      <span class="badge" style="background:var(--brand-tint);color:var(--brand-red);">${escapeHtml(statusLabels[o.status] || o.status)}</span>
                    </div>
                    <div style="font-size:12px;color:var(--ink-muted);margin-bottom:6px;">${escapeHtml(formatDateTime(o.created_at))}</div>
                    <div style="display:flex;justify-content:space-between;align-items:center;">
                      <strong class="tabular-nums" style="color:var(--brand-red);">${formatRupiah(o.total_amount)}</strong>
                      <a href="${escapeHtml(buildOrderWaLink(state.settings.whatsapp, o))}" target="_blank" rel="noopener" style="font-size:12px;font-weight:700;color:var(--success);">Konfirmasi WA →</a>
                    </div>
                  </div>
                `
              )
              .join('')
          : `<div style="padding:14px;border-radius:12px;background:var(--bg-card-subtle);font-size:13px;color:var(--ink-muted);text-align:center;">Belum ada riwayat pesanan di akun ini.</div>`
      }
    </div>

    <button type="button" class="btn btn-outline btn-pill btn-block" id="customerLogoutBtn" style="color:var(--danger);border-color:#FECACA;">Keluar dari Akun</button>
  `;
}

/* ==========================================================================
   CATALOG RENDERERS
   ========================================================================== */

function renderHeroFloatCards() {
  const wrap = document.getElementById('heroFloatCards');
  if (!wrap) return;
  const featured = state.products.slice(0, 3);
  const positions = ['pos-tl', 'pos-tr', 'pos-br'];
  wrap.innerHTML = featured
    .map((prod, idx) => {
      const img = safeUrl(getProductImages(prod)[0], 'assets/images/tahu-bumbu-original.jpg');
      return `
        <button type="button" class="hero-float-card ${positions[idx] || ''}" data-open-pdp="${escapeHtml(prod.id)}">
          <div class="hero-float-thumb no-crop-frame">
            <img src="${escapeHtml(img)}" alt="${escapeHtml(prod.name)}" loading="lazy">
          </div>
          <div class="hero-float-name">${escapeHtml(prod.name)}</div>
          <div class="hero-float-price tabular-nums">${formatRupiah(prod.price)}</div>
        </button>
      `;
    })
    .join('');
}

function renderMobileShortcuts() {
  const wrap = document.getElementById('mobileShortcuts');
  if (!wrap) return;
  const cats = state.categories.slice(0, 4);
  wrap.innerHTML = cats
    .map((c) => {
      const img = safeUrl(c.image, 'assets/images/tahu-bumbu-original.jpg');
      return `
        <button type="button" class="shortcut-btn" data-select-cat="${escapeHtml(c.id)}">
          <span class="shortcut-circle">
            <img src="${escapeHtml(img)}" alt="${escapeHtml(c.name)}" loading="lazy">
          </span>
          <span class="shortcut-label">${escapeHtml(c.name)}</span>
        </button>
      `;
    })
    .join('');
}

function renderCategories() {
  const grid = document.getElementById('categoryGrid');
  if (!grid) return;
  grid.innerHTML = state.categories
    .map((c) => {
      const img = safeUrl(c.image, 'assets/images/tahu-bumbu-original.jpg');
      const active = state.activeCategory === c.id ? 'is-active' : '';
      return `
        <button type="button" class="category-card ${active}" data-select-cat="${escapeHtml(c.id)}">
          <div class="category-card-img no-crop-frame">
            <img src="${escapeHtml(img)}" alt="${escapeHtml(c.name)}" loading="lazy">
          </div>
          <div class="category-card-body">
            <span class="category-card-title">${escapeHtml(c.name)}</span>
            <span class="category-card-cta">Lihat →</span>
          </div>
        </button>
      `;
    })
    .join('');
}

function renderFilterPills() {
  const wrap = document.getElementById('filterPills');
  if (!wrap) return;
  const pills = [
    `<button type="button" class="filter-pill ${state.activeCategory === 'all' ? 'is-active' : ''}" data-select-cat="all">Semua Menu</button>`,
    ...state.categories.map(
      (c) =>
        `<button type="button" class="filter-pill ${state.activeCategory === c.id ? 'is-active' : ''}" data-select-cat="${escapeHtml(c.id)}">${escapeHtml(c.name)}</button>`
    ),
  ];
  wrap.innerHTML = pills.join('');
}

function getFilteredProducts() {
  const q = state.searchQuery.trim().toLowerCase();
  return state.products.filter((p) => {
    const matchCat = state.activeCategory === 'all' || p.category_id === state.activeCategory;
    if (!matchCat) return false;
    if (!q) return true;
    return (
      String(p.name || '').toLowerCase().includes(q) ||
      String(p.short_desc || '').toLowerCase().includes(q) ||
      String(p.description || '').toLowerCase().includes(q)
    );
  });
}

function renderProducts() {
  const grid = document.getElementById('productGrid');
  if (!grid) return;
  const items = getFilteredProducts();

  if (!items.length) {
    grid.innerHTML = `
      <div style="grid-column:1/-1;text-align:center;padding:40px 16px;color:var(--ink-muted);border:1px dashed var(--border-input);border-radius:16px;">
        <strong>Menu tidak ditemukan.</strong><br>
        <span style="font-size:13px;">Coba kata kunci lain atau pilih kategori "Semua Menu".</span>
      </div>
    `;
    return;
  }

  grid.innerHTML = items
    .map((p) => {
      const img = safeUrl(getProductImages(p)[0], 'assets/images/tahu-bumbu-original.jpg');
      const disc = calcDiscountPercent(p.price, p.original_price);
      const soldLabel = p.sold_count ? `(${p.sold_count} terjual)` : '';
      return `
        <article class="product-card">
          <div class="product-card-media no-crop-frame" data-open-pdp="${escapeHtml(p.id)}">
            <div class="badge-stack">
              ${disc > 0 ? `<span class="badge badge-discount">-${disc}%</span>` : ''}
              ${p.is_new ? `<span class="badge badge-new">Baru</span>` : ''}
            </div>
            <img src="${escapeHtml(img)}" alt="${escapeHtml(p.name)}" loading="lazy">
          </div>
          <h3 class="product-card-title" data-open-pdp="${escapeHtml(p.id)}">${escapeHtml(p.name)}</h3>
          <div class="product-price-row">
            <span class="price-current tabular-nums">${formatRupiah(p.price)}</span>
            ${p.original_price && p.original_price > p.price ? `<span class="price-old tabular-nums">${formatRupiah(p.original_price)}</span>` : ''}
          </div>
          <div class="product-card-footer">
            <span class="rating-meta">
              <span class="star-icon">★</span>
              <span>${Number(p.rating || 4.9).toFixed(1)}</span>
              <span>${escapeHtml(soldLabel)}</span>
            </span>
            <button type="button" class="add-circle-btn" data-quick-add="${escapeHtml(p.id)}" aria-label="Tambah ${escapeHtml(p.name)} ke keranjang" title="Tambah ke keranjang">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            </button>
          </div>
        </article>
      `;
    })
    .join('');
}

function renderBestSellers() {
  const grid = document.getElementById('bestsellerGrid');
  if (!grid) return;
  const best = state.products.filter((p) => p.is_bestseller).slice(0, 3);
  const list = best.length ? best : state.products.slice(0, 3);

  grid.innerHTML = list
    .map((p) => {
      const img = safeUrl(getProductImages(p)[0], 'assets/images/tahu-bumbu-original.jpg');
      return `
        <article class="bestseller-card">
          <div class="bestseller-media no-crop-frame" data-open-pdp="${escapeHtml(p.id)}">
            <div class="badge-stack">
              <span class="badge badge-bestseller">Terlaris</span>
            </div>
            <img src="${escapeHtml(img)}" alt="${escapeHtml(p.name)}" loading="lazy">
          </div>
          <div class="bestseller-body">
            <h3 data-open-pdp="${escapeHtml(p.id)}">${escapeHtml(p.name)}</h3>
            <div class="product-price-row" style="margin-bottom:4px;">
              <span class="price-current tabular-nums">${formatRupiah(p.price)}</span>
              ${p.original_price && p.original_price > p.price ? `<span class="price-old tabular-nums">${formatRupiah(p.original_price)}</span>` : ''}
            </div>
            <div class="rating-meta"><span class="star-icon">★</span> ${Number(p.rating || 4.9).toFixed(1)} • ${p.sold_count || 0} terjual</div>
            <p class="bestseller-desc">${escapeHtml(p.short_desc || p.description)}</p>
            <div class="bestseller-actions">
              <button type="button" class="btn btn-dark btn-sm" style="flex:1;" data-quick-add="${escapeHtml(p.id)}">+ Pesan Cepat</button>
              <button type="button" class="btn btn-outline btn-sm" data-open-pdp="${escapeHtml(p.id)}">Detail</button>
            </div>
          </div>
        </article>
      `;
    })
    .join('');
}

function renderTestimonials() {
  const grid = document.getElementById('testimonialGrid');
  if (!grid) return;
  grid.innerHTML = state.testimonials
    .map(
      (t) => `
        <article class="testimonial-card">
          <div class="testimonial-stars">${'★'.repeat(Math.min(5, Math.max(1, Number(t.rating) || 5)))}</div>
          <p class="testimonial-text">"${escapeHtml(t.comment)}"</p>
          <div class="testimonial-author">
            <strong>${escapeHtml(t.customer_name)}</strong>
            <span class="testimonial-source">${escapeHtml(t.source || 'Pelanggan')}</span>
          </div>
        </article>
      `
    )
    .join('');
}

/* ==========================================================================
   PRODUCT DETAIL MODAL (PDP — ZERO-CROP GALLERY + FULL DESCRIPTION)
   ========================================================================== */

function openPdp(productId) {
  const prod = state.products.find((p) => p.id === productId);
  if (!prod) return;
  const variants = getProductVariants(prod);
  state.pdp = {
    productId: prod.id,
    imageIndex: 0,
    variant: variants[0] || '',
    qty: 1,
  };
  renderPdp();
  openOverlay('pdpOverlay');
}

function renderPdp() {
  const prod = state.products.find((p) => p.id === state.pdp.productId);
  if (!prod) return;
  const images = getProductImages(prod);
  const currentImg = safeUrl(images[state.pdp.imageIndex] || images[0]);
  const variants = getProductVariants(prod);
  const disc = calcDiscountPercent(prod.price, prod.original_price);

  document.getElementById('pdpModalTitle').textContent = 'Detail Menu Kedai-Q';
  document.getElementById('pdpContent').innerHTML = `
    <div class="pdp-grid">
      <div>
        <div class="pdp-main-photo no-crop-frame" data-open-lightbox="${escapeHtml(currentImg)}" title="Klik untuk perbesar gambar penuh tanpa crop">
          <img src="${escapeHtml(currentImg)}" alt="${escapeHtml(prod.name)}">
          <span class="pdp-slide-pill">${state.pdp.imageIndex + 1} / ${images.length} • Klik Zoom</span>
        </div>
        ${
          images.length > 1
            ? `<div class="pdp-thumbs">
                ${images
                  .map(
                    (img, i) => `
                      <button type="button" class="pdp-thumb no-crop-frame ${i === state.pdp.imageIndex ? 'is-active' : ''}" data-pdp-img="${i}">
                        <img src="${escapeHtml(safeUrl(img))}" alt="Foto ${i + 1}">
                      </button>
                    `
                  )
                  .join('')}
              </div>`
            : ''
        }
      </div>

      <div>
        <div class="pdp-choice-strip">
          <span>★ Pilihan Kedai-Q</span>
          <span>Foto Asli Tanpa Crop • Kemasan Higienis</span>
        </div>
        <h3 style="margin:0 0 8px;font-size:20px;font-weight:800;line-height:1.25;">${escapeHtml(prod.name)}</h3>
        <div class="rating-meta" style="margin-bottom:10px;">
          <span class="star-icon">★★★★★</span>
          <span><strong>${Number(prod.rating || 4.9).toFixed(1)}</strong> • ${prod.sold_count || 0} terjual • Berat ±${prod.weight_gram || 250}gr</span>
        </div>
        <div class="product-price-row" style="margin-bottom:10px;">
          <span class="price-current tabular-nums" style="font-size:24px;">${formatRupiah(prod.price)}</span>
          ${prod.original_price && prod.original_price > prod.price ? `<span class="price-old tabular-nums" style="font-size:14px;">${formatRupiah(prod.original_price)}</span>` : ''}
          ${disc > 0 ? `<span class="badge badge-discount">Hemat ${disc}%</span>` : ''}
        </div>
        <div style="font-size:12.5px;font-weight:700;color:var(--success);margin-bottom:14px;">
          ● ${prod.stock > 0 ? `Stok Tersedia (${prod.stock})` : 'Stok Habis'}
        </div>

        ${
          variants.length
            ? `<div>
                <div style="font-size:12.5px;font-weight:700;color:var(--ink-secondary);">Pilih Varian:</div>
                <div class="variant-list">
                  ${variants
                    .map(
                      (v) => `
                        <button type="button" class="variant-chip ${state.pdp.variant === v ? 'is-active' : ''}" data-pdp-variant="${escapeHtml(v)}">${escapeHtml(v)}</button>
                      `
                    )
                    .join('')}
                </div>
              </div>`
            : ''
        }

        <div style="display:flex;align-items:center;gap:14px;margin-bottom:16px;">
          <span style="font-size:13px;font-weight:700;color:var(--ink-secondary);">Jumlah:</span>
          <div class="qty-stepper">
            <button type="button" data-pdp-qty="-1" aria-label="Kurangi jumlah">−</button>
            <span class="tabular-nums">${state.pdp.qty}</span>
            <button type="button" data-pdp-qty="1" aria-label="Tambah jumlah">+</button>
          </div>
        </div>

        <div style="display:flex;flex-direction:column;gap:8px;">
          <button type="button" class="btn btn-primary btn-pill btn-block" id="pdpAddCartBtn">Tambah ke Keranjang — ${formatRupiah(prod.price * state.pdp.qty)}</button>
          <button type="button" class="btn btn-outline btn-pill btn-block" id="pdpBuyNowBtn">Beli Langsung Sekarang</button>
        </div>

        <div class="pdp-description">
          <strong style="display:block;color:var(--ink-primary);margin-bottom:6px;">Deskripsi Lengkap Produk</strong>
          ${escapeHtml(prod.description || prod.short_desc || 'Tahu bumbu khas Kedai-Q.')}
        </div>
      </div>
    </div>
  `;
}

/* ==========================================================================
   CART MANAGEMENT
   ========================================================================== */

function addToCart(productId, variant = '', qty = 1, openDrawerAfter = false) {
  const prod = state.products.find((p) => p.id === productId);
  if (!prod) return;
  const chosenVariant = variant || getProductVariants(prod)[0] || '';
  const key = `${prod.id}::${chosenVariant}`;
  const existing = state.cart.find((item) => item.key === key);

  if (existing) {
    existing.qty += qty;
  } else {
    state.cart.push({
      key,
      productId: prod.id,
      name: prod.name,
      variant: chosenVariant,
      price: Number(prod.price) || 0,
      image: getProductImages(prod)[0],
      qty,
    });
  }
  saveCart();
  showToast(`${prod.name} ditambahkan ke keranjang`, 'success');
  if (openDrawerAfter) {
    openCartDrawer();
  }
}

function updateCartQty(key, delta) {
  const idx = state.cart.findIndex((i) => i.key === key);
  if (idx === -1) return;
  state.cart[idx].qty += delta;
  if (state.cart[idx].qty <= 0) {
    state.cart.splice(idx, 1);
  }
  saveCart();
  renderCartDrawer();
}

function getCartTotal() {
  return state.cart.reduce((sum, item) => sum + item.price * item.qty, 0);
}

function openCartDrawer() {
  renderCartDrawer();
  openOverlay('cartOverlay');
}

function renderCartDrawer() {
  const body = document.getElementById('cartBody');
  const footer = document.getElementById('cartFooter');

  if (!state.cart.length) {
    body.innerHTML = `
      <div style="text-align:center;padding:60px 16px;color:var(--ink-muted);">
        <div style="font-size:40px;margin-bottom:10px;">🛒</div>
        <strong style="color:var(--ink-primary);display:block;margin-bottom:4px;">Keranjang masih kosong</strong>
        <p style="font-size:13px;margin:0 0 18px;">Yuk pilih menu Tahu Bumbu Kedai-Q favoritmu dulu!</p>
        <button type="button" class="btn btn-primary btn-pill btn-sm" data-close-modal="cartOverlay">Lihat Menu</button>
      </div>
    `;
    footer.innerHTML = '';
    return;
  }

  body.innerHTML = state.cart
    .map(
      (item) => `
        <div class="cart-item">
          <div class="cart-item-thumb no-crop-frame">
            <img src="${escapeHtml(safeUrl(item.image))}" alt="${escapeHtml(item.name)}">
          </div>
          <div class="cart-item-info">
            <h4 class="cart-item-title">${escapeHtml(item.name)}</h4>
            ${item.variant ? `<p class="cart-item-variant">Varian: ${escapeHtml(item.variant)}</p>` : ''}
            <div class="cart-item-bottom">
              <strong class="price-current tabular-nums" style="font-size:14.5px;">${formatRupiah(item.price * item.qty)}</strong>
              <div class="qty-stepper">
                <button type="button" data-cart-qty="${escapeHtml(item.key)}" data-delta="-1" aria-label="Kurangi">−</button>
                <span class="tabular-nums">${item.qty}</span>
                <button type="button" data-cart-qty="${escapeHtml(item.key)}" data-delta="1" aria-label="Tambah">+</button>
              </div>
            </div>
          </div>
        </div>
      `
    )
    .join('');

  const total = getCartTotal();
  footer.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
      <span style="font-size:14px;color:var(--ink-secondary);font-weight:600;">Total Belanja</span>
      <strong class="tabular-nums" style="font-size:20px;color:var(--brand-red);">${formatRupiah(total)}</strong>
    </div>
    <button type="button" class="btn btn-primary btn-pill btn-block" id="proceedCheckoutBtn">Lanjut ke Checkout →</button>
  `;
}

/* ==========================================================================
   3-STEP CHECKOUT & CONDITIONAL PAYMENT (BANK WITH LOGOS / QRIS -> WA)
   ========================================================================== */

function openCheckout() {
  if (!state.cart.length) {
    showToast('Keranjang masih kosong.', 'error');
    return;
  }
  closeOverlay('cartOverlay');
  state.checkout.step = 1;
  state.checkout.placedOrder = null;

  // Auto-fill from logged-in Google/Gmail customer profile if available
  if (state.customer) {
    if (!state.checkout.customerName) state.checkout.customerName = state.customer.full_name || '';
    if (!state.checkout.customerPhone) state.checkout.customerPhone = state.customer.phone || '';
    if (!state.checkout.customerAddress) state.checkout.customerAddress = state.customer.address || '';
  }

  if (hasActiveBanks()) {
    state.checkout.paymentMethod = 'bank';
    state.checkout.selectedBankId = state.banks[0].id;
  } else if (hasActiveQris()) {
    state.checkout.paymentMethod = 'qris';
    state.checkout.selectedBankId = '';
  } else {
    state.checkout.paymentMethod = 'wa_only';
    state.checkout.selectedBankId = '';
  }

  renderCheckout();
  openOverlay('checkoutOverlay');
}

function renderStepper(step) {
  const item = (n, label) => {
    const cls = step > n ? 'is-done' : step === n ? 'is-active' : '';
    return `
      <div class="stepper-item ${cls}">
        <span class="stepper-circle">${step > n ? '✓' : n}</span>
        <span>${label}</span>
      </div>
    `;
  };
  return `
    <div class="stepper">
      ${item(1, 'Data')}
      <span class="stepper-line"></span>
      ${item(2, 'Bayar')}
      <span class="stepper-line"></span>
      ${item(3, 'Konfirmasi WA')}
    </div>
  `;
}

function renderCheckout() {
  const wrap = document.getElementById('checkoutContent');
  const titleEl = document.getElementById('checkoutModalTitle');
  const total = getCartTotal();

  if (state.checkout.step === 1) {
    titleEl.textContent = 'Checkout — Data Pengiriman';
    wrap.innerHTML = `
      ${renderStepper(1)}
      ${
        !state.customer
          ? `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 12px;border-radius:12px;background:#FFF8F5;border:1px solid #FFD8C7;margin-bottom:14px;font-size:12.5px;">
              <span>Punya akun Google/Gmail? Masuk agar pesanan tersimpan.</span>
              <button type="button" class="btn btn-outline btn-sm btn-pill" data-open-account>Masuk</button>
            </div>`
          : `<div style="padding:8px 12px;border-radius:10px;background:var(--success-bg);color:#166534;font-size:12px;font-weight:700;margin-bottom:14px;">
              ✓ Login sebagai ${escapeHtml(state.customer.email)} — pesanan otomatis tersimpan ke akun Anda.
            </div>`
      }
      <form id="checkoutStep1Form">
        <div class="form-group">
          <label class="form-label" for="coName">Nama Lengkap *</label>
          <input class="form-input" id="coName" required placeholder="Contoh: Rina Kusuma" value="${escapeHtml(state.checkout.customerName)}">
        </div>
        <div class="form-group">
          <label class="form-label" for="coPhone">Nomor WhatsApp Aktif *</label>
          <input class="form-input" id="coPhone" type="tel" required placeholder="Contoh: 081234567890" value="${escapeHtml(state.checkout.customerPhone)}">
        </div>
        <div class="form-group">
          <label class="form-label" for="coAddress">Alamat Lengkap Pengiriman *</label>
          <textarea class="form-textarea" id="coAddress" required placeholder="Nama jalan, nomor rumah, RT/RW, kelurahan, kecamatan, kota, patokan...">${escapeHtml(state.checkout.customerAddress)}</textarea>
        </div>
        <div class="form-group">
          <label class="form-label" for="coNotes">Catatan Pesanan (Opsional)</label>
          <input class="form-input" id="coNotes" placeholder="Contoh: Bumbu dipisah, kirim sore" value="${escapeHtml(state.checkout.notes)}">
        </div>

        <div class="payment-instruction-card" style="margin-top:16px;">
          <div style="font-size:12.5px;font-weight:700;margin-bottom:6px;">Ringkasan (${state.cart.reduce((s, i) => s + i.qty, 0)} item)</div>
          ${state.cart
            .map(
              (i) =>
                `<div style="display:flex;justify-content:space-between;font-size:12.5px;margin-bottom:4px;color:var(--ink-secondary);">
                  <span>${escapeHtml(i.name)}${i.variant ? ` (${escapeHtml(i.variant)})` : ''} ×${i.qty}</span>
                  <strong class="tabular-nums">${formatRupiah(i.price * i.qty)}</strong>
                </div>`
            )
            .join('')}
          <div style="display:flex;justify-content:space-between;border-top:1px solid var(--border-subtle);padding-top:8px;margin-top:8px;font-size:15px;">
            <strong>Total Bayar</strong>
            <strong class="tabular-nums" style="color:var(--brand-red);">${formatRupiah(total)}</strong>
          </div>
        </div>

        <button type="submit" class="btn btn-primary btn-pill btn-block">Lanjut ke Pembayaran →</button>
      </form>
    `;
    return;
  }

  if (state.checkout.step === 2) {
    titleEl.textContent = 'Checkout — Metode Pembayaran';
    const banksAvailable = hasActiveBanks();
    const qrisAvailable = hasActiveQris();

    let paymentHtml = '';

    if (banksAvailable) {
      const selectedBank = state.checkout.paymentMethod === 'bank';
      paymentHtml += `
        <div class="pay-option-card ${selectedBank ? 'is-selected' : ''}" data-choose-pay="bank">
          <div class="pay-option-head">
            <label style="display:flex;align-items:center;gap:10px;cursor:pointer;font-weight:800;font-size:14.5px;">
              <input type="radio" name="payMethod" value="bank" ${selectedBank ? 'checked' : ''}>
              <span>Transfer Bank Manual</span>
            </label>
            <span style="font-size:11.5px;font-weight:700;color:var(--brand-orange);">${state.banks.length} Bank Tersedia</span>
          </div>
          ${
            selectedBank
              ? `<div class="bank-choice-list">
                  ${state.banks
                    .map((b) => {
                      const isSel = state.checkout.selectedBankId === b.id;
                      return `
                        <div class="bank-choice-item ${isSel ? 'is-selected' : ''}" data-choose-bank="${escapeHtml(b.id)}">
                          <input type="radio" name="bankAccount" value="${escapeHtml(b.id)}" ${isSel ? 'checked' : ''}>
                          <img class="bank-logo-img" src="${escapeHtml(getBankLogoPath(b.bank_code))}" alt="${escapeHtml(b.bank_name)}">
                          <div style="flex:1;min-width:0;">
                            <div style="font-size:13.5px;font-weight:800;">${escapeHtml(b.bank_name)}</div>
                            <div class="tabular-nums" style="font-size:12.5px;color:var(--ink-secondary);">${escapeHtml(b.account_number)} • a.n. ${escapeHtml(b.account_holder)}</div>
                          </div>
                        </div>
                      `;
                    })
                    .join('')}
                </div>`
              : ''
          }
        </div>
      `;
    }

    if (qrisAvailable) {
      const selectedQris = state.checkout.paymentMethod === 'qris';
      paymentHtml += `
        <div class="pay-option-card ${selectedQris ? 'is-selected' : ''}" data-choose-pay="qris">
          <div class="pay-option-head">
            <label style="display:flex;align-items:center;gap:10px;cursor:pointer;font-weight:800;font-size:14.5px;">
              <input type="radio" name="payMethod" value="qris" ${selectedQris ? 'checked' : ''}>
              <span>QRIS (Semua E-Wallet &amp; m-Banking)</span>
            </label>
            <span class="badge badge-discount" style="background:var(--brand-orange);">QRIS Aktif</span>
          </div>
          ${
            selectedQris
              ? `<p style="margin:10px 0 0;font-size:12.5px;color:var(--ink-muted);">Kode QRIS <strong>${escapeHtml(state.settings.qris_merchant_name || 'Kedai-Q')}</strong> akan langsung tampil di langkah berikutnya agar bisa Anda scan / unduh.</p>`
              : ''
          }
        </div>
      `;
    }

    if (!banksAvailable && !qrisAvailable) {
      paymentHtml = `
        <div class="payment-instruction-card" style="background:#FFF8F5;border-color:#FFD2BF;">
          <strong style="display:block;margin-bottom:6px;color:var(--brand-red);">Konfirmasi Pembayaran Langsung via WhatsApp</strong>
          <p style="margin:0;font-size:13px;color:var(--ink-secondary);">
            Klik <strong>Buat Pesanan</strong> di bawah, lalu lanjutkan ke WhatsApp resmi Kedai-Q (<strong>${escapeHtml(state.settings.whatsapp)}</strong>) untuk mendapatkan info pembayaran &amp; ongkir langsung dari admin.
          </p>
        </div>
      `;
    }

    wrap.innerHTML = `
      ${renderStepper(2)}
      <p style="margin:0 0 14px;font-size:13px;color:var(--ink-muted);">
        Tanpa payment gateway tambahan. Setelah klik <strong>Buat Pesanan</strong>, silakan bayar lalu konfirmasi ke WhatsApp kami.
      </p>
      ${paymentHtml}
      <div style="display:flex;justify-content:space-between;align-items:center;margin:16px 0;padding:12px 14px;background:var(--bg-card-subtle);border-radius:12px;">
        <span style="font-size:13.5px;font-weight:600;">Total Pembayaran</span>
        <strong class="tabular-nums" style="font-size:18px;color:var(--brand-red);">${formatRupiah(total)}</strong>
      </div>
      <div style="display:flex;gap:10px;">
        <button type="button" class="btn btn-outline btn-pill" id="checkoutBackBtn">← Kembali</button>
        <button type="button" class="btn btn-primary btn-pill" style="flex:1;" id="submitOrderBtn">Buat Pesanan</button>
      </div>
    `;
    return;
  }

  // STEP 3: PAYMENT INSTRUCTION & WHATSAPP CONFIRMATION
  const order = state.checkout.placedOrder;
  if (!order) return;
  titleEl.textContent = 'Instruksi Pembayaran';
  const waConfirmLink = buildOrderWaLink(state.settings.whatsapp, order);

  let detailPaymentHtml = '';
  if (order.payment_method === 'bank') {
    detailPaymentHtml = `
      <div class="payment-instruction-card">
        <div style="font-size:12.5px;font-weight:700;color:var(--ink-secondary);margin-bottom:10px;">Silakan transfer sesuai nominal ke rekening berikut:</div>
        <div class="bank-transfer-box">
          <div style="display:flex;align-items:center;gap:12px;">
            <img class="bank-logo-img" style="width:92px;height:36px;" src="${escapeHtml(getBankLogoPath(order.bank_code))}" alt="${escapeHtml(order.bank_name)}">
            <div>
              <div style="font-size:13px;font-weight:700;color:var(--ink-secondary);">${escapeHtml(order.bank_name)}</div>
              <div class="account-num-big tabular-nums">${escapeHtml(order.bank_account_number)}</div>
              <div style="font-size:12.5px;color:var(--ink-muted);">a.n. <strong>${escapeHtml(order.bank_account_holder)}</strong></div>
            </div>
          </div>
          <button type="button" class="btn btn-outline btn-sm btn-pill" data-copy-text="${escapeHtml(order.bank_account_number)}">Salin No. Rek</button>
        </div>
      </div>
    `;
  } else if (order.payment_method === 'qris' && state.settings.qris_image) {
    const qrisSrc = safeUrl(state.settings.qris_image);
    detailPaymentHtml = `
      <div class="qris-display-box" style="margin-bottom:16px;">
        <div style="font-size:13px;font-weight:800;margin-bottom:8px;">Scan QRIS — ${escapeHtml(state.settings.qris_merchant_name || 'Kedai-Q')}</div>
        <img src="${escapeHtml(qrisSrc)}" alt="QRIS Kedai-Q" class="qris-img-preview" data-open-lightbox="${escapeHtml(qrisSrc)}">
        <p style="margin:0 0 12px;font-size:12px;color:var(--ink-muted);">${escapeHtml(state.settings.qris_notes || '')}</p>
        <div style="display:flex;justify-content:center;gap:8px;flex-wrap:wrap;">
          <button type="button" class="btn btn-outline btn-sm btn-pill" data-open-lightbox="${escapeHtml(qrisSrc)}">Perbesar QRIS</button>
          <a href="${escapeHtml(qrisSrc)}" download="QRIS-Kedai-Q.png" class="btn btn-dark btn-sm btn-pill">Unduh QRIS</a>
        </div>
      </div>
    `;
  } else {
    detailPaymentHtml = `
      <div class="payment-instruction-card">
        <p style="margin:0;font-size:13px;color:var(--ink-secondary);">Klik tombol WhatsApp di bawah untuk langsung mengirim rincian pesanan Anda ke admin Kedai-Q dan mendapatkan instruksi pembayaran.</p>
      </div>
    `;
  }

  wrap.innerHTML = `
    ${renderStepper(3)}
    <div class="order-success-hero">
      <div class="success-check">
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>
      </div>
      <h3 style="margin:0 0 4px;font-size:20px;font-weight:800;">Pesanan Berhasil Dibuat!</h3>
      <p style="margin:0;font-size:13px;color:var(--ink-muted);">Kode Pesanan: <strong class="tabular-nums" style="color:var(--ink-primary);">${escapeHtml(order.order_code)}</strong></p>
      <div style="margin-top:10px;font-size:22px;font-weight:900;color:var(--brand-red);" class="tabular-nums">${formatRupiah(order.total_amount)}</div>
    </div>

    ${detailPaymentHtml}

    <a href="${escapeHtml(waConfirmLink)}" target="_blank" rel="noopener" class="btn btn-wa btn-pill btn-block" style="margin-bottom:10px;">
      Konfirmasi Pembayaran via WhatsApp (${escapeHtml(state.settings.whatsapp)})
    </a>
    <button type="button" class="btn btn-outline btn-pill btn-block" data-close-modal="checkoutOverlay">Selesai &amp; Kembali Belanja</button>
  `;
}

async function handlePlaceOrder() {
  const btn = document.getElementById('submitOrderBtn');
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Memproses pesanan...';
  }

  const method = state.checkout.paymentMethod || 'wa_only';
  const chosenBank =
    method === 'bank' ? state.banks.find((b) => b.id === state.checkout.selectedBankId) || state.banks[0] : null;

  const orderPayload = {
    user_id: state.customer?.id || null,
    order_code: generateOrderCode(),
    customer_name: state.checkout.customerName,
    customer_phone: state.checkout.customerPhone,
    customer_address: state.checkout.customerAddress,
    notes: state.checkout.notes,
    payment_method: chosenBank ? 'bank' : method === 'qris' && hasActiveQris() ? 'qris' : 'wa_only',
    bank_code: chosenBank ? chosenBank.bank_code : '',
    bank_name: chosenBank ? chosenBank.bank_name : '',
    bank_account_number: chosenBank ? chosenBank.account_number : '',
    bank_account_holder: chosenBank ? chosenBank.account_holder : '',
    items_json: state.cart.map((i) => ({
      product_id: i.productId,
      name: i.name,
      variant: i.variant,
      price: i.price,
      qty: i.qty,
      subtotal: i.price * i.qty,
    })),
    total_amount: getCartTotal(),
  };

  try {
    const saved = await createOrder(orderPayload);
    if (state.customer) {
      saveCustomerProfile({
        full_name: state.checkout.customerName,
        phone: state.checkout.customerPhone,
        address: state.checkout.customerAddress,
      }).then((updated) => {
        if (updated) {
          state.customer = updated;
          renderAccountHeaderSlot();
        }
      }).catch(() => {});
    }
    state.checkout.placedOrder = saved;
    state.checkout.step = 3;
    state.cart = [];
    saveCart();
    renderCheckout();
    showToast('Pesanan berhasil dicatat! Silakan konfirmasi via WA.', 'success');
  } catch (err) {
    console.error(err);
    showToast('Gagal menyimpan pesanan: ' + (err.message || 'Coba lagi'), 'error');
    if (btn) {
      btn.disabled = false;
      btn.textContent = 'Buat Pesanan';
    }
  }
}

/* ==========================================================================
   OVERLAYS & EVENT LISTENERS
   ========================================================================== */

function openOverlay(id) {
  const el = document.getElementById(id);
  if (el) {
    el.classList.add('is-open');
    document.body.style.overflow = 'hidden';
  }
}

function closeOverlay(id) {
  const el = document.getElementById(id);
  if (el) {
    el.classList.remove('is-open');
    if (!document.querySelector('.overlay.is-open')) {
      document.body.style.overflow = '';
    }
  }
}

function openLightbox(src) {
  const img = document.getElementById('lightboxImg');
  img.src = src;
  openOverlay('lightboxOverlay');
}

function bindGlobalEvents() {
  const syncSearch = (val) => {
    state.searchQuery = val;
    const dIn = document.getElementById('desktopSearchInput');
    const mIn = document.getElementById('mobileSearchInput');
    if (dIn && dIn.value !== val) dIn.value = val;
    if (mIn && mIn.value !== val) mIn.value = val;
    renderProducts();
  };

  document.getElementById('desktopSearchInput')?.addEventListener('input', (e) => syncSearch(e.target.value));
  document.getElementById('mobileSearchInput')?.addEventListener('input', (e) => {
    syncSearch(e.target.value);
    if (e.target.value.trim().length >= 2) {
      document.getElementById('katalog')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });

  ['desktopCartBtn', 'mobileCartBtn', 'mobileBottomCartBtn'].forEach((id) => {
    document.getElementById(id)?.addEventListener('click', openCartDrawer);
  });

  document.getElementById('resetCatLink')?.addEventListener('click', () => {
    state.activeCategory = 'all';
    renderCategories();
    renderFilterPills();
    renderProducts();
  });

  document.getElementById('lightboxCloseBtn')?.addEventListener('click', () => closeOverlay('lightboxOverlay'));

  document.querySelectorAll('.overlay').forEach((ov) => {
    ov.addEventListener('click', (e) => {
      if (e.target === ov) closeOverlay(ov.id);
    });
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      document.querySelectorAll('.overlay.is-open').forEach((ov) => closeOverlay(ov.id));
    }
  });

  document.addEventListener('click', async (e) => {
    const closeBtn = e.target.closest('[data-close-modal]');
    if (closeBtn) {
      closeOverlay(closeBtn.dataset.closeModal);
      return;
    }

    if (e.target.closest('[data-open-account]')) {
      e.preventDefault();
      closeOverlay('checkoutOverlay');
      openAccountModal();
      return;
    }

    const authTabBtn = e.target.closest('[data-auth-tab]');
    if (authTabBtn) {
      state.authTab = authTabBtn.dataset.authTab;
      renderAccountModal();
      return;
    }

    if (e.target.closest('#googleAuthBtn')) {
      try {
        if (state.mode === 'local') {
          const email = prompt('Simulasi Preview Lokal — Masukkan alamat Gmail Anda:', 'pelanggan@gmail.com');
          if (!email) return;
          const res = await signInWithGoogleCustomer(email, email.split('@')[0]);
          state.customer = res.user;
          renderAccountHeaderSlot();
          state.customerOrders = await getCustomerOrders();
          renderAccountModal();
          showToast('Berhasil masuk dengan Gmail (Mode Preview Lokal).', 'success');
        } else {
          await signInWithGoogleCustomer();
        }
      } catch (err) {
        showToast('Gagal login Google: ' + (err.message || 'Periksa konfigurasi Google Provider di Supabase'), 'error');
      }
      return;
    }

    if (e.target.closest('#customerLogoutBtn')) {
      await signOutCustomer();
      state.customer = null;
      state.customerOrders = [];
      renderAccountHeaderSlot();
      renderAccountModal();
      showToast('Berhasil keluar dari akun.', 'success');
      return;
    }

    const lightboxTrigger = e.target.closest('[data-open-lightbox]');
    if (lightboxTrigger) {
      openLightbox(lightboxTrigger.dataset.openLightbox);
      return;
    }

    const catTrigger = e.target.closest('[data-select-cat]');
    if (catTrigger) {
      state.activeCategory = catTrigger.dataset.selectCat;
      renderCategories();
      renderFilterPills();
      renderProducts();
      document.getElementById('katalog')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }

    const quickAdd = e.target.closest('[data-quick-add]');
    if (quickAdd) {
      addToCart(quickAdd.dataset.quickAdd, '', 1, false);
      return;
    }

    const openPdpTrigger = e.target.closest('[data-open-pdp]');
    if (openPdpTrigger) {
      openPdp(openPdpTrigger.dataset.openPdp);
      return;
    }

    const pdpImg = e.target.closest('[data-pdp-img]');
    if (pdpImg) {
      state.pdp.imageIndex = Number(pdpImg.dataset.pdpImg) || 0;
      renderPdp();
      return;
    }

    const pdpVar = e.target.closest('[data-pdp-variant]');
    if (pdpVar) {
      state.pdp.variant = pdpVar.dataset.pdpVariant;
      renderPdp();
      return;
    }

    const pdpQty = e.target.closest('[data-pdp-qty]');
    if (pdpQty) {
      state.pdp.qty = Math.max(1, state.pdp.qty + Number(pdpQty.dataset.pdpQty));
      renderPdp();
      return;
    }

    if (e.target.closest('#pdpAddCartBtn')) {
      addToCart(state.pdp.productId, state.pdp.variant, state.pdp.qty, true);
      closeOverlay('pdpOverlay');
      return;
    }

    if (e.target.closest('#pdpBuyNowBtn')) {
      addToCart(state.pdp.productId, state.pdp.variant, state.pdp.qty, false);
      closeOverlay('pdpOverlay');
      openCheckout();
      return;
    }

    const cartQty = e.target.closest('[data-cart-qty]');
    if (cartQty) {
      updateCartQty(cartQty.dataset.cartQty, Number(cartQty.dataset.delta));
      return;
    }

    if (e.target.closest('#proceedCheckoutBtn')) {
      openCheckout();
      return;
    }

    const payChoice = e.target.closest('[data-choose-pay]');
    if (payChoice) {
      state.checkout.paymentMethod = payChoice.dataset.choosePay;
      if (state.checkout.paymentMethod === 'bank' && !state.checkout.selectedBankId && state.banks[0]) {
        state.checkout.selectedBankId = state.banks[0].id;
      }
      renderCheckout();
      return;
    }

    const bankChoice = e.target.closest('[data-choose-bank]');
    if (bankChoice) {
      e.stopPropagation();
      state.checkout.paymentMethod = 'bank';
      state.checkout.selectedBankId = bankChoice.dataset.chooseBank;
      renderCheckout();
      return;
    }

    if (e.target.closest('#checkoutBackBtn')) {
      state.checkout.step = 1;
      renderCheckout();
      return;
    }

    if (e.target.closest('#submitOrderBtn')) {
      handlePlaceOrder();
      return;
    }

    const copyBtn = e.target.closest('[data-copy-text]');
    if (copyBtn) {
      const ok = await copyToClipboard(copyBtn.dataset.copyText);
      showToast(ok ? 'Nomor rekening berhasil disalin!' : 'Gagal menyalin nomor rekening.', ok ? 'success' : 'error');
      return;
    }
  });

  document.addEventListener('submit', async (e) => {
    if (e.target.id === 'checkoutStep1Form') {
      e.preventDefault();
      state.checkout.customerName = document.getElementById('coName').value.trim();
      state.checkout.customerPhone = document.getElementById('coPhone').value.trim();
      state.checkout.customerAddress = document.getElementById('coAddress').value.trim();
      state.checkout.notes = document.getElementById('coNotes').value.trim();

      if (state.checkout.customerName.length < 2 || state.checkout.customerPhone.length < 6) {
        showToast('Mohon lengkapi nama dan nomor WhatsApp dengan benar.', 'error');
        return;
      }
      state.checkout.step = 2;
      renderCheckout();
      return;
    }

    if (e.target.id === 'customerLoginForm') {
      e.preventDefault();
      try {
        const email = document.getElementById('custLoginEmail').value;
        const pass = document.getElementById('custLoginPass').value;
        state.customer = await signInCustomerWithEmail(email, pass);
        state.customerOrders = await getCustomerOrders();
        renderAccountHeaderSlot();
        renderAccountModal();
        showToast('Berhasil masuk!', 'success');
      } catch (err) {
        showToast(err.message || 'Gagal masuk.', 'error');
      }
      return;
    }

    if (e.target.id === 'customerSignupForm') {
      e.preventDefault();
      try {
        const res = await signUpCustomerWithEmail({
          full_name: document.getElementById('custRegName').value,
          email: document.getElementById('custRegEmail').value,
          phone: document.getElementById('custRegPhone').value,
          password: document.getElementById('custRegPass').value,
        });
        if (res.needsVerification) {
          showToast('Pendaftaran berhasil! Silakan cek inbox Gmail Anda untuk verifikasi.', 'success');
          state.authTab = 'login';
          renderAccountModal();
        } else {
          state.customer = res.user;
          state.customerOrders = await getCustomerOrders();
          renderAccountHeaderSlot();
          renderAccountModal();
          showToast('Akun Gmail berhasil dibuat!', 'success');
        }
      } catch (err) {
        showToast(err.message || 'Gagal mendaftar.', 'error');
      }
      return;
    }

    if (e.target.id === 'customerProfileForm') {
      e.preventDefault();
      try {
        state.customer = await saveCustomerProfile({
          full_name: document.getElementById('profName').value,
          phone: document.getElementById('profPhone').value,
          address: document.getElementById('profAddr').value,
        });
        renderAccountHeaderSlot();
        showToast('Profil pengiriman berhasil disimpan!', 'success');
      } catch (err) {
        showToast(err.message || 'Gagal menyimpan profil.', 'error');
      }
    }
  });
}

init();
