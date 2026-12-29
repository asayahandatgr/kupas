import { describe, expect, it } from "vitest";
import { EMPTY, formatDate, formatPct, formatRupiah } from "@/lib/format";

describe("format angka Indonesia", () => {
  it("menulis Rupiah tanpa spasi", () => {
    expect(formatRupiah(5975)).toBe("Rp5.975");
    expect(formatRupiah(10_000_000)).toBe("Rp10.000.000");
    expect(formatRupiah(-1500)).toBe("-Rp1.500");
  });

  it("menulis persen dengan koma desimal", () => {
    expect(formatPct(12.5)).toBe("12,5%");
    expect(formatPct(3.21, 1, true)).toBe("+3,2%");
    expect(formatPct(-0.42, 2, true)).toBe("-0,42%");
  });

  it("menulis tanggal dalam bahasa Indonesia", () => {
    expect(formatDate("2026-12-29")).toBe("29 Desember 2026");
  });

  it("menampilkan tanda kosong untuk null", () => {
    expect(formatRupiah(null)).toBe(EMPTY);
    expect(formatPct(undefined)).toBe(EMPTY);
  });
});
