import { adaData, kategoriPm25, labelKesegaran } from "../src/ui/udara";

describe("data udara Avela", () => {
  test("kategori PM2.5 mengikuti rentang ISPU", () => {
    expect(kategoriPm25(10).label).toBe("Baik");
    expect(kategoriPm25(30).label).toBe("Sedang");
    expect(kategoriPm25(100).label).toBe("Tidak sehat");
    expect(kategoriPm25(null)).toBeNull();
  });

  test("area tanpa data tidak dipalsukan menjadi angka", () => {
    const kosong = { current: { value: null }, freshness: "unavailable" };
    expect(adaData(kosong)).toBe(false);
    expect(labelKesegaran(kosong)).toBe("Avela belum punya data untuk area ini");
  });

  test("label kesegaran data", () => {
    expect(labelKesegaran({ current: { value: 30 }, freshness: "fresh" })).toBe("Data terbaru");
    expect(labelKesegaran({ current: { value: 30 }, freshness: "stale", ageMinutes: 180 })).toBe("Data 3 jam lalu");
  });
});
