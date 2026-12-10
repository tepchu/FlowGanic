import hashlib
import hmac
import json
import os
import re
import secrets
import sqlite3
import sys
import threading
import uuid
from contextlib import contextmanager
from datetime import date, datetime, timedelta, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse
from zoneinfo import ZoneInfo

import jwt
from argon2 import PasswordHasher, exceptions as argon2_errors


DB_PATH = os.environ.get("DB_PATH", "/tmp/flowganic.db")
API_KEY = os.environ.get("API_KEY", "")
JWT_SIGNING_KEY = os.environ.get("JWT_SIGNING_KEY", "")
TANPA_KUNCI = {"/api", "/api/health", "/api/auth/login", "/api/auth/refresh", "/api/auth/logout"}
# Kunci mitra hanya boleh membaca data agregat dan rujukan; akun, alamat, dan
# riwayat permintaan warga tidak pernah dibuka ke kelompok lain.
JALUR_MITRA = {"/api/wilayah", "/api/pengolah", "/api/rekap"}
ZONA = ZoneInfo("Asia/Jakarta")
MASA_ACCESS = timedelta(minutes=15)
MASA_REFRESH = timedelta(days=7)
PENGHASH_SANDI = PasswordHasher(time_cost=2, memory_cost=19456, parallelism=1)
BATAS_VERIFIKASI = threading.BoundedSemaphore(2)
# Keempat hash Argon2id ini dibuat dengan salt berbeda. Sandi demo yang sama
# sengaja terbuka di UI Expo; jangan gunakan akun ini untuk data produksi.
AKUN = {
    "demo@flowganic.id": ("warga", "Warga RT 03", "rt03-rumah-12", "$argon2id$v=19$m=19456,t=2,p=1$4gykF37PNqQmLcInbMyxTQ$PAEV09P1ccre1kHKjFjxoDoAdwXRGzx/80pwboEXClQ"),
    "kafe@flowganic.id": ("kafe", "Bright Cafe", "kafe-h0nxxybi5ctgyml", "$argon2id$v=19$m=19456,t=2,p=1$QBl4d49adNBepXpEU1g5sg$Dx8GXI5F3/At12KD737qdlnRtlMvb7b/bo38AXBtJhs"),
    "petugas@flowganic.id": ("petugas", "Petugas BSF Lebak", "bsf-lebak", "$argon2id$v=19$m=19456,t=2,p=1$LTP2Ty/Z2/7hZTeepGrnjg$CQBxt4zPX9l6AdrOuwPEE9RC8uGX0InLZf06/clxsmU"),
    "koordinator@flowganic.id": ("koordinator", "Koordinator RW 05", "rw05-lebak-siliwangi", "$argon2id$v=19$m=19456,t=2,p=1$uvqzxee2SvyP3weMPxYABA$OLIRPZxk8Bibpv8QLS/ESXx1jRerlx2IV2Pg6tuq9mM"),
}

JENIS_SAMPAH = ("ORGANIK", "ANORGANIK", "RESIDU")
# diajukan  : belum ada pengolah yang sanggup pada tanggal itu
# dijadwalkan: sudah dicocokkan ke pengolah
# ditolak   : tidak ada pengolah yang dapat melayani
# selesai   : sampah diterima dan volumenya dikonfirmasi pengolah
STATUS_TERBUKA = ("diajukan", "dijadwalkan")

WILAYAH = [
    ("rw05-lebak-siliwangi", "RW 05 Lebak Siliwangi", "Coblong", 1),
    ("rw07-lebak-gede", "RW 07 Lebak Gede", "Coblong", 0),
    ("rw03-dago", "RW 03 Dago", "Coblong", 0),
]
PENGOLAH = [
    ("bsf-lebak", "Rumah Maggot BSF Lebak Siliwangi", 120),
    ("komposter-coblong", "Komposter Komunal Coblong", 80),
    ("bank-sampah-dago", "Bank Sampah Dago Pojok", 150),
    ("tps-residu-coblong", "TPS Residu Coblong", 300),
]
LAYANAN = [
    ("bsf-lebak", "rw05-lebak-siliwangi", "ORGANIK"),
    ("bsf-lebak", "rw07-lebak-gede", "ORGANIK"),
    ("komposter-coblong", "rw05-lebak-siliwangi", "ORGANIK"),
    ("bank-sampah-dago", "rw05-lebak-siliwangi", "ANORGANIK"),
    ("bank-sampah-dago", "rw03-dago", "ANORGANIK"),
    ("tps-residu-coblong", "rw05-lebak-siliwangi", "RESIDU"),
    ("tps-residu-coblong", "rw07-lebak-gede", "RESIDU"),
    ("tps-residu-coblong", "rw03-dago", "RESIDU"),
]


@contextmanager
def koneksi():
    db = sqlite3.connect(DB_PATH)
    db.row_factory = sqlite3.Row
    try:
        with db:
            yield db
    finally:
        db.close()


def siapkan_data():
    with koneksi() as db:
        db.execute("CREATE TABLE IF NOT EXISTS wilayah (id TEXT PRIMARY KEY, nama TEXT, kecamatan TEXT, pilot INTEGER)")
        db.execute("CREATE TABLE IF NOT EXISTS pengolah (id TEXT PRIMARY KEY, nama TEXT, kapasitas_kg INTEGER)")
        db.execute("CREATE TABLE IF NOT EXISTS layanan (pengolah_id TEXT, wilayah_id TEXT, jenis TEXT, PRIMARY KEY (pengolah_id, wilayah_id, jenis))")
        db.execute(
            "CREATE TABLE IF NOT EXISTS permintaan ("
            "id TEXT PRIMARY KEY, penghasil_ref TEXT, wilayah_id TEXT, jenis TEXT,"
            " perkiraan_kg INTEGER, jadwal TEXT, status TEXT, pengolah_id TEXT,"
            " volume_kg INTEGER, dibuat_pada TEXT, diperbarui_pada TEXT)"
        )
        db.execute(
            "CREATE TABLE IF NOT EXISTS kunci_mitra ("
            "kelompok TEXT PRIMARY KEY, hash TEXT UNIQUE, aktif INTEGER,"
            " dibuat_pada TEXT, dicabut_pada TEXT, terakhir_dipakai TEXT)"
        )
        db.execute("CREATE TABLE IF NOT EXISTS akun (surel TEXT PRIMARY KEY, peran TEXT NOT NULL, nama TEXT NOT NULL, identitas TEXT NOT NULL, sandi_hash TEXT NOT NULL, aktif INTEGER NOT NULL DEFAULT 1)")
        db.execute("CREATE TABLE IF NOT EXISTS sesi_refresh (id TEXT PRIMARY KEY, surel TEXT NOT NULL, refresh_hash TEXT UNIQUE NOT NULL, sebelumnya_hash TEXT UNIQUE, kedaluwarsa TEXT NOT NULL, dicabut_pada TEXT, FOREIGN KEY (surel) REFERENCES akun(surel))")
        db.executemany("INSERT OR IGNORE INTO wilayah VALUES (?, ?, ?, ?)", WILAYAH)
        db.executemany("INSERT OR IGNORE INTO pengolah VALUES (?, ?, ?)", PENGOLAH)
        db.executemany("INSERT OR IGNORE INTO layanan VALUES (?, ?, ?)", LAYANAN)
        db.executemany("INSERT OR IGNORE INTO akun (surel, peran, nama, identitas, sandi_hash) VALUES (?, ?, ?, ?, ?)",
                       [(surel, *data) for surel, data in AKUN.items()])


def sekarang():
    return datetime.now(ZONA).isoformat(timespec="seconds")


def profil(surel):
    with koneksi() as db:
        akun = db.execute("SELECT peran, nama, identitas FROM akun WHERE surel = ? AND aktif = 1", (surel,)).fetchone()
    if not akun:
        return None
    peran, nama, identitas = akun["peran"], akun["nama"], akun["identitas"]
    hasil = {"surel": surel, "peran": peran, "nama": nama}
    hasil[{"warga": "penghasilRef", "kafe": "penghasilRef",
           "petugas": "pengolahId", "koordinator": "wilayahId"}[peran]] = identitas
    if peran == "kafe":
        hasil["kafeId"] = identitas.removeprefix("kafe-")
    return hasil


def kunci_jwt():
    try:
        kunci = bytes.fromhex(JWT_SIGNING_KEY)
    except ValueError as exc:
        raise RuntimeError("JWT_SIGNING_KEY harus berupa 64 digit heksadesimal") from exc
    if len(kunci) != 32:
        raise RuntimeError("JWT_SIGNING_KEY harus berupa 64 digit heksadesimal")
    return kunci


def token_access(sid, surel):
    kini = datetime.now(timezone.utc)
    akhir = kini + MASA_ACCESS
    isi = {"iss": "flowganic", "aud": "flowganic-mobile", "sub": surel,
           "sid": sid, "jti": uuid.uuid4().hex, "iat": kini, "nbf": kini, "exp": akhir}
    return jwt.encode(isi, kunci_jwt(), algorithm="HS256"), akhir.isoformat(timespec="seconds")


def pasangan_token(sid, surel, refresh, akhir_refresh):
    access, akhir_access = token_access(sid, surel)
    return {"accessToken": access, "refreshToken": refresh,
            "accessExpiresAt": akhir_access, "refreshExpiresAt": akhir_refresh,
            "pengguna": profil(surel)}


def sandi_cocok(sandi_hash, sandi):
    try:
        return PENGHASH_SANDI.verify(sandi_hash, sandi)
    except (argon2_errors.VerificationError, ValueError):
        return False


def buat_sesi(surel, sandi):
    if not isinstance(surel, str) or not isinstance(sandi, str):
        raise ValueError("Surel dan kata sandi wajib diisi")
    surel = surel.strip().lower()
    kunci_jwt()  # salah konfigurasi harus gagal sebelum menerbitkan sesi
    with koneksi() as db:
        akun = db.execute("SELECT sandi_hash FROM akun WHERE surel = ? AND aktif = 1", (surel,)).fetchone()
    # Hash dummy menjaga jalur verifikasi surel yang tidak ada tetap mahal.
    sandi_hash = akun["sandi_hash"] if akun else AKUN["demo@flowganic.id"][3]
    if not BATAS_VERIFIKASI.acquire(blocking=False):
        raise BlockingIOError("Terlalu banyak percobaan masuk. Coba lagi sebentar.")
    try:
        cocok = sandi_cocok(sandi_hash, sandi)
    finally:
        BATAS_VERIFIKASI.release()
    if not cocok or not akun:
        raise PermissionError("Surel atau kata sandi salah")
    sid = uuid.uuid4().hex
    refresh = secrets.token_urlsafe(48)
    akhir = (datetime.now(timezone.utc) + MASA_REFRESH).isoformat(timespec="seconds")
    with koneksi() as db:
        db.execute("DELETE FROM sesi_refresh WHERE kedaluwarsa <= ?", (datetime.now(timezone.utc).isoformat(timespec="seconds"),))
        db.execute("INSERT INTO sesi_refresh (id, surel, refresh_hash, kedaluwarsa) VALUES (?, ?, ?, ?)",
                   (sid, surel, hash_kunci(refresh), akhir))
    return pasangan_token(sid, surel, refresh, akhir)


def pengguna_dari_token(token):
    if not token:
        return None
    try:
        isi = jwt.decode(token, kunci_jwt(), algorithms=["HS256"],
                         audience="flowganic-mobile", issuer="flowganic",
                         options={"require": ["iss", "aud", "sub", "sid", "jti", "iat", "nbf", "exp"]})
    except (jwt.PyJWTError, RuntimeError):
        return None
    with koneksi() as db:
        baris = db.execute("SELECT surel, kedaluwarsa FROM sesi_refresh WHERE id = ? AND dicabut_pada IS NULL", (isi["sid"],)).fetchone()
    if not baris or baris["surel"] != isi["sub"] or datetime.fromisoformat(baris["kedaluwarsa"]) <= datetime.now(timezone.utc):
        return None
    return profil(baris["surel"])


def perbarui_sesi(refresh):
    if not isinstance(refresh, str) or not refresh:
        raise PermissionError("Sesi tidak berlaku. Silakan masuk kembali.")
    lama_hash = hash_kunci(refresh)
    baru = secrets.token_urlsafe(48)
    with koneksi() as db:
        db.execute("BEGIN IMMEDIATE")
        baris = db.execute("SELECT * FROM sesi_refresh WHERE refresh_hash = ?", (lama_hash,)).fetchone()
        if not baris:
            # Pemakaian ulang token yang baru saja diputar mencabut seluruh sesi.
            db.execute("UPDATE sesi_refresh SET dicabut_pada = ? WHERE sebelumnya_hash = ? AND dicabut_pada IS NULL",
                       (sekarang(), lama_hash))
        elif baris["dicabut_pada"] or datetime.fromisoformat(baris["kedaluwarsa"]) <= datetime.now(timezone.utc):
            raise PermissionError("Sesi tidak berlaku. Silakan masuk kembali.")
        else:
            db.execute("UPDATE sesi_refresh SET refresh_hash = ?, sebelumnya_hash = ? WHERE id = ?",
                       (hash_kunci(baru), lama_hash, baris["id"]))
    if not baris:
        raise PermissionError("Sesi tidak berlaku. Silakan masuk kembali.")
    if not profil(baris["surel"]):
        raise PermissionError("Sesi tidak berlaku. Silakan masuk kembali.")
    return pasangan_token(baris["id"], baris["surel"], baru, baris["kedaluwarsa"])


def cabut_sesi(refresh):
    if not isinstance(refresh, str) or not refresh:
        raise PermissionError("Sesi tidak berlaku. Silakan masuk kembali.")
    with koneksi() as db:
        hasil = db.execute("UPDATE sesi_refresh SET dicabut_pada = ? WHERE refresh_hash = ? AND dicabut_pada IS NULL",
                           (sekarang(), hash_kunci(refresh)))
    if hasil.rowcount == 0:
        raise PermissionError("Sesi tidak berlaku. Silakan masuk kembali.")


# --- Konteks Identitas dan Wilayah -------------------------------------------

def semua_wilayah():
    with koneksi() as db:
        baris = db.execute("SELECT * FROM wilayah ORDER BY nama").fetchall()
    return {
        "wilayah": [
            {"id": r["id"], "nama": r["nama"], "kecamatan": r["kecamatan"],
             "kota": "Kota Bandung", "pilot": bool(r["pilot"])}
            for r in baris
        ],
        "sumber": "data_contoh",
    }


def daftar_pengolah(wilayah_id=None, jenis=None):
    if jenis and jenis not in JENIS_SAMPAH:
        raise ValueError(f"jenis harus salah satu dari {', '.join(JENIS_SAMPAH)}")
    # Saringan menentukan pengolah mana yang masuk daftar, lalu cakupan
    # layanannya ditampilkan utuh agar tidak terbaca lebih sempit dari aslinya.
    syarat, nilai = [], []
    if wilayah_id:
        syarat.append("wilayah_id = ?")
        nilai.append(wilayah_id)
    if jenis:
        syarat.append("jenis = ?")
        nilai.append(jenis)
    pilih = "SELECT DISTINCT pengolah_id FROM layanan"
    if syarat:
        pilih += " WHERE " + " AND ".join(syarat)
    with koneksi() as db:
        terpilih = [r["pengolah_id"] for r in db.execute(pilih, nilai)]
        if not terpilih:
            return {"pengolah": [], "sumber": "data_contoh"}
        tanya = ",".join("?" * len(terpilih))
        baris = db.execute(
            "SELECT p.id, p.nama, p.kapasitas_kg, l.wilayah_id, l.jenis FROM pengolah p"
            f" JOIN layanan l ON l.pengolah_id = p.id WHERE p.id IN ({tanya})"
            " ORDER BY p.nama", terpilih,
        ).fetchall()
    terkumpul = {}
    for r in baris:
        p = terkumpul.setdefault(r["id"], {
            "id": r["id"], "nama": r["nama"], "kapasitas_kg_per_hari": r["kapasitas_kg"],
            "melayani_wilayah": [], "menerima_jenis": [],
        })
        if r["wilayah_id"] not in p["melayani_wilayah"]:
            p["melayani_wilayah"].append(r["wilayah_id"])
        if r["jenis"] not in p["menerima_jenis"]:
            p["menerima_jenis"].append(r["jenis"])
    return {"pengolah": list(terkumpul.values()), "sumber": "data_contoh"}


# --- Konteks inti: Koordinasi Distribusi Sampah -------------------------------

def muatan(db, pengolah_id, jadwal):
    baris = db.execute(
        "SELECT COALESCE(SUM(COALESCE(volume_kg, perkiraan_kg)), 0) AS kg FROM permintaan"
        " WHERE pengolah_id = ? AND jadwal = ? AND status IN ('dijadwalkan', 'selesai')",
        (pengolah_id, jadwal),
    ).fetchone()
    return baris["kg"]


def cocokkan(db, wilayah_id, jenis, perkiraan_kg, jadwal, kecuali=()):
    """Pilih pengolah yang melayani wilayah dan jenis itu, yang sisa kapasitas
    hariannya masih cukup. Sisa terbesar menang agar beban menyebar."""
    calon = db.execute(
        "SELECT p.id, p.kapasitas_kg FROM pengolah p JOIN layanan l ON l.pengolah_id = p.id"
        " WHERE l.wilayah_id = ? AND l.jenis = ? ORDER BY p.id",
        (wilayah_id, jenis),
    ).fetchall()
    terbaik, sisa_terbaik = None, -1
    for c in calon:
        if c["id"] in kecuali:
            continue
        sisa = c["kapasitas_kg"] - muatan(db, c["id"], jadwal)
        if sisa >= perkiraan_kg and sisa > sisa_terbaik:
            terbaik, sisa_terbaik = c["id"], sisa
    return terbaik


def bentuk(r):
    return {
        "id": r["id"],
        "penghasil_ref": r["penghasil_ref"],
        "wilayah_id": r["wilayah_id"],
        "jenis": r["jenis"],
        "perkiraan_kg": r["perkiraan_kg"],
        "jadwal": r["jadwal"],
        "status": r["status"],
        "pengolah_id": r["pengolah_id"],
        "volume_kg": r["volume_kg"],
        "dibuat_pada": r["dibuat_pada"],
        "diperbarui_pada": r["diperbarui_pada"],
    }


def periksa_pengajuan(penghasil_ref, wilayah_id, jenis, perkiraan_kg, jadwal):
    if not isinstance(penghasil_ref, str) or not re.fullmatch(r"[a-z0-9-]{3,40}", penghasil_ref or ""):
        raise ValueError("penghasil_ref wajib berupa kode anonim a-z, 0-9, dan tanda hubung")
    if jenis not in JENIS_SAMPAH:
        raise ValueError(f"jenis harus salah satu dari {', '.join(JENIS_SAMPAH)}")
    if type(perkiraan_kg) is not int or perkiraan_kg <= 0 or perkiraan_kg > 1000:
        raise ValueError("perkiraan_kg harus bilangan bulat antara 1 dan 1000")
    try:
        tanggal = date.fromisoformat(jadwal)
    except (TypeError, ValueError):
        raise ValueError("jadwal harus tanggal berformat YYYY-MM-DD")
    if tanggal < datetime.now(ZONA).date():
        raise ValueError("jadwal tidak boleh tanggal yang sudah lewat")


def ajukan_permintaan(penghasil_ref, wilayah_id, jenis, perkiraan_kg, jadwal):
    periksa_pengajuan(penghasil_ref, wilayah_id, jenis, perkiraan_kg, jadwal)
    with koneksi() as db:
        if not db.execute("SELECT 1 FROM wilayah WHERE id = ?", (wilayah_id,)).fetchone():
            raise LookupError("Wilayah tidak ditemukan")
        # Aturan Tugas 1: pengiriman ulang tidak menggandakan permintaan.
        ada = db.execute(
            "SELECT * FROM permintaan WHERE penghasil_ref = ? AND wilayah_id = ?"
            " AND jenis = ? AND jadwal = ? AND status IN ('diajukan', 'dijadwalkan')",
            (penghasil_ref, wilayah_id, jenis, jadwal),
        ).fetchone()
        if ada:
            hasil = bentuk(ada)
            hasil["duplikat"] = True
            return hasil

        pengolah_id = cocokkan(db, wilayah_id, jenis, perkiraan_kg, jadwal)
        waktu = sekarang()
        baru = (
            uuid.uuid4().hex[:12], penghasil_ref, wilayah_id, jenis, perkiraan_kg, jadwal,
            "dijadwalkan" if pengolah_id else "diajukan", pengolah_id, None, waktu, waktu,
        )
        db.execute("INSERT INTO permintaan VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", baru)
        r = db.execute("SELECT * FROM permintaan WHERE id = ?", (baru[0],)).fetchone()
    hasil = bentuk(r)
    hasil["duplikat"] = False
    return hasil


def ambil_permintaan(permintaan_id):
    with koneksi() as db:
        r = db.execute("SELECT * FROM permintaan WHERE id = ?", (permintaan_id,)).fetchone()
    if not r:
        raise LookupError("Permintaan tidak ditemukan")
    return bentuk(r)


def daftar_permintaan(pengolah_id=None, penghasil_ref=None, status=None):
    """Daftar permintaan milik satu pengolah (layar Tugas petugas) atau satu
    penghasil (Aktivitas warga dan kafe). Salah satu saringan wajib diisi agar
    seluruh isi tabel tidak pernah terbaca sekaligus."""
    if not pengolah_id and not penghasil_ref:
        raise ValueError("Isi pengolah_id atau penghasil_ref")
    if status and status not in ("diajukan", "dijadwalkan", "ditolak", "selesai"):
        raise ValueError("status harus diajukan, dijadwalkan, ditolak, atau selesai")
    syarat, nilai = [], []
    for kolom, isi in (("pengolah_id", pengolah_id), ("penghasil_ref", penghasil_ref), ("status", status)):
        if isi:
            syarat.append(f"{kolom} = ?")
            nilai.append(isi)
    with koneksi() as db:
        baris = db.execute(
            "SELECT * FROM permintaan WHERE " + " AND ".join(syarat)
            + " ORDER BY jadwal DESC, dibuat_pada DESC LIMIT 100", nilai,
        ).fetchall()
    return {"permintaan": [bentuk(r) for r in baris]}


def perbarui_permintaan(permintaan_id, aksi, volume_kg=None):
    if aksi not in ("terima", "tolak", "selesai"):
        raise ValueError("aksi harus terima, tolak, atau selesai")
    with koneksi() as db:
        r = db.execute("SELECT * FROM permintaan WHERE id = ?", (permintaan_id,)).fetchone()
        if not r:
            raise LookupError("Permintaan tidak ditemukan")
        if r["status"] not in STATUS_TERBUKA:
            raise ValueError(f"Permintaan sudah {r['status']} dan tidak dapat diubah lagi")

        if aksi == "terima":
            if not r["pengolah_id"]:
                raise ValueError("Belum ada pengolah yang dicocokkan untuk permintaan ini")
            status, pengolah_id, volume = "dijadwalkan", r["pengolah_id"], None
        elif aksi == "tolak":
            # Pengolah menolak: coba cocokkan ke pengolah lain sebelum menyerah.
            lain = cocokkan(db, r["wilayah_id"], r["jenis"], r["perkiraan_kg"],
                            r["jadwal"], kecuali=(r["pengolah_id"],) if r["pengolah_id"] else ())
            status = "dijadwalkan" if lain else "ditolak"
            pengolah_id, volume = lain, None
        else:
            if type(volume_kg) is not int or volume_kg <= 0 or volume_kg > 1000:
                raise ValueError("volume_kg harus bilangan bulat antara 1 dan 1000")
            if not r["pengolah_id"]:
                raise ValueError("Permintaan belum dijadwalkan ke pengolah mana pun")
            status, pengolah_id, volume = "selesai", r["pengolah_id"], volume_kg

        db.execute(
            "UPDATE permintaan SET status = ?, pengolah_id = ?, volume_kg = ?, diperbarui_pada = ?"
            " WHERE id = ?",
            (status, pengolah_id, volume, sekarang(), permintaan_id),
        )
        hasil = db.execute("SELECT * FROM permintaan WHERE id = ?", (permintaan_id,)).fetchone()
    return bentuk(hasil)


# --- Konteks Analitik dan Pelaporan ------------------------------------------

def rekap(wilayah_id=None, jenis=None, dari=None, sampai=None):
    """Rekap agregat dan anonim. Tidak pernah memuat penghasil_ref maupun id
    permintaan, sesuai batasan berbagi data pada Tugas 1."""
    if jenis and jenis not in JENIS_SAMPAH:
        raise ValueError(f"jenis harus salah satu dari {', '.join(JENIS_SAMPAH)}")
    for nama, nilai in (("dari", dari), ("sampai", sampai)):
        if nilai:
            try:
                date.fromisoformat(nilai)
            except ValueError:
                raise ValueError(f"{nama} harus tanggal berformat YYYY-MM-DD")
    syarat, nilai = [], []
    for kolom, isi in (("wilayah_id", wilayah_id), ("jenis", jenis)):
        if isi:
            syarat.append(f"{kolom} = ?")
            nilai.append(isi)
    if dari:
        syarat.append("jadwal >= ?")
        nilai.append(dari)
    if sampai:
        syarat.append("jadwal <= ?")
        nilai.append(sampai)
    where = (" WHERE " + " AND ".join(syarat)) if syarat else ""
    with koneksi() as db:
        baris = db.execute(
            "SELECT jenis, status, COUNT(*) AS jumlah,"
            " COALESCE(SUM(volume_kg), 0) AS terkelola_kg,"
            " COALESCE(SUM(perkiraan_kg), 0) AS diajukan_kg"
            f" FROM permintaan{where} GROUP BY jenis, status", nilai,
        ).fetchall()
    per_jenis, total = {}, {"permintaan": 0, "selesai": 0, "terkelola_kg": 0, "diajukan_kg": 0}
    for r in baris:
        j = per_jenis.setdefault(r["jenis"], {"permintaan": 0, "selesai": 0, "terkelola_kg": 0})
        j["permintaan"] += r["jumlah"]
        j["terkelola_kg"] += r["terkelola_kg"]
        total["permintaan"] += r["jumlah"]
        total["diajukan_kg"] += r["diajukan_kg"]
        total["terkelola_kg"] += r["terkelola_kg"]
        if r["status"] == "selesai":
            j["selesai"] += r["jumlah"]
            total["selesai"] += r["jumlah"]
    return {
        "saringan": {"wilayah_id": wilayah_id, "jenis": jenis, "dari": dari, "sampai": sampai},
        "total": total,
        "per_jenis": per_jenis,
        "sumber": "agregat_anonim",
    }


INDEKS = {
    "layanan": "flowganic",
    "pesan": "FlowGanic API. Aplikasi memakai sesi Bearer; mitra memakai X-API-Key.",
    "dokumentasi": "/api/docs/",
    "openapi": "/api/openapi.yaml",
    "endpoint": [
        "GET /api/health",
        "POST /api/auth/login",
        "POST /api/auth/refresh",
        "GET /api/auth/me",
        "POST /api/auth/logout",
        "GET /api/wilayah",
        "GET /api/pengolah",
        "GET /api/rekap",
        "POST /api/permintaan",
        "GET /api/permintaan?pengolah_id=|penghasil_ref=",
        "GET /api/permintaan/{id}",
        "PATCH /api/permintaan/{id}",
    ],
}
TIDAK_DITEMUKAN = {"galat": "Endpoint tidak ditemukan", "dokumentasi": "/api/docs/"}


def jalur(path):
    """Samakan /api/health/ dengan /api/health."""
    return path.rstrip("/") or "/"


# --- Kunci API per kelompok mitra --------------------------------------------
# Satu kunci per kelompok. Yang disimpan hanya hash SHA-256-nya, sehingga isi
# database yang bocor tidak bisa dipakai memanggil API. Mencabut satu kelompok
# berlaku seketika tanpa restart dan tanpa memengaruhi kelompok lain.

def hash_kunci(kunci):
    return hashlib.sha256(kunci.encode()).hexdigest()


def nama_kelompok(kelompok):
    kelompok = (kelompok or "").strip().lower()
    if not re.fullmatch(r"[a-z0-9-]{2,40}", kelompok):
        raise ValueError("Nama kelompok hanya huruf kecil, angka, dan tanda hubung (2-40 karakter)")
    return kelompok


def buat_kunci(kelompok):
    """Terbitkan kunci baru. Bila kelompok sudah punya kunci, kunci lama langsung tidak berlaku."""
    kelompok = nama_kelompok(kelompok)
    kunci = secrets.token_hex(24)
    with koneksi() as db:
        db.execute(
            "INSERT INTO kunci_mitra (kelompok, hash, aktif, dibuat_pada) VALUES (?, ?, 1, ?)"
            " ON CONFLICT(kelompok) DO UPDATE SET hash = excluded.hash, aktif = 1,"
            " dibuat_pada = excluded.dibuat_pada, dicabut_pada = NULL, terakhir_dipakai = NULL",
            (kelompok, hash_kunci(kunci), sekarang()),
        )
    return kunci


def cabut_kunci(kelompok):
    kelompok = nama_kelompok(kelompok)
    with koneksi() as db:
        ubah = db.execute(
            "UPDATE kunci_mitra SET aktif = 0, dicabut_pada = ? WHERE kelompok = ? AND aktif = 1",
            (sekarang(), kelompok),
        ).rowcount
    if not ubah:
        raise LookupError(f"Kelompok {kelompok} tidak punya kunci aktif")


def daftar_kunci():
    with koneksi() as db:
        baris = db.execute(
            "SELECT kelompok, aktif, dibuat_pada, dicabut_pada, terakhir_dipakai"
            " FROM kunci_mitra ORDER BY kelompok"
        ).fetchall()
    return [dict(b) for b in baris]


def kelompok_dari_kunci(kunci):
    if not kunci:
        return None
    with koneksi() as db:
        b = db.execute(
            "SELECT kelompok FROM kunci_mitra WHERE hash = ? AND aktif = 1", (hash_kunci(kunci),)
        ).fetchone()
        if b:
            db.execute("UPDATE kunci_mitra SET terakhir_dipakai = ? WHERE kelompok = ?",
                       (sekarang(), b["kelompok"]))
    return b["kelompok"] if b else None


class Api(BaseHTTPRequestHandler):
    def periksa(self, path, metode):
        """Autentikasi lalu otorisasi. Mengirim 401/403 sendiri dan mengembalikan
        False bila request harus berhenti di sini."""
        self.aktor = None
        if path in TANPA_KUNCI:
            return True
        otorisasi = self.headers.get("Authorization", "")
        if otorisasi.startswith("Bearer "):
            self.aktor = pengguna_dari_token(otorisasi[7:])
            if self.aktor:
                return True
            self.kirim(401, {"galat": "Sesi tidak berlaku. Silakan masuk kembali."})
            return False
        if path == "/api/auth/me":
            self.kirim(401, {"galat": "Sesi tidak berlaku. Silakan masuk kembali."})
            return False
        kunci = self.headers.get("X-API-Key", "")
        if API_KEY and hmac.compare_digest(kunci, API_KEY):
            return True  # kunci pemilik untuk operasi internal/tes, bukan aplikasi mobile
        if kelompok_dari_kunci(kunci):
            if metode == "GET" and path in JALUR_MITRA:
                return True
            self.kirim(403, {"galat": "Kunci mitra hanya boleh membaca /wilayah, /pengolah, dan /rekap"})
            return False
        if not API_KEY and os.environ.get("ALLOW_UNAUTHENTICATED_DEV") == "1":
            return True  # hanya mode pengembangan lokal yang diaktifkan eksplisit
        if not API_KEY:
            self.kirim(503, {"galat": "API_KEY server belum dikonfigurasi"})
            return False
        self.kirim(401, {"galat": "API key tidak valid atau belum disertakan"})
        return False

    def lintas_asal(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, PATCH, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, X-API-Key, Authorization")
        self.send_header("Access-Control-Max-Age", "86400")

    def kirim(self, kode, isi):
        data = json.dumps(isi, ensure_ascii=False).encode()
        self.send_response(kode)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.lintas_asal()
        self.end_headers()
        self.wfile.write(data)

    def badan(self):
        panjang = int(self.headers.get("Content-Length", "0"))
        if panjang <= 0 or panjang > 65536:
            raise ValueError("Ukuran request tidak valid")
        isi = json.loads(self.rfile.read(panjang))
        if not isinstance(isi, dict):
            raise ValueError("Badan request harus objek JSON")
        return isi

    def do_OPTIONS(self):
        self.send_response(204)
        self.lintas_asal()
        self.send_header("Content-Length", "0")
        self.end_headers()

    def do_GET(self):
        url = urlparse(self.path)
        url = url._replace(path=jalur(url.path))
        q = parse_qs(url.query)
        satu = lambda nama: q.get(nama, [None])[0]
        if not self.periksa(url.path, "GET"):
            return
        try:
            if url.path == "/api":
                return self.kirim(200, INDEKS)
            if url.path == "/api/health":
                return self.kirim(200, {"layanan": "flowganic", "status": "ok"})
            if url.path == "/api/auth/me":
                return self.kirim(200, {"pengguna": self.aktor})
            if url.path == "/api/wilayah":
                return self.kirim(200, semua_wilayah())
            if url.path == "/api/pengolah":
                return self.kirim(200, daftar_pengolah(satu("wilayah_id"), satu("jenis")))
            if url.path == "/api/permintaan":
                if self.aktor:
                    peran = self.aktor["peran"]
                    if peran == "koordinator":
                        return self.kirim(403, {"galat": "Koordinator hanya dapat membaca rekap agregat"})
                    kolom = "pengolah_id" if peran == "petugas" else "penghasil_ref"
                    milik = self.aktor["pengolahId" if peran == "petugas" else "penghasilRef"]
                    lawan = "penghasil_ref" if peran == "petugas" else "pengolah_id"
                    if satu(lawan) or (satu(kolom) and satu(kolom) != milik):
                        return self.kirim(403, {"galat": "Tidak boleh membaca permintaan pihak lain"})
                    return self.kirim(200, daftar_permintaan(
                        pengolah_id=milik if peran == "petugas" else None,
                        penghasil_ref=milik if peran != "petugas" else None,
                        status=satu("status")))
                return self.kirim(200, daftar_permintaan(
                    satu("pengolah_id"), satu("penghasil_ref"), satu("status")))
            if url.path == "/api/rekap":
                if self.aktor and self.aktor["peran"] == "koordinator":
                    milik = self.aktor["wilayahId"]
                    if satu("wilayah_id") and satu("wilayah_id") != milik:
                        return self.kirim(403, {"galat": "Koordinator hanya dapat membaca wilayahnya"})
                    return self.kirim(200, rekap(milik, satu("jenis"), satu("dari"), satu("sampai")))
                return self.kirim(200, rekap(satu("wilayah_id"), satu("jenis"),
                                             satu("dari"), satu("sampai")))
            cocok = re.fullmatch(r"/api/permintaan/([A-Za-z0-9-]{1,40})", url.path)
            if cocok:
                permintaan = ambil_permintaan(cocok.group(1))
                if self.aktor and not self.boleh_melihat(permintaan):
                    return self.kirim(403, {"galat": "Tidak boleh membaca permintaan pihak lain"})
                return self.kirim(200, permintaan)
        except ValueError as exc:
            return self.kirim(400, {"galat": str(exc)})
        except LookupError as exc:
            return self.kirim(404, {"galat": str(exc)})
        self.kirim(404, TIDAK_DITEMUKAN)

    def do_POST(self):
        url = urlparse(self.path)
        url = url._replace(path=jalur(url.path))
        if not self.periksa(url.path, "POST"):
            return
        if url.path == "/api/auth/login":
            try:
                isi = self.badan()
                return self.kirim(200, buat_sesi(isi.get("surel"), isi.get("sandi")))
            except BlockingIOError as exc:
                return self.kirim(429, {"galat": str(exc)})
            except RuntimeError as exc:
                return self.kirim(503, {"galat": str(exc)})
            except PermissionError as exc:
                return self.kirim(401, {"galat": str(exc)})
            except (ValueError, TypeError, UnicodeError) as exc:
                return self.kirim(400, {"galat": str(exc)})
        if url.path in ("/api/auth/refresh", "/api/auth/logout"):
            try:
                isi = self.badan()
                if url.path == "/api/auth/refresh":
                    return self.kirim(200, perbarui_sesi(isi.get("refreshToken")))
                cabut_sesi(isi.get("refreshToken"))
                return self.kirim(200, {"pesan": "Sesi diakhiri"})
            except PermissionError as exc:
                return self.kirim(401, {"galat": str(exc)})
            except (ValueError, TypeError, UnicodeError) as exc:
                return self.kirim(400, {"galat": str(exc)})
        if url.path != "/api/permintaan":
            return self.kirim(404, TIDAK_DITEMUKAN)
        if self.aktor and self.aktor["peran"] not in ("warga", "kafe"):
            return self.kirim(403, {"galat": "Hanya penghasil yang dapat mengajukan permintaan"})
        try:
            isi = self.badan()
            if self.aktor and isi.get("penghasil_ref") != self.aktor["penghasilRef"]:
                return self.kirim(403, {"galat": "Tidak boleh mengajukan atas nama penghasil lain"})
            hasil = ajukan_permintaan(
                isi.get("penghasil_ref"), isi.get("wilayah_id"), isi.get("jenis"),
                isi.get("perkiraan_kg"), isi.get("jadwal"),
            )
            return self.kirim(200 if hasil["duplikat"] else 201, hasil)
        except LookupError as exc:
            return self.kirim(404, {"galat": str(exc)})
        except (ValueError, TypeError, UnicodeError) as exc:
            return self.kirim(400, {"galat": str(exc)})

    def do_PATCH(self):
        url = urlparse(self.path)
        url = url._replace(path=jalur(url.path))
        if not self.periksa(url.path, "PATCH"):
            return
        cocok = re.fullmatch(r"/api/permintaan/([A-Za-z0-9-]{1,40})", url.path)
        if not cocok:
            return self.kirim(404, TIDAK_DITEMUKAN)
        try:
            if self.aktor:
                if self.aktor["peran"] != "petugas":
                    return self.kirim(403, {"galat": "Hanya petugas pengolah yang dapat memperbarui permintaan"})
                permintaan = ambil_permintaan(cocok.group(1))
                if permintaan["pengolah_id"] != self.aktor["pengolahId"]:
                    return self.kirim(403, {"galat": "Permintaan bukan tugas fasilitas ini"})
            isi = self.badan()
            return self.kirim(200, perbarui_permintaan(
                cocok.group(1), isi.get("aksi"), isi.get("volume_kg")))
        except LookupError as exc:
            return self.kirim(404, {"galat": str(exc)})
        except (ValueError, TypeError, UnicodeError) as exc:
            return self.kirim(400, {"galat": str(exc)})

    def boleh_melihat(self, permintaan):
        if self.aktor["peran"] == "petugas":
            return permintaan["pengolah_id"] == self.aktor["pengolahId"]
        if self.aktor["peran"] in ("warga", "kafe"):
            return permintaan["penghasil_ref"] == self.aktor["penghasilRef"]
        return False


PANDUAN_KUNCI = """Kelola kunci API kelompok mitra:
  python app.py kunci buat <kelompok>    terbitkan atau ganti kunci
  python app.py kunci cabut <kelompok>   cabut seketika
  python app.py kunci daftar             lihat status semua kunci"""


def cli_kunci(argumen):
    siapkan_data()
    perintah = argumen[0] if argumen else ""
    try:
        if perintah == "buat" and len(argumen) == 2:
            kunci = buat_kunci(argumen[1])
            print(f"Kunci untuk {nama_kelompok(argumen[1])} (hanya ditampilkan sekali):")
            print(kunci)
        elif perintah == "cabut" and len(argumen) == 2:
            cabut_kunci(argumen[1])
            print(f"Kunci {nama_kelompok(argumen[1])} dicabut. Panggilan berikutnya dijawab 401.")
        elif perintah == "daftar":
            for k in daftar_kunci() or [{"kelompok": "(belum ada kunci mitra)"}]:
                status = "aktif" if k.get("aktif") else ("dicabut" if "aktif" in k else "")
                print(k["kelompok"], status, "dibuat", k.get("dibuat_pada"),
                      "terakhir dipakai", k.get("terakhir_dipakai") or "-")
        else:
            print(PANDUAN_KUNCI)
            return 2
    except (ValueError, LookupError) as exc:
        print(f"Gagal: {exc}")
        return 1
    return 0


if __name__ == "__main__":
    if sys.argv[1:2] == ["kunci"]:
        sys.exit(cli_kunci(sys.argv[2:]))
    siapkan_data()
    ThreadingHTTPServer(("0.0.0.0", 8000), Api).serve_forever()
