/* BRAS TELUR - Absensi Karyawan
   Data disimpan di Firebase (Firestore), login dengan akun Google. */

var $ = function (i) { return document.getElementById(i); };
function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
function p2(n) { return String(n).padStart(2, '0'); }
function hms(s) { s = Math.max(0, Math.floor(s)); return p2(Math.floor(s / 3600)) + ':' + p2(Math.floor(s % 3600 / 60)) + ':' + p2(s % 60); }
function dk(ts) { var d = new Date(ts); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); }
function mk(ts) { return dk(ts).slice(0, 7); }
function tm(ts) { var d = new Date(ts); return p2(d.getHours()) + ':' + p2(d.getMinutes()) + ':' + p2(d.getSeconds()); }
function rp(n) { return 'Rp' + Math.round(n).toLocaleString('id-ID'); }
function img(u) { return typeof u === 'string' && u.indexOf('data:image/jpeg;base64,') === 0 ? u : ''; }
function monthRange(m) { var y = +m.slice(0, 4), mo = +m.slice(5, 7) - 1; return [new Date(y, mo, 1).getTime(), new Date(y, mo + 1, 1).getTime()]; }
var tmr; function msg(x) { var t = $('tt'); t.textContent = x; t.style.display = 'inline-block'; clearTimeout(tmr); tmr = setTimeout(function () { t.style.display = 'none'; }, 3500); }
function say(h) { $('app').innerHTML = '<div class="c">' + h + '</div>'; }
function errText(e) {
  var c = e && e.code || 'error';
  if (c === 'permission-denied') return 'Ditolak. Pastikan Anda berada di toko dan jam HP otomatis, lalu coba lagi.';
  if (c === 'unavailable') return 'Tidak ada internet.';
  return c;
}

/* ---------- lokasi ---------- */
var store = null, loc = null; // store = config/store { lat, lng, r, dLat, dLng }
function distM(a1, o1, a2, o2) {
  var R = 6371000, t = Math.PI / 180, dA = (a2 - a1) * t, dO = (o2 - o1) * t;
  var h = Math.sin(dA / 2) * Math.sin(dA / 2) + Math.cos(a1 * t) * Math.cos(a2 * t) * Math.sin(dO / 2) * Math.sin(dO / 2);
  return Math.round(2 * R * Math.asin(Math.sqrt(h)));
}
function jarak(m) { return m < 1000 ? m + ' m' : (m / 1000).toFixed(1).replace('.', ',') + ' km'; }
function getPos(ok, fail) {
  if (!navigator.geolocation) { fail('Lokasi tidak didukung di HP ini.'); return; }
  navigator.geolocation.getCurrentPosition(function (p) { ok(p.coords); }, function (e) {
    if (e.code === 1) fail('Izin lokasi ditolak. Buka Pengaturan HP → izinkan Lokasi untuk browser/aplikasi ini, lalu coba lagi.');
    else fail('Lokasi tidak ditemukan. Nyalakan GPS/Lokasi lalu coba lagi.');
  }, { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 });
}
function locTag(lat, d) {
  if (lat == null) return '';
  return '<div class="bd' + (d != null && store && d > store.r ? ' w' : '') + '">📍 ' + (d == null ? 'lokasi tercatat' : (store && d <= store.r ? 'di toko (' + jarak(d) + ')' : jarak(d) + ' dari toko')) + '</div>';
}

var toko = window.NAMA_TOKO || 'BRAS TELUR';
$('ttl').textContent = '🟢 ' + toko;
document.title = toko + ' - Absensi Karyawan';

var auth = null, db = null, user = null, uid = null, isAdmin = false;
var me = null, myItems = [], mon = mk(Date.now());
var staff = [], rates = {}, items = {}, subs = {}, selEmp = null;
var stream = null, pend = null, unsubs = [], busy = false;

function secs(list, fn) { var t = 0, n = Date.now(); list.forEach(function (s) { if (fn(s.in)) t += ((s.out || n) - s.in) / 1000; }); return t; }
function sess(s, delBtn) {
  if (s.manual) {
    return '<div class="s"><div><div>' + dk(s.in).slice(8) + '/' + dk(s.in).slice(5, 7) + ' ' + tm(s.in).slice(0, 5) + ' → ' + tm(s.out).slice(0, 5) + ' <span class="tag">manual</span></div>' +
      '<div class="mu">' + hms((s.out - s.in) / 1000) + (s.note ? ' · ' + esc(s.note) : '') + '</div></div>' +
      (delBtn ? '<button class="o sm" data-mdel="' + esc(s._id) + '">' + (mOk === s._id ? 'Yakin?' : 'Hapus') + '</button>' : '') + '</div>';
  }
  var a = img(s.pin), b = img(s.pout);
  return '<div class="s">' + (a ? '<img alt="Foto masuk" src="' + a + '">' : '') + (b ? '<img alt="Foto keluar" src="' + b + '">' : '') +
    '<div><div>' + dk(s.in).slice(8) + '/' + dk(s.in).slice(5, 7) + ' ' + tm(s.in) + ' → ' + (s.out ? tm(s.out) : '…') + '</div><div class="mu">' + hms(((s.out || Date.now()) - s.in) / 1000) + '</div>' +
    '<div class="bd' + (s.gin ? '' : ' w') + '">Masuk: ' + (s.gin ? 'seragam hijau ✓' : '⚠ hijau tidak jelas') + '</div>' + locTag(s.lat, s.dist) +
    (s.out ? '<div class="bd' + (s.gout ? '' : ' w') + '">Keluar: ' + (s.gout ? 'seragam hijau ✓' : '⚠ hijau tidak jelas') + '</div>' + locTag(s.olat, s.odist) : '') + '</div>' +
    (delBtn ? '<button class="o sm" data-del="' + esc(s._id) + '">Hapus</button>' : '') + '</div>';
}

/* ---------- kamera ---------- */
function greenOK(c) {
  var x = c.getContext('2d'), w = c.width, h = c.height, im = x.getImageData(w * .25, h * .55, w * .5, h * .4).data, g = 0, n = 0;
  for (var i = 0; i < im.length; i += 16) { n++; var r = im[i], gg = im[i + 1], b = im[i + 2]; if (gg > 60 && gg > r * 1.15 && gg > b * 1.15) g++; }
  return g / n > 0.15;
}
function fromImg(el) {
  var c = document.createElement('canvas'), W = 240, H = 320; c.width = W; c.height = H;
  var x = c.getContext('2d'), sw = el.videoWidth || el.naturalWidth, sh = el.videoHeight || el.naturalHeight, sr = W / H, ir = sw / sh, cw = sw, ch = sh, cx = 0, cy = 0;
  if (ir > sr) { cw = sh * sr; cx = (sw - cw) / 2; } else { ch = sw / sr; cy = (sh - ch) / 2; }
  x.drawImage(el, cx, cy, cw, ch, 0, 0, W, H);
  return { img: c.toDataURL('image/jpeg', .55), green: greenOK(c) };
}
function stopCam() { if (stream) { stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; } $('m').style.display = 'none'; $('snap').textContent = 'Ambil foto'; delete $('snap').dataset.fb; }
function fallback() { $('v').style.display = 'none'; $('snap').textContent = 'Buka kamera'; $('snap').dataset.fb = '1'; }
function absen(k) {
  if (busy) return;
  if (!store) { loc = null; shoot(k); return; } // lokasi toko belum diatur owner: tanpa cek lokasi
  busy = true; msg('Mencari lokasi Anda…');
  getPos(function (c) {
    busy = false;
    var d = distM(c.latitude, c.longitude, store.lat, store.lng);
    if (d > store.r) { msg('Anda di luar toko (' + jarak(d) + ' dari toko). Absen hanya bisa di toko.'); return; }
    loc = c; loc.dist = d; shoot(k);
  }, function (t) { busy = false; msg(t); });
}
function shoot(k) {
  pend = k; $('m').style.display = 'flex'; $('v').style.display = 'block';
  if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia)
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false }).then(function (s) { stream = s; $('v').srcObject = s; $('v').play(); }).catch(fallback);
  else fallback();
}
function myCol() { return db.collection('sessions/' + uid + '/items'); }
function openItem() { return myItems.find(function (s) { return s.out == null; }); }
function done(r) {
  stopCam(); if (busy) return; busy = true;
  var now = Date.now(), kind = pend, p;
  var L = loc ? { lat: loc.latitude, lng: loc.longitude, acc: Math.round(loc.accuracy || 0), dist: loc.dist == null ? (store ? distM(loc.latitude, loc.longitude, store.lat, store.lng) : null) : loc.dist } : null;
  if (kind === 'in') {
    var d = { in: now, out: null, pin: r.img, gin: r.green };
    if (L) { d.lat = L.lat; d.lng = L.lng; d.acc = L.acc; d.dist = L.dist; }
    p = myCol().doc('s' + now).set(d);
  } else {
    var o = openItem(); if (!o) { busy = false; return; }
    var u = { out: now, pout: r.img, gout: r.green };
    if (L) { u.olat = L.lat; u.olng = L.lng; u.oacc = L.acc; u.odist = L.dist; }
    p = myCol().doc(o._id).update(u);
  }
  loc = null;
  msg('Menyimpan…');
  p.then(function () { msg(kind === 'in' ? 'Absen masuk tersimpan ✓' : 'Absen keluar tersimpan ✓'); })
    .catch(function (e) { msg('Gagal menyimpan: ' + errText(e)); })
    .then(function () { busy = false; });
}
$('snap').onclick = function () { if (this.dataset.fb) { $('f').click(); return; } var v = $('v'); if (v.videoWidth) done(fromImg(v)); };
$('f').onchange = function () { var f = this.files[0]; if (!f) return; var im = new Image(); im.onload = function () { done(fromImg(im)); }; im.src = URL.createObjectURL(f); this.value = ''; };
$('cancel').onclick = stopCam;

/* ---------- login ---------- */
function authErr(e) {
  var c = e && e.code || '';
  var M = {
    'auth/invalid-email': 'Format email salah.',
    'auth/missing-password': 'Isi password.',
    'auth/weak-password': 'Password minimal 6 karakter.',
    'auth/email-already-in-use': 'Email ini sudah terdaftar. Ketuk "Masuk", atau "Lupa password" kalau lupa.',
    'auth/invalid-credential': 'Email atau password salah.',
    'auth/invalid-login-credentials': 'Email atau password salah.',
    'auth/wrong-password': 'Email atau password salah.',
    'auth/user-not-found': 'Email belum terdaftar. Ketuk "Daftar akun baru".',
    'auth/too-many-requests': 'Terlalu banyak percobaan. Tunggu beberapa menit.',
    'auth/network-request-failed': 'Tidak ada internet.',
    'auth/operation-not-allowed': 'Cara login ini belum diaktifkan di Firebase.',
    'auth/popup-blocked': 'Jendela login Google diblokir. Pakai email & password saja.',
    'auth/operation-not-supported-in-this-environment': 'Login Google tidak bisa di sini. Pakai email & password saja.'
  };
  return M[c] || ('Gagal: ' + c);
}
function renderLogin() {
  $('sub').textContent = 'Absensi Karyawan';
  $('logout').style.display = 'none';
  say('<b>Masuk</b><div class="mu">Pakai email dan password. Karyawan baru: isi email & buat password, lalu ketuk <b>Daftar akun baru</b>.</div>' +
    '<label>Email</label><input id="em" type="email" autocomplete="username" inputmode="email" autocapitalize="off" placeholder="nama@gmail.com">' +
    '<label>Password</label><input id="pw" type="password" autocomplete="current-password" placeholder="minimal 6 karakter">' +
    '<button id="lg" style="width:100%;margin-top:10px">Masuk</button>' +
    '<div class="r" style="margin-top:8px"><button id="rg" class="o">Daftar akun baru</button><button id="fp" class="o">Lupa password</button></div>' +
    '<div class="mu" style="text-align:center;margin:14px 0 6px">atau</div>' +
    '<button id="gl" class="o" style="width:100%">Masuk dengan Google</button>');
  function cred() { return [$('em').value.trim(), $('pw').value]; }
  function busyBtn(b, on) { $('lg').disabled = $('rg').disabled = $('fp').disabled = on; }
  $('lg').onclick = function () {
    var c = cred(); if (!c[0]) { msg('Isi email.'); return; }
    busyBtn(this, true);
    auth.signInWithEmailAndPassword(c[0], c[1]).catch(function (e) { msg(authErr(e)); busyBtn(null, false); });
  };
  $('rg').onclick = function () {
    var c = cred(); if (!c[0]) { msg('Isi email.'); return; }
    busyBtn(this, true);
    auth.createUserWithEmailAndPassword(c[0], c[1]).catch(function (e) { msg(authErr(e)); busyBtn(null, false); });
  };
  $('fp').onclick = function () {
    var c = cred(); if (!c[0]) { msg('Isi email dulu, lalu ketuk Lupa password.'); return; }
    auth.sendPasswordResetEmail(c[0]).then(function () { msg('Link ganti password dikirim ke ' + c[0] + '. Cek email (juga folder Spam).'); })
      .catch(function (e) { msg(authErr(e)); });
  };
  $('gl').onclick = function () {
    var p = new firebase.auth.GoogleAuthProvider();
    p.setCustomParameters({ prompt: 'select_account' });
    // sengaja tanpa signInWithRedirect: di iPhone cara itu gagal ("missing initial state")
    auth.signInWithPopup(p).catch(function (e) {
      var c = e && e.code;
      if (c !== 'auth/popup-closed-by-user' && c !== 'auth/cancelled-popup-request') msg(authErr(e));
    });
  };
}
/* Owner yang masuk dengan email+password wajib verifikasi email sekali */
function renderVerify(u) {
  $('sub').textContent = 'Verifikasi email owner';
  $('logout').style.display = '';
  say('<b>Verifikasi email</b><div class="mu">Demi keamanan, email owner <b>' + esc(u.email) + '</b> harus diverifikasi sekali. Ketuk tombol di bawah, buka email dari Firebase (cek juga folder Spam), ketuk link-nya, lalu kembali ke sini.</div>' +
    '<button id="vs" style="width:100%;margin-top:10px">Kirim email verifikasi</button>' +
    '<button id="vd" class="o" style="width:100%;margin-top:8px">Saya sudah verifikasi</button>');
  $('vs').onclick = function () { u.sendEmailVerification().then(function () { msg('Email verifikasi terkirim.'); }).catch(function (e) { msg(authErr(e)); }); };
  $('vd').onclick = function () {
    u.reload().then(function () { return u.getIdToken(true); }).then(function () {
      if (auth.currentUser.emailVerified) { stopAll(); start(auth.currentUser); } else msg('Belum terverifikasi. Ketuk link di email dulu.');
    }).catch(function (e) { msg(authErr(e)); });
  };
}
$('logout').onclick = function () { auth.signOut(); };

/* ---------- tampilan karyawan ---------- */
/* ---------- lapor ke grup WhatsApp ---------- */
function lastEvent() { // absen terakhir (masuk/pulang) dalam 12 jam terakhir
  var L = myItems.slice().sort(function (a, b) { return Math.max(b.in, b.out || 0) - Math.max(a.in, a.out || 0); })[0];
  if (!L) return null;
  var ev = L.out ? { k: 'out', t: L.out, s: L } : { k: 'in', t: L.in, s: L };
  if (Date.now() - ev.t > 12 * 3600000) return null;
  ev.key = 'wa:' + uid + ':' + L._id + ':' + ev.k;
  return ev;
}
function waReported(ev) { try { return localStorage.getItem(ev.key) === '1'; } catch (e) { return false; } }
function waText(ev) {
  var s = ev.s, masuk = ev.k === 'in', d = masuk ? s.dist : s.odist, lat = masuk ? s.lat : s.olat, g = masuk ? s.gin : s.gout;
  var tgl = new Date(ev.t).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' });
  var t = (masuk ? '✅ *' : '🏁 *') + me.name + '* absen ' + (masuk ? 'MASUK' : 'PULANG') + '\n' +
    '🕗 ' + tm(ev.t).slice(0, 5) + ' · ' + tgl + '\n';
  if (!masuk) t += '⏱️ Lama kerja: ' + hms((s.out - s.in) / 1000).slice(0, 5) + ' jam\n';
  t += '📍 ' + (lat == null ? 'tanpa cek lokasi' : d == null ? 'lokasi tercatat' : (store && d <= store.r ? 'di toko' : 'dari toko') + ' (' + jarak(d) + ')') + '\n';
  t += '👕 ' + (g ? 'seragam hijau ✓' : '⚠ hijau tidak jelas') + '\n— ' + toko;
  return t;
}
function waCard() {
  var ev = lastEvent(); if (!ev || waReported(ev)) return '';
  return '<div class="c wa"><b>📣 Laporkan ke grup WhatsApp</b><div class="mu">Absen ' + (ev.k === 'in' ? 'masuk' : 'pulang') + ' jam ' + tm(ev.t).slice(0, 5) + ' sudah tersimpan. Ketuk tombol di bawah, pilih grup toko, lalu ketuk Kirim.</div>' +
    '<a id="wa" class="btn" href="https://wa.me/?text=' + encodeURIComponent(waText(ev)) + '" target="_blank" rel="noopener">Lapor ke grup WA</a></div>';
}

function renderEmp() {
  if (!me) {
    say('<b>Selamat datang</b><div class="mu">Isi nama Anda sekali saja. Nama ini yang dilihat owner.</div><input id="nm" maxlength="40" placeholder="Nama lengkap" style="margin-top:8px" value="' + esc(user.displayName || '') + '"><button id="sv" style="width:100%;margin-top:8px">Simpan</button>');
    $('sv').onclick = function () {
      var n = $('nm').value.trim(); if (!n) { msg('Isi nama dulu.'); return; }
      db.doc('staff/' + uid).set({ name: n, email: user.email || '' }).catch(function (e) { msg('Gagal: ' + errText(e)); });
    };
    return;
  }
  var o = openItem(), td = dk(Date.now());
  var h = waCard() + '<div class="c"><b>' + esc(me.name) + '</b><div id="st" style="margin-top:4px">' + (o ? '<span class="live">Sedang bekerja sejak ' + tm(o.in).slice(0, 5) + '</span>' : '<span class="mu">Belum masuk</span>') + '</div>' +
    '<div class="r" style="margin-top:8px"><button id="bin"' + (o ? ' disabled' : '') + '>Masuk</button><button id="bout" class="d"' + (o ? '' : ' disabled') + '>Keluar</button></div></div>' +
    '<div class="c"><div class="mu">Hari ini</div><div class="big" id="dt">00:00:00</div>' +
    '<div class="mu" style="margin-top:8px">Total bulan <span id="ml"></span></div><div class="big" id="mt">00:00:00</div></div>' +
    '<div class="c"><b>Sesi hari ini</b>';
  var L = myItems.filter(function (s) { return dk(s.in) === td; }).sort(function (a, b) { return b.in - a.in; });
  h += L.length ? L.map(function (s) { return sess(s, false); }).join('') : '<div class="mu" style="padding:8px 0">Belum ada sesi hari ini.</div>';
  h += '</div><div class="mu">Pakai kaos hijau dan selfie dengan latar toko ' + esc(toko) + '.</div>';
  $('app').innerHTML = h;
  if ($('wa')) $('wa').onclick = function () {
    var ev = lastEvent(); if (ev) try { localStorage.setItem(ev.key, '1'); } catch (e) { }
    setTimeout(renderEmp, 800);
  };
  $('bin').onclick = function () { if (!openItem()) absen('in'); };
  $('bout').onclick = function () { if (openItem()) absen('out'); };
  tickEmp();
}
function tickEmp() {
  if (!$('dt')) return; var n = Date.now(), td = dk(n), cm = mk(n);
  $('dt').textContent = hms(secs(myItems, function (t) { return dk(t) === td; }));
  $('mt').textContent = hms(secs(myItems, function (t) { return mk(t) === cm; }));
  $('ml').textContent = new Date(n).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
}

/* ---------- tampilan owner ---------- */
function subItems(id) {
  if (subs[id]) return;
  var r = monthRange(mon);
  subs[id] = db.collection('sessions/' + id + '/items').where('in', '>=', r[0]).where('in', '<', r[1]).onSnapshot(function (snap) {
    items[id] = snap.docs.map(function (d) { var x = Object.assign({}, d.data()); x._id = d.id; return x; });
    renderOwner();
  }, function () { });
}
function resubAll() {
  Object.keys(subs).forEach(function (k) { subs[k](); }); subs = {}; items = {};
  staff.forEach(function (e) { subItems(e.id); });
}
/* kasbon disimpan di dokumen rates/{uid} (hanya owner yang bisa baca/tulis):
   { rate: 15000, kasbon: { k123: { amt: 50000, date: <ms>, note: "..." } } } */
var delOk = null, kbOk = null, mOk = null, ownerOn = false, srR = '150', srOk = false;
/* jam kerja yang diinput manual oleh owner: rates/{uid}.manual = { m123: { in: <ms>, out: <ms>, note: "" } } */
var mi = { emp: null, date: '', tin: '08:00', tout: '17:00', note: '' };
function manualOf(id, m) {
  var M = ((rates[id] || {}).manual) || {};
  return Object.keys(M).map(function (k) { var x = Object.assign({}, M[k]); x._id = k; x.manual = true; return x; })
    .filter(function (x) { return +x.in > 0 && +x.out > +x.in && mk(x.in) === m; });
}
function allOf(id) { return (items[id] || []).concat(manualOf(id, mon)); }
var kb = { emp: null, date: '', amt: '', note: '' };
function kasbonOf(id, m) {
  var K = ((rates[id] || {}).kasbon) || {};
  return Object.keys(K).map(function (k) { var x = Object.assign({}, K[k]); x._id = k; return x; })
    .filter(function (x) { return x && +x.amt > 0 && mk(x.date) === m; })
    .sort(function (a, b) { return b.date - a.date; });
}
function sum(L) { return L.reduce(function (t, x) { return t + (+x.amt || 0); }, 0); }
function todayIn(m) { var t = dk(Date.now()); return t.slice(0, 7) === m ? t : m + '-01'; }
function renderOwner(force) {
  var ae = document.activeElement;
  if (!force && ae && ae !== document.body && /^(INPUT|SELECT|TEXTAREA)$/.test(ae.tagName)) return;
  var gK = 0, gB = 0, gS = 0, rows = '';
  staff.forEach(function (e) {
    var L = allOf(e.id), s = secs(L, function (t) { return mk(t) === mon; }), r = +((rates[e.id] || {}).rate) || 0;
    var kotor = Math.round(s / 3600 * r), KL = kasbonOf(e.id, mon), kas = sum(KL), sisa = kotor - kas;
    gK += kotor; gB += kas; gS += sisa;
    var onl = L.some(function (x) { return x.out == null; });
    rows += '<div class="e"><div class="r"><div><b>' + esc(e.name) + '</b> ' + (onl ? '<span class="live">sedang kerja</span>' : '') + '<div class="mu">Jam kerja: ' + hms(s) + '</div></div>' +
      '<div><label style="margin-top:0">Gaji per jam (Rp)</label><input type="number" min="0" inputmode="numeric" data-r="' + esc(e.id) + '" value="' + (r || '') + '"></div></div>' +
      '<table class="pay"><tr><td>Gaji kotor</td><td>' + rp(kotor) + '</td></tr>' +
      '<tr><td>Kasbon' + (KL.length ? ' (' + KL.length + '×)' : '') + '</td><td class="neg">− ' + rp(kas) + '</td></tr>' +
      '<tr class="tot"><td>Sisa gaji</td><td' + (sisa < 0 ? ' class="neg"' : '') + '>' + rp(sisa) + '</td></tr></table></div>';
  });
  if (!selEmp && staff.length) selEmp = staff[0].id;
  if (!kb.emp && staff.length) kb.emp = staff[0].id;
  if (!mi.emp && staff.length) mi.emp = staff[0].id;
  if (!mi.date || mi.date.slice(0, 7) !== mon) mi.date = todayIn(mon);
  if (!kb.date || kb.date.slice(0, 7) !== mon) kb.date = todayIn(mon);
  var opts = function (sel) { return staff.map(function (e) { return '<option value="' + esc(e.id) + '"' + (e.id === sel ? ' selected' : '') + '>' + esc(e.name) + '</option>'; }).join(''); };
  var L2 = allOf(selEmp).filter(function (s) { return mk(s.in) === mon; }).sort(function (a, b) { return b.in - a.in; });
  var KL2 = kb.emp ? kasbonOf(kb.emp, mon) : [];
  var h = '<div class="c"><div class="r"><div><label>Bulan</label><input id="mon" type="month" value="' + esc(mon) + '"></div></div>' +
    (rows || '<div class="mu" style="padding:8px 0">Belum ada karyawan yang mendaftar. Kirim alamat aplikasi ini ke karyawan, lalu minta mereka mendaftar dan mengisi nama.</div>') +
    '<div class="e"><table class="pay"><tr><td>Total gaji kotor</td><td>' + rp(gK) + '</td></tr><tr><td>Total kasbon</td><td class="neg">− ' + rp(gB) + '</td></tr></table>' +
    '<span class="mu">Total sisa gaji dibayar</span><div class="big">' + rp(gS) + '</div></div></div>';
  h += '<div class="c"><b>Lokasi toko</b>' + (store
      ? '<div class="mu">Sudah diatur. Karyawan hanya bisa absen dalam radius <b>' + store.r + ' m</b> dari titik ini. <a href="https://maps.google.com/?q=' + store.lat + ',' + store.lng + '" target="_blank" rel="noopener">Lihat di peta</a></div>'
      : '<div class="mu">Belum diatur. Saat ini karyawan bisa absen dari mana saja.</div>') +
    '<label>Radius (meter)</label><input id="srr" type="number" min="50" max="2000" inputmode="numeric" value="' + esc(srR) + '">' +
    '<button id="srs" style="width:100%;margin-top:10px">' + (store ? 'Perbarui' : 'Simpan') + ' lokasi toko (saya sedang di toko)</button>' +
    (store ? '<button id="srx" class="o" style="width:100%;margin-top:8px">' + (srOk ? 'Yakin matikan?' : 'Matikan cek lokasi') + '</button>' : '') + '</div>';
  if (staff.length) {
    h += '<div class="c"><b>Input jam kerja manual</b><div class="mu">Untuk hari yang belum tercatat di aplikasi (mis. lupa absen).</div>' +
      '<label>Karyawan</label><select id="mie">' + opts(mi.emp) + '</select>' +
      '<label>Tanggal</label><input id="mid" type="date" value="' + esc(mi.date) + '">' +
      '<div class="r"><div><label>Jam masuk</label><input id="mii" type="time" value="' + esc(mi.tin) + '"></div>' +
      '<div><label>Jam keluar</label><input id="mio" type="time" value="' + esc(mi.tout) + '"></div></div>' +
      '<label>Keterangan (boleh kosong)</label><input id="min" maxlength="60" placeholder="mis. belum pakai aplikasi" value="' + esc(mi.note) + '">' +
      '<button id="mis" style="width:100%;margin-top:10px">Simpan jam kerja</button>' +
      '<div class="mu" style="margin-top:8px">Hasilnya muncul di <b>Riwayat sesi</b> dengan tanda <span class="tag">manual</span>.</div></div>';
    h += '<div class="c"><b>Catat kasbon</b>' +
      '<label>Karyawan</label><select id="kbe">' + opts(kb.emp) + '</select>' +
      '<div class="r"><div><label>Tanggal</label><input id="kbd" type="date" value="' + esc(kb.date) + '"></div>' +
      '<div><label>Jumlah (Rp)</label><input id="kba" type="number" min="1" inputmode="numeric" placeholder="50000" value="' + esc(kb.amt) + '"></div></div>' +
      '<label>Keterangan (boleh kosong)</label><input id="kbn" maxlength="60" placeholder="mis. biaya berobat" value="' + esc(kb.note) + '">' +
      '<button id="kbs" style="width:100%;margin-top:10px">Simpan kasbon</button>' +
      '<div class="mu" style="margin-top:10px">Kasbon ' + esc((staff.find(function (e) { return e.id === kb.emp; }) || {}).name || '') + ' bulan ini: <b>' + rp(sum(KL2)) + '</b></div>' +
      KL2.map(function (x) {
        return '<div class="s"><div><div>' + dk(x.date).slice(8) + '/' + dk(x.date).slice(5, 7) + ' · <b>' + rp(x.amt) + '</b></div>' + (x.note ? '<div class="mu">' + esc(x.note) + '</div>' : '') + '</div>' +
          '<button class="o sm" data-kdel="' + esc(x._id) + '">' + (kbOk === x._id ? 'Yakin?' : 'Hapus') + '</button></div>';
      }).join('') + '</div>';
  }
  h += '<div class="c"><b>Riwayat sesi</b>' + (staff.length ? '<select id="ds" style="margin-top:6px">' + opts(selEmp) + '</select>' : '') +
    (L2.length ? L2.map(function (s) { return sess(s, true); }).join('') : '<div class="mu" style="padding:8px 0">Tidak ada sesi di bulan ini.</div>') + '</div>';
  $('app').innerHTML = h;
  Array.prototype.forEach.call(document.querySelectorAll('[data-del]'), function (b) { if (b.getAttribute('data-del') === delOk) b.textContent = 'Yakin?'; });

  $('srr').oninput = function () { srR = this.value; };
  $('srs').onclick = function () {
    var r = Math.round(+srR || 0); if (r < 50 || r > 2000) { msg('Radius antara 50 dan 2000 meter.'); return; }
    msg('Mencari lokasi…');
    getPos(function (c) {
      var m = r + 50; // kelonggaran untuk aturan keamanan
      db.doc('config/store').set({ lat: c.latitude, lng: c.longitude, r: r, dLat: m / 111320, dLng: m / (111320 * Math.cos(c.latitude * Math.PI / 180)), acc: Math.round(c.accuracy || 0), at: Date.now() })
        .then(function () { msg('Lokasi toko tersimpan ✓ (akurasi ±' + Math.round(c.accuracy || 0) + ' m)'); })
        .catch(function (e) { msg('Gagal: ' + errText(e)); });
    }, msg);
  };
  if ($('srx')) $('srx').onclick = function () {
    if (srOk) { srOk = false; db.doc('config/store').delete().catch(function (e) { msg('Gagal: ' + errText(e)); }); }
    else { srOk = true; this.textContent = 'Yakin matikan?'; }
  };
  $('mon').onchange = function () { mon = this.value || mk(Date.now()); resubAll(); this.blur(); renderOwner(true); };
  var ds = $('ds'); if (ds) ds.onchange = function () { selEmp = this.value; this.blur(); renderOwner(true); };
  Array.prototype.forEach.call(document.querySelectorAll('[data-r]'), function (inp) {
    inp.onchange = function () {
      var id = this.getAttribute('data-r'), v = Math.max(0, +this.value || 0);
      db.doc('rates/' + id).set({ rate: v }, { merge: true }).catch(function (e) { msg('Gagal: ' + errText(e)); });
    };
  });
  Array.prototype.forEach.call(document.querySelectorAll('[data-del]'), function (b) {
    b.onclick = function () {
      var id = this.getAttribute('data-del');
      if (delOk === id) { delOk = null; db.doc('sessions/' + selEmp + '/items/' + id).delete().catch(function (e) { msg('Gagal: ' + errText(e)); }); }
      else { delOk = id; this.textContent = 'Yakin?'; }
    };
  });
  if (!staff.length) return;
  $('mie').onchange = function () { mi.emp = this.value; this.blur(); renderOwner(true); };
  $('mid').oninput = $('mid').onchange = function () { mi.date = this.value; };
  $('mii').oninput = $('mii').onchange = function () { mi.tin = this.value; };
  $('mio').oninput = $('mio').onchange = function () { mi.tout = this.value; };
  $('min').oninput = function () { mi.note = this.value; };
  $('mis').onclick = function () {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(mi.date)) { msg('Isi tanggal.'); return; }
    if (!/^\d{2}:\d{2}/.test(mi.tin) || !/^\d{2}:\d{2}/.test(mi.tout)) { msg('Isi jam masuk dan jam keluar.'); return; }
    var d = mi.date.split('-'), a = mi.tin.split(':'), b = mi.tout.split(':');
    var tIn = new Date(+d[0], +d[1] - 1, +d[2], +a[0], +a[1]).getTime(), tOut = new Date(+d[0], +d[1] - 1, +d[2], +b[0], +b[1]).getTime();
    if (tOut <= tIn) tOut += 86400000; // keluar lewat tengah malam
    if (tOut > Date.now()) { msg('Jam keluar tidak boleh di masa depan.'); return; }
    if (tOut - tIn > 16 * 3600000) { msg('Lebih dari 16 jam. Periksa lagi jamnya.'); return; }
    var id = 'm' + Date.now(), upd = { manual: {} };
    upd.manual[id] = { in: tIn, out: tOut, note: mi.note.trim().slice(0, 60) };
    var dur = hms((tOut - tIn) / 1000).slice(0, 5);
    db.doc('rates/' + mi.emp).set(upd, { merge: true }).then(function () { msg('Jam kerja ' + dur + ' tersimpan ✓'); })
      .catch(function (e) { msg('Gagal: ' + errText(e)); });
    selEmp = mi.emp; mi.note = '';
    var nx = new Date(+d[0], +d[1] - 1, +d[2] + 1); var nk = dk(nx.getTime());
    if (nk.slice(0, 7) === mon && nx.getTime() <= Date.now()) mi.date = nk; // lanjut ke hari berikutnya
    renderOwner(true);
  };
  Array.prototype.forEach.call(document.querySelectorAll('[data-mdel]'), function (b) {
    b.onclick = function () {
      var id = this.getAttribute('data-mdel');
      if (mOk === id) { mOk = null; var u = {}; u['manual.' + id] = firebase.firestore.FieldValue.delete();
        db.doc('rates/' + selEmp).update(u).catch(function (e) { msg('Gagal: ' + errText(e)); }); }
      else { mOk = id; this.textContent = 'Yakin?'; }
    };
  });
  $('kbe').onchange = function () { kb.emp = this.value; kbOk = null; this.blur(); renderOwner(true); };
  $('kbd').oninput = function () { kb.date = this.value; };
  $('kba').oninput = function () { kb.amt = this.value; };
  $('kbn').oninput = function () { kb.note = this.value; };
  $('kbs').onclick = function () {
    var amt = Math.round(+kb.amt || 0);
    if (amt <= 0) { msg('Isi jumlah kasbon.'); return; }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(kb.date)) { msg('Isi tanggal.'); return; }
    var p = kb.date.split('-'), dt = new Date(+p[0], +p[1] - 1, +p[2], 12).getTime();
    var id = 'k' + Date.now(), upd = { kasbon: {} };
    upd.kasbon[id] = { amt: amt, date: dt, note: kb.note.trim().slice(0, 60) };
    var who = kb.emp;
    db.doc('rates/' + who).set(upd, { merge: true }).then(function () {
      msg('Kasbon ' + rp(amt) + ' tersimpan ✓');
    }).catch(function (e) { msg('Gagal: ' + errText(e)); });
    kb.amt = ''; kb.note = ''; renderOwner(true);
  };
  Array.prototype.forEach.call(document.querySelectorAll('[data-kdel]'), function (b) {
    b.onclick = function () {
      var id = this.getAttribute('data-kdel');
      if (kbOk === id) {
        kbOk = null; var u = {}; u['kasbon.' + id] = firebase.firestore.FieldValue.delete();
        db.doc('rates/' + kb.emp).update(u).catch(function (e) { msg('Gagal: ' + errText(e)); });
      } else { kbOk = id; this.textContent = 'Yakin?'; }
    };
  });
}

/* ---------- mulai ---------- */
setInterval(function () {
  if (!uid) return;
  if (isAdmin && ownerOn) renderOwner();
  else if (me) tickEmp();
}, 1000);

function stopAll() {
  unsubs.forEach(function (f) { try { f(); } catch (e) { } }); unsubs = [];
  Object.keys(subs).forEach(function (k) { subs[k](); }); subs = {};
  user = uid = me = null; store = null; isAdmin = false; ownerOn = false; kb = { emp: null, date: '', amt: '', note: '' }; delOk = kbOk = mOk = null; mi = { emp: null, date: '', tin: '08:00', tout: '17:00', note: '' }; myItems = []; staff = []; rates = {}; items = {}; selEmp = null;
}

function start(u) {
  user = u; uid = u.uid;
  var em = (u.email || '').toLowerCase();
  isAdmin = (window.OWNER_EMAILS || []).some(function (x) { return String(x).toLowerCase() === em; });
  if (isAdmin && !u.emailVerified) { renderVerify(u); return; }
  $('logout').style.display = '';
  unsubs.push(db.doc('config/store').onSnapshot(function (d) { store = d.exists ? d.data() : null; if (store) srR = String(store.r); srOk = false; if (ownerOn) renderOwner(true); }, function () { }));
  if (isAdmin) {
    ownerOn = true;
    $('sub').textContent = 'Owner · rekap dan gaji';
    unsubs.push(db.collection('staff').onSnapshot(function (snap) {
      staff = snap.docs.map(function (d) { return { id: d.id, name: (d.data() || {}).name || '(tanpa nama)' }; }).sort(function (a, b) { return a.name.localeCompare(b.name); });
      staff.forEach(function (e) { subItems(e.id); }); renderOwner();
    }, function (e) { say('Tidak bisa membaca data: ' + esc(errText(e)) + '<div class="mu">Pastikan email owner sudah ditulis di Firestore Rules.</div>'); }));
    unsubs.push(db.collection('rates').onSnapshot(function (snap) {
      rates = {}; snap.docs.forEach(function (d) { rates[d.id] = d.data(); }); renderOwner();
    }, function () { }));
    return;
  }
  $('sub').textContent = 'Absensi Karyawan';
  say('<span class="mu">Memuat…</span>');
  unsubs.push(db.doc('staff/' + uid).onSnapshot(function (s) { me = s.exists ? s.data() : null; renderEmp(); },
    function (e) { say('Tidak bisa membaca data: ' + esc(errText(e))); }));
  // ambil sesi sejak awal bulan lalu (cukup untuk hari ini & total bulan ini)
  var d = new Date(); var from = new Date(d.getFullYear(), d.getMonth() - 1, 1).getTime();
  unsubs.push(myCol().where('in', '>=', from).onSnapshot(function (snap) {
    myItems = snap.docs.map(function (d) { var x = Object.assign({}, d.data()); x._id = d.id; return x; }); if (me) renderEmp();
  }, function () { }));
}

(function init() {
  var cfg = window.FIREBASE_CONFIG || {};
  if (!window.firebase) { say('<b>Tidak ada internet</b><div class="mu">Sambungkan internet lalu muat ulang.</div>'); return; }
  if (!cfg.apiKey || cfg.apiKey === 'GANTI') { say('<b>Belum diatur</b><div class="mu">Isi pengaturan Firebase di file config.js.</div>'); return; }
  firebase.initializeApp(cfg);
  auth = firebase.auth(); db = firebase.firestore();
  auth.getRedirectResult().catch(function () { });
  auth.onAuthStateChanged(function (u) { stopAll(); if (u) start(u); else renderLogin(); });
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () { });
})();
