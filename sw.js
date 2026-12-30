const CACHE = "cinevibe-v6";
const BASE = new URL("./", self.location);
const ARQUIVOS = [
  "./", "./index.html", "./style.css", "./script.js", "./config.js", "./pwa.js",
  "./filmes-core.js", "./catalogo-publico.json", "./catalogo-local.js", "./modal_trailer/modal.js", "./modal_trailer/modal.css",
  "./comentarios.js", "./assets/dm-sans.woff2", "./assets/cinevibe.svg", "./assets/tmdb.svg", "./assets/duna.jpg", "./assets/duna.png",
  "./favicons/favicon3/site.webmanifest"
];

self.addEventListener("install", evento => {
  evento.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", evento => {
  evento.waitUntil(Promise.all(["cinevibe-v1", "cinevibe-v2", "cinevibe-v3", "cinevibe-v4", "cinevibe-v5"].map(nome => caches.delete(nome)))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", evento => {
  const req = evento.request;
  if (req.method !== "GET" || !req.url.startsWith(BASE.href)) return;
  const caminho = req.url.slice(BASE.href.length);
  if (!ARQUIVOS.includes("./" + caminho) && !caminho.startsWith("assets/")) return;
  evento.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const resposta = await fetch(req);
      if (resposta.ok) await cache.put(req, resposta.clone());
      return resposta;
    } catch {
      return (await cache.match(req)) || Response.error();
    }
  })());
});
