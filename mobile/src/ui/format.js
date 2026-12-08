// Tanggal ditampilkan dalam bahasa sehari-hari ("Besok, Kam 11 Des"),
// sedangkan API tetap menerima YYYY-MM-DD.

const HARI = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const HARI_PANJANG = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

const dua = (n) => String(n).padStart(2, "0");

// Pakai tanggal lokal perangkat. toISOString() memakai UTC sehingga di WIB
// sebelum pukul 07.00 hasilnya masih tanggal kemarin.
export function isoLokal(tanggal = new Date()) {
  return `${tanggal.getFullYear()}-${dua(tanggal.getMonth() + 1)}-${dua(tanggal.getDate())}`;
}

export function dariIso(iso) {
  const [t, b, h] = iso.split("-").map(Number);
  return new Date(t, b - 1, h);
}

export function tambahHari(n, dasar = new Date()) {
  const t = new Date(dasar.getFullYear(), dasar.getMonth(), dasar.getDate());
  t.setDate(t.getDate() + n);
  return t;
}

function selisihHari(iso) {
  const hariIni = tambahHari(0);
  return Math.round((dariIso(iso) - hariIni) / 86400000);
}

export function sebutanRelatif(iso) {
  const s = selisihHari(iso);
  if (s === 0) return "Hari ini";
  if (s === 1) return "Besok";
  if (s === 2) return "Lusa";
  if (s === -1) return "Kemarin";
  return null;
}

export function tanggalPendek(iso) {
  const t = dariIso(iso);
  return `${HARI[t.getDay()]} ${t.getDate()} ${BULAN[t.getMonth()]}`;
}

export function tanggalPanjang(iso) {
  const t = dariIso(iso);
  const dasar = `${HARI_PANJANG[t.getDay()]}, ${t.getDate()} ${BULAN[t.getMonth()]} ${t.getFullYear()}`;
  const rel = sebutanRelatif(iso);
  return rel ? `${rel} · ${dasar}` : dasar;
}

export function waktuLalu(isoWaktu) {
  if (!isoWaktu) return "";
  const detik = Math.max(0, Math.round((Date.now() - new Date(isoWaktu).getTime()) / 1000));
  if (detik < 60) return "baru saja";
  const menit = Math.round(detik / 60);
  if (menit < 60) return `${menit} menit lalu`;
  const jam = Math.round(menit / 60);
  if (jam < 24) return `${jam} jam lalu`;
  const t = new Date(isoWaktu);
  return `${t.getDate()} ${BULAN[t.getMonth()]}, ${dua(t.getHours())}.${dua(t.getMinutes())}`;
}

export const kg = (n) => `${Number(n).toLocaleString("id-ID")} kg`;
