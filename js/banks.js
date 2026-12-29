/**
 * Master Daftar Bank & E-Wallet Indonesia — Kedai-Q
 * Setiap bank memiliki file logo SVG lokal di `assets/banks/<code >.svg`
 * sehingga saat admin memilih bank, logo otomatis tampil tanpa upload manual.
 */
export const BANK_CATALOG = [
  { code: 'bca', name: 'Bank BCA', short: 'BCA', group: 'Bank Nasional', color: '#0060AF' },
  { code: 'bri', name: 'Bank BRI', short: 'BRI', group: 'Bank Nasional', color: '#00529C' },
  { code: 'bni', name: 'Bank BNI', short: 'BNI', group: 'Bank Nasional', color: '#005E6A' },
  { code: 'mandiri', name: 'Bank Mandiri', short: 'Mandiri', group: 'Bank Nasional', color: '#003D79' },
  { code: 'bsi', name: 'BSI (Bank Syariah Indonesia)', short: 'BSI', group: 'Bank Syariah', color: '#00A39D' },
  { code: 'cimb', name: 'CIMB Niaga', short: 'CIMB', group: 'Bank Nasional', color: '#790008' },
  { code: 'permata', name: 'PermataBank', short: 'Permata', group: 'Bank Nasional', color: '#00954C' },
  { code: 'danamon', name: 'Bank Danamon', short: 'Danamon', group: 'Bank Nasional', color: '#F37021' },
  { code: 'btn', name: 'Bank BTN', short: 'BTN', group: 'Bank Nasional', color: '#004B8D' },
  { code: 'mega', name: 'Bank Mega', short: 'Mega', group: 'Bank Nasional', color: '#1E3A8A' },
  { code: 'ocbc', name: 'Bank OCBC', short: 'OCBC', group: 'Bank Nasional', color: '#ED1C24' },
  { code: 'jago', name: 'Bank Jago', short: 'Jago', group: 'Bank Digital', color: '#F59E0B' },
  { code: 'seabank', name: 'SeaBank', short: 'SeaBank', group: 'Bank Digital', color: '#FF5500' },
  { code: 'blu', name: 'blu by BCA Digital', short: 'blu', group: 'Bank Digital', color: '#00B5AD' },
  { code: 'gopay', name: 'GoPay', short: 'GoPay', group: 'E-Wallet', color: '#00AED6' },
  { code: 'ovo', name: 'OVO', short: 'OVO', group: 'E-Wallet', color: '#4C3494' },
  { code: 'dana', name: 'DANA', short: 'DANA', group: 'E-Wallet', color: '#118EEA' },
  { code: 'shopeepay', name: 'ShopeePay', short: 'ShopeePay', group: 'E-Wallet', color: '#EE4D2D' },
];

export function getBankMeta(bankCode) {
  const found = BANK_CATALOG.find((b) => b.code === bankCode);
  return (
    found || {
      code: bankCode || 'bank',
      name: bankCode ? bankCode.toUpperCase() : 'Transfer Bank',
      short: (bankCode || 'BANK').toUpperCase(),
      group: 'Bank',
      color: '#111111',
    }
  );
}

export function getBankLogoPath(bankCode) {
  const found = BANK_CATALOG.find((b) => b.code === bankCode);
  return found ? `assets/banks/${found.code}.svg` : `assets/banks/bca.svg`;
}
