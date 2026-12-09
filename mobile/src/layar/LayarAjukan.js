import { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import {
  Bagian,
  Ikon,
  Kartu,
  Kepala,
  Layar,
  PemilihTanggal,
  PengaturAngka,
  Pesan,
  Pilihan,
  PilihanKartu,
  Tombol,
} from "../ui/komponen";
import { JARAK, JENIS, TEKS, WARNA } from "../ui/tema";
import { isoLokal, tambahHari, tanggalPanjang } from "../ui/format";
import { PENGHASIL_REF } from "../api/konfigurasi";
import { ApiFlowGanic } from "../api/ApiService";
import { useData } from "../konteks/DataContext";
import { useSesi } from "../konteks/SesiContext";

const HARI = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

function opsiTanggal(jumlah = 14) {
  return Array.from({ length: jumlah }, (_, i) => {
    const t = tambahHari(i);
    const iso = isoLokal(t);
    return {
      iso,
      atas: i === 0 ? "Hari ini" : i === 1 ? "Besok" : HARI[t.getDay()],
      angka: t.getDate(),
      bawah: BULAN[t.getMonth()],
      labelAkses: tanggalPanjang(iso),
    };
  });
}

export default function LayarAjukan({ navigation, route }) {
  const { wilayah, galatRujukan, muatRujukan, namaWilayah, simpanId } = useData();
  const { pengguna } = useSesi();
  // Akun kafe selalu mengajukan atas nama kafenya sendiri.
  const kafeSaya = pengguna?.peran === "kafe" ? { ref: pengguna.penghasilRef, nama: pengguna.nama, tetap: true } : null;
  const tanggal = useMemo(() => opsiTanggal(), []);

  const [wilayahId, setWilayahId] = useState(null);
  const [jenis, setJenis] = useState("ORGANIK");
  const [berat, setBerat] = useState("10");
  const [jadwal, setJadwal] = useState(tanggal[1].iso);
  const [galat, setGalat] = useState("");
  const [sibuk, setSibuk] = useState(false);
  // Penghasil bawaan adalah rumah pengguna; dari layar kafe (Veriqu) bisa
  // diganti menjadi kafe tersebut.
  const [penghasil, setPenghasil] = useState(kafeSaya);

  useEffect(() => {
    const p = route.params;
    if (p?.penghasil && !kafeSaya) setPenghasil(p.penghasil);
    if (p?.jenis) setJenis(p.jenis);
  }, [route.params]);

  // Bawaan yang masuk akal: wilayah pilot langsung terpilih.
  useEffect(() => {
    if (!wilayahId && wilayah.length) {
      setWilayahId((wilayah.find((w) => w.pilot) ?? wilayah[0]).id);
    }
  }, [wilayah, wilayahId]);

  const beratSah = Number(berat) >= 1 && Number(berat) <= 1000;
  const siap = wilayahId && jenis && beratSah && jadwal;

  async function kirim() {
    if (!siap) return;
    setSibuk(true);
    setGalat("");
    try {
      const p = await ApiFlowGanic.ajukanPermintaan({
        penghasilRef: penghasil?.ref ?? pengguna?.penghasilRef ?? PENGHASIL_REF,
        wilayahId,
        jenis,
        perkiraanKg: Number(berat),
        jadwal,
      });
      await simpanId(p.id);
      navigation.navigate("DetailPermintaan", { id: p.id, asal: p.duplikat ? "duplikat" : "baru" });
    } catch (e) {
      setGalat(e.message);
    } finally {
      setSibuk(false);
    }
  }

  return (
    <Layar>
      <Kepala
        judul="Ajukan penjemputan"
        keterangan="Pilih jenis, berat, dan tanggal. Kami carikan pengolah yang masih punya kapasitas."
      />

      {penghasil ? (
        <View style={styles.atasNama}>
          <Ikon name="cafe" size={20} color={WARNA.utama} />
          <View style={styles.lentur}>
            <Text style={styles.atasNamaLabel}>Atas nama kafe</Text>
            <Text style={styles.atasNamaTeks}>{penghasil.nama}</Text>
          </View>
          {penghasil.tetap ? null : <Pressable
            onPress={() => {
              setPenghasil(null);
              navigation.setParams({ penghasil: undefined, jenis: undefined });
            }}
            accessibilityRole="button"
            accessibilityLabel="Batalkan, ajukan atas nama rumah sendiri"
            hitSlop={10}
          >
            <Ikon name="close-circle" size={22} color={WARNA.teksPudar} />
          </Pressable>}
        </View>
      ) : null}

      {galatRujukan ? (
        <Pesan judul="Daftar wilayah belum termuat" aksi="Coba lagi" onAksi={muatRujukan}>
          {galatRujukan}
        </Pesan>
      ) : null}

      <PilihanKartu
        label="Jenis sampah"
        nilai={jenis}
        onPilih={setJenis}
        opsi={Object.entries(JENIS).map(([nilai, j]) => ({
          nilai,
          label: j.label,
          keterangan: j.contoh,
          ikon: j.ikon,
        }))}
      />

      <PengaturAngka
        label="Perkiraan berat"
        nilai={berat}
        onUbah={setBerat}
        satuan="kg"
        langkah={1}
        cepat={[5, 10, 20, 50]}
        bantuan="Perkiraan saja, berat pasti dicatat pengolah."
      />

      <PemilihTanggal label="Tanggal penjemputan" nilai={jadwal} opsi={tanggal} onPilih={setJadwal} />

      {wilayah.length > 1 ? (
        <Pilihan
          label="Wilayah"
          nilai={wilayahId}
          onPilih={setWilayahId}
          opsi={wilayah.map((w) => ({ nilai: w.id, label: w.nama }))}
        />
      ) : null}

      {/* Ringkasan sebelum mengirim: pengguna melihat persis apa yang diajukan. */}
      <Bagian judul="Ringkasan">
        <Kartu>
          <View style={styles.ringkas}>
            <Ikon name={JENIS[jenis].ikon} size={22} color={WARNA.utama} />
            <Text style={styles.ringkasTeks}>
              {beratSah ? `${berat} kg` : "—"} sampah {JENIS[jenis].label.toLowerCase()}
            </Text>
          </View>
          <View style={styles.ringkas}>
            <Ikon name="calendar-outline" size={22} color={WARNA.utama} />
            <Text style={styles.ringkasTeks}>{tanggalPanjang(jadwal)}</Text>
          </View>
          <View style={styles.ringkas}>
            <Ikon name="location-outline" size={22} color={WARNA.utama} />
            <Text style={styles.ringkasTeks}>{wilayahId ? namaWilayah(wilayahId) : "Memuat wilayah…"}</Text>
          </View>
        </Kartu>
      </Bagian>

      <Pesan judul="Pengajuan belum terkirim">{galat}</Pesan>

      <Tombol label="Ajukan penjemputan" ikon="paper-plane-outline" onPress={kirim} sibuk={sibuk} nonaktif={!siap} />
      <Text style={styles.privasi}>
        Identitas Anda dikirim sebagai kode anonim. Nama dan alamat tidak disimpan.
      </Text>
    </Layar>
  );
}

const styles = StyleSheet.create({
  ringkas: { flexDirection: "row", alignItems: "center", gap: JARAK.md, paddingVertical: 6 },
  ringkasTeks: { ...TEKS.isi, color: WARNA.teks, flex: 1 },
  atasNama: {
    flexDirection: "row", alignItems: "center", gap: JARAK.md, backgroundColor: WARNA.utamaRedup,
    borderRadius: 20, padding: JARAK.md, marginBottom: JARAK.lg,
  },
  lentur: { flex: 1 },
  atasNamaLabel: { fontSize: 12, color: WARNA.teksRedup },
  atasNamaTeks: { ...TEKS.isi, fontWeight: "600", color: WARNA.teks },
  privasi: { ...TEKS.kecil, color: WARNA.teksRedup, textAlign: "center", marginTop: JARAK.md },
});
