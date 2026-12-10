import AsyncStorage from "@react-native-async-storage/async-storage";

// Cache "data terakhir yang berhasil" untuk layanan mitra (Veriqu, Avela).
// Strategi network-first: selalu coba ambil data terbaru; hanya bila mitra
// tidak terjangkau (jaringan putus, timeout, 5xx) kita tampilkan salinan
// terakhir beserta umurnya. Galat 4xx (kunci ditolak, data tidak ada) tidak
// disembunyikan karena salinan lama tidak akan memperbaikinya.

const AWALAN = "flowganic.cache:";
export const MASA_CACHE_MS = 24 * 60 * 60 * 1000; // data PM2.5 lebih dari sehari tidak lagi berguna

const tidakTerjangkau = (galat) => !galat?.kode || galat.kode >= 500;

export async function denganCache(kunci, ambil, { masaMs = MASA_CACHE_MS, sekarang = Date.now } = {}) {
  try {
    const data = await ambil();
    // Penyimpanan gagal (memori penuh, dsb.) tidak boleh menggagalkan respons.
    AsyncStorage.setItem(AWALAN + kunci, JSON.stringify({ disimpanPada: sekarang(), data })).catch(() => {});
    return data;
  } catch (galat) {
    if (!tidakTerjangkau(galat)) throw galat;
    let salinan = null;
    try {
      salinan = JSON.parse(await AsyncStorage.getItem(AWALAN + kunci));
    } catch {
      salinan = null;
    }
    if (!salinan || sekarang() - salinan.disimpanPada > masaMs) throw galat;
    return { ...salinan.data, dariCache: { disimpanPada: new Date(salinan.disimpanPada).toISOString(), alasan: galat.message } };
  }
}

export async function hapusCache() {
  const semua = await AsyncStorage.getAllKeys();
  await AsyncStorage.multiRemove(semua.filter((k) => k.startsWith(AWALAN)));
}
