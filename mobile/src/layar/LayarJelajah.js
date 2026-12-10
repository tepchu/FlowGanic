import { useCallback, useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import {
  Baris,
  BarisDaftar,
  Kartu,
  Kepala,
  Kerangka,
  Kolom,
  Kosong,
  Layar,
  LencanaJenis,
  Pesan,
  Pilihan,
  Segmen,
  Tombol,
  CatatanCache,
} from "../ui/komponen";
import { JARAK, JENIS, TEKS, WARNA } from "../ui/tema";
import { kg } from "../ui/format";
import { ApiFlowGanic, ApiVeriqu } from "../api/ApiService";
import { useData } from "../konteks/DataContext";

export default function LayarJelajah({ navigation, route }) {
  const [tab, setTab] = useState(route.params?.tab ?? "pengolah");

  // Aksi cepat di Beranda bisa membuka segmen tertentu.
  useEffect(() => {
    if (route.params?.tab) setTab(route.params.tab);
  }, [route.params?.tab]);

  return (
    <Layar>
      <Kepala judul="Jelajah" />
      <Segmen
        nilai={tab}
        onPilih={setTab}
        opsi={[
          { nilai: "pengolah", label: "Pengolah" },
          { nilai: "kafe", label: "Kafe sekitar" },
        ]}
      />
      {tab === "pengolah" ? <DaftarPengolah /> : <DaftarKafe navigation={navigation} />}
    </Layar>
  );
}

function DaftarPengolah() {
  const { namaWilayah } = useData();
  const [jenis, setJenis] = useState(null);
  const [daftar, setDaftar] = useState(null);
  const [galat, setGalat] = useState("");

  const muat = useCallback(async () => {
    setGalat("");
    setDaftar(null);
    try {
      setDaftar((await ApiFlowGanic.ambilPengolah(undefined, jenis ?? undefined)).pengolah);
    } catch (e) {
      setGalat(e.message);
    }
  }, [jenis]);

  useEffect(() => {
    muat();
  }, [muat]);

  return (
    <>
      <Text style={styles.pengantar}>Fasilitas yang menerima sampah dari wilayah layanan FlowGanic.</Text>
      <Pilihan
        nilai={jenis}
        onPilih={setJenis}
        opsi={[{ nilai: null, label: "Semua" }, ...Object.entries(JENIS).map(([n, j]) => ({ nilai: n, label: j.label }))]}
      />
      <Pesan judul="Daftar pengolah belum termuat" aksi="Coba lagi" onAksi={muat}>
        {galat}
      </Pesan>
      {daftar === null && !galat ? (
        <>
          <Kerangka />
          <Kerangka />
        </>
      ) : daftar?.length === 0 ? (
        <Kosong ikon="business-outline" judul="Belum ada pengolah" aksi="Tampilkan semua" onAksi={() => setJenis(null)}>
          Belum ada fasilitas yang menerima jenis sampah ini.
        </Kosong>
      ) : (
        daftar?.map((p) => (
          <Kartu key={p.id}>
            <Text style={styles.nama}>{p.nama}</Text>
            <View style={styles.deret}>
              {p.menerima_jenis.map((j) => (
                <LencanaJenis key={j} jenis={j} />
              ))}
            </View>
            <Baris ikon="speedometer-outline" kiri="Kapasitas" kanan={`${kg(p.kapasitas_kg_per_hari)} / hari`} />
            <Baris ikon="location-outline" kiri="Melayani" kanan={p.melayani_wilayah.map(namaWilayah).join(", ")} terakhir />
          </Kartu>
        ))
      )}
    </>
  );
}

const KECAMATAN = ["Coblong", "Bandung Wetan", "Sumur Bandung", "Lengkong", "Sukajadi"];

// Mitra Veriqu: direktori kafe Bandung. Kafe dipakai sebagai penghasil sampah
// organik (ampas kopi, sisa makanan) yang bisa langsung diajukan penjemputannya.
function DaftarKafe({ navigation }) {
  const [kecamatan, setKecamatan] = useState("Coblong");
  const [cari, setCari] = useState("");
  const [kueri, setKueri] = useState("");
  const [daftar, setDaftar] = useState(null);
  const [halaman, setHalaman] = useState(1);
  const [totalHalaman, setTotalHalaman] = useState(1);
  const [totalItem, setTotalItem] = useState(0);
  const [cacheKafe, setCacheKafe] = useState(null);
  const [galat, setGalat] = useState("");
  const [memuatLagi, setMemuatLagi] = useState(false);

  const muat = useCallback(
    async (hal = 1) => {
      setGalat("");
      if (hal === 1) setDaftar(null);
      else setMemuatLagi(true);
      try {
        const d = await ApiVeriqu.daftarKafe({ kecamatan, cari: kueri, halaman: hal });
        setDaftar((lama) => (hal === 1 ? d.items : [...(lama ?? []), ...d.items]));
        if (hal === 1) setCacheKafe(d.dariCache ? d : null);
        setHalaman(d.page);
        setTotalHalaman(d.totalPages);
        setTotalItem(d.totalItems);
      } catch (e) {
        setGalat(e.message);
      } finally {
        setMemuatLagi(false);
      }
    },
    [kecamatan, kueri]
  );

  useEffect(() => {
    muat(1);
  }, [muat]);

  // Pencarian dijalankan setelah pengguna berhenti mengetik sebentar.
  useEffect(() => {
    const t = setTimeout(() => setKueri(cari.trim()), 350);
    return () => clearTimeout(t);
  }, [cari]);

  return (
    <>
      <Text style={styles.pengantar}>
        Kafe menghasilkan ampas kopi dan sisa makanan setiap hari. Pilih kafe untuk mengajukan penjemputan sampah organiknya.
      </Text>
      <Kolom
        label="Cari kafe"
        value={cari}
        onChangeText={setCari}
        placeholder="Nama kafe"
        autoCorrect={false}
        returnKeyType="search"
      />
      <Pilihan nilai={kecamatan} onPilih={setKecamatan} opsi={KECAMATAN.map((k) => ({ nilai: k, label: k }))} />

      <Pesan judul="Direktori kafe Veriqu belum termuat" aksi="Coba lagi" onAksi={() => muat(1)}>
        {galat}
      </Pesan>
      <CatatanCache data={cacheKafe} sumber="Veriqu" />

      {daftar === null && !galat ? (
        <Kerangka baris={4} />
      ) : daftar?.length === 0 ? (
        <Kosong ikon="cafe-outline" judul="Kafe tidak ditemukan" aksi={cari ? "Hapus pencarian" : undefined} onAksi={() => setCari("")}>
          Coba kata kunci lain atau pilih kecamatan berbeda.
        </Kosong>
      ) : daftar ? (
        <>
          <Text style={styles.jumlah}>
            {totalItem} kafe di {kecamatan}
          </Text>
          <Kartu style={styles.daftar}>
            {daftar.map((k, i) => (
              <BarisDaftar
                key={k.id}
                ikon="cafe-outline"
                judul={k.name}
                sub={k.address || k.area}
                onPress={() => navigation.navigate("Kafe", { id: k.id, nama: k.name })}
                terakhir={i === daftar.length - 1}
              />
            ))}
          </Kartu>
          {halaman < totalHalaman ? (
            <Tombol label="Muat lebih banyak" jenis="sekunder" onPress={() => muat(halaman + 1)} sibuk={memuatLagi} />
          ) : null}
        </>
      ) : null}
      <Text style={styles.sumber}>Sumber: Veriqu · data © kontributor OpenStreetMap (ODbL)</Text>
    </>
  );
}

const styles = StyleSheet.create({
  pengantar: { ...TEKS.kecil, color: WARNA.teksRedup, marginBottom: JARAK.md },
  nama: { ...TEKS.subjudul, color: WARNA.teks },
  deret: { flexDirection: "row", flexWrap: "wrap", gap: JARAK.xs, marginTop: JARAK.sm, marginBottom: JARAK.xs },
  jumlah: { ...TEKS.label, color: WARNA.teksRedup, marginBottom: JARAK.sm },
  daftar: { paddingVertical: JARAK.xs },
  sumber: { ...TEKS.kecil, color: WARNA.teksPudar, textAlign: "center", marginTop: JARAK.md },
});
