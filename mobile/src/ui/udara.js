import { WARNA } from "./tema";

// Kategori PM2.5 mengikuti rentang ISPU (Permen LHK P.14/2020). Avela
// mengirim angka mentah; kategorinya kami turunkan di sini dan selalu disebut
// sebagai perkiraan, bukan hasil pengukuran.
const RENTANG = [
  { maks: 15.5, label: "Baik", warna: WARNA.utama, latar: WARNA.utamaRedup },
  { maks: 55.4, label: "Sedang", warna: "#2459c7", latar: "#e8eefb" },
  { maks: 150.4, label: "Tidak sehat", warna: "#c46a00", latar: "#fff1e0" },
  { maks: 250.4, label: "Sangat tidak sehat", warna: "#c0362c", latar: "#fbebe9" },
  { maks: Infinity, label: "Berbahaya", warna: "#7a1f9a", latar: "#f4e9fa" },
];

export function kategoriPm25(nilai) {
  if (nilai === null || nilai === undefined) return null;
  return RENTANG.find((r) => nilai <= r.maks);
}

// Avela bisa mengembalikan area tanpa perkiraan (freshness "unavailable").
export function adaData(peringatan) {
  return peringatan?.current?.value !== null && peringatan?.current?.value !== undefined;
}

export function labelKesegaran(peringatan) {
  if (!peringatan) return "";
  if (!adaData(peringatan)) return "Avela belum punya data untuk area ini";
  if (peringatan.freshness === "fresh") return "Data terbaru";
  const jam = Math.round((peringatan.ageMinutes ?? 0) / 60);
  if (jam < 48) return `Data ${jam} jam lalu`;
  return `Data ${Math.round(jam / 24)} hari lalu`;
}
