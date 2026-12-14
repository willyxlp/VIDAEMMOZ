/**
 * Service Worker — Vida em Moz
 *
 * Estratégia (simples e segura):
 *  - Ficheiros estáticos com `?v=hash` (js, css, imagens, modelos): CACHE PRIMEIRO. O hash muda quando o
 *    ficheiro muda, por isso o conteúdo de uma URL com hash nunca fica velho.
 *  - Páginas HTML e versao.json: REDE PRIMEIRO (para apanhar sempre a versão nova); se estiver offline, usa a cache.
 *  - Tudo o resto (Supabase, fontes, analytics): passa direto, o SW não toca.
 * Para forçar limpeza de tudo: mudar CACHE abaixo.
 */
const CACHE = 'vem-estatico-v1';
const MESMA_ORIGEM = self.location.origin;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);   // limpa versões antigas
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== MESMA_ORIGEM) return;                      // Supabase, fontes, etc.: não mexer
  if (url.pathname.endsWith('/versao.json')) return;            // a verificação de versão tem de ir sempre à rede

  const ehHtml = req.mode === 'navigate' || url.pathname.endsWith('.html') || url.pathname.endsWith('/');
  if (ehHtml) {                                                 // rede primeiro, cache como reserva offline
    e.respondWith(fetch(req).then((r) => { guardar(req, r.clone()); return r; }).catch(() => caches.match(req).then((c) => c || Response.error())));
    return;
  }
  if (url.search.includes('v=') || /\.(webp|png|jpg|svg|glb|woff2)$/.test(url.pathname)) {   // cache primeiro
    e.respondWith(caches.match(req).then((c) => c || fetch(req).then((r) => { if (r.ok) guardar(req, r.clone()); return r; })));
  }
});

function guardar(req, resposta) {
  if (!resposta.ok) return;
  caches.open(CACHE).then((c) => c.put(req, resposta)).catch(() => { /* quota cheia: ignora */ });
}
