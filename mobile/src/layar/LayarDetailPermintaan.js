import { useCallback, useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import {
  Bagian,
  Baris,
  Ikon,
  Kartu,
  Kerangka,
  Konfirmasi,
  Layar,
  LencanaStatus,
  PengaturAngka,
  Pesan,
  Tombol,
} from "../ui/komponen";
import { JARAK, JENIS, STATUS, TEKS, WARNA } from "../ui/tema";
import { kg, tanggalPanjang, waktuLalu } from "../ui/format";
import { ApiFlowGanic } from "../api/ApiService";
import { useData } from "../konteks/DataContext";
import { useSesi } from "../konteks/SesiContext";

// Tahapan yang dilalui setiap permintaan, ditampilkan sebagai linimasa agar
// pengguna tahu sedang di mana dan apa berikutnya (heuristik #1).
function tahapan(status) {
  if (status === "ditolak") {
    return [
      { label: "Diajukan", selesai: true },
      { label: "Tidak ada pengolah yang sanggup", selesai: true, gagal: true },
    ];
  }
  const urutan = ["diajukan", "dijadwalkan", "selesai"];
  const posisi = urutan.indexOf(status);
  return [
    { label: "Diajukan", selesai: posisi >= 0 },
    { label: "Pengolah ditetapkan", selesai: posisi >= 1, berjalan: posisi === 0 },
    { label: "Sampah diterima pengolah", selesai: posisi >= 2, berjalan: posisi === 1 },
  ];
}

export default function LayarDetailPermintaan({ route, navigation }) {
  const { id, asal } = route.params;
  const { namaWilayah, namaPengolah } = useData();
  const { pengguna } = useSesi();
  const [p, setP] = useState(null);
  const [galat, setGalat] = useState("");
  const [galatAksi, setGalatAksi] = useState("");
  const [menyegarkan, setMenyegarkan] = useState(false);
  const [mode, setMode] = useState(null); // null | "selesai" | "tolak"
  const [volume, setVolume] = useState("");
  const [sibuk, setSibuk] = useState(false);
  const [info, setInfo] = useState(
    asal === "duplikat"
      ? { nada: "info", judul: "Permintaan ini sudah ada", teks: "Anda sudah mengajukan yang sama untuk tanggal itu, jadi kami tidak membuat salinan." }
      : asal === "baru"
        ? { nada: "sukses", judul: "Permintaan terkirim", teks: null }
        : null
  );

  const muat = useCallback(async () => {
    setGalat("");
    try {
      const data = await ApiFlowGanic.lacakPermintaan(id);
      setP(data);
      setVolume(String(data.volume_kg ?? data.perkiraan_kg));
    } catch (e) {
      setGalat(e.message);
    }
  }, [id]);

  useEffect(() => {
    muat();
  }, [muat]);

  async function segarkan() {
    setMenyegarkan(true);
    await muat();
    setMenyegarkan(false);
  }

  async function jalankan(aksi) {
    setSibuk(true);
    setGalatAksi("");
    try {
      const sebelum = p.pengolah_id;
      const baru = await ApiFlowGanic.perbaruiPermintaan(id, aksi, aksi === "selesai" ? Number(volume) : undefined);
      setP(baru);
      setMode(null);
      if (aksi === "selesai") setInfo({ nada: "sukses", judul: "Penjemputan dikonfirmasi", teks: `${kg(baru.volume_kg)} tercatat masuk fasilitas.` });
      else if (baru.status === "dijadwalkan" && baru.pengolah_id !== sebelum)
        setInfo({ nada: "info", judul: "Dialihkan ke pengolah lain", teks: `Sekarang ditangani ${namaPengolah(baru.pengolah_id)}.` });
      else setInfo({ nada: "info", judul: "Penugasan ditolak", teks: "Tidak ada pengolah lain yang sanggup, permintaan ditutup." });
    } catch (e) {
      setGalatAksi(e.message);
    } finally {
      setSibuk(false);
    }
  }

  if (!p) {
    return (
      <Layar amanAtas={false}>
        {galat ? (
          <Pesan judul="Permintaan tidak dapat dibuka" aksi="Coba lagi" onAksi={muat}>
            {galat}
          </Pesan>
        ) : (
          <>
            <Kerangka baris={2} />
            <Kerangka baris={5} />
          </>
        )}
      </Layar>
    );
  }

  const s = STATUS[p.status];
  const j = JENIS[p.jenis];
  const terjadwal = p.status === "dijadwalkan";
  // Hanya petugas dari fasilitas yang ditugaskan yang boleh menerima/menolak.
  const petugasIni = pengguna?.peran === "petugas" && p.pengolah_id === pengguna.pengolahId;

  return (
    <Layar amanAtas={false} onSegarkan={segarkan} menyegarkan={menyegarkan}>
      {info ? (
        <Pesan nada={info.nada} judul={info.judul} aksi="Tutup" onAksi={() => setInfo(null)}>
          {info.teks}
        </Pesan>
      ) : null}
      <Pesan judul="Status belum bisa diperbarui" aksi="Coba lagi" onAksi={muat}>
        {galat}
      </Pesan>

      <Kartu>
        <View style={styles.kepala}>
          <View style={styles.ikonJenis}>
            <Ikon name={j.ikon} size={24} color={WARNA.utama} />
          </View>
          <View style={styles.lentur}>
            <Text style={styles.judul}>
              {j.label} · {kg(p.volume_kg ?? p.perkiraan_kg)}
            </Text>
            <Text style={styles.sub}>{tanggalPanjang(p.jadwal)}</Text>
          </View>
        </View>
        <View style={styles.jarakSedang}>
          <LencanaStatus status={p.status} besar />
        </View>
        <Text style={styles.penjelasan}>{s.penjelasan}</Text>

        <View style={styles.linimasa}>
          {tahapan(p.status).map((t, i, semua) => (
            <View key={t.label} style={styles.tahap}>
              <View style={styles.tahapKiri}>
                <View
                  style={[
                    styles.titik,
                    t.selesai && styles.titikSelesai,
                    t.gagal && styles.titikGagal,
                    t.berjalan && styles.titikBerjalan,
                  ]}
                >
                  {t.selesai ? <Ikon name={t.gagal ? "close" : "checkmark"} size={12} color="#fff" /> : null}
                </View>
                {i < semua.length - 1 ? <View style={[styles.garis, t.selesai && styles.garisSelesai]} /> : null}
              </View>
              <Text style={[styles.tahapTeks, !t.selesai && !t.berjalan && styles.tahapRedup]}>
                {t.label}
                {t.berjalan ? "  ·  menunggu" : ""}
              </Text>
            </View>
          ))}
        </View>
      </Kartu>

      <Bagian judul="Rincian" style={styles.jarakAtas}>
        <Kartu>
          <Baris
            ikon={p.penghasil_ref.startsWith("kafe-") ? "cafe-outline" : "home-outline"}
            kiri="Penghasil"
            kanan={p.penghasil_ref.startsWith("kafe-") ? "Kafe (direktori Veriqu)" : "Rumah tangga"}
          />
          <Baris ikon="business-outline" kiri="Pengolah" kanan={namaPengolah(p.pengolah_id) ?? "Belum ada"} />
          <Baris ikon="location-outline" kiri="Wilayah" kanan={namaWilayah(p.wilayah_id)} />
          <Baris ikon="scale-outline" kiri="Perkiraan" kanan={kg(p.perkiraan_kg)} />
          {p.volume_kg ? <Baris ikon="checkmark-done-outline" kiri="Berat tercatat" kanan={kg(p.volume_kg)} /> : null}
          <Baris ikon="pricetag-outline" kiri="Kode permintaan" kanan={p.id} terakhir />
        </Kartu>
        <Text style={styles.cap}>Terakhir diperbarui {waktuLalu(p.diperbarui_pada)}</Text>
      </Bagian>

      {terjadwal && !petugasIni ? (
        <Pesan nada="info" judul={pengguna?.peran === "petugas" ? "Bukan penugasan fasilitas Anda" : "Siapkan sampah terpilah"}>
          {pengguna?.peran === "petugas"
            ? `Permintaan ini ditangani ${namaPengolah(p.pengolah_id)}. Hanya petugas fasilitas itu yang dapat mengonfirmasi.`
            : `${namaPengolah(p.pengolah_id)} akan menjemput pada ${tanggalPanjang(p.jadwal)}. Petugas mencatat berat sebenarnya saat sampah diterima.`}
        </Pesan>
      ) : null}

      {terjadwal && petugasIni ? (
        <Bagian judul="Tindakan petugas">
          <Kartu>
            <Pesan>{galatAksi}</Pesan>
            {mode === "selesai" ? (
              <>
                <PengaturAngka label="Berat sebenarnya" nilai={volume} onUbah={setVolume} satuan="kg" langkah={1} bantuan="Hasil timbangan di fasilitas." />
                <Konfirmasi
                  judul={`Catat ${volume || 0} kg sebagai diterima?`}
                  labelYa="Konfirmasi"
                  onYa={() => jalankan("selesai")}
                  onBatal={() => setMode(null)}
                  sibuk={sibuk}
                >
                  Setelah dikonfirmasi, permintaan ditutup dan beratnya masuk rekap.
                </Konfirmasi>
              </>
            ) : mode === "tolak" ? (
              <Konfirmasi
                judul="Tolak penugasan ini?"
                labelYa="Ya, tolak"
                onYa={() => jalankan("tolak")}
                onBatal={() => setMode(null)}
                sibuk={sibuk}
                bahaya
              >
                Sistem akan mengalihkan ke pengolah lain. Bila tidak ada yang sanggup, permintaan
                ditutup dan tidak bisa dibuka lagi.
              </Konfirmasi>
            ) : (
              <>
                <Tombol label="Sampah sudah diterima" ikon="checkmark-circle-outline" onPress={() => setMode("selesai")} />
                <Tombol label="Tolak penugasan" jenis="teks" onPress={() => setMode("tolak")} style={styles.jarakKecil} />
              </>
            )}
          </Kartu>
        </Bagian>
      ) : null}

      {p.status === "ditolak" && pengguna?.peran !== "petugas" ? (
        <Tombol label="Ajukan ulang untuk tanggal lain" ikon="refresh" jenis="sekunder" onPress={() => navigation.navigate("Utama", { screen: "Ajukan" })} />
      ) : null}
    </Layar>
  );
}

const styles = StyleSheet.create({
  kepala: { flexDirection: "row", alignItems: "center", gap: JARAK.md },
  ikonJenis: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: WARNA.utamaRedup,
    alignItems: "center",
    justifyContent: "center",
  },
  lentur: { flex: 1 },
  judul: { ...TEKS.judul, color: WARNA.teks },
  sub: { ...TEKS.kecil, color: WARNA.teksRedup, marginTop: 2 },
  jarakSedang: { marginTop: JARAK.md },
  penjelasan: { ...TEKS.kecil, color: WARNA.teksRedup, marginTop: JARAK.sm },
  linimasa: { marginTop: JARAK.lg },
  tahap: { flexDirection: "row", gap: JARAK.md },
  tahapKiri: { alignItems: "center", width: 20 },
  titik: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: WARNA.garis,
    backgroundColor: WARNA.kartu,
    alignItems: "center",
    justifyContent: "center",
  },
  titikSelesai: { backgroundColor: WARNA.utama, borderColor: WARNA.utama },
  titikGagal: { backgroundColor: WARNA.bahaya, borderColor: WARNA.bahaya },
  titikBerjalan: { borderColor: WARNA.utama },
  garis: { width: 2, flex: 1, minHeight: 18, backgroundColor: WARNA.garis, marginVertical: 2 },
  garisSelesai: { backgroundColor: WARNA.utama },
  tahapTeks: { ...TEKS.kecil, color: WARNA.teks, fontWeight: "500", paddingBottom: JARAK.md, flex: 1 },
  tahapRedup: { color: WARNA.teksPudar, fontWeight: "400" },
  cap: { ...TEKS.kecil, color: WARNA.teksPudar, paddingHorizontal: JARAK.xs },
  jarakAtas: { marginTop: JARAK.md },
  jarakKecil: { marginTop: JARAK.xs },
});
