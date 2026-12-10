/* RWG service worker v246 — network-first for HTML */
const RWG_SW_VERSION = 'v246';
const SHELL = 'rwg-shell-' + RWG_SW_VERSION;

self.addEventListener('install', function(event) {
  self.skipWaiting();
  event.waitUntil(caches.open(SHELL).then(function(){ return null; }));
});

self.addEventListener('activate', function(event) {
  event.waitUntil(
    caches.keys().then(function(keys) {
      return Promise.all(keys.map(function(k) {
        if (k.indexOf('rwg-shell-') === 0 && k !== SHELL) return caches.delete(k);
        if (k !== SHELL) return caches.delete(k);
      }));
    }).then(function(){ return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function(event) {
  var req = event.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  var path = url.pathname || '';
  var isHTML = req.mode === 'navigate' ||
    /app\.html$/i.test(path) ||
    /index\.html$/i.test(path) ||
    path.endsWith('/') ||
    (req.headers.get('accept') || '').indexOf('text/html') >= 0;

  if (isHTML || /sw\.js$/i.test(path)) {
    event.respondWith(
      fetch(new Request(req.url, { cache: 'no-store' })).then(function(res) {
        return res;
      }).catch(function() {
        return caches.match(req);
      })
    );
    return;
  }

  event.respondWith(
    fetch(req).then(function(res) {
      var copy = res.clone();
      caches.open(SHELL).then(function(c){ try{ c.put(req, copy); }catch(e){} });
      return res;
    }).catch(function(){ return caches.match(req); })
  );
});
