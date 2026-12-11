/* Fit 2 Compete Track service worker: fresh copy when the network answers quickly, the saved copy when it's slow or offline. */
var CACHE = 'f2ct-2.0.2';
self.addEventListener('install', function (e) { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(['./', 'index.html', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/qr.png']); })); });
self.addEventListener('activate', function (e) { e.waitUntil(caches.keys().then(function (k) { return Promise.all(k.filter(function (n) { return n !== CACHE; }).map(function (n) { return caches.delete(n); })); }).then(function () { return self.clients.claim(); })); });
self.addEventListener('fetch', function (e) {
  var u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  var net = fetch(e.request).then(function (r) { if (r && r.ok) { var c = r.clone(); caches.open(CACHE).then(function (ca) { ca.put(e.request, c); }); } return r; });
  e.waitUntil(net.catch(function () {}));
  e.respondWith(new Promise(function (res) {
    var done = false, fin = function (r) { if (!done && r) { done = true; res(r); } };
    var t = setTimeout(function () { caches.match(e.request).then(fin); }, 1500);   // slow gym wifi: open the saved copy after 1.5 s
    net.then(function (r) { clearTimeout(t); fin(r); }).catch(function () { clearTimeout(t); caches.match(e.request).then(function (r) { fin(r || Response.error()); }); });
  }));
});
