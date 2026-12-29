import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

/** Satu penjelasan per saham per tanggal data. */
export const explainKey = (ticker: string, date: string) => `explain:${ticker}:${date}`;

export async function readAiCache(key: string): Promise<string | null> {
  const { data, error } = await createAdminClient().from("ai_cache").select("response").eq("key", key).maybeSingle();
  if (error) throw new Error(error.message);
  return (data?.response as string | undefined) ?? null;
}

export async function writeAiCache(key: string, response: string): Promise<void> {
  // ignoreDuplicates: kalau dua pengunjung membuat penjelasan bersamaan, simpan yang pertama.
  const { error } = await createAdminClient()
    .from("ai_cache")
    .upsert({ key, response }, { onConflict: "key", ignoreDuplicates: true });
  if (error) throw new Error(error.message);
}
