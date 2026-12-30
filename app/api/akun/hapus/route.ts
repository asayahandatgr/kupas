import { apiError } from "@/lib/api";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Hapus akun pengguna yang sedang login beserta semua datanya (watchlist, portofolio,
 * notifikasi, langganan push ikut terhapus lewat foreign key on delete cascade).
 */
export async function POST(request: Request) {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return apiError(401, "UNAUTHORIZED", "Masuk dulu untuk menghapus akun.");
  const admin = createAdminClient();
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) return apiError(401, "UNAUTHORIZED", "Sesi login tidak valid. Masuk ulang lalu coba lagi.");
  const { error: delError } = await admin.auth.admin.deleteUser(data.user.id);
  if (delError) return apiError(500, "INTERNAL_ERROR", "Akun gagal dihapus. Coba lagi sebentar lagi.");
  return Response.json({ deleted: true });
}
