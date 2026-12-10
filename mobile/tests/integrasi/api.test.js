/**
 * @jest-environment node
 */
// Tes integrasi: memanggil layanan yang sebenarnya (STB FlowGanic, Veriqu,
// Avela) lewat ApiService yang sama dengan aplikasi. Hanya jalan dengan
// `npm run test:integrasi` karena butuh internet dan kunci mitra di .env.
import { ApiAvela, ApiFlowGanic, ApiVeriqu, aturTokenSesi } from "../../src/api/ApiService";

// Preset jest-expo memasang fetch tiruan milik Expo. Tes integrasi memakai
// fetch kecil di atas node:https agar permintaan benar-benar keluar ke jaringan.
const https = require("node:https");
function fetchJaringan(alamat, opsi = {}) {
  return new Promise((selesai, gagal) => {
    const req = https.request(alamat, { method: opsi.method ?? "GET", headers: opsi.headers, signal: opsi.signal }, (res) => {
      let isi = "";
      res.setEncoding("utf8");
      res.on("data", (c) => (isi += c));
      res.on("end", () => selesai({ ok: res.statusCode >= 200 && res.statusCode < 300, status: res.statusCode, text: async () => isi }));
    });
    req.on("error", gagal);
    if (opsi.body) req.write(opsi.body);
    req.end();
  });
}
beforeAll(() => {
  Object.defineProperty(globalThis, "fetch", { value: fetchJaringan, writable: true, configurable: true });
});

const jalankan = process.env.INTEGRASI === "1" ? describe : describe.skip;
jest.setTimeout(30000);

async function masuk(surel) {
  const hasil = await ApiFlowGanic.masuk(surel, "flowganic24");
  aturTokenSesi(hasil.accessToken);
  return hasil;
}

jalankan("integrasi FlowGanic (STB)", () => {
  afterEach(() => aturTokenSesi(""));

  test("health menjawab tanpa kunci", async () => {
    await expect(ApiFlowGanic.cekKesehatan()).resolves.toMatchObject({ status: "ok" });
  });

  test("sandi salah ditolak 401", async () => {
    await expect(ApiFlowGanic.masuk("demo@flowganic.id", "salah")).rejects.toMatchObject({ kode: 401 });
  });

  test("warga masuk dan profil berasal dari server", async () => {
    const { pengguna, refreshToken } = await masuk("demo@flowganic.id");
    expect(pengguna).toMatchObject({ peran: "warga", penghasilRef: "rt03-rumah-12" });
    await expect(ApiFlowGanic.saya()).resolves.toMatchObject({ pengguna: { peran: "warga" } });
    await ApiFlowGanic.keluar(refreshToken);
  });

  test("petugas membaca tugas fasilitasnya sendiri", async () => {
    const { refreshToken } = await masuk("petugas@flowganic.id");
    const { permintaan } = await ApiFlowGanic.daftarPermintaan({ pengolahId: "bsf-lebak" });
    expect(Array.isArray(permintaan)).toBe(true);
    permintaan.forEach((p) => expect(p.pengolah_id).toBe("bsf-lebak"));
    await ApiFlowGanic.keluar(refreshToken);
  });

  test("koordinator hanya boleh rekap wilayahnya", async () => {
    const { refreshToken } = await masuk("koordinator@flowganic.id");
    await expect(ApiFlowGanic.ambilRekap({ wilayahId: "rw05-lebak-siliwangi" })).resolves.toHaveProperty("total");
    await expect(ApiFlowGanic.ambilRekap({ wilayahId: "rw03-dago" })).rejects.toMatchObject({ kode: 403 });
    await expect(ApiFlowGanic.daftarPermintaan({ penghasilRef: "rt03-rumah-12" })).rejects.toMatchObject({ kode: 403 });
    await ApiFlowGanic.keluar(refreshToken);
  });

  test("token yang sudah logout tidak berlaku lagi", async () => {
    const { refreshToken } = await masuk("kafe@flowganic.id");
    await ApiFlowGanic.keluar(refreshToken);
    await expect(ApiFlowGanic.saya()).rejects.toMatchObject({ kode: 401 });
  });
});

jalankan("integrasi mitra", () => {
  test("Veriqu: direktori kafe dan kafe demo Bright Cafe", async () => {
    const daftar = await ApiVeriqu.daftarKafe({ perHalaman: 5 });
    expect(daftar.items.length).toBeGreaterThan(0);
    await expect(ApiVeriqu.ambilKafe("h0nxxybi5ctgyml")).resolves.toHaveProperty("name");
  });

  test("Avela: area Bandung tersedia dan advisory PM2.5 terbaca", async () => {
    const { items } = await ApiAvela.daftarArea();
    expect(items.map((a) => a.id)).toContain("bandung");
    const peringatan = await ApiAvela.peringatan("bandung");
    expect(peringatan).toMatchObject({ areaId: "bandung", pollutant: "pm2_5" });
  });
});
