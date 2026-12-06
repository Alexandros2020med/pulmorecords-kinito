// PulmoRecords κινητό - shell.js v1.0 (06/12/2026, docs\plan-phone-app-2026-12-05.md «Night B»). Read-only phone viewer.
//   The shell is fixed and holds NO patient data. «Ενημέρωση» -> Android file picker (Google Drive) -> pulmorecords.prm (the
//   encrypted export of PulmoRecords) -> password -> WebCrypto PBKDF2-SHA256 + AES-256-GCM (same parameters as the laptop,
//   prm_crypto.py) -> the ENCRYPTED file is stored in IndexedDB (works offline); the decrypted data live only in memory.
//   The patient page is drawn by the renderer that travels inside the file (timeline.js of PulmoRecords, mode "mobile"), so a
//   change of the laptop timeline reaches the phone at the next export; rendererApi > SHELL_API -> «Χρειάζεται ενημέρωση εφαρμογής».
//   Auto-lock after 5 min idle or in the background; 5 wrong passwords -> 30 s wait. No network calls, no analytics.
(function () {
  'use strict';
  var SHELL_API = 1, VERSION = '1.0';
  var qs = new URLSearchParams(location.search);
  var LOCK_MS = Math.min(300000, (parseInt(qs.get('locksec'), 10) || 300) * 1000);   // tests may only shorten it
  var MAX_FAIL = 5, WAIT_MS = 30000;
  var $ = function (id) { return document.getElementById(id); };
  var DATA = null, ENV = null, PENDING = null, rendJs = null, lastAct = Date.now(), hiddenAt = 0, curPid = null;

  // ------------------------------------------------------------ IndexedDB (the encrypted file only)
  function idb() {
    return new Promise(function (res, rej) {
      var r = indexedDB.open('prm', 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('kv'); };
      r.onsuccess = function () { res(r.result); };
      r.onerror = function () { rej(r.error); };
    });
  }
  function dbGet(k) { return idb().then(function (db) { return new Promise(function (res, rej) { var t = db.transaction('kv').objectStore('kv').get(k); t.onsuccess = function () { res(t.result); db.close(); }; t.onerror = function () { rej(t.error); }; }); }); }
  function dbPut(k, v) { return idb().then(function (db) { return new Promise(function (res, rej) { var tx = db.transaction('kv', 'readwrite'); tx.objectStore('kv').put(v, k); tx.oncomplete = function () { res(); db.close(); }; tx.onerror = function () { rej(tx.error); }; }); }); }
  function dbClear() { return idb().then(function (db) { return new Promise(function (res, rej) { var tx = db.transaction('kv', 'readwrite'); tx.objectStore('kv').clear(); tx.oncomplete = function () { res(); db.close(); }; tx.onerror = function () { rej(tx.error); }; }); }); }

  // ------------------------------------------------------------ crypto (WebCrypto)
  function b64(s) { var b = atob(s), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
  function parseEnv(text) {
    var e = JSON.parse(text);
    if (!e || e.fmt !== 'PRM1' || !e.kdf || !e.enc || !e.ct) throw new Error('fmt');
    return e;
  }
  function decrypt(env, password) {
    var salt = b64(env.kdf.salt), iv = b64(env.enc.iv), ct = b64(env.ct);
    return crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']).then(function (base) {
      return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: salt, iterations: env.kdf.iter }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    }).then(function (key) {
      return crypto.subtle.decrypt({ name: 'AES-GCM', iv: iv, tagLength: 128 }, key, ct);
    }).then(function (plain) {
      if (env.z !== 'gzip') return new TextDecoder().decode(plain);
      var s = new Blob([plain]).stream().pipeThrough(new DecompressionStream('gzip'));
      return new Response(s).text();
    }).then(function (txt) { return JSON.parse(txt); });
  }

  // ------------------------------------------------------------ helpers
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function dmy(s) { if (!s) return ''; var p = String(s).slice(0, 10).split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : s; }
  function builtTxt(b) { if (!b) return ''; return dmy(b.slice(0, 10)) + ' ' + b.slice(11, 16); }
  function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ς/g, 'σ'); }
  function show(id) {
    ['scrLock', 'scrList', 'scrPat', 'scrOld', 'scrAsk'].forEach(function (s) { $(s).classList.toggle('hide', s !== id); });
    var unlocked = !!DATA;
    $('btnLock').classList.toggle('hide', !unlocked);
    $('btnBack').classList.toggle('hide', id !== 'scrPat');
    window.scrollTo(0, 0);
  }
  function failState() { try { return JSON.parse(localStorage.getItem('prm_fail') || '{"n":0,"until":0}'); } catch (e) { return { n: 0, until: 0 }; } }
  function setFail(s) { try { localStorage.setItem('prm_fail', JSON.stringify(s)); } catch (e) {} }

  // ------------------------------------------------------------ screens
  function lockScreen(msg) {
    DATA = null; curPid = null;
    var pat = $('pat'); if (pat.shadowRoot) pat.shadowRoot.innerHTML = '';
    $('list').innerHTML = ''; $('q').value = ''; $('pw').value = '';
    $('pwMsg').textContent = msg || '';
    var env = PENDING || ENV;
    if (env) {
      $('lockInfo').innerHTML = (PENDING ? 'Νέο αρχείο: ' : '') + 'Δεδομένα της ' + esc(builtTxt(env.built)) + '<br><span class="muted">Δώστε τον κωδικό.</span>';
      $('frmUnlock').classList.remove('hide');
      $('btnWipe1').classList.toggle('hide', !ENV);
    } else {
      $('lockInfo').innerHTML = (msg ? '<b>' + esc(msg) + '</b><br>' : '') + 'Δεν υπάρχουν δεδομένα στο κινητό.<br><span class="muted">Πατήστε «Ενημέρωση» και επιλέξτε το αρχείο pulmorecords.prm από το Google Drive (φάκελος «PulmoRecords κινητό»).</span>';
      $('frmUnlock').classList.add('hide');
      $('btnWipe1').classList.add('hide');
    }
    $('ttl').textContent = 'PulmoRecords κινητό';
    show('scrLock');
    if (history.state && history.state.p) history.replaceState({}, '', location.pathname + location.search);
  }

  function unlock(ev) {
    if (ev) ev.preventDefault();
    var env = PENDING || ENV, pw = $('pw').value, f = failState();
    if (!env) return;
    if (Date.now() < f.until) { $('pwMsg').textContent = 'Πολλές λάθος προσπάθειες. Δοκιμάστε ξανά σε ' + Math.ceil((f.until - Date.now()) / 1000) + ' δευτ.'; return; }
    if (!pw) { $('pwMsg').textContent = 'Δώστε τον κωδικό.'; return; }
    $('btnUnlock').disabled = true; $('pwMsg').textContent = 'Άνοιγμα…';
    decrypt(env, pw).then(function (data) {
      setFail({ n: 0, until: 0 });
      $('pw').value = '';
      if (PENDING) { var keep = PENDING; return dbPut('file', JSON.stringify(keep)).then(function () { ENV = keep; PENDING = null; return data; }); }
      return data;
    }).then(function (data) {
      $('btnUnlock').disabled = false; $('pwMsg').textContent = '';
      DATA = data; lastAct = Date.now();
      if (!(data.rendererApi <= SHELL_API) || !data.renderer) { show('scrOld'); return; }
      return loadRenderer(data.renderer).then(function () {
        if (!window.TLR || !(window.TLR.api <= SHELL_API)) { show('scrOld'); return; }
        listScreen();
      });
    }).catch(function (e) {
      $('btnUnlock').disabled = false;
      if (e && e.name === 'OperationError') {        // AES-GCM tag mismatch = wrong password
        var s = failState(); s.n = (s.n || 0) + 1;
        if (s.n >= MAX_FAIL) { s.until = Date.now() + WAIT_MS; s.n = 0; }
        setFail(s);
        $('pwMsg').textContent = 'Λάθος κωδικός' + (s.until > Date.now() ? '. Περιμένετε 30 δευτερόλεπτα.' : '');
      } else {
        $('pwMsg').textContent = 'Το αρχείο δεν άνοιξε (' + (e && e.message ? e.message : e) + ').';
      }
      $('pw').select();
    });
  }

  function loadRenderer(r) {
    return new Promise(function (res, rej) {
      if (rendJs === r.js && window.TLR) return res();
      try { delete window.TL; } catch (e) { window.TL = undefined; }
      window.TLR = undefined;
      var u = URL.createObjectURL(new Blob([r.js], { type: 'text/javascript' })), s = document.createElement('script');
      s.src = u;
      s.onload = function () { URL.revokeObjectURL(u); rendJs = r.js; res(); };
      s.onerror = function () { URL.revokeObjectURL(u); rej(new Error('renderer')); };
      document.head.appendChild(s);
    });
  }

  var INDEX = [];
  function listScreen() {
    if (!DATA) return lockScreen();
    INDEX = (DATA.patients || []).map(function (p) {
      return { p: p, key: norm([p.ln, p.fn, p.name, p.pid, p.code, dmy(p.dob), p.dob].join(' ')), sort: norm(p.ln + ' ' + p.fn) };
    }).sort(function (a, b) { return a.sort.localeCompare(b.sort, 'el'); });
    $('dataLine').textContent = 'Δεδομένα της ' + builtTxt(DATA.built) + ' · ' + INDEX.length + ' ασθενείς';
    $('ttl').textContent = 'PulmoRecords κινητό';
    drawList();
    show('scrList');
  }
  function drawList() {
    var t = norm($('q').value).trim().split(/\s+/).filter(Boolean), h = '', n = 0;
    INDEX.forEach(function (x) {
      if (t.length && !t.every(function (w) { return x.key.indexOf(w) >= 0; })) return;
      n++;
      var p = x.p;
      h += '<button class="row" type="button" role="listitem" data-pid="' + p.pid + '"><b>' + esc(p.name) + '</b><small>ID ' + p.pid +
        (p.dob ? ' · ' + dmy(p.dob) : '') + (p.age != null ? ' · ' + p.age + ' ετών' : '') + ((p.dx || []).length ? ' · ' + esc(p.dx.join(', ')) : '') + '</small></button>';
    });
    $('list').innerHTML = n ? h : '<div class="empty">Κανένας ασθενής δεν ταιριάζει.</div>';
  }
  function openPatient(pid, push) {
    if (!DATA) return;
    var p = (DATA.patients || []).filter(function (x) { return x.pid === pid; })[0];
    if (!p) return;
    curPid = pid;
    var host = $('pat'), root = host.shadowRoot || host.attachShadow({ mode: 'open' });
    root.innerHTML = '<style>' + DATA.renderer.css + ':host{display:block}</style><div id="app"></div>';
    try { window.TLR.render(p, root.getElementById('app')); }
    catch (e) { root.getElementById('app').innerHTML = '<p>Η σελίδα του ασθενή δεν φορτώθηκε (' + esc(e.message) + ').</p>'; }
    $('ttl').textContent = p.name;
    show('scrPat');
    if (push) history.pushState({ p: pid }, '', location.pathname + location.search);
  }

  // ------------------------------------------------------------ «Ενημέρωση»: pick the file
  function pick() { $('file').value = ''; $('file').click(); }
  function picked() {
    var f = $('file').files && $('file').files[0];
    if (!f) return;
    var rd = new FileReader();
    rd.onload = function () {
      try { PENDING = parseEnv(String(rd.result)); }
      catch (e) { DATA = null; lockScreen('Το αρχείο δεν είναι αρχείο του PulmoRecords κινητό (pulmorecords.prm).'); return; }
      lockScreen();
      $('pw').focus();
    };
    rd.onerror = function () { lockScreen('Το αρχείο δεν διαβάστηκε.'); };
    rd.readAsText(f);
  }

  // ------------------------------------------------------------ «Διαγραφή δεδομένων από το κινητό»
  function askWipe() {
    $('askText').textContent = 'Να διαγραφούν τα δεδομένα των ασθενών από αυτό το κινητό; Τα δεδομένα στο PulmoRecords δεν επηρεάζονται· μπορείτε να τα ξαναφέρετε με «Ενημέρωση».';
    show('scrAsk');
  }
  function wipe() {
    dbClear().then(function () {
      ENV = null; PENDING = null; DATA = null;
      try { localStorage.removeItem('prm_fail'); } catch (e) {}
      lockScreen('Τα δεδομένα διαγράφηκαν από το κινητό.');
    });
  }

  // ------------------------------------------------------------ auto-lock
  function touch() { lastAct = Date.now(); }
  ['pointerdown', 'keydown', 'scroll', 'touchstart'].forEach(function (e) { window.addEventListener(e, touch, { passive: true }); });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { hiddenAt = Date.now(); }
    else if (DATA && hiddenAt && Date.now() - hiddenAt >= LOCK_MS) { lockScreen(); }
  });
  setInterval(function () {
    if (!DATA) return;
    if (Date.now() - lastAct >= LOCK_MS || (document.hidden && hiddenAt && Date.now() - hiddenAt >= LOCK_MS)) lockScreen();
  }, Math.min(5000, LOCK_MS / 3));

  // ------------------------------------------------------------ wiring
  $('frmUnlock').addEventListener('submit', unlock);
  $('btnUpdate1').addEventListener('click', pick);
  $('btnUpdate2').addEventListener('click', pick);
  $('file').addEventListener('change', picked);
  $('btnWipe1').addEventListener('click', askWipe);
  $('btnWipe2').addEventListener('click', askWipe);
  $('askYes').addEventListener('click', wipe);
  $('askNo').addEventListener('click', function () { if (DATA) listScreen(); else lockScreen(); });
  $('btnLock').addEventListener('click', function () { PENDING = null; lockScreen(); });
  $('btnBack').addEventListener('click', function () { if (history.state && history.state.p) history.back(); else listScreen(); });
  $('q').addEventListener('input', drawList);
  $('list').addEventListener('click', function (e) { var b = e.target.closest('.row'); if (b) openPatient(Number(b.getAttribute('data-pid')), true); });
  window.addEventListener('popstate', function () { if (DATA && $('scrPat').classList.contains('hide') === false) { curPid = null; listScreen(); } });
  $('ver').textContent = 'εφαρμογή ' + VERSION;

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () {});
  dbGet('file').then(function (t) {
    if (t) { try { ENV = parseEnv(t); } catch (e) { ENV = null; } }
    lockScreen();
  }).catch(function () { lockScreen('Η αποθήκευση του κινητού δεν είναι διαθέσιμη.'); });
}());
