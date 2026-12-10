# FlowGanic Mobile

Aplikasi React Native (Expo) untuk II3140 PWAM. Mengonsumsi microservice FlowGanic, platform koordinasi distribusi sampah Kota Bandung, yang berjalan di STB dan dapat diakses publik di `https://kononkatanya.stei.fun/api`.

**Dokumentasi lengkapnya ada pada bagian PWAM di [`../README.md`](../README.md)** — kerangka aplikasi, diagram navigasi, daftar layar beserta endpoint yang dipanggilnya, aturan validasi login, fungsi `ApiService`, pendekatan mobile first, dan delapan tangkapan layar. Dokumen itu digabung menjadi satu berkas karena pengumpulan hanya meminta satu PDF.

## Menjalankan cepat

Syarat: Node.js 22 dan npm.

```sh
cd mobile
npm install
cp .env.example .env     # isi kunci Veriqu dan Avela; API FlowGanic memakai sesi login
npx expo start
```

Tekan `w` untuk peramban, `a` untuk emulator Android, atau pindai kode QR dengan Expo Go pada perangkat sungguhan.

Empat akun demo tersedia di layar Masuk. Ketuk satu akun untuk mengisi surel dan kata sandi `flowganic24` secara otomatis. Server memverifikasi hash Argon2id di SQLite; access JWT berlaku 15 menit dan refresh session tujuh hari. Lihat [panduan sesi dan deployment](../docs/perubahan-login-session.md).

## Integrasi mitra

| Mitra | Endpoint yang dipakai | Di aplikasi |
| --- | --- | --- |
| [Veriqu](https://veriqu.stei.fun/api/docs) | `GET /cafes`, `GET /cafes/{id}` | Jelajah → Kafe sekitar. Kafe dijadikan penghasil sampah organik (ampas kopi): tombol "Ajukan penjemputan organik" mengisi form Ajukan atas nama kafe (`penghasil_ref = kafe-<id>`) |
| [Avela](https://avela.stei.fun/api/docs) | `GET /areas`, `/areas/{id}/advisory`, `/guidance`, `/facilities` | Kartu "Kualitas udara" di Beranda dan layar Kualitas udara: PM2.5, grafik 24 titik, panduan kesehatan, fasilitas kesehatan. Dipakai untuk edukasi agar sampah tidak dibakar |

Avela belum mengirim header CORS, sehingga di **versi web** permintaannya diblokir peramban (aplikasi menampilkan pesan yang menjelaskan ini). Di Expo Go / build Android-iOS tidak ada pembatasan CORS dan datanya tampil normal.

## Usability heuristics (Nielsen)

| Heuristik | Penerapan |
| --- | --- |
| 1. Status sistem terlihat | Linimasa status di detail, kerangka saat memuat, "Diperbarui … lalu", tarik untuk memuat ulang |
| 2. Sesuai dunia nyata | Jenis sampah dengan contoh benda, tanggal "Besok · Rabu, 9 Des", nama wilayah dan pengolah alih-alih kode |
| 3. Kendali dan kebebasan | Konfirmasi bisa dibatalkan, tombol kembali, pesan bisa ditutup |
| 4. Konsistensi | Satu peta status (warna, ikon, kata) di `tema.js` dipakai semua layar |
| 5. Pencegahan galat | Tanggal dipilih (tidak diketik), berat dijepit 1–1000, konfirmasi sebelum tolak/selesai |
| 6. Kenali, bukan ingat | Semua opsi tampil sebagai chip/kartu, ringkasan sebelum mengirim, riwayat permintaan |
| 7. Fleksibel dan efisien | Tombol berat cepat, isi akun demo sekali ketuk, lacak lewat kode |
| 8. Minimalis | Info teknis (base URL, API key) dipindah ke menu lipat di Profil |
| 9. Pulih dari galat | Pesan galat dalam bahasa biasa dengan tombol "Coba lagi" |
| 10. Bantuan | "Cara kerja FlowGanic" dan arti status di Profil, teks bantuan per isian |

## Struktur

| Path | Peran |
| --- | --- |
| `App.js` | Navigasi: stack untuk Masuk dan DetailPermintaan, tab untuk lima layar utama |
| `src/api/ApiService.js` | Satu-satunya tempat pemanggilan HTTP keluar |
| `src/api/konfigurasi.js` | Base URL, akun demo publik, kode penghasil |
| `src/konteks/SesiContext.js` | Status login dan penyimpanan sesi |
| `src/konteks/DataContext.js` | Wilayah dan pengolah dimuat sekali, plus daftar permintaan di perangkat |
| `src/layar/` | Tab: Beranda, Aktivitas, Ajukan, Jelajah, Profil. Stack: DetailPermintaan, Rekap, Kafe, Udara |
| `src/ui/` | Komponen pakai-ulang, tema putih-hijau, format tanggal, kategori PM2.5, titik ubah responsif |
| `docs/` | Tangkapan layar yang dipakai pada dokumentasi utama |
