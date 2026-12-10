import { useCallback, useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Bagian, Ikon, Kartu, Kerangka, Kosong, Layar, Pesan, Pilihan } from "../ui/komponen";
import { JARAK, JENIS, SUDUT, TEKS, WARNA } from "../ui/tema";
import { kg, waktuLalu } from "../ui/format";
import { ApiFlowGanic } from "../api/ApiService";
import { useData } from "../konteks/DataContext";
import { useSesi } from "../konteks/SesiContext";

export default function LayarRekap({ navigation }) {
  const { wilayah } = useData();
  const { pengguna } = useSesi();
  // Server hanya memberi koordinator rekap wilayahnya sendiri.
  const wilayahTetap = pengguna?.peran === "koordinator" ? pengguna.wilayahId : null;
  const [wilayahId, setWilayahId] = useState(wilayahTetap);
  const [rekap, setRekap] = useState(null);
  const [galat, setGalat] = useState("");
  const [menyegarkan, setMenyegarkan] = useState(false);
  const [diperbarui, setDiperbarui] = useState(null);

  const muat = useCallback(async () => {
    setGalat("");
    try {
      setRekap(await ApiFlowGanic.ambilRekap({ wilayahId }));
      setDiperbarui(new Date().toISOString());
    } catch (e) {
      setGalat(e.message);
    }
  }, [wilayahId]);

  useEffect(() => {
    muat();
  }, [muat]);
  useEffect(() => navigation.addListener("focus", muat), [navigation, muat]);

  async function segarkan() {
    setMenyegarkan(true);
    await muat();
    setMenyegarkan(false);
  }

  const total = rekap?.total;
  const persen = total && total.permintaan ? Math.round((total.selesai / total.permintaan) * 100) : 0;
  const maksJenis = rekap
    ? Math.max(1, ...Object.values(rekap.per_jenis).map((x) => x.terkelola_kg))
    : 1;

  return (
    <Layar amanAtas={false} onSegarkan={segarkan} menyegarkan={menyegarkan}>
      <Text style={styles.pengantar}>Sampah yang sudah sampai ke pengolah. Hanya angka gabungan, tanpa data warga.</Text>

      {wilayah.length > 1 && !wilayahTetap ? (
        <Pilihan
          nilai={wilayahId}
          onPilih={setWilayahId}
          opsi={[{ nilai: null, label: "Semua wilayah" }, ...wilayah.map((w) => ({ nilai: w.id, label: w.nama }))]}
        />
      ) : null}

      <Pesan judul="Rekap belum termuat" aksi="Coba lagi" onAksi={muat}>
        {galat}
      </Pesan>

      {!rekap && !galat ? (
        <>
          <Kerangka baris={2} />
          <Kerangka baris={4} />
        </>
      ) : rekap ? (
        <>
          <Kartu>
            <Text style={styles.label}>Terkelola</Text>
            <Text style={styles.angka}>{kg(total.terkelola_kg)}</Text>
            <Text style={styles.sub}>dari perkiraan {kg(total.diajukan_kg)} yang diajukan</Text>

            <View style={styles.statistik}>
              <Statistik nilai={total.permintaan} label="Permintaan" />
              <Statistik nilai={total.selesai} label="Selesai" />
              <Statistik nilai={`${persen}%`} label="Tuntas" />
            </View>
          </Kartu>

          <Bagian judul="Per jenis sampah" style={styles.jarakAtas}>
            {Object.keys(rekap.per_jenis).length === 0 ? (
              <Kartu>
                <Kosong ikon="bar-chart-outline" judul="Belum ada data">
                  Belum ada permintaan pada wilayah ini.
                </Kosong>
              </Kartu>
            ) : (
              <Kartu>
                {Object.keys(JENIS)
                  .filter((k) => rekap.per_jenis[k])
                  .map((k, i, semua) => {
                    const isi = rekap.per_jenis[k];
                    return (
                      <View key={k} style={[styles.jenis, i === semua.length - 1 && styles.jenisTerakhir]}>
                        <View style={styles.jenisKepala}>
                          <Ikon name={JENIS[k].ikon} size={18} color={WARNA.utama} />
                          <Text style={styles.jenisNama}>{JENIS[k].label}</Text>
                          <Text style={styles.jenisAngka}>{kg(isi.terkelola_kg)}</Text>
                        </View>
                        <View style={styles.trek} accessibilityElementsHidden importantForAccessibility="no">
                          <View style={[styles.isiTrek, { width: `${(isi.terkelola_kg / maksJenis) * 100}%` }]} />
                        </View>
                        <Text style={styles.jenisSub}>
                          {isi.selesai} dari {isi.permintaan} permintaan selesai
                        </Text>
                      </View>
                    );
                  })}
              </Kartu>
            )}
          </Bagian>
          {diperbarui ? <Text style={styles.cap}>Diperbarui {waktuLalu(diperbarui)}</Text> : null}
        </>
      ) : null}
    </Layar>
  );
}

function Statistik({ nilai, label }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statNilai}>{nilai}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pengantar: { ...TEKS.kecil, color: WARNA.teksRedup, marginBottom: JARAK.md },
  label: { ...TEKS.label, color: WARNA.teksRedup },
  angka: { fontSize: 40, lineHeight: 46, fontWeight: "700", letterSpacing: -0.8, color: WARNA.utama, marginTop: JARAK.xs },
  sub: { ...TEKS.kecil, color: WARNA.teksRedup },
  statistik: {
    flexDirection: "row",
    marginTop: JARAK.lg,
    paddingTop: JARAK.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: WARNA.garis,
  },
  stat: { flex: 1 },
  statNilai: { ...TEKS.judul, color: WARNA.teks },
  statLabel: { ...TEKS.kecil, color: WARNA.teksRedup },
  jarakAtas: { marginTop: JARAK.md },
  jenis: {
    paddingVertical: JARAK.sm,
    marginBottom: JARAK.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: WARNA.garis,
    paddingBottom: JARAK.md,
  },
  jenisTerakhir: { borderBottomWidth: 0, marginBottom: 0, paddingBottom: JARAK.xs },
  jenisKepala: { flexDirection: "row", alignItems: "center", gap: JARAK.sm },
  jenisNama: { ...TEKS.isi, fontWeight: "600", color: WARNA.teks, flex: 1 },
  jenisAngka: { ...TEKS.isi, fontWeight: "600", color: WARNA.teks },
  trek: { height: 8, borderRadius: SUDUT.penuh, backgroundColor: WARNA.latar, marginTop: JARAK.sm, overflow: "hidden" },
  isiTrek: { height: 8, borderRadius: SUDUT.penuh, backgroundColor: WARNA.utama, minWidth: 4 },
  jenisSub: { ...TEKS.kecil, color: WARNA.teksRedup, marginTop: JARAK.xs },
  cap: { ...TEKS.kecil, color: WARNA.teksPudar, textAlign: "center" },
});
