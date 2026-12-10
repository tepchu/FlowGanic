import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { ApiFlowGanic, aturPenangananSesiHabis, aturPembaruanSesi, aturTokenSesi } from "../api/ApiService";

const KUNCI_SIMPAN = "flowganic.refresh-v2";
const SesiContext = createContext(null);

// Access JWT hanya di memori. Refresh token disimpan di Keychain/Keystore pada
// perangkat; web demo memakai sessionStorage sehingga hilang saat tab ditutup.
async function simpan(isi) {
  if (Platform.OS === "web") window.sessionStorage.setItem(KUNCI_SIMPAN, isi);
  else await SecureStore.setItemAsync(KUNCI_SIMPAN, isi);
}
async function baca() {
  return Platform.OS === "web"
    ? window.sessionStorage.getItem(KUNCI_SIMPAN)
    : SecureStore.getItemAsync(KUNCI_SIMPAN);
}
async function hapus() {
  if (Platform.OS === "web") window.sessionStorage.removeItem(KUNCI_SIMPAN);
  else await SecureStore.deleteItemAsync(KUNCI_SIMPAN);
}

export function PenyediaSesi({ children }) {
  const [pengguna, setPengguna] = useState(null);
  const [memuat, setMemuat] = useState(true);
  const pembaruanBerjalan = useRef(null);

  const akhiriLokal = useCallback(async () => {
    aturTokenSesi("");
    setPengguna(null);
    await hapus();
  }, []);

  // Satu refresh untuk beberapa request yang mendapat 401 bersamaan.
  const perbarui = useCallback(async () => {
    if (pembaruanBerjalan.current) return pembaruanBerjalan.current;
    pembaruanBerjalan.current = (async () => {
      const tersimpan = await baca();
      if (!tersimpan) {
        const galat = new Error("Sesi tidak berlaku. Silakan masuk kembali.");
        galat.kode = 401;
        throw galat;
      }
      const { refreshToken } = JSON.parse(tersimpan);
      const hasil = await ApiFlowGanic.perbarui(refreshToken);
      await simpan(JSON.stringify({ refreshToken: hasil.refreshToken }));
      aturTokenSesi(hasil.accessToken);
      setPengguna(hasil.pengguna);
      return hasil;
    })();
    try {
      return await pembaruanBerjalan.current;
    } catch (galat) {
      if (galat.kode === 401) await akhiriLokal();
      throw galat;
    } finally {
      pembaruanBerjalan.current = null;
    }
  }, [akhiriLokal]);

  useEffect(() => {
    let aktif = true;
    aturPenangananSesiHabis(() => { void akhiriLokal(); });
    aturPembaruanSesi(perbarui);
    (async () => {
      try {
        await AsyncStorage.removeItem("flowganic.sesi");
        if (Platform.OS === "web") window.sessionStorage.removeItem("flowganic.token-v1");
        else await SecureStore.deleteItemAsync("flowganic.token-v1");
        if (await baca()) await perbarui();
      } catch {
        // Gangguan jaringan tidak menghapus refresh token; login ulang tetap tersedia.
      } finally {
        if (aktif) setMemuat(false);
      }
    })();
    return () => {
      aktif = false;
      aturPenangananSesiHabis(null);
      aturPembaruanSesi(null);
    };
  }, [akhiriLokal, perbarui]);

  const nilai = useMemo(() => ({
    pengguna,
    memuat,
    async masuk(surel, sandi) {
      const hasil = await ApiFlowGanic.masuk(surel.trim().toLowerCase(), sandi);
      await simpan(JSON.stringify({ refreshToken: hasil.refreshToken }));
      aturTokenSesi(hasil.accessToken);
      setPengguna(hasil.pengguna);
    },
    async keluar() {
      try {
        const tersimpan = await baca();
        if (tersimpan) await ApiFlowGanic.keluar(JSON.parse(tersimpan).refreshToken);
      } catch {
        // Saat offline, token server tetap berlaku sampai tujuh hari.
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
