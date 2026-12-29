/**
 * Utility helpers — ultra-lightweight, zero dependencies
 */

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatRupiah(amount) {
  const num = Number(amount) || 0;
  return 'Rp' + num.toLocaleString('id-ID');
}

export function calcDiscountPercent(price, originalPrice) {
  const p = Number(price) || 0;
  const o = Number(originalPrice) || 0;
  if (!o || o <= p) return 0;
  return Math.round(((o - p) / o) * 100);
}

export function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 80) || 'item-' + Date.now();
}

export function normalizeWaNumber(phone) {
  let digits = String(phone || '').replace(/\D/g, '');
  if (digits.startsWith('0')) {
    digits = '62' + digits.slice(1);
  } else if (digits && !digits.startsWith('62')) {
    digits = '62' + digits;
  }
  return digits || '6281930284485';
}

export function generateOrderCode() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const rand = Math.floor(100 + Math.random() * 900);
  return `KQ-${y}${m}${d}-${rand}`;
}

export function buildOrderWaLink(waNumber, order) {
  const wa = normalizeWaNumber(waNumber);
  const lines = [
    `Halo *Kedai-Q*! Saya ingin konfirmasi pembayaran pesanan:`,
    ``,
    `*No. Pesanan:* ${order.order_code}`,
    `*Nama:* ${order.customer_name}`,
    `*No. WA:* ${order.customer_phone}`,
    `*Alamat:* ${order.customer_address}`,
  ];

  if (order.notes) {
    lines.push(`*Catatan:* ${order.notes}`);
  }

  lines.push(``, `*Rincian Pesanan:*`);
  (order.items_json || []).forEach((item, idx) => {
    const variant = item.variant ? ` (${item.variant})` : '';
    lines.push(`${idx + 1}. ${item.name}${variant} x${item.qty} = ${formatRupiah(item.subtotal)}`);
  });

  lines.push(``, `*Total Bayar:* ${formatRupiah(order.total_amount)}`);

  if (order.payment_method === 'bank') {
    lines.push(
      `*Metode Bayar:* Transfer ${order.bank_name} (${order.bank_account_number} a.n. ${order.bank_account_holder})`
    );
    lines.push(``, `Berikut saya lampirkan bukti transfernya. Terima kasih!`);
  } else if (order.payment_method === 'qris') {
    lines.push(`*Metode Bayar:* QRIS`);
    lines.push(``, `Berikut saya lampirkan bukti pembayaran QRIS-nya. Terima kasih!`);
  } else {
    lines.push(`*Metode Bayar:* Minta info pembayaran via WhatsApp`);
    lines.push(``, `Mohon informasi total & metode pembayarannya ya kak. Terima kasih!`);
  }

  return `https://wa.me/${wa}?text=${encodeURIComponent(lines.join('\n'))}`;
}

export function buildGeneralWaLink(waNumber, message) {
  const wa = normalizeWaNumber(waNumber);
  return `https://wa.me/${wa}?text=${encodeURIComponent(message)}`;
}

export async function copyToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  }
}

let toastTimer = null;
export function showToast(message, type = 'default') {
  let el = document.getElementById('kq-toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'kq-toast';
    el.className = 'kq-toast';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    document.body.appendChild(el);
  }
  el.textContent = message;
  el.dataset.type = type;
  el.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('is-visible'), 2800);
}

export function formatDateTime(iso) {
  if (!iso) return '-';
  try {
    return new Date(iso).toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function safeUrl(url, fallback = '') {
  if (!url) return fallback;
  const trimmed = String(url).trim();
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('assets/') ||
    trimmed.startsWith('./assets/') ||
    trimmed.startsWith('/assets/') ||
    trimmed.startsWith('data:image/')
  ) {
    return trimmed;
  }
  return fallback;
}
