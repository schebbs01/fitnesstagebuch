import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { sicherungsStand, kalendertag } from "../js/anzeige.js";
import { APP_VERSION, kontoErlaubt } from "../js/version.js";

test("Etappe A: Schreiben nur im Testkonto", () => {
  assert.equal(kontoErlaubt("test2@fitness.test"), true);
  assert.equal(kontoErlaubt("jemand@example.com"), false);
  assert.equal(kontoErlaubt(undefined), false);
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
});
