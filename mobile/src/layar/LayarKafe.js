import { useCallback, useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Baris, CatatanCache, Ikon, Kartu, Kerangka, Layar, Pesan, Tombol } from "../ui/komponen";
import { JARAK, SUDUT, TEKS, WARNA } from "../ui/tema";
import { ApiVeriqu } from "../api/ApiService";
import { useSesi } from "../konteks/SesiContext";

// Kode penghasil untuk kafe tetap anonim terhadap orang: hanya id direktori.
export const refKafe = (id) => `kafe-${String(id).toLowerCase().replace(/[^a-z0-9-]/g, "")}`.slice(0, 40);

const FASILITAS = [
  { kunci: "wifi", ikon: "wifi-outline", label: "Wi-Fi" },
  { kunci: "outdoor_seating", ikon: "sunny-outline", label: "Area luar" },
  { kunci: "takeaway", ikon: "bag-handle-outline", label: "Bawa pulang" },
  { kunci: "halal", ikon: "checkmark-circle-outline", label: "Halal" },
];

export default function LayarKafe({ route, navigation }) {
  const { id } = route.params;
  const { pengguna } = useSesi();
  const [kafe, setKafe] = useState(null);
  const [galat, setGalat] = useState("");

  const muat = useCallback(async () => {
    setGalat("");
    try {
      setKafe(await ApiVeriqu.ambilKafe(id));
    } catch (e) {
      setGalat(e.message);
    }
  }, [id]);

  useEffect(() => {
    muat();
  }, [muat]);

  if (!kafe) {
    return (
      <Layar amanAtas={false}>
        {galat ? (
          <Pesan judul="Data kafe tidak dapat dibuka" aksi="Coba lagi" onAksi={muat}>
            {galat}
          </Pesan>
        ) : (
          <Kerangka baris={4} />
        )}
      </Layar>
    );
  }

  const ada = FASILITAS.filter((f) => kafe[f.kunci]);

  return (
    <Layar amanAtas={false}>
      <View style={styles.kepala}>
        <View style={styles.ikon}>
          <Ikon name="cafe" size={28} color={WARNA.utama} />
        </View>
        <Text style={styles.nama}>{kafe.name}</Text>
        <Text style={styles.area}>Kec. {kafe.area}</Text>
      </View>

      <CatatanCache data={kafe} sumber="Veriqu" />
      <Kartu>
        <Baris ikon="location-outline" kiri="Alamat" kanan={kafe.address || "Tidak tercatat"} />
        <Baris ikon="time-outline" kiri="Jam buka" kanan={kafe.opening_hours || "Tidak tercatat"} />
        <Baris ikon="restaurant-outline" kiri="Jenis" kanan={kafe.cuisine ? kafe.cuisine.replace(/_/g, " ") : "Kafe"} terakhir />
      </Kartu>

      {ada.length ? (
        <View style={styles.fasilitas}>
          {ada.map((f) => (
            <View key={f.kunci} style={styles.fasilitasItem}>
              <Ikon name={f.ikon} size={16} color={WARNA.teksRedup} />
              <Text style={styles.fasilitasTeks}>{f.label}</Text>
            </View>
          ))}
        </View>
      ) : null}

      <View style={styles.ajakan}>
        <Ikon name="leaf-outline" size={20} color={WARNA.utama} />
        <Text style={styles.ajakanTeks}>
          Ampas kopi dan sisa makanan kafe ini bisa diolah menjadi pakan maggot atau kompos.
        </Text>
      </View>

      {pengguna?.peran === "kafe" && refKafe(kafe.id) === pengguna.penghasilRef ? (
        <Tombol
          label="Ajukan penjemputan organik"
          ikon="leaf"
          onPress={() => navigation.navigate("Utama", {
            screen: "Ajukan",
            params: { penghasil: { ref: pengguna.penghasilRef, nama: kafe.name }, jenis: "ORGANIK" },
          })}
        />
      ) : (
        <Pesan nada="info">Pengajuan atas nama kafe hanya tersedia bagi akun pengelola kafe tersebut.</Pesan>
      )}
      <Text style={styles.sumber}>Sumber: Veriqu · © kontributor OpenStreetMap ({kafe.osm_ref})</Text>
    </Layar>
  );
}

const styles = StyleSheet.create({
  kepala: { alignItems: "center", marginBottom: JARAK.lg, marginTop: JARAK.sm },
  ikon: {
    width: 72, height: 72, borderRadius: 36, backgroundColor: WARNA.utamaRedup,
    alignItems: "center", justifyContent: "center", marginBottom: JARAK.md,
  },
  nama: { ...TEKS.judul, color: WARNA.teks, textAlign: "center" },
  area: { ...TEKS.kecil, color: WARNA.teksRedup, marginTop: 2 },
  fasilitas: { flexDirection: "row", flexWrap: "wrap", gap: JARAK.sm, marginBottom: JARAK.md },
  fasilitasItem: {
    flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: WARNA.permukaan,
    borderRadius: SUDUT.penuh, paddingHorizontal: 12, paddingVertical: 6,
  },
  fasilitasTeks: { fontSize: 13, color: WARNA.teks },
  ajakan: {
    flexDirection: "row", gap: JARAK.sm, alignItems: "center", backgroundColor: WARNA.utamaRedup,
    borderRadius: SUDUT.besar, padding: JARAK.md, marginBottom: JARAK.md,
  },
  ajakanTeks: { ...TEKS.kecil, color: WARNA.teks, flex: 1 },
  sumber: { ...TEKS.kecil, color: WARNA.teksPudar, textAlign: "center", marginTop: JARAK.md },
});
