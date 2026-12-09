import { useCallback, useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import {
  Bagian,
  Kartu,
  KartuHero,
  Kerangka,
  Kolom,
  Kosong,
  Layar,
  Pesan,
  Segmen,
  Tombol,
} from "../ui/komponen";
import { JARAK, SUDUT, TEKS, WARNA } from "../ui/tema";
import { isoLokal, kg, sebutanRelatif, tanggalPanjang, tanggalPendek, waktuLalu } from "../ui/format";
import { ApiFlowGanic } from "../api/ApiService";
import { useData } from "../konteks/DataContext";
import { useSesi } from "../konteks/SesiContext";
import { KartuPermintaan } from "./LayarPermintaan";

// Layar utama petugas pengolah: apa yang harus dijemput, kapan, dan seberapa
// penuh kapasitas fasilitas hari ini. Warga dan kafe tidak pernah melihat ini.
export default function LayarTugas({ navigation }) {
  const { pengguna } = useSesi();
  const { pengolah, muatMilik, namaWilayah, simpanId } = useData();
  const [daftar, setDaftar] = useState(null);
  const [galat, setGalat] = useState("");
  const [tab, setTab] = useState("jemput");
  const [menyegarkan, setMenyegarkan] = useState(false);
  const [diperbarui, setDiperbarui] = useState(null);
  const [kode, setKode] = useState("");
  const [galatKode, setGalatKode] = useState("");
  const [mencari, setMencari] = useState(false);

  const fasilitas = pengolah.find((p) => p.id === pengguna?.pengolahId);

  const muat = useCallback(async () => {
    setGalat("");
    try {
      setDaftar(await muatMilik());
      setDiperbarui(new Date().toISOString());
    } catch (e) {
      setGalat(e.message);
    }
  }, [muatMilik]);

  useEffect(() => {
    muat();
  }, [muat]);
  useEffect(() => navigation.addListener("focus", muat), [navigation, muat]);

  async function segarkan() {
    setMenyegarkan(true);
    await muat();
    setMenyegarkan(false);
  }

  // Membuka permintaan dari kode yang diterima lewat telepon atau pesan.
  async function lacak() {
    const k = kode.trim();
    if (!k) return setGalatKode("Isi kode permintaan terlebih dahulu.");
    setMencari(true);
    setGalatKode("");
    try {
      const p = await ApiFlowGanic.lacakPermintaan(k);
      await simpanId(p.id);
      setKode("");
      navigation.navigate("DetailPermintaan", { id: p.id });
    } catch (e) {
      setGalatKode(e.kode === 404 ? `Tidak ada permintaan dengan kode "${k}". Periksa lagi ejaannya.` : e.message);
    } finally {
      setMencari(false);
    }
  }

  const hariIni = isoLokal();
  const semua = daftar ?? [];
  const perluJemput = semua.filter((p) => p.status === "dijadwalkan").sort((a, b) => a.jadwal.localeCompare(b.jadwal));
  const selesai = semua.filter((p) => p.status === "selesai");
  const terlambat = perluJemput.filter((p) => p.jadwal < hariIni);
  const muatanHariIni = semua
    .filter((p) => p.jadwal === hariIni && ["dijadwalkan", "selesai"].includes(p.status))
    .reduce((n, p) => n + (p.volume_kg ?? p.perkiraan_kg), 0);
  const kapasitas = fasilitas?.kapasitas_kg_per_hari;
  const persen = kapasitas ? Math.min(100, Math.round((muatanHariIni / kapasitas) * 100)) : 0;
  const tampil = tab === "jemput" ? perluJemput : selesai;

  const keterangan = (p) => {
    const asal = p.penghasil_ref.startsWith("kafe-") ? "Kafe" : "Rumah tangga";
    const kapan = p.jadwal < hariIni ? `Terlambat · ${tanggalPendek(p.jadwal)}` : sebutanRelatif(p.jadwal) ?? tanggalPendek(p.jadwal);
    return `${kapan} · ${asal} · ${namaWilayah(p.wilayah_id)}`;
  };

  return (
    <Layar onSegarkan={segarkan} menyegarkan={menyegarkan}>
      <Text style={styles.sapa}>Petugas pengolah</Text>
      <Text style={styles.judul}>{fasilitas?.nama ?? pengguna?.nama}</Text>

      <KartuHero>
        <Text style={styles.heroLabel}>Kapasitas hari ini</Text>
        <Text style={styles.heroAngka}>
          {kg(muatanHariIni)}
          <Text style={styles.heroDari}> / {kapasitas ? kg(kapasitas) : "—"}</Text>
        </Text>
        <View style={styles.bilah}>
          <View style={[styles.bilahIsi, { width: `${persen}%` }]} />
        </View>
        <View style={styles.heroBawah}>
          <View>
            <Text style={styles.heroKecil}>Perlu dijemput</Text>
            <Text style={styles.heroNilai}>{daftar ? perluJemput.length : "—"}</Text>
          </View>
          <View>
            <Text style={styles.heroKecil}>Terlambat</Text>
            <Text style={styles.heroNilai}>{daftar ? terlambat.length : "—"}</Text>
          </View>
          <View>
            <Text style={styles.heroKecil}>Selesai</Text>
            <Text style={styles.heroNilai}>{daftar ? selesai.length : "—"}</Text>
          </View>
        </View>
      </KartuHero>

      <Pesan judul="Daftar tugas belum termuat" aksi="Coba lagi" onAksi={muat}>
        {galat}
      </Pesan>

      <View style={styles.jarakSegmen}>
        <Segmen
          nilai={tab}
          onPilih={setTab}
          opsi={[
            { nilai: "jemput", label: `Perlu dijemput (${perluJemput.length})` },
            { nilai: "selesai", label: `Selesai (${selesai.length})` },
          ]}
        />
      </View>
      {diperbarui ? <Text style={styles.cap}>Diperbarui {waktuLalu(diperbarui)} · tarik ke bawah untuk memuat ulang</Text> : null}

      {daftar === null && !galat ? (
        <>
          <Kerangka />
          <Kerangka />
        </>
      ) : tampil.length === 0 && !galat ? (
        <Kartu>
          <Kosong ikon={tab === "jemput" ? "checkmark-done-outline" : "file-tray-outline"} judul={tab === "jemput" ? "Tidak ada yang perlu dijemput" : "Belum ada yang selesai"}>
            {tab === "jemput"
              ? "Penugasan baru muncul di sini begitu warga atau kafe mengajukan penjemputan ke fasilitas Anda."
              : "Penjemputan yang sudah Anda konfirmasi beratnya akan tercatat di sini."}
          </Kosong>
        </Kartu>
      ) : (
        tampil.map((p) => (
          <KartuPermintaan
            key={p.id}
            p={p}
            sub={tab === "jemput" ? keterangan(p) : tanggalPanjang(p.jadwal)}
            onPress={() => navigation.navigate("DetailPermintaan", { id: p.id })}
          />
        ))
      )}

      <Bagian judul="Buka dengan kode" style={styles.jarakAtas}>
        <Kartu>
          <Kolom
            label="Kode permintaan"
            value={kode}
            onChangeText={(t) => {
              setKode(t);
              setGalatKode("");
            }}
            galat={galatKode}
            bantuan="Untuk kode yang Anda terima lewat telepon atau pesan."
            placeholder="contoh: 9f2c1ab40e73"
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
            onSubmitEditing={lacak}
          />
          <Tombol label="Buka permintaan" jenis="sekunder" ikon="search" onPress={lacak} sibuk={mencari} />
        </Kartu>
      </Bagian>
    </Layar>
  );
}

const styles = StyleSheet.create({
  sapa: { ...TEKS.isi, color: WARNA.teksRedup },
  judul: { ...TEKS.besar, color: WARNA.teks, marginBottom: JARAK.lg },
  heroLabel: { fontSize: 14, fontWeight: "500", color: "rgba(255,255,255,0.85)" },
  heroAngka: { ...TEKS.raksasa, color: "#fff", marginTop: JARAK.sm },
  heroDari: { fontSize: 18, fontWeight: "500", color: "rgba(255,255,255,0.75)" },
  bilah: { height: 8, borderRadius: SUDUT.penuh, backgroundColor: "rgba(255,255,255,0.25)", marginTop: JARAK.md, overflow: "hidden" },
  bilahIsi: { height: 8, borderRadius: SUDUT.penuh, backgroundColor: "#fff" },
  heroBawah: { flexDirection: "row", gap: JARAK.xl, marginTop: JARAK.lg },
  heroKecil: { fontSize: 12, color: "rgba(255,255,255,0.75)" },
  heroNilai: { fontSize: 18, fontWeight: "600", color: "#fff", marginTop: 2 },
  jarakSegmen: { marginTop: JARAK.lg, marginBottom: JARAK.sm },
  cap: { ...TEKS.kecil, color: WARNA.teksPudar, marginBottom: JARAK.md },
  jarakAtas: { marginTop: JARAK.md },
});
