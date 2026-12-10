import { Platform } from "react-native";
import { KONFIG } from "./konfigurasi";
import { denganCache } from "./cache";

export class GalatApi extends Error {
  constructor(pesan, kode) {
    super(pesan);
    this.name = "GalatApi";
    this.kode = kode;
  }
}

let tokenSesi = "";
let saatSesiHabis = null;
let saatPerbaruiSesi = null;

export function aturTokenSesi(token) {
  tokenSesi = token ?? "";
}

export function aturPenangananSesiHabis(fungsi) {
  saatSesiHabis = fungsi;
}

export function aturPembaruanSesi(fungsi) {
  saatPerbaruiSesi = fungsi;
}

// Kode 5xx, termasuk halaman galat Cloudflare (502, 503, 504, 520–530) saat
// tunnel atau server di belakangnya mati, tidak berguna bagi pengguna.
export const PESAN_SERVER_MATI = "Server sedang tidak bisa dijangkau. Silakan coba lagi nanti.";

function pesanUntuk(kode, badan) {
  if (kode >= 500) return PESAN_SERVER_MATI;
  if (badan && badan.galat) return badan.galat;
  if (badan && typeof badan.detail === "string") return badan.detail;
  if (badan && kode < 500 && typeof badan.message === "string") return badan.message;
  if (kode === 401) return "Sesi tidak berlaku. Silakan masuk kembali.";
  if (kode === 404) return "Data tidak ditemukan.";
  if (kode === 429) return "Terlalu sering memanggil, coba lagi sebentar lagi.";
  return `Layanan membalas kode ${kode}.`;
}

// Satu pintu untuk semua panggilan HTTP: timeout, header kunci, dan galat seragam.
async function minta(url, opsi = {}, kunci = null, bolehRefresh = true) {
  const pembatal = new AbortController();
  const waktu = setTimeout(() => pembatal.abort(), KONFIG.tungguMs);
  try {
    const respons = await fetch(url, {
      ...opsi,
      signal: pembatal.signal,
      headers: {
        Accept: "application/json",
        ...(opsi.body ? { "Content-Type": "application/json" } : {}),
        ...(kunci ? { "X-API-Key": kunci } : {}),
        ...(kunci === null && tokenSesi ? { Authorization: `Bearer ${tokenSesi}` } : {}),
        ...opsi.headers,
      },
    });
    const teks = await respons.text();
    let badan = null;
    try {
      badan = teks ? JSON.parse(teks) : null;
    } catch {
      badan = null;
    }
    if (!respons.ok) {
      if (respons.status === 401 && kunci === null && tokenSesi) {
        if (bolehRefresh && saatPerbaruiSesi) {
          try {
            await saatPerbaruiSesi();
          } catch (e) {
            if (e instanceof GalatApi && e.kode !== 401) throw e; // jaringan: sesi tetap disimpan
            throw new GalatApi("Sesi tidak berlaku. Silakan masuk kembali.", 401);
          }
          return minta(url, opsi, kunci, false);
        }
        saatSesiHabis?.();
      }
      throw new GalatApi(pesanUntuk(respons.status, badan), respons.status);
    }
    return badan;
  } catch (galat) {
    if (galat instanceof GalatApi) throw galat;
    if (galat.name === "AbortError") throw new GalatApi("Layanan tidak menjawab tepat waktu.", 0);
    // Di peramban, layanan tanpa header CORS gagal dengan galat jaringan yang
    // sama persis. Sebutkan kemungkinan itu agar tidak dikira internet mati.
    if (Platform.OS === "web" && !url.startsWith(KONFIG.baseUrl))
      throw new GalatApi("Peramban memblokir akses ke layanan mitra ini (CORS). Buka lewat aplikasi di HP.", 0);
    throw new GalatApi("Tidak dapat menghubungi layanan. Periksa koneksi.", 0);
  } finally {
    clearTimeout(waktu);
  }
}

function url(jalur, kueri) {
  const dasar = `${KONFIG.baseUrl}${jalur}`;
  if (!kueri) return dasar;
  const bagian = Object.entries(kueri)
    .filter(([, nilai]) => nilai !== undefined && nilai !== null && nilai !== "")
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`);
  return bagian.length ? `${dasar}?${bagian.join("&")}` : dasar;
}

// --- Microservice FlowGanic sendiri -----------------------------------------

export const ApiFlowGanic = {
  cekKesehatan: () => minta(url("/health"), {}, ""),
  masuk: (surel, sandi) => minta(url("/auth/login"), {
    method: "POST", body: JSON.stringify({ surel, sandi }),
  }, ""),
  perbarui: (refreshToken) => minta(url("/auth/refresh"), {
    method: "POST", body: JSON.stringify({ refreshToken }),
  }, ""),
  saya: () => minta(url("/auth/me")),
  keluar: (refreshToken) => minta(url("/auth/logout"), {
    method: "POST", body: JSON.stringify({ refreshToken }),
  }, ""),

  // Konteks Identitas dan Wilayah
  ambilWilayah: () => minta(url("/wilayah")),
  ambilPengolah: (wilayahId, jenis) => minta(url("/pengolah", { wilayah_id: wilayahId, jenis })),

  // Konteks inti: Koordinasi Distribusi Sampah
  ajukanPermintaan: ({ penghasilRef, wilayahId, jenis, perkiraanKg, jadwal }) =>
    minta(url("/permintaan"), {
      method: "POST",
      body: JSON.stringify({
        penghasil_ref: penghasilRef,
        wilayah_id: wilayahId,
        jenis,
        perkiraan_kg: Number(perkiraanKg),
        jadwal,
      }),
    }),
  lacakPermintaan: (id) => minta(url(`/permintaan/${encodeURIComponent(id)}`)),
  // Permintaan milik satu penghasil (warga/kafe) atau tugas satu pengolah.
  daftarPermintaan: ({ penghasilRef, pengolahId, status } = {}) =>
    minta(url("/permintaan", { penghasil_ref: penghasilRef, pengolah_id: pengolahId, status })),
  perbaruiPermintaan: (id, aksi, volumeKg) =>
    minta(url(`/permintaan/${encodeURIComponent(id)}`), {
      method: "PATCH",
      body: JSON.stringify(volumeKg === undefined ? { aksi } : { aksi, volume_kg: Number(volumeKg) }),
    }),

  // Konteks Analitik dan Pelaporan
  ambilRekap: (saringan = {}) =>
    minta(url("/rekap", {
      wilayah_id: saringan.wilayahId,
      jenis: saringan.jenis,
      dari: saringan.dari,
      sampai: saringan.sampai,
    })),
};

// --- API kelompok lain (Tugas 3) --------------------------------------------
// Dua mitra integrasi. Keduanya dipanggil lewat `minta()` yang sama sehingga
// timeout dan pesan galat seragam dengan layanan FlowGanic sendiri.

const VERIQU = process.env.EXPO_PUBLIC_VERIQU_URL ?? "https://veriqu.stei.fun/api";
const AVELA = process.env.EXPO_PUBLIC_AVELA_URL ?? "https://avela.stei.fun/api/v1";
// Kunci yang diterbitkan masing-masing mitra khusus untuk FlowGanic. Dikirim
// sebagai X-API-Key, sama seperti kelompok lain memanggil API kami.
const KUNCI_VERIQU = process.env.EXPO_PUBLIC_VERIQU_KEY ?? "";
const KUNCI_AVELA = process.env.EXPO_PUBLIC_AVELA_KEY ?? "";

// GET ke mitra dengan cache data terakhir. Kunci cache = URL (tanpa API key).
const mintaMitra = (alamat, kunci) => denganCache(alamat, () => minta(alamat, {}, kunci));

function urlDari(dasar, jalur, kueri) {
  const bagian = Object.entries(kueri ?? {})
    .filter(([, v]) => v !== undefined && v !== null && v !== "")
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`);
  return `${dasar}${jalur}${bagian.length ? `?${bagian.join("&")}` : ""}`;
}

// Veriqu: direktori kafe Bandung (OpenStreetMap). Kafe adalah penghasil
// sampah organik terbesar di Coblong (ampas kopi, sisa makanan), jadi FlowGanic
// memakainya sebagai daftar calon penghasil yang bisa diajukan penjemputannya.
export const ApiVeriqu = {
  nama: "Veriqu",
  baseUrl: VERIQU,
  cekKesehatan: () => minta(urlDari(VERIQU, "/health"), {}, ""),
  daftarKafe: ({ kecamatan, cari, halaman = 1, perHalaman = 20 } = {}) => {
    const saring = [];
    if (kecamatan) saring.push(`area='${kecamatan.replace(/'/g, "")}'`);
    if (cari) saring.push(`name~'${cari.replace(/'/g, "")}'`);
    return mintaMitra(
      urlDari(VERIQU, "/cafes", {
        page: halaman,
        perPage: perHalaman,
        sort: "name",
        filter: saring.join(" && "),
      }),
      KUNCI_VERIQU
    );
  },
  ambilKafe: (id) => mintaMitra(urlDari(VERIQU, `/cafes/${encodeURIComponent(id)}`), KUNCI_VERIQU),
};

// Avela: perkiraan PM2.5 dan panduan kesehatan kabut asap. Dipakai untuk
// edukasi bahwa pembakaran sampah terbuka memperburuk kualitas udara.
// Jalur /public adalah kontrak Avela untuk kelompok mitra; semuanya ber-kunci.
export const ApiAvela = {
  nama: "Avela",
  baseUrl: AVELA,
  cekKesehatan: () => minta(AVELA.replace(/\/v1$/, "") + "/health", {}, ""),
  daftarArea: () => mintaMitra(urlDari(AVELA, "/public/areas"), KUNCI_AVELA),
  peringatan: (areaId) =>
    mintaMitra(urlDari(AVELA, `/public/areas/${encodeURIComponent(areaId)}/advisory`), KUNCI_AVELA),
  panduan: () => mintaMitra(urlDari(AVELA, "/public/guidance"), KUNCI_AVELA),
  fasilitas: (areaId) => mintaMitra(urlDari(AVELA, "/facilities", { areaId }), KUNCI_AVELA),
};

export const MITRA = [ApiVeriqu, ApiAvela];

export default ApiFlowGanic;
