// PulmoRecords κινητό - vb.js v1.1 (shell 1.6, night 10->11/12/2026, TONIGHT.md §2): the file now holds only the
//   endobronchial view -> picture as large as possible (portrait full width under one thin line; landscape full height, controls in a
//   column or as a thin bar on the picture, whichever gives the bigger picture), pinch + double-tap zoom (kept while stepping, pan with
//   one finger, double tap again = fit), swipe = one step only when not zoomed, «Νέα έκδοση – Λήψη (x MB)». v1.0 (shell 1.5, night 09->10/12/2026, TONIGHT.md §3): virtual bronchoscopy step by step on the phone.
//   Only for the studies the doctor ticked «Στο κινητό» in PulmoRecords: the main file (pulmorecords.prm, export v1.7) then has
//   patient.vbPhone = [{id, d, tgt, f, sz, h, n, k, v}] and Google Drive has vb_<ID>_<YYYYMMDD>.prm (AES-256-GCM, export vb_phone.py).
//   - «Σύνοψη»: the existing card «Εικονική βρογχοσκόπηση dd/mm» gets «Προβολή βήμα-βήμα» (stored) or «Λήψη (7 MB)» (not yet).
//   - «Λήψη»: Google Drive connected -> the Google Picker already filtered on vb_<ID>_<date> in the folder of pulmorecords.prm
//     (drive.file: the phone may only open files it was given); else the normal file picker. SHA-256 = the main file's entry,
//     else a clear message (old / other file). The file is stored ENCRYPTED in its own IndexedDB database «prmvb» (never the
//     main «prm»): the main data never wait for it, a full phone never touches them (QuotaExceeded -> message only).
//   - decrypted only while the viewer is open (the key travels inside the password-encrypted main file); closing frees it.
//   - viewer = the approved desktop viewer, for touch: dark, picture full width, name + «γενεά · ως τον στόχο · αεραγωγός · n/N»,
//     ⏮ ◀ ▶ ▶| ⏭ (≥ 44 px), swipe = one step, long press = play, slider, bifurcation list with photos (tap = jump), badge
//     «Πλησιέστερος βρόγχος», colour help, airway tree + CT relation. Landscape: picture left, list right. Back = close.
//   - «Βρογχοσκοπήσεις στο κινητό» (list screen): space used, «Κράτησε», «Αφαίρεση από το κινητό». Automatic removal 14 days
//     after the analysis date unless kept; an unticked study is removed at the next unlock unless kept.
(function () {
  'use strict';
  var S = window.PRMSHELL;
  if (!S) return;
  var FMT_MAX = 1, KEEP_DAYS = 14, FPS = 5;
  var $ = function (id) { return document.getElementById(id); };
  var qs = new URLSearchParams(location.search);
  var TESTDAY = /^\d{4}-\d{2}-\d{2}$/.test(qs.get('today') || '') ? qs.get('today') : null;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function dm(s) { return s ? s.slice(8, 10) + '/' + s.slice(5, 7) : ''; }
  function dmy(s) { return s ? s.slice(8, 10) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4) : ''; }
  function mb(n) { return n >= 1e6 ? (Math.round(n / 1e5) / 10).toString().replace('.', ',') + ' MB' : Math.max(1, Math.round(n / 1e3)) + ' kB'; }
  function today() { if (TESTDAY) return TESTDAY; var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function plusDays(s, n) { var d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); }
  function b64(s) { var b = atob(s), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
  function hex(buf) { var u = new Uint8Array(buf), s = ''; for (var i = 0; i < u.length; i++) s += ('0' + u[i].toString(16)).slice(-2); return s; }

  // ------------------------------------------------------------ own IndexedDB «prmvb»: meta (small) + buf (the encrypted file)
  function vdb() {
    return new Promise(function (res, rej) {
      var r = indexedDB.open('prmvb', 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('meta'); r.result.createObjectStore('buf'); };
      r.onsuccess = function () { res(r.result); };
      r.onerror = function () { rej(r.error); };
    });
  }
  function tx(stores, mode, fn) {
    return vdb().then(function (db) {
      return new Promise(function (res, rej) {
        var t = db.transaction(stores, mode), out = fn(t);
        t.oncomplete = function () { db.close(); res(out && out.result !== undefined ? out.result : out); };
        t.onerror = function () { rej(t.error); };
        t.onabort = function () { db.close(); rej(t.error || new Error('abort')); };
      });
    });
  }
  function metaAll() { return tx(['meta'], 'readonly', function (t) { return t.objectStore('meta').getAll(); }).then(function (r) { return r || []; }); }
  function bufGet(id) { return tx(['buf'], 'readonly', function (t) { return t.objectStore('buf').get(id); }); }
  function putFile(m, buf) { return tx(['meta', 'buf'], 'readwrite', function (t) { t.objectStore('buf').put(buf, m.id); t.objectStore('meta').put(m, m.id); }); }
  function putMeta(m) { return tx(['meta'], 'readwrite', function (t) { t.objectStore('meta').put(m, m.id); }); }
  function delFile(id) { return tx(['meta', 'buf'], 'readwrite', function (t) { t.objectStore('meta').delete(id); t.objectStore('buf').delete(id); }); }
  function wipeAll() { return new Promise(function (res) { var r = indexedDB.deleteDatabase('prmvb'); r.onsuccess = r.onerror = r.onblocked = function () { res(); }; }); }

  var META = {};                    // id -> stored meta {id, f, h, sz, d, at, pin}
  function refreshMeta() { return metaAll().then(function (L) { META = {}; L.forEach(function (m) { META[m.id] = m; }); return META; }).catch(function () { META = {}; return META; }); }

  // ------------------------------------------------------------ entries of the main file
  function entries() {
    var D = S.data(), out = {};
    ((D && D.patients) || []).forEach(function (p) { (p.vbPhone || []).forEach(function (e) { out[e.id] = { e: e, p: p }; }); });
    return out;
  }

  // ------------------------------------------------------------ «Σύνοψη»: the button on the existing card
  var CSS = '.vbpr{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:10px}.vbpr span{font-size:14px;color:#5F5E5A}' +
    '.vbpb{min-height:44px;border:0;border-radius:999px;padding:0 18px;background:#1F6F8B;color:#fff;font:inherit;font-size:15px;font-weight:700;cursor:pointer}' +
    '.vbpb.dl{background:#DDF25C;color:#2C2C2A}.vbpb:disabled{opacity:.6}.vbpm{flex-basis:100%;border-radius:10px;padding:8px 12px;font-size:14.5px;background:#FAEEDA;color:#633806}' +
    '.vbpm.ok{background:#E8F3D6;color:#2D4A0E}.vbpm.red{background:#FCEBEB;color:#791F1F}' +
    ':host(.dark) .vbpr span{color:#B4B2A9}:host(.dark) .vbpb{background:#2E95B8}:host(.dark) .vbpb.dl{background:#DDF25C;color:#2C2C2A}' +
    ':host(.dark) .vbpm{background:#4A3510;color:#FAC775}:host(.dark) .vbpm.ok{background:#263A12;color:#D5EDB0}:host(.dark) .vbpm.red{background:#5C211A;color:#FFD9D3}';
  var MSG = {};                     // id -> [text, kind] shown on the card (survives the renderer's redraws)
  function decorate(app, p) {
    if (!app || !p || !(p.vbPhone || []).length) return;
    var root = app.getRootNode();
    if (root && root.appendChild && !root.querySelector('style[data-vb]')) { var st = document.createElement('style'); st.setAttribute('data-vb', '1'); st.textContent = CSS; root.appendChild(st); }
    var go = function () { inject(app, p); };
    refreshMeta().then(go);
    if (!app.__vb) {
      app.__vb = 1;
      new MutationObserver(function () { if (!app.querySelector('.vbpr')) go(); }).observe(app, { childList: true });
      app.addEventListener('click', function (ev) {
        var b = ev.target.closest && ev.target.closest('[data-vbid]');
        if (!b) return;
        ev.stopPropagation();
        var id = Number(b.getAttribute('data-vbid')), x = entries()[id];
        if (x) act(x.e, x.p, app);
      });
    }
  }
  function card(app) {
    var hs = app.querySelectorAll('h3');
    for (var i = 0; i < hs.length; i++) if (hs[i].textContent.indexOf('Εικονική βρογχοσκόπηση') === 0) return hs[i].closest('.card') || hs[i].parentNode;
    return null;
  }
  function inject(app, p) {
    var c = card(app), L = p.vbPhone || [];
    if (!c) return;
    [].forEach.call(c.querySelectorAll('.vbpr'), function (x) { x.parentNode.removeChild(x); });
    var last = p.vbLast && p.vbLast.d, h = '';
    L.forEach(function (e) {
      var m = META[e.id], have = m && m.h === e.h, old = m && m.h !== e.h, msg = MSG[e.id];
      h += '<div class="vbpr" data-vbrow="' + e.id + '">' + (L.length > 1 || e.d !== last ? '<span>' + esc(dm(e.d)) + (e.tgt ? ' · ' + esc(e.tgt) : '') + '</span>' : '') +
        (have ? '<button type="button" class="vbpb" data-vbid="' + e.id + '">Προβολή βήμα-βήμα</button>'
          : '<button type="button" class="vbpb dl" data-vbid="' + e.id + '">' + (old ? 'Νέα έκδοση – Λήψη' : 'Λήψη') + ' (' + mb(e.sz) + ')</button><span>' + (old ? '' : 'Προβολή βήμα-βήμα μετά τη λήψη') + '</span>') +
        (msg ? '<div class="vbpm ' + (msg[1] || '') + '" role="status">' + esc(msg[0]) + '</div>' : '') + '</div>';
    });
    c.insertAdjacentHTML('beforeend', h);
  }
  function say(app, id, t, kind) { MSG[id] = t ? [t, kind] : null; var p = curP; if (p) inject(app, p); }
  var curP = null;

  // ------------------------------------------------------------ «Λήψη» -> check -> store
  function act(e, p, app) {
    curP = p;
    var m = META[e.id];
    if (m && m.h === e.h) { say(app, e.id, ''); return open(e, p, app); }
    if (!(e.v <= FMT_MAX)) { say(app, e.id, 'Χρειάζεται ενημέρωση εφαρμογής για αυτή τη βρογχοσκόπηση (άνοιγμα της διεύθυνσης της εφαρμογής με internet).', 'red'); return; }
    var name = e.f.replace(/\.prm$/, '');
    var D = window.PRMDRIVE, viaDrive = !!(D && D.connected && D.connected() && D.getNamed);
    say(app, e.id, viaDrive ? 'Λήψη από το Google Drive…' : 'Επιλέξτε το αρχείο ' + e.f + ' (φάκελος «PulmoRecords κινητό»).', 'ok');
    var get = viaDrive ? D.getNamed(name, e.f) : pickLocal();
    return get.then(function (buf) { return check(e, buf).then(function () { return space(buf.byteLength); }).then(function () {
      return putFile({ id: e.id, f: e.f, h: e.h, sz: buf.byteLength, d: e.d, at: today(), pin: !!(META[e.id] && META[e.id].pin) }, buf);
    }); }).then(function () {
      return refreshMeta();
    }).then(function () {
      say(app, e.id, '');
      return open(e, p, app);
    }).catch(function (err) {
      var t = errText(err, e);
      say(app, e.id, t ? t[0] : '', t ? t[1] : '');
    });
  }
  function errText(err, e) {
    var m = err && (err.message || err.name);
    if (m === 'cancel') return null;
    if (m === 'quota' || (err && err.name === 'QuotaExceededError')) return ['Δεν υπάρχει χώρος στο κινητό για αυτή τη βρογχοσκόπηση (' + mb(e.sz) + '). Αφαιρέστε άλλες από «Βρογχοσκοπήσεις στο κινητό». Τα υπόλοιπα δεδομένα δεν επηρεάστηκαν.', 'red'];
    if (m === 'hash-old') return ['Το αρχείο είναι άλλη (παλαιότερη) έκδοση αυτής της βρογχοσκόπησης. Κάντε «Εξαγωγή για κινητό» στο PulmoRecords, «Ενημέρωση» εδώ και ξαναδοκιμάστε.', 'amb'];
    if (m === 'hash-other') return ['Αυτό είναι άλλο αρχείο. Επιλέξτε το ' + e.f + '.', 'amb'];
    if (m === 'notvb') return ['Το αρχείο δεν είναι αρχείο εικονικής βρογχοσκόπησης του PulmoRecords κινητό (' + e.f + ').', 'red'];
    if (m === 'newer') return ['Χρειάζεται ενημέρωση εφαρμογής για αυτή τη βρογχοσκόπηση (άνοιγμα της διεύθυνσης της εφαρμογής με internet).', 'red'];
    if (m === 'gone' || m === 'nofile') return ['Το αρχείο ' + e.f + ' δεν βρέθηκε στο Google Drive (φάκελος «PulmoRecords κινητό»). Στο PulmoRecords: «Εξαγωγή για κινητό» με το «Στο κινητό» επιλεγμένο.', 'amb'];
    if (m === 'offline') return ['Δεν υπάρχει σύνδεση στο internet. Η λήψη γίνεται μία φορά· μετά η προβολή δουλεύει και χωρίς σύνδεση.', 'amb'];
    if (m === 'auth') return ['Χρειάζεται ξανά σύνδεση με Google: ☰ → «Σύνδεση με Google Drive».', 'amb'];
    if (m === 'decrypt') return ['Η βρογχοσκόπηση δεν άνοιξε με τον τρέχοντα κωδικό. Κάντε «Εξαγωγή για κινητό» στο PulmoRecords, «Ενημέρωση» εδώ και ξανά «Λήψη».', 'red'];
    return ['Η λήψη δεν έγινε (' + (m || err) + '). Τα υπόλοιπα δεδομένα δεν επηρεάστηκαν.', 'red'];
  }
  function pickLocal() {
    return new Promise(function (res, rej) {
      var inp = $('vbfile');
      inp.value = '';
      inp.onchange = function () {
        var f = inp.files && inp.files[0];
        if (!f) return rej(new Error('cancel'));
        var rd = new FileReader();
        rd.onload = function () { res(rd.result); };
        rd.onerror = function () { rej(new Error('read')); };
        rd.readAsArrayBuffer(f);
      };
      inp.click();
    });
  }
  function header(buf) {           // b'PRV1\n' + header JSON + b'\n' + ciphertext||tag
    var u = new Uint8Array(buf, 0, Math.min(buf.byteLength, 4096)), s = new TextDecoder().decode(u);
    if (s.slice(0, 5) !== 'PRV1\n') return null;
    var j = s.indexOf('\n', 5);
    if (j < 0) return null;
    try { var h = JSON.parse(s.slice(5, j)); h._off = new TextEncoder().encode(s.slice(0, j + 1)).length; return h; } catch (x) { return null; }
  }
  function check(e, buf) {
    var h = header(buf);
    if (!h || h.fmt !== 'PRV1') return Promise.reject(new Error('notvb'));
    if (!(h.v <= FMT_MAX)) return Promise.reject(new Error('newer'));
    return crypto.subtle.digest('SHA-256', buf).then(function (d) {
      if (hex(d) === e.h) return true;
      throw new Error(h.id === e.id ? 'hash-old' : 'hash-other');
    });
  }
  function space(n) {
    if (!navigator.storage || !navigator.storage.estimate) return Promise.resolve();
    return navigator.storage.estimate().then(function (q) { if (q && q.quota && q.usage != null && q.quota - q.usage < n * 1.2 + 2e6) throw new Error('quota'); }, function () {});
  }

  // ------------------------------------------------------------ the viewer (decrypted only while open)
  var V = null;                     // {meta, urls[], i, timer, e, p}
  function decrypt(e, buf) {
    var h = header(buf);
    if (!h) return Promise.reject(new Error('notvb'));
    return crypto.subtle.importKey('raw', b64(e.k), { name: 'AES-GCM' }, false, ['decrypt']).then(function (key) {
      return crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(h.enc.iv), tagLength: 128 }, key, new Uint8Array(buf, h._off));
    }).catch(function (x) { throw x && x.message === 'notvb' ? x : new Error('decrypt'); });
  }
  function unpack(plain) {
    var u = new Uint8Array(plain), dv = new DataView(plain);
    if (String.fromCharCode(u[0], u[1], u[2], u[3]) !== 'PRVB') throw new Error('notvb');
    var n = dv.getUint32(4, true), meta = JSON.parse(new TextDecoder().decode(u.subarray(8, 8 + n))), base = 8 + n;
    var urls = meta.blobs.map(function (b) { return URL.createObjectURL(new Blob([u.subarray(base + b[0], base + b[0] + b[1])], { type: 'image/jpeg' })); });
    return { meta: meta, urls: urls };
  }
  var T0 = 0, TIMES = { open: null, steps: [] };
  function open(e, p, app) {
    T0 = performance.now();
    return bufGet(e.id).then(function (buf) {
      if (!buf) throw new Error('nofile');
      return decrypt(e, buf);
    }).then(function (plain) {
      var x = unpack(plain);
      plain = null;
      show(e, p, x);
      return new Promise(function (res) { var im = $('vbIm'); if (im.complete && im.naturalWidth) res(); else { im.onload = im.onerror = function () { res(); }; } });
    }).then(function () {
      TIMES.open = Math.round(performance.now() - T0);
    }).catch(function (err) {
      close(true);
      var t = errText(err, e);
      if (t) say(app, e.id, t[0], t[1]);
    });
  }
  function show(e, p, x) {
    if (V) close(true);
    V = { meta: x.meta, urls: x.urls, i: 0, timer: null, e: e, p: p };
    var M = V.meta, cl = M.cls || 3;
    $('vbTtl').textContent = 'Εικονική βρογχοσκόπηση ' + dmy(e.d) + (p && p.name ? ' · ' + p.name : '');
    $('vbBadge').className = 'vbbadge c' + cl;
    $('vbBadge').textContent = 'Πλησιέστερος βρόγχος ' + (M.closest || '–') + (M.gap != null ? ' · ' + String(M.gap).replace('.', ',') + ' mm' : '') + ' (' + ({ 1: 'κόκκινο: 0–2 mm', 2: '2–4 mm', 3: '> 4 mm' }[cl] || '') + ')';
    $('vbRoute').textContent = M.route || '';
    $('vbSl').max = M.frames.length - 1;
    $('vbBl').innerHTML = M.bifs.map(function (b, k) {
      return '<button type="button" class="vbb" data-k="' + k + '">' + (b.p != null ? '<img alt="" src="' + V.urls[b.p] + '">' : '<span class="vbnp"></span>') +
        '<span><b>' + esc(b.name) + '</b><small>γενεά ' + esc(b.gen) + ' · εικόνα ' + (b.i + 1) + '</small></span></button>';
    }).join('');
    $('vbPics').innerHTML = (M.pics || []).map(function (q) { return '<figure><img alt="" loading="lazy" src="' + V.urls[q.b] + '"><figcaption>' + esc(q.t) + '</figcaption></figure>'; }).join('');
    $('vbNote').textContent = M.nAll && M.nAll !== M.frames.length ? 'Στο κινητό ' + M.frames.length + ' από ' + M.nAll + ' εικόνες (όλοι οι διχασμοί και το τέλος της διαδρομής)· όλες στο PulmoRecords.' : '';
    $('vbv').classList.remove('hide', 'lst');
    zfit();
    document.body.classList.add('noscroll');
    try { history.pushState({ vb: e.id, p: p && p.pid }, '', location.pathname + location.search); } catch (x) {}
    go(0);
  }
  function go(n) {
    if (!V) return;
    var F = V.meta.frames, t = performance.now();
    V.i = Math.max(0, Math.min(F.length - 1, n));
    var f = F[V.i], im = $('vbIm');
    if (!im.onload0) { im.onload0 = 1; im.addEventListener('load', layout); }
    im.src = V.urls[f.b];
    $('vbSl').value = V.i;
    $('vbNm').textContent = f.name || 'Τραχεία';
    $('vbMt').textContent = 'γενεά ' + f.gen + ' · ως τον στόχο ' + f.rem + ' mm · αεραγωγός Ø ' + String(f.d).replace('.', ',') + ' mm';
    $('vbCn').textContent = (V.i + 1) + ' / ' + F.length;
    var cur = -1;
    V.meta.bifs.forEach(function (b, k) { if (b.i <= V.i) cur = k; });
    [].forEach.call($('vbBl').children, function (el, k) { el.classList.toggle('on', k === cur); });
    if (im.decode) im.decode().then(function () { TIMES.steps.push(Math.round(performance.now() - t)); if (TIMES.steps.length > 200) TIMES.steps.shift(); }, function () {});
    for (var k = 1; k <= 2; k++) { var j = V.i + k; if (j < F.length) { var pre = new Image(); pre.src = V.urls[F[j].b]; } }
    S.touch();
  }
  function nextB(dir) {
    if (!V) return;
    var fr = V.meta.bifs.map(function (b) { return b.i; }), i = V.i, t;
    if (dir > 0) t = fr.filter(function (x) { return x > i; })[0];
    else t = fr.filter(function (x) { return x < i; }).pop();
    go(t === undefined ? (dir > 0 ? V.meta.frames.length - 1 : 0) : t);
  }
  function play() {
    if (!V) return;
    if (V.timer) { clearInterval(V.timer); V.timer = null; $('vbPl').textContent = '▶'; $('vbPl').setAttribute('aria-label', 'Αναπαραγωγή'); return; }
    if (V.i >= V.meta.frames.length - 1) go(0);
    $('vbPl').textContent = '❚❚'; $('vbPl').setAttribute('aria-label', 'Παύση');
    V.timer = setInterval(function () { if (!V) return; if (V.i >= V.meta.frames.length - 1) { play(); return; } go(V.i + 1); }, 1000 / FPS);
  }
  function close(silent) {
    if (!V) { $('vbv').classList.add('hide'); return; }
    if (V.timer) clearInterval(V.timer);
    V.urls.forEach(function (u) { URL.revokeObjectURL(u); });
    V = null;
    $('vbIm').removeAttribute('src');
    P = {}; G = null; tap = null; clearTimeout(lp); AR = 0; zfit();
    $('vbIm').style.width = $('vbIm').style.height = ''; $('vbv').classList.remove('lside', 'lover', 'lst');
    $('vbBl').innerHTML = ''; $('vbPics').innerHTML = '';
    $('vbv').classList.add('hide');
    document.body.classList.remove('noscroll');
    $('vbPl').textContent = '▶';
    if (!silent && history.state && history.state.vb) history.back();
  }
  // ------------------------------------------------------------ layout: the bigger picture wins (v1.1)
  var SIDE_W = 252, AR = 0;
  function layout() {
    if (!V) return;
    var v = $('vbv'), im = $('vbIm'), ar = im.naturalWidth && im.naturalHeight ? im.naturalWidth / im.naturalHeight : (V.meta.w && V.meta.h ? V.meta.w / V.meta.h : 0);
    if (!ar) return;
    var W = v.clientWidth || innerWidth, H = v.clientHeight || innerHeight, land = W > H && W >= 560, m = '';
    if (land) m = Math.min(W, H * ar) > Math.min(W - SIDE_W, H * ar) + 1 ? 'lover' : 'lside';
    var key = [m, W, H, ar.toFixed(4)].join();
    if (key === AR) return;
    AR = key;
    v.classList.toggle('lover', m === 'lover'); v.classList.toggle('lside', m === 'lside');
    if (m) {
      var w = Math.min(m === 'lover' ? W : W - SIDE_W, H * ar);
      im.style.width = w + 'px'; im.style.height = (w / ar) + 'px';
    } else { v.classList.remove('lst'); im.style.width = im.style.height = ''; }
    zfit();
  }
  function list(on) { var v = $('vbv'); on = on === undefined ? !v.classList.contains('lst') : on; v.classList.toggle('lst', on); $('vbLst').setAttribute('aria-expanded', on ? 'true' : 'false'); }

  // ------------------------------------------------------------ zoom: pinch, double tap, pan (v1.1). Z survives a step, not a close / turn
  var ZMAX = 6, ZTAP = 2.5, Z = { s: 1, x: 0, y: 0 };
  function zbox() { var st = $('vbStage'), im = $('vbIm'); return { W: st.clientWidth, H: st.clientHeight, w: im.offsetWidth, h: im.offsetHeight, l: im.offsetLeft, t: im.offsetTop }; }
  function zput() {
    var b = zbox();
    if (Z.s <= 1.01) { Z.s = 1; Z.x = Z.y = 0; } else {
      var cl = function (v, off, size, box) {                        // the picture covers the stage, or stays centred when smaller
        var z = size * Z.s;
        return z <= box ? (box - z) / 2 - off : Math.min(-off, Math.max(box - z - off, v));
      };
      Z.x = cl(Z.x, b.l, b.w, b.W); Z.y = cl(Z.y, b.t, b.h, b.H);
    }
    $('vbIm').style.transform = Z.s === 1 ? '' : 'translate(' + Z.x + 'px,' + Z.y + 'px) scale(' + Z.s + ')';
  }
  function zfit() { Z.s = 1; Z.x = Z.y = 0; $('vbIm').style.transform = ''; }
  function zat(px, py, s) {                                          // the point under the finger stays under the finger
    var r = $('vbStage').getBoundingClientRect(), b = zbox(), x = px - r.left - b.l, y = py - r.top - b.t;
    s = Math.max(1, Math.min(ZMAX, s));
    Z.x = x - (x - Z.x) * s / Z.s; Z.y = y - (y - Z.y) * s / Z.s; Z.s = s;
    zput();
  }

  // touch: swipe left / right = one step (not zoomed), one finger = pan (zoomed), two = pinch, double tap = zoom / fit, long press = play / pause
  var P = {}, G = null, lp = 0, tap = null;
  function pts() { return Object.keys(P).map(function (k) { return P[k]; }); }
  function pinch0() { var q = pts(); G.pinch = { d: Math.max(1, Math.hypot(q[0].x - q[1].x, q[0].y - q[1].y)), cx: (q[0].x + q[1].x) / 2, cy: (q[0].y + q[1].y) / 2 }; }
  function pDown(e) {
    if (!V) return;
    P[e.pointerId] = { x: e.clientX, y: e.clientY };
    try { $('vbStage').setPointerCapture(e.pointerId); } catch (x) {}
    clearTimeout(lp);
    var n = pts().length;
    if (n === 1) {
      G = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, moved: false, multi: false, lp: false, pinch: null };
      lp = setTimeout(function () { if (G) G.lp = true; play(); }, 550);
    } else if (n === 2 && G) { G.multi = true; pinch0(); }
  }
  function pMove(e) {
    if (!G || !P[e.pointerId]) return;
    P[e.pointerId] = { x: e.clientX, y: e.clientY };
    if (G.pinch && pts().length >= 2) {
      var o = G.pinch; pinch0();
      Z.x += G.pinch.cx - o.cx; Z.y += G.pinch.cy - o.cy;
      zat(G.pinch.cx, G.pinch.cy, Z.s * G.pinch.d / o.d);
      return;
    }
    if (Math.abs(e.clientX - G.x) > 12 || Math.abs(e.clientY - G.y) > 12) { G.moved = true; clearTimeout(lp); }
    if (Z.s > 1 && G.moved) { Z.x += e.clientX - G.lx; Z.y += e.clientY - G.ly; zput(); }
    G.lx = e.clientX; G.ly = e.clientY;
  }
  function pUp(e) {
    clearTimeout(lp);
    if (!P[e.pointerId]) return;
    delete P[e.pointerId];
    var q = pts(), g = G;
    if (!g) return;
    if (q.length) { g.pinch = null; g.lx = q[0].x; g.ly = q[0].y; g.moved = true; return; }      // one finger left after a pinch = pan
    G = null;
    S.touch();
    if (!V || g.lp || g.multi) { tap = null; return; }
    var dx = e.clientX - g.x, dy = e.clientY - g.y;
    if (Z.s === 1 && Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) { tap = null; go(V.i + (dx < 0 ? 1 : -1)); return; }
    if (g.moved || Math.abs(dx) > 12 || Math.abs(dy) > 12) { tap = null; return; }
    var t = Date.now();
    if (tap && t - tap.t < 350 && Math.abs(tap.x - e.clientX) < 40 && Math.abs(tap.y - e.clientY) < 40) { tap = null; if (Z.s > 1) zfit(); else zat(e.clientX, e.clientY, ZTAP); }
    else tap = { t: t, x: e.clientX, y: e.clientY };
  }
  function pCancel(e) { clearTimeout(lp); delete P[e.pointerId]; if (!pts().length) G = null; else if (G) G.pinch = null; }

  // ------------------------------------------------------------ «Βρογχοσκοπήσεις στο κινητό» (storage)
  function storeBtn() {
    var n = Object.keys(META).length, E = entries(), ne = Object.keys(E).length, tot = 0;
    Object.keys(META).forEach(function (k) { tot += META[k].sz || 0; });
    $('btnVbStore').classList.toggle('hide', !n && !ne);
    $('btnVbStore').textContent = 'Βρογχοσκοπήσεις στο κινητό · ' + n + (n ? ' · ' + mb(tot) : '');
  }
  function storeOpen() {
    refreshMeta().then(function () {
      var E = entries(), ids = Object.keys(META).map(Number), tot = 0, h = '';
      ids.sort(function (a, b) { return (META[b].d || '').localeCompare(META[a].d || ''); });
      ids.forEach(function (id) {
        var m = META[id], x = E[id], until = plusDays(m.d || today(), KEEP_DAYS);
        tot += m.sz || 0;
        h += '<div class="vbsr"><div><b>' + esc(x ? x.p.name : 'Βρογχοσκόπηση ' + id) + '</b><small>' + esc(dmy(m.d)) + (x && x.e.tgt ? ' · ' + esc(x.e.tgt) : '') + ' · ' + mb(m.sz) +
          (m.pin ? ' · κρατιέται' : ' · αφαιρείται αυτόματα μετά τις ' + esc(dmy(until))) + (x ? '' : ' · δεν είναι πια «Στο κινητό» στο PulmoRecords') + (x && x.e.h !== m.h ? ' · υπάρχει νεότερη έκδοση' : '') + '</small></div>' +
          '<label class="sk vbk"><input type="checkbox" data-pin="' + id + '"' + (m.pin ? ' checked' : '') + '><span>Κράτησε</span></label>' +
          '<button type="button" class="soft danger" data-rm="' + id + '">Αφαίρεση από το κινητό</button></div>';
      });
      $('vbsList').innerHTML = h || '<p class="muted">Καμία βρογχοσκόπηση αποθηκευμένη στο κινητό.' + (Object.keys(E).length ? ' Ανοίξτε τον ασθενή → «Σύνοψη» → «Λήψη».' : '') + '</p>';
      $('vbsTot').textContent = 'Χώρος: ' + mb(tot) + ' για ' + ids.length + (ids.length === 1 ? ' βρογχοσκόπηση' : ' βρογχοσκοπήσεις');
      if (navigator.storage && navigator.storage.estimate) navigator.storage.estimate().then(function (q) { if (q && q.quota) $('vbsTot').textContent += ' · ελεύθερος χώρος της εφαρμογής περίπου ' + mb(Math.max(0, q.quota - q.usage)); }, function () {});
      $('vbStore').classList.remove('hide');
      document.body.classList.add('noscroll');
    });
  }
  function storeClose() { $('vbStore').classList.add('hide'); document.body.classList.remove('noscroll'); storeBtn(); }
  function storeClick(ev) {
    var t = ev.target;
    if (t === $('vbStore')) return storeClose();
    var rm = t.closest && t.closest('[data-rm]');
    if (rm) { delFile(Number(rm.getAttribute('data-rm'))).then(refreshMeta).then(storeOpen); }
  }
  function storeChange(ev) {
    var c = ev.target; if (!c || !c.hasAttribute('data-pin')) return;
    var m = META[Number(c.getAttribute('data-pin'))]; if (!m) return;
    m.pin = c.checked; putMeta(m).then(storeOpen);
  }

  // ------------------------------------------------------------ housekeeping at unlock: 14 days, unticked
  function tidy() {
    return refreshMeta().then(function () {
      var E = entries(), T = today(), rm = [];
      Object.keys(META).forEach(function (k) {
        var m = META[k];
        if (m.pin) return;
        if (!E[m.id] || plusDays(m.d || T, KEEP_DAYS) < T) rm.push(m.id);
      });
      return Promise.all(rm.map(delFile)).then(function () { return rm.length ? refreshMeta() : META; });
    }).then(storeBtn).catch(function () {});
  }

  // ------------------------------------------------------------ wiring
  ['vbPb', 'vbP1', 'vbPl', 'vbN1', 'vbNb'].forEach(function (id) {
    $(id).addEventListener('click', function () {
      if (!V) return;
      if (id === 'vbPb') nextB(-1); else if (id === 'vbNb') nextB(1); else if (id === 'vbP1') go(V.i - 1); else if (id === 'vbN1') go(V.i + 1); else play();
    });
  });
  $('vbSl').addEventListener('input', function (e) { go(Number(e.target.value)); });
  $('vbBl').addEventListener('click', function (e) { var b = e.target.closest('.vbb'); if (b && V) { go(V.meta.bifs[Number(b.getAttribute('data-k'))].i); list(false); } });
  $('vbClose').addEventListener('click', function () { close(false); });
  var st = $('vbStage');
  st.addEventListener('pointerdown', pDown);
  st.addEventListener('pointermove', pMove);
  st.addEventListener('pointerup', pUp);
  st.addEventListener('pointercancel', pCancel);
  window.addEventListener('resize', layout);
  $('vbLst').addEventListener('click', function () { list(); });
  st.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  $('btnVbStore').addEventListener('click', storeOpen);
  $('vbsClose').addEventListener('click', storeClose);
  $('vbStore').addEventListener('click', storeClick);
  $('vbStore').addEventListener('change', storeChange);
  document.addEventListener('keydown', function (e) {     // a keyboard (laptop browser) works too
    if (!V) return;
    if (e.key === 'ArrowRight') go(V.i + 1); else if (e.key === 'ArrowLeft') go(V.i - 1);
    else if (e.key === 'ArrowDown') { e.preventDefault(); nextB(1); } else if (e.key === 'ArrowUp') { e.preventDefault(); nextB(-1); }
    else if (e.key === ' ') { e.preventDefault(); play(); } else if (e.key === 'Escape') close(false);
  });

  window.PRMVB = {
    decorate: decorate,
    onUnlock: tidy,
    onLock: function () { close(true); storeClose(); MSG = {}; },
    onList: storeBtn,
    isOpen: function () { return !!V; },
    close: close,
    wipe: function () { close(true); META = {}; return wipeAll(); },
    test: { times: function () { return TIMES; }, meta: function () { return META; }, go: go, state: function () { return V ? { i: V.i, n: V.meta.frames.length, playing: !!V.timer, zoom: Z.s, x: Z.x, y: Z.y } : null; } }
  };
}());
