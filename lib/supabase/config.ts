// Supabase project settings.
// Environment variables (if set in Vercel / .env.local) take priority; otherwise the
// defaults below are used. Both values are PUBLIC by design (security comes from RLS).
// NEVER put a secret / service_role key in this file.
export const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL || "https://ouhkxqjnqorkseeujnhq.supabase.co";

export const SUPABASE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  "sb_publishable_522zz93a0hTWFvdHe_uWBw_aNs3vDK1";
