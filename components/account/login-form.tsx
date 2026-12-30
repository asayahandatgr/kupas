"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useState } from "react";
import { browserClient } from "@/lib/supabase/browser";
import { useAuth } from "./auth-provider";

const MESSAGES: Record<string, string> = {
  invalid_credentials: "Email atau password salah.",
  user_already_exists: "Email ini sudah terdaftar. Pilih Masuk.",
  weak_password: "Password terlalu lemah. Pakai minimal 8 karakter.",
  over_request_rate_limit: "Terlalu banyak percobaan. Tunggu beberapa menit lalu coba lagi.",
  email_address_invalid: "Format email tidak valid.",
};

export function LoginForm() {
  const id = useId();
  const router = useRouter();
  const { user, ready } = useAuth();
  const [mode, setMode] = useState<"masuk" | "daftar">("masuk");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (ready && user) router.replace("/akun");
  }, [ready, user, router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError("Isi email yang valid.");
    if (password.length < 8) return setError("Password minimal 8 karakter.");
    setBusy(true);
    const supabase = browserClient();
    const { data, error: err } =
      mode === "masuk"
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({ email, password });
    setBusy(false);
    if (err) return setError(MESSAGES[err.code ?? ""] ?? `Gagal: ${err.message}`);
    if (mode === "daftar" && !data.session) {
      return setError("Akun dibuat, tetapi perlu konfirmasi email. Cek kotak masuk emailmu.");
    }
    router.replace("/akun");
  }

  return (
    <form onSubmit={submit} noValidate>
      <div role="group" aria-label="Pilih masuk atau daftar" className="flex gap-1">
        {(["masuk", "daftar"] as const).map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={mode === m}
            onClick={() => {
              setMode(m);
              setError(null);
            }}
            className={`min-h-11 flex-1 rounded-[3px] border px-3 text-sm font-semibold ${
              mode === m ? "border-ink bg-ink text-paper" : "border-rule bg-surface hover:border-ink"
            }`}
          >
            {m === "masuk" ? "Masuk" : "Daftar akun baru"}
          </button>
        ))}
      </div>

      <div className="mt-6">
        <label htmlFor={`${id}-email`} className="label">
          Email
        </label>
        <input
          id={`${id}-email`}
          type="email"
          className="field"
          autoComplete="email"
          placeholder="email@contoh.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </div>
      <div className="mt-4">
        <label htmlFor={`${id}-password`} className="label">
          Password
        </label>
        <input
          id={`${id}-password`}
          type="password"
          className="field"
          autoComplete={mode === "masuk" ? "current-password" : "new-password"}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <p className="mt-1 text-xs text-ink-soft">Minimal 8 karakter.</p>
      </div>

      {error && (
        <p role="alert" className="mt-4 font-semibold down">
          {error}
        </p>
      )}

      <button type="submit" className="btn btn-primary mt-6 w-full" disabled={busy}>
        {busy ? "Memproses…" : mode === "masuk" ? "Masuk" : "Buat akun"}
      </button>
    </form>
  );
}
