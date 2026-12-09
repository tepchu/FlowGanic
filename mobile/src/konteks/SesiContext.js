import { createContext, useContext, useEffect, useMemo, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { AKUN } from "../api/konfigurasi";

const KUNCI_SIMPAN = "flowganic.sesi";
const SesiContext = createContext(null);

export function PenyediaSesi({ children }) {
  const [pengguna, setPengguna] = useState(null);
  const [memuat, setMemuat] = useState(true);

  useEffect(() => {
    AsyncStorage.getItem(KUNCI_SIMPAN)
      // Sesi lama (sebelum ada peran) dianggap warga.
      .then((isi) => isi && setPengguna({ peran: "warga", ...JSON.parse(isi) }))
      .catch(() => {})
      .finally(() => setMemuat(false));
  }, []);

  const nilai = useMemo(
    () => ({
      pengguna,
      memuat,
      async masuk(surel, sandi) {
        const akun = AKUN.find((a) => a.surel === surel.trim().toLowerCase() && a.sandi === sandi);
        if (!akun) throw new Error("Surel atau kata sandi salah.");
        const { sandi: _abaikan, ...baru } = akun; // kata sandi tidak ikut disimpan
        await AsyncStorage.setItem(KUNCI_SIMPAN, JSON.stringify(baru));
        setPengguna(baru);
      },
      async keluar() {
        await AsyncStorage.removeItem(KUNCI_SIMPAN);
        setPengguna(null);
      },
    }),
    [pengguna, memuat]
  );

  return <SesiContext.Provider value={nilai}>{children}</SesiContext.Provider>;
}

export function useSesi() {
  const nilai = useContext(SesiContext);
  if (!nilai) throw new Error("useSesi harus dipakai di dalam PenyediaSesi.");
  return nilai;
}
