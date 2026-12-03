/* RWG service worker — cache bust for app shell */
const RWG_SW_VERSION = 'v154';
const SHELL = 'rwg-shell-' + RWG_SW_VERSION;

self.addEventListener('install', function(event) {
  self.skipWaiting();
  event.waitUntil(
    caches.open(SHELL).then(function(cache) {
      return cache.addAll(['./', './app.html', './index.html']).catch(function(){});
    })
  );
});

self.addEventListener('activate', function(event) {
  event.waitUntil(
    caches.keys().then(function(keys) {
      return Promise.all(keys.map(function(k) {
        if (k.indexOf('rwg-shell-') === 0 && k !== SHELL) return caches.delete(k);
      }));
    }).then(function(){ return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function(event) {
  var req = event.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  // network-first for HTML so version updates apply
  if (req.mode === 'navigate' || (url.pathname.endsWith('.html') || url.pathname.endsWith('/'))) {
    event.respondWith(
      fetch(req).then(function(res) {
        var copy = res.clone();
        caches.open(SHELL).then(function(c){ c.put(req, copy); }).catch(function(){});
        return res;
      }).catch(function(){ return caches.match(req).then(function(r){ return r || caches.match('./app.html'); }); })
    );
    return;
  }
  // cache-first for others
  event.respondWith(
    caches.match(req).then(function(cached) {
      return cached || fetch(req).then(function(res) {
        return res;
      });
    })
  );
});
