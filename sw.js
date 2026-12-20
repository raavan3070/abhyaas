const CACHE_NAME = "abhyaas-universal-v7";
const ASSETS = ["./", "./index.html", "./manifest.json", "./abhyaas-logo.svg", "./css/style.css", "./js/storage.js", "./js/settings.js", "./js/quiz.js", "./js/providers.js", "./js/app.js", "./icon-192.png", "./icon-512.png"];
self.addEventListener("install", event => event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(ASSETS)).then(() => self.skipWaiting())));
self.addEventListener("activate", event => event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key)))).then(() => self.clients.claim())));
self.addEventListener("fetch", event => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url); if (url.origin !== self.location.origin) return;
  event.respondWith(caches.match(event.request).then(cached => cached || fetch(event.request).catch(() => event.request.mode === "navigate" ? caches.match("./index.html") : Response.error())));
});
