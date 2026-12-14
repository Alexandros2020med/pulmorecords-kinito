// PulmoRecords κινητό - sw.js v1.9.1 (14/12/2026: new cache name for shell 1.9.1); v1.9 (night 13->14/12/2026: new cache name for shell 1.9); v1.8 (night 11->12/12/2026: new cache name for shell 1.8); v1.7 (night 10->11/12/2026: new cache name for shell 1.7); v1.6 (night 10->11/12/2026: new cache name for shell 1.6); v1.5 (night 09->10/12/2026: shell 1.5, + vb.js; the bronchoscopy files are never cached here - they live in
//   IndexedDB «prmvb», encrypted); v1.4 (night 07->08/12/2026: shell 1.4, + config.js / drive.js; Google requests are never cached); v1.3 (06/12/2026 night: new cache name for shell 1.3); v1.2 (06/12/2026 evening: new cache name for shell 1.2); v1.1 (06/12/2026 day run 2: new cache name for shell 1.1); v1.0 (06/12/2026): offline cache of the SHELL files only (never patient data: the encrypted
//   file is kept in IndexedDB by shell.js). Cache first; a new version of the shell = a new CACHE name here.
var CACHE = 'prm-shell-1.9.1';
var FILES = ['./', 'index.html', 'shell.js', 'shell.css', 'config.js', 'drive.js', 'vb.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(FILES); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;       // nothing else is ever fetched
  if (/config\.js$/.test(u.pathname)) {                                            // v1.4: the Google settings - network first (a new config.js counts at once)
    e.respondWith(fetch(e.request).then(function (resp) { if (resp.ok) { var cp = resp.clone(); caches.open(CACHE).then(function (c) { c.put(e.request, cp); }); } return resp; })
      .catch(function () { return caches.match(e.request, { ignoreSearch: true }); }));
    return;
  }
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(function (r) {
    return r || fetch(e.request).then(function (resp) {
      if (resp.ok && FILES.indexOf(u.pathname.split('/').pop() || './') >= 0) { var cp = resp.clone(); caches.open(CACHE).then(function (c) { c.put(e.request, cp); }); }
      return resp;
    });
  }).catch(function () { return caches.match('index.html'); }));
});
