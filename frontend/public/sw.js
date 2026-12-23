// KORYXA Formation Service Worker — Auto-Update PWA (Mobile & Desktop)
const SW_VERSION = "koryxa-pwa-v1";
const STATIC_CACHE = `${SW_VERSION}-static`;
const PAGE_CACHE = `${SW_VERSION}-pages`;

const PRECACHE_ASSETS = [
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/assets/brand/koryxa-formation-logo.webp",
];

self.addEventListener("install", (event) => {
  // Active immédiatement la nouvelle version sans demander de désinstaller
  self.skipWaiting();
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => cache.addAll(PRECACHE_ASSETS).catch(() => undefined))
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => !key.startsWith(SW_VERSION))
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // Ne jamais mettre en cache les appels API, auth, paiements ou domaines tiers
  if (
    url.origin !== self.location.origin ||
    url.pathname.startsWith("/api/") ||
    url.pathname.startsWith("/checkout") ||
    url.pathname.startsWith("/login") ||
    url.pathname.startsWith("/register") ||
    url.pathname.startsWith("/identity/")
  ) {
    return;
  }

  // Stratégie Network-First pour les pages HTML : garantit les mises à jour automatiques en direct
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.status === 200) {
            const copy = response.clone();
            caches.open(PAGE_CACHE).then((cache) => cache.put(request, copy)).catch(() => undefined);
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(request);
          if (cached) return cached;
          return new Response(
            `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>KORYXA Formation — Hors ligne</title><style>body{font-family:system-ui,-apple-system,sans-serif;background:#faf9f5;color:#0f172a;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:24px;text-align:center}.card{background:#fff;border:1px solid #dfe5d8;border-radius:20px;padding:32px;max-width:420px;box-shadow:0 8px 24px rgba(0,0,0,.05)}h1{font-size:20px;margin:0 0 10px}p{font-size:14px;color:#475569;line-height:1.5;margin:0 0 20px}button{background:#00a86b;color:#fff;border:0;border-radius:12px;padding:12px 20px;font-weight:700;font-size:14px;cursor:pointer}</style></head><body><div class="card"><h1>Connexion requise</h1><p>Vous êtes actuellement hors ligne. Reconnectez-vous à Internet pour synchroniser vos cours et profiter de la dernière version de KORYXA Formation.</p><button onclick="window.location.reload()">Réessayer</button></div></body></html>`,
            { headers: { "Content-Type": "text/html; charset=utf-8" }, status: 503 }
          );
        })
    );
    return;
  }

  // Stratégie Stale-While-Revalidate pour images et polices statiques
  if (
    request.destination === "image" ||
    request.destination === "font" ||
    url.pathname.startsWith("/icons/")
  ) {
    event.respondWith(
      caches.open(STATIC_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        const networkPromise = fetch(request)
          .then((response) => {
            if (response && response.status === 200) {
              cache.put(request, response.clone()).catch(() => undefined);
            }
            return response;
          })
          .catch(() => cached);
        return cached || networkPromise;
      })
    );
  }
});
