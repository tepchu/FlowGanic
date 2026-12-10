import { isoLokal, kg, sebutanRelatif, tambahHari, tanggalPendek } from "../src/ui/format";

describe("format tampilan", () => {
  test("berat memakai pemisah ribuan Indonesia", () => {
    expect(kg(1500)).toBe("1.500 kg");
    expect(kg(25)).toBe("25 kg");
  });

  test("tanggal ISO memakai tanggal lokal, bukan UTC", () => {
    // 10 Des 2026 pukul 06.30 WIB masih 9 Des di UTC.
    expect(isoLokal(new Date(2026, 11, 10, 6, 30))).toBe("2026-12-10");
  });

  test("sebutan relatif untuk hari ini, besok, dan kemarin", () => {
    expect(sebutanRelatif(isoLokal())).toBe("Hari ini");
    expect(sebutanRelatif(isoLokal(tambahHari(1)))).toBe("Besok");
    expect(sebutanRelatif(isoLokal(tambahHari(-1)))).toBe("Kemarin");
    expect(sebutanRelatif(isoLokal(tambahHari(10)))).toBeNull();
  });

  test("tanggal pendek berbahasa Indonesia", () => {
    expect(tanggalPendek("2026-12-10")).toBe("Kam 10 Des");
  });
});
