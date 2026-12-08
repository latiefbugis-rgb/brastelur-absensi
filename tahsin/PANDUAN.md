# Catatan Tahsin – Penilaian Bacaan Al-Qur'an

Aplikasi HP untuk ustadz/ustadzah tahsin: dengarkan voice note setoran murid, ketuk kata yang salah dibaca pada teks Al-Qur'an, lalu nilai dan hurufnya dihitung otomatis dan bisa langsung dikirim ke WhatsApp.

- **Tidak perlu login, tidak perlu Firebase.** Data tersimpan di HP/laptop yang dipakai.
- **Bisa offline.** Teks Al-Qur'an (Rasm Utsmani, riwayat Hafs, 6.236 ayat) sudah ada di dalam aplikasi.
- **Alamat:** `https://NAMA-AKUN.github.io/brastelur-absensi/tahsin/` (ikut GitHub Pages repo ini, tidak perlu pengaturan tambahan).

## Alur pakai

1. **Murid & tanggal** – pilih murid (atau *+ Tambah murid baru…*).
2. **Bacaan yang disetor** – pilih surah, ayat dari–sampai.
3. **Audio setoran** – ambil voice note dari grup WhatsApp (lihat di bawah), lalu putar. Ada tombol mundur/maju 5 detik dan pelambat (0,75× / 0,5×).
4. **Tandai kesalahan** – ketuk kata yang salah (boleh beberapa kata sekaligus), ketuk **Catat kesalahan**, pilih jenis dan tingkatnya. Audio otomatis berhenti saat Anda mengetuk kata dan menit audionya ikut dicatat, lalu audio berlanjut setelah disimpan.
   - **Kutip dari aplikasi Al-Qur'an:** salin kata dari aplikasi Al-Qur'an mana pun, buka *📋 Tempel kutipan*, tempel, ketuk **Cari**. Kata langsung ditemukan dan dipilih, bahkan dari surah lain. Tulisan utsmani maupun biasa (imla'i) sama-sama bisa.
   - **Kesalahan umum** (misal tersendat, tidak terkait kata tertentu) pakai tombol *+ Kesalahan umum*.
5. **Simpan penilaian** – muncul laporan yang siap dikirim lewat **WhatsApp**, **Bagikan**, atau **Salin**.

## Aturan nilai (bisa diubah di ⚙️ Pengaturan)

| | Bawaan |
|---|---|
| Nilai awal | 100 |
| Kesalahan **jali** (berat: makhraj, harakat, huruf tertukar/hilang) | −3 |
| Kesalahan **khafi** (ringan: mad, ghunnah, dengung, qalqalah, tafkhim, waqaf, kelancaran, dll.) | −2 |
| Nilai terendah | 0 |

Tingkat jali/khafi terisi otomatis sesuai jenis kesalahan, tapi bisa diganti per kesalahan.

| Huruf | Rentang nilai |
|---|---|
| A | 91–100 |
| B | 81–90 |
| C | 71–80 |
| D | 61–70 |
| E | 0–60 |

Huruf dan batasnya bisa ditambah/diubah (misal A+, A, B+…).

## Mengambil voice note dari grup WhatsApp

- **Android:** pasang aplikasi ke layar utama dulu (Chrome → menu ⋮ → *Install app / Tambahkan ke layar utama*). Lalu di WhatsApp: tekan lama voice note → ikon **Bagikan** → pilih **Tahsin**. Aplikasi terbuka dengan audio sudah termuat.
- **iPhone:** di WhatsApp, tekan lama voice note → **Teruskan** → ikon Bagikan → **Simpan ke File**. Di aplikasi, ketuk **📂 Pilih audio** lalu ambil dari File. (Voice note WhatsApp berformat .opus; butuh iOS 17 ke atas agar bisa diputar.)
- **Laptop:** buka WhatsApp Web, unduh voice note, lalu **📂 Pilih audio**.

Audio hanya disimpan sementara selama penilaian berlangsung dan dihapus setelah penilaian disimpan (file asli di WhatsApp tidak terpengaruh).

## Menu lain

- **👥 Murid** – daftar murid, jumlah setoran, rata-rata nilai, dan riwayat per murid.
- **🗂️ Riwayat** – semua penilaian; bisa dibuka ulang, diubah, dihapus, dikirim lagi ke WhatsApp, atau diunduh sebagai **rekap Excel (CSV)**.
- **⚙️ Pengaturan** – nama ustadz & kelas (muncul di laporan), aturan nilai, dan **cadangan data**.

## Penting: cadangan data

Karena data hanya ada di perangkat ini, **unduh cadangan secara berkala** (⚙️ Pengaturan → *Unduh cadangan*) lalu simpan, misalnya kirim ke WhatsApp sendiri atau Google Drive. File yang sama dipakai untuk memindahkan data ke HP baru (*Pulihkan*). Menghapus data browser/riwayat situs akan menghapus data aplikasi.

## Isi folder

| File | Fungsi |
|---|---|
| `index.html` | Tampilan |
| `app.js` | Cara kerja aplikasi |
| `quran.json` | Teks Al-Qur'an |
| `amiri-quran.woff2` | Huruf Arab Al-Qur'an |
| `sw.js`, `manifest.json`, `icon-*.png` | Supaya bisa dipasang di HP, offline, dan menerima audio dari WhatsApp |

## Sumber

- Teks Al-Qur'an: Rasm Utsmani riwayat Hafs dari *The Noble Qur'an Encyclopedia* (quranenc.com) melalui proyek [quran-json](https://github.com/risan/quran-json), lisensi CC BY-SA 4.0.
- Huruf: [Amiri Quran](https://github.com/aliftype/amiri), SIL Open Font License (`LICENSE-font.txt`).
