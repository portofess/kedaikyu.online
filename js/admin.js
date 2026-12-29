import {
  getBackendMode,
  getAdminSession,
  signInAdmin,
  signInAdminWithGoogle,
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
  updateOrderStatus,
  deleteOrder,
  uploadImage,
  resetLocalPreviewData,
} from './db.js';
import { BANK_CATALOG, getBankMeta, getBankLogoPath } from './banks.js';
import {
  escapeHtml,
  formatRupiah,
  slugify,
  buildGeneralWaLink,
  formatDateTime,
  showToast,
  safeUrl,
} from './utils.js';

const GOOGLE_ICON_SVG = `<svg width="17" height="17" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.6 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.3-2.3 4.3-4.1 5.6l6.2 5.2C36.9 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>`;

const state = {
  session: null,
  mode: getBackendMode(),
  activeTab: 'payments',
  data: null,
  bankForm: {
    id: null,
    bank_code: '',
    account_number: '',
    account_holder: '',
    is_active: true,
  },
  editingProductId: null,
  productDraftImages: [],
};

const root = document.getElementById('adminRoot');

async function init() {
  try {
    state.session = await getAdminSession();
    if (!state.session) {
      renderLogin();
      return;
    }
    await loadAndRenderDashboard();
  } catch (err) {
    console.error(err);
    renderLogin(err.message);
  }
}

async function loadAndRenderDashboard() {
  state.data = await getAdminBundle();
  state.mode = state.data.mode;
  const fav = document.getElementById('adminFavicon');
  if (fav && safeUrl(state.data.settings?.store_logo)) {
    fav.href = safeUrl(state.data.settings.store_logo);
  }
  renderAdminShell();
}

/* ==========================================================================
   HIDDEN ADMIN LOGIN SCREEN (Default: admin / admin123, editable in Settings)
   ========================================================================== */

function renderLogin(errorMsg = '') {
  const isSupabase = getBackendMode() === 'supabase';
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

        <div style="display:flex;align-items:center;gap:10px;margin:14px 0;font-size:11.5px;color:var(--ink-muted);font-weight:600;">
          <span style="flex:1;height:1px;background:var(--border-subtle);"></span>
          <span>atau autentikasi Google</span>
          <span style="flex:1;height:1px;background:var(--border-subtle);"></span>
        </div>

        <button type="button" id="adminGoogleLoginBtn" class="btn btn-google" style="width:100%;min-height:44px;">
          ${GOOGLE_ICON_SVG}
          <span>Masuk dengan Akun Google</span>
        </button>

        ${
          !isSupabase
            ? `<div style="margin-top:10px;padding:10px 12px;border-radius:10px;background:#FFF7ED;border:1px solid #FED7AA;font-size:11.5px;color:#9A3412;line-height:1.45;">
                Login Google memakai <strong>Google OAuth asli</strong> (bukan simulasi). Isi <code>SUPABASE_URL</code> &amp; <code>SUPABASE_ANON_KEY</code> di <code>js/config.js</code> dan aktifkan Google Provider di Supabase untuk mengaktifkannya.
              </div>`
            : ''
        }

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
      await loadAndRenderDashboard();
    } catch (err) {
      renderLogin(err.message || 'Username atau password salah.');
    }
  });

  document.getElementById('adminGoogleLoginBtn')?.addEventListener('click', async () => {
    try {
      await signInAdminWithGoogle();
    } catch (err) {
      renderLogin(err.message || 'Gagal login Google Admin.');
    }
  });
}

/* ==========================================================================
   MAIN ADMIN SHELL & STATS
   ========================================================================== */

function renderAdminShell() {
  const { settings, bank_accounts, products, orders } = state.data;
  const activeBanksCount = bank_accounts.filter((b) => b.is_active).length;
  const qrisVisible = Boolean(settings.qris_active && settings.qris_image);
  const logoSrc = safeUrl(settings.store_logo);

  root.innerHTML = `
    <div class="admin-shell">
      <header class="admin-topbar">
        <div class="admin-topbar-brand">
          ${
            logoSrc
              ? `<span style="background:#fff;border-radius:8px;padding:2px 6px;height:32px;display:inline-flex;align-items:center;"><img src="${escapeHtml(logoSrc)}" alt="Logo" style="height:26px;width:auto;object-fit:contain;"></span>`
              : `<span style="width:30px;height:30px;border-radius:8px;background:var(--brand-gradient);display:inline-flex;align-items:center;justify-content:center;font-weight:900;">Q</span>`
          }
          <span>Admin ${escapeHtml(settings.store_name || 'Kedai-Q')}</span>
          <span class="admin-mode-pill ${state.mode === 'supabase' ? 'is-live' : ''}">
            ${state.mode === 'supabase' ? 'Supabase Live' : 'Mode Preview Lokal'}
          </span>
        </div>
        <div style="display:flex;align-items:center;gap:8px;">
          <a href="index.html" target="_blank" class="btn btn-outline btn-sm" style="background:rgba(255,255,255,0.1);color:#fff;border-color:rgba(255,255,255,0.2);">Lihat Toko ↗</a>
          <button type="button" id="logoutBtn" class="btn btn-danger btn-sm">Keluar</button>
        </div>
      </header>

      <main class="admin-layout">
        ${
          state.mode === 'local'
            ? `<div class="alert-banner">
                <div><strong>Info Supabase:</strong> Saat ini data berjalan di Mode Preview Lokal. Isi <code>SUPABASE_URL</code> &amp; <code>SUPABASE_ANON_KEY</code> di <code>js/config.js</code> dan jalankan <code>supabase/schema.sql</code> untuk database &amp; Google OAuth online.</div>
                <button type="button" class="btn btn-outline btn-sm" id="resetLocalBtn">Reset Demo Lokal</button>
              </div>`
            : ''
        }

        <div class="stat-grid">
          <div class="stat-card">
            <div class="stat-label">Rekening Bank Aktif</div>
            <div class="stat-value tabular-nums">${activeBanksCount}</div>
            <div class="stat-note" style="color:${activeBanksCount > 0 ? 'var(--success)' : 'var(--ink-muted)'};">
              ${activeBanksCount > 0 ? '● Tampil di Checkout' : '○ Tersembunyi (belum ada bank)'}
            </div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Status QRIS</div>
            <div class="stat-value" style="font-size:19px;">${qrisVisible ? 'Aktif' : 'Tersembunyi'}</div>
            <div class="stat-note" style="color:${qrisVisible ? 'var(--success)' : 'var(--ink-muted)'};">
              ${qrisVisible ? '● Gambar QRIS Tampil' : '○ Upload QRIS agar tampil'}
            </div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Total Produk</div>
            <div class="stat-value tabular-nums">${products.length}</div>
            <div class="stat-note" style="color:var(--brand-orange);">Zero-Crop Aktif</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Pesanan Masuk</div>
            <div class="stat-value tabular-nums">${orders.length}</div>
            <div class="stat-note" style="color:var(--ink-muted);">Konfirmasi via WA</div>
          </div>
        </div>

        <nav class="admin-tabs">
          <button type="button" class="admin-tab-btn ${state.activeTab === 'payments' ? 'is-active' : ''}" data-tab="payments">💳 Pembayaran (Bank &amp; QRIS)</button>
          <button type="button" class="admin-tab-btn ${state.activeTab === 'products' ? 'is-active' : ''}" data-tab="products">🍲 Produk &amp; Katalog (${products.length})</button>
          <button type="button" class="admin-tab-btn ${state.activeTab === 'categories' ? 'is-active' : ''}" data-tab="categories">🏷️ Kategori</button>
          <button type="button" class="admin-tab-btn ${state.activeTab === 'orders' ? 'is-active' : ''}" data-tab="orders">📦 Pesanan (${orders.length})</button>
          <button type="button" class="admin-tab-btn ${state.activeTab === 'settings' ? 'is-active' : ''}" data-tab="settings">⚙️ Pengaturan, Logo &amp; Akun Admin</button>
        </nav>

        <div id="adminTabContent"></div>
      </main>
    </div>
  `;

  document.getElementById('logoutBtn').addEventListener('click', async () => {
    await signOutAdmin();
    state.session = null;
    renderLogin();
  });

  document.getElementById('resetLocalBtn')?.addEventListener('click', async () => {
    if (!confirm('Reset data preview lokal kembali ke awal?')) return;
    resetLocalPreviewData();
    await loadAndRenderDashboard();
    showToast('Data preview lokal direset.', 'success');
  });

  document.querySelectorAll('[data-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.activeTab = btn.dataset.tab;
      renderAdminShell();
    });
  });

  renderActiveTab();
}

function renderActiveTab() {
  const el = document.getElementById('adminTabContent');
  if (state.activeTab === 'payments') renderPaymentsTab(el);
  else if (state.activeTab === 'products') renderProductsTab(el);
  else if (state.activeTab === 'categories') renderCategoriesTab(el);
  else if (state.activeTab === 'orders') renderOrdersTab(el);
  else if (state.activeTab === 'settings') renderSettingsTab(el);
}

/* ==========================================================================
   TAB 1: PEMBAYARAN — AUTO BANK LOGO PICKER + CONDITIONAL QRIS UPLOAD
   ========================================================================== */

function renderPaymentsTab(container) {
  const { settings, bank_accounts } = state.data;
  const bf = state.bankForm;
  const selectedMeta = bf.bank_code ? getBankMeta(bf.bank_code) : null;

  const groupedBanks = BANK_CATALOG.reduce((acc, b) => {
    (acc[b.group] ||= []).push(b);
    return acc;
  }, {});

  const bankOptionsHtml = Object.entries(groupedBanks)
    .map(
      ([group, items]) => `
        <optgroup label="${escapeHtml(group)}">
          ${items
            .map(
              (b) =>
                `<option value="${escapeHtml(b.code)}" ${bf.bank_code === b.code ? 'selected' : ''}>${escapeHtml(b.name)}</option>`
            )
            .join('')}
        </optgroup>
      `
    )
    .join('');

  container.innerHTML = `
    <div class="two-col">
      <div class="panel-card">
        <h2 class="panel-title">1. Rekening Transfer Bank</h2>
        <p class="panel-sub">
          Pilih nama bank → <strong>logo bank otomatis muncul</strong> → masukkan nomor rekening &amp; atas nama. Opsi Transfer Bank di halaman checkout baru tampil setelah ada minimal 1 rekening aktif.
        </p>

        <form id="bankForm">
          <div class="form-group">
            <label class="form-label" for="bankSelect">Pilih Bank / E-Wallet *</label>
            <select class="form-select" id="bankSelect" required>
              <option value="">-- Pilih Bank Terlebih Dahulu --</option>
              ${bankOptionsHtml}
            </select>
          </div>

          <div id="bankAutoLogoArea">
            ${
              selectedMeta
                ? `
                  <div class="bank-preview-banner">
                    <img src="${escapeHtml(getBankLogoPath(selectedMeta.code))}" alt="${escapeHtml(selectedMeta.name)}">
                    <div>
                      <div style="font-size:14px;font-weight:800;">${escapeHtml(selectedMeta.name)}</div>
                      <div style="font-size:12px;color:var(--brand-orange);font-weight:600;">✓ Logo bank otomatis terpasang. Silakan isi nomor rekening di bawah:</div>
                    </div>
                  </div>
                  <div class="form-group">
                    <label class="form-label" for="bankAccNum">Nomor Rekening *</label>
                    <input class="form-input tabular-nums" id="bankAccNum" required placeholder="Contoh: 1234567890" value="${escapeHtml(bf.account_number)}">
                  </div>
                  <div class="form-group">
                    <label class="form-label" for="bankAccHolder">Atas Nama (Pemilik Rekening) *</label>
                    <input class="form-input" id="bankAccHolder" required placeholder="Contoh: Kedai-Q / Nama Pemilik" value="${escapeHtml(bf.account_holder)}">
                  </div>
                  <div class="form-group">
                    <label style="display:flex;align-items:center;gap:8px;font-size:13px;font-weight:700;cursor:pointer;">
                      <input type="checkbox" id="bankIsActive" ${bf.is_active ? 'checked' : ''}>
                      <span>Tampilkan rekening ini di halaman pembayaran pembeli</span>
                    </label>
                  </div>
                  <div style="display:flex;gap:8px;">
                    <button type="submit" class="btn btn-primary">${bf.id ? 'Update Rekening' : '+ Simpan Rekening Bank'}</button>
                    ${bf.id ? `<button type="button" class="btn btn-outline" id="cancelBankEditBtn">Batal</button>` : ''}
                  </div>
                `
                : `<div style="padding:14px;border-radius:12px;background:var(--bg-card-subtle);font-size:12.5px;color:var(--ink-muted);">
                    Pilih bank pada menu di atas agar logo bank otomatis muncul dan kolom nomor rekening terbuka.
                  </div>`
            }
          </div>
        </form>

        <hr style="border:none;border-top:1px solid var(--border-subtle);margin:20px 0;">

        <h3 style="margin:0 0 12px;font-size:14.5px;font-weight:800;">Daftar Rekening Tersimpan (${bank_accounts.length})</h3>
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
            : `<div style="padding:16px;border-radius:12px;border:1px dashed var(--border-input);text-align:center;font-size:13px;color:var(--ink-muted);">
                Belum ada rekening bank. Opsi Transfer Bank saat ini <strong>tidak tampil</strong> di halaman pembeli.
              </div>`
        }
      </div>

      <div class="panel-card">
        <h2 class="panel-title">2. Pembayaran QRIS</h2>
        <p class="panel-sub">
          Opsi QRIS di halaman checkout <strong>hanya muncul setelah gambar QRIS di-upload dan diaktifkan</strong>. Gambar QRIS disimpan penuh tanpa crop agar 100% bisa di-scan.
        </p>

        <div class="qris-upload-preview">
          ${
            settings.qris_image
              ? `
                <img src="${escapeHtml(safeUrl(settings.qris_image))}" alt="Preview QRIS Kedai-Q">
                <div>
                  <span class="status-pill ${settings.qris_active ? 'is-on' : 'is-off'}">
                    ${settings.qris_active ? '● QRIS Aktif &amp; Tampil di Checkout' : '○ QRIS Ter-upload tapi Nonaktif'}
                  </span>
                </div>
              `
              : `
                <div style="font-size:32px;margin-bottom:6px;">📱</div>
                <strong style="display:block;font-size:14px;margin-bottom:4px;">Belum Ada Gambar QRIS</strong>
                <p style="margin:0;font-size:12.5px;color:var(--ink-muted);">Upload gambar QRIS Anda di bawah ini agar metode QRIS muncul di checkout.</p>
              `
          }
        </div>

        <form id="qrisForm">
          <div class="form-group">
            <label class="form-label" for="qrisFileInput">Upload Gambar QRIS (JPG/PNG/WEBP, Tanpa Crop)</label>
            <input class="form-input" id="qrisFileInput" type="file" accept="image/jpeg,image/png,image/webp">
          </div>
          <div class="form-group">
            <label class="form-label" for="qrisMerchant">Nama Merchant QRIS</label>
            <input class="form-input" id="qrisMerchant" value="${escapeHtml(settings.qris_merchant_name || 'Kedai-Q')}" placeholder="Kedai-Q">
          </div>
          <div class="form-group">
            <label class="form-label" for="qrisNotes">Catatan Instruksi QRIS</label>
            <textarea class="form-textarea" id="qrisNotes" style="min-height:74px;">${escapeHtml(settings.qris_notes || '')}</textarea>
          </div>
          <div class="form-group">
            <label style="display:flex;align-items:center;gap:8px;font-size:13px;font-weight:700;cursor:pointer;">
              <input type="checkbox" id="qrisActiveToggle" ${settings.qris_active ? 'checked' : ''} ${!settings.qris_image ? 'disabled' : ''}>
              <span>Aktifkan &amp; tampilkan QRIS di halaman checkout</span>
            </label>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="submit" class="btn btn-primary" id="saveQrisBtn">Simpan Pengaturan QRIS</button>
            ${settings.qris_image ? `<button type="button" class="btn btn-danger" id="removeQrisBtn">Hapus Gambar QRIS</button>` : ''}
          </div>
        </form>
      </div>
    </div>
  `;

  document.getElementById('bankSelect').addEventListener('change', (e) => {
    state.bankForm.bank_code = e.target.value;
    renderPaymentsTab(container);
  });

  document.getElementById('cancelBankEditBtn')?.addEventListener('click', () => {
    state.bankForm = { id: null, bank_code: '', account_number: '', account_holder: '', is_active: true };
    renderPaymentsTab(container);
  });

  document.getElementById('bankForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!state.bankForm.bank_code) {
      showToast('Pilih bank terlebih dahulu.', 'error');
      return;
    }
    const meta = getBankMeta(state.bankForm.bank_code);
    try {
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
      await loadAndRenderDashboard();
      showToast(`Rekening ${meta.name} berhasil disimpan!`, 'success');
    } catch (err) {
      showToast('Gagal menyimpan rekening: ' + err.message, 'error');
    }
  });

  container.querySelectorAll('[data-edit-bank]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const b = state.data.bank_accounts.find((x) => x.id === btn.dataset.editBank);
      if (!b) return;
      state.bankForm = {
        id: b.id,
        bank_code: b.bank_code,
        account_number: b.account_number,
        account_holder: b.account_holder,
        is_active: b.is_active,
      };
      renderPaymentsTab(container);
    });
  });

  container.querySelectorAll('[data-toggle-bank]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const b = state.data.bank_accounts.find((x) => x.id === btn.dataset.toggleBank);
      if (!b) return;
      try {
        await saveBankAccount({ ...b, is_active: !b.is_active });
        await loadAndRenderDashboard();
        showToast('Status rekening diperbarui.', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });

  container.querySelectorAll('[data-del-bank]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!confirm('Hapus rekening bank ini?')) return;
      try {
        await deleteBankAccount(btn.dataset.delBank);
        await loadAndRenderDashboard();
        showToast('Rekening bank dihapus.', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });

  document.getElementById('qrisForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const saveBtn = document.getElementById('saveQrisBtn');
    saveBtn.disabled = true;
    saveBtn.textContent = 'Menyimpan...';

    try {
      const file = document.getElementById('qrisFileInput').files[0];
      let qrisUrl = settings.qris_image || '';
      let autoActivate = document.getElementById('qrisActiveToggle').checked;

      if (file) {
        qrisUrl = await uploadImage(file, 'qris');
        autoActivate = true;
      }

      await saveStoreSettings({
        qris_image: qrisUrl,
        qris_merchant_name: document.getElementById('qrisMerchant').value.trim() || 'Kedai-Q',
        qris_notes: document.getElementById('qrisNotes').value.trim(),
        qris_active: Boolean(qrisUrl) && autoActivate,
      });

      await loadAndRenderDashboard();
      showToast(qrisUrl ? 'QRIS berhasil disimpan & siap tampil di checkout!' : 'Pengaturan QRIS disimpan.', 'success');
    } catch (err) {
      showToast('Gagal upload QRIS: ' + err.message, 'error');
      saveBtn.disabled = false;
      saveBtn.textContent = 'Simpan Pengaturan QRIS';
    }
  });

  document.getElementById('removeQrisBtn')?.addEventListener('click', async () => {
    if (!confirm('Hapus gambar QRIS? Opsi QRIS akan otomatis disembunyikan dari halaman pembeli.')) return;
    try {
      await saveStoreSettings({ qris_image: '', qris_active: false });
      await loadAndRenderDashboard();
      showToast('Gambar QRIS dihapus & disembunyikan dari pembeli.', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
}

/* ==========================================================================
   TAB 2: PRODUK & KATALOG (FULL CRUD + MULTI-IMAGE ZERO-CROP)
   ========================================================================== */

function renderProductsTab(container) {
  const { products, categories } = state.data;
  const editing = state.editingProductId
    ? products.find((p) => p.id === state.editingProductId)
    : null;

  if (editing && !state.productDraftImages.length && Array.isArray(editing.images_json)) {
    state.productDraftImages = [...editing.images_json];
  }

  container.innerHTML = `
    <div class="panel-card">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:14px;">
        <div>
          <h2 class="panel-title">${editing ? 'Edit Produk' : 'Tambah Produk Baru'}</h2>
          <p class="panel-sub" style="margin:0;">Upload foto produk tanpa crop — seluruh gambar tampil penuh tanpa terpotong beserta deskripsi lengkap.</p>
        </div>
        ${editing ? `<button type="button" class="btn btn-outline btn-sm" id="cancelProdEditBtn">+ Buat Produk Baru</button>` : ''}
      </div>

      <form id="productForm" class="form-grid">
        <div class="form-group">
          <label class="form-label" for="pName">Nama Produk *</label>
          <input class="form-input" id="pName" required value="${escapeHtml(editing?.name || '')}" placeholder="Contoh: Tahu Bumbu Original Kedai-Q">
        </div>
        <div class="form-group">
          <label class="form-label" for="pCategory">Kategori</label>
          <select class="form-select" id="pCategory">
            <option value="">-- Pilih Kategori --</option>
            ${categories
              .map(
                (c) =>
                  `<option value="${escapeHtml(c.id)}" ${editing?.category_id === c.id ? 'selected' : ''}>${escapeHtml(c.name)}</option>`
              )
              .join('')}
          </select>
        </div>
        <div class="form-group">
          <label class="form-label" for="pPrice">Harga Jual (Rp) *</label>
          <input class="form-input tabular-nums" id="pPrice" type="number" min="0" required value="${editing?.price ?? ''}" placeholder="25000">
        </div>
        <div class="form-group">
          <label class="form-label" for="pOrigPrice">Harga Coret / Normal (Opsional)</label>
          <input class="form-input tabular-nums" id="pOrigPrice" type="number" min="0" value="${editing?.original_price ?? ''}" placeholder="30000">
        </div>
        <div class="form-group">
          <label class="form-label" for="pVariants">Varian (pisahkan dengan koma)</label>
          <input class="form-input" id="pVariants" value="${escapeHtml((editing?.variants_json || []).join(', '))}" placeholder="Original, Pedas Level 1, Pedas Level 2">
        </div>
        <div class="form-group">
          <label class="form-label" for="pStock">Stok &amp; Berat (gram)</label>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <input class="form-input tabular-nums" id="pStock" type="number" min="0" value="${editing?.stock ?? 50}" placeholder="Stok">
            <input class="form-input tabular-nums" id="pWeight" type="number" min="0" value="${editing?.weight_gram ?? 250}" placeholder="Berat (gr)">
          </div>
        </div>
        <div class="form-group full">
          <label class="form-label">Foto Produk (Zero-Crop — Upload File atau Tempel URL Gambar)</label>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <input class="form-input" style="flex:1;min-width:220px;" id="pImageFile" type="file" accept="image/*" multiple>
            <input class="form-input" style="flex:1;min-width:220px;" id="pImageUrlInput" type="url" placeholder="Atau tempel URL gambar lalu klik + Tambah URL">
            <button type="button" class="btn btn-outline" id="addImgUrlBtn">+ Tambah URL</button>
          </div>
          <div class="prod-img-strip" id="prodImgStrip"></div>
        </div>
        <div class="form-group full">
          <label class="form-label" for="pShortDesc">Ringkasan Singkat (1–2 baris untuk kartu Terlaris)</label>
          <input class="form-input" id="pShortDesc" value="${escapeHtml(editing?.short_desc || '')}" placeholder="Tahu bumbu gurih khas Kedai-Q siap santap...">
        </div>
        <div class="form-group full">
          <label class="form-label" for="pDesc">Deskripsi Lengkap Produk</label>
          <textarea class="form-textarea" id="pDesc" style="min-height:150px;" placeholder="Tulis deskripsi lengkap produk di sini...">${escapeHtml(editing?.description || '')}</textarea>
        </div>
        <div class="form-group full" style="display:flex;gap:18px;flex-wrap:wrap;">
          <label style="display:flex;align-items:center;gap:6px;font-size:13px;font-weight:700;">
            <input type="checkbox" id="pBest" ${editing?.is_bestseller ? 'checked' : ''}> Menu Terlaris
          </label>
          <label style="display:flex;align-items:center;gap:6px;font-size:13px;font-weight:700;">
            <input type="checkbox" id="pNew" ${editing ? (editing.is_new ? 'checked' : '') : 'checked'}> Label Baru
          </label>
          <label style="display:flex;align-items:center;gap:6px;font-size:13px;font-weight:700;">
            <input type="checkbox" id="pActive" ${editing ? (editing.is_active ? 'checked' : '') : 'checked'}> Tampilkan di Toko
          </label>
        </div>
        <div class="form-group full">
          <button type="submit" class="btn btn-primary" id="saveProdBtn">${editing ? 'Simpan Perubahan Produk' : '+ Simpan Produk'}</button>
        </div>
      </form>
    </div>

    <div class="panel-card">
      <h2 class="panel-title">Daftar Produk (${products.length})</h2>
      <p class="panel-sub">Semua foto ditampilkan utuh tanpa crop.</p>
      ${products
        .map((p) => {
          const thumb = safeUrl((p.images_json || [])[0], 'assets/images/tahu-bumbu-original.jpg');
          return `
            <div class="item-row">
              <div class="item-thumb no-crop-frame">
                <img src="${escapeHtml(thumb)}" alt="${escapeHtml(p.name)}">
              </div>
              <div style="flex:1;min-width:200px;">
                <div style="font-size:14px;font-weight:800;">${escapeHtml(p.name)}</div>
                <div style="font-size:13px;color:var(--brand-red);font-weight:800;" class="tabular-nums">
                  ${formatRupiah(p.price)}
                  ${p.original_price ? `<span style="color:var(--ink-muted);text-decoration:line-through;font-weight:500;margin-left:6px;">${formatRupiah(p.original_price)}</span>` : ''}
                </div>
                <div style="font-size:12px;color:var(--ink-muted);">Stok: ${p.stock} • Foto: ${(p.images_json || []).length} • ${p.is_bestseller ? '★ Terlaris • ' : ''}${p.is_active ? 'Aktif' : 'Nonaktif'}</div>
              </div>
              <div style="display:flex;gap:6px;">
                <button type="button" class="btn btn-outline btn-sm" data-edit-prod="${escapeHtml(p.id)}">Edit</button>
                <button type="button" class="btn btn-danger btn-sm" data-del-prod="${escapeHtml(p.id)}">Hapus</button>
              </div>
            </div>
          `;
        })
        .join('')}
    </div>
  `;

  const renderDraftImgs = () => {
    const strip = document.getElementById('prodImgStrip');
    strip.innerHTML = state.productDraftImages
      .map(
        (src, idx) => `
          <div class="prod-img-chip">
            <img src="${escapeHtml(safeUrl(src))}" alt="Foto ${idx + 1}">
            <button type="button" class="prod-img-remove" data-rem-draft-img="${idx}" title="Hapus foto">×</button>
          </div>
        `
      )
      .join('');
    strip.querySelectorAll('[data-rem-draft-img]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.productDraftImages.splice(Number(btn.dataset.remDraftImg), 1);
        renderDraftImgs();
      });
    });
  };
  renderDraftImgs();

  document.getElementById('pImageFile').addEventListener('change', async (e) => {
    const files = Array.from(e.target.files || []);
    for (const f of files) {
      try {
        const url = await uploadImage(f, 'products');
        state.productDraftImages.push(url);
        renderDraftImgs();
        showToast('Foto berhasil diunggah tanpa crop.', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    }
    e.target.value = '';
  });

  document.getElementById('addImgUrlBtn').addEventListener('click', () => {
    const input = document.getElementById('pImageUrlInput');
    const url = input.value.trim();
    if (!url || !safeUrl(url)) {
      showToast('Masukkan URL gambar yang valid (https://...)', 'error');
      return;
    }
    state.productDraftImages.push(url);
    input.value = '';
    renderDraftImgs();
  });

  document.getElementById('cancelProdEditBtn')?.addEventListener('click', () => {
    state.editingProductId = null;
    state.productDraftImages = [];
    renderProductsTab(container);
  });

  document.getElementById('productForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = document.getElementById('pName').value.trim();
    const variants = document
      .getElementById('pVariants')
      .value.split(',')
      .map((v) => v.trim())
      .filter(Boolean);

    try {
      await saveProduct({
        id: state.editingProductId,
        name,
        slug: editing?.slug || slugify(name) + '-' + String(Date.now()).slice(-4),
        category_id: document.getElementById('pCategory').value || null,
        price: Number(document.getElementById('pPrice').value) || 0,
        original_price: Number(document.getElementById('pOrigPrice').value) || null,
        variants_json: variants,
        stock: Number(document.getElementById('pStock').value) || 0,
        weight_gram: Number(document.getElementById('pWeight').value) || 250,
        short_desc: document.getElementById('pShortDesc').value.trim(),
        description: document.getElementById('pDesc').value.trim(),
        images_json: state.productDraftImages.length
          ? state.productDraftImages
          : ['assets/images/tahu-bumbu-original.jpg'],
        is_bestseller: document.getElementById('pBest').checked,
        is_new: document.getElementById('pNew').checked,
        is_active: document.getElementById('pActive').checked,
        rating: editing?.rating ?? 4.9,
        sold_count: editing?.sold_count ?? 0,
      });

      state.editingProductId = null;
      state.productDraftImages = [];
      await loadAndRenderDashboard();
      showToast('Produk berhasil disimpan!', 'success');
    } catch (err) {
      showToast('Gagal menyimpan produk: ' + err.message, 'error');
    }
  });

  container.querySelectorAll('[data-edit-prod]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const p = state.data.products.find((x) => x.id === btn.dataset.editProd);
      if (!p) return;
      state.editingProductId = p.id;
      state.productDraftImages = Array.isArray(p.images_json) ? [...p.images_json] : [];
      renderProductsTab(container);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });

  container.querySelectorAll('[data-del-prod]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!confirm('Hapus produk ini?')) return;
      try {
        await deleteProduct(btn.dataset.delProd);
        await loadAndRenderDashboard();
        showToast('Produk dihapus.', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });
}

/* ==========================================================================
   TAB 3: KATEGORI
   ========================================================================== */

function renderCategoriesTab(container) {
  const { categories } = state.data;
  container.innerHTML = `
    <div class="two-col">
      <div class="panel-card">
        <h2 class="panel-title">Tambah Kategori Menu</h2>
        <p class="panel-sub">Kelompokkan produk agar katalog mudah dijelajahi pembeli.</p>
        <form id="catForm">
          <div class="form-group">
            <label class="form-label" for="cName">Nama Kategori *</label>
            <input class="form-input" id="cName" required placeholder="Contoh: Paket Hemat">
          </div>
          <div class="form-group">
            <label class="form-label" for="cImgFile">Gambar Kategori (Opsional, Tanpa Crop)</label>
            <input class="form-input" id="cImgFile" type="file" accept="image/*">
          </div>
          <button type="submit" class="btn btn-primary">+ Tambah Kategori</button>
        </form>
      </div>
      <div class="panel-card">
        <h2 class="panel-title">Daftar Kategori (${categories.length})</h2>
        <p class="panel-sub">Kategori tampil di menu filter &amp; shortcut mobile.</p>
        ${categories
          .map(
            (c) => `
              <div class="item-row">
                <div class="item-thumb no-crop-frame" style="width:52px;height:52px;">
                  <img src="${escapeHtml(safeUrl(c.image, 'assets/images/tahu-bumbu-original.jpg'))}" alt="${escapeHtml(c.name)}">
                </div>
                <div style="flex:1;">
                  <strong style="font-size:14px;">${escapeHtml(c.name)}</strong>
                  <div style="font-size:12px;color:var(--ink-muted);">/${escapeHtml(c.slug)}</div>
                </div>
                <button type="button" class="btn btn-danger btn-sm" data-del-cat="${escapeHtml(c.id)}">Hapus</button>
              </div>
            `
          )
          .join('')}
      </div>
    </div>
  `;

  document.getElementById('catForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = document.getElementById('cName').value.trim();
    const file = document.getElementById('cImgFile').files[0];
    try {
      const imgUrl = file ? await uploadImage(file, 'categories') : 'assets/images/tahu-bumbu-original.jpg';
      await saveCategory({
        name,
        slug: slugify(name) + '-' + String(Date.now()).slice(-3),
        image: imgUrl,
        sort_order: categories.length + 1,
        is_active: true,
      });
      await loadAndRenderDashboard();
      showToast('Kategori ditambahkan.', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  container.querySelectorAll('[data-del-cat]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!confirm('Hapus kategori ini?')) return;
      try {
        await deleteCategory(btn.dataset.delCat);
        await loadAndRenderDashboard();
        showToast('Kategori dihapus.', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });
}

/* ==========================================================================
   TAB 4: PESANAN MASUK
   ========================================================================== */

function renderOrdersTab(container) {
  const { orders } = state.data;
  const statuses = [
    { val: 'pending', label: 'Menunggu Pembayaran' },
    { val: 'confirmed', label: 'Pembayaran Terkonfirmasi' },
    { val: 'processing', label: 'Sedang Diproses' },
    { val: 'shipped', label: 'Dikirim' },
    { val: 'completed', label: 'Selesai' },
    { val: 'cancelled', label: 'Dibatalkan' },
  ];

  container.innerHTML = `
    <div class="panel-card">
      <h2 class="panel-title">Daftar Pesanan Masuk (${orders.length})</h2>
      <p class="panel-sub">Pesanan yang dibuat pembeli di halaman checkout otomatis tercatat di sini.</p>

      ${
        orders.length
          ? orders
              .map((o) => {
                const replyWa = buildGeneralWaLink(
                  o.customer_phone,
                  `Halo kak ${o.customer_name}, pesanan ${o.order_code} di Kedai-Q sudah kami terima. Terima kasih!`
                );
                return `
                  <div class="order-card">
                    <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap;margin-bottom:10px;">
                      <div>
                        <strong class="tabular-nums" style="font-size:15px;">${escapeHtml(o.order_code)}</strong>
                        <span style="font-size:12px;color:var(--ink-muted);margin-left:8px;">${escapeHtml(formatDateTime(o.created_at))}</span>
                      </div>
                      <strong class="tabular-nums" style="font-size:16px;color:var(--brand-red);">${formatRupiah(o.total_amount)}</strong>
                    </div>

                    <div style="font-size:13px;margin-bottom:8px;color:var(--ink-secondary);">
                      <strong>${escapeHtml(o.customer_name)}</strong> (${escapeHtml(o.customer_phone)})<br>
                      ${escapeHtml(o.customer_address)}
                      ${o.notes ? `<br><em>Catatan: ${escapeHtml(o.notes)}</em>` : ''}
                    </div>

                    <div style="background:var(--bg-card-subtle);border-radius:10px;padding:10px 12px;font-size:12.5px;margin-bottom:10px;">
                      ${(o.items_json || [])
                        .map(
                          (it) =>
                            `<div>• ${escapeHtml(it.name)}${it.variant ? ` (${escapeHtml(it.variant)})` : ''} ×${it.qty} = <strong class="tabular-nums">${formatRupiah(it.subtotal)}</strong></div>`
                        )
                        .join('')}
                      <div style="margin-top:6px;padding-top:6px;border-top:1px dashed var(--border-input);display:flex;align-items:center;gap:8px;">
                        <span>Metode:</span>
                        ${
                          o.payment_method === 'bank'
                            ? `<img src="${escapeHtml(getBankLogoPath(o.bank_code))}" alt="${escapeHtml(o.bank_name)}" style="height:22px;width:auto;"> <strong>${escapeHtml(o.bank_name)} (${escapeHtml(o.bank_account_number)})</strong>`
                            : o.payment_method === 'qris'
                            ? `<span class="status-pill is-on">QRIS</span>`
                            : `<span class="status-pill is-off">Konfirmasi WA</span>`
                        }
                      </div>
                    </div>

                    <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
                      <select class="form-select" style="max-width:240px;" data-order-status="${escapeHtml(o.id)}">
                        ${statuses
                          .map(
                            (st) =>
                              `<option value="${st.val}" ${o.status === st.val ? 'selected' : ''}>${st.label}</option>`
                          )
                          .join('')}
                      </select>
                      <div style="display:flex;gap:8px;">
                        <a href="${escapeHtml(replyWa)}" target="_blank" rel="noopener" class="btn btn-wa btn-sm">Chat WA Pembeli</a>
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
  `;

  container.querySelectorAll('[data-order-status]').forEach((sel) => {
    sel.addEventListener('change', async () => {
      try {
        await updateOrderStatus(sel.dataset.orderStatus, sel.value);
        showToast('Status pesanan diperbarui.', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });

  container.querySelectorAll('[data-del-order]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!confirm('Hapus catatan pesanan ini?')) return;
      try {
        await deleteOrder(btn.dataset.delOrder);
        await loadAndRenderDashboard();
        showToast('Pesanan dihapus.', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });
}

/* ==========================================================================
   TAB 5: PENGATURAN TOKO, UPLOAD LOGO OTOMATIS & GANTI USERNAME/PASSWORD ADMIN
   ========================================================================== */

function renderSettingsTab(container) {
  const s = state.data.settings;
  const logoSrc = safeUrl(s.store_logo);
  const currentUsername = state.session?.username || s.admin_username || 'admin';

  container.innerHTML = `
    <div class="two-col">
      <!-- UPLOAD / GANTI FOTO LOGO TOKO -->
      <div class="panel-card">
        <h2 class="panel-title">Logo Toko (Otomatis Update di Toko)</h2>
        <p class="panel-sub">Upload logo Kedai-Q (PNG/JPG/WEBP/SVG, tanpa crop). Otomatis tampil di Header Desktop, Header Mobile, Footer, dan Favicon browser.</p>

        <div class="logo-preview-box">
          <div class="logo-preview-thumb">
            ${
              logoSrc
                ? `<img src="${escapeHtml(logoSrc)}" alt="Logo Toko">`
                : `<span style="width:36px;height:36px;border-radius:10px;background:var(--brand-gradient);color:#fff;display:inline-flex;align-items:center;justify-content:center;font-weight:900;font-size:18px;">Q</span>`
            }
          </div>
          <div style="flex:1;min-width:160px;">
            <strong style="font-size:13.5px;display:block;">${logoSrc ? 'Logo Custom Aktif' : 'Menggunakan Ikon Default (Q)'}</strong>
            <span style="font-size:12px;color:var(--ink-muted);">Rasio asli dipertahankan tanpa crop.</span>
          </div>
        </div>

        <form id="logoUploadForm">
          <div class="form-group">
            <label class="form-label" for="storeLogoFile">Pilih File Foto Logo</label>
            <input class="form-input" id="storeLogoFile" type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" required>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="submit" class="btn btn-primary" id="uploadLogoBtn">Upload &amp; Pasang Logo</button>
            ${logoSrc ? `<button type="button" class="btn btn-danger" id="resetLogoBtn">Hapus Logo (Pakai Default)</button>` : ''}
          </div>
        </form>
      </div>

      <!-- GANTI USERNAME & PASSWORD ADMIN -->
      <div class="panel-card">
        <h2 class="panel-title">Ganti Username &amp; Password Admin</h2>
        <p class="panel-sub">Halaman login admin disembunyikan dari tampilan pembeli (akses langsung via <code>/admin.html</code>). Anda dapat mengganti username dan password kapan saja di sini.</p>

        <form id="adminCredsForm">
          <div class="form-group">
            <label class="form-label" for="credUsername">Username Admin *</label>
            <input class="form-input" id="credUsername" required minlength="3" value="${escapeHtml(currentUsername)}" placeholder="admin">
          </div>
          <div class="form-group">
            <label class="form-label" for="credCurPass">Password Saat Ini *</label>
            <input class="form-input" id="credCurPass" type="password" required placeholder="Masukkan password saat ini">
          </div>
          <div class="form-group">
            <label class="form-label" for="credNewPass">Password Baru (kosongkan jika tidak diubah)</label>
            <input class="form-input" id="credNewPass" type="password" minlength="6" placeholder="Minimal 6 karakter">
          </div>
          <div class="form-group">
            <label class="form-label" for="credConfirmPass">Konfirmasi Password Baru</label>
            <input class="form-input" id="credConfirmPass" type="password" minlength="6" placeholder="Ulangi password baru">
          </div>
          <button type="submit" class="btn btn-dark" id="saveCredsBtn">Simpan Akun Admin</button>
        </form>
      </div>
    </div>

    <div class="panel-card">
      <h2 class="panel-title">Pengaturan Profil &amp; Tampilan Toko</h2>
      <p class="panel-sub">Perbarui identitas brand, nomor WhatsApp konfirmasi, email, tautan Blibli, dan teks hero.</p>

      <form id="storeSettingsForm" class="form-grid">
        <div class="form-group">
          <label class="form-label" for="sName">Nama Brand</label>
          <input class="form-input" id="sName" value="${escapeHtml(s.store_name)}">
        </div>
        <div class="form-group">
          <label class="form-label" for="sNiche">Sub-label Brand</label>
          <input class="form-input" id="sNiche" value="${escapeHtml(s.brand_niche || '')}">
        </div>
        <div class="form-group">
          <label class="form-label" for="sWa">Nomor WhatsApp Konfirmasi</label>
          <input class="form-input" id="sWa" value="${escapeHtml(s.whatsapp)}">
        </div>
        <div class="form-group">
          <label class="form-label" for="sEmail">Email Resmi</label>
          <input class="form-input" id="sEmail" type="email" value="${escapeHtml(s.email)}">
        </div>
        <div class="form-group">
          <label class="form-label" for="sBlibli">Link Toko Marketplace (opsional)</label>
          <input class="form-input" id="sBlibli" value="${escapeHtml(s.blibli_url || '')}">
        </div>
        <div class="form-group">
          <label class="form-label" for="sHours">Jam Operasional</label>
          <input class="form-input" id="sHours" value="${escapeHtml(s.hours || '')}">
        </div>
        <div class="form-group full">
          <label class="form-label" for="sAddress">Alamat / Info Pengiriman</label>
          <input class="form-input" id="sAddress" value="${escapeHtml(s.address || '')}">
        </div>
        <div class="form-group full">
          <label class="form-label" for="sAnnounce">Teks Announcement Bar Atas</label>
          <input class="form-input" id="sAnnounce" value="${escapeHtml(s.announcement_text || '')}">
        </div>
        <div class="form-group full">
          <label class="form-label" for="sHeroTitle">Headline Utama Hero</label>
          <input class="form-input" id="sHeroTitle" value="${escapeHtml(s.hero_title || '')}">
        </div>
        <div class="form-group full">
          <label class="form-label" for="sHeroSub">Subjudul Hero</label>
          <textarea class="form-textarea" id="sHeroSub" style="min-height:80px;">${escapeHtml(s.hero_subtitle || '')}</textarea>
        </div>
        <div class="form-group full">
          <label class="form-label" for="sDesc">Deskripsi Tentang Kedai-Q (Footer)</label>
          <textarea class="form-textarea" id="sDesc" style="min-height:80px;">${escapeHtml(s.description || '')}</textarea>
        </div>
        <div class="form-group full">
          <label class="form-label" for="sHeroImgFile">Ganti Foto Utama Hero (Tanpa Crop)</label>
          <input class="form-input" id="sHeroImgFile" type="file" accept="image/*">
        </div>
        <div class="form-group full">
          <button type="submit" class="btn btn-primary" id="saveSettingsBtn">Simpan Pengaturan Toko</button>
        </div>
      </form>
    </div>
  `;

  // Logo Upload handler
  document.getElementById('logoUploadForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const file = document.getElementById('storeLogoFile').files[0];
    if (!file) return;
    const btn = document.getElementById('uploadLogoBtn');
    btn.disabled = true;
    btn.textContent = 'Mengunggah logo...';
    try {
      const logoUrl = await uploadImage(file, 'logos');
      await saveStoreSettings({ store_logo: logoUrl });
      await loadAndRenderDashboard();
      showToast('Logo toko berhasil diperbarui & langsung tampil di toko!', 'success');
    } catch (err) {
      showToast('Gagal upload logo: ' + err.message, 'error');
      btn.disabled = false;
      btn.textContent = 'Upload & Pasang Logo';
    }
  });

  document.getElementById('resetLogoBtn')?.addEventListener('click', async () => {
    if (!confirm('Hapus logo custom dan kembali ke ikon Q default?')) return;
    try {
      await saveStoreSettings({ store_logo: '' });
      await loadAndRenderDashboard();
      showToast('Logo dikembalikan ke default.', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  // Change Admin Username & Password handler
  document.getElementById('adminCredsForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const newUsername = document.getElementById('credUsername').value.trim();
    const currentPassword = document.getElementById('credCurPass').value;
    const newPassword = document.getElementById('credNewPass').value;
    const confirmPassword = document.getElementById('credConfirmPass').value;

    if (newPassword && newPassword !== confirmPassword) {
      showToast('Konfirmasi password baru tidak sama.', 'error');
      return;
    }

    const btn = document.getElementById('saveCredsBtn');
    btn.disabled = true;
    btn.textContent = 'Menyimpan...';
    try {
      const res = await updateAdminCredentials({
        currentPassword,
        newUsername,
        newPassword,
      });
      state.session.username = res.username;
      await loadAndRenderDashboard();
      showToast('Username/password admin berhasil diperbarui!', 'success');
    } catch (err) {
      showToast(err.message || 'Gagal mengganti kredensial admin.', 'error');
      btn.disabled = false;
      btn.textContent = 'Simpan Akun Admin';
    }
  });

  // Store Settings handler
  document.getElementById('storeSettingsForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('saveSettingsBtn');
    btn.disabled = true;
    btn.textContent = 'Menyimpan...';
    try {
      const file = document.getElementById('sHeroImgFile').files[0];
      const heroImg = file ? await uploadImage(file, 'hero') : s.hero_image;
      await saveStoreSettings({
        store_name: document.getElementById('sName').value.trim() || 'Kedai-Q',
        brand_niche: document.getElementById('sNiche').value.trim(),
        whatsapp: document.getElementById('sWa').value.trim() || '0819 3028 4485',
        email: document.getElementById('sEmail').value.trim() || 'petanikota76@gmail.com',
        blibli_url: document.getElementById('sBlibli').value.trim(),
        hours: document.getElementById('sHours').value.trim(),
        address: document.getElementById('sAddress').value.trim(),
        announcement_text: document.getElementById('sAnnounce').value.trim(),
        hero_title: document.getElementById('sHeroTitle').value.trim(),
        hero_subtitle: document.getElementById('sHeroSub').value.trim(),
        description: document.getElementById('sDesc').value.trim(),
        hero_image: heroImg,
      });
      await loadAndRenderDashboard();
      showToast('Pengaturan toko berhasil diperbarui!', 'success');
    } catch (err) {
      showToast('Gagal menyimpan pengaturan: ' + err.message, 'error');
      btn.disabled = false;
      btn.textContent = 'Simpan Pengaturan Toko';
    }
  });
}

init();
