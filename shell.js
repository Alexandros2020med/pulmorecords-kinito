// PulmoRecords κινητό - shell.js v1.9.1 (14/12/2026, chat: «Αποστολή σχολίων» gave «Permission denied» -> share as .prn.txt / text/plain first; if Android still refuses, save to Downloads); v1.9 (night 13->14/12/2026, TONIGHT.md parts 1-3): «Αποστολή σχολίων (N)» = the open «Ενέργειες» and the
//   «Σημείωση» items (+ new «+ Σημείωση» on outpatient pages) go ONE WAY to PulmoRecords as one encrypted file shared to Google Drive
//   «PulmoRecords σχόλια» (see the v1.9 section); «Πρόσφατοι» shows every kind of the window as chips (export v1.11 kd, + «Κινητό» =
//   phone comments imported into PulmoRecords); the «νέο» dot of «Απεικόνιση» ignores the new full report text. SHELL_API stays 1.
// v1.8 (night 11->12/12/2026, TONIGHT.md part 5): chip «Πρόσφατοι» = patients with a visit / contact in the
//   last RECENT_DAYS days (export v1.10 D.recent), one compact line each, day dividers, back returns to the same scroll position.
// v1.7 (night 10->11/12/2026, go-pleural-o2 §3 + §4), both ONLY on this phone, encrypted like «Ενέργειες»:
//   «Τι άλλαξε από χθες» = the file compared with the last one this phone displayed before today (IndexedDB 'snap'; per AdmID; no
//   lab values; > 7 days or discharged = removed); «Οξυγόνο» = the doctor's own O2 entries per admission (IndexedDB 'o2').
// v1.6 (night 10->11/12/2026: version only, the viewer of vb.js v1.1); v1.5 (night 09->10/12/2026, TONIGHT.md §3): hooks for vb.js (virtual bronchoscopy step by step,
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
  var SHELL_API = 1, VERSION = '1.9.1';
  var RECENT_DAYS = 14, RECENT_MAX = 20, RECF = false, recY = 0;   // v1.8: «Πρόσφατοι» (one constant each)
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
      if (itemsFix()) ch = true;   // v1.9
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
      if (cur && !cur[k]) {   // v1.9: discharged - open items not yet sent stay (only for «Αποστολή σχολίων»), the rest goes
        var keep = TODO.items[k].filter(function (it) { return !it.done && !it.s; });
        if (keep.length !== TODO.items[k].length) ch = true;
        if (keep.length) TODO.items[k] = keep; else delete TODO.items[k];
        return;
      }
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
    if (it.s) sub.push(sentTag(it));   // v1.9
    return '<li class="tdi' + (it.done ? ' dn' : '') + '" data-id="' + esc(it.id) + '"><button type="button" class="tdk" role="checkbox" aria-checked="' + (it.done ? 'true' : 'false') +
      '" aria-label="' + esc(it.t) + '">' + (it.done ? '✓' : '') + '</button><span class="tdt">' + esc(it.t) + (sub.length ? '<small>' + esc(sub.join(' · ')) + '</small>' : '') +
      '</span><button type="button" class="tdx" aria-label="Αφαίρεση: ' + esc(it.t) + '">✕</button></li>';
  }
  function tdFind(id) { var k = todoKey(TDCUR.info), A = TODO.items[k] || []; for (var i = 0; i < A.length; i++) if (A[i].id === id) return { A: A, i: i, k: k }; return null; }
  function tdTick(id) {
    var f = tdFind(id); if (!f) return;
    var it = f.A[f.i];
    if (it.done) delete it.done; else it.done = nowStamp();
    todoSave(); todoDraw(); sendBtns();
  }
  function tdRemove(id) {
    var f = tdFind(id); if (!f) return;
    var it = f.A.splice(f.i, 1)[0];
    if (!f.A.length) delete TODO.items[f.k];
    UNDO = { k: f.k, i: f.i, it: it };
    todoSave(); todoDraw(); sendBtns();
    snack('Αφαιρέθηκε: ' + it.t);
  }
  function tdUndo() {
    if (!UNDO || !TODO) return;
    if (UNDO.fn) { var fn = UNDO.fn; UNDO = null; snackHide(); fn(); return; }   // v1.7: O2
    var A = TODO.items[UNDO.k] || (TODO.items[UNDO.k] = []);
    A.splice(Math.min(UNDO.i, A.length), 0, UNDO.it);
    UNDO = null; snackHide();
    todoSave(); todoDraw(); sendBtns();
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
    if (note) out.push({ t: note.slice(0, PN_MAX), k: 'n' });   // the note is always its own item (doctor 06/12 23:05); v1.9: 2,000 characters, kind 'n'
    if (!out.length) { $('shMsg').textContent = 'Επιλέξτε τουλάχιστον μία ενέργεια ή γράψτε σημείωση.'; return; }
    var k = todoKey(TDCUR.info), A = TODO.items[k] || (TODO.items[k] = []);
    out.forEach(function (t) { var o = typeof t === 'string' ? { t: t, k: 'a' } : t; A.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), u: uuid(), k: o.k, t: o.t, d: T, at: nowStamp() }); });   // v1.9: u, k
    TODOMSG = '';
    sheetClose();
    todoSave(); todoDraw(); sendBtns();
  }
  // ------------------------------------------------------------ v1.9 (TONIGHT 13->14/12 part 1): comments -> PulmoRecords, ONE WAY, only when the doctor sends
  //   Items: the open (unticked) «Ενέργειες» of inpatients + every free-text «Σημείωση» (inpatients: the sheet's note; outpatients:
  //   «+ Σημείωση» on the patient page, PNOTE). Each item has a hidden UUID (u), created time (at), kind (k: 'a' ενέργεια / 'n' σημείωση).
  //   «Αποστολή σχολίων (N)»: preview on the screen -> ONE file pulmo_sxolia_YYYY-MM-DD_HHMM.prn = the PRM1 envelope of the export
  //   (AES-256-GCM, PBKDF2-SHA256 600,000, random salt (new at every unlock) + random IV, same password) of
  //   {format: 'pulmo-notes', v: 1, deviceId, created, items: [{id, pid, adm, kind, text, created, from}]} - IDs only, no names.
  //   Android share menu (Web Share with a file; Chrome shares only some file types -> the same file as .prn.txt when .prn is refused;
  //   no share -> download). After the share: items «στάλθηκε dd/mm hh:mm»; never sent again (ticked / removed later = nothing).
  //   «Ξανά αποστολή τελευταίου»: the same file again (same ids -> the laptop skips what it has). Deleting here never changes the laptop.
  var PNOTE = null, PNCUR = null, NKEY = null, NKEYP = null, LASTSEND = null, SENDL = null, PN_MAX = 2000, PN_KEEP_DAYS = 30;
  function uuid() {
    if (crypto.randomUUID) return crypto.randomUUID();
    var b = crypto.getRandomValues(new Uint8Array(16)), h = '';
    b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
    for (var i = 0; i < 16; i++) h += (b[i] < 16 ? '0' : '') + b[i].toString(16) + ([3, 5, 7, 9].indexOf(i) >= 0 ? '-' : '');
    return h;
  }
  function devId() {
    var d = null;
    try { d = localStorage.getItem('prm_dev'); if (!d) { d = uuid(); localStorage.setItem('prm_dev', d); } } catch (e) { d = d || 'nodev'; }
    return d;
  }
  function isAction(t) {             // an item of the fixed list (older items carry no kind)
    return TODO_ACTIONS.some(function (a) { var x = typeof a === 'string' ? a : a.t; return t === x || (typeof a !== 'string' && t.indexOf(x + ':') === 0); });
  }
  function itemsFix() {               // UUID + kind for items made before v1.9 (saved with the next save)
    var ch = false;
    if (TODO) Object.keys(TODO.items).forEach(function (k) { TODO.items[k].forEach(function (it) { if (!it.u) { it.u = uuid(); ch = true; } if (!it.k) { it.k = isAction(it.t) ? 'a' : 'n'; ch = true; } }); });
    return ch;
  }
  function pnLoad(pw) {
    return recLoad('pnote', 'PNT1', pw).catch(function () { return null; }).then(function (o) {
      PNOTE = o && o.items ? o : { v: 1, items: {} };
      var lo = addDays(todayStr(), -PN_KEEP_DAYS), ch = false;   // sent notes older than 30 days leave the phone (the laptop has them)
      Object.keys(PNOTE.items).forEach(function (p) {
        var L = PNOTE.items[p].filter(function (it) { return !(it.s && it.s.slice(0, 10) < lo); });
        if (L.length !== PNOTE.items[p].length) ch = true;
        if (L.length) PNOTE.items[p] = L; else delete PNOTE.items[p];
      });
      return dbGet('nlast').then(function (r) { LASTSEND = r || null; }).catch(function () {}).then(function () { if (ch) return pnSave(); });
    });
  }
  function pnSave() { return recSave('pnote', 'PNT1', PNOTE); }
  function nkeyStart(pw) {            // the key of the comment files: own random salt, derived once per unlock (in the background)
    var salt = crypto.getRandomValues(new Uint8Array(16)), iter = 600000;
    NKEYP = crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveKey']).then(function (base) {
      return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: salt, iterations: iter }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
    }).then(function (k) { NKEY = { k: k, salt: b64e(salt), iter: iter }; return NKEY; });
    NKEYP.catch(function () {});
  }
  function outbox() {                 // [{pid, adm, it, src}] unsent: open «Ενέργειες» / notes of inpatients + outpatient notes
    var L = [];
    if (TODO) Object.keys(TODO.items).forEach(function (k) {
      var q = k.split('_');
      TODO.items[k].forEach(function (it) { if (!it.done && !it.s) L.push({ pid: Number(q[0]), adm: Number(q[1]) || null, it: it, src: 'todo' }); });
    });
    if (PNOTE) Object.keys(PNOTE.items).forEach(function (p) { PNOTE.items[p].forEach(function (it) { if (!it.s) L.push({ pid: Number(p), adm: null, it: it, src: 'pn' }); }); });
    L.sort(function (a, b) { return a.pid - b.pid || (a.it.at < b.it.at ? -1 : a.it.at > b.it.at ? 1 : 0); });
    return L;
  }
  function sendBtns() {
    var n = DATA ? outbox().length : 0, b = $('btnSend');
    if (!b) return;
    b.textContent = 'Αποστολή σχολίων (' + n + ')';
    b.disabled = !n;
    b.classList.toggle('hide', !DATA || (!TODO && !PNOTE));
    $('mnSend').textContent = 'Αποστολή σχολίων (' + n + ')'; $('mnSend').disabled = !n; $('mnSend').classList.toggle('hide', !DATA);
    $('mnResend').classList.toggle('hide', !DATA || !LASTSEND);
    if (LASTSEND) $('mnResend').textContent = 'Ξανά αποστολή τελευταίου (' + LASTSEND.n + ', ' + dmShort(LASTSEND.at) + ' ' + LASTSEND.at.slice(11, 16) + ')';
  }
  function patName(pid) { var p = (DATA && DATA.patients || []).filter(function (x) { return x.pid === pid; })[0]; return p ? p.name : 'ID ' + pid; }
  function sendOpen() {
    if (!DATA) return;
    menuHide();
    SENDL = outbox();
    if (!SENDL.length) return;
    var h = '', last = null;
    SENDL.forEach(function (e) {
      if (e.pid !== last) { last = e.pid; h += '<h3>' + esc(patName(e.pid)) + (e.adm ? ' <span class="snk">Νοσηλεία</span>' : '') + '</h3>'; }
      h += '<div class="sni"><small>' + esc(dmShort(e.it.at) + ' ' + e.it.at.slice(11, 16)) + ' · ' + (e.it.k === 'a' ? 'Ενέργεια (ανοιχτή)' : 'Σημείωση') + '</small>' + esc(e.it.t) + '</div>';
    });
    $('sndList').innerHTML = h;
    $('sndTot').textContent = SENDL.length + (SENDL.length === 1 ? ' σχόλιο' : ' σχόλια') + ' για ' + Object.keys(SENDL.reduce(function (o, e) { o[e.pid] = 1; return o; }, {})).length + ' ασθενείς · τα ονόματα δεν μπαίνουν στο αρχείο';
    $('sndMsg').textContent = '';
    $('sndGo').disabled = false;
    $('sndsh').classList.remove('hide'); document.body.classList.add('noscroll');
    $('sndList').scrollTop = 0;
  }
  function sendClose() { $('sndsh').classList.add('hide'); document.body.classList.remove('noscroll'); SENDL = null; }
  function gz(bytes) {
    if (!window.CompressionStream) return Promise.resolve(null);
    return new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer().then(function (b) { return new Uint8Array(b); });
  }
  function stampFile(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + '_' + pad2(d.getHours()) + pad2(d.getMinutes()); }
  function buildFile(L) {
    var now = new Date(), created = nowStamp();
    var body = { format: 'pulmo-notes', v: 1, deviceId: devId(), created: created, items: L.map(function (e) {
      var o = { id: e.it.u, pid: e.pid, kind: e.it.k === 'a' ? 'action' : 'note', text: e.it.t, created: e.it.at };
      if (e.adm) o.adm = e.adm;
      if (e.it.from) o.from = e.it.from;
      return o;
    }) };
    var plain = new TextEncoder().encode(JSON.stringify(body)), iv = crypto.getRandomValues(new Uint8Array(12));
    return (NKEYP || Promise.reject(new Error('key'))).then(function (K) {
      return gz(plain).then(function (z) {
        return crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv, tagLength: 128 }, K.k, z || plain).then(function (ct) {
          var env = { fmt: 'PRM1', kdf: { name: 'PBKDF2', hash: 'SHA-256', iter: K.iter, salt: K.salt }, enc: { name: 'AES-GCM', iv: b64e(iv), tag: 128 }, built: created, kind: 'notes', ct: b64e(ct) };
          if (z) env.z = 'gzip';
          return { name: 'pulmo_sxolia_' + stampFile(now) + '.prn', text: JSON.stringify(env), n: L.length, at: created };
        });
      });
    });
  }
  function shareFile(f) {             // 'shared' | 'download' ; rejects on cancel
    var txt = 'PulmoRecords σχόλια – ' + f.n + (f.n === 1 ? ' σημείωση' : ' σημειώσεις');
    var mk = function (name, type) { try { return new File([f.text], name, { type: type }); } catch (e) { return null; } };
    var a = mk(f.name, 'application/octet-stream'), b = mk(f.name + '.txt', 'text/plain');
    var ok = function (x) { try { return !!(x && navigator.canShare && navigator.canShare({ files: [x] })); } catch (e) { return false; } };
    var use = ok(b) ? b : ok(a) ? a : null;   // v1.9.1: .prn.txt (text/plain) FIRST - Chrome on Android refused .prn with «Permission denied» (NotAllowedError)
    var dl = function () {
      var u = URL.createObjectURL(new Blob([f.text], { type: 'text/plain' })), el = document.createElement('a');
      el.href = u; el.download = f.name + '.txt'; document.body.appendChild(el); el.click();
      setTimeout(function () { URL.revokeObjectURL(u); el.remove(); }, 4000);
      return 'download';
    };
    if (use && navigator.share) return navigator.share({ files: [use], title: 'PulmoRecords σχόλια', text: txt }).then(function () { return 'shared'; },
      function (e) { if (e && e.name === 'NotAllowedError') return dl(); throw e; });   // v1.9.1: refused -> save to Downloads instead of failing
    return Promise.resolve(dl());
    var u = URL.createObjectURL(new Blob([f.text], { type: 'application/octet-stream' })), el = document.createElement('a');
    el.href = u; el.download = f.name; document.body.appendChild(el); el.click();
    setTimeout(function () { URL.revokeObjectURL(u); el.remove(); }, 4000);
    return Promise.resolve('download');
  }
  function sendGo() {
    if (!SENDL || !SENDL.length) return sendClose();
    var L = SENDL;
    $('sndGo').disabled = true; $('sndMsg').textContent = 'Κρυπτογράφηση…';
    buildFile(L).then(function (f) {
      $('sndMsg').textContent = '';
      return shareFile(f).then(function (how) {
        var at = nowStamp();
        L.forEach(function (e) { e.it.s = at; });
        LASTSEND = f;
        return Promise.all([todoSave(), pnSave(), dbPut('nlast', f).catch(function () {})]).then(function () {
          sendClose(); sendBtns(); todoDraw(); pnDraw();
          note(how === 'shared' ? 'Στάλθηκαν ' + f.n + ' σχόλια. Στο Drive επιλέξτε τον φάκελο «PulmoRecords σχόλια».' :
            'Το αρχείο ' + f.name + ' αποθηκεύτηκε στις Λήψεις. Ανεβάστε το στο Drive, φάκελο «PulmoRecords σχόλια».', 'ok');
        });
      });
    }).catch(function (e) {
      $('sndGo').disabled = false;
      $('sndMsg').textContent = e && e.name === 'AbortError' ? 'Η αποστολή ακυρώθηκε· τίποτα δεν σημειώθηκε ως σταλμένο.' : 'Η αποστολή δεν έγινε (' + (e && e.message ? e.message : e) + ').';
    });
  }
  function resend() {
    menuHide();
    if (!LASTSEND) return;
    shareFile(LASTSEND).then(function () { note('Το ίδιο αρχείο στάλθηκε ξανά (' + LASTSEND.n + ' σχόλια· όσα έχουν ήδη περάσει δεν διπλασιάζονται).', 'ok'); })
      .catch(function (e) { if (!(e && e.name === 'AbortError')) note('Η αποστολή δεν έγινε.', 'amb'); });
  }
  function sentTag(it) { return it.s ? 'στάλθηκε ' + dmShort(it.s) + ' ' + it.s.slice(11, 16) : ''; }
  // outpatient page: «+ Σημείωση» (not for patients of the inpatient list - they have «Ενέργειες»)
  function pnDraw() {
    var el = $('pnote'); if (!el) return;
    var p = curPid != null && DATA ? (DATA.patients || []).filter(function (x) { return x.pid === curPid; })[0] : null;
    if (!p || !PNOTE || (p.round && p.round.adm)) { el.classList.add('hide'); el.innerHTML = ''; return; }
    var A = (PNOTE.items[p.pid] || []).slice().reverse(), h = '<div class="pnh"><b>Σημειώσεις κινητού</b><button type="button" class="pnadd" data-pnadd="1">+ Σημείωση</button></div>';
    if (A.length) h += '<ul class="pnl">' + A.map(function (it) {
      return '<li class="pni" data-id="' + esc(it.u) + '"><span class="pnt">' + esc(it.t) + '<small>' + esc(dmShort(it.at) + ' ' + it.at.slice(11, 16)) + (it.s ? ' · <span class="snt">' + esc(sentTag(it)) + '</span>' : '') + '</small></span>' +
        '<button type="button" class="pnx" aria-label="Αφαίρεση σημείωσης">✕</button></li>';
    }).join('') + '</ul>';
    el.innerHTML = h; el.classList.remove('hide');
  }
  function pnOpen() {
    var p = curPid;
    if (p == null || !PNOTE) return;
    PNCUR = p;
    $('pnWho').textContent = patName(p); $('pnText').value = ''; $('pnMsg').textContent = '';
    $('pnsh').classList.remove('hide'); document.body.classList.add('noscroll');
    setTimeout(function () { $('pnText').focus(); }, 50);
  }
  function pnClose() { $('pnsh').classList.add('hide'); document.body.classList.remove('noscroll'); PNCUR = null; }
  function pnAdd() {
    var t = $('pnText').value.replace(/\r/g, '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
    if (!t) { $('pnMsg').textContent = 'Γράψτε τη σημείωση.'; return; }
    if (PNCUR == null || !PNOTE) return pnClose();
    var A = PNOTE.items[PNCUR] || (PNOTE.items[PNCUR] = []);
    A.push({ u: uuid(), k: 'n', t: t.slice(0, PN_MAX), d: todayStr(), at: nowStamp() });
    pnClose(); pnSave(); pnDraw(); sendBtns();
  }
  function pnRemove(u) {
    var p = curPid, A = PNOTE && PNOTE.items[p]; if (!A) return;
    var i = A.map(function (x) { return x.u; }).indexOf(u); if (i < 0) return;
    var it = A.splice(i, 1)[0];
    if (!A.length) delete PNOTE.items[p];
    UNDO = { fn: function () { var B = PNOTE.items[p] || (PNOTE.items[p] = []); B.splice(Math.min(i, B.length), 0, it); pnSave(); pnDraw(); sendBtns(); } };
    pnSave(); pnDraw(); sendBtns();
    snack('Αφαιρέθηκε η σημείωση' + (it.s ? ' (στο PulmoRecords μένει)' : ''));
  }
  function menuHide() { var m = $('menu'); if (m && !m.classList.contains('hide')) { m.classList.add('hide'); document.body.classList.remove('noscroll'); } }

  function todoReset() { PNOTE = null; PNCUR = null; NKEY = null; NKEYP = null; LASTSEND = null; SENDL = null; pnClose(); sendClose(); O2 = null; SNAP = null; CHG = {}; O2CUR = null; CHCUR = null; o2Close(); FKEY = null; FENV = null; TODO = null; TDCUR = null; UNDO = null; SEEN = null; NEWS = {}; CURNEW = []; snackHide(); sheetClose(); }

  // ------------------------------------------------------------ v1.7 (go-pleural-o2 §4): «Οξυγόνο» - ONLY on this phone, encrypted
  //   O2.items['pid_AdmID'] = [{id, k: 'l' nasal L/min | 'v' Venturi % | 'n' without, x, t: 'YYYY-MM-DD HH:MM'}], oldest first
  var O2 = null, O2MSG = '', O2CUR = null, O2SEL = null, SNAP = null, CHG = {}, CHCUR = null;
  var O2_SETS = [['l', 'Ρινικά (L/min)', [0.5, 1, 2, 3, 4, 5, 6]], ['v', 'Venturi (FiO2 %)', [24, 28, 31, 35, 40, 50, 60]]];
  var O2_CSS = '.tlm .oxh { display: flex; align-items: center; justify-content: space-between; gap: 8px; }.tlm .oxh h3 { margin: 0; }.tlm .oxadd { min-height: 44px; border: 0; border-radius: 999px; padding: 0 18px; background: #2C2C2A; color: #fff; font: inherit; font-size: 15px; font-weight: 700; cursor: pointer; }' +
    '.tlm .oxn { font-size: 16px; margin: 6px 0; }.tlm .oxn b { font-size: 18px; }.tlm .oxn small, .tlm .oxf { font-size: 14px; color: #5F5E5A; }.tlm .oxl { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin: 6px 0; }' +
    '.tlm .ox { display: inline-flex; align-items: center; border-radius: 999px; padding-left: 13px; min-height: 44px; font-size: 14.5px; font-weight: 600; }.tlm .ox button { width: 44px; height: 44px; border: 0; background: transparent; color: inherit; font-size: 16px; padding: 0; cursor: pointer; }.tlm .oxa { color: #5F5E5A; }' +
    '.tlm .ox.l { background: #E3EEF9; color: #123F6B; }.tlm .ox.v { background: #FAEEDA; color: #633806; }.tlm .ox.n { background: #E3F3DC; color: #27500A; }' +
    '.tlm .card.chc { border: 2px solid #C5DB3F; background: #FCFEF0; }.tlm .chh { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 2px 8px; margin-bottom: 4px; }.tlm .chh h3 { margin: 0; }.tlm .chh span { font-size: 14px; color: #5F5E5A; }' +
    '.tlm .chl { list-style: none; margin: 0; padding: 0; }.tlm .chl li { display: flex; gap: 10px; border-top: 1px solid #E2E1DC; padding: 7px 0; font-size: 15px; overflow-wrap: anywhere; }.tlm .chl i { flex: none; width: 20px; text-align: center; font-style: normal; font-weight: 700; font-size: 17px; line-height: 1.3; }.tlm .chl span { min-width: 0; }' +
    '.tlm .i1 { color: #27690F; }.tlm .i2 { color: #185FA5; }.tlm .i3 { color: #27690F; }.tlm .i4 { color: #5F5E5A; }' +
    ':host(.dark) .tlm .oxadd { background: #DDF25C; color: #2C2C2A; }:host(.dark) .tlm .oxn small, :host(.dark) .tlm .oxf, :host(.dark) .tlm .oxa, :host(.dark) .tlm .chh span, :host(.dark) .tlm .i4 { color: #B4B2A9; }' +
    ':host(.dark) .tlm .ox.l { background: #17324D; color: #B9D7F5; }:host(.dark) .tlm .ox.v { background: #4A3510; color: #FAC775; }:host(.dark) .tlm .ox.n { background: #1F3D1B; color: #CFEFC6; }' +
    ':host(.dark) .tlm .card.chc { border-color: #A9BF3A; background: #2A2D1D; }:host(.dark) .tlm .chl li { border-top-color: #44443F; }:host(.dark) .tlm .i1, :host(.dark) .tlm .i3 { color: #A9DC8F; }:host(.dark) .tlm .i2 { color: #85B7EB; }';
  function recLoad(k, fmt, pw) {     // an encrypted record of this phone; after a new file (new salt) with the key of the old one
    return dbGet(k).then(function (rec) {
      if (!rec || rec.fmt !== fmt) return null;
      if (rec.salt === FENV.kdf.salt) return decJson(FKEY, rec);
      return keyFor(pw, rec.salt, rec.iter).then(function (q) { return decJson(q, rec); });
    });
  }
  function recSave(k, fmt, obj) {
    if (!obj || !FKEY || !FENV) return Promise.resolve();
    var key = FKEY;
    return encJson(key, FENV, obj, fmt).then(function (rec) { if (FKEY === key) return dbPut(k, rec); }).catch(function () {});
  }
  function curAdms() {               // {pid_AdmID: 1} of the file, or null when the file has no list
    if (!DATA || !DATA.round || !DATA.round.pids) return null;
    var c = {};
    (DATA.patients || []).forEach(function (p) { if (p.round && p.round.adm) c[p.pid + '_' + p.round.adm] = 1; });
    return c;
  }
  function o2Load(pw) {
    O2MSG = '';
    return recLoad('o2', 'O2V1', pw).catch(function () { O2MSG = 'Οι καταχωρήσεις O2 που ήταν στο κινητό δεν άνοιξαν με αυτόν τον κωδικό· η λίστα ξεκινά από την αρχή.'; return null; }).then(function (o) {
      O2 = o && o.items ? o : { v: 1, items: {} };
      var c = curAdms();
      if (c) Object.keys(O2.items).forEach(function (k) { if (!c[k]) delete O2.items[k]; });    // discharged
      return o2Store();
    });
  }
  function o2Store() { return recSave('o2', 'O2V1', O2); }
  function o2Txt(e) { return e.k === 'n' ? 'χωρίς O2' : e.k === 'v' ? 'Venturi ' + e.x + '%' : String(e.x).replace('.', ',') + ' L'; }
  function o2When(e) { return dmShort(e.t) + ' ' + e.t.slice(11, 16); }
  function o2N() {
    var o = {};
    if (O2) Object.keys(O2.items).forEach(function (k) { var A = O2.items[k], e = A[A.length - 1]; if (e) o[Number(k.split('_')[0])] = { k: e.k, t: (e.k === 'l' ? 'O2 ' : '') + o2Txt(e) }; });
    return o;
  }
  function o2Slot(el, info) {
    if (!O2 || !el) return;
    O2CUR = { el: el, info: info };
    o2Draw();
    el.addEventListener('click', function (e) {
      var t = e.target;
      if (t.closest('[data-o2add]')) o2Open();
      else if (t.closest('[data-o2x]')) o2Del(t.closest('[data-o2x]').getAttribute('data-o2x'));
    });
  }
  function o2Draw() {
    if (!O2CUR || !O2) return;
    var A = O2.items[todoKey(O2CUR.info)] || [], e = A[A.length - 1], L = A.slice(-12), h = '<div class="card hsp"><div class="oxh"><h3>Οξυγόνο</h3><button type="button" class="oxadd" data-o2add="1">+ O2</button></div>';
    if (O2MSG) h += '<div class="tdmsg">' + esc(O2MSG) + '</div>';
    h += e ? '<div class="oxn">Τώρα: <b>' + esc(o2Txt(e)) + '</b> <small>· από ' + esc(o2When(e)) + '</small></div>' : '<div class="oxn"><small>Καμία καταχώρηση.</small></div>';
    if (L.length) h += '<div class="oxl">' + L.map(function (x) {
      var same = A.filter(function (y) { return y.t.slice(0, 10) === x.t.slice(0, 10); }).length > 1;
      return '<span class="ox ' + esc(x.k) + '">' + esc((same ? o2When(x) : dmShort(x.t)) + ' ' + (x.k === 'n' ? 'χωρίς' : o2Txt(x))) + '<button type="button" data-o2x="' + esc(x.id) + '" aria-label="Αφαίρεση: ' + esc(o2When(x) + ' ' + o2Txt(x)) + '">✕</button></span>';
    }).join('<span class="oxa" aria-hidden="true">→</span>') + '</div>';
    if (A.length > L.length) h += '<div class="oxf">και ' + (A.length - L.length) + ' παλαιότερες</div>';
    O2CUR.el.innerHTML = h + '<div class="oxf">Μόνο στο κινητό σου · δεν αποθηκεύεται στο PulmoRecords</div></div>';
  }
  function o2Changed() { o2Store(); chgAll(); o2Draw(); chgDraw(); }
  function o2Del(id) {
    var k = todoKey(O2CUR.info), A = O2.items[k] || [], i = A.map(function (x) { return x.id; }).indexOf(id);
    if (i < 0) return;
    var it = A.splice(i, 1)[0];
    if (!A.length) delete O2.items[k];
    o2Changed();
    UNDO = { fn: function () { o2Put(k, it); o2Changed(); } };
    snack('Αφαιρέθηκε: ' + o2When(it) + ' ' + o2Txt(it));
  }
  function o2Put(k, it) { var A = O2.items[k] || (O2.items[k] = []); A.push(it); A.sort(function (a, b) { return a.t < b.t ? -1 : a.t > b.t ? 1 : 0; }); }
  function o2Open() {
    if (!O2CUR) return;
    O2SEL = null;
    $('o2Who').textContent = O2CUR.info.name || ''; $('o2Msg').textContent = '';
    $('o2Opts').innerHTML = O2_SETS.map(function (g) {
      return '<h3>' + esc(g[1]) + '</h3><div class="o2g" role="group" aria-label="' + esc(g[1]) + '">' + g[2].map(function (x) { return '<button type="button" class="o2b" aria-pressed="false" data-k="' + g[0] + '" data-x="' + x + '">' + String(x).replace('.', ',') + (g[0] === 'v' ? '%' : '') + '</button>'; }).join('') + '</div>';
    }).join('') + '<div class="o2g one"><button type="button" class="o2b" aria-pressed="false" data-k="n" data-x="0">Χωρίς O2</button></div>';
    $('o2Time').value = nowStamp().replace(' ', 'T');
    $('o2sh').classList.remove('hide'); document.body.classList.add('noscroll');
  }
  function o2Close() { $('o2sh').classList.add('hide'); document.body.classList.remove('noscroll'); O2SEL = null; }
  function o2Pick(b) {
    [].forEach.call($('o2Opts').querySelectorAll('.o2b'), function (x) { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
    O2SEL = { k: b.getAttribute('data-k'), x: Number(b.getAttribute('data-x')) }; $('o2Msg').textContent = '';
  }
  function o2Save() {
    if (!O2CUR || !O2) return o2Close();
    var t = String($('o2Time').value || '').replace('T', ' ').slice(0, 16);
    if (!O2SEL) { $('o2Msg').textContent = 'Επιλέξτε L/min, Venturi ή «Χωρίς O2».'; return; }
    if (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(t)) { $('o2Msg').textContent = 'Δώστε ημερομηνία και ώρα.'; return; }
    if (t > nowStamp()) { $('o2Msg').textContent = 'Η ώρα είναι στο μέλλον.'; return; }
    var k = todoKey(O2CUR.info), it = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), k: O2SEL.k, x: O2SEL.x, t: t };
    O2MSG = '';
    o2Put(k, it); o2Close(); o2Changed();
    UNDO = { fn: function () { O2.items[k] = (O2.items[k] || []).filter(function (x) { return x.id !== it.id; }); if (!O2.items[k].length) delete O2.items[k]; o2Changed(); } };
    snack('Αποθηκεύτηκε: ' + o2Txt(it));
  }

  // ------------------------------------------------------------ v1.7 (go-pleural-o2 §3): «Τι άλλαξε από χθες» - ONLY on this phone, encrypted
  //   SNAP = {v, base, cur}; one = {day: shown on, built: export time, adm: {pid_AdmID: digest}}. cur = the last file shown today;
  //   on the first opening of a later day it becomes the base of the comparison. Lab values are not in the digest.
  function nd(t) {                   // an alert / pending text without the changing numbers (lab values are never shown here)
    return String(t || '').replace(/\s*\([^()]*\d[^()]*\)/g, '').replace(/\b(Na|K|Ca|Mg|CRP|PCT|Cr|WBC|Hb|PLT|INR|LDH|AST|ALT|pH|eGFR|CrCl)(\s*[:=]?\s*[<>]?\s*\d[\d.,]*)(\s*(?:→|->)\s*\d[\d.,]*)*/g, '$1').replace(/\s+/g, ' ').trim();
  }
  function akey(t) { return norm(nd(t)).replace(/\d+([.,]\d+)?/g, '#'); }
  function parts(t) { return String(t || '').split(/(?:[.;]\s+|\n+|\s·\s)/).map(function (x) { return x.replace(/[.;\s]+$/, '').trim(); }).filter(Boolean); }
  function digest(r) {
    var X = r.hx || {}, m = /^\(από «Αγωγή νοσηλείας»\)\s*(.*)$/.exec(r.abx || '');
    return {
      pf: (r.pf || []).map(function (f) { return { id: f.id, d: f.d, vt: f.vt || '', cy: f.cyt || '', cu: f.cult || '', h: hsh([f.side, f.app, f.kv, f.c, f.g]) }; }),
      img: X.img ? { d: X.img.d, t: X.img.t || '', c: X.img.c || '' } : null,
      ax: (r.ax || []).map(function (a) { return { id: a.id, n: a.n, a: a.a, b: a.b || '', r: a.r || '' }; }),
      md: m ? m[1].split(' / ').map(function (x) { return x.trim(); }).filter(Boolean) : [],
      mi: (r.mi || []).map(function (a) { return { id: a.id, n: a.n, d: a.d, f: a.f, t: a.t || '' }; }),
      pe: parts((X.pend || {}).t), al: r.alert ? [nd(r.alert)] : [], nt: (r.nts || []).map(function (a) { return a[0]; }),
      cd: (r.cd || []).map(function (c) { var l = (c.o || [])[(c.o || []).length - 1]; return { id: c.id, rem: c.rem || '', l: l || null }; })
    };
  }
  function snapLoad(pw) {
    CHG = {};
    return recLoad('snap', 'SNP1', pw).catch(function () { return null; }).then(function (s) {
      SNAP = s && s.v === 1 ? s : { v: 1, base: null, cur: null };
      snapTurn();
      chgAll();
      return recSave('snap', 'SNP1', SNAP);
    });
  }
  function snapTurn() {
    var T = todayStr(), c = curAdms(), now = { day: T, built: DATA.built, adm: {} };
    if (SNAP.cur && SNAP.cur.day < T) { SNAP.base = SNAP.cur; SNAP.cur = null; }
    if (DATA.round && DATA.round.chg) {
      (DATA.patients || []).forEach(function (p) { if (p.round && p.round.adm) now.adm[p.pid + '_' + p.round.adm] = digest(p.round); });
      SNAP.cur = now;
    }
    if (SNAP.base && SNAP.base.day < addDays(T, -7)) SNAP.base = null;
    if (SNAP.base && c) Object.keys(SNAP.base.adm).forEach(function (k) { if (!c[k]) delete SNAP.base.adm[k]; });     // discharged
  }
  function li(ic, html) { return [ic, html]; }       // 1 new · 2 changed · 3 final / closed · 4 removed
  function B(t) { return '<b>' + esc(t) + '</b> '; }
  function byId(A) { var o = {}; A.forEach(function (x) { o[x.id] = x; }); return o; }
  function diff(a, b, r, k) {        // a = digest then, b = digest now, r = the round values now
    var L = [], q;
    q = byId(a.pf);
    b.pf.forEach(function (f) {
      var o = q[f.id], h = 'Πλευριτικό υγρό ' + dmShort(f.d) + ':';
      if (!o) { L.push(li(1, B(h) + esc(f.vt || 'νέο αποτέλεσμα'))); return; }
      var d = [];
      if (o.vt !== f.vt) d.push(f.vt);
      if (o.cy !== f.cy) d.push('κυτταρολογική: ' + (f.cy || '–'));
      if (o.cu !== f.cu) d.push('καλλιέργεια: ' + (f.cu || '–'));
      if (!d.length && o.h !== f.h) d.push('διορθώθηκαν τιμές');
      if (d.length) L.push(li(2, B(h) + esc(d.join(' · '))));
    });
    q = byId(b.pf); a.pf.forEach(function (f) { if (!q[f.id]) L.push(li(4, B('Πλευριτικό υγρό ' + dmShort(f.d) + ':') + 'διαγράφηκε')); });
    if (b.img && JSON.stringify(a.img) !== JSON.stringify(b.img)) L.push(li(a.img && a.img.d === b.img.d && a.img.t === b.img.t ? 2 : 1, B((b.img.t || 'Απεικόνιση') + ' ' + dmShort(b.img.d) + ':') + esc(b.img.c)));
    // antibiotics: a stop and a start together = one line
    var on = [], off = [], chg = [], qa = byId(a.ax), qb = byId(b.ax), br = function (x) { x = x.filter(Boolean); return x.length ? ' (' + esc(x.join(', ')) + ')' : ''; };
    b.ax.forEach(function (x) { var o = qa[x.id]; if (!o) on.push(x); else { if (o.n !== x.n) chg.push([o, x]); if (!o.b && x.b) off.push(x); else if (o.b && !x.b) on.push(x); } });
    a.ax.forEach(function (x) { if (!qb[x.id]) off.push({ n: x.n, gone: 1 }); });
    var nm = function (A) { return A.map(function (x) { return x.n; }).join(' + '); }, live = on.filter(function (x) { return !x.b; }), past = on.filter(function (x) { return x.b; });
    var rs = function (A) { var o = {}; A.forEach(function (x) { if (x.r) o[x.r] = 1; }); return Object.keys(o).join(', '); };
    if (live.length && off.length) L.push(li(2, B('Αντιβίωση:') + esc(nm(off)) + ' → ' + esc(nm(live)) + br([dmShort(live[live.length - 1].a), rs(live)])));
    else {
      live.forEach(function (x) { L.push(li(1, B('Αντιβίωση:') + 'έναρξη ' + esc(x.n) + br([dmShort(x.a), x.r]))); });
      off.forEach(function (x) { L.push(li(4, B('Αντιβίωση:') + (x.gone ? 'διαγράφηκε ' + esc(x.n) : 'διακοπή ' + esc(x.n) + br([dmShort(x.b), x.r])))); });
    }
    past.forEach(function (x) { L.push(li(1, B('Αντιβίωση:') + esc(x.n) + ' (' + dmShort(x.a) + '–' + dmShort(x.b) + ')')); });
    chg.forEach(function (c) { L.push(li(2, B('Αντιβίωση:') + esc(c[0].n) + ' → ' + esc(c[1].n))); });
    if (!a.ax.length && !b.ax.length) {
      b.md.forEach(function (x) { if (a.md.indexOf(x) < 0) L.push(li(1, B('Αντιβίωση:') + esc(x))); });
      a.md.forEach(function (x) { if (b.md.indexOf(x) < 0) L.push(li(4, B('Αντιβίωση:') + esc(x))); });
    }
    q = byId(a.mi);
    b.mi.forEach(function (m) {
      var o = q[m.id], n = m.n + ' ' + dmShort(m.d);
      if (m.f) { if (!o || !o.f || o.t !== m.t) L.push(li(o && !o.f ? 3 : o ? 2 : 1, B(n + ':') + esc(m.t ? m.t + ' (τελικό)' : 'τελικό'))); }
      else if (!o) L.push(li(1, m.t ? B(n + ':') + esc(m.t) : B('Σε αναμονή:') + esc(n)));
      else if (o.t !== m.t || o.f) L.push(li(2, B(n + ':') + esc(m.t || 'σε αναμονή')));
    });
    q = byId(b.mi); a.mi.forEach(function (m) { if (!q[m.id]) L.push(li(4, B(m.n + ' ' + dmShort(m.d) + ':') + 'διαγράφηκε')); });
    var keys = function (A) { return A.map(akey); }, pa = keys(a.pe), pb = keys(b.pe);
    b.pe.forEach(function (x, i) { if (pa.indexOf(pb[i]) < 0) L.push(li(1, B('Εκκρεμότητα:') + esc(nd(x)))); });
    a.pe.forEach(function (x, i) { if (pb.indexOf(pa[i]) < 0) L.push(li(3, B('Έκλεισε εκκρεμότητα:') + esc(nd(x)))); });
    pa = keys(a.al); pb = keys(b.al);
    b.al.forEach(function (x, i) { if (pa.indexOf(pb[i]) < 0) L.push(li(1, B('Προσοχή:') + esc(x))); });
    a.al.forEach(function (x, i) { if (pb.indexOf(pa[i]) < 0) L.push(li(4, 'Έκλεισε: «' + esc(x) + '»')); });
    var nn = (r.nts || []).filter(function (x) { return a.nt.indexOf(x[0]) < 0; });
    if (nn.length) L.push(li(1, nn.length + (nn.length === 1 ? ' νέα σημείωση' : ' νέες σημειώσεις') + ' · ' + esc(dmShort(nn[nn.length - 1][1]) + ' ' + nn[nn.length - 1][1].slice(11, 16))));
    q = byId(a.cd);
    (r.cd || []).forEach(function (c) {
      var o = q[c.id], l = (c.o || [])[(c.o || []).length - 1];
      if (!o) L.push(li(1, B('Παροχέτευση:') + 'τοποθέτηση ' + esc([dmShort(c.ins), c.side].filter(Boolean).join(', '))));
      if (l && (!o || JSON.stringify(o.l) !== JSON.stringify(l))) L.push(li(o && o.l ? 2 : 1, B('Παροχέτευση:') + (o && o.l ? o.l[1] + ' → ' : '') + l[1] + ' ml / 24ω (' + dmShort(l[0]) + ')'));
      if (c.rem && !(o && o.rem)) L.push(li(3, B('Παροχέτευση:') + 'αφαιρέθηκε ' + dmShort(c.rem)));
    });
    var A = (O2 && O2.items[k]) || [], e = A[A.length - 1], old = A.filter(function (x) { return x.t.slice(0, 10) <= SNAP.base.day; }), p = old[old.length - 1];
    if (e && e !== p && !(p && p.k === e.k && p.x === e.x)) L.push(li(p ? 2 : 1, B('O2') + '(δικό σου): ' + (p ? esc(o2Txt(p)) + ' → ' : '') + esc(o2Txt(e)) + ' (' + esc(o2When(e)) + ')'));
    return L;
  }
  function chgAll() {                // {pid: {k, L} or {k, isNew}}
    CHG = {};
    if (!SNAP || !SNAP.base || !DATA || !DATA.round || !DATA.round.chg) return;
    (DATA.patients || []).forEach(function (p) {
      if (!p.round || !p.round.adm) return;
      var k = p.pid + '_' + p.round.adm, o = SNAP.base.adm[k];
      if (!o) { CHG[p.pid] = { k: k, isNew: 1, L: [] }; return; }
      var L = diff(o, digest(p.round), p.round, k);
      if (L.length) CHG[p.pid] = { k: k, L: L };
    });
  }
  function chgN() { var o = {}; Object.keys(CHG).forEach(function (p) { o[p] = CHG[p].isNew ? 'new' : CHG[p].L.length; }); return o; }
  function chgSlot(el, info) { CHCUR = { el: el, info: info }; chgDraw(); }
  function chgDraw() {
    if (!CHCUR) return;
    var c = CHG[CHCUR.info.pid], IC = ['', '＋', '↺', '✓', '−'], TX = ['', 'νέο', 'άλλαξε', 'ολοκληρώθηκε', 'αφαιρέθηκε'];
    if (!c || c.isNew || !c.L.length) { CHCUR.el.innerHTML = ''; return; }
    CHCUR.el.innerHTML = '<div class="card hsp chc"><div class="chh"><h3>Τι άλλαξε από χθες</h3><span>σε σχέση με ' + esc(dmShort2(SNAP.base.built)) + '</span></div><ul class="chl">' +
      c.L.map(function (x) { return '<li><i class="i' + x[0] + '" role="img" aria-label="' + TX[x[0]] + '">' + IC[x[0]] + '</i><span>' + x[1] + '</span></li>'; }).join('') + '</ul></div>';
  }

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
    return { abx: hsh(r.abx), micro: hsh(r.micro), labs: hsh(labLast(r.lab7)), abg: hsh(r.abg), img: hsh(hx.img ? { d: hx.img.d, t: hx.img.t, c: hx.img.c } : null), note: hsh([r.note, r.noteAt]),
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
    '.ndt{color:#B42318;font-size:14px;font-weight:700;vertical-align:middle;white-space:nowrap}.tab .nd{margin-right:0}' +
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
    window.PRMTEST.o2 = function () { return O2; }; window.PRMTEST.snap = function () { return SNAP; }; window.PRMTEST.chg = function () { return CHG; };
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
    pnDraw(); sendBtns(); ['sndList', 'sndTot', 'pnWho'].forEach(function (i) { if ($(i)) $(i).innerHTML = ''; }); if ($('pnText')) $('pnText').value = '';   // v1.9: nothing of the notes left in the page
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
        return todoLoad(pw).catch(function () {}).then(function () { return o2Load(pw).catch(function () {}); }).then(function () { return snapLoad(pw).catch(function () {}); }).then(function () { return seenLoad(pw).catch(function () {}); }).then(function () { return pnLoad(pw).catch(function () {}); }).then(function () { if (DATA) { nkeyStart(pw); listScreen(); if (window.PRMVB) window.PRMVB.onUnlock(); } });   // v1.3; v1.4: «νέο»; v1.5: vb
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
    var hasRec = Array.isArray(DATA.recent);   // v1.8: export v1.10 or newer
    $('chips').classList.toggle('hide', !hasAdm && !R && !hasRec);
    $('chipAll').textContent = 'Όλοι · ' + INDEX.length;
    $('chipAdm').innerHTML = '<span class="cl">Νοσηλευόμενοι</span><span class="cs">Νοσηλ.</span> · ' + nR;   // v1.8: short on phones (3 chips in one row)
    $('chipAdm').setAttribute('aria-label', 'Νοσηλευόμενοι τώρα · ' + nR);
    $('chipAdm').classList.toggle('hide', !hasAdm && !R);
    $('chipRec').classList.toggle('hide', !hasRec);
    if (hasRec) $('chipRec').textContent = 'Πρόσφατοι · ' + recentList().length;
    if (!hasAdm && !R) ADMF = false;
    if (!hasRec) RECF = false;
    [['chipAll', !ADMF && !RECF], ['chipAdm', ADMF], ['chipRec', RECF]].forEach(function (c) { $(c[0]).classList.toggle('on', c[1]); $(c[0]).setAttribute('aria-pressed', c[1] ? 'true' : 'false'); });
    $('ttl').textContent = ADMF && R ? 'Λίστα ασθενών' : 'PulmoRecords κινητό';
    drawList();
    sendBtns();   // v1.9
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
    try { window.TLR.roundList(DATA, root.getElementById('app'), function (pid) { openPatient(pid, true, 'hosp'); }, { todoN: todoOpen(), chgN: chgN(), o2N: o2N() }); markRound(root); }   // v1.3: «N εκκρεμή»; v1.4: dots
    catch (e) { root.getElementById('app').innerHTML = '<p>Η λίστα δεν φορτώθηκε (' + esc(e.message) + ').</p>'; }
  }
  // ------------------------------------------------------------ v1.8: «Πρόσφατοι»
  var WD = ['Κυρ', 'Δευ', 'Τρι', 'Τετ', 'Πεμ', 'Παρ', 'Σαβ'], RK = { o: 'Ιατρ.', h: 'Νοσοκ.', s: 'Σπιρ.', m: 'Κινητό' };
  function recKinds(r) {             // v1.9: every kind of the window (export v1.11 kd = {kind: latest day}); older files: the one kind
    if (!r.kd) return [r.k];
    var T = todayStr(), lo = addDays(T, -RECENT_DAYS);
    var L = ['h', 'o', 's', 'm'].filter(function (k) { return r.kd[k] && r.kd[k] >= lo && r.kd[k] <= T; });
    return L.length ? L : [r.k];
  }
  function recentList() {            // [{x, r}] newest first, one per patient, within RECENT_DAYS of the phone's day, at most RECENT_MAX
    var T = todayStr(), lo = addDays(T, -RECENT_DAYS), byPid = {}, seen = {}, out = [];
    INDEX.forEach(function (x) { byPid[x.p.pid] = x; });
    (DATA.recent || []).filter(function (r) { return r && r.d && r.d >= lo && r.d <= T && byPid[r.p]; })
      .sort(function (a, b) { return (b.d + (b.t || '')).localeCompare(a.d + (a.t || '')); })
      .forEach(function (r) { if (!seen[r.p]) { seen[r.p] = 1; out.push({ x: byPid[r.p], r: r }); } });
    return out.slice(0, RECENT_MAX);
  }
  function dayLbl(d) {
    var T = todayStr();
    if (d === T) return 'Σήμερα';
    if (d === addDays(T, -1)) return 'Χθες';
    return WD[new Date(d + 'T12:00:00').getDay()] + ' ' + d.slice(8, 10) + '/' + d.slice(5, 7);
  }
  function drawRecent() {
    var L = recentList(), h = '', last = '';
    L.forEach(function (e) {
      var p = e.x.p, r = e.r, nn = (NEWS[p.pid] || []).length;
      if (r.d !== last) { last = r.d; h += '<div class="rday" role="presentation">' + esc(dayLbl(r.d)) + '</div>'; }
      h += '<button class="row rrow" type="button" role="listitem" data-pid="' + p.pid + '"><b class="rn">' + esc(p.name) + '</b>' + (nn ? dotHtml(nn) : '') +
        '<span class="rt">' + esc(r.t || '—') + '</span>' + recKinds(r).map(function (k) { return '<span class="rk rk-' + esc(k) + '">' + esc(RK[k] || '') + '</span>'; }).join('') + '</button>';
    });
    $('list').innerHTML = L.length ? h : '<div class="empty">Καμία επίσκεψη τις τελευταίες ' + RECENT_DAYS + ' ημέρες</div>';
  }
  function drawList() {
    var RL = ADMF && roundOk() && !RECF;
    ['q', 'list'].forEach(function (id) { $(id).classList.toggle('hide', RL); });   // v1.4: the data line stays (its age colour)
    $('rlist').classList.toggle('hide', !RL);
    if (RL) { drawRound(); return; }
    $('q').classList.toggle('hide', RECF);   // v1.8
    if (RECF) { drawRecent(); return; }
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
    root.innerHTML = '<style>' + DATA.renderer.css + ':host{display:block}' + TODO_CSS + O2_CSS + DOT_CSS + '</style><div id="app"></div>';
    TDCUR = null;
    var app = root.getElementById('app');
    try { window.TLR.render(p, app, { tab: tab, todo: TODO ? todoSlot : null, o2: O2 ? o2Slot : null, chg: SNAP ? chgSlot : null }); markPage(app); }   // v1.3: the renderer calls todoSlot on «Νοσηλεία»
    catch (e) { app.innerHTML = '<p>Η σελίδα του ασθενή δεν φορτώθηκε (' + esc(e.message) + ').</p>'; }
    if (window.PRMVB && p.vbPhone) { try { window.PRMVB.decorate(app, p); } catch (e) {} }   // v1.5: «Προβολή βήμα-βήμα» / «Λήψη»
    if (CURNEW.length && window.MutationObserver) new MutationObserver(function () { markPage(app); }).observe(app, { childList: true });   // tab taps redraw
    $('ttl').textContent = p.name;
    pnDraw();   // v1.9: «+ Σημείωση» (outpatients)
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
  function setAdmf(v, rec) { ADMF = v; RECF = !!rec; listScreen(); window.scrollTo(0, 0); }   // v1.2: two chips; v1.8: + «Πρόσφατοι»
  $('chipAdm').addEventListener('click', function () { setAdmf(true); });
  $('chipAll').addEventListener('click', function () { setAdmf(false); });
  $('chipRec').addEventListener('click', function () { setAdmf(false, true); });
  $('sheet').addEventListener('change', sheetChange);   // v1.3: «Ενέργειες»
  $('shAdd').addEventListener('click', sheetAdd);
  $('shCancel').addEventListener('click', sheetClose);
  $('o2Save').addEventListener('click', o2Save);   // v1.7
  $('o2Cancel').addEventListener('click', o2Close);
  $('o2Opts').addEventListener('click', function (e) { var b = e.target.closest('[data-k]'); if (b) o2Pick(b); });
  $('snackUndo').addEventListener('click', tdUndo);
  $('btnSend').addEventListener('click', sendOpen);   // v1.9: «Αποστολή σχολίων»
  $('mnSend').addEventListener('click', sendOpen);
  $('mnResend').addEventListener('click', resend);
  $('btnResend').addEventListener('click', resend);
  $('sndGo').addEventListener('click', sendGo);
  $('sndCancel').addEventListener('click', sendClose);
  $('pnAdd').addEventListener('click', pnAdd);
  $('pnCancel').addEventListener('click', pnClose);
  $('pnote').addEventListener('click', function (e) {
    var t = e.target;
    if (t.closest('[data-pnadd]')) { pnOpen(); return; }
    var li = t.closest('.pni'); if (li && t.closest('.pnx')) pnRemove(li.getAttribute('data-id'));
  });
  $('list').addEventListener('click', function (e) { var b = e.target.closest('.row'); if (b) { recY = RECF ? window.scrollY : 0; openPatient(Number(b.getAttribute('data-pid')), true); } });
  window.addEventListener('popstate', function () {
    if (window.PRMVB && window.PRMVB.isOpen()) { window.PRMVB.close(true); return; }                       // v1.5: back closes the viewer
    if (history.state && history.state.p && history.state.p === curPid && !history.state.vb && $('scrPat').classList.contains('hide') === false) return;   // v1.5: back from the viewer = the same patient
    if (DATA && $('scrPat').classList.contains('hide') === false) { curPid = null; listScreen(); if (RECF && recY) { var y = recY; window.scrollTo(0, y); setTimeout(function () { if (RECF) window.scrollTo(0, y); }, 60); } }   // v1.8: same place in «Πρόσφατοι»
  });
  if (TESTNOW || TESTCLOCK || TESTDAY) { window.PRMTEST = window.PRMTEST || {}; window.PRMTEST.news = function () { return NEWS; }; window.PRMTEST.seen = function () { return SEEN; }; window.PRMTEST.recent = function () { return DATA ? recentList().map(function (e) { return [e.r.p, e.r.d, e.r.k]; }) : null; }; window.PRMTEST.recKinds = function () { return DATA ? recentList().map(function (e) { return [e.r.p].concat(recKinds(e.r)); }) : null; }; window.PRMTEST.outbox = function () { return outbox().map(function (e) { return { pid: e.pid, adm: e.adm, k: e.it.k, t: e.it.t, u: e.it.u, at: e.it.at }; }); }; window.PRMTEST.pnote = function () { return PNOTE; }; window.PRMTEST.lastSend = function () { return LASTSEND; }; window.PRMTEST.build = function () { return buildFile(outbox()); }; }   // v1.4
  persistLine();
  theme(); setInterval(theme, 30000);   // v1.1: dark 19:00-07:00, switches while open

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () {});
  dbGet('file').then(function (t) {
    if (t) { try { ENV = parseEnv(t); } catch (e) { ENV = null; } }
    lockScreen();
  }).catch(function () { lockScreen('Η αποθήκευση του κινητού δεν είναι διαθέσιμη.'); });
}());
