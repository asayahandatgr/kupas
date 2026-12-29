import { z } from "zod";
import { apiError, readJson } from "@/lib/api";
import { explainKey, readAiCache, writeAiCache } from "@/lib/ai/cache";
import { geminiModel, getGemini } from "@/lib/ai/client";
import { buildExplainFacts, EXPLAIN_SYSTEM_PROMPT, explainUserPrompt } from "@/lib/ai/prompts";
import { AI_CLOSING, STREAM_ERROR_MARKER } from "@/lib/copy";
import { normalizeSnapshotRow } from "@/lib/data/snapshot-row";
import { createAdminClient } from "@/lib/supabase/admin";

export const maxDuration = 60;

const bodySchema = z.object({
  ticker: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{4}$/, { error: "Kode saham terdiri dari 4 huruf" }),
});

const AI_DOWN = "Penjelasan AI sedang tidak tersedia. Coba lagi beberapa saat lagi.";
const DEFAULT_DAILY_LIMIT = 400;

export async function POST(request: Request) {
  const parsed = bodySchema.safeParse(await readJson(request));
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "Kode saham tidak valid.", { ticker: parsed.error.issues[0].message });
  }
  const { ticker } = parsed.data;
  const client = createAdminClient();

  const [stockRes, snapRes] = await Promise.all([
    client.from("stocks").select("ticker, name, sector").eq("ticker", ticker).maybeSingle(),
    client.from("stock_snapshots").select("*").eq("ticker", ticker).maybeSingle(),
  ]);
  if (stockRes.error || snapRes.error) return apiError(500, "INTERNAL_ERROR", "Data saham gagal dibaca.");
  if (!stockRes.data) return apiError(404, "NOT_FOUND", `Saham ${ticker} tidak ditemukan.`);
  const snapshot = normalizeSnapshotRow(snapRes.data);
  if (!snapshot) return apiError(422, "DATA_UNAVAILABLE", `Belum ada data harga untuk ${ticker}.`);

  const key = explainKey(ticker, snapshot.date);
  const cached = await readAiCache(key).catch(() => null);
  if (cached) return textResponse(cached, "hit");

  const ai = getGemini();
  if (!ai) return apiError(503, "AI_UNAVAILABLE", AI_DOWN);

  // Batas global per hari (zona WIB), supaya kuota gratis Gemini tidak habis oleh ratusan saham.
  const limit = Number(process.env.AI_DAILY_LIMIT) || DEFAULT_DAILY_LIMIT;
  const today = new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
  const { data: allowed, error: quotaError } = await client.rpc("take_ai_quota", { p_date: today, p_limit: limit });
  if (quotaError) return apiError(503, "AI_UNAVAILABLE", AI_DOWN);
  if (!allowed) {
    return apiError(
      429,
      "AI_UNAVAILABLE",
      "Kuota penjelasan baru untuk hari ini sudah habis. Coba lagi besok, atau buka saham lain yang penjelasannya sudah tersedia.",
    );
  }

  let stream: AsyncGenerator<{ text?: string }>;
  try {
    stream = await ai.models.generateContentStream({
      model: geminiModel(),
      contents: explainUserPrompt(buildExplainFacts(stockRes.data, snapshot)),
      config: { systemInstruction: EXPLAIN_SYSTEM_PROMPT, temperature: 0.4, maxOutputTokens: 1200 },
    });
  } catch (err) {
    console.error("[ai/explain] gagal memulai", err);
    return apiError(503, "AI_UNAVAILABLE", AI_DOWN);
  }

  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      let text = "";
      try {
        for await (const chunk of stream) {
          const piece = chunk.text ?? "";
          if (!piece) continue;
          text += piece;
          controller.enqueue(encoder.encode(piece));
        }
        if (!text.trim()) throw new Error("Jawaban AI kosong");
        const full = `${text.trim()}\n\n${AI_CLOSING}`;
        controller.enqueue(encoder.encode(`\n\n${AI_CLOSING}`));
        await writeAiCache(key, full).catch((err) => console.error("[ai/explain] gagal menyimpan cache", err));
      } catch (err) {
        console.error("[ai/explain] stream gagal", err);
        controller.enqueue(encoder.encode(STREAM_ERROR_MARKER));
      } finally {
        controller.close();
      }
    },
  });

  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "X-Kupas-Cache": "miss" },
  });
}

function textResponse(text: string, cache: "hit" | "miss") {
  return new Response(text, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "X-Kupas-Cache": cache },
  });
}
