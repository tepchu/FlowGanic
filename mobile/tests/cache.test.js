import AsyncStorage from "@react-native-async-storage/async-storage";
import { denganCache, hapusCache } from "../src/api/cache";
import { GalatApi } from "../src/api/ApiService";

const JAM = 60 * 60 * 1000;
let jam;
const sekarang = () => jam;
// Penyimpanan berjalan di latar; beri kesempatan selesai sebelum dibaca.
const tunggu = () => new Promise((r) => setTimeout(r, 0));

beforeEach(async () => {
  jam = Date.UTC(2026, 11, 10, 2);
  await AsyncStorage.clear();
});

describe("cache data mitra", () => {
  test("data terbaru selalu diambil dari mitra lebih dulu", async () => {
    await denganCache("k", async () => ({ nilai: 1 }), { sekarang });
    await tunggu();
    const hasil = await denganCache("k", async () => ({ nilai: 2 }), { sekarang });
    expect(hasil).toEqual({ nilai: 2 });
  });

  test("mitra mati: tampilkan salinan terakhir beserta waktunya", async () => {
    await denganCache("k", async () => ({ items: ["Bright Cafe"] }), { sekarang });
    await tunggu();
    jam += 2 * JAM;
    const hasil = await denganCache("k", async () => { throw new GalatApi("Server sedang tidak bisa dijangkau.", 530); }, { sekarang });
    expect(hasil.items).toEqual(["Bright Cafe"]);
    expect(hasil.dariCache.disimpanPada).toBe("2026-12-10T02:00:00.000Z");
  });

  test("jaringan HP putus (kode 0) juga memakai salinan", async () => {
    await denganCache("k", async () => ({ nilai: 1 }), { sekarang });
    await tunggu();
    const hasil = await denganCache("k", async () => { throw new GalatApi("Tidak dapat menghubungi layanan.", 0); }, { sekarang });
    expect(hasil.dariCache).toBeDefined();
  });

  test("galat 4xx tidak disembunyikan oleh cache", async () => {
    await denganCache("k", async () => ({ nilai: 1 }), { sekarang });
    await tunggu();
    await expect(denganCache("k", async () => { throw new GalatApi("Kunci ditolak", 401); }, { sekarang })).rejects.toMatchObject({ kode: 401 });
  });

  test("tanpa salinan, galat asli diteruskan", async () => {
    await expect(denganCache("baru", async () => { throw new GalatApi("mati", 502); }, { sekarang })).rejects.toMatchObject({ kode: 502 });
  });

  test("salinan lebih dari 24 jam tidak dipakai", async () => {
    await denganCache("k", async () => ({ nilai: 1 }), { sekarang });
    await tunggu();
    jam += 25 * JAM;
    await expect(denganCache("k", async () => { throw new GalatApi("mati", 502); }, { sekarang })).rejects.toMatchObject({ kode: 502 });
  });

  test("hapusCache hanya menghapus kunci cache", async () => {
    await AsyncStorage.setItem("flowganic.riwayat", "x");
    await denganCache("k", async () => ({ nilai: 1 }), { sekarang });
    await tunggu();
    await hapusCache();
    expect(await AsyncStorage.getAllKeys()).toEqual(["flowganic.riwayat"]);
  });
});
