// PulmoRecords κινητό - shell.js v1.6 (night 10->11/12/2026: version only, the viewer of vb.js v1.1); v1.5 (night 09->10/12/2026, TONIGHT.md §3): hooks for vb.js (virtual bronchoscopy step by step,
//   own IndexedDB «prmvb»): the patient page calls PRMVB.decorate, unlock -> PRMVB.onUnlock (14 days / unticked), lock ->
//   PRMVB.onLock, list -> PRMVB.onList, «Διαγραφή δεδομένων» -> PRMVB.wipe too, Android back closes the viewer first.
//   PRMSHELL.data() / touch() for vb.js. Nothing else changes; SHELL_API stays 1.
// v1.4 (night 07->08/12/2026, TONIGHT.md items 1, 9, 10, 2):
//   1. stale-file guard: a file older than / equal to the stored one is not loaded («Φόρτωση παρ' όλα αυτά» for a rollback);
//      the line «Δεδομένα της …» amber > 12 h (07:00-23:00 only), red > 48 h.
//   9. red dot «νέο»: per patient + section a fingerprint of what the doctor last OPENED (encrypted like the «Ενέργειες»,
//      IndexedDB 'seen'); after «Ενημέρωση» changed sections get a red dot (list row / «Λίστα ασθενών» card / tab / card title)
//      + «N νέα»; opening the patient clears it. First load = no dots. Discharge / readmission resets, «Διαγραφή» erases.
//   10. round mode: «‹ Προηγούμενος · 3 / 6 · Επόμενος ›» + swipe, in the order of «Λίστα ασθενών», same tab.
//   2. Google Drive (drive.js + config.js): when configured, «Ενημέρωση» downloads the newest file; menu ☰. Hooks here.
// v1.3 (06/12/2026 night, TONIGHT.md items 3-4): «Ενέργειες» per inpatient on «Νοσηλεία» (renderer
//   timeline.js v1.9 calls back into the shell): the doctor's fixed list as tick boxes (several at once, antibiotic sub-ticks,
//   «Σημείωση» = its own item), tick / ✕ or swipe (with «Αναίρεση» 5 s), carry-over to the next day, «N εκκρεμή» on the cards.
//   Only on this phone, in IndexedDB, AES-GCM with the key of the data file; never sent, not in the export; deleted when the
//   admission is no longer in the list (discharge) and by «Διαγραφή δεδομένων». Dark: names of the list light. SHELL_API stays 1.
// v1.2 (06/12/2026 evening): chips «Όλοι · N» / «Νοσηλευόμενοι τώρα · N»; with a file that carries
//   the list values (D.round, export v1.3) and a renderer with TLR.roundList (timeline.js v1.8) the inpatient chip shows the
//   «Λίστα ασθενών» of «Ασθενείς κλινικής» (cards drawn by the renderer in its own shadow root); tap -> patient page on «Νοσηλεία».
//   Older files / renderers: the v1.1 list as before. SHELL_API stays 1.
// v1.1 (06/12/2026 day run 2): chip «Νοσηλευόμενοι τώρα · N» above the list (patients with a current
//   admission at export time, D.admNow of mobile_export v1.2; room + admission day; sorted by room), dark colours 19:00-07:00
//   by the phone's clock (checked every 30 s and when the app comes back), navigator.storage.persist() after the first
//   successful «Ενημέρωση» (result shown under the version line). SHELL_API stays 1: older files still open.
// v1.0 (06/12/2026, docs\plan-phone-app-2026-12-05.md «Night B»). Read-only phone viewer.
//   The shell is fixed and holds NO patient data. «Ενημέρωση» -> Android file picker (Google Drive) -> pulmorecords.prm (the
//   encrypted export of PulmoRecords) -> password -> WebCrypto PBKDF2-SHA256 + AES-256-GCM (same parameters as the laptop,
//   prm_crypto.py) -> the ENCRYPTED file is stored in IndexedDB (works offline); the decrypted data live only in memory.
//   The patient page is drawn by the renderer that travels inside the file (timeline.js of PulmoRecords, mode "mobile"), so a
//   change of the laptop timeline reaches the phone at the next export; rendererApi > SHELL_API -> «Χρειάζεται ενημέρωση εφαρμογής».
//   Auto-lock after 5 min idle or in the background; 5 wrong passwords -> 30 s wait. No network calls, no analytics.
(function () {
  'use strict';
  var SHELL_API = 1, VERSION = '1.6';
  var qs = new URLSearchParams(location.search);
  var LOCK_MS = Math.min(300000, (parseInt(qs.get('locksec'), 10) || 300) * 1000);   // tests may only shorten it
  var MAX_FAIL = 5, WAIT_MS = 30000;
  var $ = function (id) { return document.getElementById(id); };
  var DATA = null, ENV = null, PENDING = null, rendJs = null, lastAct = Date.now(), hiddenAt = 0, curPid = null, ADMF = false;

  // ------------------------------------------------------------ v1.1: dark colours 19:00-07:00 (phone clock; ?clock=HH:MM only in tests)
  var TESTCLOCK = /^[0-2][0-9]:[0-5][0-9]$/.test(qs.get('clock') || '') ? qs.get('clock') : null;
  function nowHM() { if (TESTCLOCK) { var p = TESTCLOCK.split(':'); return [Number(p[0]), Number(p[1])]; } var d = new Date(); return [d.getHours(), d.getMinutes()]; }
  function isDark() { var h = nowHM()[0]; return h >= 19 || h < 7; }
  var TESTNOW = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(qs.get('now') || '') ? qs.get('now') : null;   // v1.4: tests only (data age)
  function nowMs() { return TESTNOW ? new Date(TESTNOW).getTime() : Date.now(); }
  function theme() {
    var dk = isDark();
    document.documentElement.classList.toggle('dark', dk);
    $('pat').classList.toggle('dark', dk);
    $('rlist').classList.toggle('dark', dk);   // v1.2
    var m = document.querySelector('meta[name=theme-color]'); if (m) m.setAttribute('content', dk ? '#161615' : '#2C2C2A');
  }
  if (TESTCLOCK) window.PRMTEST = { clock: function (hm) { TESTCLOCK = hm; theme(); return isDark(); } };

  // ------------------------------------------------------------ v1.3: «Ενέργειες» per inpatient - ONLY on this phone
  //   The doctor's fixed list (one place: a new action = one more line here). An object = an action with sub-ticks.
  var TODO_ACTIONS = [
    'FilmArray',
    'Καλλιέργεια πτυέλων',
    'Καθημερινά εργαστηριακά',
    'Φυσικοθεραπεία αναπνευστικού',
    { t: 'Αναβάθμιση αντιβιοτικών', sub: ['Tazocin', 'Meropenem', 'Zyvoxid', 'Voncon', 'Zavicefta', 'Vaborem', 'Colistin', 'Colistin neb'] },
    'Αλλαγή οξυγονοθεραπείας',
    'Αφαίρεση οξυγόνου',
    'Αέρια αίματος',
    'Αξονική θώρακος',
    'Αξονική κοιλίας',
    'Αξονική εγκεφάλου',
    'Καρδιολογική εκτίμηση',
    'Νευρολογική εκτίμηση',
    'Γαστρεντερολογική εκτίμηση',
    'Τεστ κατάποσης',
    'Φόρτιση με κάλιο',
    'Προσθήκη ορού',
    'Προσθήκη Clexane 60 x 2 SC',
    'Προσθήκη Clexane 40 x 1 SC'
  ];
  //   Storage: IndexedDB 'kv' / 'todo' = {fmt, salt, iter, iv, ct}: AES-GCM with the SAME key as the data file (derived from
  //   the password at «Ξεκλείδωμα», kept in memory only while unlocked). After «Ενημέρωση» (new file = new salt) the items are
  //   opened once with the key of the previous file and saved again under the new one. Never sent anywhere, not in the export.
  //   Key of a list = patient + admission (pid_AdmID): a readmission starts empty. At every unlock: unticked items of earlier
  //   days move to today («από dd/mm»), ticked ones stay one more day under «Χθες / ολοκληρώθηκαν», items of admissions that
  //   are no longer in the file's list (discharged) are deleted. «Διαγραφή δεδομένων» deletes them too (whole IndexedDB).
  var TODO_CSS = '.tlm .tdc .tdh { display: flex; align-items: center; justify-content: space-between; gap: 8px; }.tlm .tdc h3 { margin: 0; }.tlm .tdadd { min-height: 44px; border: 0; border-radius: 999px; padding: 0 16px; background: #DDF25C; color: #2C2C2A; font: inherit; font-size: 15px; font-weight: 700; cursor: pointer; }.tlm .tdl { list-style: none; margin: 8px 0 0; padding: 0; }.tlm .tdi { display: flex; align-items: center; gap: 10px; padding: 6px 0; border-top: 1px solid #E2E1DC; touch-action: pan-y; background: inherit; transition: transform .15s; }.tlm .tdk { flex: none; width: 44px; height: 44px; border-radius: 10px; border: 2px solid #5F5E5A; background: #fff; color: #2C2C2A; font-size: 22px; font-weight: 700; padding: 0; cursor: pointer; }.tlm .tdi.dn .tdk { background: #DDF25C; border-color: #5F7A1F; }.tlm .tdt { flex: 1; min-width: 0; font-size: 15.5px; overflow-wrap: anywhere; }.tlm .tdt small { display: block; font-size: 14px; color: #5F5E5A; }.tlm .tdi.dn .tdt { text-decoration: line-through; color: #5F5E5A; }.tlm .tdx { flex: none; width: 44px; height: 44px; border: 0; border-radius: 999px; background: transparent; color: #5F5E5A; font-size: 18px; padding: 0; cursor: pointer; }.tlm .tde { font-size: 15px; color: #5F5E5A; margin-top: 8px; }.tlm .tdmsg { border-radius: 10px; padding: 8px 12px; font-size: 15px; margin: 8px 0 0; background: #FAEEDA; color: #633806; }.tlm .tdy h4 { margin: 12px 0 0; font-size: 14px; color: #5F5E5A; font-weight: 600; }:host(.dark) .tlm .tdi { border-top-color: #3A3A37; }:host(.dark) .tlm .tdk { background: #1C1C1A; border-color: #B4B2A9; color: #ECEBE6; }:host(.dark) .tlm .tdi.dn .tdk { background: #DDF25C; border-color: #DDF25C; color: #2C2C2A; }:host(.dark) .tlm .tdt small, :host(.dark) .tlm .tdi.dn .tdt, :host(.dark) .tlm .tdx, :host(.dark) .tlm .tde, :host(.dark) .tlm .tdy h4 { color: #B4B2A9; }:host(.dark) .tlm .tdmsg { background: #4A3510; color: #FAC775; }';   // inside the patient page (shadow root)
  var FKEY = null, FENV = null, TODO = null, TODOMSG = '', TDCUR = null, UNDO = null;
  var TESTDAY = /^\d{4}-\d{2}-\d{2}$/.test(qs.get('today') || '') ? qs.get('today') : null;   // tests only
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function todayStr() { return TESTDAY || ymd(new Date()); }
  function addDays(s, n) { var d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return ymd(d); }
  function nowStamp() { var d = new Date(); return todayStr() + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()); }
  function b64e(u) { var s = '', i; u = new Uint8Array(u); for (i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); return btoa(s); }
  function keyFor(pw, saltB64, iter) {
    return crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveKey']).then(function (base) {
      return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: b64(saltB64), iterations: iter }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt', 'encrypt']);
    });
  }
  function encJson(key, env, obj, fmt) {
    var iv = crypto.getRandomValues(new Uint8Array(12));
    return crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv, tagLength: 128 }, key, new TextEncoder().encode(JSON.stringify(obj))).then(function (ct) {
      return { fmt: fmt || 'TODO1', salt: env.kdf.salt, iter: env.kdf.iter, iv: b64e(iv), ct: b64e(ct) };
    });
  }
  function decJson(key, rec) {
    return crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(rec.iv), tagLength: 128 }, key, b64(rec.ct)).then(function (p) { return JSON.parse(new TextDecoder().decode(p)); });
  }
  function todoLoad(pw) {   // after a successful unlock (FKEY / FENV set)
    TODOMSG = '';
    return dbGet('todo').then(function (rec) {
      if (!rec || rec.fmt !== 'TODO1') return { t: { v: 1, items: {} }, re: false };
      if (rec.salt === FENV.kdf.salt) return decJson(FKEY, rec).then(function (t) { return { t: t, re: false }; });
      return keyFor(pw, rec.salt, rec.iter).then(function (k) { return decJson(k, rec); }).then(function (t) { return { t: t, re: true }; });
    }).catch(function () {
      TODOMSG = 'Οι «Ενέργειες» που ήταν στο κινητό δεν άνοιξαν με αυτόν τον κωδικό· η λίστα ξεκινά από την αρχή.';
      return { t: { v: 1, items: {} }, re: true };
    }).then(function (r) {
      TODO = r.t && r.t.items ? r.t : { v: 1, items: {} };
      var ch = todoTidy();
      if (ch || r.re) return todoSave();
    });
  }
  function todoSave() {
    if (!TODO || !FKEY || !FENV) return Promise.resolve();
    var key = FKEY, env = FENV, t = TODO;
    return encJson(key, env, t).then(function (rec) { if (FKEY === key) return dbPut('todo', rec); }).catch(function () {});
  }
  function todoTidy() {     // carry-over to today + erase the lists of admissions no longer current
    var T = todayStr(), Y = addDays(T, -1), ch = false, cur = null;
    if (DATA && DATA.round && DATA.round.pids) {
      cur = {};
      (DATA.patients || []).forEach(function (p) { if (p.round && p.round.adm) cur[p.pid + '_' + p.round.adm] = 1; });
    }
    Object.keys(TODO.items).forEach(function (k) {
      if (cur && !cur[k]) { delete TODO.items[k]; ch = true; return; }
      var L = TODO.items[k].filter(function (it) {
        if (it.done) { if (it.done.slice(0, 10) < Y) { ch = true; return false; } return true; }
        if (it.d < T) { if (!it.from) it.from = it.d; it.d = T; ch = true; }
        return true;
      });
      if (L.length !== TODO.items[k].length) ch = true;
      if (L.length) TODO.items[k] = L; else delete TODO.items[k];
    });
    return ch;
  }
  function todoKey(info) { return info.pid + '_' + info.adm; }
  function todoOpen() {     // {pid: open items} for the cards of «Λίστα ασθενών»
    var n = {};
    if (!TODO) return n;
    Object.keys(TODO.items).forEach(function (k) {
      var c = TODO.items[k].filter(function (it) { return !it.done; }).length;
      if (c) n[Number(k.split('_')[0])] = c;
    });
    return n;
  }
  function dmShort(s) { return s ? s.slice(8, 10) + '/' + s.slice(5, 7) : ''; }
  function todoSlot(el, info) {    // called by the renderer (timeline.js v1.9) after each «Νοσηλεία» draw
    if (!TODO || !el) return;
    TDCUR = { el: el, info: info };
    todoDraw();
  }
  function todoDraw() {
    if (!TDCUR || !TODO) return;
    var el = TDCUR.el, k = todoKey(TDCUR.info), A = TODO.items[k] || [], T = todayStr(), h = '';
    var now = A.filter(function (it) { return !it.done || it.done.slice(0, 10) === T; });
    now.sort(function (a, b) { return (!!a.done - !!b.done) || 0; });
    var old = A.filter(function (it) { return it.done && it.done.slice(0, 10) < T; });
    h += '<div class="card hsp tdc"><div class="tdh"><h3>Ενέργειες' + (now.length ? ' · ' + dmShort(T) : '') + '</h3><button type="button" class="tdadd" data-tdadd="1">+ Ενέργειες</button></div>';
    if (TODOMSG) h += '<div class="tdmsg">' + esc(TODOMSG) + '</div>';
    if (!now.length) h += '<div class="tde">Καμία ενέργεια για σήμερα.</div>';
    h += '<ul class="tdl">' + now.map(tdRow).join('') + '</ul>';
    if (old.length) h += '<div class="tdy"><h4>Χθες / ολοκληρώθηκαν</h4><ul class="tdl">' + old.map(tdRow).join('') + '</ul></div>';
    el.innerHTML = h + '</div>';
    if (!el.getAttribute('data-wired')) { el.setAttribute('data-wired', '1'); tdWire(el); }
  }
  function tdRow(it) {
    var sub = [];
    if (it.from) sub.push('από ' + dmShort(it.from));
    if (it.done) sub.push('✓ ' + (it.done.slice(0, 10) === todayStr() ? '' : dmShort(it.done) + ' ') + it.done.slice(11, 16));
    return '<li class="tdi' + (it.done ? ' dn' : '') + '" data-id="' + esc(it.id) + '"><button type="button" class="tdk" role="checkbox" aria-checked="' + (it.done ? 'true' : 'false') +
      '" aria-label="' + esc(it.t) + '">' + (it.done ? '✓' : '') + '</button><span class="tdt">' + esc(it.t) + (sub.length ? '<small>' + esc(sub.join(' · ')) + '</small>' : '') +
      '</span><button type="button" class="tdx" aria-label="Αφαίρεση: ' + esc(it.t) + '">✕</button></li>';
  }
  function tdFind(id) { var k = todoKey(TDCUR.info), A = TODO.items[k] || []; for (var i = 0; i < A.length; i++) if (A[i].id === id) return { A: A, i: i, k: k }; return null; }
  function tdTick(id) {
    var f = tdFind(id); if (!f) return;
    var it = f.A[f.i];
    if (it.done) delete it.done; else it.done = nowStamp();
    todoSave(); todoDraw();
  }
  function tdRemove(id) {
    var f = tdFind(id); if (!f) return;
    var it = f.A.splice(f.i, 1)[0];
    if (!f.A.length) delete TODO.items[f.k];
    UNDO = { k: f.k, i: f.i, it: it };
    todoSave(); todoDraw();
    snack('Αφαιρέθηκε: ' + it.t);
  }
  function tdUndo() {
    if (!UNDO || !TODO) return;
    var A = TODO.items[UNDO.k] || (TODO.items[UNDO.k] = []);
    A.splice(Math.min(UNDO.i, A.length), 0, UNDO.it);
    UNDO = null; snackHide();
    todoSave(); todoDraw();
  }
  var snackT = 0;
  function snack(t) { $('snackTxt').textContent = t; $('snack').classList.remove('hide'); clearTimeout(snackT); snackT = setTimeout(function () { UNDO = null; snackHide(); }, 5000); }
  function snackHide() { clearTimeout(snackT); $('snack').classList.add('hide'); }
  function tdWire(el) {
    el.addEventListener('click', function (e) {
      var t = e.target, li = t.closest && t.closest('.tdi');
      if (t.closest && t.closest('[data-tdadd]')) { sheetOpen(); return; }
      if (!li) return;
      if (t.closest('.tdk')) tdTick(li.getAttribute('data-id'));
      else if (t.closest('.tdx')) tdRemove(li.getAttribute('data-id'));
    });
    var sx = 0, sy = 0, cur = null;   // swipe left on an item = remove (with «Αναίρεση»)
    el.addEventListener('pointerdown', function (e) { var li = e.target.closest && e.target.closest('.tdi'); if (!li || e.target.closest('button')) return; cur = li; sx = e.clientX; sy = e.clientY; });
    el.addEventListener('pointermove', function (e) { if (!cur) return; var dx = e.clientX - sx; if (Math.abs(e.clientY - sy) > 30) { cur.style.transform = ''; cur = null; return; } if (dx < 0) cur.style.transform = 'translateX(' + dx + 'px)'; });
    var end = function (e) { if (!cur) return; var dx = e.clientX - sx, li = cur; cur = null; li.style.transform = ''; if (dx < -90) tdRemove(li.getAttribute('data-id')); };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', function () { if (cur) { cur.style.transform = ''; cur = null; } });
  }
  // the sheet: every action as a tick box (several at once), the antibiotic sub-ticks, one free text «Σημείωση»
  function sheetOpen() {
    if (!TDCUR) return;
    var h = '';
    TODO_ACTIONS.forEach(function (a, i) {
      var t = typeof a === 'string' ? a : a.t;
      h += '<label class="sk"><input type="checkbox" data-a="' + i + '"><span>' + esc(t) + '</span></label>';
      if (typeof a !== 'string' && a.sub) h += '<div class="ssub">' + a.sub.map(function (s, j) { return '<label class="sk ss"><input type="checkbox" data-a="' + i + '" data-s="' + j + '"><span>' + esc(s) + '</span></label>'; }).join('') + '</div>';
    });
    $('shList').innerHTML = h;
    $('shNote').value = ''; $('shMsg').textContent = '';
    $('shWho').textContent = TDCUR.info.name || '';
    $('sheet').classList.remove('hide');
    document.body.classList.add('noscroll');
    $('shList').scrollTop = 0;
  }
  function sheetClose() { $('sheet').classList.add('hide'); document.body.classList.remove('noscroll'); }
  function sheetChange(e) {
    var c = e.target; if (!c || c.type !== 'checkbox') return;
    var a = c.getAttribute('data-a'), s = c.getAttribute('data-s');
    if (s != null && c.checked) { var m = $('shList').querySelector('input[data-a="' + a + '"]:not([data-s])'); if (m) m.checked = true; }
    if (s == null && !c.checked) [].forEach.call($('shList').querySelectorAll('input[data-a="' + a + '"][data-s]'), function (x) { x.checked = false; });
  }
  function sheetAdd() {
    if (!TDCUR || !TODO) return sheetClose();
    var out = [], T = todayStr();
    TODO_ACTIONS.forEach(function (a, i) {
      var m = $('shList').querySelector('input[data-a="' + i + '"]:not([data-s])');
      if (!m || !m.checked) return;
      if (typeof a === 'string') { out.push(a); return; }
      var subs = a.sub.filter(function (s, j) { var x = $('shList').querySelector('input[data-a="' + i + '"][data-s="' + j + '"]'); return x && x.checked; });
      out.push(a.t + (subs.length ? ': ' + subs.join(' + ') : ''));
    });
    var note = $('shNote').value.replace(/\s+/g, ' ').trim();
    if (note) out.push(note.slice(0, 300));          // the note is always its own item (doctor 06/12 23:05)
    if (!out.length) { $('shMsg').textContent = 'Επιλέξτε τουλάχιστον μία ενέργεια ή γράψτε σημείωση.'; return; }
    var k = todoKey(TDCUR.info), A = TODO.items[k] || (TODO.items[k] = []);
    out.forEach(function (t) { A.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), t: t, d: T, at: nowStamp() }); });
    TODOMSG = '';
    sheetClose();
    todoSave(); todoDraw();
  }
  function todoReset() { FKEY = null; FENV = null; TODO = null; TDCUR = null; UNDO = null; SEEN = null; NEWS = {}; CURNEW = []; snackHide(); sheetClose(); }

  // ------------------------------------------------------------ v1.4 (item 9): red dot «νέο» - ONLY on this phone, encrypted
  //   SEEN.p[pid] = {a: AdmID or null, f: {section: fingerprint}} = what was in the file when the doctor last OPENED the patient.
  //   NEWS[pid] = sections that differ in the file now. Fingerprints only (short hashes), no values.
  var SECS = [['abx', 'Αντιβίωση', 'hosp'], ['micro', 'Μικροβιολογία', 'hosp'], ['labs', 'Εργαστηριακά', 'hosp'], ['abg', 'Αέρια αίματος', 'hosp'],
    ['img', 'Απεικόνιση', 'hosp'], ['note', 'Τελευταία σημείωση', 'hosp'], ['spiro', 'Σπιρομετρήσεις', 'spiro']];
  var SEEN = null, NEWS = {}, CURNEW = [];
  function hsh(v) {
    if (v == null || v === '' || (Array.isArray(v) && !v.filter(function (x) { return x != null && x !== ''; }).length)) return '';
    var s = JSON.stringify(v), h = 5381;
    for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
    return (h >>> 0).toString(36) + '.' + s.length;
  }
  function labLast(T) {        // the latest lab day only (the 7-day window moves by itself every day)
    if (!T || !T.cols || !T.cols.length) return null;
    var n = T.cols.length - 1;
    return [T.cols[n].d].concat((T.rows || []).map(function (r) { return r.v ? r.v[n] : null; }));
  }
  function fpOf(p) {
    var r = p.round || {}, hx = r.hx || {};
    return { abx: hsh(r.abx), micro: hsh(r.micro), labs: hsh(labLast(r.lab7)), abg: hsh(r.abg), img: hsh(hx.img), note: hsh([r.note, r.noteAt]),
      spiro: hsh((p.spiro || []).map(function (x) { return x.d; })) };
  }
  function seenLoad(pw) {
    return dbGet('seen').then(function (rec) {
      if (!rec || rec.fmt !== 'SEEN1') return null;
      if (rec.salt === FENV.kdf.salt) return decJson(FKEY, rec);
      return keyFor(pw, rec.salt, rec.iter).then(function (k) { return decJson(k, rec); });
    }).catch(function () { return null; }).then(function (s) {
      SEEN = s && s.p ? s : { v: 1, p: {} };
      seenSync();
      return seenSave();
    });
  }
  function seenSync() {
    NEWS = {};
    if (!SEEN || !DATA) return;
    var keep = {};
    (DATA.patients || []).forEach(function (p) {
      var f = fpOf(p), a = (p.round && p.round.adm) || null, s = SEEN.p[p.pid];
      keep[p.pid] = 1;
      if (!s) { SEEN.p[p.pid] = { a: a, f: f }; return; }          // first time = nothing «new»
      if (s.a !== a) { SECS.forEach(function (x) { if (x[2] === 'hosp') s.f[x[0]] = f[x[0]]; }); s.a = a; }   // discharge / readmission
      var n = SECS.filter(function (x) { return f[x[0]] && s.f[x[0]] !== f[x[0]]; }).map(function (x) { return x[0]; });
      if (n.length) NEWS[p.pid] = n;
    });
    Object.keys(SEEN.p).forEach(function (k) { if (!keep[k]) delete SEEN.p[k]; });
  }
  function seenSave() {
    if (!SEEN || !FKEY || !FENV) return Promise.resolve();
    var key = FKEY;
    return encJson(key, FENV, SEEN, 'SEEN1').then(function (rec) { if (FKEY === key) return dbPut('seen', rec); }).catch(function () {});
  }
  function seenOpen(p) {        // opening the patient clears its dots (they stay visible during this visit)
    var n = NEWS[p.pid] || [];
    if (SEEN) { SEEN.p[p.pid] = { a: (p.round && p.round.adm) || null, f: fpOf(p) }; delete NEWS[p.pid]; seenSave(); }
    return n;
  }
  function newTxt(n) { return n + (n === 1 ? ' νέο' : ' νέα'); }
  function dotHtml(n) { return '<span class="nd" aria-hidden="true"></span><span class="ndt">' + newTxt(n) + '</span>'; }
  var DOT_CSS = '.nd{display:inline-block;width:12px;height:12px;border-radius:50%;background:#D92D20;margin:0 4px 0 8px;vertical-align:middle;flex:none}' +
    '.ndt{color:#B42318;font-size:13px;font-weight:700;vertical-align:middle;white-space:nowrap}.tab .nd{margin-right:0}' +
    ':host(.dark) .nd{background:#FF6B6B}:host(.dark) .ndt{color:#FF9C8F}';
  function markPage(root) {     // the renderer redraws on every tab tap -> marks again
    if (!CURNEW.length) return;
    var labels = {}, tabs = {};
    SECS.forEach(function (x) { if (CURNEW.indexOf(x[0]) >= 0) { labels[x[1]] = 1; tabs[x[2]] = (tabs[x[2]] || 0) + 1; } });
    [].forEach.call(root.querySelectorAll('h3'), function (h) {
      if (h.querySelector('.nd')) return;
      var t = h.textContent;
      Object.keys(labels).forEach(function (l) { if (t.indexOf(l) === 0) h.insertAdjacentHTML('beforeend', '<span class="nd" role="img" aria-label="νέο"></span>'); });
    });
    [].forEach.call(root.querySelectorAll('[data-tab]'), function (b) {
      var k = b.getAttribute('data-tab'), n = tabs[k] || (k === 'sum' && tabs.spiro && !root.querySelector('[data-tab=spiro]') ? tabs.spiro : 0);
      if (n && !b.querySelector('.nd')) b.insertAdjacentHTML('beforeend', '<span class="nd" role="img" aria-label="' + newTxt(n) + '"></span>');
    });
  }
  function markRound(root) {
    [].forEach.call(root.querySelectorAll('[data-pid]'), function (c) {
      var n = (NEWS[Number(c.getAttribute('data-pid'))] || []).length, h = c.querySelector('.rh') || c;
      if (n && !c.querySelector('.nd')) h.insertAdjacentHTML('beforeend', dotHtml(n));
    });
  }
  if (TESTDAY || TESTCLOCK) {   // tests: fake «today» (a new day without waiting for midnight)
    window.PRMTEST = window.PRMTEST || {};
    window.PRMTEST.today = function (d) { TESTDAY = d; if (TODO) { todoTidy(); return todoSave().then(function () { return true; }); } return Promise.resolve(false); };
    window.PRMTEST.todo = function () { return TODO; };
  }

  // ------------------------------------------------------------ v1.1: keep the stored file when Android runs short of space
  function persistLine() {
    var v = ''; try { v = localStorage.getItem('prm_persist') || ''; } catch (e) {}
    $('ver').textContent = 'εφαρμογή ' + VERSION + (v === 'yes' ? ' · μόνιμη αποθήκευση' : v === 'no' ? ' · αποθήκευση όχι μόνιμη' : '');
  }
  function persist() {
    if (!navigator.storage || !navigator.storage.persist) { try { localStorage.setItem('prm_persist', 'no'); } catch (e) {} persistLine(); return; }
    navigator.storage.persisted().then(function (p) { return p || navigator.storage.persist(); }).then(function (g) {
      try { localStorage.setItem('prm_persist', g ? 'yes' : 'no'); } catch (e) {}
      persistLine();
    }).catch(function () {});
  }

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
  var LASTKEY = null;
  function decrypt(env, password) {
    var salt = b64(env.kdf.salt), iv = b64(env.enc.iv), ct = b64(env.ct);
    return crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']).then(function (base) {
      return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: salt, iterations: env.kdf.iter }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt', 'encrypt']);
    }).then(function (key) {
      LASTKEY = key;   // v1.3: the same key encrypts the «Ενέργειες» (memory only, while unlocked)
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
    if (id !== 'scrPat') $('rnav').classList.add('hide');   // v1.4
    window.scrollTo(0, 0);
  }
  function failState() { try { return JSON.parse(localStorage.getItem('prm_fail') || '{"n":0,"until":0}'); } catch (e) { return { n: 0, until: 0 }; } }
  function setFail(s) { try { localStorage.setItem('prm_fail', JSON.stringify(s)); } catch (e) {} }

  // ------------------------------------------------------------ screens
  function lockScreen(msg) {
    DATA = null; curPid = null; todoReset();   // v1.3
    if (window.PRMVB) window.PRMVB.onLock();   // v1.5
    var pat = $('pat'); if (pat.shadowRoot) pat.shadowRoot.innerHTML = '';
    $('list').innerHTML = ''; $('q').value = ''; $('pw').value = '';
    $('pwMsg').textContent = msg || '';
    var env = PENDING || ENV;
    if (env) {
      $('lockInfo').innerHTML = (PENDING ? 'Νέο αρχείο: ' : '') + '<span class="' + (PENDING ? '' : ageCls(env.built)) + '">Δεδομένα της ' + esc(builtTxt(env.built)) + '</span><br><span class="muted">Δώστε τον κωδικό.</span>';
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
      FKEY = LASTKEY; FENV = env;   // v1.3
      if (PENDING) { var keep = PENDING; return dbPut('file', JSON.stringify(keep)).then(function () { ENV = keep; PENDING = null; persist(); return data; }); }   // v1.1: persist
      return data;
    }).then(function (data) {
      $('btnUnlock').disabled = false; $('pwMsg').textContent = '';
      DATA = data; lastAct = Date.now();
      if (!(data.rendererApi <= SHELL_API) || !data.renderer) { show('scrOld'); return; }
      return loadRenderer(data.renderer).then(function () {
        if (!window.TLR || !(window.TLR.api <= SHELL_API)) { show('scrOld'); return; }
        return todoLoad(pw).catch(function () {}).then(function () { return seenLoad(pw).catch(function () {}); }).then(function () { if (DATA) { listScreen(); if (window.PRMVB) window.PRMVB.onUnlock(); } });   // v1.3; v1.4: «νέο»; v1.5: vb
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
    $('dataLine').className = 'muted ' + ageCls(DATA.built);   // v1.4
    var hasAdm = (DATA.patients || []).some(function (p) { return 'admNow' in p; });          // v1.1: export v1.2 or newer
    var nAdm = INDEX.filter(function (x) { return x.p.admNow; }).length;
    var R = roundOk(), nR = R ? DATA.round.pids.length : nAdm;   // v1.2: the list of «Ασθενείς κλινικής» when the file has it
    $('chips').classList.toggle('hide', !hasAdm && !R);
    $('chipAll').textContent = 'Όλοι · ' + INDEX.length;
    $('chipAdm').textContent = 'Νοσηλευόμενοι τώρα · ' + nR;
    if (!hasAdm && !R) ADMF = false;
    $('chipAdm').classList.toggle('on', ADMF); $('chipAdm').setAttribute('aria-pressed', ADMF ? 'true' : 'false');
    $('chipAll').classList.toggle('on', !ADMF); $('chipAll').setAttribute('aria-pressed', ADMF ? 'false' : 'true');
    $('ttl').textContent = ADMF && R ? 'Λίστα ασθενών' : 'PulmoRecords κινητό';
    drawList();
    show('scrList');
    if (window.PRMVB) window.PRMVB.onList();   // v1.5: «Βρογχοσκοπήσεις στο κινητό»
  }
  function ageCls(b) {          // v1.4 (item 1): amber > 12 h between 07:00 and 23:00, red > 48 h
    if (!b) return '';
    var h = (nowMs() - new Date(b.replace(' ', 'T')).getTime()) / 3600000, hr = TESTNOW ? Number(TESTNOW.slice(11, 13)) : new Date().getHours();
    if (h > 48) return 'age2';
    if (h > 12 && hr >= 7 && hr < 23) return 'age1';
    return '';
  }
  function roundOk() { return !!(DATA && DATA.round && DATA.round.pids && window.TLR && typeof window.TLR.roundList === 'function'); }
  function drawRound() {   // v1.2: the renderer draws the cards (same CSS as the patient page, own shadow root)
    var host = $('rlist'), root = host.shadowRoot || host.attachShadow({ mode: 'open' });
    root.innerHTML = '<style>' + DATA.renderer.css + ':host{display:block}' + DOT_CSS + '</style><div id="app"></div>';
    try { window.TLR.roundList(DATA, root.getElementById('app'), function (pid) { openPatient(pid, true, 'hosp'); }, { todoN: todoOpen() }); markRound(root); }   // v1.3: «N εκκρεμή»; v1.4: dots
    catch (e) { root.getElementById('app').innerHTML = '<p>Η λίστα δεν φορτώθηκε (' + esc(e.message) + ').</p>'; }
  }
  function drawList() {
    var RL = ADMF && roundOk();
    ['q', 'list'].forEach(function (id) { $(id).classList.toggle('hide', RL); });   // v1.4: the data line stays (its age colour)
    $('rlist').classList.toggle('hide', !RL);
    if (RL) { drawRound(); return; }
    var t = norm($('q').value).trim().split(/\s+/).filter(Boolean), h = '', n = 0;
    var L = ADMF ? INDEX.filter(function (x) { return x.p.admNow; }).sort(function (a, b) { var ra = a.p.admNow.room || '', rb = b.p.admNow.room || ''; return (!ra - !rb) || ra.localeCompare(rb, 'el', { numeric: true }) || a.sort.localeCompare(b.sort, 'el'); }) : INDEX;
    L.forEach(function (x) {
      if (t.length && !t.every(function (w) { return x.key.indexOf(w) >= 0; })) return;
      n++;
      var p = x.p, a = p.admNow;
      var nn = (NEWS[p.pid] || []).length;   // v1.4: red dot
      h += '<button class="row" type="button" role="listitem" data-pid="' + p.pid + '"><b>' + esc(p.name) + '</b>' + (nn ? dotHtml(nn) : '') + (a && !ADMF ? ' <span class="tg">νοσηλεύεται</span>' : '') +
        (ADMF && a ? '<small>' + (a.room ? 'θάλ. ' + esc(a.room) + ' · ' : '') + (a.day ? 'ημέρα ' + a.day : '') + (a.d1 ? ' (από ' + dmy(a.d1) + ')' : '') + (a.dx ? ' · ' + esc(a.dx) : '') + '</small>' : '') +
        '<small>ID ' + p.pid + (p.dob ? ' · ' + dmy(p.dob) : '') + (p.age != null ? ' · ' + p.age + ' ετών' : '') + ((p.dx || []).length ? ' · ' + esc(p.dx.join(', ')) : '') + '</small></button>';
    });
    $('list').innerHTML = n ? h : '<div class="empty">' + (ADMF ? 'Κανένας νοσηλευόμενος ασθενής στο αρχείο.' : 'Κανένας ασθενής δεν ταιριάζει.') + '</div>';
  }
  function openPatient(pid, push, tab) {
    if (!DATA) return;
    var p = (DATA.patients || []).filter(function (x) { return x.pid === pid; })[0];
    if (!p) return;
    curPid = pid;
    CURNEW = seenOpen(p);   // v1.4: the sections new since the last opening (dots during this visit)
    var host = $('pat'), root = host.shadowRoot || host.attachShadow({ mode: 'open' });
    root.innerHTML = '<style>' + DATA.renderer.css + ':host{display:block}' + TODO_CSS + DOT_CSS + '</style><div id="app"></div>';
    TDCUR = null;
    var app = root.getElementById('app');
    try { window.TLR.render(p, app, { tab: tab, todo: TODO ? todoSlot : null }); markPage(app); }   // v1.3: the renderer calls todoSlot on «Νοσηλεία»
    catch (e) { app.innerHTML = '<p>Η σελίδα του ασθενή δεν φορτώθηκε (' + esc(e.message) + ').</p>'; }
    if (window.PRMVB && p.vbPhone) { try { window.PRMVB.decorate(app, p); } catch (e) {} }   // v1.5: «Προβολή βήμα-βήμα» / «Λήψη»
    if (CURNEW.length && window.MutationObserver) new MutationObserver(function () { markPage(app); }).observe(app, { childList: true });   // tab taps redraw
    $('ttl').textContent = p.name;
    show('scrPat');
    rnavDraw(pid);   // v1.4: round mode
    if (push) history.pushState({ p: pid }, '', location.pathname + location.search);
    else if (push === false && history.state && history.state.p) history.replaceState({ p: pid }, '', location.pathname + location.search);
  }

  // ------------------------------------------------------------ v1.4 (item 10): round mode - previous / next inpatient
  function rnavPids() { return roundOk() ? DATA.round.pids.filter(function (x) { return (DATA.patients || []).some(function (p) { return p.pid === x && p.round; }); }) : []; }
  function rnavDraw(pid) {
    var L = rnavPids(), i = L.indexOf(pid);
    $('rnav').classList.toggle('hide', i < 0 || L.length < 2);
    if (i < 0) return;
    $('rnPos').textContent = (i + 1) + ' / ' + L.length;
    $('rnPrev').disabled = i === 0; $('rnNext').disabled = i === L.length - 1;
  }
  function curTab() { var r = $('pat').shadowRoot, b = r && r.querySelector('.tab.on[data-tab]'); return b ? b.getAttribute('data-tab') : 'hosp'; }
  function rnavGo(d) {
    var L = rnavPids(), i = L.indexOf(curPid), j = i + d;
    if (i < 0 || j < 0 || j >= L.length) return;
    openPatient(L[j], false, curTab());
    window.scrollTo(0, 0);
  }
  var swX = 0, swY = 0, swOk = false;
  function swStart(e) {
    var t = e.touches && e.touches[0]; swOk = false;
    if (!t || $('rnav').classList.contains('hide')) return;
    var path = e.composedPath ? e.composedPath() : [];
    for (var i = 0; i < path.length; i++) {
      var el = path[i];
      if (!el || el.nodeType !== 1) continue;
      if (el.classList && el.classList.contains('tdi')) return;                     // «Ενέργειες»: swipe = remove
      if (el.hasAttribute && (el.hasAttribute('data-lt') || el.tagName === 'TABLE' || el.tagName === 'svg')) return;   // lab table / charts
      if (el.scrollWidth > el.clientWidth + 4) { var o = getComputedStyle(el).overflowX; if (o === 'auto' || o === 'scroll') return; }   // lab table scrolls
    }
    swX = t.clientX; swY = t.clientY; swOk = true;
  }
  function swEnd(e) {
    if (!swOk) return; swOk = false;
    var t = e.changedTouches && e.changedTouches[0]; if (!t) return;
    var dx = t.clientX - swX, dy = t.clientY - swY;
    if (Math.abs(dx) > 80 && Math.abs(dy) < 60) rnavGo(dx < 0 ? 1 : -1);
  }

  // ------------------------------------------------------------ «Ενημέρωση»: pick the file
  function pick() { $('file').value = ''; $('file').click(); }
  function picked() {
    var f = $('file').files && $('file').files[0];
    if (!f) return;
    var rd = new FileReader();
    rd.onload = function () { acceptText(String(rd.result), 'file'); };
    rd.onerror = function () { lockScreen('Το αρχείο δεν διαβάστηκε.'); };
    rd.readAsText(f);
  }

  // v1.4 (item 1): a chosen / downloaded file -> stale-file guard -> password
  function acceptText(text, src) {
    var env;
    try { env = parseEnv(text); }
    catch (e) { if (DATA) { note('Το αρχείο δεν είναι αρχείο του PulmoRecords κινητό (pulmorecords.prm).', 'red'); return false; } lockScreen('Το αρχείο δεν είναι αρχείο του PulmoRecords κινητό (pulmorecords.prm).'); return false; }
    return acceptEnv(env, src, false);
  }
  function acceptEnv(env, src, force) {
    var cur = ENV;
    if (!force && cur && cur.built && env.built && env.built <= cur.built) {
      if (env.built === cur.built) note('Έχετε ήδη τα πιο πρόσφατα δεδομένα (' + dmShort2(cur.built) + ').', 'ok');
      else note('Το αρχείο είναι παλαιότερο (' + dmShort2(env.built) + ') από αυτό που έχετε (' + dmShort2(cur.built) + '). ' +
        (src === 'drive' ? 'Το Drive δεν έχει ακόμη το νέο αρχείο· δοκιμάστε σε λίγο.' : 'Επιλέξτε το pulmorecords.prm μέσα από: ☰ → Drive → Το Drive μου → PulmoRecords κινητό (όχι από τα «Πρόσφατα»).'),
        'amb', 'Φόρτωση παρ\' όλα αυτά', function () { acceptEnv(env, src, true); });
      return false;
    }
    noteHide();
    PENDING = env;
    lockScreen();
    $('pw').focus();
    return true;
  }
  function dmShort2(b) { return b ? b.slice(8, 10) + '/' + b.slice(5, 7) + ' ' + b.slice(11, 16) : ''; }
  var noteFn = null;
  function note(t, kind, btn, fn) {   // a message on the current screen (no browser dialogs)
    $('noteTxt').textContent = t;
    $('note').className = 'note ' + (kind || '');
    noteFn = fn || null;
    $('noteBtn').textContent = btn || '';
    $('noteBtn').classList.toggle('hide', !btn);
    if (!$('scrPat').classList.contains('hide') || !$('scrAsk').classList.contains('hide')) { if (DATA) listScreen(); else lockScreen(); }
    window.scrollTo(0, 0);
  }
  function noteHide() { $('note').className = 'note hide'; noteFn = null; }
  function update() {             // «Ενημέρωση»: Google Drive when connected (drive.js), else the file picker
    noteHide();
    if (window.PRMDRIVE && window.PRMDRIVE.connected()) return window.PRMDRIVE.update();
    pick();
  }
  window.PRMSHELL = { acceptText: acceptText, note: note, noteHide: noteHide, pick: pick, unlocked: function () { return !!DATA; }, built: function () { return ENV ? ENV.built : ''; },
    data: function () { return DATA; }, touch: touch };   // v1.5: vb.js

  // ------------------------------------------------------------ «Διαγραφή δεδομένων από το κινητό»
  function askWipe() {
    $('askText').textContent = 'Να διαγραφούν τα δεδομένα των ασθενών από αυτό το κινητό; Τα δεδομένα στο PulmoRecords δεν επηρεάζονται· μπορείτε να τα ξαναφέρετε με «Ενημέρωση».';
    show('scrAsk');
  }
  function wipe() {
    dbClear().then(function () { return window.PRMVB ? window.PRMVB.wipe() : null; }).then(function () {   // v1.5: the bronchoscopies too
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
    if (!document.hidden) theme();   // v1.1
  });
  setInterval(function () {
    if (!DATA) return;
    if (Date.now() - lastAct >= LOCK_MS || (document.hidden && hiddenAt && Date.now() - hiddenAt >= LOCK_MS)) lockScreen();
  }, Math.min(5000, LOCK_MS / 3));

  // ------------------------------------------------------------ wiring
  $('frmUnlock').addEventListener('submit', unlock);
  $('btnUpdate1').addEventListener('click', update);   // v1.4: Drive or picker
  $('btnUpdate2').addEventListener('click', update);
  $('noteBtn').addEventListener('click', function () { var f = noteFn; noteHide(); if (f) f(); });
  $('rnPrev').addEventListener('click', function () { rnavGo(-1); });   // v1.4: round mode
  $('rnNext').addEventListener('click', function () { rnavGo(1); });
  $('pat').addEventListener('touchstart', swStart, { passive: true });
  $('pat').addEventListener('touchend', swEnd, { passive: true });
  $('file').addEventListener('change', picked);
  $('btnWipe1').addEventListener('click', askWipe);
  $('btnWipe2').addEventListener('click', askWipe);
  $('askYes').addEventListener('click', wipe);
  $('askNo').addEventListener('click', function () { if (DATA) listScreen(); else lockScreen(); });
  $('btnLock').addEventListener('click', function () { PENDING = null; lockScreen(); });
  $('btnBack').addEventListener('click', function () { if (history.state && history.state.p) history.back(); else listScreen(); });
  $('q').addEventListener('input', drawList);
  function setAdmf(v) { ADMF = v; listScreen(); window.scrollTo(0, 0); }   // v1.2: two chips
  $('chipAdm').addEventListener('click', function () { setAdmf(true); });
  $('chipAll').addEventListener('click', function () { setAdmf(false); });
  $('sheet').addEventListener('change', sheetChange);   // v1.3: «Ενέργειες»
  $('shAdd').addEventListener('click', sheetAdd);
  $('shCancel').addEventListener('click', sheetClose);
  $('snackUndo').addEventListener('click', tdUndo);
  $('list').addEventListener('click', function (e) { var b = e.target.closest('.row'); if (b) openPatient(Number(b.getAttribute('data-pid')), true); });
  window.addEventListener('popstate', function () {
    if (window.PRMVB && window.PRMVB.isOpen()) { window.PRMVB.close(true); return; }                       // v1.5: back closes the viewer
    if (history.state && history.state.p && history.state.p === curPid && !history.state.vb && $('scrPat').classList.contains('hide') === false) return;   // v1.5: back from the viewer = the same patient
    if (DATA && $('scrPat').classList.contains('hide') === false) { curPid = null; listScreen(); }
  });
  if (TESTNOW || TESTCLOCK || TESTDAY) { window.PRMTEST = window.PRMTEST || {}; window.PRMTEST.news = function () { return NEWS; }; window.PRMTEST.seen = function () { return SEEN; }; }   // v1.4
  persistLine();
  theme(); setInterval(theme, 30000);   // v1.1: dark 19:00-07:00, switches while open

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () {});
  dbGet('file').then(function (t) {
    if (t) { try { ENV = parseEnv(t); } catch (e) { ENV = null; } }
    lockScreen();
  }).catch(function () { lockScreen('Η αποθήκευση του κινητού δεν είναι διαθέσιμη.'); });
}());
