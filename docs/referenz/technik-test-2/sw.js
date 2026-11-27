// Service Worker: hält die App offline verfügbar, auch die Firebase-Bausteine.
const CACHE = "ft-test2-v1";
const FB = "https://www.gstatic.com/firebasejs/10.12.2/";
const DATEIEN = ["./", "./index.html", "./manifest.webmanifest",
  "./icon-192.png", "./icon-512.png", "./apple-touch-icon.png",
  FB + "firebase-app.js", FB + "firebase-auth.js", FB + "firebase-firestore.js"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(DATEIEN)));
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) =>
    Promise.all(keys.filter((k) => k.startsWith("ft-test2-") && k !== CACHE).map((k) => caches.delete(k)))));
  self.clients.claim();
});

// Nur eigene Dateien und die Firebase-Bausteine aus dem Zwischenspeicher.
// Anmeldung und Datenbank laufen immer direkt übers Netz (Firebase puffert selbst).
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  const eigene = url.origin === self.location.origin && url.pathname.startsWith(new URL(self.registration.scope).pathname);
  if (!eigene && !e.request.url.startsWith(FB)) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((t) => t || fetch(e.request)));
});
