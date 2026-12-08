import { useCallback, useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import {
  Bagian,
  Ikon,
  Kartu,
  Kepala,
  Kerangka,
  Kolom,
  Kosong,
  Layar,
  LencanaStatus,
  Pesan,
  Tombol,
} from "../ui/komponen";
import { JARAK, JENIS, TEKS, WARNA } from "../ui/tema";
import { tanggalPanjang, waktuLalu } from "../ui/format";
import { ApiFlowGanic } from "../api/ApiService";
import { useData } from "../konteks/DataContext";

export default function LayarPermintaan({ navigation }) {
  const { idRiwayat, simpanId } = useData();
  const [daftar, setDaftar] = useState([]);
  const [memuat, setMemuat] = useState(true);
  const [menyegarkan, setMenyegarkan] = useState(false);
  const [galat, setGalat] = useState("");
  const [diperbarui, setDiperbarui] = useState(null);
  const [kode, setKode] = useState("");
  const [galatKode, setGalatKode] = useState("");
  const [mencari, setMencari] = useState(false);

  const muat = useCallback(async () => {
    setGalat("");
    const hasil = await Promise.allSettled(idRiwayat.map((id) => ApiFlowGanic.lacakPermintaan(id)));
    const berhasil = hasil.filter((h) => h.status === "fulfilled").map((h) => h.value);
    const gagalJaringan = hasil.find((h) => h.status === "rejected" && h.reason?.kode !== 404);
    if (gagalJaringan && !berhasil.length) setGalat(gagalJaringan.reason.message);
    else {
      setDaftar(berhasil);
      setDiperbarui(new Date().toISOString());
    }
    setMemuat(false);
  }, [idRiwayat]);

  useEffect(() => {
    muat();
  }, [muat]);
  useEffect(() => navigation.addListener("focus", muat), [navigation, muat]);

  async function segarkan() {
    setMenyegarkan(true);
    await muat();
    setMenyegarkan(false);
  }

  // Petugas pengolah membuka permintaan dari kode yang mereka terima.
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

  const aktif = daftar.filter((p) => ["diajukan", "dijadwalkan"].includes(p.status));
  const lampau = daftar.filter((p) => !["diajukan", "dijadwalkan"].includes(p.status));

  return (
    <Layar onSegarkan={segarkan} menyegarkan={menyegarkan}>
      <Kepala judul="Aktivitas" />
      {diperbarui && !memuat ? (
        <Text style={styles.cap}>Diperbarui {waktuLalu(diperbarui)} · tarik ke bawah untuk memuat ulang</Text>
      ) : null}

      <Pesan judul="Status belum bisa diperbarui" aksi="Coba lagi" onAksi={muat}>
        {galat}
      </Pesan>

      {memuat ? (
        <>
          <Kerangka />
          <Kerangka />
        </>
      ) : daftar.length === 0 && !galat ? (
        <Kosong
          ikon="file-tray-outline"
          judul="Belum ada permintaan"
          aksi="Ajukan penjemputan"
          onAksi={() => navigation.navigate("Ajukan")}
        >
          Permintaan yang Anda ajukan dari perangkat ini akan muncul di sini beserta statusnya.
        </Kosong>
      ) : (
        <>
          {aktif.length ? (
            <Bagian judul={`Berjalan (${aktif.length})`}>
              {aktif.map((p) => (
                <KartuPermintaan key={p.id} p={p} onPress={() => navigation.navigate("DetailPermintaan", { id: p.id })} />
              ))}
            </Bagian>
          ) : null}
          {lampau.length ? (
            <Bagian judul="Riwayat">
              {lampau.map((p) => (
                <KartuPermintaan key={p.id} p={p} onPress={() => navigation.navigate("DetailPermintaan", { id: p.id })} />
              ))}
            </Bagian>
          ) : null}
        </>
      )}

      <Bagian judul="Punya kode permintaan?" style={styles.jarakAtas}>
        <Kartu>
          <Kolom
            label="Kode permintaan"
            value={kode}
            onChangeText={(t) => {
              setKode(t);
              setGalatKode("");
            }}
            galat={galatKode}
            bantuan="Untuk petugas pengolah: buka permintaan yang ditugaskan kepada Anda."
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

function KartuPermintaan({ p, onPress }) {
  const j = JENIS[p.jenis];
  return (
    <Kartu onPress={onPress} labelAkses={`${j.label} ${p.perkiraan_kg} kilogram, ${tanggalPanjang(p.jadwal)}`}>
      <View style={styles.baris}>
        <View style={styles.ikonJenis}>
          <Ikon name={j.ikon} size={20} color={WARNA.utama} />
        </View>
        <View style={styles.lentur}>
          <Text style={styles.judul}>
            {j.label} · {p.volume_kg ?? p.perkiraan_kg} kg
          </Text>
          <Text style={styles.sub}>{tanggalPanjang(p.jadwal)}</Text>
          <View style={styles.jarakLencana}>
            <LencanaStatus status={p.status} />
          </View>
        </View>
        <Ikon name="chevron-forward" size={20} color={WARNA.teksPudar} />
      </View>
    </Kartu>
  );
}

const styles = StyleSheet.create({
  cap: { ...TEKS.kecil, color: WARNA.teksPudar, marginTop: -JARAK.md, marginBottom: JARAK.md },
  baris: { flexDirection: "row", alignItems: "center", gap: JARAK.md },
  ikonJenis: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: WARNA.utamaRedup,
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "flex-start",
  },
  lentur: { flex: 1 },
  judul: { ...TEKS.subjudul, color: WARNA.teks },
  sub: { ...TEKS.kecil, color: WARNA.teksRedup, marginTop: 2 },
  jarakLencana: { marginTop: JARAK.sm },
  jarakAtas: { marginTop: JARAK.md },
});
