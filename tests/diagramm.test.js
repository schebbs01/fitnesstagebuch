import { test } from "node:test";
import assert from "node:assert/strict";
import * as di from "../js/diagramm.js";
import { summentabelle } from "../js/auswertung.js";

const HEUTE = "2026-12-22"; // Dienstag
const d = (werte, extra = {}) => ({ werte, aufwaermsatz: false, abgehakt_am: "x", ...extra });
const e = (datum, durchgaenge, { je_seite = false, ...extra } = {}) => ({ id: datum, status: "fertig", datum, bloecke: [{ uebungen: [{ uebung_id: "u", je_seite, durchgaenge }] }], ...extra });
const u = (...messgroessen) => ({ id: "u", messgroessen });
const monat = di.abschnitte("monat", HEUTE);
const eins = (dias, g) => dias.find((x) => x.groesse === g);

test("Zeiträume: Zahl der Balken, lückenlos, der letzte endet heute", () => {
  for (const [art, n, von] of [["woche", 7, "2026-12-16"], ["monat", 31, "2026-11-22"], ["halbjahr", 26, "2026-06-29"], ["jahr", 12, "2026-01-01"]]) {
    const jetzt = di.abschnitte(art, HEUTE), davor = di.abschnitte(art, HEUTE, 1);
    assert.equal(jetzt.length, n, art);
    assert.equal(jetzt[0].von, von, art);
    assert.equal(jetzt.at(-1).bis, HEUTE, art);
    const alle = [...davor, ...jetzt];
    for (let i = 1; i < alle.length; i++) assert.equal(alle[i].von, di.plusTage(alle[i - 1].bis, 1), `${art} ${i}`);
  }
});

test("Jahr über den Schalttag und den Jahreswechsel", () => {
  const j = di.abschnitte("jahr", "2024-02-29");
  assert.deepEqual([j[0].von, j.at(-1).bis, j.at(-2).bis], ["2023-03-01", "2024-02-29", "2024-01-31"]);
});

test("Beschriftungen", () => {
  assert.equal(di.spanneText("2026-11-22", "2026-12-22"), "22. Nov. – 22. Dez. 2026");
  assert.equal(di.spanneText("2026-12-14", "2026-12-20"), "14. – 20. Dez. 2026");
  assert.equal(di.spanneText("2025-12-29", "2026-01-04"), "29. Dez. 2025 – 4. Jan. 2026");
  assert.equal(di.spanneText(HEUTE, HEUTE), "Di, 22. Dez. 2026");
  assert.deepEqual(di.abschnitte("woche", HEUTE).map((s) => s.achse), ["Mi", "Do", "Fr", "Sa", "So", "Mo", "Di"]);
  assert.deepEqual(monat.map((s) => s.achse).filter(Boolean), ["24.11.", "1.12.", "8.12.", "15.12.", "22.12."]);
});

test("Je Messgröße ein Diagramm, Tempo nur bei Distanz und Dauer", () => {
  const g = (...m) => di.diagramme(u(...m), [], monat).map((x) => x.groesse);
  assert.deepEqual(g("wiederholungen"), ["wiederholungen"]);
  assert.deepEqual(g("gewicht_kg", "wiederholungen", "dauer_s"), ["wiederholungen", "gewicht_kg", "dauer_s"]);
  assert.deepEqual(g("dauer_s", "distanz_m"), ["distanz_m", "dauer_s", "tempo"]);
});

test("Wiederholungen: Summe je Tag, ohne Aufwärmsatz, offen und laufend, je Seite doppelt", () => {
  const w = (n, x) => d({ wiederholungen: n }, x);
  const [x] = di.diagramme(u("wiederholungen"), [
    e(HEUTE, [...Array(10).fill(w(10)), w(25)]), e(HEUTE, [w(5)], { je_seite: true }), e("2026-12-21", [w(8), w(99, { aufwaermsatz: true }), w(99, { abgehakt_am: null })]),
    e("2026-12-20", [w(99)], { status: "laufend" }), e("2026-11-21", [w(99)]), e("2026-12-23", [w(99)])], monat);
  assert.deepEqual(x.werte.slice(-3), [null, 8, 135]);
  assert.equal(x.gesamt, 143);
  assert.equal(x.text(1240), "1.240 Wdh");
});

test("Gewicht: Höchstwert statt Summe, Tage ohne Gewicht bleiben leer", () => {
  const x = eins(di.diagramme(u("gewicht_kg", "wiederholungen"), [
    e("2026-12-20", [d({ gewicht_kg: 16, wiederholungen: 8 }), d({ gewicht_kg: 24, wiederholungen: 5 })]), e("2026-12-21", [d({ wiederholungen: 5 })]), e(HEUTE, [d({ gewicht_kg: 20, wiederholungen: 5 })])], monat), "gewicht_kg");
  assert.deepEqual(x.werte.slice(-3), [24, null, 20]);
  assert.equal(x.gesamt, 24);
});

test("Lauf: Tempo über alle Strecken, nicht als Mittel der Tage; Lauf ohne Zeit zählt nicht ins Tempo", () => {
  const dias = di.diagramme(u("distanz_m", "dauer_s"), [e("2026-12-20", [d({ distanz_m: 10000, dauer_s: 3600 })]), e("2026-12-21", [d({ distanz_m: 5000 })]), e(HEUTE, [d({ distanz_m: 2000, dauer_s: 600 })])], monat);
  assert.equal(eins(dias, "distanz_m").gesamt, 17000);
  assert.deepEqual(eins(dias, "tempo").werte.slice(-3), [360, null, 300]);
  assert.equal(eins(dias, "tempo").text(eins(dias, "tempo").gesamt), "5:50 min/km");
  assert.equal(eins(dias, "tempo").umgekehrt, true);
});

test("6 Monate und Jahr zählen in Wochen und Monaten zusammen", () => {
  const es = ["2026-12-14", "2026-12-20", "2026-12-21"].map((t) => e(t, [d({ wiederholungen: 10 })]));
  const w = (art) => di.diagramme(u("wiederholungen"), es, di.abschnitte(art, HEUTE))[0].werte;
  assert.deepEqual(w("halbjahr").slice(-2), [20, 10]);
  assert.deepEqual(w("jahr").slice(-2), [null, 30]);
});

test("Achsen: runde Marken, Balken ab null, Linien nah am Wert, jeder Wert liegt darin", () => {
  const m = (g, ...w) => di.achse(g, w).marken.map((x) => x.text);
  assert.deepEqual(m("wiederholungen", 135), ["0", "100", "200"]);
  assert.deepEqual(m("wiederholungen", 3), ["0", "2", "4"]);
  assert.deepEqual(m("distanz_m", 9800), ["0", "5 km", "10 km"]);
  assert.deepEqual(m("distanz_m", 400), ["0", "200 m", "400 m"]);
  assert.deepEqual(m("dauer_s", 3000), ["0", "30 min", "1 h"]);
  assert.deepEqual(m("dauer_s", 45), ["0", "30 s", "1 min"]);
  assert.deepEqual(m("gewicht_kg", 55, 60), ["50 kg", "60 kg", "70 kg"]);
  assert.equal(di.achse("tempo", []), null);
  for (const g of ["wiederholungen", "gewicht_kg", "distanz_m", "dauer_s", "tempo"]) for (const w of [[1], [0.5, 2.5], [7, 390], [299, 301], [12345], [500000, 2], [3000000]]) {
    const a = di.achse(g, w);
    assert.ok(a.min >= 0 && a.min <= Math.min(...w) && a.max >= Math.max(...w), `${g} ${w}`);
  }
});

test("Zeitraum beim Öffnen: der kürzeste ab Monat, in dem etwas liegt", () => {
  const a = (...tage) => di.anfangsZeitraum(u("wiederholungen"), tage.map((t) => e(t, [d({ wiederholungen: 1 })])), HEUTE);
  assert.deepEqual([a(), a("2026-12-01"), a("2026-09-01"), a("2026-02-01"), a("2021-02-01")], ["monat", "monat", "halbjahr", "jahr", "jahr"]);
});

test("Trainingsdauer: ein Balken je Tag oder Monat, nur fertige Einträge, Summe wie in der Auswertung", () => {
  const es = [["2026-12-01", 1800], ["2026-12-01", 600], ["2026-12-31", 3600], ["2026-11-30", 900], ["2027-01-01", 999]].map(([datum, dauer_s]) => ({ status: "fertig", datum, dauer_s, bloecke: [] }));
  es.push({ status: "laufend", datum: "2026-12-02", dauer_s: 500 }, { status: "fertig", datum: "2026-12-03", bloecke: [] });
  const m = di.trainingsdauerDiagramm(es, "2026-12");
  assert.equal(m.spalten.length, 31);
  assert.deepEqual([m.diagramm.werte[0], m.diagramm.werte[1], m.diagramm.werte[2], m.diagramm.werte[30], m.diagramm.gesamt], [2400, null, null, 3600, 6000]);
  assert.equal(m.diagramm.text(m.diagramm.gesamt), "1:40 Std.");
  assert.deepEqual(m.spalten.filter((s) => s.achse).map((s) => s.achse), ["1.", "8.", "15.", "22.", "29."]);
  const j = di.trainingsdauerDiagramm(es, "2026");
  for (const z of ["2026-11", "2026-12", "2026"]) assert.equal(di.trainingsdauerDiagramm(es, z).diagramm.gesamt, summentabelle({ eintraege: es, uebungen: [], trainingsarten: [] }, z).dauer_s, z);
  assert.deepEqual([j.spalten.length, j.diagramm.werte[10], j.diagramm.werte[11], j.diagramm.gesamt], [12, 900, 6000, 6900]);
  assert.equal(j.spalten[1].bis, "2026-02-28");
  assert.equal(di.trainingsdauerDiagramm([], "2028-02").spalten.length, 29);
  assert.equal(di.trainingsdauerDiagramm([], "2028-02").diagramm.gesamt, null);
});
