// Service Worker: hält die App offline verfügbar, auch die Firebase-Bausteine (wie Technik-Test 2).
// VERSION muss mit js/version.js übereinstimmen. Eine neue Versionsnummer erzeugt einen neuen
// Zwischenspeicher, sonst käme ein Update nie auf dem iPhone an.
const VERSION = "0.19.0";
const CACHE = "ft-" + VERSION;
const FB = "https://www.gstatic.com/firebasejs/10.12.2/";
const DATEIEN = [
  "./", "./index.html", "./styles.css", "./manifest.webmanifest",
  "./icon-192.png", "./icon-512.png", "./apple-touch-icon.png",
  "./js/app.js", "./js/speicher.js", "./js/schema.js", "./js/sicherung.js", "./js/anzeige.js", "./js/version.js", "./js/stamm.js", "./js/eintrag.js", "./js/verlauf.js", "./js/neustart.js", "./js/workout.js", "./js/vorlage.js", "./js/auswertung.js", "./js/format.js", "./js/bestwerte.js", "./js/garmin.js", "./js/diagramm.js",
  FB + "firebase-app.js", FB + "firebase-auth.js", FB + "firebase-firestore.js",
];
const SCHRIFTEN = "ft-schriften";

self.addEventListener("install", (e) => {
  // cache: "reload" holt jede Datei frisch vom Server, nicht aus dem Browser-Zwischenspeicher.
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(DATEIEN.map((u) => new Request(u, { cache: "reload" })))));
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) =>
    Promise.all(keys.filter((k) => k.startsWith("ft-") && k !== CACHE && k !== SCHRIFTEN).map((k) => caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  // Schriften von Google: beim ersten Laden merken, danach auch offline.
  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    e.respondWith(caches.open(SCHRIFTEN).then(async (c) => {
      const t = await c.match(e.request);
      if (t) return t;
      const r = await fetch(e.request);
      if (r.ok || r.type === "opaque") c.put(e.request, r.clone());
      return r;
    }));
    return;
  }
  // Eigene Dateien und Firebase-Bausteine aus dem Zwischenspeicher.
  // Anmeldung und Datenbank laufen immer direkt übers Netz (Firebase puffert selbst).
  const eigene = url.origin === self.location.origin && url.pathname.startsWith(new URL(self.registration.scope).pathname);
  if (!eigene && !e.request.url.startsWith(FB)) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((t) => t || fetch(e.request)));
});
