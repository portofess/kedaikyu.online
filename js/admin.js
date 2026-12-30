import {
  getBackendMode,
  getAdminSession,
  signInAdmin,
  updateAdminCredentials,
  signOutAdmin,
  getAdminBundle,
  saveStoreSettings,
  saveBankAccount,
  deleteBankAccount,
  saveProduct,
  deleteProduct,
  saveCategory,
  deleteCategory,
  saveTestimonial,
  deleteTestimonial,
  updateOrderStatus,
  deleteOrder,
  uploadImage,
  resetLocalPreviewData,
} from './db.js';
import { BANK_CATALOG, getBankMeta, getBankLogoPath } from './banks.js';
import {
  escapeHtml,
  formatRupiah,
  calcDiscountPercent,
  slugify,
  buildGeneralWaLink,
  formatDateTime,
  showToast,
  safeUrl,
} from './utils.js';

const state = {
  session: null,
  mode: getBackendMode(),
  activeTab: 'visual', // visual | payments | orders | settings
  visualPage: 'home',  // home | menu | bestsellers | how-to | contact
  data: null,
  // Inspector sidebar state: { kind, id? } | null
  // kind: 'logo' | 'text' | 'hero-image' | 'product' | 'category' | 'testimonial' | 'contact'
  inspector: null,
  draftImages: [],
  draftSingleImg: '',
  draftBanner: null,
  // Bank editor state
  bankForm: {
    id: null,
    bank_code: '',
    account_number: '',
    account_holder: '',
    is_active: true,
  },
};

const root = document.getElementById('adminRoot');

const BANNER_GRADIENT_PRESETS = [
  { key: 'black', label: 'Hitam', hex: '#111113', rgb: '17, 17, 19', defaultFont: '#FFFFFF' },
  { key: 'orange', label: 'Oranye', hex: '#F25C19', rgb: '242, 92, 25', defaultFont: '#FFFFFF' },
  { key: 'red', label: 'Merah', hex: '#D71920', rgb: '215, 25, 32', defaultFont: '#FFFFFF' },
  { key: 'white', label: 'Putih', hex: '#FFFFFF', rgb: '255, 255, 255', defaultFont: '#111111' },
];

const BANNER_FONT_PRESETS = [
  { hex: '#FFFFFF', label: 'Putih' },
  { hex: '#111111', label: 'Hitam' },
  { hex: '#F25C19', label: 'Oranye' },
  { hex: '#D71920', label: 'Merah' },
];

function getBannerGradientPreset(key = 'black') {
  return BANNER_GRADIENT_PRESETS.find((g) => g.key === key) || BANNER_GRADIENT_PRESETS[0];
}

function buildBannerGradientCss(key = 'black') {
  const g = getBannerGradientPreset(key);
  return `linear-gradient(90deg, rgba(${g.rgb}, 0.97) 0%, rgba(${g.rgb}, 0.90) 40%, rgba(${g.rgb}, 0.52) 64%, rgba(${g.rgb}, 0.06) 100%)`;
}

const BANNER_PRODUCT_THEMES = [
  { key: 'theme-cream', label: 'Merah-Oranye', bg: 'linear-gradient(135deg, #D71920 0%, #F25C19 100%)', text: '#FFFFFF' },
  { key: 'theme-rose', label: 'Rose Lembut', bg: 'linear-gradient(135deg, #FFF1EE 0%, #FFDCD7 100%)', text: '#111111' },
  { key: 'theme-warm', label: 'Krem Hangat', bg: 'linear-gradient(135deg, #FFF5EC 0%, #FFE2CC 100%)', text: '#111111' },
];

function getBannerProductTheme(key = 'theme-cream') {
  return BANNER_PRODUCT_THEMES.find((t) => t.key === key) || BANNER_PRODUCT_THEMES[0];
}

function buildDefaultBannerSlides() {
  const products = Array.isArray(state.data?.products) ? state.data.products : [];
  const picked = products.filter((p) => p.is_bestseller || p.is_new).slice(0, 5);
  const source = picked.length ? picked : products.slice(0, 5);
  return source.map((prod, idx) => {
    const disc = calcDiscountPercent(prod.price, prod.original_price);
    const badgeLabel = prod.is_bestseller ? 'MENU FAVORIT' : disc > 0 ? `HEMAT ${disc}%` : 'MENU BARU';
    return {
      id: `default-${prod.id}`,
      layout: 'product',
      theme: BANNER_PRODUCT_THEMES[idx % BANNER_PRODUCT_THEMES.length].key,
      product_id: prod.id,
      badge: badgeLabel,
      title: String(prod.name || '').replace(/\s*\([^)]*\)\s*$/, ''),
      subtitle: prod.short_desc || prod.description || '',
      price: Number(prod.price) || 0,
      image: safeUrl((prod.images_json || [])[0], 'assets/images/tahu-bumbu-original.jpg'),
      cta_text: 'Pesan Sekarang →',
      cta_link: 'menu.html',
    };
  });
}

function getBannerSlidesList() {
  const raw = Array.isArray(state.data?.settings?.banner_slides_json)
    ? state.data.settings.banner_slides_json.filter(Boolean)
    : [];
  if (raw.length > 0 && raw.every((s) => s.hidden)) return [];
  if (raw.length > 0) return raw.filter((s) => !s.hidden && (s.title || s.image));
  return buildDefaultBannerSlides();
}

function isBannerSlidesCleared() {
  const raw = Array.isArray(state.data?.settings?.banner_slides_json)
    ? state.data.settings.banner_slides_json.filter(Boolean)
    : [];
  return raw.length > 0 && raw.every((s) => s.hidden);
}

function persistBannerSlides(list) {
  const clean = list.filter((s) => s && !s.hidden);
  return saveStoreSettings({
    banner_slides_json: clean.length > 0 ? clean : [{ id: '__empty__', hidden: true }],
  });
}

function splitTwoToneTitle(rawTitle) {
  const text = String(rawTitle || 'Nikmati Tahu Bumbu Racikan Khas Kedai-Q').trim();
  if (text.includes('\n')) {
    const [top, ...rest] = text.split('\n');
    return [top.trim(), rest.join(' ').trim()];
  }
  if (text.includes('|')) {
    const [top, ...rest] = text.split('|');
    return [top.trim(), rest.join(' ').trim()];
  }
  const words = text.split(/\s+/);
  if (words.length <= 2) return [text, ''];
  const idx = Math.ceil(words.length / 2);
  return [words.slice(0, idx).join(' '), words.slice(idx).join(' ')];
}

async function init() {
  try {
    state.session = await getAdminSession();
    if (!state.session) {
      renderLogin();
      return;
    }
    await loadAndRender();
  } catch (err) {
    console.error(err);
    renderLogin(err.message);
  }
}

async function loadAndRender() {
  state.data = await getAdminBundle();
  state.mode = state.data.mode;
  const fav = document.getElementById('adminFavicon');
  if (fav && safeUrl(state.data.settings?.store_logo)) {
    fav.href = safeUrl(state.data.settings.store_logo);
  }
  renderShell();
}

/* ==========================================================================
   LOGIN SCREEN (USERNAME & PASSWORD)
   ========================================================================== */

function renderLogin(errorMsg = '') {
  root.innerHTML = `
    <div class="admin-login-wrap">
      <div class="admin-login-card">
        <div style="display:flex;align-items:center;gap:10px;margin-bottom:18px;">
          <span style="width:40px;height:40px;border-radius:12px;background:var(--brand-gradient);color:#fff;display:inline-flex;align-items:center;justify-content:center;font-weight:900;font-size:20px;">Q</span>
          <div>
            <div style="font-size:19px;font-weight:900;">Portal Admin Kedai-Q</div>
            <div style="font-size:12px;color:var(--ink-muted);">Akses khusus pengelola • /.admin</div>
          </div>
        </div>

        ${errorMsg ? `<div class="alert-banner" style="background:var(--danger-bg);border-color:#FCA5A5;color:var(--danger);margin-bottom:14px;">${escapeHtml(errorMsg)}</div>` : ''}

        <form id="adminLoginForm" autocomplete="off">
          <div class="form-group">
            <label class="form-label" for="loginIdentifier">Username atau Email Admin</label>
            <input class="form-input" id="loginIdentifier" type="text" required placeholder="Masukkan username admin" autocomplete="username">
          </div>
          <div class="form-group">
            <label class="form-label" for="loginPassword">Password</label>
            <input class="form-input" id="loginPassword" type="password" required placeholder="Masukkan password" autocomplete="current-password">
          </div>
          <button type="submit" class="btn btn-primary" style="width:100%;min-height:46px;margin-top:6px;">Masuk Admin Panel</button>
        </form>

        <div style="text-align:center;margin-top:16px;">
          <a href="index.html" style="font-size:13px;font-weight:700;color:var(--brand-orange);">← Kembali ke Halaman Toko</a>
        </div>
      </div>
    </div>
  `;

  document.getElementById('adminLoginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const identifier = document.getElementById('loginIdentifier').value;
    const password = document.getElementById('loginPassword').value;
    try {
      state.session = await signInAdmin(identifier, password);
      await loadAndRender();
    } catch (err) {
      renderLogin(err.message || 'Username atau password salah.');
    }
  });
}

/* ==========================================================================
   MAIN SHELL (STICKY ADMIN TOPBAR + VISUAL OR PANEL VIEW)
   ========================================================================== */

function renderShell() {
  const { settings, orders } = state.data;
  const logoSrc = safeUrl(settings.store_logo);

  root.innerHTML = `
    <div class="admin-shell">
      <header class="admin-topbar">
        <div class="admin-topbar-brand" style="flex-shrink:0;">
          ${
            logoSrc
              ? `<span style="background:#fff;border-radius:7px;padding:2px 6px;height:30px;display:inline-flex;align-items:center;"><img src="${escapeHtml(logoSrc)}" alt="Logo" style="height:24px;width:auto;object-fit:contain;"></span>`
              : `<span style="width:28px;height:28px;border-radius:7px;background:var(--brand-gradient);color:#fff;display:inline-flex;align-items:center;justify-content:center;font-weight:900;">Q</span>`
          }
          <span class="admin-mode-pill ${state.mode === 'supabase' ? 'is-live' : ''}">
            ${state.mode === 'supabase' ? 'Live' : 'Preview'}
          </span>
        </div>

        <nav class="admin-topbar-nav" aria-label="Mode Admin">
          <button type="button" class="admin-top-tab ${state.activeTab === 'visual' ? 'is-active' : ''}" data-tab="visual">✏️ Edit Visual</button>
          <button type="button" class="admin-top-tab ${state.activeTab === 'payments' ? 'is-active' : ''}" data-tab="payments">💳 Pembayaran</button>
          <button type="button" class="admin-top-tab ${state.activeTab === 'orders' ? 'is-active' : ''}" data-tab="orders">📦 Pesanan (${orders.length})</button>
          <button type="button" class="admin-top-tab ${state.activeTab === 'settings' ? 'is-active' : ''}" data-tab="settings">⚙️ Akun</button>
        </nav>

        <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">
          <button type="button" id="globalSaveBtn" class="btn btn-save btn-sm" title="Simpan semua perubahan">💾 Simpan</button>
          <a href="index.html" target="_blank" class="btn btn-outline btn-sm">Toko ↗</a>
          <button type="button" id="logoutBtn" class="btn btn-danger btn-sm">Keluar</button>
        </div>
      </header>

      <div id="adminBody"></div>
    </div>
  `;

  document.getElementById('globalSaveBtn').addEventListener('click', async () => {
    const saveBtn = document.getElementById('globalSaveBtn');
    // 1. If a visual inspector sidebar is open, trigger its save action directly
    if (state.activeTab === 'visual' && state.inspector) {
      const btnTrigger = document.getElementById('insLogoSaveBtn') || document.getElementById('insHeroSaveBtn');
      if (btnTrigger) {
        btnTrigger.click();
        return;
      }
      const activeForm =
        document.getElementById('insBannerForm') ||
        document.getElementById('insProdForm') ||
        document.getElementById('insCatForm') ||
        document.getElementById('insTestiForm') ||
        document.getElementById('insTextForm') ||
        document.getElementById('insContactForm');
      if (activeForm) {
        activeForm.requestSubmit();
        return;
      }
    }

    // 2. If on Pembayaran tab and a bank form with account number or QRIS form is open, submit it
    if (state.activeTab === 'payments') {
      const qrisForm = document.getElementById('qrisForm');
      const bankAccNum = document.getElementById('bankAccNum');
      if (bankAccNum && bankAccNum.value.trim()) {
        document.getElementById('bankForm')?.requestSubmit();
        return;
      }
      if (qrisForm) {
        qrisForm.requestSubmit();
        return;
      }
    }

    // 3. If on Akun tab, submit password form if current password is filled, otherwise save store profile
    if (state.activeTab === 'settings') {
      const curPass = document.getElementById('credCurPass');
      if (curPass && curPass.value) {
        document.getElementById('adminCredsForm')?.requestSubmit();
        return;
      }
      const profileForm = document.getElementById('storeProfileForm');
      if (profileForm) {
        profileForm.requestSubmit();
        return;
      }
    }

    // 4. Otherwise persist current store settings snapshot & confirm
    const prevText = saveBtn.textContent;
    saveBtn.disabled = true;
    saveBtn.textContent = 'Menyimpan...';
    try {
      const { id, updated_at, ...settingsPatch } = state.data.settings || {};
      await saveStoreSettings(settingsPatch);
      saveBtn.textContent = '✓ Tersimpan';
      showToast('Semua perubahan berhasil disimpan!', 'success');
      setTimeout(() => {
        if (document.getElementById('globalSaveBtn')) {
          saveBtn.disabled = false;
          saveBtn.textContent = prevText;
        }
      }, 1500);
    } catch (err) {
      showToast('Gagal menyimpan: ' + (err.message || 'Coba lagi'), 'error');
      saveBtn.disabled = false;
      saveBtn.textContent = prevText;
    }
  });

  document.getElementById('logoutBtn').addEventListener('click', async () => {
    await signOutAdmin();
    state.session = null;
    state.inspector = null;
    renderLogin();
  });

  document.querySelectorAll('[data-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.activeTab = btn.dataset.tab;
      state.draftSingleImg = '';
      state.draftBanner = null;
      if (state.activeTab !== 'visual') state.inspector = null;
      renderShell();
    });
  });

  const body = document.getElementById('adminBody');
  if (state.activeTab === 'visual') renderVisualEditor(body);
  else if (state.activeTab === 'payments') renderPaymentsPanel(body);
  else if (state.activeTab === 'orders') renderOrdersPanel(body);
  else if (state.activeTab === 'settings') renderSettingsPanel(body);
}

/* ==========================================================================
   VISUAL LIVE-PREVIEW EDITOR (IDENTIK DENGAN WEBSITE + PUSH SIDEBAR)
   ========================================================================== */

function isSelected(kind, id = '') {
  return Boolean(
    state.inspector &&
      state.inspector.kind === kind &&
      String(state.inspector.id || '') === String(id || '')
  );
}

function renderVisualEditor(host) {
  const { settings, categories, products, testimonials, bank_accounts } = state.data;
  const s = settings;
  const vp = state.visualPage || 'home';
  const logoSrc = safeUrl(s.store_logo);
  const heroSrc = safeUrl(s.hero_image, 'assets/images/hero-tahu-bumbu.jpg');
  const [lineTop, lineBottom] = splitTwoToneTitle(s.hero_title);
  const best = products.filter((p) => p.is_bestseller);
  const hasSidebar = Boolean(state.inspector);

  const navDefs = [
    ['home', 'Beranda'],
    ['menu', 'Produk'],
    ['bestsellers', 'Terlaris'],
    ['how-to', 'Cara Pesan'],
    ['contact', 'Kontak'],
  ];

  const renderCategoryCards = () => `
    ${categories
      .map((c) => {
        const img = safeUrl(c.image, 'assets/images/tahu-bumbu-original.jpg');
        const count = products.filter((p) => p.category_id === c.id).length;
        return `
          <button type="button" class="category-card ve-editable ${isSelected('category', c.id) ? 'is-selected' : ''}" data-edit-category="${escapeHtml(c.id)}">
            <span class="ve-tag">Edit / Hapus</span>
            <div class="category-card-img no-crop-frame"><img src="${escapeHtml(img)}" alt="${escapeHtml(c.name)}"></div>
            <div class="category-card-body">
              <span class="category-card-title">${escapeHtml(c.name)}</span>
              <span class="cat-count-pill tabular-nums">${count} produk</span>
            </div>
          </button>
        `;
      })
      .join('')}
    <button type="button" class="ve-add-tile ve-add-tile-sm" data-ve-add="category">
      <span class="ve-add-plus">+</span>
      <span>Tambah Kategori</span>
    </button>
  `;

  const renderProductCard = (p) => {
    const img = safeUrl((p.images_json || [])[0], 'assets/images/tahu-bumbu-original.jpg');
    const disc = calcDiscountPercent(p.price, p.original_price);
    const viaWeb = p.order_via_website !== false;
    const viaBlibli = Boolean(p.order_via_blibli && p.blibli_product_url);
    return `
      <article class="product-card ve-editable ${isSelected('product', p.id) ? 'is-selected' : ''}" data-edit-product="${escapeHtml(p.id)}">
        <span class="ve-tag">Edit / Hapus</span>
        <div class="product-card-media no-crop-frame">
          <div class="badge-stack">
            ${p.is_bestseller ? `<span class="badge badge-discount">TERLARIS</span>` : ''}
            ${!p.is_bestseller && p.is_new ? `<span class="badge badge-bestseller">BARU</span>` : ''}
            ${disc > 0 ? `<span class="badge" style="background:#FFF0EE;color:var(--brand-red);">-${disc}%</span>` : ''}
            ${p.is_active === false ? `<span class="badge badge-new">NONAKTIF</span>` : ''}
          </div>
          <img src="${escapeHtml(img)}" alt="${escapeHtml(p.name)}">
        </div>
        <h3 class="product-card-title">${escapeHtml(p.name)}</h3>
        <p class="product-card-sub">${escapeHtml(p.short_desc || p.description)}</p>
        <div class="product-card-footer">
          <div class="product-card-price-col">
            <span class="price-current tabular-nums">${formatRupiah(p.price)}</span>
            ${p.original_price && p.original_price > p.price ? `<span class="price-old tabular-nums" style="display:block;">${formatRupiah(p.original_price)}</span>` : ''}
          </div>
          <div class="product-card-actions">
            ${viaBlibli ? `<span class="btn-blibli-chip" aria-hidden="true">Blibli ↗</span>` : ''}
            ${viaWeb ? `<span class="add-circle-btn" aria-hidden="true">+</span>` : ''}
          </div>
        </div>
      </article>
    `;
  };

  const renderTestimonialsBand = () => `
    <section class="section">
      <div class="container">
        <div class="band-red">
          <div class="section-header">
            <div>
              <h2 class="section-title">Testimoni Pelanggan (${testimonials.length})</h2>
              <p class="section-sub">Klik ulasan untuk edit/hapus • klik + untuk tambah testimoni</p>
            </div>
          </div>
          <div class="testimonial-grid">
            ${testimonials
              .map(
                (t) => `
                  <article class="testimonial-card ve-editable ${isSelected('testimonial', t.id) ? 'is-selected' : ''}" data-edit-testimonial="${escapeHtml(t.id)}">
                    <span class="ve-tag">Edit / Hapus</span>
                    <div class="testimonial-stars">${'★'.repeat(Math.min(5, Math.max(1, Number(t.rating) || 5)))}</div>
                    <p class="testimonial-text">"${escapeHtml(t.comment)}"</p>
                    <div class="testimonial-author">
                      <strong>${escapeHtml(t.customer_name)}</strong>
                      <span class="testimonial-source">${escapeHtml(t.source || 'Pelanggan')}</span>
                    </div>
                  </article>
                `
              )
              .join('')}
            <button type="button" class="ve-add-tile ve-add-tile-sm" data-ve-add="testimonial">
              <span class="ve-add-plus">+</span>
              <span>Tambah Testimoni</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  `;

  let pageBodyHtml = '';

  if (vp === 'home') {
    pageBodyHtml = `
      <section class="hero-section" style="display:block;">
        <div class="container hero-grid">
          <div>
            <span class="hero-eyebrow ve-editable ${isSelected('text', 'hero_eyebrow') ? 'is-selected' : ''}" data-edit-text="hero_eyebrow" data-edit-label="Label Kecil Atas Hero">
              <span class="ve-tag">Edit Teks</span>
              ${escapeHtml(s.hero_eyebrow)}
            </span>
            <h1 class="hero-title ve-editable ${isSelected('text', 'hero_title') ? 'is-selected' : ''}" data-edit-text="hero_title" data-edit-label="Judul Utama Hero (pisahkan baris dengan Enter atau | untuk hitam & oranye)">
              <span class="ve-tag">Edit Judul</span>
              <span class="hero-line-top">${escapeHtml(lineTop)}</span>
              ${lineBottom ? `<span class="hero-line-bottom">${escapeHtml(lineBottom)}</span>` : ''}
            </h1>
            <p class="hero-subtitle ve-editable ${isSelected('text', 'hero_subtitle') ? 'is-selected' : ''}" data-edit-text="hero_subtitle" data-edit-label="Subjudul Hero">
              <span class="ve-tag">Edit Teks</span>
              ${escapeHtml(s.hero_subtitle)}
            </p>
            <div class="hero-cta-row">
              <button type="button" class="btn btn-primary btn-pill" data-ve-page="menu">Pesan Sekarang →</button>
              <button type="button" class="btn btn-outline btn-pill" data-ve-page="bestsellers">Menu Terlaris</button>
            </div>
          </div>
          <div class="hero-visual-stage">
            <div class="hero-arch" aria-hidden="true"></div>
            <div class="hero-main-card ve-editable ${isSelected('hero-image') ? 'is-selected' : ''}" data-open-inspector="hero-image">
              <span class="ve-tag">Ganti Foto Hero</span>
              <div class="no-crop-frame"><img src="${escapeHtml(heroSrc)}" alt="Hero Tahu Bumbu"></div>
            </div>
            ${products
              .slice(0, 3)
              .map((p, idx) => {
                const pos = ['pos-tl', 'pos-tr', 'pos-br'][idx] || '';
                const img = safeUrl((p.images_json || [])[0], 'assets/images/tahu-bumbu-original.jpg');
                return `
                  <button type="button" class="hero-float-card ${pos} ve-editable ${isSelected('product', p.id) ? 'is-selected' : ''}" data-edit-product="${escapeHtml(p.id)}">
                    <span class="ve-tag">Edit</span>
                    <div class="hero-float-thumb no-crop-frame"><img src="${escapeHtml(img)}" alt="${escapeHtml(p.name)}"></div>
                    <div class="hero-float-name">${escapeHtml(p.name)}</div>
                    <div class="hero-float-price tabular-nums">${formatRupiah(p.price)}</div>
                  </button>
                `;
              })
              .join('')}
          </div>
        </div>
      </section>

      <section class="section" style="padding-top:16px;">
        <div class="container">
          <div class="band-red">
            <div class="section-header">
              <div>
                <h2 class="section-title">Kategori Produk (${categories.length})</h2>
                <p class="section-sub">Klik kartu kategori untuk edit/hapus • klik + untuk tambah kategori</p>
              </div>
            </div>
            <div class="category-grid">${renderCategoryCards()}</div>
          </div>
        </div>
      </section>

      <section class="section" style="padding-top:16px;">
        <div class="container">
          <div class="section-header">
            <div>
              <h2 class="section-title">Produk <span style="color:var(--brand-orange);">Kedai-Q</span> Pilihan (Baris Merah)</h2>
              <p class="section-sub">4 produk pertama otomatis tampil merah di Beranda • klik produk untuk edit</p>
            </div>
            <button type="button" class="section-link" style="background:none;border:none;" data-ve-page="menu">Kelola Semua Produk →</button>
          </div>
          <div class="product-grid product-grid-red">
            ${products.slice(0, 4).map(renderProductCard).join('')}
          </div>
        </div>
      </section>

      <section class="section" style="padding-top:12px;">
        <div class="container">
          <div class="band-red band-red-warm">
            <div class="section-header">
              <div>
                <h2 class="section-title">Produk Terlaris (${best.length})</h2>
                <p class="section-sub">Otomatis terisi dari produk yang dicentang "Terlaris"</p>
              </div>
              <button type="button" class="section-link" style="cursor:pointer;" data-ve-page="bestsellers">Buka Halaman Terlaris →</button>
            </div>
            <div class="bestseller-grid">
              ${best
                .slice(0, 3)
                .map((p) => {
                  const img = safeUrl((p.images_json || [])[0], 'assets/images/tahu-bumbu-original.jpg');
                  return `
                    <article class="bestseller-card ve-editable ${isSelected('product', p.id) ? 'is-selected' : ''}" data-edit-product="${escapeHtml(p.id)}">
                      <span class="ve-tag">Edit</span>
                      <div class="bestseller-media no-crop-frame"><img src="${escapeHtml(img)}" alt="${escapeHtml(p.name)}"></div>
                      <div class="bestseller-body">
                        <h3>${escapeHtml(p.name)}</h3>
                        <span class="price-current tabular-nums">${formatRupiah(p.price)}</span>
                        <p class="bestseller-desc">${escapeHtml(p.short_desc || p.description)}</p>
                      </div>
                    </article>
                  `;
                })
                .join('')}
            </div>
          </div>
        </div>
      </section>

      ${renderTestimonialsBand()}
    `;
  } else if (vp === 'menu') {
    const activeBanners = getBannerSlidesList();
    const bannersCleared = isBannerSlidesCleared();
    pageBodyHtml = `
      <section class="page-intro">
        <div class="container">
          <span class="page-intro-eyebrow">EDIT HALAMAN PRODUK</span>
          <h1>Kelola Banner, Kategori &amp; <span>Daftar Produk</span></h1>
          <p>Klik banner, kategori bulat, atau kartu produk untuk edit/upload foto/hapus. Klik tombol <strong>+</strong> untuk menambah item baru — web otomatis memanjang.</p>
        </div>
      </section>

      <section class="section" style="padding:18px 0 8px;">
        <div class="container">
          <div class="panel-card" style="margin-bottom:0;">
            <div class="section-header" style="margin-bottom:14px;">
              <div>
                <h2 class="section-title" style="font-size:18px;">Banner Slideshow Aktif (${activeBanners.length})</h2>
                <p class="section-sub">${
                  bannersCleared
                    ? 'Semua banner sedang dihapus sehingga slideshow disembunyikan di halaman Produk.'
                    : 'Semua banner yang tampil di toko (default maupun custom) ditampilkan di sini. Klik banner untuk edit atau tekan Hapus jika tidak terpakai lagi.'
                }</p>
              </div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                ${bannersCleared ? `<button type="button" class="btn btn-outline btn-sm" id="restoreDefaultBannersBtn">↺ Tampilkan Default</button>` : ''}
                <button type="button" class="btn btn-primary btn-sm" data-ve-add="banner">+ Tambah Banner</button>
              </div>
            </div>
            <div class="ve-banner-list">
              ${activeBanners
                .map((sl, idx) => {
                  const sid = sl.id || String(idx);
                  const cleanTitle = String(sl.title || 'Tanpa Judul').replace(/\|/g, ' ').replace(/\n/g, ' ');
                  if (sl.layout === 'product') {
                    const th = getBannerProductTheme(sl.theme);
                    const pImg = safeUrl(sl.image, 'assets/images/tahu-bumbu-original.jpg');
                    const isDark = th.key === 'theme-cream';
                    return `
                      <div class="ve-banner-card-wrap">
                        <button type="button" class="ve-banner-preview ve-banner-is-product ve-editable ${isSelected('banner', sid) ? 'is-selected' : ''}" style="background:${th.bg};color:${th.text};" data-edit-banner="${escapeHtml(sid)}">
                          <span class="ve-tag">Edit Banner</span>
                          <span class="ve-banner-text" style="color:${th.text};max-width:62%;">
                            ${sl.badge ? `<span class="ve-banner-badge">${escapeHtml(sl.badge)}</span>` : ''}
                            <strong>${escapeHtml(cleanTitle)}</strong>
                            <small style="${isDark ? 'color:rgba(255,255,255,0.9);' : 'color:#52525B;'}">${escapeHtml(th.label)}${sl.price ? ` • ${escapeHtml(formatRupiah(sl.price))}` : ''}</small>
                          </span>
                          <span class="ve-banner-prod-thumb"><img src="${escapeHtml(pImg)}" alt="${escapeHtml(cleanTitle)}"></span>
                        </button>
                        <button type="button" class="ve-banner-del-btn" data-quick-del-banner="${escapeHtml(sid)}" title="Hapus banner ini">× Hapus</button>
                      </div>
                    `;
                  }
                  const grad = getBannerGradientPreset(sl.gradient_color || 'black');
                  const bgImg = safeUrl(sl.image, '');
                  const fontCol = sl.text_color || grad.defaultFont;
                  return `
                    <div class="ve-banner-card-wrap">
                      <button type="button" class="ve-banner-preview ve-editable ${isSelected('banner', sid) ? 'is-selected' : ''}" style="background-color:${grad.hex};" data-edit-banner="${escapeHtml(sid)}">
                        <span class="ve-tag">Edit Banner</span>
                        ${bgImg ? `<img class="ve-banner-bg" src="${escapeHtml(bgImg)}" alt="${escapeHtml(cleanTitle)}">` : ''}
                        <span class="ve-banner-grad" style="background:${buildBannerGradientCss(sl.gradient_color || 'black')};"></span>
                        <span class="ve-banner-text" style="color:${escapeHtml(fontCol)};">
                          ${sl.badge ? `<span class="ve-banner-badge">${escapeHtml(sl.badge)}</span>` : ''}
                          <strong>${escapeHtml(cleanTitle)}</strong>
                          <small>Gradasi ${escapeHtml(grad.label)} • ${escapeHtml(sl.subtitle || 'Banner Custom')}</small>
                        </span>
                      </button>
                      <button type="button" class="ve-banner-del-btn" data-quick-del-banner="${escapeHtml(sid)}" title="Hapus banner ini">× Hapus</button>
                    </div>
                  `;
                })
                .join('')}
              <button type="button" class="ve-add-tile ve-add-tile-sm" data-ve-add="banner" style="min-height:118px;">
                <span class="ve-add-plus" style="width:40px;height:40px;font-size:22px;">+</span>
                <span>Tambah Banner Custom</span>
                <span style="font-size:11.5px;font-weight:500;color:var(--ink-muted);text-align:center;">Upload gambar belakang + gradasi kiri ke kanan</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      <section class="section" style="padding:18px 0 8px;">
        <div class="container">
          <div class="band-red circle-cat-band">
            <div class="circle-cat-head">
              <h2>Kategori Produk (${categories.length})</h2>
              <span>Klik kategori untuk edit / hapus</span>
            </div>
            <div class="circle-cat-row" style="align-items:flex-start;">
              ${categories
                .map((c) => {
                  const img = safeUrl(c.image, 'assets/images/tahu-bumbu-original.jpg');
                  return `
                    <button type="button" class="circle-cat-item ve-editable ${isSelected('category', c.id) ? 'is-selected' : ''}" data-edit-category="${escapeHtml(c.id)}">
                      <span class="ve-tag">Edit</span>
                      <span class="circle-cat-ring"><img src="${escapeHtml(img)}" alt="${escapeHtml(c.name)}"></span>
                      <span class="circle-cat-label">${escapeHtml(c.name)}</span>
                    </button>
                  `;
                })
                .join('')}
              <button type="button" class="circle-cat-item" data-ve-add="category">
                <span class="circle-cat-ring" style="background:rgba(255,255,255,0.22);border:2px dashed #FFF;color:#FFF;font-size:28px;font-weight:500;">+</span>
                <span class="circle-cat-label" style="color:#FFF;">Tambah</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      <section class="section">
        <div class="container">
          <div class="section-header">
            <div>
              <h2 class="section-title">Daftar <span style="color:var(--brand-red);">Produk</span> (${products.length})</h2>
              <p class="section-sub">Semua kartu di halaman Produk tampil putih bersih • klik kartu untuk edit / hapus</p>
            </div>
          </div>
          <div class="product-grid product-grid-white">
            ${products.map(renderProductCard).join('')}
            <button type="button" class="ve-add-tile" data-ve-add="product">
              <span class="ve-add-plus">+</span>
              <span>Tambah Produk Baru</span>
              <span style="font-size:11.5px;font-weight:500;color:var(--ink-muted);text-align:center;">Upload foto, harga, varian &amp; deskripsi</span>
            </button>
          </div>
        </div>
      </section>
    `;
  } else if (vp === 'bestsellers') {
    pageBodyHtml = `
      <section class="page-intro">
        <div class="container">
          <span class="page-intro-eyebrow">EDIT HALAMAN TERLARIS</span>
          <h1>Produk Terlaris <span>Kedai-Q</span></h1>
          <p>Klik kartu untuk mengedit atau menonaktifkan centang "Terlaris". Klik tombol <strong>+</strong> untuk menambah produk terlaris baru.</p>
        </div>
      </section>

      <section class="section">
        <div class="container">
          <div class="band-red">
            <div class="section-header">
              <div>
                <h2 class="section-title">Daftar Produk Terlaris (${best.length})</h2>
                <p class="section-sub">Produk yang dicentang "Terlaris" otomatis muncul di halaman ini</p>
              </div>
            </div>
            <div class="bestseller-grid">
              ${best
                .map((p) => {
                  const img = safeUrl((p.images_json || [])[0], 'assets/images/tahu-bumbu-original.jpg');
                  return `
                    <article class="bestseller-card ve-editable ${isSelected('product', p.id) ? 'is-selected' : ''}" data-edit-product="${escapeHtml(p.id)}">
                      <span class="ve-tag">Edit / Hapus</span>
                      <div class="bestseller-media no-crop-frame"><img src="${escapeHtml(img)}" alt="${escapeHtml(p.name)}"></div>
                      <div class="bestseller-body">
                        <h3>${escapeHtml(p.name)}</h3>
                        <span class="price-current tabular-nums">${formatRupiah(p.price)}</span>
                        <p class="bestseller-desc">${escapeHtml(p.short_desc || p.description)}</p>
                      </div>
                    </article>
                  `;
                })
                .join('')}
              <button type="button" class="ve-add-tile ve-add-tile-sm" data-ve-add="product-best" style="background:rgba(255,255,255,0.92);">
                <span class="ve-add-plus">+</span>
                <span>Tambah Produk Terlaris</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      ${renderTestimonialsBand()}
    `;
  } else if (vp === 'how-to') {
    const activeBanks = bank_accounts.filter((b) => b.is_active);
    const qrisOn = Boolean(s.qris_active && s.qris_image);
    pageBodyHtml = `
      <section class="page-intro">
        <div class="container">
          <span class="page-intro-eyebrow">EDIT HALAMAN CARA PESAN</span>
          <h1>Cara Pesan di <span>Kedai-Q</span></h1>
          <p>Metode pembayaran yang tampil di halaman Cara Pesan &amp; Checkout otomatis mengikuti pengaturan di tab <strong>Pembayaran</strong>.</p>
        </div>
      </section>

      <section class="section">
        <div class="container">
          <div class="band-red">
            <div class="section-header">
              <div>
                <h2 class="section-title">4 Langkah Pemesanan</h2>
                <p class="section-sub">Pembeli diarahkan untuk konfirmasi pembayaran ke WhatsApp <strong>${escapeHtml(s.whatsapp)}</strong></p>
              </div>
              <button type="button" class="section-link" style="cursor:pointer;" data-open-inspector="contact">Edit Nomor WA →</button>
            </div>
            <div class="steps-grid">
              <div class="step-card"><span class="step-num">1</span><h3>Pilih Produk &amp; Varian</h3><p>Pilih menu, tentukan varian dan jumlah, lalu tambah ke keranjang.</p></div>
              <div class="step-card"><span class="step-num">2</span><h3>Isi Data Pengiriman</h3><p>Isi nama lengkap, nomor WA aktif, dan alamat tujuan.</p></div>
              <div class="step-card"><span class="step-num">3</span><h3>Bayar Transfer / QRIS</h3><p>Pilih rekening bank berlogo atau scan QRIS yang sudah diaktifkan.</p></div>
              <div class="step-card"><span class="step-num">4</span><h3>Konfirmasi via WA</h3><p>Kirim rincian order &amp; bukti bayar langsung ke WA admin.</p></div>
            </div>
          </div>
        </div>
      </section>

      <section class="section" style="padding-top:12px;">
        <div class="container">
          <div class="panel-card" style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:16px;">
            <div>
              <h2 class="panel-title">Status Metode Pembayaran Aktif</h2>
              <p class="panel-sub" style="margin:0;">Bank Aktif: <strong>${activeBanks.length} rekening</strong> • QRIS: <strong>${qrisOn ? 'Aktif & Tampil' : 'Belum Aktif / Belum Upload'}</strong></p>
            </div>
            <button type="button" class="btn btn-primary btn-pill" data-jump-tab="payments">Atur Bank &amp; QRIS →</button>
          </div>
        </div>
      </section>
    `;
  } else if (vp === 'contact') {
    pageBodyHtml = `
      <section class="page-intro">
        <div class="container">
          <span class="page-intro-eyebrow">EDIT HALAMAN KONTAK</span>
          <h1>Kontak <span>Kedai-Q</span></h1>
          <p>Klik kotak informasi toko di bawah untuk mengedit nomor WhatsApp, email, jam buka, alamat, dan deskripsi toko.</p>
        </div>
      </section>

      <section class="section">
        <div class="container contact-grid">
          <div class="contact-card ve-editable ${isSelected('contact') ? 'is-selected' : ''}" data-open-inspector="contact">
            <span class="ve-tag">Edit Kontak</span>
            <h2 class="section-title" style="font-size:20px;margin-bottom:8px;">Informasi Resmi Toko</h2>
            <p class="section-sub ve-editable ${isSelected('text', 'description') ? 'is-selected' : ''}" data-edit-text="description" data-edit-label="Deskripsi Tentang Kedai-Q" style="margin-bottom:14px;">
              ${escapeHtml(s.description)}
            </p>
            <div class="contact-info-row"><div><div style="font-size:12px;color:var(--ink-muted);">WhatsApp</div><strong style="font-size:16px;">${escapeHtml(s.whatsapp)}</strong></div></div>
            <div class="contact-info-row"><div><div style="font-size:12px;color:var(--ink-muted);">Email</div><strong>${escapeHtml(s.email)}</strong></div></div>
            <div class="contact-info-row"><div><div style="font-size:12px;color:var(--ink-muted);">Jam Operasional</div><strong>${escapeHtml(s.hours || '')}</strong></div></div>
            <div class="contact-info-row"><div><div style="font-size:12px;color:var(--ink-muted);">Alamat / Area Pengiriman</div><strong>${escapeHtml(s.address || '')}</strong></div></div>
          </div>

          <div class="contact-card" style="background:#FFF8F5;border-color:#FFD2BF;">
            <h2 class="section-title" style="font-size:20px;margin-bottom:8px;">Edit Deskripsi Tentang Toko</h2>
            <p class="section-sub" style="margin-bottom:14px;">Teks ini tampil di halaman Kontak dan Footer semua halaman.</p>
            <button type="button" class="btn btn-primary btn-pill" data-edit-text="description" data-edit-label="Deskripsi Tentang Kedai-Q">Edit Deskripsi Toko</button>
            <button type="button" class="btn btn-outline btn-pill" style="margin-left:8px;" data-open-inspector="contact">Edit Kontak &amp; WA</button>
          </div>
        </div>
      </section>

      ${renderTestimonialsBand()}
    `;
  }

  host.innerHTML = `
    <div class="visual-workspace ${hasSidebar ? 'has-sidebar' : ''}" id="visualWorkspace" style="background:transparent;">
      <div class="page-bg-shapes" aria-hidden="true">
        <span class="bg-shape bg-shape-1"></span>
        <span class="bg-shape bg-shape-2"></span>
        <span class="bg-shape bg-shape-3"></span>
        <span class="bg-shape bg-shape-4"></span>
        <span class="bg-shape bg-shape-5"></span>
        <span class="bg-shape bg-shape-6"></span>
      </div>
      <div class="visual-hint-bar">
        <span>✏️ <strong>Edit Visual (${escapeHtml(navDefs.find(([k]) => k === vp)?.[1] || 'Beranda')}):</strong> Klik menu di bawah untuk pindah halaman, lalu klik teks/foto/kartu untuk edit di panel kanan.</span>
        ${state.mode === 'local' ? `<button type="button" class="btn btn-outline btn-sm" id="resetLocalBtn">Reset Demo</button>` : ''}
      </div>

      <!-- ANNOUNCEMENT BAR -->
      <div class="announcement-bar ve-editable ${isSelected('text', 'announcement_text') ? 'is-selected' : ''}" data-edit-text="announcement_text" data-edit-label="Teks Bar Pengumuman Atas">
        <span class="ve-tag">Edit Teks</span>
        <span class="announcement-dot"></span>
        <span>${escapeHtml(s.announcement_text)}</span>
      </div>

      <!-- INTERACTIVE HEADER (ALL 5 MENUS SWITCHABLE IN EDIT MODE) -->
      <header class="desktop-header" style="display:block;">
        <div class="container desktop-header-inner">
          <div class="brand-logo ve-editable ${isSelected('logo') ? 'is-selected' : ''}" data-open-inspector="logo" title="Klik untuk ganti logo">
            <span class="ve-tag">Ganti Logo</span>
            <span class="brand-mark ${logoSrc ? 'has-logo' : ''}">
              ${logoSrc ? `<img src="${escapeHtml(logoSrc)}" alt="Logo">` : escapeHtml((s.store_name || 'Q').charAt(0).toUpperCase())}
            </span>
          </div>
          <nav class="desktop-nav" aria-label="Pilih halaman untuk diedit">
            ${navDefs
              .map(
                ([key, label]) =>
                  `<button type="button" class="ve-nav-switch ${vp === key ? 'is-active' : ''}" data-ve-page="${key}">${label}</button>`
              )
              .join('')}
          </nav>
          <div class="header-actions">
            <span class="btn btn-primary btn-sm btn-pill ve-editable ${isSelected('contact') ? 'is-selected' : ''}" data-open-inspector="contact">
              <span class="ve-tag">Edit WA</span>
              Chat WA
            </span>
          </div>
        </div>
        <!-- Mobile Page Switcher Pills inside Visual Editor -->
        <div class="ve-mobile-page-bar">
          ${navDefs
            .map(
              ([key, label]) =>
                `<button type="button" class="ve-mobile-pill ${vp === key ? 'is-active' : ''}" data-ve-page="${key}">${label}</button>`
            )
            .join('')}
        </div>
      </header>

      ${pageBodyHtml}

      <!-- FOOTER (CLICKABLE DESCRIPTION & CONTACT) -->
      <footer class="site-footer" style="margin-top:0;">
        <div class="container">
          <div class="footer-grid">
            <div>
              <div class="brand-logo footer-brand ve-editable ${isSelected('logo') ? 'is-selected' : ''}" data-open-inspector="logo" style="display:inline-flex;">
                <span class="ve-tag">Ganti Logo</span>
                <span class="brand-mark ${logoSrc ? 'has-logo' : ''}">
                  ${logoSrc ? `<img src="${escapeHtml(logoSrc)}" alt="Logo">` : 'Q'}
                </span>
              </div>
              <p class="footer-desc ve-editable ${isSelected('text', 'description') ? 'is-selected' : ''}" data-edit-text="description" data-edit-label="Deskripsi Tentang Kedai-Q">
                <span class="ve-tag">Edit Teks</span>
                ${escapeHtml(s.description)}
              </p>
            </div>
            <div class="ve-editable ${isSelected('contact') ? 'is-selected' : ''}" data-open-inspector="contact">
              <span class="ve-tag">Edit Kontak</span>
              <h3 class="footer-heading">Kontak &amp; Toko</h3>
              <ul class="footer-list">
                <li>WhatsApp: <strong style="color:#fff;">${escapeHtml(s.whatsapp)}</strong></li>
                <li>Email: ${escapeHtml(s.email)}</li>
                <li>${escapeHtml(s.hours || '')}</li>
                <li>${escapeHtml(s.address || '')}</li>
              </ul>
            </div>
            <div>
              <h3 class="footer-heading">Pembayaran &amp; Info</h3>
              <p style="font-size:13px;color:#A1A1AA;margin:0 0 10px;">Atur rekening bank berlogo &amp; QRIS melalui tab <strong>Pembayaran</strong> di bar atas.</p>
              <button type="button" class="btn btn-primary btn-sm btn-pill" data-jump-tab="payments">Buka Pembayaran</button>
            </div>
          </div>
        </div>
      </footer>
    </div>

    <div class="ve-backdrop ${hasSidebar ? 'is-open' : ''}" id="veBackdrop"></div>
    <aside class="ve-sidebar ${hasSidebar ? 'is-open' : ''}" id="veSidebar" aria-label="Panel Editor">
      ${hasSidebar ? renderInspectorContent() : ''}
    </aside>
  `;

  bindVisualEditorEvents();
}

function renderInspectorContent() {
  const ins = state.inspector;
  const s = state.data.settings;
  if (!ins) return '';

  const head = (title) => `
    <div class="ve-sidebar-head">
      <h3>${escapeHtml(title)}</h3>
      <button type="button" class="btn btn-outline btn-sm" id="veCloseBtn" aria-label="Tutup panel">×</button>
    </div>
  `;

  if (ins.kind === 'banner') {
    const db = state.draftBanner || {
      id: null,
      badge: 'PROMO SPESIAL',
      title: 'Tahu Bumbu|Racikan Khas Kedai-Q',
      subtitle: 'Pesan segar setiap hari dengan bumbu rempah pilihan.',
      cta_text: 'Pesan Sekarang →',
      cta_link: 'menu.html',
      image: '',
      gradient_color: 'black',
      text_color: '#FFFFFF',
    };
    const grad = getBannerGradientPreset(db.gradient_color);
    const prodTheme = getBannerProductTheme(db.theme || 'theme-cream');
    const bgImg = safeUrl(db.image, '');
    const [pt1, pt2] = splitTwoToneTitle(db.title || 'Judul Banner');
    const previewHtml =
      db.layout === 'product'
        ? `<div class="ve-banner-mini-stage" id="ibPreviewStage" style="background:${prodTheme.bg};justify-content:space-between;gap:10px;">
            <div class="ve-banner-mini-content" id="ibPreviewText" style="color:${prodTheme.text};max-width:62%;">
              ${db.badge ? `<span class="ve-banner-badge">${escapeHtml(db.badge)}</span>` : ''}
              <strong id="ibPrevTitle">${escapeHtml(pt1)}${pt2 ? ` <span style="opacity:.9">${escapeHtml(pt2)}</span>` : ''}</strong>
              <small id="ibPrevSub">${escapeHtml(db.subtitle || '')}</small>
            </div>
            <span class="ve-banner-prod-thumb"><img src="${escapeHtml(bgImg || 'assets/images/tahu-bumbu-original.jpg')}" alt="Preview Banner"></span>
          </div>`
        : `<div class="ve-banner-mini-stage" id="ibPreviewStage" style="background-color:${grad.hex};">
            ${bgImg ? `<img class="ve-banner-bg" src="${escapeHtml(bgImg)}" alt="Preview Banner">` : ''}
            <span class="ve-banner-grad" id="ibPreviewGrad" style="background:${buildBannerGradientCss(db.gradient_color)};"></span>
            <div class="ve-banner-mini-content" id="ibPreviewText" style="color:${escapeHtml(db.text_color || grad.defaultFont)};">
              ${db.badge ? `<span class="ve-banner-badge">${escapeHtml(db.badge)}</span>` : ''}
              <strong id="ibPrevTitle">${escapeHtml(pt1)}${pt2 ? ` <span style="opacity:.9">${escapeHtml(pt2)}</span>` : ''}</strong>
              <small id="ibPrevSub">${escapeHtml(db.subtitle || '')}</small>
            </div>
          </div>`;
    return `
      ${head(db.id ? 'Edit Banner Slideshow' : 'Tambah Banner Slideshow')}
      <form id="insBannerForm" style="display:contents;">
        <div class="ve-sidebar-body">
          ${previewHtml}

          <div class="form-group">
            <label class="form-label" for="ibFile">Upload Gambar Latar Banner (Tanpa Crop)</label>
            <input class="form-input" id="ibFile" type="file" accept="image/*">
            <div style="display:flex;gap:6px;margin-top:6px;">
              <input class="form-input" id="ibImageUrl" type="url" value="${escapeHtml(db.image && !db.image.startsWith('data:') ? db.image : '')}" placeholder="Atau URL gambar https://...">
              ${db.image ? `<button type="button" class="btn btn-danger btn-sm" id="ibClearImgBtn">Hapus Foto</button>` : ''}
            </div>
            <p style="font-size:11.5px;color:var(--ink-muted);margin:5px 0 0;">Rasio ideal mendekati banner lebar (mis. 16:5 / 1200×380 px). Gambar tetap utuh di belakang gradasi.</p>
          </div>

          <div class="form-group">
            <label class="form-label">Tipe Tampilan Banner</label>
            <div class="ve-chip-grid" style="grid-template-columns:1fr 1fr;">
              <button type="button" class="ve-swatch-btn ${db.layout !== 'product' ? 'is-active' : ''}" data-ib-layout="custom">Latar + Gradasi</button>
              <button type="button" class="ve-swatch-btn ${db.layout === 'product' ? 'is-active' : ''}" data-ib-layout="product">Foto Kanan (Default)</button>
            </div>
          </div>

          ${
            db.layout === 'product'
              ? `<div class="form-group">
                  <label class="form-label">Tema Warna Banner</label>
                  <div class="ve-chip-grid" style="grid-template-columns:repeat(3,1fr);">
                    ${BANNER_PRODUCT_THEMES.map(
                      (t) => `<button type="button" class="ve-swatch-btn ${(db.theme || 'theme-cream') === t.key ? 'is-active' : ''}" data-ib-theme="${t.key}">${escapeHtml(t.label)}</button>`
                    ).join('')}
                  </div>
                </div>`
              : `<div class="form-group">
                  <label class="form-label">Warna Gradasi (Kiri → Kanan)</label>
                  <div class="ve-chip-grid">
                    ${BANNER_GRADIENT_PRESETS.map(
                      (g) => `
                        <button type="button" class="ve-swatch-btn ${db.gradient_color === g.key ? 'is-active' : ''}" data-ib-grad="${g.key}">
                          <span class="ve-swatch-dot" style="background:${g.hex};${g.key === 'white' ? 'border:1px solid #D4D4D8;' : ''}"></span>
                          ${escapeHtml(g.label)}
                        </button>
                      `
                    ).join('')}
                  </div>
                </div>

                <div class="form-group">
                  <label class="form-label">Warna Font Teks</label>
                  <div class="ve-chip-grid" style="margin-bottom:8px;">
                    ${BANNER_FONT_PRESETS.map(
                      (f) => `
                        <button type="button" class="ve-swatch-btn ${(db.text_color || '').toLowerCase() === f.hex.toLowerCase() ? 'is-active' : ''}" data-ib-font="${f.hex}">
                          <span class="ve-swatch-dot" style="background:${f.hex};${f.hex === '#FFFFFF' ? 'border:1px solid #D4D4D8;' : ''}"></span>
                          ${escapeHtml(f.label)}
                        </button>
                      `
                    ).join('')}
                  </div>
                  <div style="display:flex;align-items:center;gap:8px;">
                    <input id="ibFontColor" type="color" value="${escapeHtml(/^#[0-9a-fA-F]{6}$/.test(db.text_color || '') ? db.text_color : grad.defaultFont)}" style="width:42px;height:36px;padding:2px;border-radius:8px;border:1px solid var(--border-input);background:#fff;cursor:pointer;">
                    <span style="font-size:12px;color:var(--ink-muted);">Atau pilih warna font custom</span>
                  </div>
                </div>`
          }

          <div class="form-group"><label class="form-label" for="ibBadge">Label Badge Kecil</label><input class="form-input" id="ibBadge" value="${escapeHtml(db.badge || '')}" placeholder="Contoh: PROMO SPESIAL"></div>
          <div class="form-group"><label class="form-label" for="ibTitle">Judul Banner * (gunakan | untuk baris ke-2)</label><input class="form-input" id="ibTitle" required value="${escapeHtml(db.title || '')}" placeholder="Contoh: Tahu Bumbu|Racikan Khas Kedai-Q"></div>
          <div class="form-group"><label class="form-label" for="ibSubtitle">Subjudul / Deskripsi</label><textarea class="form-textarea" id="ibSubtitle" style="min-height:78px;" placeholder="Deskripsi singkat promo...">${escapeHtml(db.subtitle || '')}</textarea></div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <div class="form-group"><label class="form-label" for="ibCtaText">Teks Tombol</label><input class="form-input" id="ibCtaText" value="${escapeHtml(db.cta_text || 'Pesan Sekarang →')}"></div>
            <div class="form-group"><label class="form-label" for="ibCtaLink">Link Tombol</label><input class="form-input" id="ibCtaLink" value="${escapeHtml(db.cta_link || 'menu.html')}" placeholder="menu.html"></div>
          </div>
        </div>
        <div class="ve-sidebar-foot">
          <button type="submit" class="btn btn-primary" style="flex:1;">${db.id ? 'Simpan Banner' : '+ Tambah Banner'}</button>
          ${db.id ? `<button type="button" class="btn btn-danger" id="insBannerDelBtn">Hapus</button>` : ''}
        </div>
      </form>
    `;
  }

  if (ins.kind === 'logo') {
    const cur = safeUrl(state.draftSingleImg || s.store_logo);
    return `
      ${head('Edit Logo Toko')}
      <div class="ve-sidebar-body">
        <div class="qris-upload-preview">
          ${cur ? `<img src="${escapeHtml(cur)}" alt="Logo Toko" style="max-width:200px;">` : `<div style="font-size:13px;color:var(--ink-muted);">Belum ada logo custom</div>`}
        </div>
        <div class="form-group">
          <label class="form-label" for="insLogoFile">Upload Logo Baru (Tanpa Crop)</label>
          <input class="form-input" id="insLogoFile" type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml">
        </div>
        <p style="font-size:12px;color:var(--ink-muted);margin:0;">Logo otomatis berubah di Header Desktop, Header Mobile, Footer, dan Favicon toko.</p>
      </div>
      <div class="ve-sidebar-foot">
        <button type="button" class="btn btn-primary" style="flex:1;" id="insLogoSaveBtn">Simpan Logo</button>
        ${s.store_logo ? `<button type="button" class="btn btn-danger" id="insLogoDelBtn">Hapus</button>` : ''}
      </div>
    `;
  }

  if (ins.kind === 'hero-image') {
    const cur = safeUrl(state.draftSingleImg || s.hero_image, 'assets/images/hero-tahu-bumbu.jpg');
    return `
      ${head('Ganti Foto Utama Hero')}
      <div class="ve-sidebar-body">
        <div class="qris-upload-preview">
          <img src="${escapeHtml(cur)}" alt="Hero" style="max-width:220px;">
        </div>
        <div class="form-group">
          <label class="form-label" for="insHeroFile">Upload Foto Baru (Tanpa Crop)</label>
          <input class="form-input" id="insHeroFile" type="file" accept="image/*">
        </div>
        <div class="form-group">
          <label class="form-label" for="insHeroUrl">Atau Tempel URL Gambar</label>
          <input class="form-input" id="insHeroUrl" type="url" value="${escapeHtml(state.draftSingleImg || '')}" placeholder="https://...">
        </div>
      </div>
      <div class="ve-sidebar-foot">
        <button type="button" class="btn btn-primary" style="flex:1;" id="insHeroSaveBtn">Simpan Foto Hero</button>
      </div>
    `;
  }

  if (ins.kind === 'text') {
    const val = s[ins.field] || '';
    const multiline = ['hero_title', 'hero_subtitle', 'description', 'announcement_text'].includes(ins.field);
    return `
      ${head(ins.label || 'Edit Teks')}
      <form id="insTextForm" style="display:contents;">
        <div class="ve-sidebar-body">
          <div class="form-group">
            <label class="form-label" for="insTextVal">Isi Teks</label>
            ${
              multiline
                ? `<textarea class="form-textarea" id="insTextVal" style="min-height:130px;">${escapeHtml(val)}</textarea>`
                : `<input class="form-input" id="insTextVal" value="${escapeHtml(val)}">`
            }
          </div>
          ${ins.field === 'hero_title' ? `<p style="font-size:12px;color:var(--ink-muted);">Tips: Pisahkan baris 1 (Hitam) &amp; baris 2 (Oranye) dengan tanda <code>|</code> atau Enter.</p>` : ''}
        </div>
        <div class="ve-sidebar-foot">
          <button type="submit" class="btn btn-primary" style="flex:1;">Simpan Perubahan</button>
        </div>
      </form>
    `;
  }

  if (ins.kind === 'contact') {
    return `
      ${head('Edit Kontak & Info Toko')}
      <form id="insContactForm" style="display:contents;">
        <div class="ve-sidebar-body">
          <div class="form-group"><label class="form-label" for="icName">Nama Brand</label><input class="form-input" id="icName" value="${escapeHtml(s.store_name)}"></div>
          <div class="form-group"><label class="form-label" for="icWa">Nomor WhatsApp</label><input class="form-input" id="icWa" value="${escapeHtml(s.whatsapp)}"></div>
          <div class="form-group"><label class="form-label" for="icEmail">Email</label><input class="form-input" id="icEmail" type="email" value="${escapeHtml(s.email)}"></div>
          <div class="form-group"><label class="form-label" for="icHours">Jam Operasional</label><input class="form-input" id="icHours" value="${escapeHtml(s.hours || '')}"></div>
          <div class="form-group"><label class="form-label" for="icAddr">Alamat / Area Pengiriman</label><input class="form-input" id="icAddr" value="${escapeHtml(s.address || '')}"></div>
          <div class="form-group"><label class="form-label" for="icExt">Link Toko Marketplace (Opsional)</label><input class="form-input" id="icExt" value="${escapeHtml(s.blibli_url || '')}" placeholder="https://..."></div>
        </div>
        <div class="ve-sidebar-foot">
          <button type="submit" class="btn btn-primary" style="flex:1;">Simpan Kontak</button>
        </div>
      </form>
    `;
  }

  if (ins.kind === 'category') {
    const c = ins.id ? state.data.categories.find((x) => x.id === ins.id) : null;
    const imgPrev = safeUrl(state.draftSingleImg || c?.image, 'assets/images/tahu-bumbu-original.jpg');
    return `
      ${head(c ? 'Edit Kategori' : 'Tambah Kategori Baru')}
      <form id="insCatForm" style="display:contents;">
        <div class="ve-sidebar-body">
          <div class="qris-upload-preview" style="padding:12px;">
            <img src="${escapeHtml(imgPrev)}" alt="Preview Kategori" style="max-width:140px;">
          </div>
          <div class="form-group">
            <label class="form-label" for="icatFile">Upload Gambar Kategori (Tanpa Crop)</label>
            <input class="form-input" id="icatFile" type="file" accept="image/*">
          </div>
          <div class="form-group">
            <label class="form-label" for="icatName">Nama Kategori *</label>
            <input class="form-input" id="icatName" required value="${escapeHtml(c?.name || '')}" placeholder="Contoh: Paket Spesial">
          </div>
        </div>
        <div class="ve-sidebar-foot">
          <button type="submit" class="btn btn-primary" style="flex:1;">${c ? 'Simpan Kategori' : '+ Tambah Kategori'}</button>
          ${c ? `<button type="button" class="btn btn-danger" id="insCatDelBtn">Hapus</button>` : ''}
        </div>
      </form>
    `;
  }

  if (ins.kind === 'testimonial') {
    const t = ins.id ? state.data.testimonials.find((x) => x.id === ins.id) : null;
    return `
      ${head(t ? 'Edit Testimoni' : 'Tambah Testimoni Baru')}
      <form id="insTestiForm" style="display:contents;">
        <div class="ve-sidebar-body">
          <div class="form-group"><label class="form-label" for="itName">Nama Pelanggan *</label><input class="form-input" id="itName" required value="${escapeHtml(t?.customer_name || '')}" placeholder="Contoh: Rina Kusuma"></div>
          <div class="form-group">
            <label class="form-label" for="itRating">Rating (1–5)</label>
            <select class="form-select" id="itRating">
              ${[5, 4, 3, 2, 1].map((r) => `<option value="${r}" ${(Number(t?.rating) || 5) === r ? 'selected' : ''}>${'★'.repeat(r)} (${r}/5)</option>`).join('')}
            </select>
          </div>
          <div class="form-group"><label class="form-label" for="itSource">Sumber</label><input class="form-input" id="itSource" value="${escapeHtml(t?.source || 'WhatsApp')}" placeholder="WhatsApp / Pelanggan"></div>
          <div class="form-group"><label class="form-label" for="itComment">Komentar *</label><textarea class="form-textarea" id="itComment" required placeholder="Tulis ulasan pelanggan...">${escapeHtml(t?.comment || '')}</textarea></div>
        </div>
        <div class="ve-sidebar-foot">
          <button type="submit" class="btn btn-primary" style="flex:1;">${t ? 'Simpan Testimoni' : '+ Tambah Testimoni'}</button>
          ${t ? `<button type="button" class="btn btn-danger" id="insTestiDelBtn">Hapus</button>` : ''}
        </div>
      </form>
    `;
  }

  if (ins.kind === 'product') {
    const p = ins.id ? state.data.products.find((x) => x.id === ins.id) : null;
    return `
      ${head(p ? 'Edit Menu Produk' : 'Tambah Menu Produk Baru')}
      <form id="insProdForm" style="display:contents;">
        <div class="ve-sidebar-body">
          <div class="form-group">
            <label class="form-label">Foto Produk (Zero-Crop)</label>
            <input class="form-input" id="ipFile" type="file" accept="image/*" multiple>
            <div style="display:flex;gap:6px;margin-top:6px;">
              <input class="form-input" id="ipUrlInput" type="url" placeholder="Atau URL gambar https://...">
              <button type="button" class="btn btn-outline btn-sm" id="ipAddUrlBtn">+</button>
            </div>
            <div class="prod-img-strip" id="ipImgStrip"></div>
          </div>
          <div class="form-group"><label class="form-label" for="ipName">Nama Produk *</label><input class="form-input" id="ipName" required value="${escapeHtml(p?.name || '')}" placeholder="Contoh: Tahu Bumbu Spesial"></div>
          <div class="form-group">
            <label class="form-label" for="ipCat">Kategori</label>
            <select class="form-select" id="ipCat">
              <option value="">-- Tanpa Kategori --</option>
              ${state.data.categories.map((c) => `<option value="${escapeHtml(c.id)}" ${p?.category_id === c.id ? 'selected' : ''}>${escapeHtml(c.name)}</option>`).join('')}
            </select>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <div class="form-group"><label class="form-label" for="ipPrice">Harga (Rp) *</label><input class="form-input tabular-nums" id="ipPrice" type="number" min="0" required value="${p?.price ?? ''}"></div>
            <div class="form-group"><label class="form-label" for="ipOrig">Harga Coret</label><input class="form-input tabular-nums" id="ipOrig" type="number" min="0" value="${p?.original_price ?? ''}"></div>
          </div>
          <div class="form-group"><label class="form-label" for="ipVariants">Varian (koma)</label><input class="form-input" id="ipVariants" value="${escapeHtml((p?.variants_json || []).join(', '))}" placeholder="Original, Pedas"></div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <div class="form-group"><label class="form-label" for="ipStock">Stok</label><input class="form-input tabular-nums" id="ipStock" type="number" min="0" value="${p?.stock ?? 50}"></div>
            <div class="form-group"><label class="form-label" for="ipWeight">Berat (gr)</label><input class="form-input tabular-nums" id="ipWeight" type="number" min="0" value="${p?.weight_gram ?? 350}"></div>
          </div>
          <div class="form-group"><label class="form-label" for="ipShort">Ringkasan Singkat</label><input class="form-input" id="ipShort" value="${escapeHtml(p?.short_desc || '')}" placeholder="1–2 kalimat menarik..."></div>
          <div class="form-group"><label class="form-label" for="ipDesc">Deskripsi Lengkap</label><textarea class="form-textarea" id="ipDesc" style="min-height:110px;">${escapeHtml(p?.description || '')}</textarea></div>
          <div class="order-channel-box">
            <div class="form-label" style="margin-bottom:6px;">Metode Order Produk * <span style="font-weight:500;color:var(--ink-muted);">(wajib centang minimal 1)</span></div>
            <label class="order-channel-check">
              <input type="checkbox" id="ipOrderWeb" ${p ? (p.order_via_website !== false ? 'checked' : '') : 'checked'}>
              <span>Order via Website (Transfer Bank / QRIS) — tombol <strong>+</strong></span>
            </label>
            <label class="order-channel-check">
              <input type="checkbox" id="ipOrderBlibli" ${p?.order_via_blibli ? 'checked' : ''}>
              <span>Order via Blibli — tombol <strong>Blibli ↗</strong></span>
            </label>
            <div id="ipBlibliUrlWrap" style="margin-top:8px;display:${p?.order_via_blibli ? 'block' : 'none'};">
              <label class="form-label" for="ipBlibliUrl" style="font-size:12px;">Link Produk Blibli *</label>
              <input class="form-input" id="ipBlibliUrl" type="url" value="${escapeHtml(p?.blibli_product_url || '')}" placeholder="https://www.blibli.com/p/...">
            </div>
            <div id="ipOrderRuleMsg" class="order-channel-error" role="alert"></div>
          </div>
          <div style="display:flex;gap:12px;flex-wrap:wrap;font-size:12.5px;font-weight:700;">
            <label><input type="checkbox" id="ipBest" ${p ? (p.is_bestseller ? 'checked' : '') : (ins.defaultBest ? 'checked' : '')}> Terlaris</label>
            <label><input type="checkbox" id="ipNew" ${p ? (p.is_new ? 'checked' : '') : 'checked'}> Baru</label>
            <label><input type="checkbox" id="ipActive" ${p ? (p.is_active !== false ? 'checked' : '') : 'checked'}> Tampil</label>
          </div>
        </div>
        <div class="ve-sidebar-foot">
          <button type="submit" class="btn btn-primary" style="flex:1;">${p ? 'Simpan Produk' : '+ Tambah Produk'}</button>
          ${p ? `<button type="button" class="btn btn-danger" id="insProdDelBtn">Hapus</button>` : ''}
        </div>
      </form>
    `;
  }
  return '';
}

function openInspector(ins) {
  state.inspector = ins;
  state.draftSingleImg = '';
  if (ins.kind === 'product') {
    const p = ins.id ? state.data.products.find((x) => x.id === ins.id) : null;
    state.draftImages = p && Array.isArray(p.images_json) ? [...p.images_json] : [];
  } else {
    state.draftImages = [];
  }
  if (ins.kind === 'banner') {
    const list = getBannerSlidesList();
    const existing = ins.id !== null && ins.id !== undefined
      ? list.find((sl, idx) => String(sl.id || idx) === String(ins.id))
      : null;
    state.draftBanner = existing
      ? { ...existing, id: existing.id || String(ins.id) }
      : {
          id: null,
          badge: 'PROMO SPESIAL',
          title: 'Tahu Bumbu|Racikan Khas Kedai-Q',
          subtitle: 'Pesan segar setiap hari dengan bumbu rempah pilihan.',
          cta_text: 'Pesan Sekarang →',
          cta_link: 'menu.html',
          image: '',
          gradient_color: 'black',
          text_color: '#FFFFFF',
        };
  } else {
    state.draftBanner = null;
  }
  renderShell();
}

function closeInspector() {
  state.inspector = null;
  renderShell();
}

function bindVisualEditorEvents() {
  document.getElementById('resetLocalBtn')?.addEventListener('click', async () => {
    if (!confirm('Reset data preview lokal kembali ke awal?')) return;
    resetLocalPreviewData();
    state.inspector = null;
    await loadAndRender();
    showToast('Data preview lokal direset.', 'success');
  });

  document.querySelectorAll('[data-jump-tab]').forEach((b) => {
    b.addEventListener('click', () => {
      state.activeTab = b.dataset.jumpTab;
      state.inspector = null;
      renderShell();
    });
  });

  document.querySelectorAll('[data-open-inspector]').forEach((el) => {
    el.addEventListener('click', () => openInspector({ kind: el.dataset.openInspector }));
  });

  document.querySelectorAll('[data-ve-page]').forEach((b) => {
    b.addEventListener('click', () => {
      state.visualPage = b.dataset.vePage;
      state.inspector = null;
      renderShell();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });

  document.querySelectorAll('[data-ve-add]').forEach((b) => {
    b.addEventListener('click', () => {
      const type = b.dataset.veAdd;
      if (type === 'banner') openInspector({ kind: 'banner', id: null });
      else if (type === 'category') openInspector({ kind: 'category', id: null });
      else if (type === 'testimonial') openInspector({ kind: 'testimonial', id: null });
      else if (type === 'product-best') openInspector({ kind: 'product', id: null, defaultBest: true });
      else openInspector({ kind: 'product', id: null });
    });
  });

  document.querySelectorAll('[data-edit-banner]').forEach((el) => {
    el.addEventListener('click', () => openInspector({ kind: 'banner', id: el.dataset.editBanner }));
  });

  document.querySelectorAll('[data-quick-del-banner]').forEach((btn) => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const targetId = btn.dataset.quickDelBanner;
      if (!confirm('Hapus banner ini dari slideshow halaman Produk?')) return;
      const list = getBannerSlidesList().filter((sl, idx) => String(sl.id || idx) !== String(targetId));
      try {
        await persistBannerSlides(list);
        if (state.inspector?.kind === 'banner' && String(state.inspector.id) === String(targetId)) {
          state.inspector = null;
          state.draftBanner = null;
        }
        await loadAndRender();
        showToast('Banner berhasil dihapus.', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });

  document.getElementById('restoreDefaultBannersBtn')?.addEventListener('click', async () => {
    try {
      await saveStoreSettings({ banner_slides_json: [] });
      await loadAndRender();
      showToast('Banner default ditampilkan kembali.', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  document.querySelectorAll('[data-edit-text]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      openInspector({ kind: 'text', field: el.dataset.editText, label: el.dataset.editLabel });
    });
  });

  document.querySelectorAll('[data-edit-category]').forEach((el) => {
    el.addEventListener('click', () => openInspector({ kind: 'category', id: el.dataset.editCategory }));
  });

  document.querySelectorAll('[data-edit-product]').forEach((el) => {
    el.addEventListener('click', () => openInspector({ kind: 'product', id: el.dataset.editProduct }));
  });

  document.querySelectorAll('[data-edit-testimonial]').forEach((el) => {
    el.addEventListener('click', () => openInspector({ kind: 'testimonial', id: el.dataset.editTestimonial }));
  });

  document.getElementById('veAddCategoryBtn')?.addEventListener('click', () => openInspector({ kind: 'category', id: null }));
  document.getElementById('veAddProductBtn')?.addEventListener('click', () => openInspector({ kind: 'product', id: null }));
  document.getElementById('veAddTestiBtn')?.addEventListener('click', () => openInspector({ kind: 'testimonial', id: null }));

  document.getElementById('veCloseBtn')?.addEventListener('click', closeInspector);
  document.getElementById('veBackdrop')?.addEventListener('click', closeInspector);

  // Bind active inspector form events
  const ins = state.inspector;
  if (!ins) return;

  if (ins.kind === 'banner' && state.draftBanner) {
    const syncBannerDraft = () => {
      state.draftBanner.badge = document.getElementById('ibBadge')?.value.trim() || '';
      state.draftBanner.title = document.getElementById('ibTitle')?.value.trim() || '';
      state.draftBanner.subtitle = document.getElementById('ibSubtitle')?.value.trim() || '';
      state.draftBanner.cta_text = document.getElementById('ibCtaText')?.value.trim() || 'Pesan Sekarang →';
      state.draftBanner.cta_link = document.getElementById('ibCtaLink')?.value.trim() || 'menu.html';
      const typedUrl = document.getElementById('ibImageUrl')?.value.trim();
      if (typedUrl) state.draftBanner.image = typedUrl;
      state.draftBanner.text_color = document.getElementById('ibFontColor')?.value || state.draftBanner.text_color;
    };

    const updateMiniPreviewText = () => {
      const prevTitle = document.getElementById('ibPrevTitle');
      const prevSub = document.getElementById('ibPrevSub');
      const prevText = document.getElementById('ibPreviewText');
      if (prevTitle) {
        const [t1, t2] = splitTwoToneTitle(document.getElementById('ibTitle')?.value || 'Judul Banner');
        prevTitle.innerHTML = `${escapeHtml(t1)}${t2 ? ` <span style="opacity:.9">${escapeHtml(t2)}</span>` : ''}`;
      }
      if (prevSub) prevSub.textContent = document.getElementById('ibSubtitle')?.value || '';
      if (prevText) prevText.style.color = document.getElementById('ibFontColor')?.value || '#FFFFFF';
    };

    document.getElementById('ibFile')?.addEventListener('change', async (e) => {
      const f = e.target.files[0];
      if (!f) return;
      syncBannerDraft();
      try {
        state.draftBanner.image = await uploadImage(f, 'banners');
        renderShell();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    document.getElementById('ibImageUrl')?.addEventListener('change', (e) => {
      syncBannerDraft();
      state.draftBanner.image = e.target.value.trim();
      renderShell();
    });

    document.getElementById('ibClearImgBtn')?.addEventListener('click', () => {
      syncBannerDraft();
      state.draftBanner.image = '';
      renderShell();
    });

    document.querySelectorAll('[data-ib-layout]').forEach((btn) => {
      btn.addEventListener('click', () => {
        syncBannerDraft();
        state.draftBanner.layout = btn.dataset.ibLayout;
        if (state.draftBanner.layout === 'product' && !state.draftBanner.theme) {
          state.draftBanner.theme = 'theme-cream';
        }
        renderShell();
      });
    });

    document.querySelectorAll('[data-ib-theme]').forEach((btn) => {
      btn.addEventListener('click', () => {
        syncBannerDraft();
        state.draftBanner.theme = btn.dataset.ibTheme;
        renderShell();
      });
    });

    document.querySelectorAll('[data-ib-grad]').forEach((btn) => {
      btn.addEventListener('click', () => {
        syncBannerDraft();
        const key = btn.dataset.ibGrad;
        const preset = getBannerGradientPreset(key);
        state.draftBanner.gradient_color = key;
        if (key === 'white' && ['#ffffff', '#fff'].includes((state.draftBanner.text_color || '').toLowerCase())) {
          state.draftBanner.text_color = '#111111';
        } else if (key !== 'white' && ['#111111', '#000000', '#111'].includes((state.draftBanner.text_color || '').toLowerCase())) {
          state.draftBanner.text_color = preset.defaultFont;
        }
        renderShell();
      });
    });

    document.querySelectorAll('[data-ib-font]').forEach((btn) => {
      btn.addEventListener('click', () => {
        syncBannerDraft();
        state.draftBanner.text_color = btn.dataset.ibFont;
        renderShell();
      });
    });

    document.getElementById('ibFontColor')?.addEventListener('input', updateMiniPreviewText);
    document.getElementById('ibTitle')?.addEventListener('input', updateMiniPreviewText);
    document.getElementById('ibSubtitle')?.addEventListener('input', updateMiniPreviewText);

    document.getElementById('insBannerForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      syncBannerDraft();
      const list = [...getBannerSlidesList()];
      const slideObj = {
        ...state.draftBanner,
        id: state.draftBanner.id || 'banner-' + Date.now(),
      };
      const existingIdx = list.findIndex((sl, idx) => String(sl.id || idx) === String(ins.id));
      if (existingIdx >= 0 && ins.id !== null) list[existingIdx] = slideObj;
      else list.push(slideObj);
      try {
        await persistBannerSlides(list);
        state.inspector = null;
        state.draftBanner = null;
        await loadAndRender();
        showToast(existingIdx >= 0 && ins.id !== null ? 'Banner slideshow diperbarui!' : 'Banner slideshow ditambahkan!', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    document.getElementById('insBannerDelBtn')?.addEventListener('click', async () => {
      if (!confirm('Hapus banner slideshow ini?')) return;
      const list = getBannerSlidesList().filter((sl, idx) => String(sl.id || idx) !== String(ins.id));
      await persistBannerSlides(list);
      state.inspector = null;
      state.draftBanner = null;
      await loadAndRender();
      showToast('Banner slideshow dihapus.', 'success');
    });
  }

  if (ins.kind === 'logo') {
    document.getElementById('insLogoFile')?.addEventListener('change', async (e) => {
      const f = e.target.files[0];
      if (!f) return;
      try {
        state.draftSingleImg = await uploadImage(f, 'logos');
        renderShell();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
    document.getElementById('insLogoSaveBtn')?.addEventListener('click', async () => {
      const url = state.draftSingleImg || state.data.settings.store_logo;
      try {
        await saveStoreSettings({ store_logo: url });
        state.inspector = null;
        await loadAndRender();
        showToast('Logo toko berhasil diperbarui!', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
    document.getElementById('insLogoDelBtn')?.addEventListener('click', async () => {
      if (!confirm('Hapus logo custom?')) return;
      await saveStoreSettings({ store_logo: '' });
      state.inspector = null;
      await loadAndRender();
      showToast('Logo dikembalikan ke default.', 'success');
    });
  }

  if (ins.kind === 'hero-image') {
    document.getElementById('insHeroFile')?.addEventListener('change', async (e) => {
      const f = e.target.files[0];
      if (!f) return;
      try {
        state.draftSingleImg = await uploadImage(f, 'hero');
        renderShell();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
    document.getElementById('insHeroSaveBtn')?.addEventListener('click', async () => {
      const url =
        document.getElementById('insHeroUrl').value.trim() ||
        state.draftSingleImg ||
        state.data.settings.hero_image;
      try {
        await saveStoreSettings({ hero_image: url });
        state.inspector = null;
        await loadAndRender();
        showToast('Foto hero diperbarui!', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  }

  if (ins.kind === 'text') {
    document.getElementById('insTextForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await saveStoreSettings({ [ins.field]: document.getElementById('insTextVal').value });
        state.inspector = null;
        await loadAndRender();
        showToast('Teks berhasil disimpan!', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  }

  if (ins.kind === 'contact') {
    document.getElementById('insContactForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await saveStoreSettings({
          store_name: document.getElementById('icName').value.trim() || 'Kedai-Q',
          whatsapp: document.getElementById('icWa').value.trim(),
          email: document.getElementById('icEmail').value.trim(),
          hours: document.getElementById('icHours').value.trim(),
          address: document.getElementById('icAddr').value.trim(),
          blibli_url: document.getElementById('icExt').value.trim(),
        });
        state.inspector = null;
        await loadAndRender();
        showToast('Info kontak diperbarui!', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  }

  if (ins.kind === 'category') {
    document.getElementById('icatFile')?.addEventListener('change', async (e) => {
      const f = e.target.files[0];
      if (!f) return;
      try {
        state.draftSingleImg = await uploadImage(f, 'categories');
        renderShell();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
    document.getElementById('insCatForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const existing = ins.id ? state.data.categories.find((x) => x.id === ins.id) : null;
      const name = document.getElementById('icatName').value.trim();
      try {
        await saveCategory({
          id: existing?.id,
          name,
          slug: existing?.slug || slugify(name) + '-' + String(Date.now()).slice(-3),
          image: state.draftSingleImg || existing?.image || 'assets/images/tahu-bumbu-original.jpg',
          sort_order: existing?.sort_order ?? state.data.categories.length + 1,
          is_active: true,
        });
        state.inspector = null;
        await loadAndRender();
        showToast(existing ? 'Kategori diperbarui!' : 'Kategori baru ditambahkan!', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
    document.getElementById('insCatDelBtn')?.addEventListener('click', async () => {
      if (!confirm('Hapus kategori ini?')) return;
      await deleteCategory(ins.id);
      state.inspector = null;
      await loadAndRender();
      showToast('Kategori dihapus.', 'success');
    });
  }

  if (ins.kind === 'testimonial') {
    document.getElementById('insTestiForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await saveTestimonial({
          id: ins.id || undefined,
          customer_name: document.getElementById('itName').value.trim(),
          rating: Number(document.getElementById('itRating').value) || 5,
          source: document.getElementById('itSource').value.trim() || 'Pelanggan',
          comment: document.getElementById('itComment').value.trim(),
          is_active: true,
        });
        state.inspector = null;
        await loadAndRender();
        showToast(ins.id ? 'Testimoni diperbarui!' : 'Testimoni ditambahkan!', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
    document.getElementById('insTestiDelBtn')?.addEventListener('click', async () => {
      if (!confirm('Hapus testimoni ini?')) return;
      await deleteTestimonial(ins.id);
      state.inspector = null;
      await loadAndRender();
      showToast('Testimoni dihapus.', 'success');
    });
  }

  if (ins.kind === 'product') {
    const drawStrip = () => {
      const strip = document.getElementById('ipImgStrip');
      if (!strip) return;
      strip.innerHTML = state.draftImages
        .map(
          (src, idx) => `
            <div class="prod-img-chip">
              <img src="${escapeHtml(safeUrl(src))}" alt="Foto ${idx + 1}">
              <button type="button" class="prod-img-remove" data-ip-rem="${idx}" title="Hapus">×</button>
            </div>
          `
        )
        .join('');
      strip.querySelectorAll('[data-ip-rem]').forEach((b) => {
        b.addEventListener('click', () => {
          state.draftImages.splice(Number(b.dataset.ipRem), 1);
          drawStrip();
        });
      });
    };
    drawStrip();

    document.getElementById('ipFile')?.addEventListener('change', async (e) => {
      for (const f of Array.from(e.target.files || [])) {
        try {
          const url = await uploadImage(f, 'products');
          state.draftImages.push(url);
          drawStrip();
        } catch (err) {
          showToast(err.message, 'error');
        }
      }
      e.target.value = '';
    });

    document.getElementById('ipAddUrlBtn')?.addEventListener('click', () => {
      const input = document.getElementById('ipUrlInput');
      const url = input.value.trim();
      if (!url || !safeUrl(url)) {
        showToast('Masukkan URL gambar https://... yang valid.', 'error');
        return;
      }
      state.draftImages.push(url);
      input.value = '';
      drawStrip();
    });

    const syncChannelUi = () => {
      const viaWeb = Boolean(document.getElementById('ipOrderWeb')?.checked);
      const viaBlibli = Boolean(document.getElementById('ipOrderBlibli')?.checked);
      const wrap = document.getElementById('ipBlibliUrlWrap');
      const msg = document.getElementById('ipOrderRuleMsg');
      if (wrap) wrap.style.display = viaBlibli ? 'block' : 'none';
      if (msg) {
        if (!viaWeb && !viaBlibli) {
          msg.textContent = 'Centang minimal satu metode order (Website atau Blibli).';
        } else {
          msg.textContent = '';
        }
      }
    };
    document.getElementById('ipOrderWeb')?.addEventListener('change', syncChannelUi);
    document.getElementById('ipOrderBlibli')?.addEventListener('change', syncChannelUi);
    syncChannelUi();

    document.getElementById('insProdForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const viaWeb = Boolean(document.getElementById('ipOrderWeb')?.checked);
      const viaBlibli = Boolean(document.getElementById('ipOrderBlibli')?.checked);
      const blibliUrl = (document.getElementById('ipBlibliUrl')?.value || '').trim();
      const ruleMsg = document.getElementById('ipOrderRuleMsg');

      if (!viaWeb && !viaBlibli) {
        const msg = 'Centang minimal satu metode order: Website (Transfer/QRIS) atau Blibli.';
        if (ruleMsg) ruleMsg.textContent = msg;
        showToast(msg, 'error');
        return;
      }

      if (viaBlibli && !(blibliUrl.startsWith('https://') || blibliUrl.startsWith('http://'))) {
        const msg = 'Masukkan link produk Blibli yang valid (diawali https://...).';
        if (ruleMsg) ruleMsg.textContent = msg;
        document.getElementById('ipBlibliUrl')?.focus();
        showToast(msg, 'error');
        return;
      }

      const existing = ins.id ? state.data.products.find((x) => x.id === ins.id) : null;
      const name = document.getElementById('ipName').value.trim();
      const variants = document
        .getElementById('ipVariants')
        .value.split(',')
        .map((v) => v.trim())
        .filter(Boolean);
      try {
        await saveProduct({
          id: existing?.id,
          name,
          slug: existing?.slug || slugify(name) + '-' + String(Date.now()).slice(-4),
          category_id: document.getElementById('ipCat').value || null,
          price: Number(document.getElementById('ipPrice').value) || 0,
          original_price: Number(document.getElementById('ipOrig').value) || null,
          variants_json: variants,
          stock: Number(document.getElementById('ipStock').value) || 0,
          weight_gram: Number(document.getElementById('ipWeight').value) || 350,
          short_desc: document.getElementById('ipShort').value.trim(),
          description: document.getElementById('ipDesc').value.trim(),
          images_json: state.draftImages.length
            ? state.draftImages
            : ['assets/images/tahu-bumbu-original.jpg'],
          is_bestseller: document.getElementById('ipBest').checked,
          is_new: document.getElementById('ipNew').checked,
          is_active: document.getElementById('ipActive').checked,
          order_via_website: viaWeb,
          order_via_blibli: viaBlibli,
          blibli_product_url: blibliUrl,
          rating: existing?.rating ?? 4.9,
          sold_count: existing?.sold_count ?? 0,
          sort_order: existing?.sort_order ?? state.data.products.length + 1,
        });
        state.inspector = null;
        await loadAndRender();
        showToast(existing ? 'Menu produk diperbarui!' : 'Menu produk baru ditambahkan!', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    document.getElementById('insProdDelBtn')?.addEventListener('click', async () => {
      if (!confirm('Hapus menu produk ini?')) return;
      await deleteProduct(ins.id);
      state.inspector = null;
      await loadAndRender();
      showToast('Menu produk dihapus.', 'success');
    });
  }
}

/* ==========================================================================
   PANEL: PEMBAYARAN (AUTO BANK LOGO PICKER + CONDITIONAL QRIS)
   ========================================================================== */

function renderPaymentsPanel(host) {
  const { settings, bank_accounts } = state.data;
  const bf = state.bankForm;
  const selectedMeta = bf.bank_code ? getBankMeta(bf.bank_code) : null;
  const groupedBanks = BANK_CATALOG.reduce((acc, b) => ((acc[b.group] ||= []).push(b), acc), {});
  const bankOptionsHtml = Object.entries(groupedBanks)
    .map(
      ([group, items]) =>
        `<optgroup label="${escapeHtml(group)}">${items.map((b) => `<option value="${escapeHtml(b.code)}" ${bf.bank_code === b.code ? 'selected' : ''}>${escapeHtml(b.name)}</option>`).join('')}</optgroup>`
    )
    .join('');

  host.innerHTML = `
    <main class="admin-layout">
      <div class="two-col">
        <div class="panel-card">
          <h2 class="panel-title">1. Rekening Transfer Bank</h2>
          <p class="panel-sub">Pilih bank → <strong>logo bank otomatis muncul</strong> → isi nomor rekening &amp; atas nama. Opsi Transfer Bank di checkout hanya muncul jika minimal ada 1 rekening aktif.</p>
          <form id="bankForm">
            <div class="form-group">
              <label class="form-label" for="bankSelect">Pilih Bank / E-Wallet *</label>
              <select class="form-select" id="bankSelect" required>
                <option value="">-- Pilih Bank --</option>
                ${bankOptionsHtml}
              </select>
            </div>
            ${
              selectedMeta
                ? `
                  <div class="bank-preview-banner">
                    <img src="${escapeHtml(getBankLogoPath(selectedMeta.code))}" alt="${escapeHtml(selectedMeta.name)}">
                    <div>
                      <div style="font-size:14px;font-weight:800;">${escapeHtml(selectedMeta.name)}</div>
                      <div style="font-size:12px;color:var(--brand-orange);font-weight:600;">✓ Logo bank otomatis terpasang.</div>
                    </div>
                  </div>
                  <div class="form-group"><label class="form-label" for="bankAccNum">Nomor Rekening *</label><input class="form-input tabular-nums" id="bankAccNum" required value="${escapeHtml(bf.account_number)}"></div>
                  <div class="form-group"><label class="form-label" for="bankAccHolder">Atas Nama *</label><input class="form-input" id="bankAccHolder" required value="${escapeHtml(bf.account_holder)}"></div>
                  <div class="form-group"><label style="font-size:13px;font-weight:700;"><input type="checkbox" id="bankIsActive" ${bf.is_active ? 'checked' : ''}> Tampilkan di checkout</label></div>
                  <div style="display:flex;gap:8px;">
                    <button type="submit" class="btn btn-primary">${bf.id ? 'Update Rekening' : '+ Simpan Rekening'}</button>
                    ${bf.id ? `<button type="button" class="btn btn-outline" id="cancelBankEditBtn">Batal</button>` : ''}
                  </div>
                `
                : `<div style="padding:12px;border-radius:10px;background:var(--bg-card-subtle);font-size:12.5px;color:var(--ink-muted);">Pilih bank terlebih dahulu agar logo otomatis muncul.</div>`
            }
          </form>
          <hr style="border:none;border-top:1px solid var(--border-subtle);margin:18px 0;">
          ${
            bank_accounts.length
              ? bank_accounts
                  .map(
                    (b) => `
                      <div class="bank-list-item">
                        <div style="display:flex;align-items:center;gap:12px;">
                          <img src="${escapeHtml(getBankLogoPath(b.bank_code))}" alt="${escapeHtml(b.bank_name)}">
                          <div>
                            <div style="font-size:13.5px;font-weight:800;">${escapeHtml(b.bank_name)}</div>
                            <div class="tabular-nums" style="font-size:13px;font-weight:700;">${escapeHtml(b.account_number)}</div>
                            <div style="font-size:12px;color:var(--ink-muted);">a.n. ${escapeHtml(b.account_holder)}</div>
                          </div>
                        </div>
                        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                          <span class="status-pill ${b.is_active ? 'is-on' : 'is-off'}">${b.is_active ? 'Aktif' : 'Nonaktif'}</span>
                          <button type="button" class="btn btn-outline btn-sm" data-toggle-bank="${escapeHtml(b.id)}">${b.is_active ? 'Matikan' : 'Aktifkan'}</button>
                          <button type="button" class="btn btn-outline btn-sm" data-edit-bank="${escapeHtml(b.id)}">Edit</button>
                          <button type="button" class="btn btn-danger btn-sm" data-del-bank="${escapeHtml(b.id)}">Hapus</button>
                        </div>
                      </div>
                    `
                  )
                  .join('')
              : `<div style="text-align:center;color:var(--ink-muted);font-size:13px;padding:12px;">Belum ada rekening bank aktif.</div>`
          }
        </div>

        <div class="panel-card">
          <h2 class="panel-title">2. Pembayaran QRIS</h2>
          <p class="panel-sub">Opsi QRIS di checkout hanya muncul setelah gambar QRIS di-upload dan diaktifkan (tanpa crop).</p>
          <div class="qris-upload-preview">
            ${
              settings.qris_image
                ? `<img src="${escapeHtml(safeUrl(settings.qris_image))}" alt="QRIS"><div><span class="status-pill ${settings.qris_active ? 'is-on' : 'is-off'}">${settings.qris_active ? '● Aktif' : '○ Nonaktif'}</span></div>`
                : `<strong style="font-size:13.5px;">Belum Ada Gambar QRIS</strong>`
            }
          </div>
          <form id="qrisForm">
            <div class="form-group"><label class="form-label" for="qrisFileInput">Upload Gambar QRIS</label><input class="form-input" id="qrisFileInput" type="file" accept="image/jpeg,image/png,image/webp"></div>
            <div class="form-group"><label class="form-label" for="qrisMerchant">Nama Merchant</label><input class="form-input" id="qrisMerchant" value="${escapeHtml(settings.qris_merchant_name || 'Kedai-Q')}"></div>
            <div class="form-group"><label class="form-label" for="qrisNotes">Catatan</label><textarea class="form-textarea" id="qrisNotes" style="min-height:70px;">${escapeHtml(settings.qris_notes || '')}</textarea></div>
            <div class="form-group"><label style="font-size:13px;font-weight:700;"><input type="checkbox" id="qrisActiveToggle" ${settings.qris_active ? 'checked' : ''} ${!settings.qris_image ? 'disabled' : ''}> Tampilkan QRIS di checkout</label></div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="submit" class="btn btn-primary" id="saveQrisBtn">Simpan QRIS</button>
              ${settings.qris_image ? `<button type="button" class="btn btn-danger" id="removeQrisBtn">Hapus QRIS</button>` : ''}
            </div>
          </form>
        </div>
      </div>
    </main>
  `;

  document.getElementById('bankSelect').addEventListener('change', (e) => {
    state.bankForm.bank_code = e.target.value;
    renderPaymentsPanel(host);
  });
  document.getElementById('cancelBankEditBtn')?.addEventListener('click', () => {
    state.bankForm = { id: null, bank_code: '', account_number: '', account_holder: '', is_active: true };
    renderPaymentsPanel(host);
  });
  document.getElementById('bankForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const meta = getBankMeta(state.bankForm.bank_code);
    await saveBankAccount({
      id: state.bankForm.id,
      bank_code: meta.code,
      bank_name: meta.name,
      account_number: document.getElementById('bankAccNum').value.trim(),
      account_holder: document.getElementById('bankAccHolder').value.trim(),
      is_active: document.getElementById('bankIsActive').checked,
      sort_order: state.data.bank_accounts.length + 1,
    });
    state.bankForm = { id: null, bank_code: '', account_number: '', account_holder: '', is_active: true };
    await loadAndRender();
    showToast(`Rekening ${meta.name} disimpan!`, 'success');
  });
  host.querySelectorAll('[data-edit-bank]').forEach((b) =>
    b.addEventListener('click', () => {
      const row = state.data.bank_accounts.find((x) => x.id === b.dataset.editBank);
      if (!row) return;
      state.bankForm = { ...row };
      renderPaymentsPanel(host);
    })
  );
  host.querySelectorAll('[data-toggle-bank]').forEach((b) =>
    b.addEventListener('click', async () => {
      const row = state.data.bank_accounts.find((x) => x.id === b.dataset.toggleBank);
      if (!row) return;
      await saveBankAccount({ ...row, is_active: !row.is_active });
      await loadAndRender();
    })
  );
  host.querySelectorAll('[data-del-bank]').forEach((b) =>
    b.addEventListener('click', async () => {
      if (!confirm('Hapus rekening bank ini?')) return;
      await deleteBankAccount(b.dataset.delBank);
      await loadAndRender();
    })
  );
  document.getElementById('qrisForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const file = document.getElementById('qrisFileInput').files[0];
    let qrisUrl = settings.qris_image || '';
    let active = document.getElementById('qrisActiveToggle').checked;
    if (file) {
      qrisUrl = await uploadImage(file, 'qris');
      active = true;
    }
    await saveStoreSettings({
      qris_image: qrisUrl,
      qris_merchant_name: document.getElementById('qrisMerchant').value.trim() || 'Kedai-Q',
      qris_notes: document.getElementById('qrisNotes').value.trim(),
      qris_active: Boolean(qrisUrl) && active,
    });
    await loadAndRender();
    showToast('Pengaturan QRIS disimpan!', 'success');
  });
  document.getElementById('removeQrisBtn')?.addEventListener('click', async () => {
    if (!confirm('Hapus gambar QRIS?')) return;
    await saveStoreSettings({ qris_image: '', qris_active: false });
    await loadAndRender();
  });
}

/* ==========================================================================
   PANEL: PESANAN MASUK
   ========================================================================== */

function renderOrdersPanel(host) {
  const { orders } = state.data;
  const statuses = [
    ['pending', 'Menunggu Pembayaran'],
    ['confirmed', 'Pembayaran Terkonfirmasi'],
    ['processing', 'Sedang Diproses'],
    ['shipped', 'Dikirim'],
    ['completed', 'Selesai'],
    ['cancelled', 'Dibatalkan'],
  ];

  host.innerHTML = `
    <main class="admin-layout">
      <div class="panel-card">
        <h2 class="panel-title">Pesanan Masuk (${orders.length})</h2>
        <p class="panel-sub">Pesanan dari checkout pembeli otomatis tercatat di sini.</p>
        ${
          orders.length
            ? orders
                .map((o) => {
                  const wa = buildGeneralWaLink(
                    o.customer_phone,
                    `Halo kak ${o.customer_name}, pesanan ${o.order_code} di Kedai-Q sudah kami terima.`
                  );
                  return `
                    <div class="order-card">
                      <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:8px;">
                        <div><strong class="tabular-nums">${escapeHtml(o.order_code)}</strong> <span style="font-size:12px;color:var(--ink-muted);margin-left:6px;">${escapeHtml(formatDateTime(o.created_at))}</span></div>
                        <strong class="tabular-nums" style="color:var(--brand-red);">${formatRupiah(o.total_amount)}</strong>
                      </div>
                      <div style="font-size:13px;color:var(--ink-secondary);margin-bottom:8px;">
                        <strong>${escapeHtml(o.customer_name)}</strong> (${escapeHtml(o.customer_phone)}) — ${escapeHtml(o.customer_address)}
                      </div>
                      <div style="background:var(--bg-card-subtle);border-radius:10px;padding:10px;font-size:12.5px;margin-bottom:10px;">
                        ${(o.items_json || []).map((it) => `<div>• ${escapeHtml(it.name)}${it.variant ? ` (${escapeHtml(it.variant)})` : ''} ×${it.qty} = ${formatRupiah(it.subtotal)}</div>`).join('')}
                      </div>
                      <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;">
                        <select class="form-select" style="max-width:240px;" data-order-status="${escapeHtml(o.id)}">
                          ${statuses.map(([v, l]) => `<option value="${v}" ${o.status === v ? 'selected' : ''}>${l}</option>`).join('')}
                        </select>
                        <div style="display:flex;gap:8px;">
                          <a href="${escapeHtml(wa)}" target="_blank" rel="noopener" class="btn btn-wa btn-sm">Chat WA Pembeli</a>
                          <button type="button" class="btn btn-danger btn-sm" data-del-order="${escapeHtml(o.id)}">Hapus</button>
                        </div>
                      </div>
                    </div>
                  `;
                })
                .join('')
            : `<div style="text-align:center;padding:36px;color:var(--ink-muted);">Belum ada pesanan masuk.</div>`
        }
      </div>
    </main>
  `;

  host.querySelectorAll('[data-order-status]').forEach((sel) =>
    sel.addEventListener('change', async () => {
      await updateOrderStatus(sel.dataset.orderStatus, sel.value);
      showToast('Status pesanan diperbarui.', 'success');
    })
  );
  host.querySelectorAll('[data-del-order]').forEach((b) =>
    b.addEventListener('click', async () => {
      if (!confirm('Hapus pesanan ini?')) return;
      await deleteOrder(b.dataset.delOrder);
      await loadAndRender();
    })
  );
}

/* ==========================================================================
   PANEL: AKUN ADMIN (PROFIL & LOGO TOKO + GANTI USERNAME & PASSWORD)
   ========================================================================== */

function renderSettingsPanel(host) {
  const s = state.data.settings || {};
  const logoSrc = safeUrl(state.draftSingleImg || s.store_logo);
  const currentUsername = state.session?.username || s.admin_username || 'admin';
  host.innerHTML = `
    <main class="admin-layout">
      <div class="two-col" style="align-items:start;">
        <div class="panel-card">
          <h2 class="panel-title">Profil &amp; Foto Logo Toko</h2>
          <p class="panel-sub">Ubah logo utama (tampil di Header, Footer &amp; Favicon tanpa crop) serta identitas resmi toko.</p>

          <div class="logo-preview-box">
            <div class="logo-preview-thumb">
              ${logoSrc ? `<img src="${escapeHtml(logoSrc)}" alt="Logo Toko">` : `<span style="font-size:22px;font-weight:900;color:var(--brand-orange);">${escapeHtml((s.store_name || 'Q').charAt(0).toUpperCase())}</span>`}
            </div>
            <div style="flex:1;min-width:190px;">
              <label class="form-label" for="profLogoFile" style="margin-bottom:6px;">Upload / Ganti Foto Logo</label>
              <input class="form-input" id="profLogoFile" type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml">
              ${s.store_logo || state.draftSingleImg ? `<button type="button" class="btn btn-danger btn-sm" id="profLogoDelBtn" style="margin-top:8px;">Hapus Logo Custom</button>` : ''}
            </div>
          </div>

          <form id="storeProfileForm">
            <div class="form-grid">
              <div class="form-group"><label class="form-label" for="profName">Nama Brand / Toko *</label><input class="form-input" id="profName" required value="${escapeHtml(s.store_name || 'Kedai-Q')}"></div>
              <div class="form-group"><label class="form-label" for="profNiche">Tagline / Kategori</label><input class="form-input" id="profNiche" value="${escapeHtml(s.brand_niche || '')}" placeholder="Kuliner / Tahu Bumbu"></div>
              <div class="form-group"><label class="form-label" for="profWa">Nomor WhatsApp</label><input class="form-input" id="profWa" value="${escapeHtml(s.whatsapp || '')}"></div>
              <div class="form-group"><label class="form-label" for="profEmail">Email Toko</label><input class="form-input" id="profEmail" type="email" value="${escapeHtml(s.email || '')}"></div>
              <div class="form-group full"><label class="form-label" for="profHours">Jam Operasional</label><input class="form-input" id="profHours" value="${escapeHtml(s.hours || '')}"></div>
              <div class="form-group full"><label class="form-label" for="profAddr">Alamat / Area Pengiriman</label><input class="form-input" id="profAddr" value="${escapeHtml(s.address || '')}"></div>
              <div class="form-group full"><label class="form-label" for="profDesc">Deskripsi Singkat Toko</label><textarea class="form-textarea" id="profDesc" style="min-height:84px;">${escapeHtml(s.description || '')}</textarea></div>
            </div>
            <button type="submit" class="btn btn-primary">Simpan Profil &amp; Logo</button>
          </form>
        </div>

        <div class="panel-card">
          <h2 class="panel-title">Ganti Username &amp; Password Admin</h2>
          <p class="panel-sub">Akses portal admin tersembunyi melalui <code>/.admin</code> atau <code>/admin.html</code>. Login default: <code>admin</code> / <code>admin123</code>.</p>
          <form id="adminCredsForm">
            <div class="form-group"><label class="form-label" for="credUsername">Username Admin *</label><input class="form-input" id="credUsername" required minlength="3" value="${escapeHtml(currentUsername)}"></div>
            <div class="form-group"><label class="form-label" for="credCurPass">Password Saat Ini *</label><input class="form-input" id="credCurPass" type="password" required></div>
            <div class="form-group"><label class="form-label" for="credNewPass">Password Baru (opsional)</label><input class="form-input" id="credNewPass" type="password" minlength="6"></div>
            <div class="form-group"><label class="form-label" for="credConfirmPass">Konfirmasi Password Baru</label><input class="form-input" id="credConfirmPass" type="password" minlength="6"></div>
            <button type="submit" class="btn btn-primary">Simpan Akun Admin</button>
          </form>
        </div>
      </div>
    </main>
  `;

  document.getElementById('profLogoFile')?.addEventListener('change', async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      state.draftSingleImg = await uploadImage(f, 'logos');
      renderSettingsPanel(host);
      showToast('Logo siap disimpan — klik Simpan Profil & Logo.', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  document.getElementById('profLogoDelBtn')?.addEventListener('click', async () => {
    if (!confirm('Hapus logo custom toko?')) return;
    state.draftSingleImg = '';
    await saveStoreSettings({ store_logo: '' });
    await loadAndRender();
    showToast('Logo dikembalikan ke default.', 'success');
  });

  document.getElementById('storeProfileForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await saveStoreSettings({
        store_logo: state.draftSingleImg || s.store_logo || '',
        store_name: document.getElementById('profName').value.trim() || 'Kedai-Q',
        brand_niche: document.getElementById('profNiche').value.trim(),
        whatsapp: document.getElementById('profWa').value.trim(),
        email: document.getElementById('profEmail').value.trim(),
        hours: document.getElementById('profHours').value.trim(),
        address: document.getElementById('profAddr').value.trim(),
        description: document.getElementById('profDesc').value.trim(),
      });
      state.draftSingleImg = '';
      await loadAndRender();
      showToast('Profil & logo toko berhasil disimpan!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  document.getElementById('adminCredsForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const newPassword = document.getElementById('credNewPass').value;
    if (newPassword && newPassword !== document.getElementById('credConfirmPass').value) {
      showToast('Konfirmasi password baru tidak cocok.', 'error');
      return;
    }
    try {
      const res = await updateAdminCredentials({
        currentPassword: document.getElementById('credCurPass').value,
        newUsername: document.getElementById('credUsername').value.trim(),
        newPassword,
      });
      state.session.username = res.username;
      await loadAndRender();
      showToast('Username/password admin diperbarui!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
}

init();
