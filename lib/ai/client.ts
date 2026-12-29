import "server-only";
import { GoogleGenAI } from "@google/genai";

/** Ganti nama model di sini (atau lewat GEMINI_MODEL) kalau Google menghentikan model ini. */
export const DEFAULT_MODEL = "gemini-3.5-flash-lite";

let cached: GoogleGenAI | null = null;

export function getGemini(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  cached ??= new GoogleGenAI({ apiKey });
  return cached;
}

export function geminiModel(): string {
  return process.env.GEMINI_MODEL || DEFAULT_MODEL;
}
