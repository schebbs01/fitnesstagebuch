import { test } from "node:test";
import assert from "node:assert/strict";
import * as v from "../js/verlauf.js";

const namen = { "u-push": "Push-ups", "u-lauf": "Laufen", "u-getup": "Turkish Get-up" };
const name = (id) => namen[id] || "unbekannte Übung";

const schnell = (id, datum, erstellt, uebung_id, werte, je_seite = false) => ({
  id, art: "schnelleintrag", status: "fertig", datum, erstellt_am: erstellt,
  bloecke: [{ id: "b" + id, format: "einmal", uebungen: [{ id: "x" + id, uebung_id, je_seite, durchgaenge: [{ id: "d" + id, werte, abgehakt_am: erstellt }] }] }],
});
const gtg = (id, datum, erstellt, wdh) => ({
  id, art: "gtg", status: "fertig", datum, erstellt_am: erstellt,
  bloecke: [{ id: "b" + id, format: "klassisch", uebungen: [{ id: "x" + id, uebung_id: "u-push", je_seite: false,
    durchgaenge: wdh.map((w, i) => ({ id: `d${id}-${i}`, werte: { wiederholungen: w }, abgehakt_am: erstellt })) }] }],
});

/** Beide Zeilen zusammen: oben | unten. */
const zeile = (e, n) => { const t = v.zeilenTeile(e, n); return [t.titel, t.werte].filter(Boolean).join(" | "); };

test("Verlauf: neueste zuerst nach Datum, innerhalb des Tages nach Startzeit, sonst Erstellung", () => {
  const liste = [
    schnell("a", "2026-11-27", "2026-11-28T08:00:00.000Z", "u-push", { wiederholungen: 50 }), // nachgetragen, Tag zählt
    schnell("b", "2026-11-28", "2026-11-28T07:00:00.000Z", "u-push", { wiederholungen: 40 }),
    schnell("c", "2026-11-28", "2026-11-28T09:00:00.000Z", "u-push", { wiederholungen: 30 }),
    { id: "w", art: "workout", status: "fertig", datum: "2026-11-28", startzeit: "2026-11-28T08:00:00.000Z", erstellt_am: "2026-11-28T10:00:00.000Z", bloecke: [] },
    schnell("d", "2026-10-31", "2026-10-31T20:00:00.000Z", "u-push", { wiederholungen: 20 }),
  ];
  assert.deepEqual(v.sortiereVerlauf(liste).map((e) => e.id), ["c", "w", "b", "a", "d"]);
});

test("Verlauf: laufendes Workout gehört nicht hinein", () => {
  const liste = [{ id: "l", art: "workout", status: "laufend", datum: "2026-11-28", startzeit: "2026-11-28T08:00:00.000Z", bloecke: [] },
    schnell("a", "2026-11-28", "2026-11-28T07:00:00.000Z", "u-push", { wiederholungen: 40 })];
  assert.deepEqual(v.sortiereVerlauf(liste).map((e) => e.id), ["a"]);
});

test("Verlauf ändert die übergebene Liste nicht", () => {
  const liste = [schnell("a", "2026-11-27", "x1", "u-push", { wiederholungen: 1 }), schnell("b", "2026-11-28", "x2", "u-push", { wiederholungen: 1 })];
  v.sortiereVerlauf(liste);
  assert.deepEqual(liste.map((e) => e.id), ["a", "b"]);
});

test("Zuletzt: die ersten drei des Verlaufs", () => {
  const liste = ["01", "02", "03", "04", "05"].map((t) => schnell(t, `2026-11-${t}`, `2026-11-${t}T10:00:00.000Z`, "u-push", { wiederholungen: 10 }));
  assert.deepEqual(v.zuletzt(liste).map((e) => e.id), ["05", "04", "03"]);
  assert.deepEqual(v.zuletzt(liste.slice(0, 2)).map((e) => e.id), ["02", "01"]);
  assert.deepEqual(v.zuletzt([]), []);
});

test("Verlauf nach Monaten gegliedert, auch über den Jahreswechsel", () => {
  const liste = [
    schnell("a", "2026-11-02", "1", "u-push", { wiederholungen: 1 }),
    schnell("b", "2026-12-01", "2", "u-push", { wiederholungen: 1 }),
    schnell("c", "2026-11-30", "3", "u-push", { wiederholungen: 1 }),
    schnell("d", "2027-01-01", "4", "u-push", { wiederholungen: 1 }),
  ];
  const g = v.nachMonaten(liste);
  assert.deepEqual(g.map((x) => x.titel), ["Januar 2027", "Dezember 2026", "November 2026"]);
  assert.deepEqual(g[2].eintraege.map((e) => e.id), ["c", "a"]);
});

test("Tagestext: Heute, Gestern, sonst Wochentag und Datum, fremdes Jahr mit Jahreszahl", () => {
  assert.equal(v.tagText("2026-11-28", "2026-11-28", "2026-11-27"), "Heute");
  assert.equal(v.tagText("2026-11-27", "2026-11-28", "2026-11-27"), "Gestern");
  assert.equal(v.tagText("2026-11-26", "2026-11-28", "2026-11-27"), "Do, 26. Nov.");
  assert.equal(v.tagText("2025-12-31", "2026-11-28", "2026-11-27"), "Mi, 31. Dez. 2025");
  assert.equal(v.tagText("2026-03-05", "2026-11-28", "2026-11-27"), "Do, 5. März"); // ohne Punkt, nicht abgekürzt
});

test("Zeilentext Grease the Groove: Sätze und Wiederholungen", () => {
  assert.equal(zeile(gtg("g", "2026-11-26", "t", [10, 10, 12, 10, 12, 10, 12, 10]), name), "Grease the Groove | Push-ups · 8 Sätze · 86 Wdh");
  const zwei = gtg("g", "2026-11-26", "t", [10, 12]);
  zwei.bloecke[0].uebungen.push({ ...zwei.bloecke[0].uebungen[0] });
  assert.equal(zeile(zwei, name), "Grease the Groove | Push-ups, Push-ups · 4 Sätze");
  zwei.bloecke[0].uebungen.push({ ...zwei.bloecke[0].uebungen[0] });
  assert.equal(zeile(zwei, name), "Grease the Groove | 3 Übungen · 6 Sätze");
});

test("Zeilentext Schnelleintrag: Übung und Werte, je Seite und Lauf", () => {
  assert.equal(zeile(schnell("a", "2026-11-28", "t", "u-push", { wiederholungen: 50 }), name), "Push-ups | 50 Wdh");
  assert.equal(zeile(schnell("b", "2026-11-28", "t", "u-lauf", { distanz_m: 6200, dauer_s: 2170 }), name), "Laufen | 6,2 km · 36:10");
  assert.equal(zeile(schnell("c", "2026-11-28", "t", "u-getup", { gewicht_kg: 16, wiederholungen: 5 }, true), name), "Turkish Get-up | 16 kg · 5 Wdh je Seite");
  assert.equal(zeile({ id: "leer", art: "schnelleintrag", datum: "2026-11-27", bloecke: [] }, name), "Schnelleintrag ohne Übung");
});

test("Zeilentext Workout: Name, Zahl der Übungen, Trainingsdauer", () => {
  const w = { id: "w", art: "workout", status: "fertig", datum: "2026-11-28", name: "Kettlebell A", dauer_s: 2700,
    bloecke: [{ uebungen: [{ uebung_id: "u-push" }, { uebung_id: "u-getup" }] }, { uebungen: [{ uebung_id: "u-push" }] }] };
  assert.equal(zeile(w, name), "Kettlebell A | 2 Übungen · 45:00");
  assert.equal(zeile({ ...w, name: undefined, dauer_s: undefined }, name), "Push-ups, Turkish Get-up | 2 Übungen");
  assert.equal(zeile({ ...w, name: undefined, bloecke: [] }, name), "Training | ohne Übungen · 45:00");
});

test("Spanne der Woche ohne Jahr", () => {
  assert.equal(v.spanneKurz("2026-12-28", "2027-01-03"), "28. Dez. – 3. Jan.");
  assert.equal(v.spanneKurz("2027-01-11", "2027-01-17"), "11. – 17. Jan.");
});
