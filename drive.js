// PulmoRecords κινητό - drive.js v1.1 (shell 1.5, night 09->10/12/2026, TONIGHT §3: getNamed(query, file) for vb.js = the Google Picker already
//   filtered on vb_<ID>_<date> (drive.file: one tap), then the bytes (ArrayBuffer); drive.readonly mode: newest file of that name).
// v1.0 (shell 1.4, night 07->08/12/2026, TONIGHT.md item 2): automatic «Ενημέρωση» from Google Drive.
//   Off while config.js has no GOOGLE_CLIENT_ID (nothing is loaded from Google, the ☰ button stays hidden).
//   On: ☰ → «Σύνδεση με Google Drive» (consent once) → «Ενημέρωση» downloads pulmorecords.prm without the file picker; the
//   shell's stale-file guard and the password flow apply as for a chosen file.
//   - Google Identity Services token client: the access token lives in memory only (never stored), no refresh token, no
//     server. Expired -> a new request on the next tap (Google may show its window for a moment), else «Σύνδεση ξανά».
//   - Scope drive.file + Google Picker (PICKER_API_KEY set): the doctor picks pulmorecords.prm once; its fileId is kept
//     (localStorage: fileId, name, modifiedTime - no patient data). The fileId stays the same across exports (checked
//     07/12 in the Drive for desktop index: the same item since the first export of 06/12).
//     Without PICKER_API_KEY: scope drive.readonly, newest «pulmorecords.prm» by name (Google shows «μη επαληθευμένη
//     εφαρμογή» for test users).
//   - Silent check when the app opens / returns (at most every 5 min, only with a valid token): a newer file -> message
//     «Νέα δεδομένα στο Drive» with «Ενημέρωση».
//   Google scripts only from accounts.google.com / apis.google.com; the API only at www.googleapis.com; the file content
//   comes from Drive and stays on the phone.
(function () {
  'use strict';
  var C = window.PRM_CONFIG || {}, CID = String(C.GOOGLE_CLIENT_ID || '').trim(), KEY = String(C.PICKER_API_KEY || '').trim();
  var S = window.PRMSHELL;
  var $ = function (id) { return document.getElementById(id); };
  if (!S || !CID) return;                                   // not configured: feature hidden
  var FILE = C.FILE || 'pulmorecords.prm';
  var MODE = KEY ? 'file' : 'ro';
  var SCOPE = MODE === 'file' ? 'https://www.googleapis.com/auth/drive.file' : 'https://www.googleapis.com/auth/drive.readonly';
  var API = 'https://www.googleapis.com/drive/v3/';
  var TOK = null, TEXP = 0, lastChk = 0, busy = false;
  var st = load();
  function load() { try { return JSON.parse(localStorage.getItem('prm_drive') || '{}') || {}; } catch (e) { return {}; } }
  function save() { try { localStorage.setItem('prm_drive', JSON.stringify(st)); } catch (e) {} }

  function script(src) {
    return new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = src; s.async = true; s.onload = function () { res(); }; s.onerror = function () { rej(new Error('net')); };
      document.head.appendChild(s);
    });
  }
  function gis() { return window.google && google.accounts && google.accounts.oauth2 ? Promise.resolve() : script('https://accounts.google.com/gsi/client'); }
  function pickerLib() {
    if (window.google && google.picker) return Promise.resolve();
    return (window.gapi ? Promise.resolve() : script('https://apis.google.com/js/api.js')).then(function () {
      return new Promise(function (res, rej) { gapi.load('picker', { callback: res, onerror: function () { rej(new Error('net')); } }); });
    });
  }
  function token(interactive) {
    if (TOK && Date.now() < TEXP - 60000) return Promise.resolve(TOK);
    TOK = null;
    if (!interactive) return Promise.reject(new Error('auth'));
    if (!navigator.onLine) return Promise.reject(new Error('offline'));
    return gis().then(function () {
      return new Promise(function (res, rej) {
        var tc = google.accounts.oauth2.initTokenClient({
          client_id: CID, scope: SCOPE, prompt: st.ok ? '' : 'consent',
          callback: function (r) {
            if (r && r.access_token && (!google.accounts.oauth2.hasGrantedAllScopes || google.accounts.oauth2.hasGrantedAllScopes(r, SCOPE))) {
              TOK = r.access_token; TEXP = Date.now() + (Number(r.expires_in) || 3600) * 1000; st.ok = 1; save(); res(TOK);
            } else rej(new Error('auth'));
          },
          error_callback: function (e) { rej(new Error(e && e.type === 'popup_failed_to_open' ? 'popup' : e && e.type === 'popup_closed' ? 'cancel' : 'auth')); }
        });
        tc.requestAccessToken();
      });
    });
  }
  function api(path, tok, asText) {   // asText: true = text, 'buf' = ArrayBuffer (v1.1)
    return fetch(API + path, { headers: { Authorization: 'Bearer ' + tok }, cache: 'no-store' }).then(function (r) {
      if (r.status === 401) throw new Error('auth');
      if (r.status === 403 && MODE === 'file') throw new Error('gone');     // drive.file: the file is no longer granted
      if (r.status === 403) throw new Error('auth');
      if (r.status === 404) throw new Error('gone');
      if (!r.ok) throw new Error('http ' + r.status);
      return asText === 'buf' ? r.arrayBuffer() : asText ? r.text() : r.json();
    }, function () { throw new Error(navigator.onLine ? 'net' : 'offline'); });
  }
  function meta(tok) {
    if (MODE === 'file') {
      if (!st.id) return Promise.reject(new Error('nofile'));
      return api('files/' + encodeURIComponent(st.id) + '?fields=id,name,modifiedTime,size,trashed', tok).then(function (m) { if (m.trashed) throw new Error('gone'); return m; });
    }
    var q = "name='" + FILE.replace(/'/g, "\\'") + "' and trashed=false";
    return api('files?q=' + encodeURIComponent(q) + '&orderBy=modifiedTime%20desc&pageSize=5&fields=files(id,name,modifiedTime,size)', tok).then(function (j) {
      var f = (j.files || [])[0];
      if (!f) throw new Error('gone');
      st.id = f.id; st.name = f.name; save();
      return f;
    });
  }
  function pickFile() {
    return token(true).then(function (tok) {
      return pickerLib().then(function () {
        return new Promise(function (res, rej) {
          var v = new google.picker.DocsView(google.picker.ViewId.DOCS).setQuery(FILE).setIncludeFolders(true).setMode(google.picker.DocsViewMode.LIST);
          var p = new google.picker.PickerBuilder().addView(v).setOAuthToken(tok).setDeveloperKey(KEY).setAppId(CID.split('-')[0])
            .setLocale('el').setTitle('Επιλέξτε το ' + FILE + ' (φάκελος «' + (C.FOLDER || 'PulmoRecords κινητό') + '»)')
            .setCallback(function (d) {
              var A = google.picker.Action;
              if (d.action === A.PICKED && d.docs && d.docs[0]) { st.id = d.docs[0].id; st.name = d.docs[0].name; save(); res(d.docs[0]); }
              else if (d.action === A.CANCEL) rej(new Error('cancel'));
            }).build();
          p.setVisible(true);
        });
      });
    });
  }
  // v1.1: a virtual bronchoscopy file (vb.js) - Picker filtered on its name, then download; nothing is stored here
  function getNamed(query, fname) {
    if (!navigator.onLine) return Promise.reject(new Error('offline'));
    return token(true).then(function (tok) {
      if (MODE !== 'file') {
        var q = "name='" + fname.replace(/'/g, "\\'") + "' and trashed=false";
        return api('files?q=' + encodeURIComponent(q) + '&orderBy=modifiedTime%20desc&pageSize=1&fields=files(id)', tok).then(function (j) {
          var f = (j.files || [])[0];
          if (!f) throw new Error('gone');
          return api('files/' + encodeURIComponent(f.id) + '?alt=media', tok, 'buf');
        });
      }
      return pickerLib().then(function () {
        return new Promise(function (res, rej) {
          var v = new google.picker.DocsView(google.picker.ViewId.DOCS).setQuery(query).setMode(google.picker.DocsViewMode.LIST);
          var p = new google.picker.PickerBuilder().addView(v).setOAuthToken(tok).setDeveloperKey(KEY).setAppId(CID.split('-')[0])
            .setLocale('el').setTitle('Επιλέξτε το ' + fname + ' (φάκελος «' + (C.FOLDER || 'PulmoRecords κινητό') + '»)')
            .setCallback(function (d) {
              var A = google.picker.Action;
              if (d.action === A.PICKED && d.docs && d.docs[0]) res(d.docs[0]);
              else if (d.action === A.CANCEL) rej(new Error('cancel'));
            }).build();
          p.setVisible(true);
        });
      }).then(function (doc) { return api('files/' + encodeURIComponent(doc.id) + '?alt=media', tok, 'buf'); });
    }).catch(function (e) { if (e && e.message === 'auth') TOK = null; throw e; });
  }
  function errMsg(e) {
    var m = e && e.message;
    if (m === 'offline') return ['Δεν υπάρχει σύνδεση στο internet. Τα δεδομένα που έχετε στο κινητό μένουν όπως είναι.', 'amb'];
    if (m === 'auth') return ['Χρειάζεται ξανά σύνδεση με Google.', 'amb', 'Σύνδεση ξανά', function () { TOK = null; run(true); }];
    if (m === 'popup') return ['Ο browser δεν άνοιξε το παράθυρο της Google. Πατήστε ξανά «Ενημέρωση».', 'amb'];
    if (m === 'gone' || m === 'nofile') return ['Το αρχείο ' + FILE + ' δεν βρέθηκε στο Drive. Επιλέξτε το ξανά.', 'amb', MODE === 'file' ? 'Επιλογή αρχείου στο Drive' : 'Επιλογή από το κινητό', MODE === 'file' ? function () { connect(); } : S.pick];
    if (m === 'cancel') return null;
    return ['Η λήψη από το Google Drive δεν έγινε (' + (m || e) + '). Τα δεδομένα που έχετε στο κινητό μένουν όπως είναι.', 'red'];
  }
  function fail(e) { busy = false; var x = errMsg(e); if (x) S.note(x[0], x[1], x[2], x[3]); else S.noteHide(); menuState(); }
  // download the file (interactive = after a tap)
  function run(interactive) {
    if (busy) return Promise.resolve();
    if (!navigator.onLine) { fail(new Error('offline')); return Promise.resolve(); }
    busy = true;
    S.note('Λήψη από το Google Drive…', 'ok');
    return token(interactive).then(function (tok) {
      return meta(tok).then(function (m) {
        return api('files/' + encodeURIComponent(m.id) + '?alt=media', tok, true).then(function (text) {
          busy = false;
          st.mt = m.modifiedTime; save();
          lastChk = Date.now();
          S.noteHide();
          S.acceptText(text, 'drive');
        });
      });
    }).catch(function (e) { if (e && e.message === 'auth') TOK = null; fail(e); });
  }
  function connect() {
    menuClose();
    var p = MODE === 'file' ? pickFile() : token(true);
    return p.then(function () { menuState(); return run(true); }).catch(fail);
  }
  function disconnect() {
    try { if (TOK && google.accounts.oauth2.revoke) google.accounts.oauth2.revoke(TOK, function () {}); } catch (e) {}
    TOK = null; st = {}; save(); menuState(); menuClose();
    S.note('Αποσυνδεθήκατε από το Google Drive. Η «Ενημέρωση» ανοίγει ξανά την επιλογή αρχείου.', 'ok');
  }
  // silent check (app opens / comes back, max every 5 min, only with a valid token: never a Google window)
  function silent() {
    if (!st.ok || !st.id || busy || !TOK || Date.now() >= TEXP - 60000 || Date.now() - lastChk < 300000 || !navigator.onLine) return;
    lastChk = Date.now();
    meta(TOK).then(function (m) {
      if (st.mt && m.modifiedTime > st.mt) S.note('Νέα δεδομένα στο Google Drive.', 'ok', 'Ενημέρωση', function () { run(true); });
    }).catch(function () {});
  }
  // ---------------------------------------------------------------- menu ☰
  function menuState() {
    var on = !!st.ok;
    $('mnState').textContent = on ? 'Συνδεδεμένο με Google Drive' + (st.name ? ' · ' + st.name : '') + (TOK ? '' : ' (η σύνδεση ανανεώνεται στην επόμενη «Ενημέρωση»)') : 'Δεν έχει γίνει σύνδεση με Google Drive.';
    $('mnConnect').textContent = on ? 'Ενημέρωση από το Drive' : 'Σύνδεση με Google Drive';
    $('mnPickDrive').classList.toggle('hide', !(on && MODE === 'file'));
    $('mnDisconnect').classList.toggle('hide', !on);
  }
  function menuOpen() { menuState(); $('menu').classList.remove('hide'); document.body.classList.add('noscroll'); }
  function menuClose() { $('menu').classList.add('hide'); document.body.classList.remove('noscroll'); }
  $('btnMenu').classList.remove('hide');
  $('btnMenu').addEventListener('click', menuOpen);
  $('mnClose').addEventListener('click', menuClose);
  $('menu').addEventListener('click', function (e) { if (e.target === $('menu')) menuClose(); });
  $('mnConnect').addEventListener('click', function () { if (st.ok && (MODE !== 'file' || st.id)) { menuClose(); run(true); } else connect(); });
  $('mnPickDrive').addEventListener('click', connect);
  $('mnManual').addEventListener('click', function () { menuClose(); S.pick(); });
  $('mnDisconnect').addEventListener('click', disconnect);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) silent(); });
  window.PRMDRIVE = {
    connected: function () { return !!st.ok && (MODE !== 'file' || !!st.id); },
    update: function () { return run(true); },
    getNamed: getNamed,   // v1.1 (vb.js)
    mode: MODE,
    silent: silent,
    test: { state: function () { return { st: st, tok: !!TOK, mode: MODE }; }, expire: function () { TEXP = 0; } }
  };
}());
