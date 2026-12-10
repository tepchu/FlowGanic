import { useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { Ikon, Kartu, Kolom, Layar, Pesan, Tombol } from "../ui/komponen";
import { JARAK, SUDUT, TEKS, WARNA } from "../ui/tema";
import { AKUN, PERAN, SANDI_DEMO } from "../api/konfigurasi";
import { useSesi } from "../konteks/SesiContext";

function periksa(surel, sandi) {
  const galat = {};
  if (!surel.trim()) galat.surel = "Isi alamat surel Anda.";
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(surel.trim()))
    galat.surel = "Alamat surel belum lengkap, contoh: nama@contoh.id";
  if (!sandi) galat.sandi = "Isi kata sandi Anda.";
  else if (sandi.length < 8) galat.sandi = "Kata sandi minimal 8 karakter.";
  return galat;
}

export default function LayarMasuk() {
  const { masuk } = useSesi();
  const [surel, setSurel] = useState("");
  const [sandi, setSandi] = useState("");
  const [lihatSandi, setLihatSandi] = useState(false);
  const [galat, setGalat] = useState({});
  const [pesan, setPesan] = useState("");
  const [sibuk, setSibuk] = useState(false);
  const refSandi = useRef(null);

  async function kirim() {
    const hasil = periksa(surel, sandi);
    setGalat(hasil);
    setPesan("");
    if (Object.keys(hasil).length) return;
    setSibuk(true);
    try {
      await masuk(surel, sandi);
    } catch (e) {
      setPesan(e.message);
    } finally {
      setSibuk(false);
    }
  }

  // Akun demo memang publik; satu ketukan mengisi surel dan sandi demo.
  function isiDemo(akun) {
    setSurel(akun.surel);
    setSandi(SANDI_DEMO);
    setGalat({});
    setPesan("");
  }

  return (
    <KeyboardAvoidingView style={styles.isi} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Layar style={styles.tengah}>
        <View style={styles.merek}>
          <View style={styles.logo}>
            <Ikon name="leaf" size={30} color="#fff" />
          </View>
          <Text style={styles.namaMerek}>FlowGanic</Text>
          <Text style={styles.slogan}>Jemput sampah terpilah, langsung ke pengolahnya.</Text>
        </View>

        <Pesan judul="Tidak bisa masuk">{pesan}</Pesan>

        <Kolom
          label="Surel"
          value={surel}
          onChangeText={(t) => {
            setSurel(t);
            if (galat.surel) setGalat({ ...galat, surel: undefined });
          }}
          galat={galat.surel}
          placeholder="nama@contoh.id"
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          autoComplete="email"
          textContentType="emailAddress"
          returnKeyType="next"
          onSubmitEditing={() => refSandi.current?.focus()}
        />
        <Kolom
          ref={refSandi}
          label="Kata sandi"
          value={sandi}
          onChangeText={(t) => {
            setSandi(t);
            if (galat.sandi) setGalat({ ...galat, sandi: undefined });
          }}
          galat={galat.sandi}
          placeholder="Minimal 8 karakter"
          secureTextEntry={!lihatSandi}
          autoComplete="password"
          textContentType="password"
          returnKeyType="go"
          onSubmitEditing={kirim}
          kanan={
            <Pressable
              onPress={() => setLihatSandi(!lihatSandi)}
              accessibilityRole="button"
              accessibilityLabel={lihatSandi ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
              hitSlop={8}
              style={styles.mata}
            >
              <Ikon name={lihatSandi ? "eye-off-outline" : "eye-outline"} size={20} color={WARNA.teksRedup} />
            </Pressable>
          }
        />
        <Tombol label="Masuk" onPress={kirim} sibuk={sibuk} />

        <Text style={styles.demoKepala}>Akun demo · kata sandi semua {SANDI_DEMO}. Ketuk akun untuk mengisi otomatis.</Text>
        <Kartu style={styles.demo}>
          {AKUN.map((akun, i) => (
            <Pressable
              key={akun.surel}
              onPress={() => isiDemo(akun)}
              accessibilityRole="button"
              accessibilityLabel={`Pilih surel akun ${PERAN[akun.peran].label}`}
              style={({ pressed }) => [styles.demoBaris, i > 0 && styles.demoPemisah, pressed && styles.ditekan]}
            >
              <View style={styles.demoIkon}>
                <Ikon name={PERAN[akun.peran].ikon} size={18} color={WARNA.utama} />
              </View>
              <View style={styles.lentur}>
                <Text style={styles.demoJudul}>{PERAN[akun.peran].label}</Text>
                <Text style={styles.demoTeks}>{akun.surel}</Text>
              </View>
              <Text style={styles.demoAksi}>Isi</Text>
            </Pressable>
          ))}
        </Kartu>
      </Layar>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  isi: { flex: 1, backgroundColor: WARNA.latar },
  tengah: { paddingTop: JARAK.xl * 2 },
  merek: { alignItems: "center", marginBottom: JARAK.xl },
  logo: {
    width: 64,
    height: 64,
    borderRadius: SUDUT.besar + 2,
    backgroundColor: WARNA.utama,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: JARAK.md,
  },
  namaMerek: { ...TEKS.besar, color: WARNA.teks },
  slogan: { ...TEKS.isi, color: WARNA.teksRedup, textAlign: "center", marginTop: JARAK.xs },
  mata: { paddingHorizontal: JARAK.md, height: 48, justifyContent: "center" },
  demoKepala: { ...TEKS.kecil, color: WARNA.teksRedup, marginTop: JARAK.lg, marginBottom: JARAK.sm },
  demo: { paddingVertical: JARAK.xs },
  demoBaris: { flexDirection: "row", alignItems: "center", gap: JARAK.md, paddingVertical: JARAK.sm + 2, minHeight: 48 },
  demoPemisah: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: WARNA.garis },
  ditekan: { opacity: 0.6 },
  demoIkon: {
    width: 34, height: 34, borderRadius: 17, backgroundColor: WARNA.utamaRedup,
    alignItems: "center", justifyContent: "center",
  },
  lentur: { flex: 1 },
  demoJudul: { ...TEKS.isi, fontWeight: "600", color: WARNA.teks },
  demoTeks: { ...TEKS.kecil, color: WARNA.teksRedup },
  demoAksi: { fontSize: 15, fontWeight: "600", color: WARNA.utama },
});
