import { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import {
  AksiCepat,
  BarisDaftar,
  Ikon,
  Kartu,
  KartuHero,
  Kerangka,
  Kosong,
  Layar,
  LencanaStatus,
  Pesan,
  TautanKecil,
} from "../ui/komponen";
import { JARAK, JENIS, STATUS, SUDUT, TEKS, WARNA } from "../ui/tema";
import { kg, tanggalPanjang, waktuLalu } from "../ui/format";
import { adaData, kategoriPm25, labelKesegaran } from "../ui/udara";
import { ApiAvela, ApiFlowGanic } from "../api/ApiService";
import { useData } from "../konteks/DataContext";
import { useSesi } from "../konteks/SesiContext";

function sapaan() {
  const jam = new Date().getHours();
  if (jam < 11) return "Selamat pagi";
  if (jam < 15) return "Selamat siang";
  if (jam < 18) return "Selamat sore";
  return "Selamat malam";
}

export default function LayarBeranda({ navigation }) {
  const { pengguna } = useSesi();
  const { muatMilik } = useData();
  const kafe = pengguna?.peran === "kafe";
  const [rekap, setRekap] = useState(null);
  const [galatRekap, setGalatRekap] = useState("");
  const [terbaru, setTerbaru] = useState(null);
  const [udara, setUdara] = useState(null);
  const [galatUdara, setGalatUdara] = useState("");
  const [menyegarkan, setMenyegarkan] = useState(false);

  const muatRekap = useCallback(async () => {
    setGalatRekap("");
    try {
      setRekap(await ApiFlowGanic.ambilRekap());
    } catch (e) {
      setGalatRekap(e.message);
    }
  }, []);

  const muatTerbaru = useCallback(async () => {
    try {
      setTerbaru(await muatMilik());
    } catch {
      setTerbaru([]);
    }
  }, [muatMilik]);

  // Avela: utamakan Bandung. Bila Bandung belum punya perkiraan, tampilkan
  // area lain yang punya data agar kartu tidak kosong, dengan nama areanya.
  const muatUdara = useCallback(async () => {
    setGalatUdara("");
    try {
      const { items } = await ApiAvela.daftarArea();
      if (!items?.length) return setUdara({ kosong: true });
      const urut = [...items].sort((a, b) => (b.id === "bandung") - (a.id === "bandung"));
      let pertama = null;
      for (const a of urut) {
        const p = await ApiAvela.peringatan(a.id);
        pertama ??= p;
        if (adaData(p)) return setUdara(p);
      }
      setUdara(pertama);
    } catch (e) {
      setGalatUdara(e.message);
    }
  }, []);

  useEffect(() => {
    muatRekap();
    muatUdara();
  }, [muatRekap, muatUdara]);
  useEffect(() => {
    muatTerbaru();
  }, [muatTerbaru]);
  useEffect(
    () =>
      navigation.addListener("focus", () => {
        muatRekap();
        muatTerbaru();
      }),
    [navigation, muatRekap, muatTerbaru]
  );

  async function segarkan() {
    setMenyegarkan(true);
    await Promise.all([muatRekap(), muatTerbaru(), muatUdara()]);
    setMenyegarkan(false);
  }

  // Warga melihat rekap RW; kafe melihat hasil kafenya sendiri.
  const total = kafe
    ? terbaru && {
        terkelola_kg: terbaru.filter((p) => p.status === "selesai").reduce((n, p) => n + p.volume_kg, 0),
        permintaan: terbaru.length,
        selesai: terbaru.filter((p) => p.status === "selesai").length,
      }
    : rekap?.total;
  const kat = udara && !udara.kosong ? kategoriPm25(udara.current?.value) : null;

  return (
    <Layar onSegarkan={segarkan} menyegarkan={menyegarkan}>
      {/* Kepala: merek di kiri, profil di kanan */}
      <View style={styles.atas}>
        <View style={styles.merek}>
          <View style={styles.logo}>
            <Ikon name="leaf" size={16} color="#fff" />
          </View>
          <Text style={styles.namaMerek}>FlowGanic</Text>
        </View>
        <Pressable
          onPress={() => navigation.navigate("Profil")}
          accessibilityRole="button"
          accessibilityLabel="Buka profil"
          style={styles.avatar}
        >
          <Text style={styles.inisial}>{(pengguna?.nama ?? "?").charAt(0)}</Text>
        </Pressable>
      </View>

      <Text style={styles.sapa}>{sapaan()},</Text>
      <Text style={styles.judul}>{pengguna?.nama ?? "Warga"}</Text>
      {kafe ? (
        <View style={styles.peran}>
          <Ikon name="cafe-outline" size={14} color={WARNA.utama} />
          <Text style={styles.peranTeks}>Pengelola kafe · ampas kopi & sisa makanan</Text>
        </View>
      ) : null}

      {/* Kartu utama: total sampah terkelola */}
      <KartuHero
        onPress={() => navigation.navigate(kafe ? "Aktivitas" : "Rekap")}
        labelAkses={kafe ? "Lihat semua penjemputan kafe" : "Lihat rekap lengkap"}
      >
        <View style={styles.heroAtas}>
          <Text style={styles.heroLabel}>{kafe ? "Organik kafe terkelola" : "Sampah terkelola"}</Text>
          <View style={styles.heroPil}>
            <Text style={styles.heroPilTeks}>{kafe ? "Kafe · Coblong" : "RW 05 · Coblong"}</Text>
          </View>
        </View>
        {galatRekap && !kafe ? (
          <Text style={styles.heroGalat}>Rekap belum termuat. Tarik ke bawah untuk mencoba lagi.</Text>
        ) : (
          <>
            <Text style={styles.heroAngka}>{total ? kg(total.terkelola_kg) : "—"}</Text>
            <View style={styles.heroBawah}>
              <View>
                <Text style={styles.heroKecil}>Permintaan</Text>
                <Text style={styles.heroNilai}>{total?.permintaan ?? "—"}</Text>
              </View>
              <View>
                <Text style={styles.heroKecil}>Selesai</Text>
                <Text style={styles.heroNilai}>{total?.selesai ?? "—"}</Text>
              </View>
              <View style={styles.heroPanah}>
                <Text style={styles.heroKecil}>{kafe ? "Aktivitas" : "Rekap"}</Text>
                <Ikon name="arrow-forward" size={18} color="#fff" />
              </View>
            </View>
          </>
        )}
      </KartuHero>

      {/* Aksi cepat */}
      <View style={styles.aksi}>
        <AksiCepat ikon="add" label="Ajukan" onPress={() => navigation.navigate("Ajukan")} />
        <AksiCepat ikon="time-outline" label="Aktivitas" onPress={() => navigation.navigate("Aktivitas")} />
        {kafe ? (
          <AksiCepat ikon="cloudy-outline" label="Udara" onPress={() => navigation.navigate("Udara")} />
        ) : (
          <AksiCepat ikon="cafe-outline" label="Kafe" onPress={() => navigation.navigate("Jelajah", { tab: "kafe" })} />
        )}
        <AksiCepat ikon="business-outline" label="Pengolah" onPress={() => navigation.navigate("Jelajah", { tab: "pengolah" })} />
      </View>

      {/* Mitra Avela: kualitas udara */}
      <Kartu onPress={() => navigation.navigate("Udara")} labelAkses="Lihat kualitas udara dan panduan" style={styles.kartuUdara}>
        <View style={styles.udaraAtas}>
          <View style={styles.udaraIkon}>
            <Ikon name="cloudy-outline" size={20} color={WARNA.utama} />
          </View>
          <View style={styles.lentur}>
            <Text style={styles.udaraJudul}>Kualitas udara</Text>
            <Text style={styles.udaraSub}>
              {galatUdara
                ? "Data Avela belum bisa dimuat"
                : udara?.kosong
                  ? "Belum ada area dari Avela"
                  : udara
                    ? `${udara.areaName} · ${udara.dariCache ? `tersimpan ${waktuLalu(udara.dariCache.disimpanPada)}, Avela tidak terjangkau` : labelKesegaran(udara)}`
                    : "Memuat dari Avela…"}
            </Text>
          </View>
          {kat ? (
            <View style={[styles.udaraPil, { backgroundColor: kat.latar }]}>
              <Text style={[styles.udaraPilTeks, { color: kat.warna }]}>{kat.label}</Text>
            </View>
          ) : null}
        </View>
        {udara?.current ? (
          <Text style={styles.udaraAngka}>
            {udara.current.value} <Text style={styles.udaraSatuan}>µg/m³ PM2.5</Text>
          </Text>
        ) : null}
        <View style={styles.tip}>
          <Ikon name="flame-outline" size={16} color={WARNA.teksRedup} />
          <Text style={styles.tipTeks}>Jangan bakar sampah. Asapnya menambah PM2.5 di sekitar rumah.</Text>
        </View>
      </Kartu>

      {/* Permintaan terbaru, ala daftar transaksi */}
      <View style={styles.bagianKepala}>
        <Text style={styles.bagianJudul}>Permintaan terbaru</Text>
        {terbaru?.length ? <TautanKecil label="Lihat semua" onPress={() => navigation.navigate("Aktivitas")} /> : null}
      </View>
      {terbaru === null ? (
        <Kerangka baris={2} />
      ) : terbaru.length === 0 ? (
        <Kartu>
          <Kosong ikon="leaf-outline" judul="Belum ada permintaan" aksi="Ajukan penjemputan" onAksi={() => navigation.navigate("Ajukan")}>
            Ajukan penjemputan pertama Anda, kami carikan pengolahnya.
          </Kosong>
        </Kartu>
      ) : (
        <Kartu style={styles.daftar}>
          {terbaru.slice(0, 3).map((p, i) => (
            <BarisDaftar
              key={p.id}
              ikon={JENIS[p.jenis].ikon}
              warnaIkon={{ warna: STATUS[p.status].warna, latar: STATUS[p.status].latar }}
              judul={`${JENIS[p.jenis].label} · ${kg(p.volume_kg ?? p.perkiraan_kg)}`}
              sub={tanggalPanjang(p.jadwal)}
              kanan={<LencanaStatus status={p.status} />}
              onPress={() => navigation.navigate("DetailPermintaan", { id: p.id })}
              terakhir={i === Math.min(terbaru.length, 3) - 1}
            />
          ))}
        </Kartu>
      )}

      {galatRekap ? (
        <Pesan judul="Layanan FlowGanic tidak terjangkau" aksi="Coba lagi" onAksi={segarkan}>
          {galatRekap}
        </Pesan>
      ) : null}
    </Layar>
  );
}

const styles = StyleSheet.create({
  atas: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: JARAK.lg },
  merek: { flexDirection: "row", alignItems: "center", gap: JARAK.sm },
  logo: { width: 28, height: 28, borderRadius: 9, backgroundColor: WARNA.utama, alignItems: "center", justifyContent: "center" },
  namaMerek: { fontSize: 18, fontWeight: "700", color: WARNA.teks, letterSpacing: -0.3 },
  avatar: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: WARNA.utamaRedup,
    alignItems: "center", justifyContent: "center",
  },
  inisial: { fontSize: 16, fontWeight: "700", color: WARNA.utama },
  sapa: { ...TEKS.isi, color: WARNA.teksRedup },
  judul: { ...TEKS.besar, color: WARNA.teks, marginBottom: JARAK.lg },
  peran: { flexDirection: "row", alignItems: "center", gap: JARAK.xs, marginTop: -JARAK.md, marginBottom: JARAK.lg },
  peranTeks: { ...TEKS.kecil, color: WARNA.utama, fontWeight: "600" },

  heroAtas: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  heroLabel: { fontSize: 14, fontWeight: "500", color: "rgba(255,255,255,0.85)" },
  heroPil: { backgroundColor: "rgba(255,255,255,0.18)", borderRadius: SUDUT.penuh, paddingHorizontal: 10, paddingVertical: 4 },
  heroPilTeks: { fontSize: 12, fontWeight: "600", color: "#fff" },
  heroAngka: { ...TEKS.raksasa, color: "#fff", marginTop: JARAK.sm },
  heroGalat: { ...TEKS.isi, color: "#fff", marginTop: JARAK.md },
  heroBawah: { flexDirection: "row", gap: JARAK.xl, marginTop: JARAK.lg, alignItems: "flex-end" },
  heroKecil: { fontSize: 12, color: "rgba(255,255,255,0.75)" },
  heroNilai: { fontSize: 18, fontWeight: "600", color: "#fff", marginTop: 2 },
  heroPanah: { marginLeft: "auto", flexDirection: "row", alignItems: "center", gap: JARAK.xs },

  aksi: { flexDirection: "row", marginBottom: JARAK.lg },

  kartuUdara: { marginBottom: JARAK.lg },
  udaraAtas: { flexDirection: "row", alignItems: "center", gap: JARAK.md },
  udaraIkon: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: WARNA.utamaRedup,
    alignItems: "center", justifyContent: "center",
  },
  lentur: { flex: 1 },
  udaraJudul: { ...TEKS.isi, fontWeight: "600", color: WARNA.teks },
  udaraSub: { ...TEKS.kecil, color: WARNA.teksRedup },
  udaraPil: { borderRadius: SUDUT.penuh, paddingHorizontal: 10, paddingVertical: 4 },
  udaraPilTeks: { fontSize: 12, fontWeight: "700" },
  udaraAngka: { fontSize: 26, fontWeight: "600", color: WARNA.teks, marginTop: JARAK.md, letterSpacing: -0.5 },
  udaraSatuan: { fontSize: 14, fontWeight: "400", color: WARNA.teksRedup },
  tip: {
    flexDirection: "row", gap: JARAK.sm, alignItems: "center", marginTop: JARAK.md,
    backgroundColor: WARNA.permukaan, borderRadius: SUDUT.sedang, padding: JARAK.sm + 4,
  },
  tipTeks: { ...TEKS.kecil, color: WARNA.teksRedup, flex: 1 },

  bagianKepala: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: JARAK.sm },
  bagianJudul: { ...TEKS.subjudul, color: WARNA.teks },
  daftar: { paddingVertical: JARAK.xs },
});
