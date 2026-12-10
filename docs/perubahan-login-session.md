# Login demo dengan hash database dan dua masa sesi

Status: **diimplementasikan dan diuji; belum diterapkan di STB**. Empat akun ini untuk demonstrasi; surel dan kata sandinya sengaja terlihat di aplikasi. Jangan masukkan data pengguna nyata ke akun demo.

## Alur yang benar-benar dipakai

```text
Akun demo (hash Argon2id berbeda per akun di SQLite)
    ↓ POST /api/auth/login, sandi diverifikasi di server
Access JWT HS256 (15 menit, hanya di memori aplikasi/browser)
Refresh token acak (7 hari, SecureStore iOS/Android; sessionStorage web)
    ↓ hash SHA-256 refresh token dan status sesi di SQLite STB
GET /api/auth/me dan request data → cek tanda tangan, exp, sid, sesi aktif, peran
POST /api/auth/refresh → token refresh diputar; access JWT baru diterbitkan
POST /api/auth/logout → sesi server dicabut; access JWT lama langsung ditolak
```

`akun` menyimpan `sandi_hash` Argon2id dengan salt berbeda, peran, nama, dan identitas. Hash awal di-seed sekali dengan `INSERT OR IGNORE`; rebuild kontainer tidak mereset akun atau volume SQLite. Sandi demo bersama adalah **`flowganic24`**. Layar Masuk mengisi surel dan sandi itu saat akun dipilih. Karena sandi ada di bundel Expo dan diketahui publik, pola penyimpanan serta pemisahan tokennya boleh dipelajari, tetapi akun demo **bukan keamanan produksi**. Untuk akun nyata perlu pendaftaran, reset/ganti sandi, kata sandi per orang yang tidak dipublikasikan, dan peninjauan privasi.

JWT ditandatangani dengan kunci 32 byte dari `JWT_SIGNING_KEY` STB. Klaimnya `iss`, `aud`, `sub`, `sid`, `jti`, `iat`, `nbf`, dan `exp`; server membatasi algoritme ke HS256, memeriksa masa berlaku, lalu memastikan `sid` masih aktif di SQLite. Karena itu logout langsung memutus access token yang belum mencapai 15 menit. Refresh token bukan JWT: nilainya acak, hash-nya disimpan di `sesi_refresh`, dan diganti pada setiap refresh. Pemakaian ulang refresh token sebelumnya mencabut sesi tersebut. Kunci API pemilik dan mitra tetap terpisah dari login pengguna.

Pada iOS Expo Go, refresh token disimpan melalui `expo-secure-store`; access JWT hanya ada di memori. Di web demo, refresh token memakai `sessionStorage` dan hilang ketika tab ditutup. Browser web belum memakai cookie HttpOnly; fitur web tetap untuk demonstrasi, sedangkan artefak utama pengguna adalah iOS Expo Go. Bila logout dilakukan tanpa jaringan, token lokal hilang tetapi sesi server mungkin masih hidup sampai tujuh hari; logout ulang setelah online atau pencabutan server diperlukan bila perangkat dicurigai diakses orang lain.

## Langkah STB setelah commit tersedia di `main`

1. Pastikan checkout STB bersih dan branch-nya `main`, lalu tarik kode:

   ```sh
   cd /opt/FlowGanic
   git status --short
   git branch --show-current
   git pull --ff-only origin main
   ```

2. Tambahkan kunci penandatanganan ke `/opt/FlowGanic/.env`. Buat nilai privat dengan `openssl rand -hex 32` dan tempel sebagai `JWT_SIGNING_KEY=<64-digit-heksadesimal>`. Pertahankan `API_KEY` dan `GATEWAY_PORT=80` yang sudah ada. Empat variabel `AUTH_*_PASSWORD` lama tidak dipakai lagi dan boleh dihapus. Jalankan `chmod 600 .env`. Jangan tampilkan kunci di proyektor atau commit ke Git.

3. Bangun ulang core dan gateway tanpa menghapus volume:

   ```sh
   docker compose config --quiet
   docker compose up -d --build core-service gateway
   docker compose ps
   docker compose logs --tail=50 core-service
   ```

   Tabel `akun` dan `sesi_refresh` dibuat otomatis. Tabel `sesi` lama tidak digunakan; token sesi versi lama tidak berlaku. Jangan jalankan `docker compose down -v` karena volume SQLite akan terhapus.

4. Uji lewat URL publik. Gunakan `POST /api/auth/login` dengan akun demo; respons berisi dua token yang **jangan dicetak di layar presentasi**. Uji `GET /api/auth/me` memakai access JWT, `POST /api/auth/refresh` memakai refresh token, lalu `POST /api/auth/logout` memakai refresh token terbaru. Setelah logout, `/auth/me` dengan JWT lama harus menjawab 401. Contoh uji tanpa mencetak token:

   ```sh
   python3 - <<'PY'
   import json, urllib.request
   base = 'https://kononkatanya.stei.fun/api'
   def post(path, data):
       body = json.dumps(data).encode()
       req = urllib.request.Request(base + path, data=body,
           headers={'Content-Type': 'application/json'})
       with urllib.request.urlopen(req) as response:
           return json.load(response)
   awal = post('/auth/login', {'surel': 'demo@flowganic.id', 'sandi': 'flowganic24'})
   req = urllib.request.Request(base + '/auth/me',
       headers={'Authorization': 'Bearer ' + awal['accessToken']})
   with urllib.request.urlopen(req) as response:
       print('Peran:', json.load(response)['pengguna']['peran'])
   baru = post('/auth/refresh', {'refreshToken': awal['refreshToken']})
   print('Refresh diputar:', baru['refreshToken'] != awal['refreshToken'])
   print('Logout:', post('/auth/logout', {'refreshToken': baru['refreshToken']})['pesan'])
   PY
   ```

5. Di laptop, hapus `EXPO_PUBLIC_API_KEY` lama dari `mobile/.env`, lalu jalankan `cd mobile && npm install && npx expo start --tunnel --clear`. Buka ulang di Expo Go iPhone. Pilih salah satu akun; surel dan sandi demo terisi otomatis. Uji login, tutup-buka aplikasi, tunggu atau simulasikan kedaluwarsa access, logout, dan empat peran. Sesi lama `flowganic.token-v1` dibuang oleh aplikasi baru.

## Peta kode dan verifikasi

- `core-service/app.py`: `siapkan_data()` membuat dan seed tabel `akun` serta `sesi_refresh`; `buat_sesi()` memverifikasi Argon2id dan menerbitkan pasangan token; `token_access()` membentuk JWT; `pengguna_dari_token()` memvalidasi JWT dan sesi; `perbarui_sesi()` memutar refresh; `cabut_sesi()` mencabut sesi; `Api.periksa()` dan handler menegakkan peran/kepemilikan.
- `core-service/requirements.txt` dan `Dockerfile`: memasang `argon2-cffi` dan `PyJWT` ke image core. Hanya core yang bertambah dependensinya; tidak ada kontainer baru.
- `mobile/src/api/ApiService.js`: request FlowGanic memakai access JWT; pada 401, refresh dilakukan sekali lalu request diulang. Kunci Veriqu/Avela tetap `X-API-Key` terpisah.
- `mobile/src/konteks/SesiContext.js`: menyimpan refresh token, memulihkan access JWT saat startup, menyatukan refresh serentak, dan membersihkan sesi lokal pada logout.
- `mobile/src/layar/LayarMasuk.js` dan `konfigurasi.js`: autofill surel serta kata sandi demo. Profil yang dipercaya tetap hasil server.

Verifikasi lokal: **23 tes Python lulus**, termasuk login salah/benar, hash database, JWT yang diubah atau kedaluwarsa, rotasi dan reuse refresh token, logout, serta 403 lintas peran. Image Docker ARM64 berhasil dibangun; uji HTTP nyata pada image menghasilkan login, `/auth/me`, refresh, logout, lalu 401 pada JWT lama. Bundel iOS berhasil diekspor, Compose valid, dan OpenAPI terbaca. Pemakaian Argon2id mengikuti [panduan OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html); penyimpanan browser yang lebih kuat memerlukan [cookie HttpOnly](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html) bila aplikasi web nantinya menjadi artefak utama.
