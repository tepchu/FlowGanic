import { useCallback, useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Bagian, Ikon, Kartu, Kepala, Kerangka, Kosong, Layar, LencanaStatus, Pesan } from "../ui/komponen";
import { JARAK, JENIS, TEKS, WARNA } from "../ui/tema";
import { tanggalPanjang, waktuLalu } from "../ui/format";
import { useData } from "../konteks/DataContext";
import { useSesi } from "../konteks/SesiContext";

export function KartuPermintaan({ p, onPress, sub }) {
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
          <Text style={styles.sub}>{sub ?? tanggalPanjang(p.jadwal)}</Text>
          <View style={styles.jarakLencana}>
            <LencanaStatus status={p.status} />
          </View>
        </View>
        <Ikon name="chevron-forward" size={20} color={WARNA.teksPudar} />
      </View>
    </Kartu>
  );
}

export default function LayarPermintaan({ navigation }) {
  const { muatMilik } = useData();
  const { pengguna } = useSesi();
  const [daftar, setDaftar] = useState([]);
  const [memuat, setMemuat] = useState(true);
  const [menyegarkan, setMenyegarkan] = useState(false);
  const [galat, setGalat] = useState("");
  const [diperbarui, setDiperbarui] = useState(null);

  const muat = useCallback(async () => {
    setGalat("");
    try {
      setDaftar(await muatMilik());
      setDiperbarui(new Date().toISOString());
    } catch (e) {
      setGalat(e.message);
    } finally {
      setMemuat(false);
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
          {pengguna?.peran === "kafe"
            ? "Penjemputan ampas kopi dan sisa makanan kafe Anda akan muncul di sini beserta statusnya."
            : "Permintaan yang Anda ajukan akan muncul di sini beserta statusnya."}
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

    </Layar>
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
