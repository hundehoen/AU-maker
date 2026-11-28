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

let shared = null, typing = false, warned = false;
const story = () => shared || db.stories.find(s => s.id === db.cur) || db.stories[0];
const save = () => {
  if (shared) return;
  try { localStorage.setItem(KEY, JSON.stringify(db)); }
  catch { if (!warned) { warned = true; alert('Penyimpanan browser penuh. Unduh cadangan JSON lewat menu Ekspor.'); } }
};
const label = m => m.k === 'stk' ? '🏷️ Stiker' : m.k === 'img' ? '📷 ' + (m.t || 'Foto') : m.k === 'vn' ? '🎤 ' + (m.t || 'Pesan suara') : m.t;
const partner = s => s.chars.find(c => !c.me) || s.chars[0];
function avatar(c) {
  let a;
  if (c.av) { a = document.createElement('img'); a.src = c.av; a.alt = c.name; }
  else { a = document.createElement('span'); a.style.background = c.color; a.textContent = (c.name || '?').trim().charAt(0).toUpperCase(); }
  a.className = 'av'; return a;
}
const mk = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };
const DEF = {
  dark: { wall: '#0b141a', me: '#005c4b', them: '#202c33' },
  light: { wall: '#efeae2', me: '#d9fdd3', them: '#ffffff' }
};
const ink = hex => { const n = parseInt(hex.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) > 150 ? '#111b21' : '#e9edef'; };
const fmt = t => (t || '').replace(':', '.');
const svg = (w, h, vb, inner, extra = 'fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"') =>
  `<svg viewBox="${vb}" width="${w}" height="${h}" ${extra}>${inner}</svg>`;
const IC = {
  back: svg(26, 26, '0 0 24 24', '<path d="M15 5l-7 7 7 7"/>', 'fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"'),
  video: svg(28, 20, '0 0 28 20', '<rect x="1.5" y="2" width="16" height="16" rx="4"/><path d="M19.5 8.5l6-3.5v10l-6-3.5z"/>'),
  call: svg(23, 23, '0 0 24 24', '<path d="M6.6 10.8a15 15 0 006.6 6.6l2.2-2.2a1 1 0 011-.25 11.4 11.4 0 003.6.57 1 1 0 011 1V20a1 1 0 01-1 1A17 17 0 013 4a1 1 0 011-1h3.5a1 1 0 011 1c0 1.25.2 2.45.57 3.6a1 1 0 01-.25 1z"/>'),
  plus: svg(28, 28, '0 0 24 24', '<path d="M12 4v16M4 12h16"/>'),
  stk: svg(24, 24, '0 0 24 24', '<path d="M4 7a3 3 0 013-3h10a3 3 0 013 3v6l-7 7H7a3 3 0 01-3-3z"/><path d="M20 13h-4a1 1 0 00-1 1v6"/>'),
  cam: svg(28, 24, '0 0 28 24', '<path d="M3 7h5l2-3h8l2 3h5v14H3z"/><circle cx="14" cy="14" r="4.5"/>'),
  mic: svg(26, 26, '0 0 24 24', '<rect x="9" y="2.5" width="6" height="12" rx="3"/><path d="M5.5 11a6.5 6.5 0 0013 0M12 18v3.5"/>'),
  sig: svg(18, 12, '0 0 18 12', '<rect y="8" width="3" height="4" rx="1"/><rect x="5" y="5.5" width="3" height="6.5" rx="1"/><rect x="10" y="3" width="3" height="9" rx="1"/><rect x="15" width="3" height="12" rx="1"/>', 'fill="currentColor"'),
  wifi: svg(18, 13, '0 0 18 13', '<path d="M1.5 4.5a11 11 0 0115 0M4 7.5a7.2 7.2 0 0110 0"/><circle cx="9" cy="11" r="1.2" fill="currentColor" stroke="none"/>', 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"'),
  bat: svg(28, 13, '0 0 28 13', '<rect x=".5" y=".5" width="23" height="12" rx="3.5" stroke="currentColor" opacity=".45"/><rect x="2" y="2" width="15" height="9" rx="2" fill="currentColor"/><rect x="25" y="4" width="2" height="5" rx="1" fill="currentColor" opacity=".45"/>', 'fill="none"')
};
const tkSpan = m => {
  const e = mk('span', 'tk ' + (m.st || 'read'));
  e.innerHTML = svg(16, 11, '0 0 17 11', '<path d="M1 6l3 3 6-7.5"/>' + (m.st === 'sent' ? '' : '<path d="M6.5 8.5l1 .8L13.5 2"/>'), 'fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"');
  return e;
};
const dayLabel = (s, n) => {
  const t = new Date((s.date || new Date().toISOString().slice(0, 10)) + 'T00:00:00'); t.setDate(t.getDate() + n);
  return t.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
};
const char = id => story().chars.find(c => c.id === id);

function render() {
  const s = story(), ph = $('#phone'), th = db.theme || 'dark', D = DEF[th];
  document.documentElement.dataset.theme = th;
  document.body.classList.toggle('view', !!shared);
  $('#title').value = s.title; $('#title').readOnly = !!shared;
  $('#bPlay').textContent = play === null ? 'Putar' : 'Berhenti';
  if (!s.chars.some(c => c.id === active)) active = (s.chars.find(c => c.me) || s.chars[0]).id;
  const me = s.cm || D.me, them = s.ct || D.them;
  ph.style.setProperty('--wall', s.wall || D.wall);
  ph.style.setProperty('--me', me); ph.style.setProperty('--tt', ink(them));
  ph.style.setProperty('--them', them); ph.style.setProperty('--mt', ink(me));
  ph.classList.toggle('nosb', s.sb === false);

  $('#chips').replaceChildren(...s.chars.map(c => {
    const b = mk('button', 'chip' + (c.id === active ? ' on' : ''), c.name);
    b.style.setProperty('--c', c.color);
    b.onclick = () => { active = c.id; render(); };
    return b;
  }));

  const group = s.chars.length > 2, pc = partner(s), real = s.msgs.filter(m => m.k !== 'sys');
  $('#sb').innerHTML = `<span>${esc(fmt(s.clock || '09:41'))}</span><i class="isl"></i><span class="sr">${IC.sig}${IC.wifi}${IC.bat}</span>`;
  $('#ib').innerHTML = `<span>${IC.plus}</span><div class="fld">${IC.stk}</div><span>${IC.cam}</span><span>${IC.mic}</span>`;
  const ch = $('#ch');
  ch.innerHTML = `<span>${IC.back}</span><i class="slot"></i><div class="nm2"><b></b><small></small></div><span class="ic">${IC.video}${IC.call}</span>`;
  ch.querySelector('.slot').replaceWith(avatar(group ? { name: s.title, color: '#6b7c85' } : pc));
  ch.querySelector('b').textContent = group ? s.title : pc.name;
  const stt = typing ? 'sedang mengetik…' : (s.status || (group ? s.chars.map(c => c.name).join(', ') : ''));
  const sm = ch.querySelector('small'); sm.textContent = stt; sm.hidden = !stt;

  const rep = $('#rep'), keep = rep.value;
  rep.innerHTML = '<option value="">Tanpa balasan</option>' + real.slice(-20).reverse()
    .map(m => `<option value="${m.id}">${esc(((char(m.c) || {}).name || '?') + ': ' + label(m).slice(0, 36))}</option>`).join('');
  rep.value = keep; rep.hidden = !real.length;

  const list = play === null ? s.msgs : s.msgs.slice(0, play);
  const nodes = []; let day = 0, pt = null, lastDay = -1, prev = null;
  const editable = play === null && !shared;
  list.forEach((m, i) => {
    if (m.k !== 'sys' && m.time) { if (pt && m.time < pt) day++; pt = m.time; }
    if (day !== lastDay) { lastDay = day; nodes.push(mk('div', 'sys day', dayLabel(s, day))); prev = null; }
    if (m.k === 'sys') {
      const d = mk('div', 'sys', m.t); if (editable) d.onclick = () => editMsg(m);
      nodes.push(d); prev = null; return;
    }
    const c = char(m.c) || { name: '?', color: '#999', me: false };
    const nx = list[i + 1];
    const first = !prev || prev.c !== m.c, last = !nx || nx.k === 'sys' || nx.c !== m.c || (nx.time && m.time && nx.time < m.time);
    prev = m;
    const d = mk('div', 'r ' + (c.me ? 'me' : 'them') + (first ? ' first' : '') + (last ? ' last' : '') + (m.k === 'stk' ? ' stk' : ''));
    let b;
    if (m.k === 'stk') {
      b = mk('div', 'stkw'); const im = mk('img'); im.src = m.img; im.alt = 'Stiker';
      const tp = mk('span', 'tp', fmt(m.time)); if (c.me) tp.append(tkSpan(m));
      b.append(im, tp);
    } else {
      b = mk('div', 'b');
      if (group && !c.me && first) { const n = mk('span', 'nm', c.name); n.style.color = c.color; b.append(n); }
      const q = m.r && s.msgs.find(x => x.id === m.r);
      if (q) {
        const qc = char(q.c) || { name: '?', color: '#999' }, e = mk('div', 'q');
        e.style.borderColor = qc.color;
        const qn = mk('b', '', qc.name); qn.style.color = qc.color;
        e.append(qn, mk('span', '', label(q))); b.append(e);
      }
      if (m.k === 'img') {
        const im = mk('img', 'pic'); im.src = m.img; im.alt = m.t || 'Gambar'; b.append(im);
        if (m.t) b.append(document.createTextNode(m.t));
      } else if (m.k === 'vn') {
        const v = mk('div', 'vn'), bars = mk('span', 'bars');
        for (let k = 0; k < 16; k++) { const w = mk('span'); w.style.height = (m.id.charCodeAt(k % m.id.length) * 7 % 14 + 6) + 'px'; bars.append(w); }
        v.append(mk('span', '', '▶'), bars, mk('span', '', m.t)); b.append(v);
      } else b.append(document.createTextNode(m.t));
      const tm = mk('i', '', fmt(m.time));
      if (c.me) tm.append(tkSpan(m));
      b.append(tm);
    }
    if (group && !c.me) d.append(last ? avatar(c) : mk('span', 'sp'));
    d.append(b);
    if (editable) d.onclick = () => editMsg(m);
    nodes.push(d);
  });
  if (typing && s.msgs[play]) {
    const c = char(s.msgs[play].c) || { name: '?', color: '#999', me: false };
    const d = mk('div', 'r first last ' + (c.me ? 'me' : 'them')), b = mk('div', 'b'), dots = mk('div', 'dots');
    dots.append(mk('span'), mk('span'), mk('span')); b.append(dots);
    if (group && !c.me) d.append(avatar(c));
    d.append(b); nodes.push(d);
  }
  $('#chat').replaceChildren(...nodes);
  $('#chat').scrollTop = $('#chat').scrollHeight;
  document.body.classList.toggle('playing', play !== null);
  save();
}

function push(extra) {
  const s = story(), el = $('#text'), last = [...s.msgs].reverse().find(m => m.time), k = $('#kind').value;
  s.msgs.push({ id: uid(), c: active, k, t: el.value.trim(), time: k === 'sys' ? '' : addMin(last ? last.time : '20:59'), st: 'read', r: $('#rep').value || undefined, ...extra });
  el.value = ''; el.style.height = 'auto'; $('#rep').value = ''; render(); el.focus();
}

function add() {
  const k = $('#kind').value, t = $('#text').value.trim();
  if (k === 'img' || k === 'stk') return $('#pic').click();
  if (k === 'vn') return push({ t: /^\d{1,2}:\d{2}$/.test(t) ? t : '0:' + String(5 + Math.floor(Math.random() * 40)).padStart(2, '0') });
  if (t) push({});
}

function dlg(html, mount) {
  const d = $('#dlg');
  d.innerHTML = html;
  d.onclose = render;
  d.showModal();
  if (mount) mount(d);
}

function editMsg(m) {
  const s = story(), sys = m.k === 'sys', me = (char(m.c) || {}).me;
  const opts = s.msgs.filter(x => x.k !== 'sys' && x !== m).slice(-30).reverse()
    .map(x => `<option value="${x.id}">${esc(((char(x.c) || {}).name || '?') + ': ' + label(x).slice(0, 36))}</option>`).join('');
  dlg(`<h3>Ubah pesan</h3>
    <textarea id="et"></textarea>
    ${sys ? '' : `<select id="ec">${s.chars.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select>
    <input id="etm" type="time">
    <select id="er"><option value="">Tanpa balasan</option>${opts}</select>
    ${me ? '<select id="es"><option value="sent">Terkirim ✓</option><option value="delivered">Diterima ✓✓</option><option value="read">Dibaca ✓✓ biru</option></select>' : ''}`}
    <div class="acts"><button id="edel">Hapus</button><button id="ecancel">Batal</button><button id="eok" class="pri">Simpan</button></div>`,
  d => {
    const q = x => d.querySelector(x);
    q('#et').value = m.t;
    if (!sys) { q('#ec').value = m.c; q('#etm').value = m.time || ''; q('#er').value = m.r || ''; if (me) q('#es').value = m.st || 'read'; }
    q('#ecancel').onclick = () => d.close();
    q('#edel').onclick = () => { s.msgs = s.msgs.filter(x => x !== m); d.close(); };
    q('#eok').onclick = () => {
      const t = q('#et').value.trim();
      if (t || m.k === 'img' || m.k === 'vn') m.t = t;
      if (!sys) { m.c = q('#ec').value; m.time = q('#etm').value; m.r = q('#er').value || undefined; if (me) m.st = q('#es').value; }
      d.close();
    };
  });
}

function setDlg() {
  const s = story(), D = DEF[db.theme || 'dark'];
  dlg(`<h3>Pengaturan chat</h3>
    <label class="lb">Status di header (mis. online)</label><input id="ss">
    <label class="lb">Tanggal pesan pertama</label><input id="sd" type="date">
    <label class="lb">Jam di status bar HP</label><input id="sk" type="time">
    <label class="lb">Status bar HP</label><select id="sv"><option value="1">Tampilkan</option><option value="0">Sembunyikan</option></select>
    <label class="lb">Tema</label><select id="st"><option value="dark">Gelap</option><option value="light">Terang</option></select>
    <label class="lb">Warna latar chat</label><input id="cw" type="color">
    <label class="lb">Warna bubble Aku</label><input id="cm" type="color">
    <label class="lb">Warna bubble lawan bicara</label><input id="ct" type="color">
    <div class="acts"><button id="sr">Atur ulang warna</button><button id="so" class="pri">Selesai</button></div>`,
  d => {
    const q = x => d.querySelector(x);
    const init = { cw: s.wall || D.wall, cm: s.cm || D.me, ct: s.ct || D.them };
    q('#ss').value = s.status || ''; q('#sd').value = s.date || new Date().toISOString().slice(0, 10);
    q('#sk').value = s.clock || '09:41'; q('#sv').value = s.sb === false ? '0' : '1'; q('#st').value = db.theme || 'dark';
    Object.keys(init).forEach(k => q('#' + k).value = init[k]);
    q('#sr').onclick = () => { delete s.wall; delete s.cm; delete s.ct; d.close(); };
    q('#so').onclick = () => {
      s.status = q('#ss').value.trim(); s.date = q('#sd').value; s.clock = q('#sk').value;
      s.sb = q('#sv').value === '1'; db.theme = q('#st').value;
      if (q('#cw').value !== init.cw) s.wall = q('#cw').value;
      if (q('#cm').value !== init.cm) s.cm = q('#cm').value;
      if (q('#ct').value !== init.ct) s.ct = q('#ct').value;
      d.close();
    };
  });
}

function readImg(file, max = 480, qual = 0.75, type = 'image/jpeg') {
  return new Promise((res, rej) => {
    const img = new Image(), u = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height)), cv = document.createElement('canvas');
      cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      URL.revokeObjectURL(u); res(cv.toDataURL(type, qual));
    };
    img.onerror = rej; img.src = u;
  });
}

async function pack(obj) {
  const cs = new Blob([JSON.stringify(obj)]).stream().pipeThrough(new CompressionStream('gzip'));
  let x = ''; new Uint8Array(await new Response(cs).arrayBuffer()).forEach(b => x += String.fromCharCode(b));
  return btoa(x).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
async function unpack(str) {
  const u8 = Uint8Array.from(atob(str.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  return JSON.parse(await new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
}
async function share() {
  const s = JSON.parse(JSON.stringify(story()));
  s.chars.forEach(c => delete c.av);
  s.msgs = s.msgs.map(m => { if (m.k === 'img') { m = { ...m, k: 'msg', t: '📷 ' + (m.t || 'Foto') }; delete m.img; } return m; });
  let url;
  try { url = location.origin + location.pathname + '#s=' + await pack(s); }
  catch { return alert('Browser ini belum mendukung berbagi lewat link.'); }
  if (url.length > 60000) return alert('Cerita terlalu panjang untuk dijadikan link. Pakai cadangan JSON.');
  try { await navigator.clipboard.writeText(url); alert('Link berbagi sudah disalin.'); } catch { prompt('Salin link ini:', url); }
}

function readAvatar(file) {
  return new Promise((res, rej) => {
    const img = new Image(), u = URL.createObjectURL(file);
    img.onload = () => {
      const S = 128, cv = document.createElement('canvas'); cv.width = cv.height = S;
      const m = Math.min(img.width, img.height);
      cv.getContext('2d').drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, S, S);
      URL.revokeObjectURL(u); res(cv.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = rej; img.src = u;
  });
}

function charsDlg() {
  const s = story();
  dlg(`<h3>Tokoh</h3><div id="cl"></div>
    <div class="acts"><button id="addc">+ Tokoh</button><button id="done" class="pri">Selesai</button></div>
    <input type="file" id="pf" accept="image/*" hidden>`,
  d => {
    const pf = d.querySelector('#pf');
    let target = null;
    pf.onchange = async () => {
      const f = pf.files[0]; pf.value = '';
      if (!f || !target) return;
      try { target.av = await readAvatar(f); draw(); }
      catch { alert('Foto tidak bisa dibaca. Coba berkas JPG atau PNG.'); }
    };
    const draw = () => {
      const cl = d.querySelector('#cl'); cl.innerHTML = '';
      s.chars.forEach(c => {
        const r = document.createElement('div'); r.className = 'crow';
        r.innerHTML = `<input type="color" aria-label="Warna"><input class="nin" placeholder="Nama"><label><input type="radio" name="me"> Aku</label><button type="button" class="del" aria-label="Hapus tokoh">✕</button>`;
        const ab = document.createElement('button');
        ab.type = 'button'; ab.className = 'avb'; ab.title = 'Ganti foto profil'; ab.setAttribute('aria-label', 'Ganti foto profil');
        if (c.av) ab.style.backgroundImage = `url(${c.av})`;
        else { ab.textContent = (c.name || '?').trim().charAt(0).toUpperCase(); ab.style.background = c.color; }
        ab.onclick = () => { target = c; pf.click(); };
        r.prepend(ab);
        const col = r.querySelector('input[type=color]'), nin = r.querySelector('.nin');
        col.value = c.color; col.oninput = () => { c.color = col.value; if (!c.av) ab.style.background = c.color; };
        nin.value = c.name; nin.oninput = () => { c.name = nin.value; if (!c.av) ab.textContent = (c.name || '?').trim().charAt(0).toUpperCase(); };
        const rad = r.querySelector('input[type=radio]'); rad.checked = c.me;
        rad.onchange = () => { s.chars.forEach(x => x.me = x === c); };
        r.querySelector('.del').onclick = () => {
          if (s.chars.length < 2) return;
          if (!confirm('Hapus tokoh ini beserta semua pesannya?')) return;
          s.msgs = s.msgs.filter(m => m.c !== c.id); s.chars = s.chars.filter(x => x !== c); draw();
        };
        if (c.av) {
          const rm = document.createElement('button'); rm.type = 'button'; rm.className = 'rm'; rm.textContent = 'Hapus foto';
          rm.onclick = () => { delete c.av; draw(); };
          r.append(rm);
        }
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
  const w = $('#phone').cloneNode(true); w.removeAttribute('id'); w.classList.add('shot');
  document.body.append(w);
  try {
    const cv = await html2canvas(w, { backgroundColor: null, scale: w.offsetHeight > 3000 ? 2 : 3 });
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
    <button class="full" id="xl">Salin link berbagi (tanpa foto & gambar)</button>
    <button class="full" id="xj">Unduh cadangan semua cerita (JSON)</button>
    <label class="full" style="padding:.45rem .6rem">Impor cadangan <input type="file" id="xi" accept=".json"></label>
    <div class="acts"><button id="xc">Tutup</button></div>`,
  d => {
    d.querySelector('#xp').onclick = () => { d.close(); shot(); };
    d.querySelector('#xl').onclick = share;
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
$('#bPlay').onclick = () => { typing = false; play = play === null ? 0 : null; render(); };
$('#chat').onclick = () => {
  const s = story();
  if (play === null || typing || play >= s.msgs.length) return;
  if (s.msgs[play].k === 'sys') { play++; return render(); }
  typing = true; render();
  setTimeout(() => { if (!typing) return; typing = false; if (play !== null) play++; render(); }, 900);
};
$('#ch').onclick = () => { if (!shared) setDlg(); };
$('#ch').onkeydown = e => { if (e.key === 'Enter') $('#ch').click(); };
$('#kind').onchange = e => {
  $('#text').placeholder = { msg: 'Ketik pesan…', sys: 'Tulis keterangan…', img: 'Keterangan gambar (opsional)', vn: 'Durasi, mis. 0:12 (opsional)', stk: 'Pilih gambar stiker' }[e.target.value];
};
$('#pic').onchange = async e => {
  const f = e.target.files[0]; e.target.value = '';
  if (!f) return;
  try { push({ img: $('#kind').value === 'stk' ? await readImg(f, 256, 0.85, 'image/webp') : await readImg(f) }); } catch { alert('Gambar tidak bisa dibaca. Coba berkas JPG atau PNG.'); }
};
$('#bSave').onclick = () => {
  const s = { ...shared, id: uid() }; shared = null; db.stories.push(s); db.cur = s.id; play = null;
  history.replaceState(null, '', location.pathname); render();
};

(async () => {
  if (location.hash.startsWith('#s=')) {
    try { shared = await unpack(location.hash.slice(3)); play = 0; } catch { shared = null; }
  }
  render();
})();
