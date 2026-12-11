/*
 * Service worker do banda app (PWA). Escopo mínimo e seguro para um app com dados privados:
 * - NÃO guarda páginas nem respostas da API em cache (dados de banda mudam e são por usuário).
 * - Navegação: sempre rede; sem internet, mostra a página /offline (guardada na instalação).
 * - Ícones e a página offline ficam em cache para abrir o app sem conexão.
 * - Web Push (central de notificações — docs/notificacoes.md): mostra a notificação e, ao tocar,
 *   abre /notificacoes/<id>/abrir (marca como lida e vai ao destino). Com o app aberto, avisa as
 *   abas ("banda:notification") para o sino atualizar.
 * Ao mudar este arquivo, suba CACHE (o navegador troca o worker e apaga o cache antigo).
 */
const CACHE = "banda-app-v2";
const OFFLINE_URL = "/offline";
const PRECACHE = [OFFLINE_URL, "/icons/icon-192.png", "/icons/icon-512.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(fetch(request).catch(() => caches.match(OFFLINE_URL)));
    return;
  }

  if (PRECACHE.includes(url.pathname)) {
    event.respondWith(caches.match(request).then((cached) => cached || fetch(request)));
  }
});

/** Só caminhos do próprio app ("/x", nunca "//outro-site"). */
function isInternalPath(path) {
  return typeof path === "string" && path.startsWith("/") && !path.startsWith("//");
}

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : "" };
  }
  const url = isInternalPath(data.url) ? data.url : "/notificacoes";
  event.waitUntil(
    Promise.all([
      self.registration.showNotification(data.title || "Nova notificação", {
        body: data.body || "",
        tag: data.tag,
        icon: "/icons/icon-192.png",
        badge: "/icons/icon-192.png",
        lang: "pt-BR",
        data: { url },
      }),
      self.clients
        .matchAll({ type: "window", includeUncontrolled: true })
        .then((clients) => clients.forEach((client) => client.postMessage({ type: "banda:notification" }))),
    ]),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const path = event.notification.data && event.notification.data.url;
  const target = new URL(isInternalPath(path) ? path : "/notificacoes", self.location.origin);
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      // Reaproveita uma janela do app já aberta; senão abre uma nova.
      const client = clients.find((c) => new URL(c.url).origin === self.location.origin);
      if (!client) return self.clients.openWindow(target.href);
      return client
        .focus()
        .then((c) => (c || client).navigate(target.href))
        .catch(() => self.clients.openWindow(target.href));
    }),
  );
});
