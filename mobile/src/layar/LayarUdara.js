import { useCallback, useEffect, useState } from "react";
import { Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { Bagian, Ikon, Kartu, Kerangka, Layar, Pesan, Pilihan, CatatanCache } from "../ui/komponen";
import { JARAK, SUDUT, TEKS, WARNA } from "../ui/tema";
import { kategoriPm25, labelKesegaran } from "../ui/udara";
import { ApiAvela } from "../api/ApiService";

const HARI = { mon: "Sen", tue: "Sel", wed: "Rab", thu: "Kam", fri: "Jum", sat: "Sab", sun: "Min" };

// Mitra Avela: perkiraan PM2.5, panduan kesehatan, dan fasilitas kesehatan.
export default function LayarUdara() {
  const [area, setArea] = useState([]);
  const [areaId, setAreaId] = useState(null);
  const [data, setData] = useState(null);
  const [panduan, setPanduan] = useState(null);
  const [fasilitas, setFasilitas] = useState(null);
  const [galat, setGalat] = useState("");
  const [terbuka, setTerbuka] = useState(null);

  useEffect(() => {
    ApiAvela.daftarArea()
      .then((d) => {
        setArea(d.items ?? []);
        setAreaId(d.items?.[0]?.id ?? null);
      })
      .catch((e) => setGalat(e.message));
    ApiAvela.panduan()
      .then((d) => setPanduan(d.items ?? []))
      .catch(() => setPanduan([]));
  }, []);

  const muat = useCallback(async () => {
    if (!areaId) return;
    setGalat("");
    setData(null);
    setFasilitas(null);
    try {
      const [p, f] = await Promise.all([ApiAvela.peringatan(areaId), ApiAvela.fasilitas(areaId)]);
      setData(p);
      setFasilitas(f.items ?? []);
    } catch (e) {
      setGalat(e.message);
    }
  }, [areaId]);

  useEffect(() => {
    muat();
  }, [muat]);

  const kat = data ? kategoriPm25(data.current?.value) : null;
  const deret = (data?.series ?? []).filter((t) => t.value !== null).slice(-24);
  const puncak = Math.max(1, ...deret.map((t) => t.value));

  return (
    <Layar amanAtas={false}>
      <Text style={styles.pengantar}>
        Perkiraan partikel halus PM2.5 dari layanan Avela. Pembakaran sampah terbuka adalah salah satu sumbernya.
      </Text>

      {area.length > 1 ? (
        <Pilihan nilai={areaId} onPilih={setAreaId} opsi={area.map((a) => ({ nilai: a.id, label: a.name }))} />
      ) : null}

      <Pesan judul="Data Avela belum bisa dimuat" aksi="Coba lagi" onAksi={muat}>
        {galat}
      </Pesan>
      <CatatanCache data={data} sumber="Avela" />

      {!data && !galat ? (
        <Kerangka baris={4} />
      ) : data ? (
        <Kartu>
          <View style={styles.atas}>
            <Text style={styles.label}>PM2.5 saat ini</Text>
            {kat ? (
              <View style={[styles.pil, { backgroundColor: kat.latar }]}>
                <Text style={[styles.pilTeks, { color: kat.warna }]}>{kat.label}</Text>
              </View>
            ) : null}
          </View>
          <Text style={styles.angka}>
            {data.current?.value ?? "—"} <Text style={styles.satuan}>µg/m³</Text>
          </Text>
          <Text style={styles.sub}>
            {data.areaName} · {labelKesegaran(data)}
          </Text>

          {deret.length ? (
            <>
              <View style={styles.grafik} accessibilityLabel={`Grafik PM2.5 ${deret.length} jam, tertinggi ${puncak}`}>
                {deret.map((t, i) => (
                  <View
                    key={t.validAt}
                    style={[
                      styles.batang,
                      { height: `${Math.max(6, (t.value / puncak) * 100)}%` },
                      i === deret.length - 1 && styles.batangAkhir,
                    ]}
                  />
                ))}
              </View>
              <View style={styles.sumbu}>
                <Text style={styles.sumbuTeks}>{deret.length} jam lalu</Text>
                <Text style={styles.sumbuTeks}>Puncak {puncak}</Text>
                <Text style={styles.sumbuTeks}>Terakhir</Text>
              </View>
            </>
          ) : null}
          {data.provider ? (
            <Text style={styles.catatan}>
              Kategori mengikuti rentang ISPU dan bersifat perkiraan model ({data.provider}), bukan hasil alat ukur.
            </Text>
          ) : null}
        </Kartu>
      ) : null}

      <Bagian judul="Panduan kesehatan" style={styles.jarakAtas}>
        {panduan === null ? (
          <Kerangka baris={2} />
        ) : panduan.length === 0 ? (
          <Text style={styles.sub}>Panduan belum tersedia.</Text>
        ) : (
          <Kartu style={styles.tanpaPadding}>
            {panduan.map((p, i) => {
              const buka = terbuka === p.id;
              return (
                <View key={p.id} style={i < panduan.length - 1 && styles.garis}>
                  <Pressable
                    onPress={() => setTerbuka(buka ? null : p.id)}
                    accessibilityRole="button"
                    accessibilityState={{ expanded: buka }}
                    style={styles.panduanKepala}
                  >
                    <Ikon name={p.category === "symptoms" ? "medkit-outline" : "shield-checkmark-outline"} size={20} color={WARNA.utama} />
                    <Text style={styles.panduanJudul}>{p.title}</Text>
                    <Ikon name={buka ? "chevron-up" : "chevron-down"} size={18} color={WARNA.teksPudar} />
                  </Pressable>
                  {buka ? (
                    <View style={styles.panduanIsi}>
                      <Text style={styles.panduanTeks}>{p.body}</Text>
                      {p.source?.url ? (
                        <Pressable onPress={() => Linking.openURL(p.source.url)} accessibilityRole="link">
                          <Text style={styles.tautan}>Sumber: {p.source.title}</Text>
                        </Pressable>
                      ) : null}
                    </View>
                  ) : null}
                </View>
              );
            })}
          </Kartu>
        )}
      </Bagian>

      {fasilitas?.length ? (
        <Bagian judul="Fasilitas kesehatan">
          {fasilitas.map((f) => (
            <Kartu key={f.id}>
              <Text style={styles.fasNama}>{f.name}</Text>
              <Text style={styles.sub}>{f.services?.join(" · ")}</Text>
              <View style={styles.jadwal}>
                {f.schedule?.map((j) => (
                  <View key={j.day} style={styles.hari}>
                    <Text style={styles.hariNama}>{HARI[j.day]}</Text>
                    <Text style={styles.hariJam}>{j.hours && j.hours !== "closed" ? j.hours.replace("-", "–") : "Tutup"}</Text>
                  </View>
                ))}
              </View>
              {f.isSimulated ? <Text style={styles.catatan}>Data simulasi dari Avela.</Text> : null}
            </Kartu>
          ))}
        </Bagian>
      ) : null}

      <Text style={styles.sumber}>Sumber: Avela · open-meteo CAMS</Text>
    </Layar>
  );
}

const styles = StyleSheet.create({
  pengantar: { ...TEKS.kecil, color: WARNA.teksRedup, marginBottom: JARAK.md },
  atas: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  label: { ...TEKS.label, color: WARNA.teksRedup },
  pil: { borderRadius: SUDUT.penuh, paddingHorizontal: 10, paddingVertical: 4 },
  pilTeks: { fontSize: 12, fontWeight: "700" },
  angka: { ...TEKS.raksasa, color: WARNA.teks, marginTop: JARAK.xs },
  satuan: { fontSize: 16, fontWeight: "400", color: WARNA.teksRedup, letterSpacing: 0 },
  sub: { ...TEKS.kecil, color: WARNA.teksRedup },
  grafik: { flexDirection: "row", alignItems: "flex-end", gap: 3, height: 96, marginTop: JARAK.lg },
  batang: { flex: 1, backgroundColor: WARNA.utamaRedup, borderRadius: 4 },
  batangAkhir: { backgroundColor: WARNA.utama },
  sumbu: { flexDirection: "row", justifyContent: "space-between", marginTop: JARAK.xs },
  sumbuTeks: { fontSize: 11, color: WARNA.teksPudar },
  catatan: { fontSize: 12, lineHeight: 17, color: WARNA.teksPudar, marginTop: JARAK.md },
  jarakAtas: { marginTop: JARAK.md },
  tanpaPadding: { padding: 0, overflow: "hidden" },
  garis: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: WARNA.garis },
  panduanKepala: { flexDirection: "row", alignItems: "center", gap: JARAK.md, padding: JARAK.md, minHeight: 52 },
  panduanJudul: { ...TEKS.isi, color: WARNA.teks, flex: 1 },
  panduanIsi: { paddingHorizontal: JARAK.md, paddingBottom: JARAK.md, paddingLeft: 52 },
  panduanTeks: { ...TEKS.kecil, color: WARNA.teks },
  tautan: { fontSize: 12, color: WARNA.utama, marginTop: JARAK.sm },
  fasNama: { ...TEKS.subjudul, color: WARNA.teks },
  jadwal: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: JARAK.md },
  hari: { backgroundColor: WARNA.permukaan, borderRadius: SUDUT.kecil, paddingHorizontal: 8, paddingVertical: 6, minWidth: 84 },
  hariNama: { fontSize: 11, fontWeight: "600", color: WARNA.teksRedup },
  hariJam: { fontSize: 12, color: WARNA.teks },
  sumber: { ...TEKS.kecil, color: WARNA.teksPudar, textAlign: "center", marginTop: JARAK.md },
});
