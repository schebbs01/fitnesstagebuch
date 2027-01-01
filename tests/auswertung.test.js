import { test } from "node:test";
import assert from "node:assert/strict";
import * as a from "../js/auswertung.js";

const d = (werte, extra = {}) => ({ id: "d", werte, aufwaermsatz: false, abgehakt_am: "2026-12-01T10:00:00Z", ...extra });
const x = (uebung_id, durchgaenge, je_seite = false) => ({ id: "x", uebung_id, je_seite, durchgaenge });
const e = (datum, uebungen, extra = {}) => ({ id: datum, art: "workout", status: "fertig", datum, bloecke: [{ id: "b", format: "klassisch", uebungen }], ...extra });
const u = (id, trainingsart_id, name, messgroessen, extra = {}) => ({ id, trainingsart_id, name, messgroessen, archiviert: false, ...extra });
const STAMM = {
  trainingsarten: [{ id: "kraft", name: "Krafttraining" }, { id: "lauf", name: "Laufen", eigenstaendig: true, auf_startseite: true }, { id: "ruhe", name: "Yoga" }],
  uebungen: [
    u("push", "kraft", "Push-up", ["wiederholungen"]), u("getup", "kraft", "Get-up", ["gewicht_kg", "wiederholungen"], { je_seite: true }),
    u("plank", "kraft", "Plank", ["dauer_s"]), u("alt", "kraft", "Curl", ["gewicht_kg", "wiederholungen"], { archiviert: true }),
    u("lauf1", "lauf", "Laufen", ["distanz_m", "dauer_s"]),
  ],
};
const mit = (...eintraege) => ({ ...STAMM, eintraege });

test("Woche von Montag bis Sonntag, auch über den Jahreswechsel und die Zeitumstellung", () => {
  assert.deepEqual(a.wocheVon("2026-12-22"), { von: "2026-12-21", bis: "2026-12-27" });
  assert.deepEqual(a.wocheVon("2026-12-27"), { von: "2026-12-21", bis: "2026-12-27" });
  assert.deepEqual(a.wocheVon("2026-12-21"), { von: "2026-12-21", bis: "2026-12-27" });
  assert.deepEqual(a.wocheVon("2027-01-01"), { von: "2026-12-28", bis: "2027-01-03" });
  assert.deepEqual(a.wocheVon("2027-03-28"), { von: "2027-03-22", bis: "2027-03-28" });
});

test("Wochenüberblick: jeder fertige Eintrag zählt 1, Trainingsdauer aus dem Eintrag, Distanz der Startseiten-Trainingsart", () => {
  const w = a.wochenueberblick(mit(
    e("2026-12-20", [x("lauf1", [d({ distanz_m: 9000 })])], { dauer_s: 9999 }),
    e("2026-12-21", [x("lauf1", [d({ distanz_m: 5000, dauer_s: 1800 })])], { dauer_s: 1800, art: "schnelleintrag" }),
    e("2026-12-22", [x("push", [d({ wiederholungen: 10 })])], { art: "gtg" }),
    e("2026-12-27", [x("lauf1", [d({ distanz_m: 1200 }), d({ distanz_m: 500 }, { aufwaermsatz: true })])], { dauer_s: 600 }),
    e("2026-12-22", [x("lauf1", [d({ distanz_m: 7000 })])], { status: "laufend", dauer_s: 500 }),
  ), "2026-12-22");
  assert.deepEqual(w, { von: "2026-12-21", bis: "2026-12-27", anzahl: 3, dauer_s: 2400, kachel: { name: "Laufen", art: "distanz_m", wert: 6200 } });
  const ohne = { ...mit(), trainingsarten: [{ id: "kraft", name: "Kraft" }] };
  assert.equal(a.wochenueberblick(ohne, "2026-12-22").kachel, null);
  const alle = mit();
  alle.uebungen = alle.uebungen.map((u) => ({ ...u, archiviert: true }));
  assert.equal(a.wochenueberblick(alle, "2026-12-22").kachel, null); // Trainingsart ausgeblendet: keine Kachel
});

test("Kachel mit Dauer oder Einträgen: nur gezählte Sätze der Trainingsart, je Eintrag 1", () => {
  const b = mit(
    e("2026-12-21", [x("push", [d({ wiederholungen: 5 })]), x("plank", [d({ dauer_s: 60 }), d({ dauer_s: 30 }, { aufwaermsatz: true })]), x("lauf1", [d({ distanz_m: 1000, dauer_s: 300 })])], { dauer_s: 3600 }),
    e("2026-12-22", [x("push", [d({ wiederholungen: 5 }, { abgehakt_am: null })])]),
    e("2026-12-23", [x("push", [d({ wiederholungen: 5 })])], { art: "gtg" }),
  );
  const kachel = (startseite_wert) => a.wochenueberblick({ ...b, trainingsarten: [{ id: "kraft", name: "Kraft", auf_startseite: true, startseite_wert }] }, "2026-12-22").kachel;
  assert.deepEqual(kachel("eintraege"), { name: "Kraft", art: "eintraege", wert: 2 });
  assert.deepEqual(kachel("dauer_s"), { name: "Kraft", art: "dauer_s", wert: 60 });
});

test("Summentabelle: je Seite doppelt, ohne Aufwärmsätze und offene Sätze, Höchstgewicht nur je Übung", () => {
  const t = a.summentabelle(mit(
    e("2026-12-01", [x("getup", [d({ gewicht_kg: 32, wiederholungen: 5 }, { aufwaermsatz: true }), d({ gewicht_kg: 16, wiederholungen: 5 }), d({ gewicht_kg: 24, wiederholungen: 3 }), d({ gewicht_kg: 40, wiederholungen: 9 }, { abgehakt_am: null })], true)], { dauer_s: 3600 }),
    e("2026-12-31", [x("push", [d({ wiederholungen: 20 })]), x("plank", [d({ dauer_s: 60 })])], { dauer_s: 1800 }),
    e("2026-11-30", [x("push", [d({ wiederholungen: 99 })])], { dauer_s: 60 }),
  ), "2026-12");
  assert.equal(t.anzahl, 2);
  assert.equal(t.dauer_s, 5400);
  assert.equal(t.gruppen.length, 1);
  const g = t.gruppen[0];
  assert.deepEqual([g.name, g.einzeln, g.summe.wiederholungen, g.summe.dauer_s, g.summe.hoechstgewicht], ["Krafttraining", false, 36, 60, null]);
  assert.deepEqual(g.uebungen.map((z) => [z.name, z.wiederholungen, z.dauer_s, z.hoechstgewicht]), [["Get-up", 16, 0, 24], ["Plank", 0, 60, null], ["Push-up", 20, 0, null]]);
});

test("Summentabelle: archivierte Übung zählt mit und steht zuletzt; Jahr umfasst alle Monate", () => {
  const t = a.summentabelle(mit(e("2026-01-01", [x("alt", [d({ gewicht_kg: 10, wiederholungen: 8 })])]), e("2026-12-31", [x("push", [d({ wiederholungen: 2 })])]), e("2027-01-01", [x("push", [d({ wiederholungen: 50 })])])), "2026");
  assert.equal(t.gruppen[0].summe.wiederholungen, 10);
  assert.deepEqual(t.gruppen[0].uebungen.map((z) => [z.name, z.archiviert]), [["Push-up", false], ["Curl", true]]);
});

test("Eigenständige Trainingsart als eine Zeile; Tempo nur aus Läufen mit Strecke und Zeit", () => {
  const t = a.summentabelle(mit(e("2026-12-02", [x("lauf1", [d({ distanz_m: 5000, dauer_s: 1500 })])]), e("2026-12-03", [x("lauf1", [d({ distanz_m: 5000 })])])), "2026-12");
  const g = t.gruppen[0];
  assert.deepEqual([g.name, g.einzeln, g.uebungen.length, g.uebung_id], ["Laufen", true, 0, "lauf1"]); // `uebung_id`: Weg zu „Bestwerte und Verlauf“
  assert.deepEqual([g.summe.distanz_m, g.summe.tempo_distanz_m, g.summe.tempo_dauer_s], [10000, 5000, 1500]);
});

test("Zweite Übung in einer eigenständigen Trainingsart: Summenzeile und beide Übungen", () => {
  const b = mit(e("2026-12-02", [x("lauf1", [d({ distanz_m: 5000 })])]));
  b.uebungen = [...b.uebungen, u("lauf2", "lauf", "Intervalllauf", ["distanz_m", "dauer_s"])];
  assert.deepEqual(a.summentabelle(b, "2026-12").gruppen.map((g) => [g.einzeln, g.uebungen.length]), [[false, 1]]);
});

test("Abgewählte Messgröße: weder in der Zeile noch in der Summe", () => {
  const t = a.summentabelle(mit(e("2026-12-02", [x("push", [d({ wiederholungen: 10, dauer_s: 40 })]), x("plank", [d({ dauer_s: 60 })])])), "2026-12");
  assert.equal(t.gruppen[0].summe.dauer_s, 60);
});

test("Blättern: Monat und Jahr, nicht in die Zukunft, zurück bis zum ersten Eintrag", () => {
  const es = [e("2025-12-10", [])];
  const jetzt = a.blaettern("monat", "2026-02", "2026-02-15", es);
  assert.deepEqual(jetzt, { zeitraum: "2026-02", titel: "Februar 2026", zurueck: { text: "Januar", ziel: "2026-01" }, weiter: { text: "März", ziel: null } });
  assert.equal(a.blaettern("monat", "2025-12", "2026-02-15", es).zurueck.ziel, null);
  assert.equal(a.blaettern("monat", "2025-12", "2026-02-15", es).weiter.ziel, "2026-01");
  const j = a.blaettern("jahr", "2025-12", "2026-02-15", es);
  assert.deepEqual([j.zeitraum, j.titel, j.zurueck.ziel, j.weiter], ["2025", "2025", null, { text: "2026", ziel: "2026-02" }]);
  assert.equal(a.blaettern("jahr", "2026-02", "2026-02-15", es).zurueck.ziel, "2025-02");
});

test("Trainingsdauer: unter einer Stunde in Minuten, ab dann in Stunden", () => {
  assert.deepEqual([0, 45 * 60, 3599, 5400, 52200].map((s) => Object.values(a.trainingsdauerTeile(s)).join(" ")), ["0 Min", "45 Min", "1:00 Std.", "1:30 Std.", "14:30 Std."]);
});

test("Wochenleiste: ein Tag zählt ab einem fertigen Eintrag, ein laufendes Workout nicht, auch über den Jahreswechsel", () => {
  const es = [
    e("2026-12-27", []), e("2026-12-28", []), e("2026-12-28", [], { art: "schnelleintrag" }), e("2026-12-30", [], { art: "gtg" }),
    e("2027-01-01", [], { status: "laufend" }), e("2027-01-04", []),
  ];
  const w = a.wochentage(es, "2027-01-01");
  assert.deepEqual(w.map((t) => `${t.name} ${t.tag}${t.trainiert ? " •" : ""}`), ["Mo 28 •", "Di 29", "Mi 30 •", "Do 31", "Heute 1", "Sa 2", "So 3"]);
  assert.deepEqual(w.filter((t) => t.heute).map((t) => t.datum), ["2027-01-01"]);
  assert.deepEqual([w[0].datum, w[6].datum], ["2026-12-28", "2027-01-03"]);
  assert.equal(a.wochentage([...es, e("2027-01-01", [])], "2027-01-01")[4].trainiert, true);
  assert.ok(a.wochentage([], "2027-03-28").every((t) => !t.trainiert)); // Woche der Zeitumstellung
  assert.deepEqual(a.wochentage([], "2027-03-28").map((t) => t.tag), [22, 23, 24, 25, 26, 27, 28]);
});
