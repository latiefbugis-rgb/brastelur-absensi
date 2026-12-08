# BRAS TELUR – Absensi Karyawan

Aplikasi absensi untuk HP: karyawan absen masuk/keluar dengan selfie, lalu owner melihat rekap jam kerja dan gaji.

- **Tempat data:** Firebase (Google), gratis untuk toko kecil
- **Login:** akun Google (Gmail)
- **Alamat aplikasi:** GitHub Pages, gratis

## Isi folder

| File | Fungsi |
|---|---|
| `index.html` | Tampilan aplikasi |
| `app.js` | Cara kerja aplikasi |
| `config.js` | **Pengaturan** (kunci Firebase, email owner, nama toko) |
| `firestore.rules` | **Aturan keamanan data** (ditempel di Firebase) |
| `manifest.json`, `sw.js`, `icon-*.png` | Supaya bisa dipasang di layar HP |

## Langkah pemasangan (sekali saja)

### A. Firebase (tempat data)
1. Buka https://console.firebase.google.com, lalu masuk dengan Gmail owner.
2. **Create a project** dengan nama `brastelur-absensi`. Google Analytics boleh dimatikan.
3. Pilih menu **Build → Authentication → Get started**, lalu aktifkan **Email/Password** dan **Google** (masing-masing **Enable → Save**).
4. Pilih menu **Build → Firestore Database → Create database**. Pilih lokasi `asia-southeast2 (Jakarta)` dan **production mode**.
5. Buka tab **Rules**, hapus semua isinya, lalu tempel isi file `firestore.rules`. Ganti `ganti@gmail.com` dengan Gmail owner, lalu klik **Publish**.
6. Buka ⚙️ **Project settings**, gulir ke **Your apps**, lalu klik ikon **`</>`** (Web). Beri nama, lalu **Register app**. Salin isi `firebaseConfig` ke `config.js`.
7. Isi email owner di `config.js` (`OWNER_EMAILS`).

### B. GitHub Pages (alamat aplikasi)
1. Buka repo di GitHub, lalu **Settings → Pages**.
2. Di **Source**, pilih *Deploy from a branch*, branch `main`, folder `/ (root)`, lalu **Save**.
3. Tunggu 1–2 menit. Alamatnya akan menjadi `https://NAMA-AKUN.github.io/brastelur-absensi/`.
4. Kembali ke Firebase: **Authentication → Settings → Authorized domains → Add domain**, lalu isi `NAMA-AKUN.github.io`.

### C. Pasang di HP
- **Android (Chrome):** buka alamat aplikasi, ketuk menu ⋮, lalu **Tambahkan ke layar utama / Install app**.
- **iPhone (Safari):** buka alamat aplikasi, ketuk tombol Bagikan, lalu **Tambah ke Layar Utama**.

## Cara pakai
- **Owner:** masuk dengan Gmail owner. Layar owner menampilkan rekap jam kerja, gaji per jam, dan riwayat sesi.
- **Kasbon:** di kotak **Catat kasbon**, pilih karyawan, isi tanggal, jumlah, dan keterangan, lalu ketuk **Simpan kasbon**. Kasbon dihitung per bulan sesuai tanggalnya. **Sisa gaji** = gaji kotor − kasbon bulan itu. Kasbon yang salah bisa dihapus.
- Kasbon hanya bisa dilihat owner.
- **Jam kerja manual:** untuk hari yang belum tercatat (mis. lupa absen), owner mengisi kotak **Input jam kerja manual**: karyawan, tanggal, jam masuk, dan jam keluar. Jam keluar yang lebih kecil dari jam masuk dianggap lewat tengah malam. Hasilnya bertanda *manual* di Riwayat sesi dan bisa dihapus. Jam manual hanya terlihat oleh owner, tidak di layar karyawan.
- **Lokasi toko:** owner berdiri di toko, isi radius (default 150 m), lalu ketuk **Simpan lokasi toko**. Setelah itu karyawan hanya bisa absen masuk/keluar di dalam radius itu, dan HP karyawan harus mengizinkan akses lokasi. Lokasi tiap absen tampil di Riwayat sesi. **Matikan cek lokasi** untuk menonaktifkannya.
- **Karyawan:** isi email dan buat password, lalu ketuk **Daftar akun baru** (sekali saja). Setelah itu cukup ketuk **Masuk**. Isi nama sekali, lalu tekan **Masuk/Keluar** dan ambil selfie.
- **Lapor ke grup WhatsApp:** setelah absen, muncul tombol hijau **Lapor ke grup WA**. Pesan laporan sudah terisi otomatis; karyawan memilih grup toko lalu ketuk Kirim. Tombol tetap muncul sampai diketuk.
- **Lupa password:** isi email lalu ketuk **Lupa password**. Link ganti password dikirim ke email.
- **Owner** yang masuk dengan email & password harus memverifikasi emailnya sekali.
- Tombol **Masuk dengan Google** tetap ada, tapi di iPhone sering gagal. Gunakan email & password.
- Jam di HP karyawan harus **otomatis** (tidak diubah manual). Kalau selisihnya lebih dari 5 menit, absen ditolak.

## Keamanan
- Karyawan hanya bisa melihat datanya sendiri.
- Karyawan tidak bisa mengubah jam masuk, menghapus sesi, atau melihat dan mengubah gaji.
- Hanya owner yang bisa melihat semua data, mengisi gaji, dan menghapus sesi.
- Isi `config.js` boleh terlihat publik. Yang melindungi data adalah aturan di `firestore.rules`.

## Aplikasi lain di repo ini

- **Catatan Tahsin** (folder `tahsin/`): pencatatan kesalahan bacaan & nilai murid tahsin Al-Qur'an. Alamat: `https://NAMA-AKUN.github.io/brastelur-absensi/tahsin/`. Panduan: `tahsin/PANDUAN.md`.
