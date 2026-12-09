import { useCallback, useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Bagian, BarisDaftar, Ikon, Kartu, KartuHero, Kerangka, Kosong, Layar, Pesan, Segmen } from "../ui/komponen";
import { JARAK, JENIS, SUDUT, TEKS, WARNA } from "../ui/tema";
import { isoLokal, kg, tambahHari, tanggalPendek, waktuLalu } from "../ui/format";
import { ApiFlowGanic } from "../api/ApiService";
import { useData } from "../konteks/DataContext";
import { useSesi } from "../konteks/SesiContext";

const PERIODE = [
  { nilai: "7", label: "7 hari", hari: 7 },
  { nilai: "30", label: "30 hari", hari: 30 },
  { nilai: "semua", label: "Semua" },
];

// Layar utama koordinator RW: memantau wilayahnya lewat angka gabungan.
// Hanya memanggil GET /rekap dan GET /pengolah, sehingga koordinator tidak
// pernah melihat permintaan atau kode penghasil per rumah tangga.
export default function LayarWilayah({ navigation }) {
  const { pengguna } = useSesi();
  const { pengolah, namaWilayah } = useData();
  const wilayahId = pengguna?.wilayahId;
  const [periode, setPeriode] = useState("30");
  const [rekap, setRekap] = useState(null);
  const [galat, setGalat] = useState("");
  const [menyegarkan, setMenyegarkan] = useState(false);
  const [diperbarui, setDiperbarui] = useState(null);

  const pilihan = PERIODE.find((p) => p.nilai === periode);
  const dari = pilihan.hari ? isoLokal(tambahHari(-(pilihan.hari - 1))) : undefined;

  const muat = useCallback(async () => {
    setGalat("");
    try {
      setRekap(await ApiFlowGanic.ambilRekap({ wilayahId, dari }));
      setDiperbarui(new Date().toISOString());
    } catch (e) {
      setGalat(e.message);
    }
  }, [wilayahId, dari]);

  useEffect(() => {
    setRekap(null);
    muat();
  }, [muat]);
  useEffect(() => navigation.addListener("focus", muat), [navigation, muat]);

  async function segarkan() {
    setMenyegarkan(true);
    await muat();
    setMenyegarkan(false);
  }

  const total = rekap?.total;
  const tuntas = total?.permintaan ? Math.round((total.selesai / total.permintaan) * 100) : 0;
  const maksJenis = rekap ? Math.max(1, ...Object.values(rekap.per_jenis).map((x) => x.terkelola_kg)) : 1;
  const melayani = pengolah.filter((p) => p.melayani_wilayah?.includes(wilayahId));
  const kapasitasHarian = melayani.reduce((n, p) => n + p.kapasitas_kg_per_hari, 0);

  return (
    <Layar onSegarkan={segarkan} menyegarkan={menyegarkan}>
      <Text style={styles.sapa}>Koordinator wilayah</Text>
      <Text style={styles.judul}>{namaWilayah(wilayahId)}</Text>

      <View style={styles.jarakSegmen}>
        <Segmen nilai={periode} onPilih={setPeriode} opsi={PERIODE.map(({ nilai, label }) => ({ nilai, label }))} />
      </View>
      <Text style={styles.cap}>{dari ? `Jadwal penjemputan sejak ${tanggalPendek(dari)}` : "Seluruh jadwal penjemputan"}</Text>

      <Pesan judul="Rekap wilayah belum termuat" aksi="Coba lagi" onAksi={muat}>
        {galat}
      </Pesan>

      {!rekap && !galat ? (
        <Kerangka baris={3} />
      ) : rekap ? (
        <KartuHero>
          <Text style={styles.heroLabel}>Sampah terkelola</Text>
          <Text style={styles.heroAngka}>{kg(total.terkelola_kg)}</Text>
          <Text style={styles.heroSub}>dari perkiraan {kg(total.diajukan_kg)} yang diajukan</Text>
          <View style={styles.heroBawah}>
            <Angka label="Permintaan" nilai={total.permintaan} />
            <Angka label="Selesai" nilai={total.selesai} />
            <Angka label="Tuntas" nilai={`${tuntas}%`} />
          </View>
        </KartuHero>
      ) : null}

      {rekap ? (
        <Bagian judul="Per jenis sampah" style={styles.jarakAtas}>
          <Kartu>
            {Object.keys(rekap.per_jenis).length === 0 ? (
              <Kosong ikon="bar-chart-outline" judul="Belum ada data">
                Belum ada penjemputan di wilayah ini pada periode tersebut.
              </Kosong>
            ) : (
              Object.keys(JENIS)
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
                      <View style={styles.trek}>
                        <View style={[styles.isiTrek, { width: `${(isi.terkelola_kg / maksJenis) * 100}%` }]} />
                      </View>
                      <Text style={styles.cap}>
                        {isi.selesai} dari {isi.permintaan} permintaan selesai
                      </Text>
                    </View>
                  );
                })
            )}
          </Kartu>
        </Bagian>
      ) : null}

      <Bagian judul="Pengolah yang melayani" style={styles.jarakAtas}>
        <Kartu>
          {melayani.length === 0 ? (
            <Kosong ikon="business-outline" judul="Belum ada pengolah">
              Belum ada fasilitas yang terdaftar melayani wilayah ini.
            </Kosong>
          ) : (
            melayani.map((p, i) => (
              <BarisDaftar
                key={p.id}
                ikon="business-outline"
                judul={p.nama}
                sub={p.menerima_jenis.map((j) => JENIS[j]?.label ?? j).join(", ")}
                kanan={kg(p.kapasitas_kg_per_hari)}
                subKanan="per hari"
                terakhir={i === melayani.length - 1}
              />
            ))
          )}
        </Kartu>
        {melayani.length ? <Text style={styles.cap}>Total kapasitas {kg(kapasitasHarian)} per hari</Text> : null}
      </Bagian>

      <View style={styles.privasi}>
        <Ikon name="shield-checkmark-outline" size={16} color={WARNA.teksRedup} />
        <Text style={styles.privasiTeks}>
          Hanya angka gabungan. Koordinator tidak melihat permintaan atau kode penghasil per rumah tangga.
        </Text>
      </View>
      {diperbarui ? <Text style={[styles.cap, styles.tengah]}>Diperbarui {waktuLalu(diperbarui)}</Text> : null}
    </Layar>
  );
}

function Angka({ label, nilai }) {
  return (
    <View>
      <Text style={styles.heroKecil}>{label}</Text>
      <Text style={styles.heroNilai}>{nilai}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  sapa: { ...TEKS.isi, color: WARNA.teksRedup },
  judul: { ...TEKS.besar, color: WARNA.teks, marginBottom: JARAK.md },
  jarakSegmen: { marginBottom: JARAK.xs },
  cap: { ...TEKS.kecil, color: WARNA.teksRedup, marginTop: JARAK.xs, marginBottom: JARAK.sm },
  tengah: { textAlign: "center" },
  heroLabel: { fontSize: 14, fontWeight: "500", color: "rgba(255,255,255,0.85)" },
  heroAngka: { ...TEKS.raksasa, color: "#fff", marginTop: JARAK.sm },
  heroSub: { fontSize: 13, color: "rgba(255,255,255,0.75)" },
  heroBawah: { flexDirection: "row", gap: JARAK.xl, marginTop: JARAK.lg },
  heroKecil: { fontSize: 12, color: "rgba(255,255,255,0.75)" },
  heroNilai: { fontSize: 18, fontWeight: "600", color: "#fff", marginTop: 2 },
  jarakAtas: { marginTop: JARAK.lg },
  jenis: {
    paddingBottom: JARAK.md,
    marginBottom: JARAK.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: WARNA.garis,
  },
  jenisTerakhir: { borderBottomWidth: 0, marginBottom: 0, paddingBottom: 0 },
  jenisKepala: { flexDirection: "row", alignItems: "center", gap: JARAK.sm },
  jenisNama: { ...TEKS.isi, fontWeight: "600", color: WARNA.teks, flex: 1 },
  jenisAngka: { ...TEKS.isi, fontWeight: "600", color: WARNA.teks },
  trek: { height: 8, borderRadius: SUDUT.penuh, backgroundColor: WARNA.latar, marginTop: JARAK.sm, overflow: "hidden" },
  isiTrek: { height: 8, borderRadius: SUDUT.penuh, backgroundColor: WARNA.utama, minWidth: 4 },
  privasi: { flexDirection: "row", gap: JARAK.sm, alignItems: "flex-start", marginTop: JARAK.lg, marginBottom: JARAK.sm },
  privasiTeks: { ...TEKS.kecil, color: WARNA.teksRedup, flex: 1 },
});
