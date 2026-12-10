import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { ApiFlowGanic, aturPenangananSesiHabis, aturTokenSesi } from "../api/ApiService";

const KUNCI_SIMPAN = "flowganic.token-v1";
const SesiContext = createContext(null);

// iPhone/Android: Keychain/Keystore. Web hanya untuk demo lokal dan memakai
// penyimpanan biasa; tidak ada jaminan keamanan penyimpanan token di web.
const simpan = (isi) => Platform.OS === "web"
  ? AsyncStorage.setItem(KUNCI_SIMPAN, isi)
  : SecureStore.setItemAsync(KUNCI_SIMPAN, isi);
const baca = () => Platform.OS === "web"
  ? AsyncStorage.getItem(KUNCI_SIMPAN)
  : SecureStore.getItemAsync(KUNCI_SIMPAN);
const hapus = () => Platform.OS === "web"
  ? AsyncStorage.removeItem(KUNCI_SIMPAN)
  : SecureStore.deleteItemAsync(KUNCI_SIMPAN);

export function PenyediaSesi({ children }) {
  const [pengguna, setPengguna] = useState(null);
  const [memuat, setMemuat] = useState(true);

  const akhiriLokal = useCallback(async () => {
    aturTokenSesi("");
    setPengguna(null);
    await hapus();
  }, []);

  useEffect(() => {
    let aktif = true;
    aturPenangananSesiHabis(() => { void akhiriLokal(); });
    (async () => {
      try {
        // Sesi lokal versi lama tidak dipercaya sebagai bukti login server.
        await AsyncStorage.removeItem("flowganic.sesi");
        const tersimpan = await baca();
        if (!tersimpan) return;
        const { token, pengguna: cache } = JSON.parse(tersimpan);
        if (!token) return;
        aturTokenSesi(token);
        try {
          const hasil = await ApiFlowGanic.saya();
          if (aktif) {
            setPengguna(hasil.pengguna);
            await simpan(JSON.stringify({ token, pengguna: hasil.pengguna }));
          }
        } catch (e) {
          if (e.kode === 401) await akhiriLokal();
          else if (aktif) setPengguna(cache ?? null); // galat jaringan: data tetap dilindungi server
        }
      } catch {
        await akhiriLokal();
      } finally {
        if (aktif) setMemuat(false);
      }
    })();
    return () => {
      aktif = false;
      aturPenangananSesiHabis(null);
    };
  }, [akhiriLokal]);

  const nilai = useMemo(() => ({
    pengguna,
    memuat,
    async masuk(surel, sandi) {
      const hasil = await ApiFlowGanic.masuk(surel.trim().toLowerCase(), sandi);
      await simpan(JSON.stringify({ token: hasil.token, pengguna: hasil.pengguna }));
      aturTokenSesi(hasil.token);
      setPengguna(hasil.pengguna);
    },
    async keluar() {
      try {
        await ApiFlowGanic.keluar();
      } catch {
        // Saat offline, token tetap hidup di server sampai 24 jam; lokal tetap keluar.
      } finally {
        await akhiriLokal();
      }
    },
  }), [pengguna, memuat, akhiriLokal]);

  return <SesiContext.Provider value={nilai}>{children}</SesiContext.Provider>;
}

export function useSesi() {
  const nilai = useContext(SesiContext);
  if (!nilai) throw new Error("useSesi harus dipakai di dalam PenyediaSesi.");
  return nilai;
}
