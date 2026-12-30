import { getStoreBundle, createOrder } from './db.js';
import { getBankLogoPath } from './banks.js';
import {
  escapeHtml,
  formatRupiah,
  calcDiscountPercent,
  generateOrderCode,
  buildOrderWaLink,
  buildGeneralWaLink,
  copyToClipboard,
  showToast,
  safeUrl,
} from './utils.js';

const CART_KEY = 'kedaiq_cart_v1';
const PAGE = document.body.dataset.page || 'home';

const NAV_ITEMS = [
  { page: 'home', label: 'Beranda', href: 'index.html' },
  { page: 'menu', label: 'Produk', href: 'menu.html' },
  { page: 'bestsellers', label: 'Terlaris', href: 'terlaris.html' },
  { page: 'how-to', label: 'Cara Pesan', href: 'cara-pesan.html' },
  { page: 'contact', label: 'Kontak', href: 'kontak.html' },
];

const state = {
  mode: 'local',
  settings: null,
  banks: [],
  categories: [],
  products: [],
  testimonials: [],
  activeCategory: new URLSearchParams(window.location.search).get('cat') || 'all',
  searchQuery: new URLSearchParams(window.location.search).get('q') || '',
  cart: loadCart(),
  slideshow: {
    slides: [],
    index: 0,
    timer: null,
    dragging: false,
    startX: 0,
    deltaX: 0,
  },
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

/* ==========================================================================
   HELPERS
   ========================================================================== */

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
  const splitIdx = Math.ceil(words.length / 2);
  return [words.slice(0, splitIdx).join(' '), words.slice(splitIdx).join(' ')];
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

/* ==========================================================================
   SHARED LAYOUT SHELL (NO LOGIN/ADMIN BUTTONS ON PUBLIC STOREFRONT)
   ========================================================================== */

function renderShellChrome() {
  // Decorative Orange & Red Background Shapes across ALL pages
  if (!document.querySelector('.page-bg-shapes')) {
    const bg = document.createElement('div');
    bg.className = 'page-bg-shapes';
    bg.setAttribute('aria-hidden', 'true');
    bg.innerHTML = `
      <span class="bg-shape bg-shape-1"></span>
      <span class="bg-shape bg-shape-2"></span>
      <span class="bg-shape bg-shape-3"></span>
      <span class="bg-shape bg-shape-4"></span>
      <span class="bg-shape bg-shape-5"></span>
      <span class="bg-shape bg-shape-6"></span>
    `;
    document.body.prepend(bg);
  }

  const headerHost = document.getElementById('siteHeader');
  if (headerHost) {
    const showMobileSearch = PAGE === 'home' || PAGE === 'menu';
    headerHost.innerHTML = `
      <div class="announcement-bar" id="announcementBar">
        <span class="announcement-dot"></span>
        <span id="announcementText">Tahu Bumbu Fresh Setiap Hari • Pembayaran Transfer Bank &amp; QRIS • Konfirmasi Cepat via WhatsApp 0819 3028 4485</span>
      </div>

      <header class="desktop-header">
        <div class="container desktop-header-inner">
          <a href="index.html" class="brand-logo" aria-label="Kedai-Q — Beranda">
            <span class="brand-mark" id="desktopBrandLogo">Q</span>
          </a>

          <nav class="desktop-nav" aria-label="Navigasi utama">
            ${NAV_ITEMS.map(
              (item) =>
                `<a href="${item.href}" class="${PAGE === item.page || (item.page === 'menu' && PAGE === 'categories') ? 'is-active' : ''}">${item.label}</a>`
            ).join('')}
          </nav>

          <div class="header-actions">
            <button type="button" class="icon-btn" id="desktopCartBtn" aria-label="Buka Keranjang Belanja">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>
              <span class="cart-badge is-empty" data-cart-count>0</span>
            </button>
            <a href="#" id="desktopWaBtn" target="_blank" rel="noopener" class="btn btn-primary btn-sm btn-pill">Chat WA</a>
          </div>
        </div>
      </header>

      <header class="mobile-header" id="mobileTop">
        <div class="mobile-header-top" style="${showMobileSearch ? '' : 'margin-bottom:0;'}">
          <a href="index.html" class="mobile-brand" aria-label="Kedai-Q — Beranda">
            <span class="mobile-brand-badge" id="mobileBrandLogo">Q</span>
          </a>
          <div class="mobile-header-icons">
            <button type="button" class="mobile-icon-btn" id="mobileCartBtn" aria-label="Buka Keranjang">
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>
              <span class="cart-badge is-empty" data-cart-count>0</span>
            </button>
          </div>
        </div>
        ${
          showMobileSearch
            ? `<div class="mobile-search-pill">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                <input type="search" id="mobileSearchInput" placeholder="Cari menu tahu bumbu favoritmu..." aria-label="Cari produk" value="${escapeHtml(state.searchQuery)}">
              </div>`
            : ''
        }
        <nav class="mobile-nav-pills" aria-label="Menu halaman mobile">
          ${NAV_ITEMS.map(
            (item) =>
              `<a href="${item.href}" class="mobile-nav-pill ${PAGE === item.page || (item.page === 'menu' && PAGE === 'categories') ? 'is-active' : ''}">${item.label}</a>`
          ).join('')}
        </nav>
      </header>
    `;
  }

  const footerHost = document.getElementById('siteFooter');
  if (footerHost) {
    footerHost.innerHTML = `
      <footer class="site-footer" id="kontak">
        <div class="container">
          <div class="footer-grid">
            <div>
              <div class="brand-logo footer-brand" aria-label="Kedai-Q">
                <span class="brand-mark" id="footerBrandLogo">Q</span>
                <span id="footerBrandName">Kedai-Q</span>
              </div>
              <p class="footer-desc" id="footerDesc">
                Kedai-Q menghadirkan olahan tahu bumbu racikan khas dengan bahan segar pilihan, kemasan higienis, dan cita rasa gurih pedas yang pas untuk santapan keluarga maupun camilan harian.
              </p>
              <a href="#" id="footerWaBtn" target="_blank" rel="noopener" class="btn btn-wa btn-sm btn-pill">WhatsApp: 0819 3028 4485</a>
            </div>

            <div>
              <h3 class="footer-heading">Kontak &amp; Toko</h3>
              <ul class="footer-list">
                <li>WhatsApp: <strong id="footerWaText" style="color:#fff;">0819 3028 4485</strong></li>
                <li>Email: <a id="footerEmailLink" href="mailto:petanikota76@gmail.com">petanikota76@gmail.com</a></li>
                <li>Website: <span>kedaikyu.online</span></li>
                <li id="footerHours">Setiap Hari, 08.00 – 21.00 WIB</li>
                <li id="footerAddress">Indonesia • Pengiriman Instant, Same Day &amp; Reguler</li>
              </ul>
            </div>

            <div>
              <h3 class="footer-heading">Halaman Menu</h3>
              <ul class="footer-list">
                ${NAV_ITEMS.map((item) => `<li><a href="${item.href}">${item.label}</a></li>`).join('')}
                <li id="footerExtItem" hidden><a href="#" id="footerExtLink" target="_blank" rel="noopener">Toko Online Lainnya</a></li>
              </ul>
            </div>
          </div>

          <div class="footer-bottom">
            <span>© <span id="yearNow">${new Date().getFullYear()}</span> Kedai-Q (kedaikyu.online). Hak cipta dilindungi.</span>
            <span id="dbModeBadge" style="opacity:.75;"></span>
          </div>
        </div>
      </footer>

      <a href="#" id="fabWaLink" class="fab-wa" target="_blank" rel="noopener" aria-label="Chat WhatsApp Kedai-Q" title="Chat WhatsApp Kedai-Q">
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>
      </a>

      <nav class="mobile-bottom-nav" aria-label="Navigasi Mobile">
        <a href="index.html" class="bottom-tab ${PAGE === 'home' ? 'is-active' : ''}">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
          <span>Beranda</span>
        </a>
        <a href="menu.html" class="bottom-tab ${PAGE === 'menu' || PAGE === 'categories' || PAGE === 'bestsellers' ? 'is-active' : ''}">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>
          <span>Produk</span>
        </a>
        <button type="button" class="bottom-tab" id="mobileBottomCartBtn">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>
          <span>Keranjang</span>
          <span class="cart-badge is-empty" data-cart-count>0</span>
        </button>
        <a href="kontak.html" class="bottom-tab ${PAGE === 'contact' || PAGE === 'how-to' ? 'is-active' : ''}">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>
          <span>Kontak</span>
        </a>
      </nav>
    `;
  }

  const modalHost = document.getElementById('siteModals');
  if (modalHost) {
    modalHost.innerHTML = `
      <div class="overlay" id="pdpOverlay" role="dialog" aria-modal="true" aria-labelledby="pdpModalTitle">
        <div class="modal-box">
          <div class="modal-header">
            <h2 id="pdpModalTitle">Detail Produk</h2>
            <button type="button" class="modal-close" data-close-modal="pdpOverlay" aria-label="Tutup">×</button>
          </div>
          <div id="pdpContent"></div>
        </div>
      </div>

      <div class="overlay drawer-overlay" id="cartOverlay" role="dialog" aria-modal="true" aria-labelledby="cartDrawerTitle">
        <div class="drawer-panel">
          <div class="modal-header">
            <h2 id="cartDrawerTitle">Keranjang Belanja</h2>
            <button type="button" class="modal-close" data-close-modal="cartOverlay" aria-label="Tutup">×</button>
          </div>
          <div class="drawer-body" id="cartBody"></div>
          <div class="drawer-footer" id="cartFooter"></div>
        </div>
      </div>

      <div class="overlay" id="checkoutOverlay" role="dialog" aria-modal="true" aria-labelledby="checkoutModalTitle">
        <div class="modal-box modal-box-sm">
          <div class="modal-header">
            <h2 id="checkoutModalTitle">Checkout Pesanan</h2>
            <button type="button" class="modal-close" data-close-modal="checkoutOverlay" aria-label="Tutup">×</button>
          </div>
          <div class="checkout-body" id="checkoutContent"></div>
        </div>
      </div>

      <div class="overlay lightbox-overlay" id="lightboxOverlay" role="dialog" aria-modal="true" aria-label="Lihat Gambar Ukuran Penuh">
        <button type="button" class="lightbox-close" id="lightboxCloseBtn" aria-label="Tutup gambar">×</button>
        <img id="lightboxImg" class="lightbox-img" src="" alt="Preview gambar penuh tanpa crop">
      </div>
    `;
  }
}

/* ==========================================================================
   INITIALIZATION
   ========================================================================== */

async function init() {
  renderShellChrome();
  bindGlobalEvents();
  updateCartBadges();

  try {
    const bundle = await getStoreBundle();
    state.mode = bundle.mode;
    state.settings = bundle.settings;
    state.banks = bundle.banks;
    state.categories = bundle.categories;
    state.products = bundle.products;
    state.testimonials = bundle.testimonials;
    applyStoreSettings();
    renderPageContent();
  } catch (err) {
    console.error(err);
    showToast('Gagal memuat katalog. Pastikan konfigurasi Supabase benar.', 'error');
  }
}

function applyStoreSettings() {
  const s = state.settings;
  if (!s) return;

  const setTxt = (id, val) => {
    const el = document.getElementById(id);
    if (el && val) el.textContent = val;
  };

  setTxt('announcementText', s.announcement_text);
  setTxt('desktopBrandName', s.store_name);
  setTxt('desktopBrandNiche', s.brand_niche);
  setTxt('mobileBrandName', s.store_name);
  setTxt('heroEyebrow', s.hero_eyebrow);
  setTxt('heroSubtitle', s.hero_subtitle);
  setTxt('footerBrandName', s.store_name);
  setTxt('footerDesc', s.description);
  setTxt('footerWaText', s.whatsapp);
  setTxt('footerHours', s.hours);
  setTxt('footerAddress', s.address);
  setTxt('contactStoreDesc', s.description);
  setTxt('contactWaText', s.whatsapp);
  setTxt('contactHoursText', s.hours);
  setTxt('contactAddressText', s.address);

  // Two-tone un-bold Hero Title: top line black, bottom line orange
  const [lineTop, lineBottom] = splitTwoToneTitle(s.hero_title);
  const titleHtml = `
    <span class="hero-line-top">${escapeHtml(lineTop)}</span>
    ${lineBottom ? `<span class="hero-line-bottom">${escapeHtml(lineBottom)}</span>` : ''}
  `;
  const heroTitleEl = document.getElementById('heroTitle');
  const mobileHeroTitleEl = document.getElementById('mobileHeroTitle');
  if (heroTitleEl) heroTitleEl.innerHTML = titleHtml;
  if (mobileHeroTitleEl) mobileHeroTitleEl.innerHTML = titleHtml;

  // Custom uploaded store logo across Desktop, Mobile, Footer & Favicon
  renderBrandLogoEl(document.getElementById('desktopBrandLogo'), s.store_logo, s.store_name);
  renderBrandLogoEl(document.getElementById('mobileBrandLogo'), s.store_logo, s.store_name);
  renderBrandLogoEl(document.getElementById('footerBrandLogo'), s.store_logo, s.store_name);
  const fbn = document.getElementById('footerBrandName');
  if (fbn) fbn.hidden = Boolean(safeUrl(s.store_logo));
  const fav = document.getElementById('siteFavicon');
  if (fav && safeUrl(s.store_logo)) {
    fav.href = safeUrl(s.store_logo);
  }

  const heroSrc = safeUrl(s.hero_image, 'assets/images/hero-tahu-bumbu.jpg');
  const hm = document.getElementById('heroMainImg');
  const mh = document.getElementById('mobileHeroImg');
  if (hm) hm.src = heroSrc;
  if (mh) mh.src = heroSrc;

  const waUrl = buildGeneralWaLink(
    s.whatsapp,
    `Halo ${s.store_name}, saya ingin bertanya / pesan Tahu Bumbu dari website kedaikyu.online.`
  );
  ['desktopWaBtn', 'promoWaLink', 'footerWaBtn', 'fabWaLink', 'contactWaBtn'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.href = waUrl;
  });
  const footerWaBtn = document.getElementById('footerWaBtn');
  if (footerWaBtn) footerWaBtn.textContent = `WhatsApp: ${s.whatsapp}`;

  ['footerEmailLink', 'contactEmailLink'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) {
      el.href = `mailto:${s.email}`;
      el.textContent = s.email;
    }
  });

  const extStore = safeUrl(s.blibli_url, '');
  const extLink = document.getElementById('footerExtLink');
  const extItem = document.getElementById('footerExtItem');
  if (extLink && extItem) {
    if (extStore) extLink.href = extStore;
    extItem.hidden = !extStore;
  }

  const badge = document.getElementById('dbModeBadge');
  if (badge) {
    badge.textContent = state.mode === 'supabase' ? 'Database: Supabase Live' : 'Mode Preview Lokal';
  }
}

function renderPageContent() {
  if (PAGE === 'home') {
    renderHeroFloatCards();
    renderMobileShortcuts();
    renderCategories(true);
    renderHomeFeaturedProducts();
    renderBestSellers(3);
    renderTestimonials();
  } else if (PAGE === 'menu') {
    initMenuSlideshow();
    renderCircleCategories();
    renderMenuProducts();
  } else if (PAGE === 'categories') {
    renderCategories(false);
  } else if (PAGE === 'bestsellers') {
    renderBestSellers(9);
    renderTestimonials();
  } else if (PAGE === 'how-to') {
    renderPaymentMethodsShowcase();
  } else if (PAGE === 'contact') {
    renderTestimonials();
  }
}

/* ==========================================================================
   HOME HERO FLOATING CARDS (ANIMATED UP & DOWN)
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
        <a href="menu.html?cat=${encodeURIComponent(c.id)}" class="shortcut-btn">
          <span class="shortcut-circle">
            <img src="${escapeHtml(img)}" alt="${escapeHtml(c.name)}" loading="lazy">
          </span>
          <span class="shortcut-label">${escapeHtml(c.name)}</span>
        </a>
      `;
    })
    .join('');
}

/* ==========================================================================
   IMAGE 2 STYLE: AUTO-PLAY & SWIPEABLE THUMBNAIL BANNER SLIDESHOW (menu.html)
   ========================================================================== */

function safeBannerHref(rawUrl, fallback = 'menu.html') {
  const s = String(rawUrl || '').trim();
  if (!s) return fallback;
  if (
    s.startsWith('https://') ||
    s.startsWith('http://') ||
    s.startsWith('#') ||
    /^[a-zA-Z0-9_-]+\.html(\?.*|#.*)?$/.test(s)
  ) {
    return s;
  }
  return fallback;
}

const BANNER_GRADIENT_RGB = {
  black: { hex: '#111113', rgb: '17, 17, 19' },
  orange: { hex: '#F25C19', rgb: '242, 92, 25' },
  red: { hex: '#D71920', rgb: '215, 25, 32' },
  white: { hex: '#FFFFFF', rgb: '255, 255, 255' },
};

function buildBannerGradient(colorKey = 'black') {
  const g = BANNER_GRADIENT_RGB[colorKey] || BANNER_GRADIENT_RGB.black;
  return {
    bgHex: g.hex,
    css: `linear-gradient(90deg, rgba(${g.rgb}, 0.97) 0%, rgba(${g.rgb}, 0.90) 40%, rgba(${g.rgb}, 0.52) 64%, rgba(${g.rgb}, 0.06) 100%)`,
  };
}

function buildDefaultProductSlides() {
  const picked = state.products.filter((p) => p.is_bestseller || p.is_new).slice(0, 5);
  const source = picked.length ? picked : state.products.slice(0, 5);
  const themes = ['theme-cream', 'theme-rose', 'theme-warm'];
  return source.map((prod, idx) => {
    const disc = calcDiscountPercent(prod.price, prod.original_price);
    const badgeLabel = prod.is_bestseller ? 'MENU FAVORIT' : disc > 0 ? `HEMAT ${disc}%` : 'MENU BARU';
    return {
      id: `default-${prod.id}`,
      layout: 'product',
      theme: themes[idx % themes.length],
      product_id: prod.id,
      badge: badgeLabel,
      title: String(prod.name || '').replace(/\s*\([^)]*\)\s*$/, ''),
      subtitle: prod.short_desc || prod.description || '',
      price: Number(prod.price) || 0,
      image: safeUrl(getProductImages(prod)[0], 'assets/images/tahu-bumbu-original.jpg'),
      cta_text: 'Pesan Sekarang →',
      cta_link: 'menu.html',
    };
  });
}

function initMenuSlideshow() {
  const track = document.getElementById('menuSlidesTrack');
  const dotsWrap = document.getElementById('slideDots');
  const thumbsWrap = document.getElementById('slideThumbs');
  const container = document.getElementById('menuSlideshow');
  if (!track || !container) return;

  const rawSlides = Array.isArray(state.settings?.banner_slides_json)
    ? state.settings.banner_slides_json.filter(Boolean)
    : [];
  const explicitlyCleared = rawSlides.length > 0 && rawSlides.every((s) => s.hidden);
  const wrap = container.closest('.menu-slideshow-wrap');

  if (explicitlyCleared) {
    if (wrap) wrap.style.display = 'none';
    return;
  }

  const activeSlides = rawSlides.length > 0
    ? rawSlides.filter((s) => !s.hidden && (s.title || s.image))
    : buildDefaultProductSlides();

  if (!activeSlides.length) {
    if (wrap) wrap.style.display = 'none';
    return;
  }

  if (wrap) wrap.style.display = '';
  state.slideshow.slides = activeSlides;
  state.slideshow.index = 0;

  track.innerHTML = activeSlides
    .map((sl, idx) => {
      if (sl.layout === 'product') {
        const img = safeUrl(sl.image, 'assets/images/tahu-bumbu-original.jpg');
        const themeClass = ['theme-cream', 'theme-rose', 'theme-warm'].includes(sl.theme)
          ? sl.theme
          : ['theme-cream', 'theme-rose', 'theme-warm'][idx % 3];
        const [t1, t2] = splitTwoToneTitle(sl.title || 'Menu Kedai-Q');
        const ctaText = sl.cta_text || 'Pesan Sekarang →';
        const ctaAction = sl.product_id && state.products.some((p) => p.id === sl.product_id)
          ? `<button type="button" class="btn btn-primary btn-pill btn-sm" data-open-pdp="${escapeHtml(sl.product_id)}">${escapeHtml(ctaText)}</button>`
          : `<a href="${escapeHtml(safeBannerHref(sl.cta_link, '#catalog'))}" class="btn btn-primary btn-pill btn-sm">${escapeHtml(ctaText)}</a>`;
        const mediaAction = sl.product_id && state.products.some((p) => p.id === sl.product_id)
          ? `data-open-pdp="${escapeHtml(sl.product_id)}" style="cursor:pointer;"`
          : '';
        return `
          <div class="menu-slide ${themeClass}">
            <div>
              ${sl.badge ? `<span class="menu-slide-badge">${escapeHtml(sl.badge)}</span>` : ''}
              <h2 class="menu-slide-title">${escapeHtml(t1)}${t2 ? `<span>${escapeHtml(t2)}</span>` : ''}</h2>
              ${sl.subtitle ? `<p class="menu-slide-desc">${escapeHtml(sl.subtitle)}</p>` : ''}
              <div class="menu-slide-actions">
                ${ctaAction}
                ${sl.price ? `<span class="menu-slide-price tabular-nums">${formatRupiah(sl.price)}</span>` : ''}
              </div>
            </div>
            <div class="menu-slide-visual">
              <div class="menu-slide-imgbox no-crop-frame" ${mediaAction}>
                <img src="${escapeHtml(img)}" alt="${escapeHtml(sl.title || 'Banner Kedai-Q')}">
              </div>
            </div>
          </div>
        `;
      }

      const bgImg = safeUrl(sl.image, '');
      const grad = buildBannerGradient(sl.gradient_color || 'black');
      const fontColor = /^#[0-9a-fA-F]{3,8}$/.test(String(sl.text_color || '').trim())
        ? sl.text_color.trim()
        : sl.gradient_color === 'white'
          ? '#111111'
          : '#FFFFFF';
      const isLightGrad = sl.gradient_color === 'white';
      const [t1, t2] = splitTwoToneTitle(sl.title || 'Promo Kedai-Q');
      const ctaText = sl.cta_text || 'Pesan Sekarang →';
      const ctaHref = safeBannerHref(sl.cta_link, '#catalog');
      return `
        <div class="menu-slide is-custom-banner" style="background-color:${grad.bgHex};">
          ${bgImg ? `<img class="menu-slide-bg-img" src="${escapeHtml(bgImg)}" alt="${escapeHtml(sl.title || 'Banner Kedai-Q')}">` : ''}
          <span class="menu-slide-gradient" style="background:${grad.css};" aria-hidden="true"></span>
          <div class="menu-slide-content" style="color:${escapeHtml(fontColor)};">
            ${sl.badge ? `<span class="menu-slide-badge">${escapeHtml(sl.badge)}</span>` : ''}
            <h2 class="menu-slide-title">${escapeHtml(t1)}${t2 ? `<span>${escapeHtml(t2)}</span>` : ''}</h2>
            ${sl.subtitle ? `<p class="menu-slide-desc">${escapeHtml(sl.subtitle)}</p>` : ''}
            <div class="menu-slide-actions">
              <a href="${escapeHtml(ctaHref)}" class="btn ${isLightGrad ? 'btn-primary' : 'btn-white'} btn-pill btn-sm">${escapeHtml(ctaText)}</a>
            </div>
          </div>
        </div>
      `;
    })
    .join('');

  if (dotsWrap) {
    dotsWrap.innerHTML = activeSlides
      .map((_, i) => `<button type="button" class="slide-dot ${i === 0 ? 'is-active' : ''}" data-slide-to="${i}" aria-label="Slide ${i + 1}"></button>`)
      .join('');
  }

  if (thumbsWrap) {
    const fallbackImg = safeUrl(state.settings?.hero_image, 'assets/images/hero-tahu-bumbu.jpg');
    thumbsWrap.innerHTML = activeSlides
      .map((sl, i) => {
        const thumbImg = safeUrl(sl.image, fallbackImg);
        const cleanTitle = String(sl.title || `Banner ${i + 1}`).replace(/\|/g, ' ').replace(/\n/g, ' ');
        const subMeta = sl.layout === 'product' && sl.price ? formatRupiah(sl.price) : sl.badge || '';
        return `
          <button type="button" class="slide-thumb-btn ${i === 0 ? 'is-active' : ''}" data-slide-to="${i}">
            <span class="slide-thumb-img no-crop-frame">
              <img src="${escapeHtml(thumbImg)}" alt="${escapeHtml(cleanTitle)}">
            </span>
            <span class="slide-thumb-text">
              ${escapeHtml(cleanTitle)}
              ${subMeta ? `<span class="slide-thumb-price tabular-nums">${escapeHtml(subMeta)}</span>` : ''}
            </span>
          </button>
        `;
      })
      .join('');
  }

  const goTo = (nextIdx) => {
    const count = state.slideshow.slides.length;
    if (!count) return;
    state.slideshow.index = (nextIdx + count) % count;
    track.style.transform = `translateX(-${state.slideshow.index * 100}%)`;
    dotsWrap?.querySelectorAll('.slide-dot').forEach((d, i) => d.classList.toggle('is-active', i === state.slideshow.index));
    thumbsWrap?.querySelectorAll('.slide-thumb-btn').forEach((t, i) => {
      const act = i === state.slideshow.index;
      t.classList.toggle('is-active', act);
      if (act && thumbsWrap.scrollWidth > thumbsWrap.clientWidth) {
        t.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
      }
    });
  };

  const startAuto = () => {
    clearInterval(state.slideshow.timer);
    if (state.slideshow.slides.length <= 1) return;
    state.slideshow.timer = setInterval(() => goTo(state.slideshow.index + 1), 4500);
  };

  const stopAuto = () => clearInterval(state.slideshow.timer);

  document.getElementById('slidePrevBtn')?.addEventListener('click', () => {
    goTo(state.slideshow.index - 1);
    startAuto();
  });
  document.getElementById('slideNextBtn')?.addEventListener('click', () => {
    goTo(state.slideshow.index + 1);
    startAuto();
  });

  [dotsWrap, thumbsWrap].forEach((wrap) => {
    wrap?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-slide-to]');
      if (!btn) return;
      goTo(Number(btn.dataset.slideTo));
      startAuto();
    });
  });

  // Touch & Mouse Pointer Swipe Support
  const onDragStart = (clientX) => {
    state.slideshow.dragging = true;
    state.slideshow.startX = clientX;
    state.slideshow.deltaX = 0;
    track.classList.add('is-dragging');
    stopAuto();
  };
  const onDragMove = (clientX) => {
    if (!state.slideshow.dragging) return;
    state.slideshow.deltaX = clientX - state.slideshow.startX;
    const pct = (state.slideshow.deltaX / container.clientWidth) * 100;
    track.style.transform = `translateX(${-state.slideshow.index * 100 + pct}%)`;
  };
  const onDragEnd = () => {
    if (!state.slideshow.dragging) return;
    state.slideshow.dragging = false;
    track.classList.remove('is-dragging');
    if (state.slideshow.deltaX < -50) goTo(state.slideshow.index + 1);
    else if (state.slideshow.deltaX > 50) goTo(state.slideshow.index - 1);
    else goTo(state.slideshow.index);
    startAuto();
  };

  container.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) return;
    onDragStart(e.clientX);
  });
  window.addEventListener('pointermove', (e) => onDragMove(e.clientX));
  window.addEventListener('pointerup', onDragEnd);
  container.addEventListener('mouseenter', stopAuto);
  container.addEventListener('mouseleave', startAuto);

  startAuto();
}

/* ==========================================================================
   CATEGORIES, PRODUCT CARDS & BEST SELLERS
   ========================================================================== */

function renderCategories(compact = false) {
  const grid = document.getElementById('categoryGrid');
  if (!grid) return;
  const list = compact ? state.categories.slice(0, 4) : state.categories;
  grid.innerHTML = list
    .map((c) => {
      const img = safeUrl(c.image, 'assets/images/tahu-bumbu-original.jpg');
      const count = state.products.filter((p) => p.category_id === c.id).length;
      return `
        <a href="menu.html?cat=${encodeURIComponent(c.id)}" class="category-card">
          <div class="category-card-img no-crop-frame">
            <img src="${escapeHtml(img)}" alt="${escapeHtml(c.name)}" loading="lazy">
          </div>
          <div class="category-card-body">
            <span class="category-card-title">${escapeHtml(c.name)}</span>
            <span class="cat-count-pill tabular-nums">${count} menu</span>
          </div>
        </a>
      `;
    })
    .join('');
}

function renderCircleCategories() {
  const row = document.getElementById('circleCategoryRow');
  if (!row) return;
  const allImg = state.settings?.hero_image || 'assets/images/hero-tahu-bumbu.jpg';
  const items = [
    `<button type="button" class="circle-cat-item ${state.activeCategory === 'all' ? 'is-active' : ''}" data-select-cat="all">
      <span class="circle-cat-ring"><img src="${escapeHtml(safeUrl(allImg))}" alt="Semua"></span>
      <span class="circle-cat-label">Semua</span>
    </button>`,
    ...state.categories.map((c) => {
      const img = safeUrl(c.image, 'assets/images/tahu-bumbu-original.jpg');
      return `
        <button type="button" class="circle-cat-item ${state.activeCategory === c.id ? 'is-active' : ''}" data-select-cat="${escapeHtml(c.id)}">
          <span class="circle-cat-ring"><img src="${escapeHtml(img)}" alt="${escapeHtml(c.name)}" loading="lazy"></span>
          <span class="circle-cat-label">${escapeHtml(c.name)}</span>
        </button>
      `;
    }),
  ];
  row.innerHTML = items.join('');
}

function safeExternalUrl(raw) {
  const s = String(raw || '').trim();
  if (s.startsWith('https://') || s.startsWith('http://')) return s;
  return '';
}

function canOrderViaWebsite(p) {
  return p?.order_via_website !== false;
}

function getBlibliOrderUrl(p) {
  if (!p?.order_via_blibli) return '';
  return safeExternalUrl(p.blibli_product_url);
}

function productCardHtml(p) {
  const img = safeUrl(getProductImages(p)[0], 'assets/images/tahu-bumbu-original.jpg');
  const disc = calcDiscountPercent(p.price, p.original_price);
  const viaWeb = canOrderViaWebsite(p);
  const blibliHref = getBlibliOrderUrl(p);
  return `
    <article class="product-card">
      <div class="product-card-media no-crop-frame" data-open-pdp="${escapeHtml(p.id)}">
        <div class="badge-stack">
          ${p.is_bestseller ? `<span class="badge badge-discount">TERLARIS</span>` : ''}
          ${!p.is_bestseller && p.is_new ? `<span class="badge badge-bestseller">BARU</span>` : ''}
          ${disc > 0 ? `<span class="badge" style="background:#FFF0EE;color:var(--brand-red);">-${disc}%</span>` : ''}
        </div>
        <img src="${escapeHtml(img)}" alt="${escapeHtml(p.name)}" loading="lazy">
      </div>
      <h3 class="product-card-title" data-open-pdp="${escapeHtml(p.id)}">${escapeHtml(p.name)}</h3>
      <p class="product-card-sub">${escapeHtml(p.short_desc || p.description)}</p>
      <div class="rating-meta" style="margin-bottom:6px;">
        <span class="star-icon">★</span>
        <span>${Number(p.rating || 4.9).toFixed(1)}</span>
        <span>(${p.sold_count || 0} terjual)</span>
      </div>
      <div class="product-card-footer">
        <div class="product-card-price-col">
          <span class="price-current tabular-nums">${formatRupiah(p.price)}</span>
          ${p.original_price && p.original_price > p.price ? `<span class="price-old tabular-nums" style="display:block;">${formatRupiah(p.original_price)}</span>` : ''}
        </div>
        <div class="product-card-actions">
          ${
            blibliHref
              ? `<a href="${escapeHtml(blibliHref)}" target="_blank" rel="noopener noreferrer" class="btn-blibli-chip" data-blibli-link title="Pesan via Blibli">Blibli ↗</a>`
              : ''
          }
          ${
            viaWeb
              ? `<button type="button" class="add-circle-btn" data-quick-add="${escapeHtml(p.id)}" aria-label="Tambah ${escapeHtml(p.name)} ke keranjang" title="Tambah ke keranjang">
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                </button>`
              : ''
          }
        </div>
      </div>
    </article>
  `;
}

function renderHomeFeaturedProducts() {
  const grid = document.getElementById('homeFeaturedGrid');
  if (!grid) return;
  grid.innerHTML = state.products.slice(0, 4).map(productCardHtml).join('');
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

function renderMenuProducts() {
  const grid = document.getElementById('productGrid');
  if (!grid) return;
  const items = getFilteredProducts();
  const countEl = document.getElementById('menuResultCount');
  if (countEl) {
    const catName =
      state.activeCategory === 'all'
        ? 'Semua kategori'
        : state.categories.find((c) => c.id === state.activeCategory)?.name || 'Kategori';
    countEl.textContent = `${items.length} produk ditemukan • ${catName}`;
  }

  if (!items.length) {
    grid.innerHTML = `
      <div style="grid-column:1/-1;text-align:center;padding:40px 16px;color:var(--ink-muted);border:1px dashed var(--border-input);border-radius:16px;">
        <strong>Menu tidak ditemukan.</strong><br>
        <span style="font-size:13px;">Coba kata kunci lain atau pilih kategori "Semua".</span>
      </div>
    `;
    return;
  }
  grid.innerHTML = items.map(productCardHtml).join('');
}

function renderBestSellers(limit = 3) {
  const grid = document.getElementById('bestsellerGrid');
  if (!grid) return;
  const best = state.products.filter((p) => p.is_bestseller);
  const list = (best.length ? best : state.products).slice(0, limit);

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
              ${canOrderViaWebsite(p) ? `<button type="button" class="btn btn-primary btn-sm btn-pill" style="flex:1;" data-quick-add="${escapeHtml(p.id)}">+ Pesan Cepat</button>` : ''}
              ${getBlibliOrderUrl(p) ? `<a href="${escapeHtml(getBlibliOrderUrl(p))}" target="_blank" rel="noopener noreferrer" class="btn btn-blibli btn-sm btn-pill" style="${canOrderViaWebsite(p) ? '' : 'flex:1;'}" data-blibli-link>Via Blibli ↗</a>` : ''}
              <button type="button" class="btn btn-outline btn-sm btn-pill" data-open-pdp="${escapeHtml(p.id)}">Detail</button>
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

function renderPaymentMethodsShowcase() {
  const el = document.getElementById('paymentMethodsShowcase');
  if (!el) return;
  const banksOk = hasActiveBanks();
  const qrisOk = hasActiveQris();

  if (!banksOk && !qrisOk) {
    el.innerHTML = `
      <div class="contact-card" style="text-align:center;">
        <strong style="display:block;font-size:15px;margin-bottom:4px;">Pembayaran Dikonfirmasi Langsung via WhatsApp</strong>
        <p style="margin:0;font-size:13.5px;color:var(--ink-muted);">Silakan selesaikan checkout lalu hubungi WhatsApp <strong>${escapeHtml(state.settings?.whatsapp || '0819 3028 4485')}</strong> untuk info rekening / QRIS aktif.</p>
      </div>
    `;
    return;
  }

  let html = `<div class="two-col" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:16px;">`;
  if (banksOk) {
    html += `
      <div class="contact-card">
        <h3 style="margin:0 0 10px;font-size:16px;">Transfer Bank Resmi</h3>
        <div style="display:flex;flex-direction:column;gap:10px;">
          ${state.banks
            .map(
              (b) => `
                <div style="display:flex;align-items:center;gap:12px;padding:10px;border:1px solid var(--border-subtle);border-radius:12px;">
                  <img class="bank-logo-img" src="${escapeHtml(getBankLogoPath(b.bank_code))}" alt="${escapeHtml(b.bank_name)}">
                  <div>
                    <strong style="display:block;font-size:13.5px;">${escapeHtml(b.bank_name)}</strong>
                    <span class="tabular-nums" style="font-size:12.5px;color:var(--ink-secondary);">${escapeHtml(b.account_number)} • a.n. ${escapeHtml(b.account_holder)}</span>
                  </div>
                </div>
              `
            )
            .join('')}
        </div>
      </div>
    `;
  }
  if (qrisOk) {
    html += `
      <div class="contact-card" style="text-align:center;">
        <h3 style="margin:0 0 10px;font-size:16px;">QRIS (${escapeHtml(state.settings.qris_merchant_name || 'Kedai-Q')})</h3>
        <img src="${escapeHtml(safeUrl(state.settings.qris_image))}" alt="QRIS Kedai-Q" style="max-width:200px;width:100%;height:auto;margin:0 auto;border-radius:12px;border:1px solid var(--border-subtle);cursor:zoom-in;" data-open-lightbox="${escapeHtml(safeUrl(state.settings.qris_image))}">
      </div>
    `;
  }
  html += `</div>`;
  el.innerHTML = html;
}

/* ==========================================================================
   PDP MODAL, CART DRAWER & 3-STEP CHECKOUT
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
        <h3 style="margin:0 0 8px;font-size:20px;font-weight:700;line-height:1.25;">${escapeHtml(prod.name)}</h3>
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

        ${
          canOrderViaWebsite(prod)
            ? `<div style="display:flex;align-items:center;gap:14px;margin-bottom:16px;">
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
                ${
                  getBlibliOrderUrl(prod)
                    ? `<a href="${escapeHtml(getBlibliOrderUrl(prod))}" target="_blank" rel="noopener noreferrer" class="btn btn-blibli btn-pill btn-block">Pesan via Blibli ↗</a>`
                    : ''
                }
              </div>`
            : `<div style="display:flex;flex-direction:column;gap:8px;">
                ${
                  getBlibliOrderUrl(prod)
                    ? `<p style="margin:0 0 2px;font-size:12.5px;color:var(--ink-muted);">Produk ini tersedia untuk pemesanan melalui toko Blibli resmi Kedai-Q.</p>
                       <a href="${escapeHtml(getBlibliOrderUrl(prod))}" target="_blank" rel="noopener noreferrer" class="btn btn-blibli btn-pill btn-block">Pesan via Blibli ↗</a>`
                    : `<p style="margin:0;font-size:12.5px;color:var(--ink-muted);">Pemesanan online untuk produk ini sedang tidak aktif.</p>`
                }
              </div>`
        }

        <div class="pdp-description">
          <strong style="display:block;color:var(--ink-primary);margin-bottom:6px;">Deskripsi Lengkap Produk</strong>
          ${escapeHtml(prod.description || prod.short_desc || 'Tahu bumbu khas Kedai-Q.')}
        </div>
      </div>
    </div>
  `;
}

function addToCart(productId, variant = '', qty = 1, openDrawerAfter = false) {
  const prod = state.products.find((p) => p.id === productId);
  if (!prod) return;
  if (!canOrderViaWebsite(prod)) {
    showToast('Produk ini hanya tersedia melalui Blibli.', 'error');
    return;
  }
  const chosenVariant = variant || getProductVariants(prod)[0] || '';
  const key = `${prod.id}::${chosenVariant}`;
  const existing = state.cart.find((item) => item.key === key);

  if (existing) existing.qty += qty;
  else {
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
  if (openDrawerAfter) openCartDrawer();
}

function updateCartQty(key, delta) {
  const idx = state.cart.findIndex((i) => i.key === key);
  if (idx === -1) return;
  state.cart[idx].qty += delta;
  if (state.cart[idx].qty <= 0) state.cart.splice(idx, 1);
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
        <a href="menu.html" class="btn btn-primary btn-pill btn-sm">Lihat Menu</a>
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

  footer.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
      <span style="font-size:14px;color:var(--ink-secondary);font-weight:600;">Total Belanja</span>
      <strong class="tabular-nums" style="font-size:20px;color:var(--brand-red);">${formatRupiah(getCartTotal())}</strong>
    </div>
    <button type="button" class="btn btn-primary btn-pill btn-block" id="proceedCheckoutBtn">Lanjut ke Checkout →</button>
  `;
}

function openCheckout() {
  if (!state.cart.length) {
    showToast('Keranjang masih kosong.', 'error');
    return;
  }
  closeOverlay('cartOverlay');
  state.checkout.step = 1;
  state.checkout.placedOrder = null;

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
    return `<div class="stepper-item ${cls}"><span class="stepper-circle">${step > n ? '✓' : n}</span><span>${label}</span></div>`;
  };
  return `<div class="stepper">${item(1, 'Data')}<span class="stepper-line"></span>${item(2, 'Bayar')}<span class="stepper-line"></span>${item(3, 'Konfirmasi WA')}</div>`;
}

function renderCheckout() {
  const wrap = document.getElementById('checkoutContent');
  const titleEl = document.getElementById('checkoutModalTitle');
  const total = getCartTotal();

  if (state.checkout.step === 1) {
    titleEl.textContent = 'Checkout — Data Pengiriman';
    wrap.innerHTML = `
      ${renderStepper(1)}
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
              (i) => `<div style="display:flex;justify-content:space-between;font-size:12.5px;margin-bottom:4px;color:var(--ink-secondary);">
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
      const sel = state.checkout.paymentMethod === 'bank';
      paymentHtml += `
        <div class="pay-option-card ${sel ? 'is-selected' : ''}" data-choose-pay="bank">
          <div class="pay-option-head">
            <label style="display:flex;align-items:center;gap:10px;cursor:pointer;font-weight:800;font-size:14.5px;">
              <input type="radio" name="payMethod" value="bank" ${sel ? 'checked' : ''}>
              <span>Transfer Bank Manual</span>
            </label>
            <span style="font-size:11.5px;font-weight:700;color:var(--brand-orange);">${state.banks.length} Bank Tersedia</span>
          </div>
          ${
            sel
              ? `<div class="bank-choice-list">
                  ${state.banks
                    .map((b) => {
                      const isSel = state.checkout.selectedBankId === b.id;
                      return `<div class="bank-choice-item ${isSel ? 'is-selected' : ''}" data-choose-bank="${escapeHtml(b.id)}">
                        <input type="radio" name="bankAccount" value="${escapeHtml(b.id)}" ${isSel ? 'checked' : ''}>
                        <img class="bank-logo-img" src="${escapeHtml(getBankLogoPath(b.bank_code))}" alt="${escapeHtml(b.bank_name)}">
                        <div style="flex:1;min-width:0;">
                          <div style="font-size:13.5px;font-weight:800;">${escapeHtml(b.bank_name)}</div>
                          <div class="tabular-nums" style="font-size:12.5px;color:var(--ink-secondary);">${escapeHtml(b.account_number)} • a.n. ${escapeHtml(b.account_holder)}</div>
                        </div>
                      </div>`;
                    })
                    .join('')}
                </div>`
              : ''
          }
        </div>
      `;
    }

    if (qrisAvailable) {
      const sel = state.checkout.paymentMethod === 'qris';
      const qrisSrc = safeUrl(state.settings.qris_image);
      paymentHtml += `
        <div class="pay-option-card ${sel ? 'is-selected' : ''}" data-choose-pay="qris">
          <div class="pay-option-head">
            <label style="display:flex;align-items:center;gap:10px;cursor:pointer;font-weight:800;font-size:14.5px;">
              <input type="radio" name="payMethod" value="qris" ${sel ? 'checked' : ''}>
              <span>QRIS (Semua E-Wallet &amp; m-Banking)</span>
            </label>
            <span class="badge badge-discount" style="background:var(--brand-orange);">QRIS Aktif</span>
          </div>
          ${
            sel && qrisSrc
              ? `<div style="margin-top:12px;text-align:center;">
                  <img src="${escapeHtml(qrisSrc)}" alt="QRIS ${escapeHtml(state.settings.qris_merchant_name || 'Kedai-Q')}" style="max-width:210px;width:100%;height:auto;margin:0 auto;border-radius:12px;border:1px solid var(--border-subtle);cursor:zoom-in;" data-open-lightbox="${escapeHtml(qrisSrc)}">
                </div>`
              : ''
          }
        </div>
      `;
    }

    if (!banksAvailable && !qrisAvailable) {
      paymentHtml = `
        <div class="payment-instruction-card" style="text-align:center;">
          <p style="margin:0;font-size:13px;color:var(--ink-muted);">Rekening bank atau QRIS belum diatur oleh admin.</p>
        </div>
      `;
    }

    wrap.innerHTML = `
      ${renderStepper(2)}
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
    detailPaymentHtml = `<div class="payment-instruction-card"><p style="margin:0;font-size:13px;color:var(--ink-secondary);">Klik tombol WhatsApp di bawah untuk mengirim rincian pesanan ke admin Kedai-Q.</p></div>`;
  }

  wrap.innerHTML = `
    ${renderStepper(3)}
    <div class="order-success-hero">
      <div class="success-check"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg></div>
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

  try {
    const saved = await createOrder({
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
    });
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
   OVERLAYS & EVENTS
   ========================================================================== */

function openOverlay(id) {
  const el = document.getElementById(id);
  if (el) {
    el.classList.add('is-open');
    // Push page cleanly left when desktop cart sidebar is open (keep scrollable & clickable)
    if (id === 'cartOverlay') {
      document.body.classList.add('cart-sidebar-open');
    } else {
      document.body.style.overflow = 'hidden';
    }
  }
}

function closeOverlay(id) {
  const el = document.getElementById(id);
  if (el) {
    el.classList.remove('is-open');
    if (id === 'cartOverlay') {
      document.body.classList.remove('cart-sidebar-open');
    }
    const blockingOpen = [...document.querySelectorAll('.overlay.is-open')].some(
      (ov) => ov.id !== 'cartOverlay'
    );
    if (!blockingOpen) document.body.style.overflow = '';
  }
}

function bindGlobalEvents() {
  const syncSearch = (val) => {
    state.searchQuery = val;
    const dIn = document.getElementById('desktopSearchInput');
    const mIn = document.getElementById('mobileSearchInput');
    if (dIn && dIn.value !== val) dIn.value = val;
    if (mIn && mIn.value !== val) mIn.value = val;
    if (PAGE === 'menu') renderMenuProducts();
  };

  document.getElementById('desktopSearchInput')?.addEventListener('input', (e) => syncSearch(e.target.value));
  document.getElementById('mobileSearchInput')?.addEventListener('input', (e) => syncSearch(e.target.value));
  document.getElementById('mobileSearchInput')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && PAGE === 'home') {
      window.location.href = `menu.html?q=${encodeURIComponent(e.target.value.trim())}`;
    }
  });

  ['desktopCartBtn', 'mobileCartBtn', 'mobileBottomCartBtn'].forEach((id) => {
    document.getElementById(id)?.addEventListener('click', openCartDrawer);
  });

  document.getElementById('lightboxCloseBtn')?.addEventListener('click', () => closeOverlay('lightboxOverlay'));
  document.querySelectorAll('.overlay').forEach((ov) => {
    ov.addEventListener('click', (e) => {
      if (e.target === ov) closeOverlay(ov.id);
    });
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') document.querySelectorAll('.overlay.is-open').forEach((ov) => closeOverlay(ov.id));
  });

  document.addEventListener('click', async (e) => {
    const closeBtn = e.target.closest('[data-close-modal]');
    if (closeBtn) {
      closeOverlay(closeBtn.dataset.closeModal);
      return;
    }

    const lightboxTrigger = e.target.closest('[data-open-lightbox]');
    if (lightboxTrigger) {
      document.getElementById('lightboxImg').src = lightboxTrigger.dataset.openLightbox;
      openOverlay('lightboxOverlay');
      return;
    }

    const catTrigger = e.target.closest('[data-select-cat]');
    if (catTrigger && PAGE === 'menu') {
      state.activeCategory = catTrigger.dataset.selectCat;
      renderCircleCategories();
      renderMenuProducts();
      const url = new URL(window.location.href);
      if (state.activeCategory === 'all') url.searchParams.delete('cat');
      else url.searchParams.set('cat', state.activeCategory);
      window.history.replaceState({}, '', url);
      return;
    }

    const quickAdd = e.target.closest('[data-quick-add]');
    if (quickAdd) {
      addToCart(quickAdd.dataset.quickAdd, '', 1, true);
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

  document.addEventListener('submit', (e) => {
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

    if (e.target.id === 'contactWaForm') {
      e.preventDefault();
      const name = document.getElementById('ctName').value.trim();
      const topic = document.getElementById('ctTopic').value;
      const msg = document.getElementById('ctMsg').value.trim();
      const wa = buildGeneralWaLink(
        state.settings?.whatsapp || '0819 3028 4485',
        `Halo *Kedai-Q*!\nNama: ${name}\nTopik: ${topic}\n\n${msg}`
      );
      window.open(wa, '_blank', 'noopener');
    }
  });
}

init();
