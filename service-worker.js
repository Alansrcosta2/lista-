var CACHE_NAME = 'lista-mercado-cache-v26';
var ASSETS = [
  './',
  './index.html',
  './main.clean.js',
  './produtos.js',
  './style.css',
  './manifest.json',
  './icons/icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/splash.png',
  './menu-icons/sol.png',
  './menu-icons/lua-crescente.png',
  './menu-icons/definicoes.png',
  './menu-icons/icons8-lixeira-480.png',
  './menu-icons/icons8-logotipo-do-whatsapp-100.png',
  './menu-icons/marcador-de-localizacao.png'
];

self.addEventListener('install', function(event) {
  event.waitUntil(
    (async function() {
      var cache = await caches.open(CACHE_NAME);
      // Busca cada arquivo direto da rede (com versão na URL) e guarda com a
      // chave normal. Assim o cache novo nunca nasce com arquivo velho por
      // causa do atraso do GitHub Pages — igual ao amigo-oculto.
      await Promise.all(ASSETS.map(async function(url) {
        try {
          var bust = url + (url.indexOf('?') !== -1 ? '&' : '?') + 'v=' + CACHE_NAME;
          var res = await fetch(bust, { cache: 'reload' });
          if (res && res.ok) await cache.put(url, res);
        } catch (e) { /* ignora 404 */ }
      }));
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', function(event) {
  event.waitUntil(
    (async function() {
      var keys = await caches.keys();
      var antigos = keys.filter(function(k) { return k !== CACHE_NAME; });
      await Promise.all(antigos.map(function(k) { return caches.delete(k); }));
      await self.clients.claim();
      // Se havia cache de uma versão anterior, recarrega as janelas abertas
      // uma única vez. É isso que faz a atualização entrar sozinha, sem
      // precisar desinstalar e instalar de novo.
      if (antigos.length) {
        var clientes = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
        clientes.forEach(function(c) { try { c.navigate(c.url); } catch (e) {} });
      }
    })()
  );
});

/* Permite que a página peça a troca imediata de versão */
self.addEventListener('message', function(event) {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

async function redePrimeiro(req) {
  try {
    var res = await fetch(req, { cache: 'no-cache' });
    if (res && res.ok) {
      var copia = res.clone();
      caches.open(CACHE_NAME).then(function(c) { c.put(req, copia); }).catch(function() {});
      if (req.mode === 'navigate') {
        var copiaHtml = res.clone();
        caches.open(CACHE_NAME).then(function(c) { c.put('./index.html', copiaHtml); }).catch(function() {});
      }
      return res;
    }
    var cached = await caches.match(req);
    return cached || res;
  } catch (e) {
    var cached2 = await caches.match(req);
    if (cached2) return cached2;
    if (req.mode === 'navigate') {
      var fallback = await caches.match('./index.html');
      if (fallback) return fallback;
    }
    return new Response('Sem conexão', { status: 503, statusText: 'Offline' });
  }
}

self.addEventListener('fetch', function(event) {
  var request = event.request;
  if (request.method !== 'GET') return;

  // Skip caching for non-HTTP requests (like chrome-extension)
  if (!request.url.startsWith('http')) return;

  // Network-only (sem cache) para a API do Supabase e o CDN do SDK:
  // o pull do sync nao pode ser servido do cache (lista desatualizada)
  // e o SDK nao pode ficar congelado na versao cacheada.
  if (request.url.indexOf('.supabase.co') !== -1 || request.url.indexOf('cdn.jsdelivr.net') !== -1) {
    return;
  }

  var url = new URL(request.url);

  // version.json sempre da rede (nunca do cache)
  if (url.pathname.endsWith('/version.json')) {
    event.respondWith(
      fetch(request, { cache: 'no-store' })
        .catch(function() { return new Response('{}', { headers: { 'Content-Type': 'application/json' } }); })
    );
    return;
  }

  // HTML, JS, CSS e JSON: rede primeiro. Assim o app nunca fica preso em
  // uma versão antiga; se estiver offline, usa o cache.
  var shell = request.mode === 'navigate' ||
    /\.(?:html|js|css|json)$/i.test(url.pathname) ||
    url.pathname.endsWith('/');
  if (shell) {
    event.respondWith(redePrimeiro(request));
    return;
  }

  // Imagens, ícones e outros arquivos: cache primeiro (mais rápido).
  event.respondWith(
    caches.match(request).then(function(cached) {
      return cached || fetch(request).then(function(response) {
        // não guarda respostas de erro (404, 500...) no cache
        if (response && response.ok) {
          var copy = response.clone();
          caches.open(CACHE_NAME).then(function(cache) { cache.put(request, copy); });
        }
        return response;
      });
    })
  );
});
