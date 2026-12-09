# Bahan laporan: Empat peran pengguna

Tempel ke laporan pada bagian kebutuhan pengguna, navigasi, dan layar (BAB 2 "Navigasi dan Layar" serta BAB 3 "Login dan Autentikasi" pada `laporan-tugas2.md`). Bagian akhir berisi ringkasan perubahan untuk catatan revisi.

---

## Pengguna sasaran dan perannya

Pada versi sebelumnya, aplikasi hanya punya satu sudut pandang, yaitu warga. Tombol untuk pengolah ("Sampah sudah diterima", "Tolak penugasan") ikut tampil kepada siapa pun yang membuka permintaan. Padahal FlowGanic menghubungkan pihak-pihak dengan kebutuhan berbeda, jadi aplikasi kini membedakan empat peran. Setiap peran mendapat akun, beranda, bilah tab, dan tindakan sendiri.

Tabel 1. Peran pengguna dan kebutuhannya

| Peran | Mewakili | Kebutuhan utama | Yang tidak boleh dilakukan |
| --- | --- | --- | --- |
| Warga | Rumah tangga di wilayah pilot, kode anonim `rt03-rumah-12` | Mengajukan penjemputan dengan cepat, memantau status, melihat dampak di RW | Mengonfirmasi atau menolak penjemputan |
| Pengelola kafe | Kafe dari direktori Veriqu, contoh Bright Cafe di Jalan H ITB | Menjemputkan ampas kopi dan sisa makanan secara rutin, melihat jumlah organik kafe yang terkelola | Mengajukan atas nama pihak lain; mengonfirmasi penjemputan |
| Petugas pengolah | Fasilitas pengolah, contoh Rumah Maggot BSF Lebak Siliwangi | Mengetahui apa yang harus dijemput dan kapan, menjaga kapasitas harian, mencatat berat sebenarnya | Mengubah permintaan milik fasilitas lain |
| Koordinator RW | Pengurus RW 05 Lebak Siliwangi (mewakili juga kebutuhan DLH) | Memantau jumlah sampah terkelola di wilayahnya, porsi per jenis, dan cukup tidaknya kapasitas pengolah | Melihat permintaan atau kode penghasil per rumah tangga; mengajukan atau mengonfirmasi penjemputan |

## User story

Tabel 2. User story per peran

| Kode | User story | Kriteria penerimaan | Layar |
| --- | --- | --- | --- |
| US-W1 | Sebagai warga, saya ingin mengajukan penjemputan dalam satu layar agar tidak perlu menelepon pengolah. | Jenis, berat, tanggal, dan wilayah terisi bawaan yang masuk akal; setelah dikirim, status dan pengolah langsung terlihat. | Ajukan, Detail |
| US-W2 | Sebagai warga, saya ingin melihat status permintaan saya. | Permintaan berjalan dan riwayat dipisah; daftar tetap ada walau berganti perangkat. | Aktivitas |
| US-K1 | Sebagai pengelola kafe, saya ingin ampas kopi kafe saya dijemput rutin tanpa mendaftarkan ulang data kafe. | Kafe diambil dari direktori Veriqu; pengajuan selalu atas nama kafe dengan jenis Organik sebagai bawaan. | Ajukan, Beranda |
| US-K2 | Sebagai pengelola kafe, saya ingin tahu berapa organik kafe saya yang sudah terolah. | Beranda menampilkan total kg yang dikonfirmasi pengolah, jumlah permintaan, dan jumlah yang selesai. | Beranda |
| US-P1 | Sebagai petugas pengolah, saya ingin melihat daftar penjemputan untuk fasilitas saya. | Tab Tugas memisah "Perlu dijemput" dan "Selesai", menandai yang terlambat, dan menyebut asal (rumah tangga atau kafe). | Tugas |
| US-P2 | Sebagai petugas, saya ingin tahu sisa kapasitas hari ini. | Kartu kapasitas menampilkan muatan hari ini dibanding kapasitas harian, dengan bilah kemajuan. | Tugas |
| US-R1 | Sebagai koordinator RW, saya ingin melihat berapa sampah wilayah saya yang sudah terolah dalam 7 atau 30 hari terakhir. | Tab Wilayah menampilkan total terkelola, perkiraan yang diajukan, jumlah permintaan, selesai, dan persen tuntas untuk periode terpilih. | Wilayah |
| US-R2 | Sebagai koordinator RW, saya ingin tahu apakah kapasitas pengolah yang melayani wilayah saya mencukupi. | Daftar pengolah yang melayani wilayah beserta jenis yang diterima, kapasitas per hari, dan total kapasitas. | Wilayah |
| US-R3 | Sebagai warga, saya ingin data rumah tangga saya tidak terlihat oleh koordinator. | Layar koordinator hanya memanggil `GET /rekap` dan `GET /pengolah`; tidak ada daftar atau detail permintaan. | Wilayah |
| US-P3 | Sebagai petugas, saya ingin mencatat berat sebenarnya atau menolak bila tidak sanggup. | Tombol tindakan hanya muncul untuk petugas fasilitas yang ditugaskan; penolakan dialihkan otomatis ke pengolah lain. | Detail |

## Akun demo

Login masih diverifikasi di perangkat, karena microservice belum punya endpoint autentikasi pengguna. Setiap akun membawa perannya. Kata sandi tidak ikut disimpan di sesi.

Tabel 3. Akun demo

| Peran | Surel | Kata sandi |
| --- | --- | --- |
| Warga | `demo@flowganic.id` | `flowganic24` |
| Pengelola kafe | `kafe@flowganic.id` | `flowganic24` |
| Petugas pengolah | `petugas@flowganic.id` | `flowganic24` |
| Koordinator RW | `koordinator@flowganic.id` | `flowganic24` |

Layar Masuk menampilkan keempatnya sebagai pilihan yang bisa diketuk untuk mengisi otomatis, sehingga penguji tidak perlu menyalin kredensial.

## Navigasi per peran

Stack terluar tetap menentukan apakah pengguna sudah masuk. Setelah masuk, isi bilah tab mengikuti peran. Warga dan kafe mendapat lima tab dengan tombol **Ajukan** di tengah sebagai aksi utama. Petugas dan koordinator tidak mengajukan penjemputan, sehingga masing-masing mendapat tiga tab: petugas berfokus pada kerja harian, koordinator pada pemantauan wilayah.

```
Utama
├── Tab warga & kafe : Beranda · Aktivitas · Ajukan (+) · Jelajah · Profil
├── Tab petugas      : Tugas · Rekap · Profil
└── Tab koordinator  : Wilayah · Rekap · Profil
DetailPermintaan, Rekap, Kafe, Udara didorong di atas tab
```

## Perbedaan tampilan

Tabel 4. Perbedaan tampilan setiap peran

| Bagian | Warga | Pengelola kafe | Petugas pengolah | Koordinator RW |
| --- | --- | --- | --- | --- |
| Beranda | Sampah terkelola di RW 05 (rekap agregat) | Organik kafe terkelola, dihitung dari permintaan milik kafe | Diganti tab Tugas: kapasitas hari ini, perlu dijemput, terlambat, selesai | Diganti tab Wilayah: rekap per periode (7 hari, 30 hari, semua), per jenis, pengolah yang melayani |
| Ajukan | Atas nama rumah tangga; bisa memilih kafe dari Jelajah | Selalu atas nama kafenya, tidak bisa diganti | Tidak ada | Tidak ada |
| Aktivitas / Tugas | Permintaan rumah tangga | Permintaan kafe | Penugasan fasilitas, dengan pencarian berdasarkan kode | Tidak ada (tidak boleh melihat permintaan per rumah tangga) |
| Detail permintaan | Info siapa yang menjemput dan kapan | Sama dengan warga | Tombol "Sampah sudah diterima" dan "Tolak penugasan", hanya bila fasilitasnya yang ditugaskan | Tidak dapat dibuka |
| Profil | Kode anonim, wilayah pilot | Nama kafe, sumber Veriqu, kode penghasil | Fasilitas dan kapasitas per hari; panduan kerja petugas | Wilayah, akses "Rekap agregat saja"; panduan koordinator |

## Perubahan pada microservice

Daftar permintaan sebelumnya hanya disimpan di perangkat, berupa id yang pernah diajukan dari perangkat itu. Akibatnya petugas tidak bisa melihat tugasnya, dan riwayat warga hilang saat berganti perangkat. Microservice kini menyediakan:

```
GET /api/permintaan?penghasil_ref=<kode>     permintaan milik satu penghasil
GET /api/permintaan?pengolah_id=<id>         tugas satu pengolah
                    &status=dijadwalkan      opsional
```

Salah satu saringan wajib diisi (tanpa saringan dijawab `400`) agar seluruh isi tabel tidak pernah terbaca sekaligus. Endpoint ini hanya untuk kunci pemilik, karena kunci kelompok mitra mendapat `403`, sehingga riwayat warga tetap tidak terbuka ke kelompok lain. Hasilnya dibatasi 100 baris, terbaru lebih dahulu. Bila aplikasi terhubung ke layanan versi lama yang belum punya endpoint ini, layar Aktivitas warga dan kafe otomatis kembali memakai riwayat id di perangkat.

## Pengujian

Tes `test_daftar_permintaan_per_pengolah_dan_penghasil` di `core-service/test_app.py` memeriksa empat hal:
- saringan per penghasil dan per pengolah;
- saringan status;
- urutan hasil;
- penolakan permintaan tanpa saringan dan status yang tidak dikenal.

Seluruh tes backend (19 tes) lulus. Tampilan petugas dan kafe diperiksa terhadap backend lokal berisi tiga permintaan contoh; tampilan koordinator diperiksa langsung terhadap STB.

Tabel 5. Hasil pemeriksaan tampilan per peran

| Peran | Yang diperiksa | Hasil |
| --- | --- | --- |
| Petugas | Tab Tugas, Rekap, Profil; kartu kapasitas 25 / 120 kg; tiga tugas dengan keterangan Hari ini/Besok · Kafe/Rumah tangga | Sesuai |
| Petugas | Detail tugas sendiri menampilkan tombol "Sampah sudah diterima" dan "Tolak penugasan" | Sesuai |
| Kafe | Beranda "Bright Cafe", kartu "Organik kafe terkelola", aksi cepat Udara menggantikan Kafe | Sesuai |
| Kafe | Ajukan terkunci "Atas nama kafe: Bright Cafe" | Sesuai |
| Kafe | Detail permintaan tanpa tombol petugas, diganti info "Siapkan sampah terpilah" | Sesuai |
| Koordinator | Tab Wilayah, Rekap, Profil; terhubung ke STB: RW 05, 30 hari, 61 kg terkelola, 3 permintaan, 100% tuntas; per jenis Organik; empat pengolah, total 650 kg per hari | Sesuai |

---

## Ringkasan perubahan (untuk catatan revisi)

| Bagian | Perubahan |
| --- | --- |
| `core-service/app.py` | Endpoint `GET /api/permintaan` dengan saringan `penghasil_ref`, `pengolah_id`, `status` |
| `openapi.yaml` | Kontrak `GET /permintaan` |
| `mobile/src/api/konfigurasi.js` | Empat akun demo beserta perannya |
| `mobile/src/konteks/SesiContext.js` | Login mencocokkan empat akun; sesi menyimpan peran tanpa kata sandi |
| `mobile/src/konteks/DataContext.js` | `muatMilik()` memuat permintaan milik pengguna sesuai peran |
| `mobile/App.js` | Bilah tab berbeda untuk petugas dan koordinator |
| `mobile/src/layar/LayarTugas.js` | Layar baru khusus petugas |
| `mobile/src/layar/LayarWilayah.js` | Layar baru khusus koordinator RW (hanya `GET /rekap` dan `GET /pengolah`) |
| `LayarMasuk`, `LayarBeranda`, `LayarAjukan`, `LayarPermintaan`, `LayarDetailPermintaan`, `LayarProfil` | Tampilan dan tindakan menyesuaikan peran |
| `README.md` | Tabel akun dan peran, navigasi, daftar layar, endpoint baru |
