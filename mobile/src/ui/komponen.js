import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BAYANGAN, JARAK, JENIS, STATUS, SUDUT, TEKS, WARNA } from "./tema";
import { perLebar, useResponsif } from "./responsif";
import { waktuLalu } from "./format";

export const Ikon = Ionicons;

// --- Kerangka layar ----------------------------------------------------------

// Satu kolom di ponsel, dibatasi lebarnya di layar lebar. Tarik ke bawah untuk
// memuat ulang (heuristik #1: pengguna bisa memaksa data segar kapan saja).
// `amanAtas` memberi jarak dari poni/status bar untuk layar tanpa header navigasi.
export function Layar({ children, onSegarkan, menyegarkan = false, style, amanAtas = true }) {
  const r = useResponsif();
  const tepi = useSafeAreaInsets();
  return (
    <ScrollView
      style={styles.layar}
      contentContainerStyle={styles.layarIsi}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      refreshControl={
        onSegarkan ? (
          <RefreshControl refreshing={menyegarkan} onRefresh={onSegarkan} tintColor={WARNA.utama} />
        ) : undefined
      }
    >
      <View
        style={[
          styles.kolomLayar,
          {
            maxWidth: perLebar({ dasar: 560, sedang: 640 }, r),
            paddingHorizontal: perLebar({ dasar: JARAK.md, sedang: JARAK.lg }, r),
            paddingTop: (amanAtas ? tepi.top : 0) + JARAK.md,
          },
          style,
        ]}
      >
        {children}
      </View>
    </ScrollView>
  );
}

export function Kepala({ judul, keterangan }) {
  return (
    <View style={styles.kepala}>
      <Text style={styles.judul} accessibilityRole="header">
        {judul}
      </Text>
      {keterangan ? <Text style={styles.keteranganKepala}>{keterangan}</Text> : null}
    </View>
  );
}

export function Bagian({ judul, aksi, children, style }) {
  return (
    <View style={[styles.bagian, style]}>
      {judul ? (
        <View style={styles.bagianKepala}>
          <Text style={styles.bagianJudul} accessibilityRole="header">
            {judul}
          </Text>
          {aksi}
        </View>
      ) : null}
      {children}
    </View>
  );
}

export function Kartu({ children, style, onPress, labelAkses }) {
  if (!onPress) return <View style={[styles.kartu, style]}>{children}</View>;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={labelAkses}
      style={({ pressed }) => [styles.kartu, style, pressed && styles.kartuTekan]}
    >
      {children}
    </Pressable>
  );
}

export function Keterangan({ children, style }) {
  return <Text style={[styles.keterangan, style]}>{children}</Text>;
}

// --- Tombol ------------------------------------------------------------------

// Umpan balik muncul saat jari menyentuh (pressed), bukan saat dilepas.
export function Tombol({ label, onPress, sibuk, nonaktif, jenis = "utama", ikon, style }) {
  const mati = sibuk || nonaktif;
  const warnaTeks = {
    utama: "#fff",
    sekunder: WARNA.teks,
    bahaya: WARNA.bahaya,
    bahayaPenuh: "#fff",
    teks: WARNA.utama,
  }[jenis];
  return (
    <Pressable
      onPress={onPress}
      disabled={mati}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!mati, busy: !!sibuk }}
      style={({ pressed }) => [
        styles.tombol,
        styles[`tombol_${jenis}`],
        pressed && !mati && styles.tombolTekan,
        pressed && !mati && jenis === "utama" && { backgroundColor: WARNA.utamaTekan },
        nonaktif && styles.tombolMati,
        style,
      ]}
    >
      {sibuk ? (
        <ActivityIndicator color={warnaTeks} />
      ) : (
        <View style={styles.tombolIsi}>
          {ikon ? <Ikon name={ikon} size={18} color={warnaTeks} /> : null}
          <Text style={[styles.tombolTeks, { color: warnaTeks }]}>{label}</Text>
        </View>
      )}
    </Pressable>
  );
}

// --- Masukan -----------------------------------------------------------------

export function Kolom({ label, galat, bantuan, kanan, ...sisa }) {
  const [fokus, setFokus] = useState(false);
  return (
    <View style={styles.kolom}>
      <Text style={styles.label}>{label}</Text>
      <View
        style={[
          styles.masukanBingkai,
          fokus && styles.masukanFokus,
          galat ? styles.masukanGalat : null,
        ]}
      >
        <TextInput
          style={styles.masukan}
          placeholderTextColor={WARNA.teksPudar}
          accessibilityLabel={label}
          accessibilityHint={galat || bantuan}
          onFocus={() => setFokus(true)}
          onBlur={() => setFokus(false)}
          {...sisa}
        />
        {kanan}
      </View>
      <PesanKolom galat={galat} bantuan={bantuan} />
    </View>
  );
}

function PesanKolom({ galat, bantuan }) {
  if (galat) {
    return (
      <View style={styles.pesanKolom}>
        <Ikon name="alert-circle" size={15} color={WARNA.bahaya} />
        <Text style={styles.teksGalat}>{galat}</Text>
      </View>
    );
  }
  if (bantuan) return <Text style={styles.teksBantuan}>{bantuan}</Text>;
  return null;
}

// Pilihan sebagai chip: semua opsi terlihat sekaligus (heuristik #6,
// mengenali lebih mudah daripada mengingat).
export function Pilihan({ label, nilai, opsi, onPilih, galat }) {
  return (
    <View style={styles.kolom}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View style={styles.deret} accessibilityRole="radiogroup">
        {opsi.map((o) => {
          const terpilih = o.nilai === nilai;
          return (
            <Pressable
              key={String(o.nilai)}
              onPress={() => onPilih(o.nilai)}
              accessibilityRole="radio"
              accessibilityState={{ checked: terpilih }}
              style={({ pressed }) => [
                styles.chip,
                terpilih && styles.chipAktif,
                pressed && styles.tombolTekan,
              ]}
            >
              {terpilih ? <Ikon name="checkmark" size={15} color="#fff" /> : null}
              <Text style={[styles.chipTeks, terpilih && styles.chipTeksAktif]}>{o.label}</Text>
            </Pressable>
          );
        })}
      </View>
      <PesanKolom galat={galat} />
    </View>
  );
}

// Kartu pilihan besar dengan ikon dan penjelasan, dipakai untuk jenis sampah.
export function PilihanKartu({ label, nilai, opsi, onPilih }) {
  return (
    <View style={styles.kolom}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.tumpukPilihan} accessibilityRole="radiogroup">
        {opsi.map((o) => {
          const terpilih = o.nilai === nilai;
          return (
            <Pressable
              key={o.nilai}
              onPress={() => onPilih(o.nilai)}
              accessibilityRole="radio"
              accessibilityState={{ checked: terpilih }}
              accessibilityLabel={`${o.label}. ${o.keterangan}`}
              style={({ pressed }) => [
                styles.pilihanKartu,
                terpilih && styles.pilihanKartuAktif,
                pressed && styles.tombolTekan,
              ]}
            >
              <View style={[styles.pilihanIkon, terpilih && styles.pilihanIkonAktif]}>
                <Ikon name={o.ikon} size={20} color={terpilih ? "#fff" : WARNA.teksRedup} />
              </View>
              <View style={styles.isiLentur}>
                <Text style={styles.pilihanJudul}>{o.label}</Text>
                <Text style={styles.pilihanKeterangan}>{o.keterangan}</Text>
              </View>
              <Ikon
                name={terpilih ? "radio-button-on" : "radio-button-off"}
                size={22}
                color={terpilih ? WARNA.utama : WARNA.teksPudar}
              />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

// Pengatur angka: tombol −/+ dan isian langsung. Nilai dijepit ke batas
// yang sah sehingga galat tidak sempat terjadi (heuristik #5).
export function PengaturAngka({ label, nilai, onUbah, min = 1, maks = 1000, langkah = 5, satuan, cepat = [], bantuan }) {
  const angka = Number(nilai) || 0;
  const ubah = (n) => onUbah(String(Math.min(maks, Math.max(min, n))));
  return (
    <View style={styles.kolom}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.pengatur}>
        <TombolBulat ikon="remove" label={`Kurangi ${langkah}`} onPress={() => ubah(angka - langkah)} nonaktif={angka <= min} />
        <View style={styles.pengaturTengah}>
          <TextInput
            value={nilai}
            onChangeText={(t) => onUbah(t.replace(/[^0-9]/g, "").slice(0, 4))}
            onBlur={() => ubah(angka || min)}
            keyboardType="number-pad"
            style={styles.pengaturAngka}
            accessibilityLabel={label}
            selectTextOnFocus
          />
          {satuan ? <Text style={styles.pengaturSatuan}>{satuan}</Text> : null}
        </View>
        <TombolBulat ikon="add" label={`Tambah ${langkah}`} onPress={() => ubah(angka + langkah)} nonaktif={angka >= maks} />
      </View>
      {cepat.length ? (
        <View style={[styles.deret, styles.jarakAtasKecil]}>
          {cepat.map((c) => (
            <Pressable
              key={c}
              onPress={() => ubah(c)}
              accessibilityRole="button"
              accessibilityLabel={`${c} ${satuan ?? ""}`}
              style={({ pressed }) => [
                styles.chipKecil,
                angka === c && styles.chipAktif,
                pressed && styles.tombolTekan,
              ]}
            >
              <Text style={[styles.chipKecilTeks, angka === c && styles.chipTeksAktif]}>
                {c} {satuan}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      <Text style={styles.teksBantuan}>
        Antara {min} dan {maks} {satuan}.{bantuan ? ` ${bantuan}` : ""}
      </Text>
    </View>
  );
}

function TombolBulat({ ikon, label, onPress, nonaktif }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={nonaktif}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={({ pressed }) => [styles.tombolBulat, pressed && styles.tombolTekan, nonaktif && styles.tombolMati]}
    >
      <Ikon name={ikon} size={22} color={WARNA.utama} />
    </Pressable>
  );
}

// Tanggal dipilih dari deretan hari, bukan diketik. Tanggal lewat tidak
// mungkin dipilih sehingga format salah atau tanggal kedaluwarsa tidak terjadi.
export function PemilihTanggal({ label, nilai, opsi, onPilih }) {
  return (
    <View style={styles.kolom}>
      <Text style={styles.label}>{label}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.deretTanggal}>
        {opsi.map((o) => {
          const terpilih = o.iso === nilai;
          return (
            <Pressable
              key={o.iso}
              onPress={() => onPilih(o.iso)}
              accessibilityRole="radio"
              accessibilityState={{ checked: terpilih }}
              accessibilityLabel={o.labelAkses}
              style={({ pressed }) => [
                styles.hari,
                terpilih && styles.hariAktif,
                pressed && styles.tombolTekan,
              ]}
            >
              <Text style={[styles.hariAtas, terpilih && styles.hariTeksAktif]}>{o.atas}</Text>
              <Text style={[styles.hariAngka, terpilih && styles.hariTeksAktif]}>{o.angka}</Text>
              <Text style={[styles.hariBawah, terpilih && styles.hariTeksAktif]}>{o.bawah}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

// --- Tampilan data -----------------------------------------------------------

export function Baris({ ikon, kiri, kanan, terakhir }) {
  return (
    <View style={[styles.baris, terakhir && styles.barisTerakhir]}>
      <View style={styles.barisKiriBungkus}>
        {ikon ? <Ikon name={ikon} size={17} color={WARNA.teksRedup} /> : null}
        <Text style={styles.barisKiri}>{kiri}</Text>
      </View>
      <Text style={styles.barisKanan} selectable>
        {kanan}
      </Text>
    </View>
  );
}

export function LencanaStatus({ status, besar }) {
  const s = STATUS[status];
  if (!s) return null;
  return (
    <View style={[styles.lencana, { backgroundColor: s.latar }, besar && styles.lencanaBesar]}>
      <Ikon name={s.ikon} size={besar ? 16 : 14} color={s.warna} />
      <Text style={[styles.lencanaTeks, { color: s.warna }, besar && styles.lencanaTeksBesar]}>{s.label}</Text>
    </View>
  );
}

export function LencanaJenis({ jenis }) {
  const j = JENIS[jenis];
  if (!j) return null;
  return (
    <View style={[styles.lencana, styles.lencanaNetral]}>
      <Ikon name={j.ikon} size={14} color={WARNA.teksRedup} />
      <Text style={[styles.lencanaTeks, { color: WARNA.teksRedup }]}>{j.label}</Text>
    </View>
  );
}

// Pesan dengan nada dan, bila perlu, satu tindakan pemulihan (heuristik #9).
// Pesan galat hanya tampil bila ada isinya; judul saja tidak cukup.
// Ditampilkan bila data mitra berasal dari cache karena mitra tidak terjangkau.
export function CatatanCache({ data, sumber }) {
  if (!data?.dariCache) return null;
  return (
    <Pesan nada="info" judul={`Menampilkan data tersimpan ${waktuLalu(data.dariCache.disimpanPada)}`}>
      {`${sumber} sedang tidak bisa dijangkau. Data akan diperbarui otomatis saat layanan kembali.`}
    </Pesan>
  );
}

export function Pesan({ nada = "galat", judul, children, aksi, onAksi }) {
  if (!children && (nada === "galat" || !judul)) return null;
  const gaya = {
    galat: { ikon: "alert-circle", warna: WARNA.bahaya, latar: WARNA.bahayaRedup },
    info: { ikon: "information-circle", warna: WARNA.info, latar: WARNA.infoRedup },
    sukses: { ikon: "checkmark-circle", warna: WARNA.utama, latar: WARNA.utamaRedup },
  }[nada];
  return (
    <View
      style={[styles.pesan, { backgroundColor: gaya.latar }]}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
    >
      <Ikon name={gaya.ikon} size={20} color={gaya.warna} />
      <View style={styles.isiLentur}>
        {judul ? <Text style={styles.pesanJudul}>{judul}</Text> : null}
        {children ? <Text style={styles.pesanTeks}>{children}</Text> : null}
        {aksi ? (
          <Pressable onPress={onAksi} accessibilityRole="button" hitSlop={8} style={styles.pesanAksi}>
            <Text style={[styles.pesanAksiTeks, { color: gaya.warna }]}>{aksi}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

export function Kosong({ ikon, judul, children, aksi, onAksi }) {
  return (
    <View style={styles.kosong}>
      <View style={styles.kosongIkon}>
        <Ikon name={ikon} size={28} color={WARNA.teksRedup} />
      </View>
      <Text style={styles.kosongJudul}>{judul}</Text>
      {children ? <Text style={styles.kosongTeks}>{children}</Text> : null}
      {aksi ? <Tombol label={aksi} onPress={onAksi} jenis="sekunder" style={styles.jarakAtas} /> : null}
    </View>
  );
}

// Kerangka abu-abu selama memuat: bentuk konten sudah terlihat sebelum datanya.
export function Kerangka({ baris = 3 }) {
  return (
    <View style={styles.kartu} accessibilityLabel="Memuat" accessibilityRole="progressbar">
      <View style={[styles.balok, { width: "45%", height: 18 }]} />
      {Array.from({ length: baris }).map((_, i) => (
        <View key={i} style={[styles.balok, { width: `${90 - i * 15}%` }]} />
      ))}
    </View>
  );
}

// Konfirmasi di tempat untuk tindakan yang tidak bisa dibatalkan (heuristik #3
// dan #5). Dialog bawaan tidak dipakai karena Alert berbilah ganda tidak
// berfungsi di peramban.
export function Konfirmasi({ judul, children, labelYa, onYa, onBatal, sibuk, bahaya }) {
  return (
    <View style={[styles.konfirmasi, bahaya && styles.konfirmasiBahaya]} accessibilityRole="alert">
      <Text style={styles.subjudul}>{judul}</Text>
      {children ? <Text style={[styles.keterangan, styles.jarakAtasKecil]}>{children}</Text> : null}
      <View style={[styles.deretTombol, styles.jarakAtas]}>
        <Tombol label="Batal" jenis="sekunder" onPress={onBatal} style={styles.isiLentur} nonaktif={sibuk} />
        <Tombol
          label={labelYa}
          jenis={bahaya ? "bahayaPenuh" : "utama"}
          onPress={onYa}
          sibuk={sibuk}
          style={styles.isiLentur}
        />
      </View>
    </View>
  );
}


// --- Komponen beranda -------------------------------------------------------

// Kartu utama bergradasi hijau, seperti kartu saldo pada aplikasi keuangan:
// satu angka terpenting ditampilkan paling besar.
export function KartuHero({ children, onPress, labelAkses }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? "button" : undefined}
      accessibilityLabel={labelAkses}
      style={({ pressed }) => [styles.heroBungkus, pressed && { transform: [{ scale: 0.985 }] }]}
    >
      <LinearGradient
        colors={["#1fb46d", WARNA.utama, WARNA.utamaGelap]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.hero}
      >
        <View style={styles.heroLingkaran1} />
        <View style={styles.heroLingkaran2} />
        {children}
      </LinearGradient>
    </Pressable>
  );
}

// Tombol aksi bundar dengan label di bawahnya.
export function AksiCepat({ ikon, label, onPress }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.aksi, pressed && styles.tombolTekan]}
    >
      <View style={styles.aksiIkon}>
        <Ikon name={ikon} size={22} color={WARNA.utama} />
      </View>
      <Text style={styles.aksiLabel} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

// Kontrol segmen untuk berpindah tampilan dalam satu layar.
export function Segmen({ nilai, opsi, onPilih }) {
  return (
    <View style={styles.segmen} accessibilityRole="tablist">
      {opsi.map((o) => {
        const aktif = o.nilai === nilai;
        return (
          <Pressable
            key={o.nilai}
            onPress={() => onPilih(o.nilai)}
            accessibilityRole="tab"
            accessibilityState={{ selected: aktif }}
            style={[styles.segmenItem, aktif && styles.segmenAktif]}
          >
            <Text style={[styles.segmenTeks, aktif && styles.segmenTeksAktif]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// Baris daftar ala riwayat transaksi: ikon bulat, judul, subjudul, nilai kanan.
export function BarisDaftar({ ikon, warnaIkon, judul, sub, kanan, subKanan, onPress, terakhir }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? "button" : undefined}
      style={({ pressed }) => [styles.barisDaftar, !terakhir && styles.barisDaftarGaris, pressed && { opacity: 0.6 }]}
    >
      <View style={[styles.barisDaftarIkon, warnaIkon && { backgroundColor: warnaIkon.latar }]}>
        <Ikon name={ikon} size={20} color={warnaIkon?.warna ?? WARNA.utama} />
      </View>
      <View style={styles.isiLentur}>
        <Text style={styles.barisDaftarJudul} numberOfLines={1}>
          {judul}
        </Text>
        {sub ? (
          <Text style={styles.barisDaftarSub} numberOfLines={1}>
            {sub}
          </Text>
        ) : null}
      </View>
      {kanan !== undefined ? (
        <View style={styles.barisDaftarKanan}>
          {typeof kanan === "string" ? <Text style={styles.barisDaftarNilai}>{kanan}</Text> : kanan}
          {subKanan ? <Text style={styles.barisDaftarSubKanan}>{subKanan}</Text> : null}
        </View>
      ) : null}
      {onPress ? <Ikon name="chevron-forward" size={18} color={WARNA.teksPudar} /> : null}
    </Pressable>
  );
}

export function TautanKecil({ label, onPress }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" hitSlop={10}>
      <Text style={styles.tautan}>{label}</Text>
    </Pressable>
  );
}

export const gaya = StyleSheet.create({
  jarakAtas: { marginTop: JARAK.md },
  jarakAtasKecil: { marginTop: JARAK.sm },
  jarakBawah: { marginBottom: JARAK.md },
  deret: { flexDirection: "row", flexWrap: "wrap", gap: JARAK.sm, alignItems: "center" },
  subjudul: { ...TEKS.subjudul, color: WARNA.teks },
});

const styles = StyleSheet.create({
  layar: { flex: 1, backgroundColor: WARNA.latar },
  layarIsi: { flexGrow: 1, alignItems: "center", paddingBottom: JARAK.xl },
  kolomLayar: { width: "100%", paddingTop: JARAK.md },
  kepala: { marginBottom: JARAK.lg },
  judul: { ...TEKS.besar, color: WARNA.teks },
  keteranganKepala: { ...TEKS.isi, color: WARNA.teksRedup, marginTop: JARAK.xs },
  bagian: { marginBottom: JARAK.lg },
  bagianKepala: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: JARAK.sm,
    paddingHorizontal: JARAK.xs,
  },
  bagianJudul: { ...TEKS.subjudul, color: WARNA.teks },
  kartu: {
    backgroundColor: WARNA.kartu,
    borderRadius: SUDUT.besar,
    padding: JARAK.md,
    marginBottom: JARAK.sm + 4,
    borderWidth: 1,
    borderColor: WARNA.garis,
    ...BAYANGAN,
  },
  kartuTekan: { backgroundColor: WARNA.permukaan, transform: [{ scale: 0.99 }] },
  keterangan: { ...TEKS.kecil, color: WARNA.teksRedup },
  subjudul: { ...TEKS.subjudul, color: WARNA.teks },

  tombol: {
    minHeight: 54,
    borderRadius: SUDUT.penuh,
    paddingHorizontal: JARAK.lg,
    alignItems: "center",
    justifyContent: "center",
  },
  tombol_utama: { backgroundColor: WARNA.utama },
  tombol_sekunder: { backgroundColor: WARNA.permukaan },
  tombol_bahaya: { backgroundColor: WARNA.bahayaRedup },
  tombol_teks: { backgroundColor: "transparent", minHeight: 44 },
  tombol_bahayaPenuh: { backgroundColor: WARNA.bahaya },
  tombolTekan: { opacity: 0.85, transform: [{ scale: 0.97 }] },
  tombolMati: { opacity: 0.4 },
  tombolIsi: { flexDirection: "row", alignItems: "center", gap: JARAK.sm },
  tombolTeks: { fontSize: 16, fontWeight: "600" },

  kolom: { marginBottom: JARAK.lg },
  label: { ...TEKS.label, color: WARNA.teks, marginBottom: JARAK.sm },
  masukanBingkai: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: WARNA.permukaan,
    borderRadius: SUDUT.sedang,
    backgroundColor: WARNA.permukaan,
    minHeight: 52,
  },
  masukanFokus: { borderColor: WARNA.utama, backgroundColor: WARNA.kartu },
  masukanGalat: { borderColor: WARNA.bahaya },
  masukan: { flex: 1, ...TEKS.isi, color: WARNA.teks, paddingHorizontal: JARAK.md, paddingVertical: 12 },
  pesanKolom: { flexDirection: "row", alignItems: "center", gap: JARAK.xs, marginTop: JARAK.xs },
  teksGalat: { ...TEKS.kecil, color: WARNA.bahaya, flexShrink: 1 },
  teksBantuan: { ...TEKS.kecil, color: WARNA.teksRedup, marginTop: JARAK.xs },

  deret: { flexDirection: "row", flexWrap: "wrap", gap: JARAK.sm },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: JARAK.xs,
    backgroundColor: WARNA.permukaan,
    borderWidth: 1,
    borderColor: WARNA.permukaan,
    borderRadius: SUDUT.penuh,
    paddingHorizontal: 16,
    minHeight: 42,
  },
  chipAktif: { borderColor: WARNA.utama, backgroundColor: WARNA.utama },
  chipTeks: { fontSize: 15, fontWeight: "500", color: WARNA.teks },
  chipTeksAktif: { color: "#fff", fontWeight: "600" },
  chipKecil: {
    backgroundColor: WARNA.permukaan,
    borderWidth: 1,
    borderColor: WARNA.permukaan,
    borderRadius: SUDUT.penuh,
    paddingHorizontal: 14,
    minHeight: 36,
    justifyContent: "center",
  },
  chipKecilTeks: { fontSize: 14, color: WARNA.teks },

  tumpukPilihan: { gap: JARAK.sm },
  pilihanKartu: {
    flexDirection: "row",
    alignItems: "center",
    gap: JARAK.md,
    padding: JARAK.md,
    borderRadius: SUDUT.besar,
    borderWidth: 1,
    borderColor: WARNA.garis,
    backgroundColor: WARNA.kartu,
  },
  pilihanKartuAktif: { borderColor: WARNA.utama, borderWidth: 2, padding: JARAK.md - 1, backgroundColor: WARNA.utamaRedup },
  pilihanIkon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: WARNA.permukaan,
    alignItems: "center",
    justifyContent: "center",
  },
  pilihanIkonAktif: { backgroundColor: WARNA.utama },
  pilihanJudul: { ...TEKS.subjudul, color: WARNA.teks },
  pilihanKeterangan: { ...TEKS.kecil, color: WARNA.teksRedup },
  isiLentur: { flex: 1 },

  pengatur: { flexDirection: "row", alignItems: "center", gap: JARAK.sm },
  pengaturTengah: {
    flex: 1,
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "center",
    borderRadius: SUDUT.sedang,
    backgroundColor: WARNA.permukaan,
    minHeight: 60,
    paddingTop: 8,
  },
  pengaturAngka: {
    fontSize: 28,
    fontWeight: "700",
    color: WARNA.teks,
    textAlign: "right",
    minWidth: 40,
    maxWidth: 110,
    paddingVertical: 4,
    letterSpacing: -0.4,
  },
  pengaturSatuan: { fontSize: 17, color: WARNA.teksRedup, marginLeft: JARAK.xs },
  tombolBulat: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: WARNA.utamaRedup,
    alignItems: "center",
    justifyContent: "center",
  },
  jarakAtasKecil: { marginTop: JARAK.sm },
  jarakAtas: { marginTop: JARAK.md },

  deretTanggal: { gap: JARAK.sm, paddingRight: JARAK.md },
  hari: {
    width: 64,
    paddingVertical: 12,
    borderRadius: SUDUT.besar,
    backgroundColor: WARNA.permukaan,
    alignItems: "center",
  },
  hariAktif: { backgroundColor: WARNA.utama },
  hariAtas: { fontSize: 12, fontWeight: "600", color: WARNA.teksRedup },
  hariAngka: { fontSize: 22, fontWeight: "700", color: WARNA.teks, marginVertical: 2 },
  hariBawah: { fontSize: 12, color: WARNA.teksRedup },
  hariTeksAktif: { color: "#fff" },

  baris: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: WARNA.garis,
    gap: JARAK.md,
  },
  barisTerakhir: { borderBottomWidth: 0 },
  barisKiriBungkus: { flexDirection: "row", alignItems: "center", gap: JARAK.sm },
  barisKiri: { ...TEKS.kecil, color: WARNA.teksRedup },
  barisKanan: { ...TEKS.kecil, color: WARNA.teks, fontWeight: "600", flexShrink: 1, textAlign: "right" },

  lencana: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    alignSelf: "flex-start",
    borderRadius: SUDUT.penuh,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  lencanaBesar: { paddingHorizontal: 12, paddingVertical: 6 },
  lencanaNetral: { backgroundColor: WARNA.permukaan },
  lencanaTeks: { fontSize: 13, fontWeight: "600" },
  lencanaTeksBesar: { fontSize: 15 },

  pesan: {
    flexDirection: "row",
    gap: JARAK.sm,
    borderRadius: SUDUT.sedang,
    padding: JARAK.md,
    marginBottom: JARAK.md,
  },
  pesanJudul: { ...TEKS.isi, fontWeight: "600", color: WARNA.teks },
  pesanTeks: { ...TEKS.kecil, color: WARNA.teks },
  pesanAksi: { marginTop: JARAK.sm, alignSelf: "flex-start" },
  pesanAksiTeks: { fontSize: 15, fontWeight: "600" },

  kosong: { alignItems: "center", paddingVertical: JARAK.xl, paddingHorizontal: JARAK.lg },
  kosongIkon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: WARNA.permukaan,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: JARAK.md,
  },
  kosongJudul: { ...TEKS.subjudul, color: WARNA.teks, textAlign: "center" },
  kosongTeks: { ...TEKS.kecil, color: WARNA.teksRedup, textAlign: "center", marginTop: JARAK.xs },

  balok: { height: 12, borderRadius: 6, backgroundColor: WARNA.permukaan, marginTop: JARAK.sm },

  konfirmasi: {
    borderRadius: SUDUT.besar,
    padding: JARAK.md,
    backgroundColor: WARNA.permukaan,
    marginTop: JARAK.sm,
  },
  konfirmasiBahaya: { backgroundColor: WARNA.bahayaRedup },
  deretTombol: { flexDirection: "row", gap: JARAK.sm },

  heroBungkus: { borderRadius: SUDUT.xl, marginBottom: JARAK.lg, ...BAYANGAN, shadowColor: WARNA.utamaGelap, shadowOpacity: 0.25 },
  hero: { borderRadius: SUDUT.xl, padding: JARAK.lg, overflow: "hidden" },
  heroLingkaran1: {
    position: "absolute", width: 220, height: 220, borderRadius: 110,
    backgroundColor: "rgba(255,255,255,0.10)", top: -90, right: -60,
  },
  heroLingkaran2: {
    position: "absolute", width: 160, height: 160, borderRadius: 80,
    backgroundColor: "rgba(255,255,255,0.07)", bottom: -70, right: 40,
  },
  aksi: { alignItems: "center", flex: 1, gap: JARAK.sm },
  aksiIkon: {
    width: 56, height: 56, borderRadius: 28, backgroundColor: WARNA.utamaRedup,
    alignItems: "center", justifyContent: "center",
  },
  aksiLabel: { fontSize: 13, fontWeight: "500", color: WARNA.teks },
  segmen: {
    flexDirection: "row", backgroundColor: WARNA.permukaan, borderRadius: SUDUT.penuh,
    padding: 4, marginBottom: JARAK.lg,
  },
  segmenItem: { flex: 1, minHeight: 40, borderRadius: SUDUT.penuh, alignItems: "center", justifyContent: "center" },
  segmenAktif: { backgroundColor: WARNA.kartu, ...BAYANGAN, shadowOpacity: 0.08 },
  segmenTeks: { fontSize: 14, fontWeight: "500", color: WARNA.teksRedup },
  segmenTeksAktif: { color: WARNA.teks, fontWeight: "600" },
  barisDaftar: { flexDirection: "row", alignItems: "center", gap: JARAK.md, paddingVertical: 14 },
  barisDaftarGaris: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: WARNA.garis },
  barisDaftarIkon: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: WARNA.utamaRedup,
    alignItems: "center", justifyContent: "center",
  },
  barisDaftarJudul: { ...TEKS.isi, fontWeight: "600", color: WARNA.teks },
  barisDaftarSub: { ...TEKS.kecil, color: WARNA.teksRedup, marginTop: 1 },
  barisDaftarKanan: { alignItems: "flex-end" },
  barisDaftarNilai: { ...TEKS.isi, fontWeight: "600", color: WARNA.teks },
  barisDaftarSubKanan: { fontSize: 12, fontWeight: "600", color: WARNA.utama, marginTop: 2 },
  tautan: { fontSize: 14, fontWeight: "600", color: WARNA.utama },
});
