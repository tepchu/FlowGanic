# FlowGanic: ringkasan perubahan final (untuk merevisi laporan, naskah, dan slide)

> Catatan versi: bagian login lokal dalam dokumen ini adalah keadaan sebelum [perubahan-login-session.md](perubahan-login-session.md). Implementasi sesi server baru belum aktif di STB sampai langkah deployment pada dokumen tersebut dijalankan.

> **Cara pakai:** tempel seluruh file ini ke AI bersama dokumen yang mau direvisi (laporan akhir, `naskah-presentasi-uas.md`, slide). Lalu minta: *"Revisi dokumen ini agar sesuai dengan fakta di 'Ringkasan perubahan final'. Ganti pernyataan yang sudah usang (lihat bagian 9), tambahkan fitur baru di bab yang relevan, dan jangan mengarang angka atau fitur di luar yang tertulis di sini."*
>
> Kondisi per 10 Desember 2026, branch `main`. Semua fakta di bawah sudah diverifikasi terhadap kode dan, bila disebut, terhadap STB yang berjalan.

---

## 0. Identitas dan konteks

| Hal | Isi |
| --- | --- |
| Kelompok | K01 · kononkatanya |
| Anggota | Bryant Azraqi Mohammad (18224067), Stephanie Mae (18224117) |
| Domain | Koordinasi penjemputan sampah terpilah di Bandung (pilot RW 05 Lebak Siliwangi, Coblong). **Bukan** mobilitas Jakarta |
| URL publik | `https://kononkatanya.stei.fun/api` (dokumentasi: `/api/docs/`) |
| Repo | GitHub, branch `main` |
| Stack backend | Python stdlib `http.server` + SQLite (volume Docker) di STB Armbian, gateway nginx, Cloudflare Tunnel |
| Stack mobile | Expo SDK 58 / React Native, React Navigation (native stack + bottom tabs), Context, AsyncStorage |

## 1. Endpoint microservice (kondisi akhir)

Base URL `https://kononkatanya.stei.fun/api`. Semua endpoint kecuali `/health` dan indeks `/api` wajib header `X-API-Key`.

| Metode | Path | Siapa boleh | Keterangan |
| --- | --- | --- | --- |
| GET | `/api` | publik | Indeks JSON berisi daftar endpoint |
| GET | `/health` | publik | Status service |
| GET | `/wilayah` | pemilik + mitra | Wilayah layanan |
| GET | `/pengolah` | pemilik + mitra | Saring `wilayah_id`, `jenis` |
| GET | `/permintaan` | **pemilik saja** | **BARU.** Saring `penghasil_ref` atau `pengolah_id` (wajib salah satu), opsional `status`; maks 100 baris, terbaru dulu; tanpa saringan → 400 |
| POST | `/permintaan` | pemilik saja | Ajukan penjemputan; dicocokkan otomatis ke pengolah |
| GET | `/permintaan/{id}` | pemilik saja | Status permintaan |
| PATCH | `/permintaan/{id}` | pemilik saja | `aksi` terima/tolak, `volume_kg` |
| GET | `/rekap` | pemilik + mitra | Agregat anonim; saring `wilayah_id`, `jenis`, `dari`, `sampai` |

Kode status yang dipakai: 200, 201, 302 (pengalihan gateway), 400, 401, 403, 404, 429.

## 2. Perubahan gateway dan akses publik

- **Tidak ada lagi 404 bawaan nginx.** `/health` → 302 ke `/api/health`, `/api` → 302 ke `/api/`, path lain → 302 ke `/api/docs/`. Garis miring di akhir path diterima (`/api/wilayah/` = `/api/wilayah`).
- **Akar domain `kononkatanya.stei.fun/`** (tanpa `/api`) tetap dilayani aaPanel milik asisten kelas karena aturan Cloudflare Tunnel hanya meneruskan `^/api(/.*)?$` ke STB. Ini di luar kendali kelompok; dicatat di README.
- **Rate limit per pengguna asli:** dihitung dari header `CF-Connecting-IP` (bukan IP Cloudflare), 5 permintaan/detik, kelebihan dijawab **429** (sebelumnya 503 dan berlaku global).
- `absolute_redirect off` agar pengalihan tidak membocorkan port internal atau berpindah ke http.

## 3. Kunci API dua jenis (otentikasi + otorisasi)

| Jenis | Disimpan | Hak |
| --- | --- | --- |
| Kunci pemilik (`API_KEY`) | `.env` di STB, dibandingkan dengan `hmac.compare_digest` | Semua endpoint |
| Kunci kelompok mitra | Tabel SQLite `kunci_mitra`, **hanya hash SHA-256** | Hanya GET `/wilayah`, `/pengolah`, `/rekap`; endpoint lain → **403** |

- Satu kunci per kelompok (mis. `avela`, `veriqu`), dibuat `secrets.token_hex(24)`, bisa **dicabut seketika** → kunci itu langsung **401**. Tercatat `dibuat_pada`, `dicabut_pada`, `terakhir_dipakai`.
- CLI di STB: `docker exec flowganic-core-service-1 python app.py kunci buat|cabut|daftar <kelompok>`.
- Alasan: data permintaan berisi kode penghasil rumah tangga, jadi kelompok lain hanya boleh data agregat (batasan privasi Tugas 1).
- Detail siap tempel: `docs/laporan-kunci-mitra.md`.

## 4. Integrasi API kelompok lain (aplikasi memanggil mereka)

| Mitra | Base URL | Dipakai untuk | Auth |
| --- | --- | --- | --- |
| Veriqu | `https://veriqu.stei.fun/api` | Direktori kafe Bandung (OSM) → kafe sebagai penghasil sampah organik | `X-API-Key` kunci khusus FlowGanic dari Veriqu |
| Avela | `https://avela.stei.fun/api/v1` | PM2.5 dan panduan kesehatan → edukasi "jangan bakar sampah" | `X-API-Key` kunci khusus FlowGanic dari Avela; jalur `/public/areas`, `/public/areas/{id}/advisory`, `/public/guidance`, `/facilities` |

- Kunci mitra disimpan di `mobile/.env` (`EXPO_PUBLIC_VERIQU_KEY`, `EXPO_PUBLIC_AVELA_KEY`), tidak masuk git. Kunci ini ikut masuk ke bundel aplikasi saat build, **bukan** disimpan di STB, karena HP yang memanggil Veriqu/Avela langsung.
- **Avela untuk Bandung:** per 10 Desember 2026 area Bandung sudah berisi data PM2.5 (perkiraan model CAMS via Open-Meteo, mis. 30 µg/m³, status "fresh"). Bila suatu area belum punya data, aplikasi menampilkan "Avela belum punya data untuk area ini" dan tidak memalsukan angka. (Pernyataan lama "datanya dari Palangka Raya/Pekanbaru" **sudah usang**.)
- **Cache data mitra (di HP, bukan di STB):** `src/api/cache.js`, strategi *network-first*. Setiap GET ke Veriqu/Avela selalu mencoba data terbaru; respons yang berhasil disimpan di AsyncStorage (kunci = URL, tanpa API key) beserta waktunya. Bila mitra tidak terjangkau (jaringan putus, timeout, 5xx/Cloudflare), aplikasi menampilkan salinan terakhir dengan catatan "Menampilkan data tersimpan … · Veriqu/Avela sedang tidak bisa dijangkau". Galat 4xx tidak ditutupi cache, dan salinan lebih dari 24 jam tidak dipakai. Dipakai di Jelajah kafe, detail kafe, kartu udara Beranda, dan layar Udara. STB sendiri tidak pernah memanggil mitra, sehingga mitra mati tidak menjatuhkan alur inti.
- Semua panggilan keluar lewat satu fungsi `minta()` di `ApiService.js` (batas waktu 10 detik, pesan galat seragam).

## 5. Empat peran pengguna (BARU)

Login tetap lokal (microservice belum punya endpoint autentikasi pengguna; API key bersifat antarlayanan). Kata sandi semua akun `flowganic24`; sesi menyimpan peran tanpa kata sandi. Layar Masuk menampilkan keempat akun sebagai pilihan "Isi" otomatis.

| Peran | Akun | Mewakili | Bilah tab | Ciri tampilan |
| --- | --- | --- | --- | --- |
| Warga | `demo@flowganic.id` | Rumah tangga anonim `rt03-rumah-12` | Beranda · Aktivitas · **Ajukan (+)** · Jelajah · Profil | Beranda rekap RW 05; info "siapa menjemput, kapan" di Detail |
| Pengelola kafe | `kafe@flowganic.id` | Bright Cafe (Veriqu, Jalan H ITB), kode `kafe-h0nxxybi5ctgyml` | Sama dengan warga | Beranda "Organik kafe terkelola"; Ajukan **terkunci atas nama kafe**; aksi cepat Udara |
| Petugas pengolah | `petugas@flowganic.id` | Rumah Maggot BSF Lebak Siliwangi (`bsf-lebak`, 120 kg/hari) | **Tugas** · Rekap · Profil | Kartu kapasitas hari ini, Perlu dijemput / Terlambat / Selesai, buka dengan kode; tombol **Sampah sudah diterima / Tolak penugasan hanya untuk fasilitasnya sendiri** |
| Koordinator RW | `koordinator@flowganic.id` | RW 05 Lebak Siliwangi (mewakili kebutuhan DLH) | **Wilayah** · Rekap · Profil | Rekap per periode 7 hari / 30 hari / semua, per jenis, persen tuntas, pengolah yang melayani + total kapasitas; **hanya angka gabungan**, tidak bisa membuka permintaan |

Catatan konsep (untuk menjawab penguji): secara domain hanya ada dua pihak operasional, **penghasil** (warga dan kafe, kemampuan identik, beda identitas dan tampilan) dan **pengolah** (petugas). Koordinator adalah **pembaca rekap agregat**, sesuai aktor Tugas 1. Pemisahan peran juga memperbaiki celah lama: dulu tombol konfirmasi pengolah tampil ke semua pengguna.

User story lengkap (US-W1–W2, US-K1–K2, US-P1–P3, US-R1–R3) dan tabel perbedaan tampilan: `docs/laporan-peran-pengguna.md`.

## 6. Perubahan aplikasi mobile (file)

| File | Perubahan |
| --- | --- |
| `src/api/konfigurasi.js` | `PERAN` dan `AKUN` (4 akun) |
| `src/konteks/SesiContext.js` | Login mencocokkan 4 akun; sesi lama dianggap warga |
| `src/konteks/DataContext.js` | `muatMilik()`: tugas petugas via `pengolah_id`, milik warga/kafe via `penghasil_ref`; fallback ke riwayat id lokal bila server lama (404) |
| `App.js` | Tab warga/kafe, tab petugas, tab koordinator |
| `src/layar/LayarTugas.js` | Baru, khusus petugas |
| `src/layar/LayarWilayah.js` | Baru, khusus koordinator; hanya `GET /rekap` + `GET /pengolah` |
| `LayarMasuk`, `LayarBeranda`, `LayarAjukan`, `LayarPermintaan`, `LayarDetailPermintaan`, `LayarProfil` | Menyesuaikan peran |
| `app.json` | `"owner": "azraqiis-team"` (organisasi Expo, agar anggota tim bisa mengakses proyek) |

Total layar: Masuk, Beranda, Aktivitas, Ajukan, Jelajah, Profil, Tugas, Wilayah (tab) + DetailPermintaan, Rekap, Kafe, Udara (stack).

## 7. Pengujian

| Uji | Hasil | Di mana |
| --- | --- | --- |
| `python3 -m unittest` (core-service) | **23 tes lulus** (kunci mitra, `GET /permintaan`, login Argon2id, refresh, hak akses per peran) | Lokal (image Docker yang sama dengan STB) |
| `npm test` (Jest, mobile) | **32 unit test lulus**; `fetch` dipalsukan | Lokal |
| `npm run test:integrasi` (Jest, mobile) | **8 tes lulus** terhadap layanan asli | **STB, Veriqu, Avela** |
| `GET /permintaan?pengolah_id=bsf-lebak` | 200 | **STB** |
| `GET /permintaan` tanpa saringan | 400 | **STB** |
| Kunci tidak dikenal ke `/rekap` | 401 | **STB** |
| Kunci mitra: `/rekap` 200 → `/permintaan` 403 → setelah dicabut 401 | Diharapkan; **jalankan di STB lalu isi hasilnya** (TC-15) | STB (belum) |
| Tampilan petugas dan kafe (Tugas, Detail bertombol, Ajukan terkunci, Detail tanpa tombol) | Sesuai | Backend lokal |
| Tampilan koordinator: RW 05, 30 hari, 61 kg terkelola, 3 permintaan, 100% tuntas, Organik, 4 pengolah total 650 kg/hari | Sesuai | **STB** |
| Tiga peran di iPhone lewat Expo Go | Berjalan ("nice works") | **STB** (TC-16) |

## 7b. Tes Jest (untuk pertanyaan penguji)

**"Satu unit test Jest Anda menguji apa?"** Contoh: `tests/ApiService.test.js` › *"401 memicu satu kali refresh lalu request diulang dengan token baru"*. `fetch` dipalsukan: panggilan pertama dijawab 401, lalu fungsi refresh dipanggil, lalu tes memastikan request diulang tepat satu kali dengan header `Authorization: Bearer <token baru>`. Tes lain memastikan kunci Veriqu hanya dikirim ke Veriqu, kunci Avela hanya ke Avela, dan token sesi FlowGanic tidak pernah bocor ke mitra.

| Berkas | Isi (32 unit test) |
| --- | --- |
| `tests/ApiService.test.js` | Header per layanan, body JSON pengajuan, saringan kosong dibuang, galat 403/429, galat 5xx dan Cloudflare menjadi "Server sedang tidak bisa dijangkau", jaringan putus, timeout 10 detik, refresh sesi dan batasnya |
| `tests/cache.test.js` | Data terbaru diambil dulu, mitra mati memakai salinan beserta waktunya, galat 4xx tidak disembunyikan, salinan lebih dari 24 jam dibuang |
| `tests/format.test.js` | Berat `1.500 kg`, tanggal lokal (bukan UTC), Hari ini/Besok/Kemarin |
| `tests/udara.test.js` | Kategori PM2.5 ISPU, area tanpa data tidak dipalsukan |

**"Bagaimana Anda menguji integrasi API?"** Dua lapis:
1. **Unit dengan `fetch` palsu**: memastikan aplikasi mengirim URL, header, dan body yang benar serta menangani setiap kode galat, tanpa bergantung pada server.
2. **Tes integrasi** (`tests/integrasi/api.test.js`, `npm run test:integrasi`): memanggil STB, Veriqu, dan Avela yang sebenarnya lewat `ApiService` yang sama dengan aplikasi. Isinya: health, sandi salah 401, login warga dan profil dari server, petugas hanya melihat tugas `bsf-lebak`, koordinator 403 untuk wilayah lain dan daftar permintaan, token setelah logout 401, direktori kafe Veriqu, serta area Bandung dan advisory PM2.5 Avela. Hasil: 8/8 lulus.
Ditambah 23 tes backend Python dan uji curl terhadap STB.

## 8. Cara demo (urutan disarankan)

1. Laptop: `cd mobile && npx expo start --tunnel --clear`; scan QR di Expo Go (iPhone: akun Expo di laptop dan HP harus sama).
2. **Warga** → Ajukan organik 10 kg besok → lihat dicocokkan ke pengolah → Aktivitas.
3. Logout → **Petugas** → tab Tugas memuat permintaan tadi → buka → "Sampah sudah diterima", isi berat.
4. Logout → **Koordinator** → tab Wilayah: angka terkelola naik; tunjukkan tidak ada data per rumah tangga.
5. (Opsional) **Kafe** → Ajukan atas nama Bright Cafe; Udara (Avela) dan Jelajah kafe (Veriqu).
6. Bukti data masuk SQLite STB: buka `https://kononkatanya.stei.fun/api/docs/` atau `curl` ke `/api/rekap` dengan API key.

## 9. Pernyataan usang yang HARUS diganti di dokumen lama

| Pernyataan lama | Ganti menjadi |
| --- | --- |
| "Satu akun demo `demo@flowganic.id`" / login hanya warga | Empat akun demo per peran (bagian 5) |
| "Aplikasi lima layar: Ajukan, Pengolah, Rekap, Profil, Detail" | Daftar layar di bagian 6 |
| Tombol "Sampah sudah diterima" bisa ditekan siapa saja | Hanya petugas fasilitas yang ditugaskan |
| Riwayat permintaan hanya disimpan di perangkat | Diambil dari `GET /permintaan?penghasil_ref=`; riwayat lokal hanya cadangan |
| "18 tes lulus" | 19 tes lulus |
| Satu API key untuk semua | Dua jenis kunci: pemilik dan per kelompok mitra yang dapat dicabut (bagian 3) |
| Rate limit dijawab 503 | 429, dihitung per IP pengguna asli |
| Akar domain mengembalikan 404 | `/api/*` tanpa 404 bawaan; akar `/` dilayani aaPanel karena routing tunnel |
| Data Avela dari Palangka Raya/Pekanbaru | Bandung sudah punya data PM2.5 dari Avela; area tanpa data ditampilkan jujur |
| Veriqu/Avela dipanggil tanpa kunci | Dipanggil dengan `X-API-Key` khusus FlowGanic |
| Koordinator/DLH "di luar aplikasi" | Ada peran Koordinator RW dengan tab Wilayah (agregat saja) |

## 10. Keterbatasan yang jujur disebut

- Login masih lokal di perangkat; belum ada endpoint autentikasi pengguna atau token per pengguna.
- Kunci API pemilik dan kunci mitra ikut dalam bundel aplikasi (wajar untuk tugas; produksi butuh backend-for-frontend atau token per pengguna).
- Akar domain `/` dikendalikan aaPanel asisten, bukan kelompok.
- Tes Jest sisi mobile menguji logika dan pemanggilan API; belum ada tes render layar (React Native Testing Library). Tampilan per peran diverifikasi manual.
- APK release (EAS build) masih harus dibuat untuk pengumpulan.
- Expo Go di iPhone mewajibkan akun Expo yang sama dengan laptop; anggota tim lain menjalankan dari laptopnya sendiri dengan `mobile/.env` yang sama, dan datanya tetap ke STB yang sama.

## 11. Dokumen pendukung di repo

- `README.md`: dokumentasi teknis lengkap (endpoint, akses, peran, navigasi, deploy).
- `openapi.yaml`: kontrak API (termasuk `GET /permintaan`, respons 403).
- `docs/laporan-kunci-mitra.md`: bahan laporan kunci mitra.
- `docs/laporan-peran-pengguna.md`: bahan laporan empat peran dan user story.
- `docs/naskah-presentasi-uas.md`: naskah presentasi (perlu direvisi memakai bagian 9).
