import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Bagian, Baris, Ikon, Kartu, Konfirmasi, Layar, LencanaStatus, Pesan, Tombol } from "../ui/komponen";
import { JARAK, TEKS, WARNA } from "../ui/tema";
import { KONFIG, PENGHASIL_REF, PERAN } from "../api/konfigurasi";
import { ApiFlowGanic, MITRA } from "../api/ApiService";
import { useSesi } from "../konteks/SesiContext";
import { useData } from "../konteks/DataContext";
import { kg } from "../ui/format";

// Heuristik #10: bantuan singkat yang selalu bisa dibuka, berurutan sesuai
// alur yang sebenarnya dijalani warga.
const LANGKAH = [
  { ikon: "create-outline", judul: "Ajukan", teks: "Pilih jenis sampah, perkiraan berat, dan tanggal jemput." },
  { ikon: "git-compare-outline", judul: "Dicocokkan", teks: "Sistem memilih pengolah yang melayani wilayah Anda dan masih punya kapasitas." },
  { ikon: "car-outline", judul: "Dijemput", teks: "Siapkan sampah terpilah pada tanggal yang dipilih." },
  { ikon: "checkmark-done-outline", judul: "Tercatat", teks: "Pengolah mengonfirmasi berat, lalu angkanya masuk rekap." },
];

const LANGKAH_PETUGAS = [
  { ikon: "list-outline", judul: "Lihat tugas", teks: "Tab Tugas berisi penjemputan yang dicocokkan sistem ke fasilitas Anda." },
  { ikon: "car-outline", judul: "Jemput", teks: "Datangi penghasil pada tanggal yang tertera." },
  { ikon: "scale-outline", judul: "Timbang dan konfirmasi", teks: "Catat berat sebenarnya. Angkanya langsung masuk rekap." },
  { ikon: "swap-horizontal-outline", judul: "Tidak sanggup?", teks: "Tolak penugasan; sistem mengalihkannya ke pengolah lain." },
];

const LANGKAH_KOORDINATOR = [
  { ikon: "map-outline", judul: "Pantau wilayah", teks: "Tab Wilayah merangkum sampah terkelola di RW Anda per periode." },
  { ikon: "pie-chart-outline", judul: "Baca per jenis", teks: "Lihat jenis sampah mana yang paling banyak dan berapa yang tuntas." },
  { ikon: "business-outline", judul: "Cek kapasitas", teks: "Pastikan pengolah yang melayani wilayah masih cukup kapasitasnya." },
  { ikon: "shield-checkmark-outline", judul: "Privasi warga", teks: "Hanya angka gabungan; data per rumah tangga tidak pernah ditampilkan." },
];

export default function LayarProfil() {
  const { pengguna, keluar } = useSesi();
  const { pengolah, namaWilayah } = useData();
  const peran = pengguna?.peran ?? "warga";
  const fasilitas = pengolah.find((p) => p.id === pengguna?.pengolahId);
  const langkah = peran === "petugas" ? LANGKAH_PETUGAS : peran === "koordinator" ? LANGKAH_KOORDINATOR : LANGKAH;
  const [terbuka, setTerbuka] = useState(null); // "bantuan" | "teknis"
  const [yakinKeluar, setYakinKeluar] = useState(false);
  const [cek, setCek] = useState({ sibuk: false, hasil: "", galat: "" });

  async function cekLayanan() {
    setCek({ sibuk: true, hasil: "", galat: "" });
    try {
      const layanan = [{ nama: "FlowGanic", cek: ApiFlowGanic.cekKesehatan }, ...MITRA.map((m) => ({ nama: m.nama, cek: m.cekKesehatan }))];
      const hasil = await Promise.allSettled(layanan.map((l) => l.cek()));
      const baris = hasil.map((h, i) => `${layanan[i].nama}: ${h.status === "fulfilled" ? "terhubung" : "tidak terjangkau"}`);
      const semua = hasil.every((h) => h.status === "fulfilled");
      setCek({ sibuk: false, hasil: semua ? baris.join("\n") : "", galat: semua ? "" : baris.join("\n") });
    } catch (e) {
      setCek({ sibuk: false, hasil: "", galat: e.message });
    }
  }

  const alih = (nama) => setTerbuka(terbuka === nama ? null : nama);

  return (
    <Layar>
      <View style={styles.profil}>
        <View style={styles.avatar}>
          <Text style={styles.inisial}>{(pengguna?.nama ?? "?").charAt(0)}</Text>
        </View>
        <Text style={styles.nama}>{pengguna?.nama}</Text>
        <Text style={styles.surel}>{pengguna?.surel}</Text>
        <View style={styles.lencanaPeran}>
          <Ikon name={PERAN[peran].ikon} size={14} color={WARNA.utama} />
          <Text style={styles.lencanaPeranTeks}>{PERAN[peran].label}</Text>
        </View>
      </View>

      <Bagian judul="Akun">
        <Kartu>
          {peran === "petugas" ? (
            <>
              <Baris ikon="business-outline" kiri="Fasilitas" kanan={fasilitas?.nama ?? pengguna?.pengolahId} />
              <Baris ikon="speedometer-outline" kiri="Kapasitas" kanan={fasilitas ? `${kg(fasilitas.kapasitas_kg_per_hari)} / hari` : "—"} terakhir />
            </>
          ) : peran === "koordinator" ? (
            <>
              <Baris ikon="map-outline" kiri="Wilayah" kanan={namaWilayah(pengguna?.wilayahId)} />
              <Baris ikon="shield-checkmark-outline" kiri="Akses data" kanan="Rekap agregat saja" terakhir />
            </>
          ) : peran === "kafe" ? (
            <>
              <Baris ikon="cafe-outline" kiri="Kafe" kanan={pengguna?.nama} />
              <Baris ikon="link-outline" kiri="Sumber data" kanan="Direktori Veriqu" />
              <Baris ikon="finger-print-outline" kiri="Kode penghasil" kanan={pengguna?.penghasilRef} terakhir />
            </>
          ) : (
            <>
              <Baris ikon="finger-print-outline" kiri="Kode anonim" kanan={pengguna?.penghasilRef ?? PENGHASIL_REF} />
              <Baris ikon="location-outline" kiri="Wilayah pilot" kanan="RW 05 Lebak Siliwangi" terakhir />
            </>
          )}
        </Kartu>
      </Bagian>

      <Bagian judul="Lainnya">
        <Kartu style={styles.tanpaPadding}>
          <BarisMenu ikon="help-circle-outline" label="Cara kerja FlowGanic" terbuka={terbuka === "bantuan"} onPress={() => alih("bantuan")} />
          {terbuka === "bantuan" ? (
            <View style={styles.isiMenu}>
              {langkah.map((l, i) => (
                <View key={l.judul} style={styles.langkah}>
                  <View style={styles.nomor}>
                    <Text style={styles.nomorTeks}>{i + 1}</Text>
                  </View>
                  <View style={styles.lentur}>
                    <Text style={styles.langkahJudul}>{l.judul}</Text>
                    <Text style={styles.langkahTeks}>{l.teks}</Text>
                  </View>
                </View>
              ))}
              <Text style={[styles.langkahTeks, styles.jarakAtas]}>Arti status:</Text>
              <View style={styles.deret}>
                {["diajukan", "dijadwalkan", "selesai", "ditolak"].map((s) => (
                  <LencanaStatus key={s} status={s} />
                ))}
              </View>
            </View>
          ) : null}
          <View style={styles.pemisah} />
          <BarisMenu ikon="server-outline" label="Info teknis" terbuka={terbuka === "teknis"} onPress={() => alih("teknis")} />
          {terbuka === "teknis" ? (
            <View style={styles.isiMenu}>
              <Baris kiri="Layanan" kanan={KONFIG.baseUrl} />
              <Baris kiri="API key" kanan={KONFIG.apiKey ? "Terpasang" : "Tidak ada"} />
              {MITRA.map((m, i) => (
                <Baris key={m.nama} kiri={`Mitra ${m.nama}`} kanan={m.baseUrl} terakhir={i === MITRA.length - 1} />
              ))}
              <Tombol label="Cek koneksi layanan" jenis="sekunder" ikon="pulse-outline" onPress={cekLayanan} sibuk={cek.sibuk} style={styles.jarakAtas} />
              <View style={styles.jarakAtas}>
                <Pesan nada="sukses">{cek.hasil}</Pesan>
                <Pesan judul="Layanan tidak terjangkau">{cek.galat}</Pesan>
              </View>
            </View>
          ) : null}
        </Kartu>
      </Bagian>

      {yakinKeluar ? (
        <Konfirmasi judul="Keluar dari FlowGanic?" labelYa="Keluar" onYa={keluar} onBatal={() => setYakinKeluar(false)} bahaya>
          Riwayat permintaan di perangkat ini tetap tersimpan.
        </Konfirmasi>
      ) : (
        <Tombol label="Keluar" jenis="bahaya" ikon="log-out-outline" onPress={() => setYakinKeluar(true)} />
      )}
    </Layar>
  );
}

function BarisMenu({ ikon, label, terbuka, onPress }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ expanded: terbuka }}
      style={({ pressed }) => [styles.menu, pressed && { backgroundColor: WARNA.latar }]}
    >
      <Ikon name={ikon} size={22} color={WARNA.utama} />
      <Text style={styles.menuTeks}>{label}</Text>
      <Ikon name={terbuka ? "chevron-up" : "chevron-down"} size={18} color={WARNA.teksPudar} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  profil: { alignItems: "center", marginBottom: JARAK.lg, marginTop: JARAK.sm },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: WARNA.utamaRedup,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: JARAK.sm,
  },
  inisial: { fontSize: 30, fontWeight: "700", color: WARNA.utama },
  nama: { ...TEKS.judul, color: WARNA.teks },
  surel: { ...TEKS.kecil, color: WARNA.teksRedup },
  lencanaPeran: {
    flexDirection: "row", alignItems: "center", gap: JARAK.xs, marginTop: JARAK.sm,
    backgroundColor: WARNA.utamaRedup, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4,
  },
  lencanaPeranTeks: { fontSize: 12, fontWeight: "600", color: WARNA.utama },
  tanpaPadding: { padding: 0, overflow: "hidden" },
  menu: { flexDirection: "row", alignItems: "center", gap: JARAK.md, padding: JARAK.md, minHeight: 52 },
  menuTeks: { ...TEKS.isi, color: WARNA.teks, flex: 1 },
  pemisah: { height: StyleSheet.hairlineWidth, backgroundColor: WARNA.garis, marginLeft: 54 },
  isiMenu: { paddingHorizontal: JARAK.md, paddingBottom: JARAK.md },
  langkah: { flexDirection: "row", gap: JARAK.md, marginBottom: JARAK.md },
  nomor: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: WARNA.utama,
    alignItems: "center",
    justifyContent: "center",
  },
  nomorTeks: { color: "#fff", fontSize: 13, fontWeight: "700" },
  lentur: { flex: 1 },
  langkahJudul: { ...TEKS.isi, fontWeight: "600", color: WARNA.teks },
  langkahTeks: { ...TEKS.kecil, color: WARNA.teksRedup },
  deret: { flexDirection: "row", flexWrap: "wrap", gap: JARAK.sm, marginTop: JARAK.sm },
  jarakAtas: { marginTop: JARAK.md },
});
