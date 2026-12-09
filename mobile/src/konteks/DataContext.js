import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { ApiFlowGanic } from "../api/ApiService";
import { PENGHASIL_REF } from "../api/konfigurasi";
import { useSesi } from "./SesiContext";

// Data rujukan (wilayah, pengolah) dimuat sekali dan dipakai semua layar,
// sehingga layar bisa menampilkan nama yang dikenal warga, bukan kode internal.
// Daftar permintaan milik perangkat ini juga disimpan di sini.

const KUNCI_RIWAYAT = "flowganic.permintaan";
const DataContext = createContext(null);

export function PenyediaData({ children }) {
  const { pengguna } = useSesi();
  const [wilayah, setWilayah] = useState([]);
  const [pengolah, setPengolah] = useState([]);
  const [galatRujukan, setGalatRujukan] = useState("");
  const [idRiwayat, setIdRiwayat] = useState([]);

  const muatRujukan = useCallback(async () => {
    setGalatRujukan("");
    try {
      const [w, p] = await Promise.all([ApiFlowGanic.ambilWilayah(), ApiFlowGanic.ambilPengolah()]);
      setWilayah(w.wilayah);
      setPengolah(p.pengolah);
    } catch (e) {
      setGalatRujukan(e.message);
    }
  }, []);

  useEffect(() => {
    muatRujukan();
    AsyncStorage.getItem(KUNCI_RIWAYAT)
      .then((isi) => setIdRiwayat(JSON.parse(isi ?? "[]")))
      .catch(() => {});
  }, [muatRujukan]);

  // Daftar milik pengguna yang sedang masuk: tugas untuk petugas, permintaan
  // sendiri untuk warga dan kafe. Bila layanan belum punya GET /permintaan
  // (versi lama), kembali ke riwayat id yang tersimpan di perangkat.
  const muatMilik = useCallback(async () => {
    const saring =
      pengguna?.peran === "petugas"
        ? { pengolahId: pengguna.pengolahId }
        : { penghasilRef: pengguna?.penghasilRef ?? PENGHASIL_REF };
    try {
      return (await ApiFlowGanic.daftarPermintaan(saring)).permintaan;
    } catch (e) {
      if (e.kode !== 404 || pengguna?.peran === "petugas") throw e;
      const hasil = await Promise.allSettled(idRiwayat.map((id) => ApiFlowGanic.lacakPermintaan(id)));
      const berhasil = hasil.filter((h) => h.status === "fulfilled").map((h) => h.value);
      const gagal = hasil.find((h) => h.status === "rejected" && h.reason?.kode !== 404);
      if (gagal && !berhasil.length) throw gagal.reason;
      return berhasil;
    }
  }, [pengguna, idRiwayat]);

  const nilai = useMemo(() => {
    const namaWilayah = (id) => wilayah.find((w) => w.id === id)?.nama ?? id;
    const namaPengolah = (id) => (id ? pengolah.find((p) => p.id === id)?.nama ?? id : null);
    return {
      wilayah,
      pengolah,
      galatRujukan,
      muatRujukan,
      muatMilik,
      namaWilayah,
      namaPengolah,
      idRiwayat,
      async simpanId(id) {
        const baru = [id, ...idRiwayat.filter((x) => x !== id)].slice(0, 20);
        setIdRiwayat(baru);
        await AsyncStorage.setItem(KUNCI_RIWAYAT, JSON.stringify(baru));
      },
      async hapusId(id) {
        const baru = idRiwayat.filter((x) => x !== id);
        setIdRiwayat(baru);
        await AsyncStorage.setItem(KUNCI_RIWAYAT, JSON.stringify(baru));
      },
    };
  }, [wilayah, pengolah, galatRujukan, muatRujukan, muatMilik, idRiwayat]);

  return <DataContext.Provider value={nilai}>{children}</DataContext.Provider>;
}

export function useData() {
  const nilai = useContext(DataContext);
  if (!nilai) throw new Error("useData harus dipakai di dalam PenyediaData.");
  return nilai;
}
