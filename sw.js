/* RWG service worker — network-first shell, clean old caches */
const RWG_SW_VERSION = 'v203';
const SHELL = 'rwg-shell-' + RWG_SW_VERSION;

self.addEventListener('install', function(event) {
  self.skipWaiting();
  event.waitUntil(
    caches.open(SHELL).then(function(cache) {
      return cache.addAll(['./', './app.html', './index.html', './sw.js']).catch(function(){});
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
  var isShell =
    req.mode === 'navigate' ||
    url.pathname.endsWith('.html') ||
    url.pathname.endsWith('/') ||
    url.pathname.endsWith('/sw.js');

  if (isShell) {
    event.respondWith(
      fetch(req).then(function(res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(SHELL).then(function(c){ c.put(req, copy); }).catch(function(){});
        }
        return res;
      }).catch(function(){
        return caches.match(req).then(function(r){
          return r || caches.match('./app.html') || caches.match('./');
        });
      })
    );
    return;
  }

  /* static assets: stale-while-revalidate */
  event.respondWith(
    caches.match(req).then(function(cached) {
      var net = fetch(req).then(function(res) {
        if (res && res.ok && (url.origin === self.location.origin)) {
          var copy = res.clone();
          caches.open(SHELL).then(function(c){ c.put(req, copy); }).catch(function(){});
        }
        return res;
      }).catch(function(){ return cached; });
      return cached || net;
    })
  );
});

self.addEventListener('message', function(event) {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});
