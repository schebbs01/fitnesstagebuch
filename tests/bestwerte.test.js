import { test } from "node:test";
import assert from "node:assert/strict";
import * as bw from "../js/bestwerte.js";

const d = (werte, extra = {}) => ({ id: "d", werte, aufwaermsatz: false, abgehakt_am: "2026-12-01T10:00:00Z", ...extra });
const x = (uebung_id, durchgaenge, je_seite = false) => ({ id: "x", uebung_id, je_seite, durchgaenge });
const e = (datum, uebungen, extra = {}) => ({ id: datum, art: "workout", status: "fertig", datum, bloecke: [{ id: "b", format: "klassisch", uebungen }], ...extra });
const u = (id, messgroessen, extra = {}) => ({ id, name: id, messgroessen, ...extra });
const push = u("push", ["wiederholungen"]), squat = u("squat", ["gewicht_kg", "wiederholungen"]), lauf = u("lauf", ["distanz_m", "dauer_s"]), plank = u("plank", ["dauer_s"]);
const wdh = (n, extra) => d({ wiederholungen: n }, extra);
const texte = (uebung, es) => bw.bestwerte(uebung, es).map((b) => { const t = bw.bestwertText(b); return `${t.name}: ${t.wert} am ${b.datum}`; });

test("Grease the Groove: 10 × 10 und 1 × 25 ergibt 25 als Bestwert, nicht 125", () => {
  const saetze = [...Array(6).fill(0).map(() => wdh(10)), wdh(25), ...Array(4).fill(0).map(() => wdh(10))];
  const es = [e("2026-12-01", [x("push", [wdh(20)])]), e("2026-12-02", [x("push", saetze)], { art: "gtg" })];
  assert.deepEqual(texte(push, es), ["Meiste Wiederholungen: 25 Wdh am 2026-12-02"]);
  const [neu] = bw.verlaufJeUebung(push, es);
  assert.equal(neu.text, "6 × 10 Wdh, 25 Wdh, 4 × 10 Wdh");
  assert.equal(neu.summe, 125);
  assert.equal(neu.bestwert, true);
});

test("Ein Schnelleintrag gilt als ein Satz", () => {
  assert.deepEqual(texte(push, [e("2026-12-01", [x("push", [wdh(20)])]), e("2026-12-02", [x("push", [wdh(50)])], { art: "schnelleintrag" })]), ["Meiste Wiederholungen: 50 Wdh am 2026-12-02"]);
});

test("Aufwärmsätze, offene Sätze, angefangene Runden, leere Runden und laufende Workouts zählen nicht", () => {
  const es = [e("2026-12-01", [x("push", [wdh(10), wdh(30, { aufwaermsatz: true }), wdh(40, { abgehakt_am: null }), wdh(50, { teilrunde: true, runde: 2 }), d({})])]),
    e("2026-12-02", [x("push", [wdh(99)])], { status: "laufend" })];
  assert.deepEqual(texte(push, es), ["Meiste Wiederholungen: 10 Wdh am 2026-12-01"]);
  assert.deepEqual(bw.bestwerte(push, []), []);
  assert.deepEqual(bw.verlaufJeUebung(push, es).map((z) => z.text), ["10 Wdh, 50 Wdh (angefangene Runde), ohne Wert"]);
});

test("Gewicht: Höchstgewicht und je Gewicht die meisten Wiederholungen, schwerstes zuerst, zuerst erreicht gilt", () => {
  const s = (kg, n) => d({ gewicht_kg: kg, wiederholungen: n });
  const es = [e("2026-12-03", [x("squat", [s(24, 8), s(16, 12)])]), e("2026-12-01", [x("squat", [s(24, 8), s(16, 10), wdh(30)])])];
  assert.deepEqual(texte(squat, es), ["Höchstgewicht: 24 kg am 2026-12-01", "Mit 24 kg: 8 Wdh am 2026-12-01", "Mit 16 kg: 12 Wdh am 2026-12-03", "Ohne Gewicht: 30 Wdh am 2026-12-01"]);
});

test("Lauf: weiteste Strecke, Tempo erst ab 1 km, längste Dauer; Plank nur Dauer", () => {
  const l = (m, s) => d({ distanz_m: m, dauer_s: s });
  const es = [e("2026-12-01", [x("lauf", [l(5000, 2000)])]), e("2026-12-02", [x("lauf", [l(999, 200)])]), e("2026-12-03", [x("lauf", [l(1000, 300)])]), e("2026-12-04", [x("lauf", [d({ distanz_m: 8000 })])])];
  assert.deepEqual(texte(lauf, es), ["Weiteste Strecke: 8 km am 2026-12-04", "Schnellstes Tempo: 5:00 min/km am 2026-12-03", "Längste Dauer: 33:20 am 2026-12-01"]);
  assert.deepEqual(texte(plank, [e("2026-12-01", [x("plank", [d({ dauer_s: 45 }), d({ dauer_s: 60 })])])]), ["Längste Dauer: 1:00 am 2026-12-01"]);
  assert.equal(bw.verlaufJeUebung(lauf, es).at(-1).tempo, "6:40");
});

test("Je Seite: Vergleich über beide Seiten, gezeigt wird der eingetragene Wert", () => {
  const es = [e("2026-12-01", [x("push", [wdh(15)])]), e("2026-12-02", [x("push", [wdh(10)], true)])];
  assert.deepEqual(texte(push, es), ["Meiste Wiederholungen: 10 Wdh je Seite am 2026-12-02"]);
});

test("Abgewählte Messgrößen erscheinen nicht", () => {
  assert.deepEqual(texte(push, [e("2026-12-01", [x("push", [d({ wiederholungen: 5, gewicht_kg: 20 })])])]), ["Meiste Wiederholungen: 5 Wdh am 2026-12-01"]);
});

const alle = [push, squat, lauf, plank];
const melde = (neu, vorher) => bw.meldungText(bw.neueBestwerte(neu, vorher, alle), (id) => id);

test("Meldung: nur bei echter Steigerung, nicht beim ersten Mal und nicht bei Gleichstand", () => {
  const alt = e("2026-12-01", [x("push", [wdh(20)])]);
  assert.equal(melde(e("2026-12-02", [x("push", [wdh(25)])]), [alt]), "Neuer Bestwert: push 25 Wdh (bisher 20 Wdh)");
  assert.equal(melde(e("2026-12-02", [x("push", [wdh(20)])]), [alt]), "");
  assert.equal(melde(e("2026-12-02", [x("push", [wdh(25)])]), []), "");
  // Schon im Bestand (Spiegelung war schneller): der eigene laufende Stand zählt nicht als bisher.
  assert.equal(melde(e("2026-12-02", [x("push", [wdh(25)])]), [alt, e("2026-12-02", [x("push", [wdh(25)])], { status: "laufend" })]), "Neuer Bestwert: push 25 Wdh (bisher 20 Wdh)");
});

test("Meldung bei Grease the Groove: jeder Bestwert einmal, am ersten Tag einer Übung keiner", () => {
  const alt = e("2026-12-01", [x("push", [wdh(20)])]), tag = (...n) => e("2026-12-02", [x("push", n.map((m) => wdh(m)))], { art: "gtg" });
  assert.equal(melde(tag(10, 25), [alt, tag(10)]), "Neuer Bestwert: push 25 Wdh (bisher 20 Wdh)");
  assert.equal(melde(tag(10, 25, 10), [alt, tag(10, 25)]), "");
  assert.equal(melde(tag(10, 12), [tag(10)]), "");
});

test("Meldung bei Gewicht: neues Höchstgewicht einmal, mehr Wiederholungen mit bekanntem Gewicht", () => {
  const s = (kg, n) => d({ gewicht_kg: kg, wiederholungen: n }), alt = e("2026-12-01", [x("squat", [s(24, 8)])]);
  assert.equal(melde(e("2026-12-02", [x("squat", [s(28, 5)])]), [alt]), "Neuer Bestwert: squat 28 kg (bisher 24 kg)");
  assert.equal(melde(e("2026-12-02", [x("squat", [s(24, 10)])]), [alt]), "Neuer Bestwert: squat mit 24 kg: 10 Wdh (bisher 8 Wdh)");
  assert.equal(melde(e("2026-12-02", [x("squat", [s(16, 20)])]), [alt]), "");
});

test("Meldung bei Läufen: langsamer ist kein Bestwert, Vergleich so genau wie die Anzeige", () => {
  const l = (m, s) => e("2026-12-02", [x("lauf", [d({ distanz_m: m, dauer_s: s })])]), alt = e("2026-12-01", [x("lauf", [d({ distanz_m: 5010, dauer_s: 2100 })])]);
  assert.equal(melde(l(5010, 2300), [alt]), "");
  assert.equal(melde(l(5014, 2101), [alt]), "");
  assert.equal(melde(l(6000, 2400), [alt]), "Neue Bestwerte: lauf 6 km (bisher 5,01 km), lauf 6:40 min/km (bisher 6:59 min/km)");
});

test("Meldung nennt höchstens drei Bestwerte", () => {
  const s = (f) => [x("push", [wdh(10 * f)]), x("squat", [d({ gewicht_kg: 10 * f, wiederholungen: 5 })]), x("lauf", [d({ distanz_m: 2000 * f, dauer_s: 600 })]), x("plank", [d({ dauer_s: 30 * f })])];
  assert.match(melde(e("2026-12-02", s(2)), [e("2026-12-01", s(1))]), /^Neue Bestwerte: push .*, squat .*, lauf .* und 2 weitere$/);
});
