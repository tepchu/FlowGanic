// Satu sumber untuk warna, jarak, dan arti setiap status/jenis.
// Heuristik #4 (konsistensi): setiap status selalu tampil dengan warna,
// ikon, dan kata yang sama di semua layar.

// Latar putih bersih. Abu-abu netral (tanpa rona kuning/krem) hanya untuk
// permukaan sekunder, hijau sebagai satu-satunya warna aksen.
export const WARNA = {
  latar: "#ffffff",
  kartu: "#ffffff",
  permukaan: "#f4f6f5",
  garis: "#e8ecea",
  teks: "#0c1210",
  teksRedup: "#5f6b66",
  teksPudar: "#97a19d",
  utama: "#14955a",
  utamaTekan: "#0f7a49",
  utamaGelap: "#0b5c37",
  utamaRedup: "#e8f6ef",
  bahaya: "#c0362c",
  bahayaRedup: "#fbebe9",
  info: "#2459c7",
  infoRedup: "#e8eefb",
  peringatan: "#9a6200",
  peringatanRedup: "#f4f6f5",
};

export const JARAK = { xxs: 2, xs: 4, sm: 8, md: 16, lg: 24, xl: 32 };
export const SUDUT = { kecil: 10, sedang: 14, besar: 20, xl: 28, penuh: 999 };

// Tingkatan teks: ukuran, tinggi baris, dan tracking berubah bersama.
export const TEKS = {
  raksasa: { fontSize: 40, lineHeight: 44, fontWeight: "600", letterSpacing: -1 },
  besar: { fontSize: 30, lineHeight: 34, fontWeight: "600", letterSpacing: -0.6 },
  judul: { fontSize: 22, lineHeight: 28, fontWeight: "700", letterSpacing: -0.2 },
  subjudul: { fontSize: 17, lineHeight: 22, fontWeight: "600" },
  isi: { fontSize: 16, lineHeight: 22 },
  kecil: { fontSize: 14, lineHeight: 20 },
  label: { fontSize: 13, lineHeight: 18, fontWeight: "600", letterSpacing: 0.1 },
};

export const STATUS = {
  diajukan: {
    label: "Mencari pengolah",
    ikon: "time-outline",
    warna: WARNA.peringatan,
    latar: WARNA.peringatanRedup,
    penjelasan:
      "Belum ada pengolah yang punya sisa kapasitas pada tanggal ini. Sistem akan mencocokkan ulang begitu kapasitas terbuka.",
  },
  dijadwalkan: {
    label: "Dijadwalkan",
    ikon: "calendar-outline",
    warna: WARNA.info,
    latar: WARNA.infoRedup,
    penjelasan: "Pengolah sudah ditetapkan. Siapkan sampah pada tanggal penjemputan.",
  },
  selesai: {
    label: "Selesai",
    ikon: "checkmark-circle",
    warna: WARNA.utama,
    latar: WARNA.utamaRedup,
    penjelasan: "Sampah sudah diterima pengolah dan beratnya sudah dikonfirmasi.",
  },
  ditolak: {
    label: "Tidak terlayani",
    ikon: "close-circle",
    warna: WARNA.bahaya,
    latar: WARNA.bahayaRedup,
    penjelasan:
      "Tidak ada pengolah yang dapat melayani permintaan ini. Coba ajukan untuk tanggal lain.",
  },
};

// Heuristik #2 (bahasa pengguna): jenis sampah dijelaskan dengan contoh benda
// sehari-hari, bukan hanya kode ORGANIK/ANORGANIK/RESIDU.
export const JENIS = {
  ORGANIK: { label: "Organik", contoh: "Sisa makanan, daun, kulit buah", ikon: "leaf-outline" },
  ANORGANIK: { label: "Anorganik", contoh: "Plastik, kertas, kaleng, botol", ikon: "cube-outline" },
  RESIDU: { label: "Residu", contoh: "Popok, puntung, styrofoam kotor", ikon: "trash-outline" },
};

// Bayangan lembut untuk kartu di atas latar putih.
export const BAYANGAN = {
  shadowColor: "#0c1210",
  shadowOpacity: 0.06,
  shadowRadius: 16,
  shadowOffset: { width: 0, height: 4 },
  elevation: 2,
};
