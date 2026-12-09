// Base URL dan kunci diisi lewat variabel lingkungan Expo (file .env), bukan hardcode.
// Lihat .env.example. Nilai bawaan menunjuk layanan publik.
export const KONFIG = {
  baseUrl: process.env.EXPO_PUBLIC_API_URL ?? "https://kononkatanya.stei.fun/api",
  apiKey: process.env.EXPO_PUBLIC_API_KEY ?? "",
  tungguMs: 10000,
};

// Kode anonim penghasil sampah. Sistem tidak pernah menyimpan nama atau alamat
// warga, sesuai batasan privasi pada Tugas 1.
export const PENGHASIL_REF = "rt03-rumah-12";

// Akun demo per peran. Login masih lokal: microservice FlowGanic belum
// menyediakan endpoint autentikasi pengguna, baru API key antarlayanan.
// Setiap peran melihat aplikasi yang berbeda (lihat App.js).
export const PERAN = {
  warga: { label: "Warga", ikon: "home-outline" },
  kafe: { label: "Pengelola kafe", ikon: "cafe-outline" },
  petugas: { label: "Petugas pengolah", ikon: "construct-outline" },
  koordinator: { label: "Koordinator RW", ikon: "people-outline" },
};

export const AKUN = [
  {
    surel: "demo@flowganic.id",
    sandi: "flowganic24",
    peran: "warga",
    nama: "Warga RT 03",
    penghasilRef: PENGHASIL_REF,
  },
  {
    surel: "kafe@flowganic.id",
    sandi: "flowganic24",
    peran: "kafe",
    nama: "Bright Cafe",
    // Kafe nyata dari direktori Veriqu (OpenStreetMap), Jalan H ITB, Coblong.
    kafeId: "h0nxxybi5ctgyml",
    penghasilRef: "kafe-h0nxxybi5ctgyml",
  },
  {
    surel: "petugas@flowganic.id",
    sandi: "flowganic24",
    peran: "petugas",
    nama: "Petugas BSF Lebak",
    pengolahId: "bsf-lebak",
  },
  {
    surel: "koordinator@flowganic.id",
    sandi: "flowganic24",
    peran: "koordinator",
    nama: "Koordinator RW 05",
    // Hanya membaca rekap agregat wilayahnya, tidak pernah data per rumah tangga.
    wilayahId: "rw05-lebak-siliwangi",
  },
];

// Akun warga tetap bernama AKUN_DEMO agar dokumen lama tetap berlaku.
export const AKUN_DEMO = AKUN[0];

export const JENIS_SAMPAH = ["ORGANIK", "ANORGANIK", "RESIDU"];
