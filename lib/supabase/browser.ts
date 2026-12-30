"use client";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Client Supabase di browser dengan anon key. Sesi login disimpan di browser.
 * Semua tabel milik pengguna dilindungi RLS, jadi client ini hanya bisa membaca dan
 * mengubah baris milik pengguna yang sedang login.
 */
let client: SupabaseClient | null = null;

export function browserClient(): SupabaseClient {
  client ??= createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: true, autoRefreshToken: true, storageKey: "kupas-auth" },
  });
  return client;
}
