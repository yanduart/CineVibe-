const CACHE_NOME = "cinevibe-v1";
const ARQUIVOS = [
  "/",
  "/index.html",
  "/style.css",
  "/script.js",
  "/filmes-core.js",
  "/filmes_lacamentos/upcoming.html",
  "/filmes_lacamentos/upcoming.css",
  "/filmes_lacamentos/upcoming.js",
  "/modal_trailer/modal.css",
  "/modal_trailer/modal.js"
];

// Instalação: salva os arquivos no cache
self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE_NOME).then((cache) => cache.addAll(ARQUIVOS))
  );
});

// Busca: se offline, serve do cache
self.addEventListener("fetch", (e) => {
  e.respondWith(
    caches.match(e.request).then((res) => res || fetch(e.request))
  );
});

// Ativação: limpa caches antigos
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((nomes) =>
      Promise.all(
        nomes.filter((n) => n !== CACHE_NOME).map((n) => caches.delete(n))
      )
    )
  );
});