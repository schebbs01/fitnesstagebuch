import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { sicherungsStand, kalendertag } from "../js/anzeige.js";
import { APP_VERSION, kontoErlaubt } from "../js/version.js";

test("Ab Fassung 0.8.0: Schreiben in jedem angemeldeten Konto, auch im Testkonto", () => {
  assert.equal(kontoErlaubt("test2@fitness.test"), true);
  assert.equal(kontoErlaubt("jemand@example.com"), true);
});

const T0 = Date.parse("2026-11-27T12:00:00Z");

test("Sicherungszeile: alles gesichert", () => {
  assert.deepEqual(sicherungsStand({}), { text: "Alles gesichert", stufe: "ok" });
});

test("Sicherungszeile: offene Einträge ohne Netz", () => {
  assert.deepEqual(sicherungsStand({ offeneEintraege: 3, offen: true, online: false, offenSeit: T0, jetzt: T0 }), {
    text: "3 Einträge noch nicht gesichert · kein Netz", stufe: "offen",
  });
  assert.equal(sicherungsStand({ offeneEintraege: 1, offen: true }).text, "1 Eintrag noch nicht gesichert");
});

test("Sicherungszeile: andere Änderungen und Löschungen", () => {
  assert.equal(sicherungsStand({ offeneEintraege: 1, offeneSonstige: 1, offen: true }).text, "2 Änderungen noch nicht gesichert");
  assert.equal(sicherungsStand({ offen: true }).text, "Änderungen noch nicht gesichert");
});

test("Sicherungszeile: deutlich erst nach 24 Stunden", () => {
  const knapp = sicherungsStand({ offeneEintraege: 1, offen: true, offenSeit: T0, jetzt: T0 + 23 * 3600e3 });
  assert.equal(knapp.stufe, "offen");
  const lange = sicherungsStand({ offeneEintraege: 1, offen: true, offenSeit: T0, jetzt: T0 + 25 * 3600e3 });
  assert.equal(lange.stufe, "warnung");
  assert.match(lange.text, /seit über 24 Stunden/);
});

test("Sicherungszeile: fehlender dauerhafter Speicher warnt nur, wenn etwas offen ist", () => {
  assert.equal(sicherungsStand({ dauerhaft: false }).stufe, "ok");
  const w = sicherungsStand({ offeneEintraege: 2, offen: true, dauerhaft: false });
  assert.equal(w.stufe, "warnung");
  assert.match(w.text, /Speicher nicht dauerhaft/);
});

test("Kalendertag in Ortszeit", () => {
  assert.equal(kalendertag(new Date(2026, 0, 5, 23, 59)), "2026-01-05");
});

test("Versionsnummer in App und Service Worker stimmen überein", () => {
  const sw = readFileSync(new URL("../sw.js", import.meta.url), "utf8");
  const m = sw.match(/const VERSION = "([^"]+)"/);
  assert.ok(m, "VERSION in sw.js nicht gefunden");
  assert.equal(m[1], APP_VERSION);
});

test("Service Worker hält alle eigenen Dateien der App vor", () => {
  const sw = readFileSync(new URL("../sw.js", import.meta.url), "utf8");
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const module = readdirSync(new URL("../js/", import.meta.url)).filter((f) => f.endsWith(".js")).map((f) => "./js/" + f);
  for (const datei of ["./index.html", "./styles.css", ...module])
    assert.ok(sw.includes(`"${datei}"`), `${datei} fehlt im Service Worker`);
  assert.ok(html.includes('src="js/app.js"'));
  // Bilder, die als „data:“ im Stil selbst stecken, sind keine Dateien.
  // Ein falscher Pfad in DATEIEN ließe das ganze Update scheitern, eine fehlende Schrift fiele erst offline auf.
  const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  const ausCss = [...css.matchAll(/url\("(?!data:)([^"]+)"\)/g)].map((m) => "./" + m[1]);
  assert.ok(ausCss.length > 0);
  for (const datei of ausCss) assert.ok(sw.includes(`"${datei}"`), `${datei} fehlt im Service Worker`);
  for (const [, datei] of sw.matchAll(/"(\.\/[^"]+)"/g)) assert.ok(existsSync(new URL("../" + datei, import.meta.url)), `${datei} gibt es nicht`);
});

test("App-Symbol: jede angegebene Datei gibt es, und sie liegt im Service Worker", () => {
  const lies = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8");
  const sw = lies("sw.js");
  const dateien = [lies("index.html").match(/rel="apple-touch-icon"[^>]*href="([^"]+)"/)[1], ...JSON.parse(lies("manifest.webmanifest")).icons.map((i) => i.src)];
  assert.equal(dateien.length, 3);
  for (const datei of dateien) {
    assert.ok(existsSync(new URL("../" + datei, import.meta.url)), `${datei} gibt es nicht`);
    assert.ok(sw.includes(`"./${datei}"`), `${datei} fehlt im Service Worker`);
  }
});
