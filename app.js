const $ = s => document.querySelector(s);
const KEY = 'halu-v1';
const COLORS = ['#53bdeb', '#e9a23b', '#c77dff', '#ff7b7b', '#5fd38d', '#f78fb3'];
const uid = () => Math.random().toString(36).slice(2, 9);
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const addMin = (t, n = 1) => {
  const [h, m] = t.split(':').map(Number), x = (h * 60 + m + n) % 1440;
  return String(Math.floor(x / 60)).padStart(2, '0') + ':' + String(x % 60).padStart(2, '0');
};
const newStory = () => ({
  id: uid(), title: 'Cerita baru',
  chars: [{ id: uid(), name: 'Aku', color: COLORS[0], me: true }, { id: uid(), name: 'Dia', color: COLORS[1], me: false }],
  msgs: []
});

let db = null;
try { db = JSON.parse(localStorage.getItem(KEY)); } catch {}
if (!db || !db.stories || !db.stories.length) { const s = newStory(); db = { stories: [s], cur: s.id }; }
let active = null;
let play = null; // null = mode edit, angka = jumlah pesan yang sudah tampil

const story = () => db.stories.find(s => s.id === db.cur) || db.stories[0];
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch {} };
const char = id => story().chars.find(c => c.id === id);

function render() {
  const s = story();
  $('#title').value = s.title;
  $('#bPlay').textContent = play === null ? 'Putar' : 'Berhenti';
  if (!s.chars.some(c => c.id === active)) active = (s.chars.find(c => c.me) || s.chars[0]).id;

  $('#chips').replaceChildren(...s.chars.map(c => {
    const b = document.createElement('button');
    b.className = 'chip' + (c.id === active ? ' on' : '');
    b.textContent = c.name; b.style.setProperty('--c', c.color);
    b.onclick = () => { active = c.id; render(); };
    return b;
  }));

  const list = play === null ? s.msgs : s.msgs.slice(0, play);
  const group = s.chars.length > 2;
  $('#chat').replaceChildren(...list.map((m, i) => {
    const d = document.createElement('div');
    if (m.k === 'sys') { d.className = 'sys'; d.textContent = m.t; }
    else {
      const c = char(m.c) || { name: '?', color: '#999', me: false };
      const p = list[i - 1], first = !p || p.k === 'sys' || p.c !== m.c;
      d.className = 'b ' + (c.me ? 'me' : 'them') + (first ? ' first' : '');
      if (group && !c.me && first) {
        const n = document.createElement('span'); n.className = 'nm';
        n.textContent = c.name; n.style.color = c.color; d.append(n);
      }
      d.append(document.createTextNode(m.t));
      const tm = document.createElement('i'); tm.textContent = m.time || ''; d.append(tm);
    }
    if (play === null) d.onclick = () => editMsg(m);
    return d;
  }));
  $('#chat').scrollTop = $('#chat').scrollHeight;
  document.body.classList.toggle('playing', play !== null);
  save();
}

function add() {
  const el = $('#text'), t = el.value.trim();
  if (!t) return;
  const s = story(), k = $('#kind').value;
  const last = [...s.msgs].reverse().find(m => m.time);
  s.msgs.push({ id: uid(), c: active, t, k, time: k === 'sys' ? '' : addMin(last ? last.time : '20:59') });
  el.value = ''; el.style.height = 'auto'; render(); el.focus();
}

function dlg(html, mount) {
  const d = $('#dlg');
  d.innerHTML = html;
  d.onclose = render;
  d.showModal();
  if (mount) mount(d);
}

function editMsg(m) {
  const s = story();
  dlg(`<h3>Ubah pesan</h3>
    <textarea id="et"></textarea>
    <select id="ec">${s.chars.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select>
    <input id="etm" type="time">
    <div class="acts"><button id="edel">Hapus</button><button id="ecancel">Batal</button><button id="eok" class="pri">Simpan</button></div>`,
  d => {
    d.querySelector('#et').value = m.t;
    d.querySelector('#ec').value = m.c;
    d.querySelector('#etm').value = m.time || '';
    d.querySelector('#ecancel').onclick = () => d.close();
    d.querySelector('#edel').onclick = () => { s.msgs = s.msgs.filter(x => x !== m); d.close(); };
    d.querySelector('#eok').onclick = () => {
      m.t = d.querySelector('#et').value.trim() || m.t;
      m.c = d.querySelector('#ec').value;
      if (m.k !== 'sys') m.time = d.querySelector('#etm').value;
      d.close();
    };
  });
}

function charsDlg() {
  const s = story();
  dlg(`<h3>Tokoh</h3><div id="cl"></div>
    <div class="acts"><button id="addc">+ Tokoh</button><button id="done" class="pri">Selesai</button></div>`,
  d => {
    const draw = () => {
      const cl = d.querySelector('#cl'); cl.innerHTML = '';
      s.chars.forEach(c => {
        const r = document.createElement('div'); r.className = 'crow';
        r.innerHTML = `<input type="color" aria-label="Warna"><input class="nin" placeholder="Nama"><label><input type="radio" name="me"> Aku</label><button type="button" aria-label="Hapus">✕</button>`;
        const [col, nin, lab, del] = [r.children[0], r.children[1], r.children[2], r.children[3]];
        col.value = c.color; col.oninput = () => c.color = col.value;
        nin.value = c.name; nin.oninput = () => c.name = nin.value;
        const rad = lab.querySelector('input'); rad.checked = c.me;
        rad.onchange = () => { s.chars.forEach(x => x.me = x === c); };
        del.onclick = () => {
          if (s.chars.length < 2) return;
          if (!confirm('Hapus tokoh ini beserta semua pesannya?')) return;
          s.msgs = s.msgs.filter(m => m.c !== c.id); s.chars = s.chars.filter(x => x !== c); draw();
        };
        cl.append(r);
      });
    };
    draw();
    d.querySelector('#addc').onclick = () => {
      s.chars.push({ id: uid(), name: 'Tokoh ' + (s.chars.length + 1), color: COLORS[s.chars.length % COLORS.length], me: false });
      draw();
    };
    d.querySelector('#done').onclick = () => d.close();
  });
}

function storiesDlg() {
  dlg(`<h3>Cerita</h3><div id="sl"></div>
    <div class="acts"><button id="ns" class="pri">+ Cerita baru</button><button id="sc">Tutup</button></div>`,
  d => {
    const sl = d.querySelector('#sl');
    db.stories.forEach(s => {
      const r = document.createElement('div'); r.className = 'srow';
      const o = document.createElement('button'); o.className = 'full';
      o.textContent = s.title + ' (' + s.msgs.length + ')';
      o.onclick = () => { db.cur = s.id; play = null; d.close(); };
      const x = document.createElement('button'); x.className = 'del'; x.textContent = '✕'; x.setAttribute('aria-label', 'Hapus cerita');
      x.onclick = () => {
        if (db.stories.length < 2 || !confirm('Hapus cerita ini?')) return;
        db.stories = db.stories.filter(y => y !== s);
        if (db.cur === s.id) db.cur = db.stories[0].id;
        d.close(); storiesDlg();
      };
      r.append(o, x); sl.append(r);
    });
    d.querySelector('#ns').onclick = () => { const s = newStory(); db.stories.push(s); db.cur = s.id; play = null; d.close(); };
    d.querySelector('#sc').onclick = () => d.close();
  });
}

async function shot() {
  if (!window.html2canvas) return alert('Pustaka gambar belum termuat. Cek koneksi internet.');
  const w = document.createElement('div'); w.className = 'shot';
  const h = document.createElement('div'); h.className = 'head'; h.textContent = story().title;
  w.append(h, ...[...$('#chat').children].map(n => n.cloneNode(true)));
  document.body.append(w);
  try {
    const cv = await html2canvas(w, { backgroundColor: '#0b141a', scale: 2 });
    const a = document.createElement('a');
    a.download = (story().title || 'cerita') + '.png'; a.href = cv.toDataURL('image/png'); a.click();
  } finally { w.remove(); }
}

function download(name, text) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  a.download = name; a.click(); URL.revokeObjectURL(a.href);
}

function exportDlg() {
  dlg(`<h3>Ekspor & cadangan</h3>
    <button class="full" id="xp">Unduh sebagai gambar (PNG)</button>
    <button class="full" id="xj">Unduh cadangan semua cerita (JSON)</button>
    <label class="full" style="padding:.45rem .6rem">Impor cadangan <input type="file" id="xi" accept=".json"></label>
    <div class="acts"><button id="xc">Tutup</button></div>`,
  d => {
    d.querySelector('#xp').onclick = () => { d.close(); shot(); };
    d.querySelector('#xj').onclick = () => download('halu-cadangan.json', JSON.stringify(db));
    d.querySelector('#xc').onclick = () => d.close();
    d.querySelector('#xi').onchange = async e => {
      try {
        const data = JSON.parse(await e.target.files[0].text());
        if (!data.stories || !data.stories.length) throw 0;
        if (!confirm('Timpa semua cerita saat ini dengan cadangan ini?')) return;
        db = data; db.cur = db.cur || db.stories[0].id; d.close();
      } catch { alert('Berkas cadangan tidak valid.'); }
    };
  });
}

$('#send').onclick = add;
$('#text').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); add(); } });
$('#text').addEventListener('input', e => { e.target.style.height = 'auto'; e.target.style.height = e.target.scrollHeight + 'px'; });
$('#title').oninput = e => { story().title = e.target.value; save(); };
$('#bChars').onclick = charsDlg;
$('#bStories').onclick = storiesDlg;
$('#bExport').onclick = exportDlg;
$('#bPlay').onclick = () => { play = play === null ? 0 : null; render(); };
$('#chat').onclick = () => { if (play !== null && play < story().msgs.length) { play++; render(); } };

render();
