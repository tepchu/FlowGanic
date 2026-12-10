// Base URL diisi lewat variabel lingkungan Expo. Kunci pemilik tinggal di STB;
// aplikasi memakai token sesi yang diterbitkan /auth/login.
// Lihat .env.example. Nilai bawaan menunjuk layanan publik.
export const KONFIG = {
  baseUrl: process.env.EXPO_PUBLIC_API_URL ?? "https://kononkatanya.stei.fun/api",
  tungguMs: 10000,
};

// Kode anonim penghasil sampah. Sistem tidak pernah menyimpan nama atau alamat
// warga, sesuai batasan privasi pada Tugas 1.
export const PENGHASIL_REF = "rt03-rumah-12";

// Kredensial demo sengaja dipublikasikan agar presentasi satu ketuk. Jangan
// gunakan akun-akun ini untuk data nyata; server tetap memeriksa hash Argon2id.
export const SANDI_DEMO = "flowganic24";

// Profil yang dipercaya tetap berasal dari server, bukan dari berkas ini.
export const PERAN = {
  warga: { label: "Warga", ikon: "home-outline" },
  kafe: { label: "Pengelola kafe", ikon: "cafe-outline" },
  petugas: { label: "Petugas pengolah", ikon: "construct-outline" },
  koordinator: { label: "Koordinator RW", ikon: "people-outline" },
};

export const AKUN = [
  {
    surel: "demo@flowganic.id",
    peran: "warga",
    nama: "Warga RT 03",
    penghasilRef: PENGHASIL_REF,
  },
  {
    surel: "kafe@flowganic.id",
    peran: "kafe",
    nama: "Bright Cafe",
    // Kafe nyata dari direktori Veriqu (OpenStreetMap), Jalan H ITB, Coblong.
    kafeId: "h0nxxybi5ctgyml",
    penghasilRef: "kafe-h0nxxybi5ctgyml",
  },
  {
    surel: "petugas@flowganic.id",
    peran: "petugas",
    nama: "Petugas BSF Lebak",
    pengolahId: "bsf-lebak",
  },
  {
    surel: "koordinator@flowganic.id",
    peran: "koordinator",
    nama: "Koordinator RW 05",
    // Hanya membaca rekap agregat wilayahnya, tidak pernah data per rumah tangga.
    wilayahId: "rw05-lebak-siliwangi",
  },
];

// Akun warga tetap bernama AKUN_DEMO agar dokumen lama tetap berlaku.
export const AKUN_DEMO = AKUN[0];

export const JENIS_SAMPAH = ["ORGANIK", "ANORGANIK", "RESIDU"];
