const CACHE_NAME = "cosori-tower-pro-v5";
const STATIC_SHELL = [
  "./manifest.json",
  "./css/styles.css",
  "./js/app.js",
  "./js/cheatsheet.js",
  "./js/scaling.js",
  "./js/timer.js",
  "./js/wakelock.js",
  "./icons/icon-192.png",
  "./icons/icon-512.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await cache.addAll(STATIC_SHELL);
      // V lokálním režimu předkešujeme i index.html a recipes_cs.json, pokud vrátí 200 OK
      for (const optUrl of ["./", "./index.html", "./data/recipes_cs.json"]) {
        try {
          const resp = await fetch(optUrl, { credentials: "same-origin" });
          if (resp && resp.ok) {
            await cache.put(optUrl, resp);
          }
        } catch (_err) {
          // Ignorovat při instalaci za PHP bránou
        }
      }
    })
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Odhlášení z PHP brány (?logout) vymaže offline cache na sdíleném zařízení
  if (url.searchParams.has("logout")) {
    event.respondWith(
      caches.delete(CACHE_NAME).then(() => fetch(request))
    );
    return;
  }

  const isGateImage =
    url.pathname.endsWith("gate_asset.php") && url.searchParams.get("dir") === "images";
  const isDirectImage =
    url.pathname.includes("/images/") && url.pathname.endsWith(".webp");

  // WebP obrázky: Cache-First (ukládáme pouze 200 OK odpovědi)
  if (isGateImage || isDirectImage) {
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        try {
          const networkResp = await fetch(request);
          if (networkResp && networkResp.status === 200) {
            cache.put(request, networkResp.clone());
          }
          return networkResp;
        } catch (_err) {
          return cached || new Response("", { status: 404 });
        }
      })
    );
    return;
  }

  const isGateJson =
    url.pathname.endsWith("gate_asset.php") && url.searchParams.get("file") === "recipes_cs.json";
  const isDirectJson = url.pathname.endsWith("recipes_cs.json");

  // JSON receptů: Network-First s offline fallbackem
  if (isGateJson || isDirectJson) {
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        try {
          const networkResp = await fetch(request);
          if (networkResp && networkResp.status === 200) {
            cache.put(request, networkResp.clone());
          }
          return networkResp;
        } catch (_err) {
          const cached = await cache.match(request);
          return cached || new Response("[]", { headers: { "Content-Type": "application/json" } });
        }
      })
    );
    return;
  }

  // Navigační požadavky (HTML / index.php): Network-First, aby PHP brána mohla vždy ověřit přihlášení, s offline fallbackem
  if (request.mode === "navigate") {
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        try {
          const networkResp = await fetch(request);
          if (networkResp && networkResp.status === 200) {
            cache.put(request, networkResp.clone());
          }
          return networkResp;
        } catch (_err) {
          const cached = (await cache.match(request)) || (await cache.match("./"));
          return cached || new Response("Offline", { status: 503 });
        }
      })
    );
    return;
  }

  // Ostatní statické soubory aplikace (CSS, JS, ikony): Stale-While-Revalidate
  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(request);
      const fetchPromise = fetch(request)
        .then((networkResp) => {
          if (networkResp && networkResp.status === 200) {
            cache.put(request, networkResp.clone());
          }
          return networkResp;
        })
        .catch(() => cached);
      return cached || fetchPromise;
    })
  );
});
