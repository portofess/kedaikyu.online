/**
 * Kedai-Q (kedaikyu.online) — Supabase Configuration
 * --------------------------------------------------------------------------
 * Isi SUPABASE_URL dan SUPABASE_ANON_KEY (Publishable Key) dari
 * Supabase Dashboard -> Project Settings -> API.
 *
 * PENTING:
 * - JANGAN PERNAH menaruh `service_role` / secret key di file ini!
 * - Selama SUPABASE_URL masih kosong, website otomatis berjalan dalam
 *   "Mode Preview Lokal" (menyimpan perubahan di browser localStorage)
 *   sehingga semua tampilan & fitur Admin (Bank berlogo + QRIS) bisa
 *   langsung dicoba sebelum menyambungkan Supabase.
 */
export const KEDAIQ_CONFIG = {
  SUPABASE_URL: '',
  SUPABASE_ANON_KEY: '',
  STORAGE_BUCKET: 'kedaikyu-media',
  DEFAULT_WHATSAPP: '0819 3028 4485',
  DEFAULT_EMAIL: 'petanikota76@gmail.com',
  BLIBLI_URL: 'https://s.blibli.com/GNtk/65i20czo',
};

export function isSupabaseConfigured() {
  return Boolean(
    KEDAIQ_CONFIG.SUPABASE_URL &&
    KEDAIQ_CONFIG.SUPABASE_ANON_KEY &&
    KEDAIQ_CONFIG.SUPABASE_URL.startsWith('https://')
  );
}
