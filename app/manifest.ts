import type { MetadataRoute } from "next";

/** Dibutuhkan supaya Kupas bisa dipasang ke layar utama. Di iPhone, notifikasi browser hanya jalan dari sana. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Kupas",
    short_name: "Kupas",
    description: "Analisis saham Bursa Efek Indonesia dalam bahasa sehari-hari.",
    lang: "id",
    start_url: "/",
    display: "standalone",
    background_color: "#f7f4ec",
    theme_color: "#f7f4ec",
  };
}
