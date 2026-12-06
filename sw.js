// PulmoRecords κινητό - sw.js v1.0 (06/12/2026): offline cache of the SHELL files only (never patient data: the encrypted
//   file is kept in IndexedDB by shell.js). Cache first; a new version of the shell = a new CACHE name here.
var CACHE = 'prm-shell-1.0';
var FILES = ['./', 'index.html', 'shell.js', 'shell.css', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];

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
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(function (r) {
    return r || fetch(e.request).then(function (resp) {
      if (resp.ok && FILES.indexOf(u.pathname.split('/').pop() || './') >= 0) { var cp = resp.clone(); caches.open(CACHE).then(function (c) { c.put(e.request, cp); }); }
      return resp;
    });
  }).catch(function () { return caches.match('index.html'); }));
});
