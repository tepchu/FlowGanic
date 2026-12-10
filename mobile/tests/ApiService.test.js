// Unit test pemanggil HTTP: fetch dipalsukan, sehingga yang diuji adalah
// header, URL, dan penanganan galat milik aplikasi, bukan server.
function respons(status, isi) {
  return Promise.resolve({ ok: status >= 200 && status < 300, status, text: () => Promise.resolve(isi ? JSON.stringify(isi) : "") });
}

function muat() {
  process.env.EXPO_PUBLIC_API_URL = "https://flowganic.test/api";
  process.env.EXPO_PUBLIC_VERIQU_URL = "https://veriqu.test/api";
  process.env.EXPO_PUBLIC_VERIQU_KEY = "kunci-veriqu";
  process.env.EXPO_PUBLIC_AVELA_URL = "https://avela.test/api/v1";
  process.env.EXPO_PUBLIC_AVELA_KEY = "kunci-avela";
  let modul;
  jest.isolateModules(() => {
    modul = require("../src/api/ApiService");
  });
  return modul;
}

const header = (i = 0) => global.fetch.mock.calls[i][1].headers;
const alamat = (i = 0) => global.fetch.mock.calls[i][0];

beforeEach(() => {
  global.fetch = jest.fn();
});

describe("ApiService: header autentikasi", () => {
  test("FlowGanic memakai Bearer token sesi, bukan API key", async () => {
    const { ApiFlowGanic, aturTokenSesi } = muat();
    aturTokenSesi("token-akses");
    fetch.mockReturnValueOnce(respons(200, { wilayah: [] }));
    await ApiFlowGanic.ambilWilayah();
    expect(alamat()).toBe("https://flowganic.test/api/wilayah");
    expect(header().Authorization).toBe("Bearer token-akses");
    expect(header()["X-API-Key"]).toBeUndefined();
  });

  test("login tidak mengirim token lama", async () => {
    const { ApiFlowGanic, aturTokenSesi } = muat();
    aturTokenSesi("token-lama");
    fetch.mockReturnValueOnce(respons(200, { accessToken: "a" }));
    await ApiFlowGanic.masuk("demo@flowganic.id", "flowganic24");
    expect(header().Authorization).toBeUndefined();
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({ surel: "demo@flowganic.id", sandi: "flowganic24" });
  });

  test("Veriqu dan Avela masing-masing menerima kuncinya sendiri", async () => {
    const { ApiVeriqu, ApiAvela, aturTokenSesi } = muat();
    aturTokenSesi("token-akses");
    fetch.mockReturnValue(respons(200, {}));
    await ApiVeriqu.ambilKafe("h0nxxybi5ctgyml");
    await ApiAvela.peringatan("bandung");
    expect(alamat(0)).toBe("https://veriqu.test/api/cafes/h0nxxybi5ctgyml");
    expect(header(0)["X-API-Key"]).toBe("kunci-veriqu");
    expect(alamat(1)).toBe("https://avela.test/api/v1/public/areas/bandung/advisory");
    expect(header(1)["X-API-Key"]).toBe("kunci-avela");
    // Token sesi FlowGanic tidak pernah bocor ke layanan mitra.
    expect(header(0).Authorization).toBeUndefined();
    expect(header(1).Authorization).toBeUndefined();
  });
});

describe("ApiService: permintaan dan saringan", () => {
  test("pengajuan dikirim sebagai JSON dengan nama kolom API", async () => {
    const { ApiFlowGanic } = muat();
    fetch.mockReturnValueOnce(respons(201, { id: "abc" }));
    await ApiFlowGanic.ajukanPermintaan({ penghasilRef: "rt03-rumah-12", wilayahId: "rw05-lebak-siliwangi", jenis: "ORGANIK", perkiraanKg: "10", jadwal: "2026-12-11" });
    const [url, opsi] = fetch.mock.calls[0];
    expect(url).toBe("https://flowganic.test/api/permintaan");
    expect(opsi.method).toBe("POST");
    expect(opsi.headers["Content-Type"]).toBe("application/json");
    expect(JSON.parse(opsi.body)).toEqual({ penghasil_ref: "rt03-rumah-12", wilayah_id: "rw05-lebak-siliwangi", jenis: "ORGANIK", perkiraan_kg: 10, jadwal: "2026-12-11" });
  });

  test("saringan kosong tidak ikut di query string", async () => {
    const { ApiFlowGanic } = muat();
    fetch.mockReturnValueOnce(respons(200, {}));
    await ApiFlowGanic.ambilRekap({ wilayahId: "rw05-lebak-siliwangi", jenis: undefined, dari: "" });
    expect(alamat()).toBe("https://flowganic.test/api/rekap?wilayah_id=rw05-lebak-siliwangi");
  });
});

describe("ApiService: galat", () => {
  test("pesan galat dari server diteruskan beserta kodenya", async () => {
    const { ApiFlowGanic, GalatApi } = muat();
    fetch.mockReturnValueOnce(respons(403, { galat: "Tidak boleh membaca permintaan pihak lain" }));
    const galat = await ApiFlowGanic.lacakPermintaan("x").catch((e) => e);
    expect(galat).toBeInstanceOf(GalatApi);
    expect(galat.kode).toBe(403);
    expect(galat.message).toBe("Tidak boleh membaca permintaan pihak lain");
  });

  test("429 diterjemahkan menjadi pesan yang dimengerti pengguna", async () => {
    const { ApiFlowGanic } = muat();
    fetch.mockReturnValueOnce(respons(429, null));
    await expect(ApiFlowGanic.ambilWilayah()).rejects.toMatchObject({ kode: 429, message: "Terlalu sering memanggil, coba lagi sebentar lagi." });
  });

  test.each([502, 503, 504, 521, 530])("halaman galat Cloudflare %i menjadi pesan server tidak terjangkau", async (kode) => {
    const { ApiFlowGanic } = muat();
    fetch.mockReturnValueOnce(Promise.resolve({ ok: false, status: kode, text: () => Promise.resolve("<!DOCTYPE html><title>Cloudflare Tunnel error</title>") }));
    await expect(ApiFlowGanic.ambilWilayah()).rejects.toMatchObject({ kode, message: "Server sedang tidak bisa dijangkau. Silakan coba lagi nanti." });
  });

  test("galat 5xx berformat JSON pun tidak membocorkan detail server", async () => {
    const { ApiVeriqu } = muat();
    fetch.mockReturnValueOnce(respons(500, { message: "Traceback ..." }));
    await expect(ApiVeriqu.ambilKafe("a")).rejects.toMatchObject({ kode: 500, message: "Server sedang tidak bisa dijangkau. Silakan coba lagi nanti." });
  });

  test("jaringan putus menjadi galat koneksi, bukan crash", async () => {
    const { ApiAvela } = muat();
    fetch.mockRejectedValueOnce(new TypeError("Network request failed"));
    await expect(ApiAvela.daftarArea()).rejects.toMatchObject({ kode: 0, message: "Tidak dapat menghubungi layanan. Periksa koneksi." });
  });

  test("layanan yang tidak menjawab dibatalkan setelah 10 detik", async () => {
    jest.useFakeTimers();
    const { ApiVeriqu } = muat();
    fetch.mockImplementationOnce((_, opsi) => new Promise((_, tolak) => {
      opsi.signal.addEventListener("abort", () => tolak(Object.assign(new Error("aborted"), { name: "AbortError" })));
    }));
    const janji = ApiVeriqu.ambilKafe("a");
    jest.advanceTimersByTime(10000);
    await expect(janji).rejects.toMatchObject({ kode: 0, message: "Layanan tidak menjawab tepat waktu." });
    jest.useRealTimers();
  });
});

describe("ApiService: sesi", () => {
  test("401 memicu satu kali refresh lalu request diulang dengan token baru", async () => {
    const { ApiFlowGanic, aturTokenSesi, aturPembaruanSesi } = muat();
    aturTokenSesi("kedaluwarsa");
    aturPembaruanSesi(jest.fn(async () => aturTokenSesi("baru")));
    fetch.mockReturnValueOnce(respons(401, { galat: "Sesi tidak berlaku" })).mockReturnValueOnce(respons(200, { wilayah: [] }));
    await expect(ApiFlowGanic.ambilWilayah()).resolves.toEqual({ wilayah: [] });
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(header(1).Authorization).toBe("Bearer baru");
  });

  test("refresh yang ditolak mengakhiri sesi dengan pesan yang jelas", async () => {
    const { ApiFlowGanic, GalatApi, aturTokenSesi, aturPembaruanSesi } = muat();
    aturTokenSesi("kedaluwarsa");
    aturPembaruanSesi(jest.fn(async () => { throw new GalatApi("x", 401); }));
    fetch.mockReturnValueOnce(respons(401, null));
    await expect(ApiFlowGanic.ambilWilayah()).rejects.toMatchObject({ kode: 401, message: "Sesi tidak berlaku. Silakan masuk kembali." });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  test("401 kedua setelah refresh tidak berulang tanpa henti", async () => {
    const { ApiFlowGanic, aturTokenSesi, aturPembaruanSesi, aturPenangananSesiHabis } = muat();
    const habis = jest.fn();
    aturTokenSesi("kedaluwarsa");
    aturPembaruanSesi(jest.fn(async () => aturTokenSesi("baru")));
    aturPenangananSesiHabis(habis);
    fetch.mockReturnValue(respons(401, null));
    await expect(ApiFlowGanic.ambilWilayah()).rejects.toMatchObject({ kode: 401 });
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(habis).toHaveBeenCalledTimes(1);
  });
});
