import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans, Newsreader } from "next/font/google";
import Link from "next/link";
import { Suspense } from "react";
import { AuthProvider } from "@/components/account/auth-provider";
import { NavLinks } from "@/components/nav-links";
import { SiteNav } from "@/components/site-nav";
import { DISCLAIMER_SHORT } from "@/lib/copy";
import "./globals.css";

// Newsreader: serif untuk dibaca di layar, cocok dengan suara "kolom analisis".
const newsreader = Newsreader({
  variable: "--font-newsreader",
  subsets: ["latin"],
  display: "swap",
});

// IBM Plex Sans: punya angka tabular untuk tabel harga.
const plex = IBM_Plex_Sans({
  variable: "--font-plex",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Kupas: baca grafik saham Indonesia dalam bahasa sehari-hari",
    template: "%s | Kupas",
  },
  description:
    "Grafik dan indikator saham Bursa Efek Indonesia, penjelasan kondisi saham dalam bahasa sehari-hari, dan backtest strategi dengan data harga masa lalu.",
};

export const viewport: Viewport = {
  themeColor: "#f7f4ec",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id" className={`${newsreader.variable} ${plex.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col bg-paper text-ink">
        <AuthProvider>
        <a
          href="#konten"
          className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:bg-surface focus:px-3 focus:py-2"
        >
          Lewati ke konten
        </a>
        <header className="border-b border-ink">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
            <Link href="/" className="font-serif text-2xl font-semibold leading-none tracking-tight py-3">
              Kupas
            </Link>
            <Suspense fallback={<NavLinks pathname={null} account={{ href: "/masuk", label: "Masuk" }} />}>
              <SiteNav />
            </Suspense>
          </div>
        </header>

        <main id="konten" className="flex-1">
          {children}
        </main>

        <footer className="mt-16 border-t border-ink">
          <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-6 text-sm sm:flex-row sm:items-start sm:justify-between sm:px-6">
            <p className="max-w-xl font-semibold">{DISCLAIMER_SHORT}</p>
            <p className="text-ink-soft">
              Data harga dari Yahoo Finance.{" "}
              <Link href="/tentang" className="link text-ink">
                Tentang, sumber data, dan metodologi
              </Link>
            </p>
          </div>
        </footer>
        </AuthProvider>
      </body>
    </html>
  );
}
