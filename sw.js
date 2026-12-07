/* RWG service worker — network-first shell, clean old caches */
const RWG_SW_VERSION = 'v205';
const SHELL = 'rwg-shell-' + RWG_SW_VERSION;

self.addEventListener('install', function(event) {
  self.skipWaiting();
  event.waitUntil(
    caches.open(SHELL).then(function(cache) {
      return cache.addAll(['./', './index.html', './app.html', './manifest.webmanifest']).catch(function(){});
    })
  );
});

self.addEventListener('activate', function(event) {
  event.waitUntil(
    caches.keys().then(function(keys) {
      return Promise.all(keys.map(function(k) {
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

  /* HTML and app shell: always network-first so version updates */
  var isShell = /\/(app\.html)?$/.test(url.pathname) || /index\.html$/.test(url.pathname) || url.pathname.endsWith('/');
  if (isShell || req.mode === 'navigate' || (req.headers.get('accept')||'').indexOf('text/html')>=0) {
    event.respondWith(
      fetch(req).then(function(res) {
        var copy = res.clone();
        caches.open(SHELL).then(function(c){ c.put(req, copy); }).catch(function(){});
        return res;
      }).catch(function(){ return caches.match(req).then(function(r){ return r || caches.match('./app.html'); }); })
    );
    return;
  }

  event.respondWith(
    caches.match(req).then(function(cached) {
      var net = fetch(req).then(function(res) {
        var copy = res.clone();
        caches.open(SHELL).then(function(c){ c.put(req, copy); }).catch(function(){});
        return res;
      }).catch(function(){ return cached; });
      return cached || net;
    })
  );
});
