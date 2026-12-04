// Service worker do Inventário Aurora
// Guarda o app no tablet para abrir SEM INTERNET.
// Estratégia: responde na hora com a cópia guardada e, se houver internet,
// baixa a versão nova em segundo plano (ela vale a partir da próxima abertura).
//
// Ao publicar uma alteração grande, aumente a VERSAO abaixo.
const VERSAO = "aurora-inv-v2";

const ARQUIVOS = [
  "./",
  "./index.html",
  "./aurora_inv.html",
  "./manifest.json",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/apple-touch-icon.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(VERSAO)
      .then((cache) => cache.addAll(ARQUIVOS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  // Remove caches de versões antigas
  event.waitUntil(
    caches.keys()
      .then((nomes) => Promise.all(nomes.filter((n) => n !== VERSAO).map((n) => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  if (new URL(req.url).origin !== self.location.origin) return;

  event.respondWith(
    caches.open(VERSAO).then(async (cache) => {
      const guardado = await cache.match(req, { ignoreSearch: true });

      const daRede = fetch(req)
        .then((resp) => {
          if (resp && resp.ok) cache.put(req, resp.clone());
          return resp;
        })
        .catch(() => null);

      if (guardado) {
        event.waitUntil(daRede); // atualiza em segundo plano
        return guardado;
      }

      const resp = await daRede;
      if (resp) return resp;

      // Sem internet e sem cópia: se for abertura de página, entrega o app
      if (req.mode === "navigate") {
        const app = await cache.match("./aurora_inv.html");
        if (app) return app;
      }
      return new Response("Sem conexão.", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } });
    })
  );
});
