import os
import json
import tempfile
import unittest
from datetime import date, timedelta
from io import BytesIO

import app


def besok(tambah=3):
    return (date.today() + timedelta(days=tambah)).isoformat()


class FlowganicTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        app.DB_PATH = os.path.join(self.temp.name, "test.db")
        app.JWT_SIGNING_KEY = "a" * 64
        os.environ["ALLOW_UNAUTHENTICATED_DEV"] = "1"
        app.siapkan_data()

    def tearDown(self):
        app.API_KEY = ""
        app.JWT_SIGNING_KEY = ""
        os.environ.pop("ALLOW_UNAUTHENTICATED_DEV", None)
        self.temp.cleanup()

    def handler(self):
        handler = app.Api.__new__(app.Api)
        self.hasil = []
        handler.kirim = lambda kode, isi: self.hasil.append((kode, isi))
        handler.headers = {}
        return handler

    def login(self, handler, surel, sandi="flowganic24"):
        return self.auth_post(handler, "/api/auth/login", {"surel": surel, "sandi": sandi})

    def auth_post(self, handler, path, data):
        isi = json.dumps(data).encode()
        handler.path = path
        handler.headers = {"Content-Length": str(len(isi))}
        handler.rfile = BytesIO(isi)
        handler.do_POST()
        return self.hasil.pop()

    def ajukan(self, ref="rt03-rumah-12", wilayah="rw05-lebak-siliwangi",
               jenis="ORGANIK", kg=20, jadwal=None):
        return app.ajukan_permintaan(ref, wilayah, jenis, kg, jadwal or besok())

    # --- Identitas dan Wilayah ------------------------------------------------

    def test_wilayah_menandai_pilot(self):
        data = app.semua_wilayah()
        pilot = [w for w in data["wilayah"] if w["pilot"]]
        self.assertEqual([w["id"] for w in pilot], ["rw05-lebak-siliwangi"])
        self.assertTrue(all(w["kota"] == "Kota Bandung" for w in data["wilayah"]))

    def test_pengolah_disaring_wilayah_dan_jenis(self):
        semua = app.daftar_pengolah()["pengolah"]
        self.assertEqual(len(semua), 4)
        organik = app.daftar_pengolah("rw05-lebak-siliwangi", "ORGANIK")["pengolah"]
        self.assertEqual({p["id"] for p in organik}, {"bsf-lebak", "komposter-coblong"})
        kosong = app.daftar_pengolah("rw03-dago", "ORGANIK")["pengolah"]
        self.assertEqual(kosong, [])
        # Saringan tidak boleh memangkas cakupan yang ditampilkan.
        bsf = next(p for p in organik if p["id"] == "bsf-lebak")
        self.assertEqual(sorted(bsf["melayani_wilayah"]),
                         ["rw05-lebak-siliwangi", "rw07-lebak-gede"])
        with self.assertRaises(ValueError):
            app.daftar_pengolah(jenis="KACA")

    # --- Koordinasi Distribusi Sampah ----------------------------------------

    def test_pengajuan_dicocokkan_ke_pengolah(self):
        hasil = self.ajukan()
        self.assertEqual(hasil["status"], "dijadwalkan")
        self.assertIn(hasil["pengolah_id"], ("bsf-lebak", "komposter-coblong"))
        self.assertFalse(hasil["duplikat"])

    def test_kapasitas_habis_membuat_permintaan_menunggu(self):
        jadwal = besok()
        # Kapasitas organik di RW 05: 120 + 80 kg. Tiga permintaan 100 kg
        # menghabiskan keduanya, yang ketiga tidak tertampung.
        a = self.ajukan(ref="rumah-a", kg=100, jadwal=jadwal)
        b = self.ajukan(ref="rumah-b", kg=80, jadwal=jadwal)
        c = self.ajukan(ref="rumah-c", kg=100, jadwal=jadwal)
        self.assertEqual(a["status"], "dijadwalkan")
        self.assertEqual(b["status"], "dijadwalkan")
        self.assertNotEqual(a["pengolah_id"], b["pengolah_id"])
        self.assertEqual(c["status"], "diajukan")
        self.assertIsNone(c["pengolah_id"])

    def test_pengiriman_ulang_tidak_menggandakan(self):
        jadwal = besok()
        pertama = self.ajukan(jadwal=jadwal)
        kedua = self.ajukan(jadwal=jadwal)
        self.assertTrue(kedua["duplikat"])
        self.assertEqual(pertama["id"], kedua["id"])

    def test_validasi_pengajuan(self):
        with self.assertRaises(ValueError):
            self.ajukan(ref="Rumah 12!")
        with self.assertRaises(ValueError):
            self.ajukan(jenis="KACA")
        with self.assertRaises(ValueError):
            self.ajukan(kg=0)
        with self.assertRaises(ValueError):
            self.ajukan(kg=True)
        with self.assertRaises(ValueError):
            self.ajukan(jadwal="kemarin")
        with self.assertRaises(ValueError):
            self.ajukan(jadwal=(date.today() - timedelta(days=1)).isoformat())
        with self.assertRaises(LookupError):
            self.ajukan(wilayah="rw99-entah")

    def test_tolak_mencari_pengolah_lain(self):
        permintaan = self.ajukan(kg=20)
        semula = permintaan["pengolah_id"]
        setelah = app.perbarui_permintaan(permintaan["id"], "tolak")
        self.assertEqual(setelah["status"], "dijadwalkan")
        self.assertNotEqual(setelah["pengolah_id"], semula)

    def test_tolak_tanpa_pengolah_lain_menutup_permintaan(self):
        permintaan = self.ajukan(jenis="RESIDU", kg=50)
        setelah = app.perbarui_permintaan(permintaan["id"], "tolak")
        self.assertEqual(setelah["status"], "ditolak")
        self.assertIsNone(setelah["pengolah_id"])

    def test_selesai_mengonfirmasi_volume(self):
        permintaan = self.ajukan(kg=20)
        selesai = app.perbarui_permintaan(permintaan["id"], "selesai", 23)
        self.assertEqual(selesai["status"], "selesai")
        self.assertEqual(selesai["volume_kg"], 23)
        self.assertEqual(selesai["perkiraan_kg"], 20)
        with self.assertRaises(ValueError):
            app.perbarui_permintaan(permintaan["id"], "selesai", 23)

    def test_selesai_butuh_volume_yang_sah(self):
        permintaan = self.ajukan()
        for buruk in (None, 0, -5, "20", True):
            with self.assertRaises(ValueError):
                app.perbarui_permintaan(permintaan["id"], "selesai", buruk)
        with self.assertRaises(ValueError):
            app.perbarui_permintaan(permintaan["id"], "entah")
        with self.assertRaises(LookupError):
            app.perbarui_permintaan("tidak-ada", "terima")

    def test_penghasil_tidak_berubah_setelah_diperbarui(self):
        permintaan = self.ajukan(ref="rt03-rumah-12")
        setelah = app.perbarui_permintaan(permintaan["id"], "terima")
        self.assertEqual(setelah["penghasil_ref"], "rt03-rumah-12")

    # --- Analitik dan Pelaporan ----------------------------------------------

    def test_rekap_agregat_dan_anonim(self):
        jadwal = besok()
        a = self.ajukan(ref="rumah-a", kg=20, jadwal=jadwal)
        app.perbarui_permintaan(a["id"], "selesai", 25)
        self.ajukan(ref="rumah-b", jenis="ANORGANIK", kg=10, jadwal=jadwal)

        hasil = app.rekap()
        self.assertEqual(hasil["total"]["permintaan"], 2)
        self.assertEqual(hasil["total"]["selesai"], 1)
        self.assertEqual(hasil["total"]["terkelola_kg"], 25)
        self.assertEqual(hasil["per_jenis"]["ORGANIK"]["selesai"], 1)
        self.assertEqual(hasil["per_jenis"]["ANORGANIK"]["selesai"], 0)
        self.assertNotIn("rumah-a", repr(hasil))
        self.assertNotIn(a["id"], repr(hasil))

    def test_rekap_menyaring_jenis_dan_tanggal(self):
        self.ajukan(ref="rumah-a", kg=20, jadwal=besok(2))
        self.ajukan(ref="rumah-b", jenis="ANORGANIK", kg=10, jadwal=besok(9))
        self.assertEqual(app.rekap(jenis="ORGANIK")["total"]["permintaan"], 1)
        self.assertEqual(app.rekap(dari=besok(5))["total"]["permintaan"], 1)
        self.assertEqual(app.rekap(sampai=besok(5))["total"]["permintaan"], 1)
        with self.assertRaises(ValueError):
            app.rekap(dari="bukan-tanggal")

    def test_daftar_permintaan_per_pengolah_dan_penghasil(self):
        a = self.ajukan(ref="kafe-bright", kg=20)
        b = self.ajukan(ref="rt03-rumah-12", kg=10, jadwal=besok(4))
        self.ajukan(ref="rt03-rumah-12", jenis="RESIDU", kg=5)
        milik_kafe = app.daftar_permintaan(penghasil_ref="kafe-bright")["permintaan"]
        self.assertEqual([p["id"] for p in milik_kafe], [a["id"]])
        tugas = app.daftar_permintaan(pengolah_id=a["pengolah_id"], status="dijadwalkan")["permintaan"]
        self.assertIn(a["id"], [p["id"] for p in tugas])
        self.assertTrue(all(p["pengolah_id"] == a["pengolah_id"] for p in tugas))
        self.assertEqual(len(app.daftar_permintaan(penghasil_ref="rt03-rumah-12")["permintaan"]), 2)
        self.assertEqual(app.daftar_permintaan(penghasil_ref="rt03-rumah-12")["permintaan"][0]["id"], b["id"])
        with self.assertRaises(ValueError):
            app.daftar_permintaan()
        with self.assertRaises(ValueError):
            app.daftar_permintaan(pengolah_id="x", status="entah")

    # --- Lapisan HTTP ---------------------------------------------------------

    def test_http_get(self):
        handler = self.handler()
        permintaan = self.ajukan()
        for path, kode in [
            ("/api/health", 200),
            ("/api/health/", 200),
            ("/api/", 200),
            ("/api/wilayah", 200),
            ("/api/wilayah/", 200),
            ("/api/pengolah?wilayah_id=rw05-lebak-siliwangi&jenis=ORGANIK", 200),
            ("/api/rekap", 200),
            (f"/api/permintaan/{permintaan['id']}", 200),
            ("/api/permintaan/tidak-ada", 404),
            ("/api/permintaan?penghasil_ref=rt03-rumah-12", 200),
            ("/api/permintaan", 400),
            ("/api/pengolah?jenis=KACA", 400),
            ("/api/entah", 404),
        ]:
            handler.path = path
            handler.do_GET()
            self.assertEqual(self.hasil.pop()[0], kode, path)

    def test_http_post_dan_patch(self):
        handler = self.handler()
        isi = ('{"penghasil_ref":"rt03-rumah-12","wilayah_id":"rw05-lebak-siliwangi",'
               '"jenis":"ORGANIK","perkiraan_kg":20,"jadwal":"%s"}' % besok()).encode()
        handler.path = "/api/permintaan"
        handler.headers = {"Content-Length": str(len(isi))}
        handler.rfile = BytesIO(isi)
        handler.do_POST()
        kode, dibuat = self.hasil.pop()
        self.assertEqual(kode, 201)

        handler.rfile = BytesIO(isi)
        handler.do_POST()
        kode_ulang, _ = self.hasil.pop()
        self.assertEqual(kode_ulang, 200)

        patch = b'{"aksi":"selesai","volume_kg":22}'
        handler.path = f"/api/permintaan/{dibuat['id']}"
        handler.headers = {"Content-Length": str(len(patch))}
        handler.rfile = BytesIO(patch)
        handler.do_PATCH()
        kode_patch, akhir = self.hasil.pop()
        self.assertEqual(kode_patch, 200)
        self.assertEqual(akhir["status"], "selesai")

        for payload, kode in [(b'{"aksi":"entah"}', 400), (b'\xff', 400)]:
            handler.headers = {"Content-Length": str(len(payload))}
            handler.rfile = BytesIO(payload)
            handler.do_PATCH()
            self.assertEqual(self.hasil.pop()[0], kode)

    def test_api_key(self):
        app.API_KEY = "kunci-uji"
        handler = self.handler()

        for publik in ("/api/health", "/api/health/", "/api/"):
            handler.path = publik
            handler.do_GET()
            self.assertEqual(self.hasil.pop()[0], 200, publik)

        handler.path = "/api/wilayah"
        handler.do_GET()
        self.assertEqual(self.hasil.pop()[0], 401)

        handler.headers = {"X-API-Key": "salah"}
        handler.do_GET()
        self.assertEqual(self.hasil.pop()[0], 401)

        handler.headers = {"X-API-Key": "kunci-uji"}
        handler.do_GET()
        self.assertEqual(self.hasil.pop()[0], 200)

        handler.path = "/api/permintaan"
        handler.headers = {}
        handler.do_POST()
        self.assertEqual(self.hasil.pop()[0], 401)

    def test_kunci_mitra_per_kelompok(self):
        app.API_KEY = "kunci-pemilik"
        handler = self.handler()
        veriqu = app.buat_kunci("veriqu")
        avela = app.buat_kunci("Avela")

        def get(path, kunci):
            handler.path = path
            handler.headers = {"X-API-Key": kunci}
            handler.do_GET()
            return self.hasil.pop()[0]

        # Mitra boleh membaca data rujukan dan agregat
        for path in ("/api/wilayah", "/api/pengolah", "/api/rekap"):
            self.assertEqual(get(path, veriqu), 200, path)
        # ...tetapi tidak boleh membuka permintaan warga maupun menulis
        permintaan = self.ajukan()
        self.assertEqual(get(f"/api/permintaan/{permintaan['id']}", veriqu), 403)
        handler.path = "/api/permintaan"
        handler.headers = {"X-API-Key": veriqu}
        handler.do_POST()
        self.assertEqual(self.hasil.pop()[0], 403)

        # Mencabut Veriqu tidak memengaruhi Avela maupun pemilik
        app.cabut_kunci("veriqu")
        self.assertEqual(get("/api/wilayah", veriqu), 401)
        self.assertEqual(get("/api/wilayah", avela), 200)
        self.assertEqual(get(f"/api/permintaan/{permintaan['id']}", "kunci-pemilik"), 200)
        with self.assertRaises(LookupError):
            app.cabut_kunci("veriqu")

        # Menerbitkan ulang mengaktifkan kunci baru; kunci lama tetap mati
        baru = app.buat_kunci("veriqu")
        self.assertEqual(get("/api/rekap", baru), 200)
        self.assertEqual(get("/api/rekap", veriqu), 401)

        status = {k["kelompok"]: k for k in app.daftar_kunci()}
        self.assertEqual(set(status), {"veriqu", "avela"})
        self.assertTrue(status["avela"]["terakhir_dipakai"])
        with app.koneksi() as db:
            tersimpan = [r[0] for r in db.execute("SELECT hash FROM kunci_mitra")]
        self.assertNotIn(baru, tersimpan)  # hanya hash yang disimpan
        with self.assertRaises(ValueError):
            app.buat_kunci("bukan nama sah!")

    def test_lintas_asal(self):
        handler = self.handler()
        terkirim = []
        handler.send_response = lambda kode: terkirim.append(("status", kode))
        handler.send_header = lambda nama, nilai: terkirim.append((nama, nilai))
        handler.end_headers = lambda: None
        handler.do_OPTIONS()
        kepala = dict(terkirim)
        self.assertEqual(kepala["status"], 204)
        self.assertEqual(kepala["Access-Control-Allow-Origin"], "*")
        self.assertIn("PATCH", kepala["Access-Control-Allow-Methods"])
        self.assertIn("Authorization", kepala["Access-Control-Allow-Headers"])

    def test_sesi_login_pemulihan_logout_dan_kedaluwarsa(self):
        app.API_KEY = "kunci-pemilik"
        handler = self.handler()
        app.JWT_SIGNING_KEY = ""
        self.assertEqual(self.login(handler, "demo@flowganic.id")[0], 503)
        app.JWT_SIGNING_KEY = "a" * 64
        self.assertEqual(self.login(handler, "demo@flowganic.id", "salah")[0], 401)
        kode, isi = self.login(handler, "demo@flowganic.id")
        self.assertEqual(kode, 200)
        self.assertEqual(isi["pengguna"]["peran"], "warga")
        self.assertNotIn("sandi", isi["pengguna"])
        access, refresh = isi["accessToken"], isi["refreshToken"]
        self.assertEqual(len(access.split(".")), 3)
        with app.koneksi() as db:
            akun = db.execute("SELECT sandi_hash FROM akun WHERE surel = 'demo@flowganic.id'").fetchone()[0]
            tersimpan = db.execute("SELECT refresh_hash FROM sesi_refresh").fetchone()[0]
        self.assertTrue(akun.startswith("$argon2id$"))
        self.assertNotEqual(tersimpan, refresh)

        handler.path = "/api/auth/me"
        handler.headers = {"Authorization": f"Bearer {access}"}
        handler.do_GET()
        self.assertEqual(self.hasil.pop()[1]["pengguna"]["surel"], "demo@flowganic.id")
        kode, baru = self.auth_post(handler, "/api/auth/refresh", {"refreshToken": refresh})
        self.assertEqual(kode, 200)
        self.assertNotEqual(baru["refreshToken"], refresh)
        self.assertEqual(self.auth_post(handler, "/api/auth/logout", {"refreshToken": baru["refreshToken"]})[0], 200)
        handler.path = "/api/auth/me"
        handler.headers = {"Authorization": f"Bearer {access}"}
        handler.do_GET()
        self.assertEqual(self.hasil.pop()[0], 401)

        isi = self.login(handler, "demo@flowganic.id")[1]
        with app.koneksi() as db:
            db.execute("UPDATE sesi_refresh SET kedaluwarsa = '2000-01-01T00:00:00+00:00'")
        handler.path = "/api/auth/me"
        handler.headers = {"Authorization": f"Bearer {isi['accessToken']}"}
        handler.do_GET()
        self.assertEqual(self.hasil.pop()[0], 401)

    def test_refresh_diputar_dan_pemakaian_ulang_mencabut_sesi(self):
        handler = self.handler()
        awal = self.login(handler, "demo@flowganic.id")[1]
        baru = self.auth_post(handler, "/api/auth/refresh", {"refreshToken": awal["refreshToken"]})[1]
        self.assertEqual(self.auth_post(handler, "/api/auth/refresh", {"refreshToken": awal["refreshToken"]})[0], 401)
        self.assertEqual(self.auth_post(handler, "/api/auth/refresh", {"refreshToken": baru["refreshToken"]})[0], 401)
        handler.path = "/api/auth/me"
        handler.headers = {"Authorization": f"Bearer {baru['accessToken']}"}
        handler.do_GET()
        self.assertEqual(self.hasil.pop()[0], 401)

    def test_access_jwt_kedaluwarsa_dan_tanda_tangan_salah(self):
        handler = self.handler()
        app.MASA_ACCESS = timedelta(seconds=-1)
        try:
            isi = self.login(handler, "demo@flowganic.id")[1]
        finally:
            app.MASA_ACCESS = timedelta(minutes=15)
        handler.path = "/api/auth/me"
        handler.headers = {"Authorization": f"Bearer {isi['accessToken']}"}
        handler.do_GET()
        self.assertEqual(self.hasil.pop()[0], 401)
        handler.headers = {"Authorization": f"Bearer {isi['accessToken'][:-1]}x"}
        handler.do_GET()
        self.assertEqual(self.hasil.pop()[0], 401)
        self.assertEqual(self.auth_post(handler, "/api/auth/refresh", {"refreshToken": isi["refreshToken"]})[0], 200)

    def test_sesi_membatasi_peran_dan_kepemilikan(self):
        app.API_KEY = "kunci-pemilik"
        rumah = self.ajukan()
        lain = self.ajukan(ref="rumah-lain", jenis="ANORGANIK")
        handler = self.handler()
        token_warga = self.login(handler, "demo@flowganic.id")[1]["accessToken"]
        token_kafe = self.login(handler, "kafe@flowganic.id")[1]["accessToken"]
        token_petugas = self.login(handler, "petugas@flowganic.id")[1]["accessToken"]
        token_koordinator = self.login(handler, "koordinator@flowganic.id")[1]["accessToken"]

        def get(path, token):
            handler.path = path
            handler.headers = {"Authorization": f"Bearer {token}"}
            handler.do_GET()
            return self.hasil.pop()[0]

        self.assertEqual(get(f"/api/permintaan/{rumah['id']}", token_warga), 200)
        self.assertEqual(get(f"/api/permintaan/{lain['id']}", token_warga), 403)
        self.assertEqual(get("/api/permintaan?penghasil_ref=rumah-lain", token_warga), 403)
        self.assertEqual(get("/api/permintaan", token_warga), 200)
        self.assertEqual(get(f"/api/permintaan/{rumah['id']}", token_kafe), 403)
        self.assertEqual(get(f"/api/permintaan/{rumah['id']}", token_petugas), 200)
        self.assertEqual(get(f"/api/permintaan/{lain['id']}", token_petugas), 403)
        self.assertEqual(get("/api/permintaan", token_koordinator), 403)
        self.assertEqual(get("/api/rekap?wilayah_id=rw03-dago", token_koordinator), 403)
        self.assertEqual(get("/api/rekap", token_koordinator), 200)

        patch = b'{"aksi":"selesai","volume_kg":21}'
        handler.path = f"/api/permintaan/{rumah['id']}"
        handler.headers = {"Authorization": f"Bearer {token_warga}", "Content-Length": str(len(patch))}
        handler.rfile = BytesIO(patch)
        handler.do_PATCH()
        self.assertEqual(self.hasil.pop()[0], 403)
        handler.headers["Authorization"] = f"Bearer {token_petugas}"
        handler.do_PATCH()
        self.assertEqual(self.hasil.pop()[0], 200)
        handler.path = f"/api/permintaan/{lain['id']}"
        handler.rfile = BytesIO(patch)
        handler.do_PATCH()
        self.assertEqual(self.hasil.pop()[0], 403)

        buat = b'{"penghasil_ref":"rumah-lain","wilayah_id":"rw05-lebak-siliwangi","jenis":"ORGANIK","perkiraan_kg":10,"jadwal":"' + besok().encode() + b'"}'
        handler.path = "/api/permintaan"
        handler.headers = {"Authorization": f"Bearer {token_warga}", "Content-Length": str(len(buat))}
        handler.rfile = BytesIO(buat)
        handler.do_POST()
        self.assertEqual(self.hasil.pop()[0], 403)


if __name__ == "__main__":
    unittest.main()
