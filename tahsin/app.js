'use strict';
// Catatan Tahsin – pencatatan kesalahan bacaan & nilai murid tahsin.
// Semua data disimpan di HP/laptop ini (localStorage). Teks Al-Qur'an ada di quran.json.

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const AR_DIGIT = '٠١٢٣٤٥٦٧٨٩';
const arNum = n => String(n).replace(/\d/g, d => AR_DIGIT[d]);
const fmtT = t => { t = Math.max(0, Math.floor(t || 0)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
const today = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const fmtTgl = s => { try { return new Date(s + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }); } catch (e) { return s; } };

// Kategori kesalahan. b = bobot bawaan: j = lahn jali (berat), k = lahn khafi (ringan)
const KATEGORI = [
  { id: 'makhraj', n: 'Makhraj huruf', b: 'j' },
  { id: 'harakat', n: 'Harakat', b: 'j' },
  { id: 'huruf', n: 'Huruf tertukar / hilang / tambah', b: 'j' },
  { id: 'sifat', n: 'Sifat huruf', b: 'k' },
  { id: 'mad', n: 'Mad (panjang-pendek)', b: 'k' },
  { id: 'ghunnah', n: 'Ghunnah (dengung)', b: 'k' },
  { id: 'nunmim', n: 'Hukum nun/mim sukun & tanwin', b: 'k' },
  { id: 'qalqalah', n: 'Qalqalah', b: 'k' },
  { id: 'tafkhim', n: 'Tafkhim / tarqiq', b: 'k' },
  { id: 'waqaf', n: 'Waqaf & ibtida', b: 'k' },
  { id: 'lancar', n: 'Kelancaran', b: 'k' },
  { id: 'lain', n: 'Lainnya', b: 'k' },
];
const katNama = id => (KATEGORI.find(k => k.id === id) || { n: id || '-' }).n;

// ---------- Data ----------
const DB_KEY = 'tahsin-v1', DRAFT_KEY = 'tahsin-draft';
const DEFAULT_GRADES = [{ h: 'A', min: 91 }, { h: 'B', min: 81 }, { h: 'C', min: 71 }, { h: 'D', min: 61 }, { h: 'E', min: 0 }];
function fixDb(d) {
  d = d && typeof d === 'object' ? d : {};
  d.students = Array.isArray(d.students) ? d.students : [];
  d.sessions = Array.isArray(d.sessions) ? d.sessions : [];
  d.settings = Object.assign({ jali: 3, khafi: 2, max: 100, guru: '', kelas: '', font: 28, grades: DEFAULT_GRADES }, d.settings || {});
  return d;
}
let db;
try { db = fixDb(JSON.parse(localStorage.getItem(DB_KEY))); } catch (e) { db = fixDb({}); }
const save = () => localStorage.setItem(DB_KEY, JSON.stringify(db));
const S = () => db.settings;

function newDraft(keep) {
  return { id: null, sid: keep?.sid || '', tanggal: today(), surah: keep?.surah || 1, dari: 1, sampai: 7, errors: [], catatan: '' };
}
let draft;
try { draft = JSON.parse(localStorage.getItem(DRAFT_KEY)) || newDraft(); } catch (e) { draft = newDraft(); }
const saveDraft = () => localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));

const student = id => db.students.find(s => s.id === id);
const poinTotal = errs => errs.reduce((a, e) => a + (+e.poin || 0), 0);
const nilaiDari = errs => Math.max(0, (+S().max || 100) - poinTotal(errs));
function huruf(n) {
  const g = [...S().grades].sort((a, b) => b.min - a.min);
  for (const x of g) if (n >= x.min) return x.h;
  return g.length ? g[g.length - 1].h : '-';
}

// ---------- Teks Al-Qur'an ----------
let Q = null;
async function quran() {
  if (Q) return Q;
  const r = await fetch('quran.json');
  if (!r.ok) throw new Error('Teks Al-Qur\'an tidak bisa dimuat');
  Q = await r.json();
  return Q;
}
const surahNama = n => Q ? Q[n - 1].transliteration : 'Surah ' + n;
const words = (s, a) => Q[s - 1].verses[a - 1].text.split(' ');
function lokasi(e) {
  if (!e.ws || !e.ws.length) return 'Umum';
  const a1 = +e.ws[0].split(':')[0], a2 = +e.ws[e.ws.length - 1].split(':')[0];
  return `${surahNama(e.s)} ${e.s}:${a1}${a2 !== a1 ? '–' + a2 : ''}`;
}

// Kunci pencarian: buang harakat & tanda, samakan bentuk alif/hamzah/ya,
// supaya kutipan dari aplikasi lain (rasm imla'i maupun utsmani) tetap ketemu.
function nkey(s, longgar) {
  s = s.replace(/[آأإٱٲٳ]/g, 'ا').replace(/ؤ/g, 'و')
    .replace(/[ئىیے]/g, 'ي').replace(/[ةہ]/g, 'ه').replace(/ک/g, 'ك')
    .replace(/[^ء-غف-ي]/g, '');
  return s.replace(longgar ? /[اءوي]/g : /[اء]/g, '');
}
let IDX = null; // [{str, map}] untuk tingkat ketat & longgar; W = daftar semua kata
let W = null;
function buildIdx() {
  W = [];
  const parts = [[], []], maps = [[], []];
  Q.forEach((su, si) => su.verses.forEach((v, ai) => v.text.split(' ').forEach((w, wi) => {
    const gi = W.length; W.push([si + 1, ai + 1, wi]);
    for (const L of [0, 1]) { const k = nkey(w, L); parts[L].push(k); for (let i = 0; i < k.length; i++) maps[L].push(gi); }
  })));
  IDX = [0, 1].map(L => ({ str: parts[L].join(''), map: Int32Array.from(maps[L]) }));
}
function cariKutipan(teks) {
  if (!IDX) buildIdx();
  for (const L of [0, 1]) {
    const k = nkey(teks, L);
    if (k.length < 2) return [];
    const { str, map } = IDX[L], out = [], seen = new Set();
    let p = str.indexOf(k);
    while (p >= 0 && out.length < 60) {
      const a = W[map[p]], b = W[map[p + k.length - 1]];
      const id = map[p] + '-' + map[p + k.length - 1];
      if (a[0] === b[0] && !seen.has(id)) {
        seen.add(id);
        const ws = [];
        for (let g = map[p]; g <= map[p + k.length - 1]; g++) ws.push(W[g][1] + ':' + W[g][2]);
        out.push({ s: a[0], ws });
      }
      p = str.indexOf(k, p + 1);
    }
    if (out.length) {
      // utamakan yang ada di surah & ayat yang sedang ditampilkan
      const inRange = r => r.s === draft.surah && r.ws.every(k => { const a = +k.split(':')[0]; return a >= draft.dari && a <= draft.sampai; });
      return out.sort((x, y) => (inRange(y) - inRange(x)) || ((y.s === draft.surah) - (x.s === draft.surah)));
    }
  }
  return [];
}

// ---------- Audio ----------
const AUD = document.createElement('audio');
AUD.controls = true; AUD.preload = 'metadata';
let audioName = '', audioUrl = '';
const AUDIO_CACHE = 'tahsin-audio', AUDIO_KEY = 'draft-audio';
function pasangAudio(blob, name) {
  if (audioUrl) URL.revokeObjectURL(audioUrl);
  audioUrl = blob ? URL.createObjectURL(blob) : '';
  audioName = blob ? (name || 'audio') : '';
  if (audioUrl) AUD.src = audioUrl; else { AUD.removeAttribute('src'); AUD.load(); }
  const n = $('#audName'); if (n) n.textContent = audioName || 'Belum ada audio';
  const b = $('#audBox'); if (b) b.style.display = audioUrl ? '' : 'none';
}
async function simpanAudio(blob, name) {
  pasangAudio(blob, name);
  if (!('caches' in window)) return;
  try {
    const c = await caches.open(AUDIO_CACHE);
    if (blob) await c.put(AUDIO_KEY, new Response(blob, { headers: { 'content-type': blob.type || 'audio/ogg', 'x-name': encodeURIComponent(name || 'audio') } }));
    else await c.delete(AUDIO_KEY);
  } catch (e) { /* audio tetap bisa diputar walau tidak tersimpan */ }
}
async function muatAudioTersimpan() {
  if (!('caches' in window)) return false;
  try {
    const c = await caches.open(AUDIO_CACHE);
    const r = await c.match(AUDIO_KEY);
    if (!r) return false;
    pasangAudio(await r.blob(), decodeURIComponent(r.headers.get('x-name') || 'audio'));
    return true;
  } catch (e) { return false; }
}
const adaAudio = () => !!audioUrl;

// ---------- Tampilan umum ----------
function toast(m) {
  const t = $('#toast span'); t.textContent = m; t.style.display = 'inline-block';
  clearTimeout(toast.h); toast.h = setTimeout(() => t.style.display = 'none', 2600);
}
function sheet(html) {
  $('#sheetIn').innerHTML = html; $('#sheet').style.display = 'flex';
  $('#sheetIn').scrollTop = 0;
}
function tutupSheet() { $('#sheet').style.display = 'none'; $('#sheetIn').innerHTML = ''; }
$('#sheet').addEventListener('click', e => { if (e.target.id === 'sheet') tutupSheet(); });

let tab = 'nilai';
function keTab(t) {
  tab = t;
  document.querySelectorAll('nav button').forEach(b => b.classList.toggle('on', b.dataset.tab === t));
  if (t !== 'nilai') bersihkanPilihan();
  ({ nilai: viewNilai, murid: viewMurid, riwayat: viewRiwayat, atur: viewAtur })[t]();
  window.scrollTo(0, 0);
}
document.querySelectorAll('nav button').forEach(b => b.onclick = () => keTab(b.dataset.tab));

function optMurid(sel, kosong) {
  const list = [...db.students].sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
  return (kosong ? `<option value="">${kosong}</option>` : '') +
    list.map(s => `<option value="${s.id}"${s.id === sel ? ' selected' : ''}>${esc(s.nama)}${s.kelompok ? ' – ' + esc(s.kelompok) : ''}</option>`).join('');
}

// ---------- Tab Penilaian ----------
let sel = new Set();   // kata terpilih "ayat:indeks"
let selT = null;       // waktu audio saat kata pertama dipilih
let lanjutPutar = false;

function viewNilai() {
  const st = S();
  $('#app').innerHTML = `
  <div class="score" id="score"></div>
  <div class="c">
    <h2>${draft.id ? '✏️ Ubah penilaian' : 'Murid & tanggal'}</h2>
    <div class="r">
      <div><label>Murid</label><select id="fSid">${optMurid(draft.sid, '— pilih murid —')}<option value="+">+ Tambah murid baru…</option></select></div>
      <div class="f0" style="width:150px"><label>Tanggal</label><input type="date" id="fTgl" value="${esc(draft.tanggal)}"></div>
    </div>
  </div>
  <div class="c">
    <h2>Bacaan yang disetor</h2>
    <label>Surah</label><select id="fSurah"></select>
    <div class="r">
      <div><label>Dari ayat</label><input type="number" inputmode="numeric" min="1" id="fDari" value="${draft.dari}"></div>
      <div><label>Sampai ayat</label><input type="number" inputmode="numeric" min="1" id="fSampai" value="${draft.sampai}"></div>
      <div class="f0"><button class="o" id="fSemua" title="Satu surah penuh">Satu surah</button></div>
    </div>
  </div>
  <div class="c">
    <h2>🎧 Audio setoran</h2>
    <div class="r" style="align-items:center">
      <div class="mu" id="audName">${esc(audioName || 'Belum ada audio')}</div>
      <label class="f0" style="margin:0"><span class="o" style="display:inline-flex;align-items:center;min-height:40px;padding:6px 12px;border:1px solid var(--bd);border-radius:10px;color:var(--tx);font-size:14px;font-weight:600;cursor:pointer">📂 Pilih audio</span>
        <input type="file" id="fAud" accept="audio/*,.opus,.ogg,.oga,.m4a,.mp3,.aac,.amr,.wav,.webm" style="display:none"></label>
    </div>
    <div id="audBox" style="${adaAudio() ? '' : 'display:none'}">
      <div id="audSlot"></div>
      <div class="ab">
        <button class="o sm" data-sk="-5">⏪ 5 dtk</button>
        <button class="o sm" data-sk="5">5 dtk ⏩</button>
        <button class="o sm" id="audRate">Kecepatan ${AUD.playbackRate}×</button>
        <button class="o sm" id="audDel">Hapus audio</button>
      </div>
    </div>
    <details style="margin-top:6px"><summary>Cara mengambil voice note dari grup WhatsApp</summary>
      <div class="mu">
        <b>Android:</b> pasang aplikasi ini ke layar utama dulu. Di WhatsApp, tekan lama voice note → ikon <i>Bagikan/Teruskan</i> → pilih <b>Tahsin</b>. Audio langsung masuk ke sini.<br>
        <b>iPhone:</b> di WhatsApp, tekan lama voice note → <i>Teruskan</i> → ikon Bagikan → <b>Simpan ke File</b>. Lalu di sini ketuk <b>Pilih audio</b> dan ambil dari File.<br>
        <b>Laptop:</b> unduh voice note dari WhatsApp Web, lalu ketuk <b>Pilih audio</b>.
      </div>
    </details>
  </div>
  <div class="c">
    <div class="r" style="align-items:center;margin-bottom:8px">
      <h2 style="margin:0">Teks Al-Qur'an</h2>
      <div class="f0" style="display:flex;gap:6px"><button class="o sm" id="fzMin" aria-label="Perkecil huruf">A−</button><button class="o sm" id="fzPlus" aria-label="Perbesar huruf">A+</button></div>
    </div>
    <details id="kutipBox"><summary>📋 Tempel kutipan dari aplikasi Al-Qur'an</summary>
      <div class="mu" style="margin:4px 0">Salin kata/potongan ayat yang salah dibaca dari aplikasi Al-Qur'an Anda, tempel di sini, lalu ketuk <b>Cari</b>. Kata tersebut akan ditandai otomatis.</div>
      <textarea id="kutip" class="ar" dir="rtl" placeholder="tempel teks Arab di sini" style="font-size:22px;min-height:56px"></textarea>
      <div class="r" style="margin-top:6px"><button class="o" id="kutipPaste">Tempel</button><button id="kutipCari">Cari</button></div>
      <div id="kutipHasil"></div>
    </details>
    <div class="mu" style="margin:6px 0">Ketuk kata yang salah dibaca (boleh beberapa kata), lalu ketuk <b>Catat kesalahan</b>.</div>
    <div id="mushaf" class="ar" style="--qs:${st.font}px"><div class="mu" style="direction:ltr">Memuat teks…</div></div>
    <button class="o w100" id="errUmum" style="margin-top:8px">+ Kesalahan umum (tidak terkait kata tertentu)</button>
  </div>
  <div class="c"><h2>Daftar kesalahan</h2><div id="errList"></div></div>
  <div class="c">
    <label style="margin-top:0">Catatan untuk murid (opsional)</label>
    <textarea id="fCat" placeholder="misal: perbanyak latihan makhraj ع dan ح">${esc(draft.catatan)}</textarea>
    <div class="r" style="margin-top:10px">
      <button class="o f0" id="btnReset">${draft.id ? 'Batal ubah' : 'Kosongkan'}</button>
      <button id="btnSimpan">💾 Simpan penilaian</button>
    </div>
  </div>`;
  $('#audSlot').appendChild(AUD);
  bindNilai();
  renderScore(); renderErrList();
  quran().then(() => { isiSurah(); renderMushaf(); }).catch(e => { $('#mushaf').innerHTML = `<div class="mu" style="direction:ltr">${esc(e.message)}. Periksa koneksi internet lalu muat ulang.</div>`; });
}

function isiSurah() {
  $('#fSurah').innerHTML = Q.map(s => `<option value="${s.id}"${s.id === draft.surah ? ' selected' : ''}>${s.id}. ${esc(s.transliteration)} (${s.total_verses} ayat)</option>`).join('');
  $('#fSampai').max = $('#fDari').max = Q[draft.surah - 1].total_verses;
  renderScore();
}

function rapikanRentang() {
  const n = Q ? Q[draft.surah - 1].total_verses : 286;
  draft.dari = Math.min(Math.max(1, Math.floor(+draft.dari) || 1), n);
  draft.sampai = Math.min(Math.max(draft.dari, Math.floor(+draft.sampai) || draft.dari), n);
}

function bindNilai() {
  $('#fSid').onchange = e => {
    if (e.target.value === '+') { e.target.value = draft.sid; formMurid(null, id => { draft.sid = id; saveDraft(); viewNilai(); }); return; }
    draft.sid = e.target.value; saveDraft(); renderScore();
  };
  $('#fTgl').onchange = e => { draft.tanggal = e.target.value || today(); saveDraft(); };
  $('#fSurah').onchange = e => {
    const n = Q[+e.target.value - 1].total_verses;
    draft.surah = +e.target.value; draft.dari = 1; draft.sampai = n <= 20 ? n : 10;
    $('#fDari').value = draft.dari; $('#fSampai').value = draft.sampai; $('#fSampai').max = $('#fDari').max = Q[draft.surah - 1].total_verses;
    saveDraft(); bersihkanPilihan(); renderMushaf(); renderScore();
  };
  const ubahRentang = () => {
    const lama = draft.dari + '-' + draft.sampai;
    draft.dari = $('#fDari').value; draft.sampai = $('#fSampai').value; rapikanRentang();
    $('#fDari').value = draft.dari; $('#fSampai').value = draft.sampai;
    if (lama === draft.dari + '-' + draft.sampai) return;
    saveDraft(); bersihkanPilihan(); renderMushaf(); renderScore();
  };
  $('#fDari').onchange = ubahRentang; $('#fSampai').onchange = ubahRentang;
  $('#fSemua').onclick = () => { if (!Q) return; $('#fDari').value = 1; $('#fSampai').value = Q[draft.surah - 1].total_verses; ubahRentang(); };
  $('#fAud').onchange = e => { const f = e.target.files[0]; if (f) { simpanAudio(f, f.name); toast('Audio dimuat'); } e.target.value = ''; };
  document.querySelectorAll('[data-sk]').forEach(b => b.onclick = () => { AUD.currentTime = Math.max(0, AUD.currentTime + +b.dataset.sk); });
  $('#audRate').onclick = e => {
    const r = [1, 0.75, 0.5, 1.25, 1.5]; AUD.playbackRate = r[(r.indexOf(AUD.playbackRate) + 1) % r.length];
    e.target.textContent = `Kecepatan ${AUD.playbackRate}×`;
  };
  $('#audDel').onclick = () => { if (confirm('Hapus audio dari aplikasi? (File asli di WhatsApp tidak terhapus)')) simpanAudio(null); };
  const fz = d => { S().font = Math.min(48, Math.max(18, (+S().font || 28) + d)); save(); $('#mushaf').style.setProperty('--qs', S().font + 'px'); };
  $('#fzMin').onclick = () => fz(-2); $('#fzPlus').onclick = () => fz(2);
  $('#mushaf').onclick = klikKata;
  $('#errUmum').onclick = () => bukaKesalahan({ s: draft.surah, ws: [], q: '' });
  $('#kutipPaste').onclick = async () => {
    try { $('#kutip').value = await navigator.clipboard.readText(); cariDariKutipan(); }
    catch (e) { toast('Tidak bisa membaca papan klip. Tekan lama kotak lalu pilih Tempel.'); $('#kutip').focus(); }
  };
  $('#kutipCari').onclick = cariDariKutipan;
  $('#fCat').oninput = e => { draft.catatan = e.target.value; saveDraft(); };
  $('#btnReset').onclick = () => {
    if (draft.errors.length && !confirm(draft.id ? 'Batalkan perubahan penilaian ini?' : 'Kosongkan penilaian ini? Kesalahan yang sudah dicatat akan hilang.')) return;
    draft = newDraft(draft); saveDraft(); bersihkanPilihan(); simpanAudio(null); viewNilai();
  };
  $('#btnSimpan').onclick = simpanPenilaian;
}

function renderScore() {
  const el = $('#score'); if (!el) return;
  const n = nilaiDari(draft.errors), m = student(draft.sid);
  const j = draft.errors.filter(e => e.bobot === 'j').length, k = draft.errors.length - j;
  el.innerHTML = `<div class="big">${n}</div><span class="grade">${esc(huruf(n))}</span>
    <div class="g"><div style="font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${m ? esc(m.nama) : '<span class="mu">Murid belum dipilih</span>'}</div>
    <div class="mu">${draft.errors.length} kesalahan${draft.errors.length ? ` (${j} jali, ${k} khafi) · −${poinTotal(draft.errors)}` : ''}</div></div>`;
}

function petaKesalahan() {
  const m = new Map();
  draft.errors.forEach(e => { if (e.s === draft.surah) (e.ws || []).forEach(k => { const x = m.get(k) || { n: 0, j: false, list: [] }; x.n++; x.j = x.j || e.bobot === 'j'; x.list.push(e); m.set(k, x); }); });
  return m;
}

function renderMushaf() {
  const el = $('#mushaf'); if (!el || !Q) return;
  rapikanRentang();
  const su = Q[draft.surah - 1], pk = petaKesalahan();
  let h = '';
  if (draft.dari === 1 && su.id !== 1 && su.id !== 9) h += '<span class="bsm">بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ</span>';
  for (let a = draft.dari; a <= draft.sampai; a++) {
    su.verses[a - 1].text.split(' ').forEach((w, i) => {
      const k = a + ':' + i, x = pk.get(k);
      h += `<span class="w${x ? ' err' + (x.j ? '' : ' kh') : ''}${sel.has(k) ? ' sel' : ''}" data-k="${k}">${w}${x && x.n > 1 ? `<span class="n">${x.n}</span>` : ''}</span> `;
    });
    h += `<span class="an">﴿${arNum(a)}﴾</span> `;
  }
  el.innerHTML = h;
}

function klikKata(e) {
  const w = e.target.closest('.w'); if (!w) return;
  const k = w.dataset.k;
  // kata yang sudah ada kesalahannya & belum ada pilihan: tampilkan pilihan ubah/tambah
  if (!sel.size && w.classList.contains('err')) { menuKataSalah(k); return; }
  pilihKata(k);
}
function pilihKata(k) {
  if (!sel.size) {
    selT = adaAudio() ? AUD.currentTime : null;
    lanjutPutar = adaAudio() && !AUD.paused;
    if (lanjutPutar) AUD.pause();
  }
  if (sel.has(k)) sel.delete(k); else sel.add(k);
  const el = document.querySelector(`#mushaf .w[data-k="${k}"]`); if (el) el.classList.toggle('sel', sel.has(k));
  renderSelbar();
}
function urutKunci(arr) { return [...arr].sort((x, y) => { const [a1, w1] = x.split(':').map(Number), [a2, w2] = y.split(':').map(Number); return a1 - a2 || w1 - w2; }); }
function teksKata(s, ws) { return ws.map(k => { const [a, i] = k.split(':').map(Number); return words(s, a)[i]; }).join(' '); }
function renderSelbar() {
  $('#selbar').style.display = sel.size ? 'flex' : 'none';
  $('#selinfo').textContent = `${sel.size} kata dipilih` + (selT != null ? ` · 🔊 ${fmtT(selT)}` : '');
}
function bersihkanPilihan() {
  sel.clear(); selT = null;
  document.querySelectorAll('#mushaf .w.sel').forEach(x => x.classList.remove('sel'));
  renderSelbar();
}
$('#selx').onclick = () => { bersihkanPilihan(); if (lanjutPutar) AUD.play(); lanjutPutar = false; };
$('#selok').onclick = () => {
  const ws = urutKunci(sel);
  bukaKesalahan({ s: draft.surah, ws, q: teksKata(draft.surah, ws), t: selT });
};

function menuKataSalah(k) {
  const x = petaKesalahan().get(k); if (!x) return;
  const [a, i] = k.split(':').map(Number);
  sheet(`<h2>Kata <span class="ar" style="font-size:24px">${esc(words(draft.surah, a)[i])}</span></h2>
    <div class="mu">Sudah ada ${x.n} kesalahan di kata ini.</div>
    ${x.list.map(e => `<div class="row" data-e="${e.id}" style="cursor:pointer"><div class="g"><b>${esc(katNama(e.kat))}</b> <span class="tag ${e.bobot}">${e.bobot === 'j' ? 'Jali' : 'Khafi'} −${e.poin}</span>${e.catatan ? `<div class="mu">${esc(e.catatan)}</div>` : ''}</div><span class="mu">Ubah ›</span></div>`).join('')}
    <div class="r" style="margin-top:10px"><button class="o" id="mkBatal">Tutup</button><button id="mkTambah">+ Kesalahan lain</button></div>`);
  document.querySelectorAll('#sheetIn [data-e]').forEach(r => r.onclick = () => bukaKesalahan(draft.errors.find(e => e.id === r.dataset.e)));
  $('#mkBatal').onclick = tutupSheet;
  $('#mkTambah').onclick = () => { tutupSheet(); pilihKata(k); };
}

// Lembar isian satu kesalahan (baru atau ubah)
function bukaKesalahan(pre) {
  const lama = !!pre.id;
  const e = Object.assign({ kat: '', bobot: '', catatan: '', t: null }, pre);
  let bobotManual = lama;
  if (!lama && e.t == null && adaAudio()) e.t = AUD.currentTime;
  const loc = lokasi(e);
  sheet(`<h2>${lama ? 'Ubah kesalahan' : 'Catat kesalahan'}</h2>
    <div class="mu">${esc(loc)}</div>
    ${e.ws.length || e.q ? `<label>Kutipan kata</label><input id="eQ" class="ar" dir="rtl" style="font-size:24px;min-height:52px" value="${esc(e.q)}">` : ''}
    <label>Jenis kesalahan</label>
    <div class="chips" id="eKat">${KATEGORI.map(k => `<button data-k="${k.id}" class="${e.kat === k.id ? 'on' : ''}">${esc(k.n)}</button>`).join('')}</div>
    <label>Tingkat kesalahan</label>
    <div class="seg" id="eBobot">
      <button data-b="j" class="j">Jali (berat) −${S().jali}</button>
      <button data-b="k" class="k">Khafi (ringan) −${S().khafi}</button>
    </div>
    <label>Keterangan (opsional)</label>
    <input id="eCat" placeholder="misal: ح dibaca ه, kurang 2 harakat" value="${esc(e.catatan)}">
    ${adaAudio() || e.t != null ? `<label style="display:flex;align-items:center;gap:8px;font-size:14px;color:var(--tx);margin-top:10px"><input type="checkbox" id="eT" style="width:22px;min-height:22px" ${e.t != null ? 'checked' : ''}> Tandai menit audio <b class="tm">${fmtT(e.t ?? AUD.currentTime)}</b></label>` : ''}
    <div class="r" style="margin-top:14px">
      ${lama ? '<button class="d f0" id="eDel">Hapus</button>' : ''}
      <button class="o f0" id="eBatal">Batal</button>
      <button id="eOk">Simpan</button>
    </div>`);
  const setBobot = b => { e.bobot = b; document.querySelectorAll('#eBobot button').forEach(x => x.classList.toggle('on', x.dataset.b === b)); };
  setBobot(e.bobot || 'j');
  if (!lama && !e.kat) setBobot('');
  document.querySelectorAll('#eKat button').forEach(b => b.onclick = () => {
    e.kat = b.dataset.k;
    document.querySelectorAll('#eKat button').forEach(x => x.classList.toggle('on', x === b));
    if (!bobotManual) setBobot(KATEGORI.find(k => k.id === e.kat).b);
  });
  document.querySelectorAll('#eBobot button').forEach(b => b.onclick = () => { bobotManual = true; setBobot(b.dataset.b); });
  const selesai = () => { tutupSheet(); bersihkanPilihan(); if (lanjutPutar) AUD.play(); lanjutPutar = false; };
  $('#eBatal').onclick = () => { tutupSheet(); if (lama) return; };
  if (lama) $('#eDel').onclick = () => {
    if (!confirm('Hapus kesalahan ini?')) return;
    draft.errors = draft.errors.filter(x => x.id !== e.id); saveDraft(); tutupSheet(); renderSemua();
  };
  $('#eOk').onclick = () => {
    if (!e.kat) { toast('Pilih jenis kesalahan dulu'); return; }
    if (!e.bobot) { toast('Pilih tingkat kesalahan'); return; }
    const out = {
      id: e.id || uid(), s: e.s, ws: e.ws, q: $('#eQ') ? $('#eQ').value.trim() : '',
      kat: e.kat, bobot: e.bobot, poin: e.bobot === 'j' ? +S().jali : +S().khafi,
      catatan: $('#eCat').value.trim(), t: $('#eT') && $('#eT').checked ? (e.t ?? AUD.currentTime) : null,
    };
    if (lama) draft.errors = draft.errors.map(x => x.id === out.id ? out : x); else draft.errors.push(out);
    saveDraft(); selesai(); renderSemua();
    toast(lama ? 'Kesalahan diperbarui' : `Tercatat: ${katNama(out.kat)} (−${out.poin})`);
  };
}
function renderSemua() { renderScore(); renderMushaf(); renderErrList(); }

function urutKesalahan(errs) {
  const pos = e => e.ws && e.ws.length ? e.s * 1e6 + e.ws[0].split(':').map(Number).reduce((a, w) => a * 1000 + w) : 9e9;
  return [...errs].sort((a, b) => pos(a) - pos(b));
}
function renderErrList() {
  const el = $('#errList'); if (!el) return;
  if (!draft.errors.length) { el.innerHTML = '<div class="empty">Belum ada kesalahan. Bacaan sempurna? MasyaAllah 🌟</div>'; return; }
  el.innerHTML = urutKesalahan(draft.errors).map((e, i) => `<div class="er" data-e="${e.id}">
    <div class="no">${i + 1}.</div>
    <div class="g">${e.q ? `<div class="q ar">${esc(e.q)}</div>` : ''}
      <div style="font-size:14px"><b>${esc(katNama(e.kat))}</b> <span class="tag ${e.bobot}">${e.bobot === 'j' ? 'Jali' : 'Khafi'}</span> <span class="tag">${esc(lokasi(e))}</span>
      ${e.t != null ? `<button class="o sm" data-t="${e.t}" style="min-height:26px;padding:2px 8px;margin-left:2px">▶ ${fmtT(e.t)}</button>` : ''}</div>
      ${e.catatan ? `<div class="mu">${esc(e.catatan)}</div>` : ''}
    </div>
    <div class="pt">−${e.poin}</div></div>`).join('');
  el.querySelectorAll('.er').forEach(r => r.onclick = ev => {
    const tb = ev.target.closest('[data-t]');
    if (tb) { if (adaAudio()) { AUD.currentTime = Math.max(0, +tb.dataset.t - 2); AUD.play(); } else toast('Audio belum dimuat'); return; }
    bukaKesalahan(draft.errors.find(x => x.id === r.dataset.e));
  });
}

function cariDariKutipan() {
  const teks = $('#kutip').value.trim(), out = $('#kutipHasil');
  if (!teks) { toast('Tempel teks Arab dulu'); return; }
  if (!Q) { toast('Teks Al-Qur\'an belum siap'); return; }
  const hasil = cariKutipan(teks);
  if (!hasil.length) { out.innerHTML = '<div class="empty">Tidak ditemukan. Pastikan yang ditempel adalah teks Arab (bukan terjemahan/latin).</div>'; return; }
  if (hasil.length === 1 && hasil[0].s === draft.surah) { pakaiHasil(hasil[0]); return; }
  out.innerHTML = `<div class="mu" style="margin-top:8px">${hasil.length >= 60 ? 'Lebih dari 60' : hasil.length} tempat ditemukan. Ketuk yang dimaksud:</div>` +
    hasil.slice(0, 30).map((r, i) => {
      const a = +r.ws[0].split(':')[0], set = new Set(r.ws);
      const ctx = words(r.s, a).map((w, wi) => set.has(a + ':' + wi) ? `<mark>${w}</mark>` : w).join(' ');
      return `<div class="res" data-i="${i}"><div class="mu">${esc(surahNama(r.s))} ${r.s}:${a}</div><div class="ar">${ctx}</div></div>`;
    }).join('');
  out.querySelectorAll('.res').forEach(x => x.onclick = () => pakaiHasil(hasil[+x.dataset.i]));
}
function pakaiHasil(r) {
  const a1 = +r.ws[0].split(':')[0], a2 = +r.ws[r.ws.length - 1].split(':')[0];
  if (r.s !== draft.surah) { draft.surah = r.s; draft.dari = a1; draft.sampai = a2; }
  else { draft.dari = Math.min(draft.dari, a1); draft.sampai = Math.max(draft.sampai, a2); }
  saveDraft();
  $('#fSurah').value = draft.surah; $('#fDari').value = draft.dari; $('#fSampai').value = draft.sampai;
  $('#fSampai').max = $('#fDari').max = Q[draft.surah - 1].total_verses;
  $('#kutipHasil').innerHTML = ''; $('#kutip').value = ''; $('#kutipBox').open = false;
  bersihkanPilihan(); renderMushaf();
  r.ws.forEach(k => pilihKata(k));
  const first = document.querySelector(`#mushaf .w[data-k="${r.ws[0]}"]`);
  if (first) first.scrollIntoView({ block: 'center', behavior: 'smooth' });
  renderScore();
  toast('Kata ditemukan & dipilih. Ketuk "Catat kesalahan".');
}

function simpanPenilaian() {
  if (!draft.sid || !student(draft.sid)) { toast('Pilih murid dulu'); $('#fSid').focus(); return; }
  rapikanRentang();
  const n = nilaiDari(draft.errors);
  const rec = {
    id: draft.id || uid(), sid: draft.sid, tanggal: draft.tanggal || today(), surah: draft.surah, dari: draft.dari, sampai: draft.sampai,
    errors: draft.errors, catatan: (draft.catatan || '').trim(), nilai: n, huruf: huruf(n), maks: +S().max || 100, dibuat: Date.now(),
  };
  const i = db.sessions.findIndex(s => s.id === rec.id);
  if (i >= 0) { rec.dibuat = db.sessions[i].dibuat || rec.dibuat; db.sessions[i] = rec; } else db.sessions.push(rec);
  save();
  draft = newDraft(draft); saveDraft(); bersihkanPilihan(); simpanAudio(null);
  viewNilai();
  lihatSesi(rec.id, true);
}

// ---------- Laporan ----------
function laporan(r) {
  const m = student(r.sid), st = S();
  const bacaan = `${surahNama(r.surah)} (${r.surah}) ayat ${r.dari}${r.sampai !== r.dari ? '–' + r.sampai : ''}`;
  const L = [];
  L.push('*HASIL SETORAN TAHSIN*' + (st.kelas ? '\n' + st.kelas : ''));
  L.push('');
  L.push(`Nama: ${m ? m.nama : '(murid dihapus)'}`);
  L.push(`Tanggal: ${fmtTgl(r.tanggal)}`);
  L.push(`Bacaan: QS ${bacaan}`);
  L.push('');
  if (r.errors.length) {
    L.push(`*Catatan kesalahan (${r.errors.length}):*`);
    urutKesalahan(r.errors).forEach((e, i) => {
      L.push(`${i + 1}. [${lokasi(e).replace(/^.* (?=\d+:)/, '')}] ${katNama(e.kat)} – ${e.bobot === 'j' ? 'jali' : 'khafi'} −${e.poin}`);
      if (e.q) L.push('    ' + e.q);
      if (e.catatan) L.push('    ' + e.catatan);
    });
  } else L.push('Tidak ada kesalahan. MasyaAllah, barakallahu fiik! 🌟');
  L.push('');
  L.push(`*Nilai: ${r.nilai} (${r.huruf})*`);
  if (r.catatan) { L.push(''); L.push(`Catatan: ${r.catatan}`); }
  if (st.guru) { L.push(''); L.push(`— ${st.guru}`); }
  return L.join('\n');
}
function tombolBagikan(teks) {
  return `<div class="r" style="margin-top:12px;flex-wrap:wrap">
    <button id="shWa" style="background:#25d366;color:#04210f">WhatsApp</button>
    ${navigator.share ? '<button class="o" id="shShare">Bagikan…</button>' : ''}
    <button class="o" id="shCopy">Salin</button></div>`;
}
function bindBagikan(teks) {
  $('#shWa').onclick = () => window.open('https://wa.me/?text=' + encodeURIComponent(teks), '_blank');
  if ($('#shShare')) $('#shShare').onclick = () => navigator.share({ text: teks }).catch(() => {});
  $('#shCopy').onclick = async () => {
    try { await navigator.clipboard.writeText(teks); toast('Teks disalin'); }
    catch (e) { const t = document.createElement('textarea'); t.value = teks; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove(); toast('Teks disalin'); }
  };
}
async function lihatSesi(id, baru) {
  const r = db.sessions.find(s => s.id === id); if (!r) return;
  try { await quran(); } catch (e) { }
  const teks = laporan(r);
  sheet(`<div class="r" style="align-items:center;margin-bottom:8px"><h2 style="margin:0">${baru ? '✅ Penilaian tersimpan' : 'Detail penilaian'}</h2>
      <div class="f0" style="display:flex;align-items:center;gap:8px"><b style="font-size:24px">${r.nilai}</b><span class="grade">${esc(r.huruf)}</span></div></div>
    <div class="c" style="background:var(--bg)"><pre class="rep">${esc(teks)}</pre></div>
    ${tombolBagikan(teks)}
    <div class="r" style="margin-top:8px">
      ${baru ? '' : '<button class="d f0" id="sDel">Hapus</button><button class="o" id="sEdit">Ubah</button>'}
      <button class="o" id="sTutup">Tutup</button></div>`);
  bindBagikan(teks);
  $('#sTutup').onclick = tutupSheet;
  if (!baru) {
    $('#sDel').onclick = () => { if (!confirm('Hapus penilaian ini?')) return; db.sessions = db.sessions.filter(s => s.id !== id); save(); tutupSheet(); keTab(tab); toast('Penilaian dihapus'); };
    $('#sEdit').onclick = () => {
      if (draft.errors.length && draft.id !== id && !confirm('Ada penilaian yang sedang dikerjakan. Ganti dengan penilaian ini?')) return;
      draft = JSON.parse(JSON.stringify({ id: r.id, sid: r.sid, tanggal: r.tanggal, surah: r.surah, dari: r.dari, sampai: r.sampai, errors: r.errors, catatan: r.catatan }));
      saveDraft(); tutupSheet(); keTab('nilai');
    };
  }
}

// ---------- Tab Murid ----------
function statMurid(id) {
  const ss = db.sessions.filter(s => s.sid === id).sort((a, b) => (b.tanggal + b.dibuat).localeCompare(a.tanggal + a.dibuat));
  const avg = ss.length ? Math.round(ss.reduce((a, s) => a + s.nilai, 0) / ss.length * 10) / 10 : null;
  return { ss, avg, last: ss[0] };
}
function viewMurid() {
  const list = [...db.students].sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
  $('#app').innerHTML = `<div class="c"><div class="r" style="align-items:center"><h2 style="margin:0">Daftar murid (${list.length})</h2><button class="f0 sm" id="mAdd">+ Tambah murid</button></div></div>
  <div class="c">${list.length ? list.map(s => { const t = statMurid(s.id); return `<div class="row" data-m="${s.id}" style="cursor:pointer">
      <div class="g"><b>${esc(s.nama)}</b>${s.kelompok ? ` <span class="tag">${esc(s.kelompok)}</span>` : ''}
      <div class="mu">${t.ss.length} penilaian${t.avg != null ? ` · rata-rata ${t.avg} (${esc(huruf(t.avg))})` : ''}${t.last ? ` · terakhir ${fmtTgl(t.last.tanggal)}` : ''}</div></div>
      ${t.last ? `<span class="grade" title="Nilai terakhir">${esc(t.last.huruf)}</span>` : ''}</div>`; }).join('') : '<div class="empty">Belum ada murid. Ketuk <b>+ Tambah murid</b>.</div>'}</div>`;
  $('#mAdd').onclick = () => formMurid(null, () => viewMurid());
  document.querySelectorAll('[data-m]').forEach(r => r.onclick = () => detailMurid(r.dataset.m));
}
function formMurid(id, done) {
  const m = id ? student(id) : { nama: '', kelompok: '' };
  const kel = [...new Set(db.students.map(s => s.kelompok).filter(Boolean))];
  sheet(`<h2>${id ? 'Ubah data murid' : 'Tambah murid'}</h2>
    <label>Nama murid</label><input id="mNama" value="${esc(m.nama)}" autocomplete="off">
    <label>Kelompok / kelas (opsional)</label><input id="mKel" value="${esc(m.kelompok)}" list="kelList" placeholder="misal: Halaqah Senin">
    <datalist id="kelList">${kel.map(k => `<option value="${esc(k)}">`).join('')}</datalist>
    <div class="r" style="margin-top:14px"><button class="o f0" id="mBatal">Batal</button><button id="mOk">Simpan</button></div>`);
  setTimeout(() => $('#mNama').focus(), 50);
  $('#mBatal').onclick = tutupSheet;
  $('#mOk').onclick = () => {
    const nama = $('#mNama').value.trim(); if (!nama) { toast('Nama belum diisi'); return; }
    let sid = id;
    if (id) Object.assign(m, { nama, kelompok: $('#mKel').value.trim() });
    else { sid = uid(); db.students.push({ id: sid, nama, kelompok: $('#mKel').value.trim() }); }
    save(); tutupSheet(); toast('Data murid disimpan'); done && done(sid);
  };
}
function detailMurid(id) {
  const m = student(id), t = statMurid(id);
  sheet(`<div class="r" style="align-items:center"><h2 style="margin:0">${esc(m.nama)}</h2>${t.avg != null ? `<div class="f0 mu">rata-rata <b style="color:var(--tx);font-size:18px">${t.avg}</b></div>` : ''}</div>
    ${m.kelompok ? `<div class="mu">${esc(m.kelompok)}</div>` : ''}
    <div style="margin-top:8px">${t.ss.length ? t.ss.map(s => `<div class="row" data-s="${s.id}" style="cursor:pointer"><div class="g"><b>${esc(surahNama(s.surah))}</b> ${s.dari}–${s.sampai}<div class="mu">${fmtTgl(s.tanggal)} · ${s.errors.length} kesalahan</div></div><b>${s.nilai}</b><span class="grade">${esc(s.huruf)}</span></div>`).join('') : '<div class="empty">Belum ada penilaian.</div>'}</div>
    <div class="r" style="margin-top:12px"><button class="d f0" id="mDel">Hapus</button><button class="o" id="mEdit">Ubah data</button><button id="mNilai">Nilai sekarang</button></div>
    <button class="o w100" style="margin-top:8px" id="mTutup">Tutup</button>`);
  quran().then(() => document.querySelectorAll('#sheetIn [data-s] b:first-child').forEach((b, i) => b.textContent = surahNama(t.ss[i].surah))).catch(() => {});
  document.querySelectorAll('#sheetIn [data-s]').forEach(r => r.onclick = () => lihatSesi(r.dataset.s));
  $('#mTutup').onclick = tutupSheet;
  $('#mEdit').onclick = () => formMurid(id, () => viewMurid());
  $('#mNilai').onclick = () => {
    if (draft.errors.length && draft.sid !== id && !confirm('Penilaian yang sedang dikerjakan akan dipindah ke murid ini. Lanjut?')) return;
    draft.sid = id; saveDraft(); tutupSheet(); keTab('nilai');
  };
  $('#mDel').onclick = () => {
    if (!confirm(`Hapus ${m.nama} beserta ${t.ss.length} penilaiannya? Tidak bisa dibatalkan.`)) return;
    db.students = db.students.filter(s => s.id !== id); db.sessions = db.sessions.filter(s => s.sid !== id);
    if (draft.sid === id) { draft.sid = ''; saveDraft(); }
    save(); tutupSheet(); viewMurid(); toast('Murid dihapus');
  };
}

// ---------- Tab Riwayat ----------
let filterMurid = '';
function viewRiwayat() {
  const ss = db.sessions.filter(s => !filterMurid || s.sid === filterMurid).sort((a, b) => (b.tanggal + b.dibuat).localeCompare(a.tanggal + a.dibuat));
  $('#app').innerHTML = `<div class="c"><h2>Riwayat penilaian</h2>
    <select id="rM">${optMurid(filterMurid, 'Semua murid')}</select>
    <button class="o w100" id="rCsv" style="margin-top:8px">⬇️ Unduh rekap (Excel/CSV)</button></div>
    <div class="c" id="rList">${ss.length ? ss.map(s => { const m = student(s.sid); return `<div class="row" data-s="${s.id}" style="cursor:pointer">
      <div class="g"><b>${m ? esc(m.nama) : '(murid dihapus)'}</b><div class="mu">${fmtTgl(s.tanggal)} · <span class="sn" data-n="${s.surah}">QS ${s.surah}</span> ${s.dari}–${s.sampai} · ${s.errors.length} kesalahan</div></div>
      <b style="font-size:18px">${s.nilai}</b><span class="grade">${esc(s.huruf)}</span></div>`; }).join('') : '<div class="empty">Belum ada penilaian tersimpan.</div>'}</div>`;
  quran().then(() => document.querySelectorAll('.sn').forEach(x => x.textContent = surahNama(+x.dataset.n))).catch(() => {});
  $('#rM').onchange = e => { filterMurid = e.target.value; viewRiwayat(); };
  document.querySelectorAll('[data-s]').forEach(r => r.onclick = () => lihatSesi(r.dataset.s));
  $('#rCsv').onclick = () => unduhCsv(ss);
}
async function unduhCsv(ss) {
  try { await quran(); } catch (e) { }
  const q = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
  const rows = [['Tanggal', 'Nama', 'Kelompok', 'Surah', 'Ayat', 'Jumlah kesalahan', 'Jali', 'Khafi', 'Nilai', 'Huruf', 'Rincian kesalahan', 'Catatan']];
  [...ss].reverse().forEach(s => {
    const m = student(s.sid) || {};
    rows.push([s.tanggal, m.nama || '(dihapus)', m.kelompok || '', `${s.surah}. ${surahNama(s.surah)}`, `${s.dari}-${s.sampai}`, s.errors.length,
      s.errors.filter(e => e.bobot === 'j').length, s.errors.filter(e => e.bobot !== 'j').length, s.nilai, s.huruf,
      urutKesalahan(s.errors).map(e => `${e.q ? e.q + ' ' : ''}[${katNama(e.kat)}]${e.catatan ? ' ' + e.catatan : ''}`).join(' | '), s.catatan]);
  });
  unduh('﻿' + rows.map(r => r.map(q).join(';')).join('\r\n'), `rekap-tahsin-${today()}.csv`, 'text/csv;charset=utf-8');
}
function unduh(isi, nama, type) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([isi], { type })); a.download = nama;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

// ---------- Tab Pengaturan ----------
function viewAtur() {
  const st = S();
  const grades = [...st.grades].sort((a, b) => b.min - a.min);
  $('#app').innerHTML = `<div class="c"><h2>Identitas</h2>
    <label>Nama ustadz/ustadzah (muncul di laporan)</label><input id="aGuru" value="${esc(st.guru)}" placeholder="misal: Ust. Ahmad">
    <label>Nama kelas / lembaga (opsional)</label><input id="aKelas" value="${esc(st.kelas)}" placeholder="misal: Tahsin Al-Qur'an Masjid Al-Ikhlas"></div>
  <div class="c"><h2>Aturan nilai</h2>
    <div class="r"><div><label>Nilai awal</label><input type="number" inputmode="numeric" id="aMax" value="${st.max}"></div>
    <div><label>Potongan Jali (berat)</label><input type="number" inputmode="numeric" id="aJali" value="${st.jali}"></div>
    <div><label>Potongan Khafi (ringan)</label><input type="number" inputmode="numeric" id="aKhafi" value="${st.khafi}"></div></div>
    <div class="mu" style="margin-top:6px">Nilai = nilai awal − jumlah potongan (paling kecil 0). Perubahan potongan berlaku untuk kesalahan yang dicatat berikutnya.</div>
    <label style="margin-top:12px">Huruf nilai</label>
    <table class="gr"><tbody id="aGr">${grades.map(g => `<tr><td style="width:70px"><input class="gH" value="${esc(g.h)}" maxlength="3"></td><td>nilai minimal</td><td style="width:90px"><input class="gMin" type="number" inputmode="numeric" value="${g.min}"></td><td style="width:44px"><button class="o sm gDel" aria-label="Hapus">✕</button></td></tr>`).join('')}</tbody></table>
    <div class="r" style="margin-top:6px"><button class="o sm" id="aGrAdd">+ Tambah huruf</button><button class="o sm" id="aGrDef">Kembalikan bawaan</button></div>
    <div class="mu" id="aGrInfo" style="margin-top:6px"></div>
    <button class="w100" id="aSimpan" style="margin-top:12px">Simpan pengaturan</button></div>
  <div class="c"><h2>Cadangan data</h2>
    <div class="mu">Data murid dan nilai tersimpan <b>hanya di perangkat ini</b>. Unduh cadangan secara berkala (misal kirim ke WhatsApp sendiri / Google Drive), dan pakai untuk memindahkan data ke HP lain.</div>
    <div class="r" style="margin-top:8px"><button class="o" id="aExp">⬇️ Unduh cadangan</button>
    <label style="margin:0"><span class="o" style="display:flex;align-items:center;justify-content:center;min-height:44px;border:1px solid var(--bd);border-radius:10px;color:var(--tx);font-size:15px;font-weight:600;cursor:pointer">⬆️ Pulihkan</span><input type="file" id="aImp" accept=".json,application/json" style="display:none"></label></div>
    <div class="mu" style="margin-top:6px">${db.students.length} murid · ${db.sessions.length} penilaian tersimpan</div></div>
  <div class="c mu" style="font-size:12px">Teks Al-Qur'an: Rasm Utsmani riwayat Hafs dari <i>The Noble Qur'an Encyclopedia</i> (quranenc.com) melalui proyek quran-json (CC BY-SA 4.0). Huruf: Amiri Quran (SIL Open Font License).</div>`;
  const gInfo = () => {
    const rows = [...document.querySelectorAll('#aGr tr')].map(tr => ({ h: tr.querySelector('.gH').value.trim(), min: +tr.querySelector('.gMin').value })).filter(g => g.h).sort((a, b) => b.min - a.min);
    const max = +$('#aMax').value || 100;
    $('#aGrInfo').textContent = rows.map((g, i) => `${g.h}: ${g.min}–${i ? rows[i - 1].min - 1 : max}`).join(' · ');
    return rows;
  };
  const bindGr = () => { document.querySelectorAll('.gDel').forEach(b => b.onclick = () => { b.closest('tr').remove(); gInfo(); }); document.querySelectorAll('#aGr input').forEach(i => i.oninput = gInfo); };
  bindGr(); gInfo(); $('#aMax').oninput = gInfo;
  $('#aGrAdd').onclick = () => { $('#aGr').insertAdjacentHTML('beforeend', '<tr><td style="width:70px"><input class="gH" maxlength="3"></td><td>nilai minimal</td><td style="width:90px"><input class="gMin" type="number" inputmode="numeric" value="0"></td><td style="width:44px"><button class="o sm gDel" aria-label="Hapus">✕</button></td></tr>'); bindGr(); };
  $('#aGrDef').onclick = () => { st.grades = DEFAULT_GRADES; save(); viewAtur(); toast('Huruf nilai dikembalikan'); };
  $('#aSimpan').onclick = () => {
    const g = gInfo();
    if (!g.length) { toast('Isi minimal satu huruf nilai'); return; }
    Object.assign(st, {
      guru: $('#aGuru').value.trim(), kelas: $('#aKelas').value.trim(),
      max: Math.max(1, +$('#aMax').value || 100), jali: Math.max(0, +$('#aJali').value || 0), khafi: Math.max(0, +$('#aKhafi').value || 0), grades: g,
    });
    save(); viewAtur(); toast('Pengaturan disimpan');
  };
  $('#aExp').onclick = () => unduh(JSON.stringify({ app: 'catatan-tahsin', versi: 1, waktu: new Date().toISOString(), data: db }, null, 1), `cadangan-tahsin-${today()}.json`, 'application/json');
  $('#aImp').onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try {
      const j = JSON.parse(await f.text()); const d = fixDb(j.data || j);
      if (!confirm(`Pulihkan ${d.students.length} murid dan ${d.sessions.length} penilaian? Data di perangkat ini akan diganti.`)) return;
      db = d; save(); viewAtur(); toast('Data dipulihkan');
    } catch (err) { alert('File cadangan tidak valid.'); }
  };
}

// ---------- Mulai ----------
(async function mulai() {
  const p = new URLSearchParams(location.search);
  const ada = await muatAudioTersimpan();
  if (p.has('shared')) {
    history.replaceState(null, '', location.pathname);
    toast(ada ? '🎧 Audio diterima. Pilih murid & ayat, lalu dengarkan.' : 'Audio tidak terbaca. Coba Pilih audio.');
  }
  keTab('nilai');
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
