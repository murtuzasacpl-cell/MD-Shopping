// Keeps the app working offline, and takes in text shared from other apps.
// Other apps on the same github.io address have their own caches: touch only those named "shopping-list-".
const CACHE = "shopping-list-v1", SHARED = "shopping-list-shared";
const FILES = ["./", "./manifest.json", "./icon-192.png", "./icon-512.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("shopping-list-") && k !== CACHE && k !== SHARED).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url), root = new URL("./", self.registration.scope);
  if (url.origin !== location.origin) return;
  if (e.request.method === "POST" && url.pathname === root.pathname + "share") {
    e.respondWith((async () => {
      const f = await e.request.formData(), text = String(f.get("text") || f.get("title") || f.get("url") || "");
      await (await caches.open(SHARED)).put("./shared-text", new Response(text));
      return Response.redirect(root.href + "?shared=1", 303);
    })());
    return;
  }
  if (e.request.method !== "GET") return;
  // the newest version when online, the saved one when offline or slow
  e.respondWith((async () => {
    const cache = await caches.open(CACHE), key = e.request.mode === "navigate" ? "./" : e.request;
    const net = fetch(e.request, { cache: "no-cache" }).then(async r => { if (r.ok) await cache.put(key, r.clone()); return r; });
    net.catch(() => {});
    const saved = await cache.match(key);
    if (!saved) return net;
    return Promise.race([net.then(r => (r.ok ? r : saved)).catch(() => saved), new Promise(r => setTimeout(() => r(saved), 2500))]);
  })());
});
