/* Paradise Spices — Service Worker v2
 * Strategy: Network-first with runtime cache fallback.
 * Pre-caches only stable shell URLs (no hashed bundle filenames).
 */

const CACHE = "spice-ops-v2";

const SHELL = ["/", "/signin", "/manifest.json", "/favicon.svg"];

// ── Install: pre-cache app shell ──────────────────────────────────────────────
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(SHELL).catch(() => {}))
  );
  self.skipWaiting();
});

// ── Activate: remove old caches ───────────────────────────────────────────────
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// ── Fetch: network-first, cache on success, serve cache when offline ──────────
self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Only handle GET requests from same origin; skip API calls (always live)
  if (request.method !== "GET") return;
  if (url.pathname.startsWith("/api/")) return;
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response && response.status === 200) {
          const clone = response.clone();
          caches.open(CACHE).then((c) => c.put(request, clone));
        }
        return response;
      })
      .catch(() =>
        caches.match(request).then((cached) => {
          if (cached) return cached;
          // For page navigations, fall back to root so React Router takes over
          if (request.mode === "navigate") return caches.match("/");
          return new Response("Offline", { status: 503, headers: { "Content-Type": "text/plain" } });
        })
      )
  );
});
