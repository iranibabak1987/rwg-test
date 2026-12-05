/* RWG service worker — network-first shell; never eat OAuth params */
const RWG_SW_VERSION = 'v187';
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

  /* OAuth / magic-link callbacks: always network, never cache */
  var isAuthCallback = /[?&](code|access_token|refresh_token|type)=/.test(url.search) ||
    /[#&](access_token|refresh_token)=/.test(url.hash);
  if (isAuthCallback) {
    event.respondWith(fetch(req).catch(function(){
      return caches.match('./app.html');
    }));
    return;
  }

  var isShell =
    req.mode === 'navigate' ||
    url.pathname.endsWith('.html') ||
    url.pathname.endsWith('/') ||
    url.pathname.endsWith('/sw.js');

  if (isShell) {
    event.respondWith(
      fetch(req).then(function(res) {
        if (res && res.ok) {
          try {
            var clean = new Request(url.origin + url.pathname + url.search.replace(/[?&](code|access_token|refresh_token|type)=[^&]*/g,'').replace(/^&/,'?') || url.origin + url.pathname);
            /* cache only clean shell without secrets */
            var copy = res.clone();
            caches.open(SHELL).then(function(c){ c.put(url.pathname.endsWith('app.html') ? './app.html' : req, copy); }).catch(function(){});
          }catch(e){}
        }
        return res;
      }).catch(function(){
        return caches.match('./app.html').then(function(r){ return r || caches.match('./'); });
      })
    );
    return;
  }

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
