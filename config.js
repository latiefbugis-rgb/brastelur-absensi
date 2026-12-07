/*
  PENGATURAN APLIKASI
  Ganti tulisan "GANTI..." di bawah ini sesuai panduan (PANDUAN.md).
*/

// 1) Salin dari Firebase Console > Project settings > Your apps > firebaseConfig
window.FIREBASE_CONFIG = {
  apiKey: "AIzaSyCsinp_VYIjgu90FF4S0BBVq04rccxp-8o",
  authDomain: "absensi-pegawai-fa696.firebaseapp.com",
  projectId: "absensi-pegawai-fa696",
  storageBucket: "absensi-pegawai-fa696.firebasestorage.app",
  messagingSenderId: "333385781476",
  appId: "1:333385781476:web:5aff8fabfa7d88308d9cf1"
};

// 2) Email Gmail owner (boleh lebih dari satu). Email ini yang bisa melihat rekap & gaji.
//    Email yang sama harus ditulis juga di file firestore.rules.
window.OWNER_EMAILS = ["superteambrastelur@gmail.com"];

// 3) Nama toko
window.NAMA_TOKO = "BRAS TELUR";
