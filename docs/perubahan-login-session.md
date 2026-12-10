# Perubahan login dan sesi FlowGanic

Status: **sudah diimplementasikan dan diuji di branch `Development`; belum diterapkan di STB**. Dokumen ini menggantikan bagian login lokal pada `perubahan-final.md` setelah perubahan ini disinkronkan ke server.

## Keputusan dan alur

Empat akun demo kini diverifikasi oleh `core-service`, bukan oleh daftar kata sandi dalam JavaScript Expo. `POST /api/auth/login` menerima surel dan kata sandi, lalu mengembalikan token acak berumur 24 jam dan profil peran. SQLite hanya menyimpan hash SHA-256 token. `GET /api/auth/me` memvalidasi sesi saat aplikasi dibuka lagi; `POST /api/auth/logout` mencabut token. Di iOS Expo Go, token disimpan lewat `expo-secure-store` pada Keychain. Kata sandi tidak disimpan di ponsel.

```text
Masuk → POST /auth/login → token acak + profil → SecureStore
                        ↘ hash token di SQLite STB
App dibuka lagi → SecureStore → GET /auth/me → profil server → tab sesuai peran
Request data → Authorization: Bearer <token> → cek sesi + peran + kepemilikan
Logout → POST /auth/logout → hapus hash di STB → hapus token di perangkat
```

Kunci `API_KEY` pemilik tetap ada di STB untuk operasi internal dan tes; kunci mitra Veriqu/Avela yang **membaca API FlowGanic** tetap dibatasi ke tiga GET. Aplikasi mobile tidak lagi memakai `EXPO_PUBLIC_API_KEY`. Kunci **untuk memanggil API Veriqu dan Avela** masih berada di `mobile/.env`; kedua integrasi itu belum diproksikan melalui STB.

### Pemeriksaan akses oleh backend

| Sesi | Boleh | Ditolak |
| --- | --- | --- |
| Warga | Ajukan dan baca permintaan `rt03-rumah-12` | Data/aksi akun lain; PATCH |
| Kafe | Ajukan dan baca permintaan Bright Cafe miliknya | Mengajukan atas nama kafe lain; PATCH |
| Petugas | Baca dan PATCH tugas `bsf-lebak` | Tugas fasilitas lain; POST pengajuan |
| Koordinator | Rekap RW 05 miliknya | Detail/daftar permintaan; rekap wilayah lain |

Daftar kafe Veriqu tetap dapat dijelajahi semua peran yang login. Tombol pengajuan di detail kafe hanya tampil jika kafe itu sama dengan identitas akun kafe yang sedang masuk. Ini mencegah pengguna mengaku sebagai kafe lain hanya dengan mengubah parameter navigasi.

## Apa yang harus dilakukan di STB (`ssh root`)

1. **Sinkronkan kode terlebih dahulu.** Implementasi ada di branch `Development`, bukan otomatis di `main` atau STB. Jika STB akan mengikuti `Development`, jalankan setelah memastikan `git status --short` bersih:

   ```sh
   cd /opt/FlowGanic
   git status --short
   git fetch origin Development
   git switch Development
   git pull --ff-only origin Development
   ```

   Jika `Development` belum ada sebagai branch lokal STB, ganti `git switch Development` dengan `git switch -c Development --track origin/Development`. Jika STB harus tetap memakai `main`, gabungkan perubahan `Development` ke `main` di repositori terlebih dahulu, lalu gunakan `git pull --ff-only origin main`. Jangan menimpa perubahan lokal STB atau menyalin kunci ke repositori.

2. **Tambahkan empat kata sandi berbeda ke `/opt/FlowGanic/.env`.** Pertahankan `API_KEY`, `GATEWAY_PORT=80`, dan pengaturan tunnel yang sudah bekerja. Buat masing-masing kata sandi acak dengan `openssl rand -hex 24`, simpan hasilnya secara privat, lalu isi:

   ```dotenv
   AUTH_WARGA_PASSWORD=<rahasia-warga-minimal-12-karakter>
   AUTH_KAFE_PASSWORD=<rahasia-kafe-minimal-12-karakter>
   AUTH_PETUGAS_PASSWORD=<rahasia-petugas-minimal-12-karakter>
   AUTH_KOORDINATOR_PASSWORD=<rahasia-koordinator-minimal-12-karakter>
   ```

   Edit dengan `nano .env`, kemudian `chmod 600 .env`. Jangan memasukkan nilai rahasia ke tangkapan layar, naskah, atau output yang dibagikan. Jika salah satu variabel kosong, login akun itu menjawab 503; kata sandi salah menjawab 401.

3. **Bangun ulang layanan:**

   ```sh
   docker compose config --quiet
   docker compose up -d --build core-service gateway
   docker compose ps
   docker stats --no-stream flowganic-core-service-1 flowganic-gateway-1
   ```

   Volume `flowganic-data` tidak dihapus; tabel `sesi` dibuat otomatis saat core-service mulai. `cloudflared` tetap mengikuti konfigurasi host yang sudah ada. Tidak perlu membuat kontainer database atau membuka port baru.

4. **Uji login publik tanpa mencetak token ke terminal.** Contoh untuk warga:

   ```sh
   python3 - <<'PY'
   import getpass, json, urllib.request
   base = 'https://kononkatanya.stei.fun/api'
   sandi = getpass.getpass('Kata sandi warga: ')
   body = json.dumps({'surel': 'demo@flowganic.id', 'sandi': sandi}).encode()
   req = urllib.request.Request(base + '/auth/login', data=body,
       headers={'Content-Type': 'application/json'})
   with urllib.request.urlopen(req) as respons:
       sesi = json.load(respons)
   req = urllib.request.Request(base + '/auth/me',
       headers={'Authorization': 'Bearer ' + sesi['token']})
   with urllib.request.urlopen(req) as respons:
       print('Sesi valid:', json.load(respons)['pengguna']['peran'])
   req = urllib.request.Request(base + '/auth/logout', data=b'',
       headers={'Authorization': 'Bearer ' + sesi['token']}, method='POST')
   with urllib.request.urlopen(req) as respons:
       print('Logout:', respons.status)
   PY
   ```

   Harapan: `Sesi valid: warga` dan `Logout: 200`. Ulangi login dari iPhone untuk empat peran dan periksa 403 jika warga mencoba aksi petugas. Jangan memakai `docker compose down -v`; opsi `-v` menghapus basis data.

5. **Perbarui aplikasi di laptop/iPhone.** Di `mobile/.env`, hapus `EXPO_PUBLIC_API_KEY` lama; pertahankan URL dan kunci Veriqu/Avela. Jalankan `cd mobile && npm install && npx expo start --tunnel --clear`, lalu buka ulang di Expo Go. Pilihan akun hanya mengisi surel; ketik kata sandi sesuai peran dari langkah 2. Sesi lokal lama otomatis dibuang dan tidak dapat dipakai sebagai sesi server.

## Peta kode untuk presentasi

- `compose.yaml`: `core-service.environment` meneruskan empat kata sandi dari `.env`; batas `mem_limit`, `cpus`, dan `restart` tetap.
- `core-service/app.py`: `siapkan_data()` membuat tabel `sesi`; `profil()` membentuk identitas tepercaya; `buat_sesi()` memeriksa kata sandi dan menerbitkan token; `pengguna_dari_token()` memvalidasi hash dan waktu kedaluwarsa; `cabut_sesi()` menghapus token; `Api.periksa()` memilih Bearer, kunci pemilik, atau kunci mitra; `do_GET`, `do_POST`, `do_PATCH`, dan `boleh_melihat()` menegakkan hak peran.
- `mobile/src/api/ApiService.js`: `aturTokenSesi()` menyimpan token di memori; `minta()` menambah header Bearer untuk API FlowGanic, mengubah status menjadi `GalatApi`, dan pada 401 meminta sesi diakhiri; `ApiFlowGanic.masuk/saya/keluar` memanggil tiga endpoint baru. Kunci mitra keluar tetap `X-API-Key` terpisah.
- `mobile/src/konteks/SesiContext.js`: `PenyediaSesi` memulihkan token dari SecureStore, memanggil `/auth/me`, menyimpan profil dari server, dan membersihkan token pada logout/401.
- `mobile/App.js`: `App` membungkus semua layar dengan `SafeAreaProvider`, `PenyediaSesi`, dan `NavigationContainer`; `Navigasi` menampilkan pemuat, stack Masuk, atau `PenyediaData` + stack Utama menurut peran. Perubahan `pengguna` di Context menyebabkan React merender ulang cabang navigasi dan melepas layar lama.

## Verifikasi lokal dan batasan

- `python3 -m unittest -q` di `core-service/`: **21 tes lulus**, termasuk login, logout, kedaluwarsa, 403 lintas peran, dan tes lama API key mitra.
- `npx expo export --platform ios`: bundel iOS berhasil dibuat. Pengujian login langsung di iPhone menunggu deployment STB.
- Akun masih empat akun demo tetap. Belum ada pendaftaran, reset kata sandi, atau identitas pengguna nyata. Kata sandi ada di environment STB, bukan hash dalam database; token yang dicuri tetap berlaku sampai dicabut atau 24 jam. Logout saat offline menghapus token lokal, tetapi token server baru kedaluwarsa setelah 24 jam. Web memakai AsyncStorage sebagai fallback pengembangan; keamanan penyimpanan yang dimaksud adalah iOS/Android SecureStore.
- Nilai `EXPO_PUBLIC_VERIQU_KEY` dan `EXPO_PUBLIC_AVELA_KEY` tetap masuk bundel Expo. Untuk produksi, panggilan mitra perlu dipindahkan ke backend-for-frontend agar kunci mitra tidak dibagikan ke klien.
