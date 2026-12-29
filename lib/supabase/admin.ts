import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Client dengan service role key. Melewati RLS, jadi hanya boleh dipakai di server
 * (route handler, Server Component, dan script). Key ini tidak diawali NEXT_PUBLIC_,
 * sehingga tidak pernah ikut ke bundle browser.
 *
 * Sengaja tidak memakai `server-only` karena file ini juga dipakai script Node (backfill).
 */
let cached: SupabaseClient | null = null;

export function createAdminClient(): SupabaseClient {
  if (cached) return cached;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY wajib diisi");
  }
  cached = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return cached;
}
