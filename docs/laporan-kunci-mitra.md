# Bahan laporan: Autentikasi dan otorisasi kunci API per kelompok

Tempel bagian di bawah ke laporan, di bab keamanan atau autentikasi (BAB 3.3 "Aturan keamanan" pada `laporan-tugas2.md`). Ganti tabel atau kalimat yang sudah usang bila ada.

---

## Kunci API per kelompok mitra

FlowGanic membedakan dua jenis kunci yang dikirim lewat header `X-API-Key`. **Kunci pemilik** dipakai aplikasi FlowGanic sendiri dan membuka seluruh endpoint. **Kunci mitra** diterbitkan satu per kelompok yang memakai API kami, yaitu Veriqu dan Avela. Pemisahan ini dibuat agar setiap kelompok dapat dicabut aksesnya sendiri-sendiri tanpa mengganggu kelompok lain maupun aplikasi kami.

Tabel 1. Jenis kunci dan hak aksesnya

| Kunci | Pemegang | Hak akses | Tempat penyimpanan |
| --- | --- | --- | --- |
| Pemilik | Aplikasi FlowGanic | Semua endpoint | Berkas `.env` di STB |
| Mitra | Satu per kelompok (Veriqu, Avela) | `GET /wilayah`, `GET /pengolah`, `GET /rekap` | Tabel `kunci_mitra`, berupa hash SHA-256 |

### Autentikasi

Setiap request diperiksa di core service sebelum masuk ke logika domain. Kunci pertama-tama dibandingkan dengan kunci pemilik memakai `hmac.compare_digest`, yang waktunya konstan, sehingga isi kunci tidak dapat ditebak dari selisih waktu respons. Bila tidak cocok, kunci di-hash dengan SHA-256 dan dicari di tabel `kunci_mitra` yang berstatus aktif. Kunci yang tidak dikenal atau sudah dicabut dijawab `401`.

Database hanya menyimpan hash, tidak pernah kunci aslinya. Jadi kalau berkas database bocor, isinya tidak bisa dipakai untuk memanggil API. Kunci asli hanya ditampilkan satu kali saat diterbitkan, lalu diserahkan ke kelompok mitra lewat pesan pribadi.

### Otorisasi

Kunci mitra hanya boleh membaca tiga endpoint: data rujukan wilayah, data pengolah, dan rekap agregat yang anonim. Endpoint yang menyangkut warga, yaitu mengajukan, melihat, dan mengubah permintaan, menjawab `403` bila dipanggil dengan kunci mitra. Batasan ini menjalankan prinsip privasi dari Tugas 1: akun, alamat, dan riwayat permintaan warga tidak pernah dibuka ke kelompok lain.

Tabel 2. Jawaban layanan menurut kunci

| Kondisi | Kode |
| --- | --- |
| Tanpa kunci, kunci salah, atau kunci sudah dicabut | `401` |
| Kunci mitra memanggil endpoint selain `/wilayah`, `/pengolah`, `/rekap` | `403` |
| Kunci mitra memanggil endpoint yang diizinkan | `200` |
| Melewati 5 request per detik per pengguna (burst 20) | `429` |

### Penerbitan dan pencabutan

Kunci dikelola dari dalam kontainer. Perubahan berlaku seketika tanpa me-restart layanan, karena status kunci dibaca dari database di setiap request.

```sh
docker exec flowganic-core-service-1 python app.py kunci buat veriqu
docker exec flowganic-core-service-1 python app.py kunci cabut veriqu
docker exec flowganic-core-service-1 python app.py kunci daftar
```

Menerbitkan ulang kunci untuk kelompok yang sama langsung mematikan kunci lamanya; ini dipakai untuk rotasi bila kunci bocor. Perintah `daftar` menampilkan status setiap kunci beserta waktu terakhir dipakai, sehingga kami bisa melihat kelompok mana yang benar-benar memanggil API.

### Pengujian

Perilaku ini dikunci oleh tes `test_kunci_mitra_per_kelompok` di `core-service/test_app.py`. Kasus yang diuji:

- kunci mitra dapat membaca tiga endpoint yang diizinkan;
- kunci mitra ditolak `403` saat membuka atau membuat permintaan;
- setelah kunci Veriqu dicabut, kunci itu dijawab `401`, sementara kunci Avela dan kunci pemilik tetap `200`;
- kunci baru hasil terbit ulang berlaku, dan kunci lama tetap ditolak;
- database hanya berisi hash, bukan kunci asli.

Uji yang sama dijalankan di kontainer Docker dan memberi hasil berikut.

Tabel 3. Hasil uji kunci mitra di kontainer

| Langkah | Hasil |
| --- | --- |
| Kunci Veriqu ke `/rekap` | `200` |
| Kunci Avela ke `/wilayah` | `200` |
| Kunci Veriqu ke `/permintaan/{id}` | `403` |
| Kunci Veriqu dicabut, lalu dipakai lagi | `401` |
| Kunci Avela setelah Veriqu dicabut | `200` |
| Kunci pemilik setelah Veriqu dicabut | `200` |

Seluruh tes backend (18 tes) lulus.
