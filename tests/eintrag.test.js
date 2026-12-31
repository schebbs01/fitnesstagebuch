import { test } from "node:test";
import assert from "node:assert/strict";
import * as ein from "../js/eintrag.js";

const ids = () => { let n = 0; return () => "id" + ++n; };
const pushup = { id: "u-push", name: "Push-up", trainingsart_id: "t-kraft", messgroessen: ["wiederholungen"], je_seite: false };
const swing = { id: "u-swing", name: "Swing", trainingsart_id: "t-kraft", messgroessen: ["gewicht_kg", "wiederholungen"], je_seite: false };
const getup = { id: "u-getup", name: "Turkish Get-up", trainingsart_id: "t-kraft", messgroessen: ["gewicht_kg", "wiederholungen"], je_seite: true };
const laufen = { id: "u-lauf", name: "Laufen", trainingsart_id: "t-lauf", messgroessen: ["distanz_m", "dauer_s"], je_seite: false };

// ---------- Eingabe und Anzeige ----------

test("Dauer nur mit Ziffern: 3610 wird 36:10", () => {
  assert.equal(ein.dauerAusZiffern("3610"), 36 * 60 + 10);
  assert.equal(ein.ziffernAnzeige("3610"), "36:10");
  assert.equal(ein.dauerAusZiffern("45"), 45);
  assert.equal(ein.ziffernAnzeige("45"), "45");
  assert.equal(ein.dauerAusZiffern("12345"), 3600 + 23 * 60 + 45);
  assert.equal(ein.ziffernAnzeige("12345"), "1:23:45");
  assert.equal(ein.ziffernAnzeige("36:1a0"), "36:10");
  assert.equal(ein.dauerAusZiffern(""), null);
  assert.equal(ein.ziffernAnzeige("0045"), "00:45");
  assert.equal(ein.dauerAusZiffern("0045"), 45);
});

test("Ungültige Dauer: Sekunden ab 60, Minuten ab 60 bei Stunden", () => {
  assert.ok(Number.isNaN(ein.dauerAusZiffern("90")));
  assert.ok(Number.isNaN(ein.dauerAusZiffern("1275")));
  assert.ok(Number.isNaN(ein.dauerAusZiffern("16000")));
  assert.equal(ein.dauerAusZiffern("9959"), 99 * 60 + 59); // 99 Minuten ohne Stunden sind erlaubt
});

test("Dauer zurück in Ziffern zum Vorbefüllen", () => {
  assert.equal(ein.ziffernAusDauer(2170), "3610");
  assert.equal(ein.ziffernAusDauer(45), "045");
  assert.equal(ein.ziffernAnzeige(ein.ziffernAusDauer(45)), "0:45");
  assert.equal(ein.ziffernAusDauer(5025), "12345");
  assert.equal(ein.ziffernAusDauer(null), "");
});

test("Anzeige von Dauer, Distanz und Tempo (Beispiel 3: 6,2 km in 36:10 sind 5:50 min/km)", () => {
  assert.equal(ein.dauerText(2170), "36:10");
  assert.equal(ein.dauerText(5025), "1:23:45");
  assert.equal(ein.distanzText(800), "800 m");
  assert.equal(ein.distanzText(6200), "6,2 km");
  assert.equal(ein.distanzText(10000), "10 km");
  assert.equal(ein.distanzText(5123), "5,12 km");
  assert.equal(ein.tempoText(2170, 6200), "5:50");
  assert.equal(ein.tempoText(0, 6200), "");
  assert.equal(ein.tempoText(2170, null), "");
});

test("Zahlen mit Komma oder Punkt, leer ist null, Unsinn ist ungültig", () => {
  assert.equal(ein.liesZahl("16"), 16);
  assert.equal(ein.liesZahl("6,2"), 6.2);
  assert.equal(ein.liesZahl("6.2"), 6.2);
  assert.equal(ein.liesZahl(" "), null);
  assert.ok(Number.isNaN(ein.liesZahl("6,2,1")));
  assert.ok(Number.isNaN(ein.liesZahl("abc")));
});

test("Werte aus Feldern: km in Metern, leere Felder fehlen, keine 0 für nicht eingegeben", () => {
  const r = ein.werteAusFeldern(["distanz_m", "dauer_s"], { distanz_km: "6,2", dauer_ziffern: "3610" });
  assert.deepEqual(r, { werte: { distanz_m: 6200, dauer_s: 2170 }, fehler: null });
  const leer = ein.werteAusFeldern(["gewicht_kg", "wiederholungen"], { gewicht_kg: "", wiederholungen: "50" });
  assert.deepEqual(leer.werte, { wiederholungen: 50 });
  assert.equal(ein.werteAusFeldern(["wiederholungen"], { wiederholungen: "10,5" }).fehler, "Wiederholungen bitte ohne Komma.");
  assert.equal(ein.werteAusFeldern(["dauer_s"], { dauer_ziffern: "90" }).fehler, "Die Dauer ist keine gültige Zeit.");
  // Rundung beim Umrechnen: 5,123 km sind 5123 m, nicht 5122,999…
  assert.equal(ein.werteAusFeldern(["distanz_m"], { distanz_km: "5,123" }).werte.distanz_m, 5123);
});

test("Felder aus Werten und zurück ergeben dieselben Werte", () => {
  const werte = { gewicht_kg: 16, wiederholungen: 15, distanz_m: 6200, dauer_s: 2170 };
  const f = ein.felderAusWerten(werte);
  assert.deepEqual(f, { gewicht_kg: "16", wiederholungen: "15", distanz_km: "6,2", dauer_ziffern: "3610" });
  assert.deepEqual(ein.werteAusFeldern(["gewicht_kg", "wiederholungen", "distanz_m", "dauer_s"], f).werte, werte);
});

test("Werte als Text in der festen Reihenfolge, je Seite an Wdh und Dauer", () => {
  assert.equal(ein.werteText({ wiederholungen: 15, gewicht_kg: 16 }), "16 kg · 15 Wdh");
  assert.equal(ein.werteText({ distanz_m: 6200, dauer_s: 2170 }), "6,2 km · 36:10");
  assert.equal(ein.werteText({ wiederholungen: 5, gewicht_kg: 16 }, true), "16 kg · 5 Wdh je Seite");
});

// ---------- Summenregel ----------

const satz = (werte, extra = {}) => ({ id: "d" + Math.random(), werte, aufwaermsatz: false, abgehakt_am: "2026-11-28T10:00:00.000Z", ...extra });

test("Summen: je Seite zählt Wdh und Dauer doppelt, Gewicht und Distanz nicht", () => {
  const x = { uebung_id: getup.id, je_seite: true, durchgaenge: [satz({ gewicht_kg: 16, wiederholungen: 5 }), satz({ gewicht_kg: 16, wiederholungen: 5 }), satz({ gewicht_kg: 16, wiederholungen: 5 })] };
  const r = ein.leistung(x);
  assert.equal(r.wiederholungen, 30);
  assert.equal(r.hoechstgewicht, 16);
  assert.equal(r.saetze, 3);
});

test("Summen: Aufwärmsätze zählen nicht, auch nicht im Höchstgewicht", () => {
  const x = { je_seite: false, durchgaenge: [
    satz({ gewicht_kg: 20, wiederholungen: 5 }, { aufwaermsatz: true }),
    satz({ gewicht_kg: 60, wiederholungen: 5 }), satz({ gewicht_kg: 60, wiederholungen: 5 }), satz({ gewicht_kg: 60, wiederholungen: 5 }),
  ] };
  const r = ein.leistung(x);
  assert.equal(r.wiederholungen, 15);
  assert.equal(r.hoechstgewicht, 60);
  const nurAufw = ein.leistung({ je_seite: false, durchgaenge: [satz({ gewicht_kg: 80, wiederholungen: 1 }, { aufwaermsatz: true })] });
  assert.equal(nurAufw.hoechstgewicht, null);
});

test("Summen: nicht abgehakte Zeilen zählen nie", () => {
  const x = { je_seite: false, durchgaenge: [satz({ wiederholungen: 5 }), satz({ wiederholungen: 5 }), satz({ wiederholungen: 5 }, { abgehakt_am: null })] };
  assert.equal(ein.leistung(x).wiederholungen, 10);
});

test("Summen: Dauer je Seite doppelt, Distanz einfach", () => {
  const plank = ein.leistung({ je_seite: true, durchgaenge: [satz({ dauer_s: 30 }), satz({ dauer_s: 30 })] });
  assert.equal(plank.dauer_s, 120);
  const lauf = ein.leistung({ je_seite: false, durchgaenge: [satz({ distanz_m: 5000, dauer_s: 1800 })] });
  assert.deepEqual([lauf.distanz_m, lauf.dauer_s], [5000, 1800]);
});

// ---------- Schnelleintrag ----------

test("Schnelleintrag: ein Block einmal, eine Übung, ein abgehakter Durchgang, kein dauer_s ohne Dauer", () => {
  const { schreiben, eintrag: e } = ein.planeSchnelleintrag({ uebung: pushup, werte: { wiederholungen: 50 }, datum: "2026-11-28" },
    { zeit: "2026-11-28T19:00:00.000Z", neueId: ids() });
  assert.equal(schreiben.length, 1);
  assert.equal(schreiben[0].sammlung, "eintraege");
  assert.equal(e.art, "schnelleintrag");
  assert.equal(e.status, "fertig");
  assert.equal(e.datum, "2026-11-28");
  assert.equal(e.bloecke.length, 1);
  assert.equal(e.bloecke[0].format, "einmal");
  assert.equal(e.bloecke[0].uebungen.length, 1);
  const x = e.bloecke[0].uebungen[0];
  assert.equal(x.uebung_id, pushup.id);
  assert.equal(x.je_seite, false);
  assert.deepEqual(x.durchgaenge, [{ id: x.durchgaenge[0].id, werte: { wiederholungen: 50 }, aufwaermsatz: false, abgehakt_am: "2026-11-28T19:00:00.000Z" }]);
  assert.ok(!("dauer_s" in e));
  assert.ok(!("dauer_quelle" in e));
  assert.ok(!("startzeit" in e) && !("endzeit" in e));
  assert.ok(!("notiz" in e));
});

test("Schnelleintrag Laufen (Beispiel 3): Trainingsdauer aus dem Durchgang, Quelle bloecke", () => {
  const { eintrag: e } = ein.planeSchnelleintrag({ uebung: laufen, werte: { distanz_m: 6200, dauer_s: 2170 }, datum: "2026-11-27", notiz: " morgens " },
    { zeit: "2026-11-28T15:00:00.000Z", neueId: ids() });
  assert.equal(e.dauer_s, 2170);
  assert.equal(e.dauer_quelle, "bloecke");
  assert.equal(e.bloecke[0].dauer_s, 2170);
  assert.equal(e.bloecke[0].dauer_quelle, "berechnet");
  assert.equal(e.notiz, "morgens");
  assert.equal(e.datum, "2026-11-27");
});

test("Schnelleintrag: je Seite wird aus der Übung kopiert, fremde Messgrößen fallen weg", () => {
  const { eintrag: e } = ein.planeSchnelleintrag({ uebung: getup, werte: { gewicht_kg: 16, wiederholungen: 5, dauer_s: 60 }, datum: "2026-11-28" },
    { zeit: "z", neueId: ids() });
  assert.equal(e.bloecke[0].uebungen[0].je_seite, true);
  assert.deepEqual(e.bloecke[0].uebungen[0].durchgaenge[0].werte, { gewicht_kg: 16, wiederholungen: 5 });
  assert.ok(!("dauer_s" in e));
});

test("Schnelleintrag ohne Wert oder ohne Übung wird abgelehnt", () => {
  assert.throws(() => ein.planeSchnelleintrag({ uebung: pushup, werte: {}, datum: "2026-11-28" }, { zeit: "z", neueId: ids() }), /mindestens einen Wert/);
  assert.throws(() => ein.planeSchnelleintrag({ uebung: pushup, werte: { wiederholungen: 0 }, datum: "2026-11-28" }, { zeit: "z", neueId: ids() }), /mindestens einen Wert/);
  assert.throws(() => ein.planeSchnelleintrag({ uebung: null, werte: { wiederholungen: 5 }, datum: "2026-11-28" }, { zeit: "z", neueId: ids() }), /Übung/);
});

test("Normale Schnelleinträge werden nie zusammengeführt", () => {
  const a = ein.planeSchnelleintrag({ uebung: pushup, werte: { wiederholungen: 50 }, datum: "2026-11-28" }, { zeit: "z1", neueId: ids() }).eintrag;
  const b = ein.planeSchnelleintrag({ uebung: pushup, werte: { wiederholungen: 30 }, datum: "2026-11-28" }, { zeit: "z2", neueId: () => "x" + Math.random() }).eintrag;
  assert.notEqual(a.id, b.id);
});

// ---------- Werte vom letzten Mal ----------

const eintragMit = (art, uebungId, werte, zeit, datum = "2026-11-28") => ({
  id: "e-" + zeit, art, status: "fertig", datum, erstellt_am: zeit,
  bloecke: [{ format: art === "schnelleintrag" ? "einmal" : "klassisch", uebungen: [{ uebung_id: uebungId, je_seite: false,
    durchgaenge: (Array.isArray(werte) ? werte : [werte]).map((w, i) => ({ id: zeit + i, werte: w, aufwaermsatz: false, abgehakt_am: zeit.replace("Z", "") + i + "Z" })) }] }],
});

test("Vorbefüllen Schnelleintrag: vom letzten Schnelleintrag, nicht vom Grease-the-Groove-Satz (Entscheidung 28.11.2026)", () => {
  const eintraege = [
    eintragMit("schnelleintrag", pushup.id, { wiederholungen: 50 }, "2026-11-27T20:00:00.000Z"),
    eintragMit("gtg", pushup.id, [{ wiederholungen: 10 }, { wiederholungen: 12 }], "2026-11-28T08:00:00.000Z"),
  ];
  assert.deepEqual(ein.letzteWerte(pushup.id, eintraege, "schnelleintrag"), { wiederholungen: 50 });
  assert.deepEqual(ein.letzteWerte(pushup.id, eintraege, "gtg"), { wiederholungen: 12 });
});

test("Vorbefüllen: ohne eigenen Eintrag der Art vom letzten Satz überhaupt, Aufwärmsätze ausgenommen", () => {
  const w = eintragMit("workout", swing.id, [{ gewicht_kg: 16, wiederholungen: 10 }, { gewicht_kg: 24, wiederholungen: 20 }], "2026-11-26T10:00:00.000Z");
  assert.deepEqual(ein.letzteWerte(swing.id, [w], "schnelleintrag"), { gewicht_kg: 24, wiederholungen: 20 });
  w.bloecke[0].uebungen[0].durchgaenge[1].aufwaermsatz = true;
  assert.deepEqual(ein.letzteWerte(swing.id, [w], "gtg"), { gewicht_kg: 16, wiederholungen: 10 });
  assert.equal(ein.letzteWerte("unbekannt", [w]), null);
});

test("Zuletzt im Schnelleintrag benutzte Übung, auch über Grease the Groove; gelöschte Übungen zählen nicht", () => {
  const eintraege = [
    eintragMit("schnelleintrag", laufen.id, { distanz_m: 5000 }, "2026-11-26T07:00:00.000Z"),
    eintragMit("workout", swing.id, { wiederholungen: 20 }, "2026-11-28T10:00:00.000Z"),
    eintragMit("gtg", pushup.id, { wiederholungen: 10 }, "2026-11-27T08:00:00.000Z"),
  ];
  assert.equal(ein.zuletztImSchnelleintrag(eintraege), pushup.id);
  assert.equal(ein.zuletztImSchnelleintrag(eintraege, new Set([laufen.id, swing.id])), laufen.id);
  assert.equal(ein.zuletztImSchnelleintrag([]), null);
  assert.deepEqual(ein.zuletztBenutzt(eintraege), [swing.id, pushup.id, laufen.id]);
});

// ---------- Grease the Groove ----------

test("Grease the Groove (Beispiel 4): erster Satz legt den Tageseintrag an, weitere kommen dazu, kein dauer_s", () => {
  const neueId = ids();
  let eintraege = [];
  const saetze = [10, 12, 12, 10, 10, 12, 10, 10]; // 8 Sätze, 86 Wdh
  saetze.forEach((n, i) => {
    const p = ein.planeGtgSatz({ uebung: pushup, tag: "2026-11-28", wiederholungen: n }, eintraege, { zeit: `2026-11-28T0${i}:10:00.000Z`, neueId });
    assert.equal(p.schreiben.length, 1);
    assert.equal(p.nummer, i + 1);
    eintraege = [...eintraege.filter((e) => e.id !== p.eintrag.id), p.eintrag];
  });
  assert.equal(eintraege.length, 1);
  const e = eintraege[0];
  assert.equal(e.art, "gtg");
  assert.equal(e.status, "fertig");
  assert.equal(e.datum, "2026-11-28");
  assert.equal(e.bloecke[0].format, "klassisch");
  assert.ok(!("dauer_s" in e) && !("dauer_s" in e.bloecke[0]));
  const x = ein.gtgUebung(e);
  assert.equal(x.durchgaenge.length, 8);
  assert.ok(x.durchgaenge.every((d) => d.abgehakt_am));
  assert.equal(ein.leistung(x).wiederholungen, 86);
  assert.equal(ein.gtgZusammenfassung(e), "8 Sätze · 86 Wdh");
});

test("Grease the Groove: ein neuer Tag bekommt einen neuen Eintrag", () => {
  const gestern = ein.planeGtgSatz({ uebung: pushup, tag: "2026-11-27", wiederholungen: 10 }, [], { zeit: "a", neueId: ids() }).eintrag;
  const heute = ein.planeGtgSatz({ uebung: pushup, tag: "2026-11-28", wiederholungen: 10 }, [gestern], { zeit: "b", neueId: () => "n" + Math.random() }).eintrag;
  assert.notEqual(heute.id, gestern.id);
  assert.equal(heute.datum, "2026-11-28");
  assert.equal(ein.gtgUebung(heute).durchgaenge.length, 1);
});

test("Grease the Groove: Zahl muss eine ganze Zahl über 0 sein", () => {
  for (const n of [0, 2.5]) assert.throws(() => ein.planeGtgSatz({ uebung: pushup, tag: "2026-11-28", wiederholungen: n }, [], { zeit: "b", neueId: ids() }), /über 0/);
});

/** Sätze nacheinander: [Übung, Wiederholungen], Uhrzeiten "1", "2", … */
function gtgTag(...saetze) {
  const neueId = ids();
  let e = null, p;
  saetze.forEach(([uebung, wiederholungen], i) => { p = ein.planeGtgSatz({ uebung, tag: "2026-11-28", wiederholungen }, e ? [e] : [], { zeit: String(i + 1), neueId }); e = p.eintrag; });
  return { e, p };
}

test("Grease the Groove mit mehreren Übungen: ein Eintrag je Tag, Sätze landen bei ihrer Übung", () => {
  const { e, p } = gtgTag([pushup, 10], [getup, 3], [pushup, 12]);
  assert.equal(e.bloecke.length, 1);
  assert.deepEqual(e.bloecke[0].uebungen.map((x) => [x.uebung_id, x.position, x.je_seite, x.durchgaenge.map((d) => d.werte.wiederholungen)]),
    [[pushup.id, 0, false, [10, 12]], [getup.id, 1, true, [3]]]);
  assert.equal(p.nummer, 2); // zweiter Satz Push-ups, nicht dritter Satz des Tages
  assert.equal(ein.gtgZusammenfassung(e, pushup.id), "2 Sätze · 22 Wdh");
  assert.equal(ein.gtgZusammenfassung(e, getup.id), "1 Satz · 3 Wdh je Seite");
  assert.equal(ein.gtgZusammenfassung(e), "3 Sätze");
  assert.equal(ein.gtgKnopf(e, null, pushup.id).wiederholungen, 12);
  assert.equal(ein.gtgKnopf(e, null, getup.id).wiederholungen, 3);
});

test("Rückgängig bei mehreren Übungen: Übung ohne Satz entfällt, die anderen bleiben", () => {
  const { e, p } = gtgTag([pushup, 10], [getup, 3]);
  const nur = ein.planeGtgSatzRueckgaengig(e.id, p.durchgang.id, [e], { zeit: "9" }).schreiben[0].daten;
  assert.deepEqual(nur.bloecke[0].uebungen.map((x) => x.uebung_id), [pushup.id]);
  const andere = ein.planeGtgSatzRueckgaengig(e.id, e.bloecke[0].uebungen[0].durchgaenge[0].id, [e], { zeit: "9" }).schreiben[0].daten;
  assert.deepEqual(andere.bloecke[0].uebungen.map((x) => [x.uebung_id, x.position]), [[getup.id, 0]]);
});

test("Für heute beenden: Karte leer, Sätze bleiben, weiter sammeln geht im selben Eintrag", () => {
  const { e } = gtgTag([pushup, 10], [getup, 3]);
  const start = { uebung_id: swing.id, datum: "2026-11-28", satzgroesse: 20, zeit: "5" };
  assert.deepEqual(ein.gtgZeilen(e, [start]).map((z) => z.uebung_id).sort(), [pushup.id, getup.id, swing.id].sort());
  const zu = ein.planeGtgBeenden(e, { zeit: "6" }).schreiben[0].daten;
  assert.deepEqual(zu.bloecke, e.bloecke);
  assert.deepEqual(ein.gtgZeilen(zu, [start]), []);
  const auf = ein.planeGtgWeiter(zu, { zeit: "7" }).schreiben[0].daten;
  assert.deepEqual(auf, { ...e, geaendert_am: "7" });
  const satz = ein.planeGtgSatz({ uebung: pushup, tag: "2026-11-28", wiederholungen: 8 }, [zu], { zeit: "8", neueId: () => "neu" }).eintrag;
  assert.equal(satz.id, e.id);
  assert.ok(!("gtg_beendet_am" in satz));
  assert.deepEqual(ein.gtgZeilen(null, []), []);
});

test("Karte: Die Reihenfolge bleibt gleich, wenn ein erster Satz dazukommt oder rückgängig gemacht wird", () => {
  const tag = "2026-11-28", namen = { [pushup.id]: "Push-up", [getup.id]: "Get-up" }, name = (id) => namen[id];
  const starts = [pushup, getup].map((u) => ({ uebung_id: u.id, datum: tag, satzgroesse: 5, zeit: "1" }));
  const reihe = (e) => ein.gtgZeilen(e, starts, name).map((z) => name(z.uebung_id));
  assert.deepEqual(reihe(null), ["Get-up", "Push-up"]);
  const p = ein.planeGtgSatz({ uebung: pushup, tag, wiederholungen: 5 }, [], { zeit: "2", neueId: ids() });
  assert.deepEqual(reihe(p.eintrag), ["Get-up", "Push-up"]);
  const q = ein.planeGtgSatz({ uebung: getup, tag, wiederholungen: 5 }, [p.eintrag], { zeit: "3", neueId: () => "g" + Math.random() });
  assert.deepEqual(reihe(q.eintrag), ["Get-up", "Push-up"]);
  assert.deepEqual(reihe(ein.planeGtgSatzRueckgaengig(q.eintrag.id, p.durchgang.id, [q.eintrag], { zeit: "4" }).schreiben[0].daten), ["Get-up", "Push-up"]);
});

test("Neuer Start nach dem letzten Satz gibt die Satzgröße vor, danach wieder der letzte Satz", () => {
  const { e } = gtgTag([pushup, 10]);
  const start = { uebung_id: pushup.id, datum: "2026-11-28", satzgroesse: 15, zeit: "5" };
  assert.equal(ein.gtgKnopf(e, start).wiederholungen, 15);
  const e2 = ein.planeGtgSatz({ uebung: pushup, tag: "2026-11-28", wiederholungen: 14 }, [e], { zeit: "6", neueId: () => "n" }).eintrag;
  assert.equal(ein.gtgKnopf(e2, start).wiederholungen, 14);
});

test("Grease the Groove mit Gewicht und je Seite", () => {
  const p = ein.planeGtgSatz({ uebung: getup, tag: "2026-11-28", wiederholungen: 3, gewicht_kg: 16 }, [], { zeit: "a", neueId: ids() });
  const x = ein.gtgUebung(p.eintrag);
  assert.equal(x.je_seite, true);
  assert.deepEqual(x.durchgaenge[0].werte, { wiederholungen: 3, gewicht_kg: 16 });
  assert.equal(ein.gtgZusammenfassung(p.eintrag), "1 Satz · 3 Wdh je Seite");
  // Gewicht nur, wenn die Übung Gewicht erfasst
  const ohne = ein.planeGtgSatz({ uebung: pushup, tag: "2026-11-28", wiederholungen: 10, gewicht_kg: 16 }, [], { zeit: "a", neueId: ids() });
  assert.deepEqual(ein.gtgUebung(ohne.eintrag).durchgaenge[0].werte, { wiederholungen: 10 });
});

test("Großer Knopf: Wiederholungen des letzten Satzes, beim ersten Satz die Satzgröße aus dem Start", () => {
  const start = { uebung_id: pushup.id, datum: "2026-11-28", satzgroesse: 10, gewicht_kg: null };
  assert.deepEqual(ein.gtgKnopf(null, start), { wiederholungen: 10, gewicht_kg: null });
  const e1 = ein.planeGtgSatz({ uebung: pushup, tag: "2026-11-28", wiederholungen: 12 }, [], { zeit: "a", neueId: ids() }).eintrag;
  assert.deepEqual(ein.gtgKnopf(e1, start), { wiederholungen: 12, gewicht_kg: null });
  assert.equal(ein.gtgKnopf(null, null), null);
});

test("Rückgängig: entfernt genau diesen Satz; war es der einzige, wird der Eintrag gelöscht", () => {
  const neueId = ids();
  const p1 = ein.planeGtgSatz({ uebung: pushup, tag: "2026-11-28", wiederholungen: 10 }, [], { zeit: "a", neueId });
  const r1 = ein.planeGtgSatzRueckgaengig(p1.eintrag.id, p1.durchgang.id, [p1.eintrag], { zeit: "b" });
  assert.deepEqual(r1.schreiben, [{ sammlung: "eintraege", id: p1.eintrag.id, loeschen: true }]);
  const p2 = ein.planeGtgSatz({ uebung: pushup, tag: "2026-11-28", wiederholungen: 12 }, [p1.eintrag], { zeit: "c", neueId });
  const r2 = ein.planeGtgSatzRueckgaengig(p2.eintrag.id, p2.durchgang.id, [p2.eintrag], { zeit: "d" });
  assert.equal(r2.schreiben.length, 1);
  assert.deepEqual(ein.gtgUebung(r2.schreiben[0].daten).durchgaenge.map((d) => d.werte.wiederholungen), [10]);
  // Schon entfernt oder Eintrag weg: nichts zu tun
  assert.deepEqual(ein.planeGtgSatzRueckgaengig("weg", "x", [], { zeit: "e" }).schreiben, []);
});

test("Starts auf dem Gerät gelten nur heute und nur für vorhandene Übungen, auch der alte Einzelstart", () => {
  const start = { uebung_id: pushup.id, datum: "2026-11-28", satzgroesse: 10 }, zweiter = { ...start, uebung_id: swing.id };
  assert.deepEqual(ein.gtgStarts(start, "2026-11-28", [pushup]), [start]); // Fassung 0.22.0 und älter
  assert.deepEqual(ein.gtgStarts([start, zweiter], "2026-11-28", [pushup, swing]), [start, zweiter]);
  assert.deepEqual(ein.gtgStarts([start, zweiter], "2026-11-28", [swing]), [zweiter]);
  assert.deepEqual(ein.gtgStarts([start], "2026-11-29", [pushup]), []);
  assert.deepEqual(ein.gtgStarts(null, "2026-11-28", [pushup]), []);
  assert.deepEqual(ein.gtgMitStart([start, zweiter], { ...start, satzgroesse: 12 }).map((s) => [s.uebung_id, s.satzgroesse]), [[swing.id, 10], [pushup.id, 12]]);
});

// ---------- Bearbeiten ----------

test("Bearbeiten: Zeilen ohne Haken werden verworfen, leere Übungen und Blöcke entfallen", () => {
  const entwurf = { id: "e1", art: "gtg", datum: "2026-11-28", bloecke: [
    { id: "b1", position: 0, uebungen: [{ id: "x1", position: 0, uebung_id: pushup.id, durchgaenge: [satz({ wiederholungen: 10 }), satz({ wiederholungen: 12 }, { abgehakt_am: null })] }] },
    { id: "b2", position: 1, uebungen: [{ id: "x2", position: 0, uebung_id: swing.id, durchgaenge: [satz({ wiederholungen: 20 }, { abgehakt_am: null })] }] },
  ] };
  const { eintrag: e } = ein.planeEintragSpeichern(entwurf, { zeit: "z" });
  assert.equal(e.bloecke.length, 1);
  assert.deepEqual(e.bloecke[0].uebungen[0].durchgaenge.map((d) => d.werte.wiederholungen), [10]);
  assert.equal(e.geaendert_am, "z");
  assert.equal(ein.offeneZeilenText(entwurf), "2 Sätze ohne Haken. Sie werden beim Speichern verworfen.");
});

test("Bearbeiten: ohne abgehakten Satz wird nicht gespeichert", () => {
  const entwurf = { id: "e1", bloecke: [{ id: "b1", uebungen: [{ id: "x1", durchgaenge: [satz({ wiederholungen: 10 }, { abgehakt_am: null })] }] }] };
  assert.throws(() => ein.planeEintragSpeichern(entwurf, { zeit: "z" }), /Kein abgehakter Satz/);
});

test("Bearbeiten: Blockdauer wird nicht neu berechnet", () => {
  const entwurf = { id: "e1", bloecke: [{ id: "b1", dauer_s: 600, dauer_quelle: "berechnet", uebungen: [{ id: "x1", durchgaenge: [satz({ wiederholungen: 10 })] }] }] };
  const { eintrag: e } = ein.planeEintragSpeichern(entwurf, { zeit: "z" });
  assert.equal(e.bloecke[0].dauer_s, 600);
});

test("Haken beim Bearbeiten: heute jetzt, an einem anderen Tag die jetzige Uhrzeit an jenem Tag", () => {
  const jetzt = new Date(2026, 10, 28, 9, 15, 0);
  assert.equal(ein.hakenZeit("2026-11-28", jetzt), jetzt.toISOString());
  const t = new Date(ein.hakenZeit("2026-11-20", jetzt));
  assert.deepEqual([t.getFullYear(), t.getMonth(), t.getDate(), t.getHours(), t.getMinutes()], [2026, 10, 20, 9, 15]);
});

// ---------- Schnelleintrag aus dem Verlauf ändern ----------

const laufAlt = () => ein.planeSchnelleintrag({ uebung: laufen, werte: { distanz_m: 6200, dauer_s: 2170 }, datum: "2026-11-27", notiz: "morgens" },
  { zeit: "2026-11-27T07:00:00.000Z", neueId: ids() }).eintrag;

test("Schnelleintrag ändern: dasselbe Dokument, Erstellung und Haken bleiben, Werte, Tag und Notiz neu", () => {
  const alt = laufAlt();
  const { schreiben, eintrag: e } = ein.planeSchnelleintragAendern(alt, { uebung: laufen, werte: { distanz_m: 8000, dauer_s: 2880 }, datum: "2026-11-26", notiz: "" }, { zeit: "z2" });
  assert.equal(schreiben.length, 1);
  assert.equal(e.id, alt.id);
  assert.equal(e.erstellt_am, alt.erstellt_am);
  assert.equal(e.geaendert_am, "z2");
  assert.equal(e.datum, "2026-11-26");
  assert.equal(e.notiz, undefined);
  const d = e.bloecke[0].uebungen[0].durchgaenge[0];
  assert.equal(d.id, alt.bloecke[0].uebungen[0].durchgaenge[0].id);
  assert.equal(d.abgehakt_am, "2026-11-27T07:00:00.000Z");
  assert.deepEqual(d.werte, { distanz_m: 8000, dauer_s: 2880 });
  assert.equal(e.dauer_s, 2880);
  assert.equal(e.dauer_quelle, "bloecke");
  assert.equal(e.bloecke[0].dauer_s, 2880);
});

test("Schnelleintrag ändern: Dauer entfällt, wenn keine mehr eingegeben ist", () => {
  const { eintrag: e } = ein.planeSchnelleintragAendern(laufAlt(), { uebung: laufen, werte: { distanz_m: 5000 }, datum: "2026-11-27" }, { zeit: "z" });
  assert.equal(e.dauer_s, undefined);
  assert.equal(e.dauer_quelle, undefined);
  assert.equal(e.bloecke[0].dauer_s, undefined);
  assert.equal(e.bloecke[0].dauer_quelle, undefined);
});

test("Schnelleintrag ändern: andere Übung übernimmt deren je Seite, Dauer fällt weg", () => {
  const { eintrag: e } = ein.planeSchnelleintragAendern(laufAlt(), { uebung: getup, werte: { gewicht_kg: 16, wiederholungen: 5 }, datum: "2026-11-27" }, { zeit: "z" });
  const x = e.bloecke[0].uebungen[0];
  assert.equal(x.uebung_id, getup.id);
  assert.equal(x.je_seite, true);
  assert.deepEqual(x.durchgaenge[0].werte, { gewicht_kg: 16, wiederholungen: 5 });
  assert.equal(e.dauer_s, undefined);
});

test("Schnelleintrag ändern: gleiche Übung behält gespeichertes je Seite und ausgeblendete Werte", () => {
  const mitDauer = { ...getup, messgroessen: ["gewicht_kg", "wiederholungen", "dauer_s"] };
  const alt = ein.planeSchnelleintrag({ uebung: mitDauer, werte: { gewicht_kg: 16, wiederholungen: 5, dauer_s: 60 }, datum: "2026-11-28" }, { zeit: "z", neueId: ids() }).eintrag;
  const ohneDauer = { ...getup, messgroessen: ["gewicht_kg", "wiederholungen"], je_seite: false }; // Dauer abgewählt
  const { eintrag: e } = ein.planeSchnelleintragAendern(alt, { uebung: ohneDauer, werte: { gewicht_kg: 20, wiederholungen: 5 }, datum: "2026-11-28" }, { zeit: "z2" });
  const x = e.bloecke[0].uebungen[0];
  assert.equal(x.je_seite, true);
  assert.deepEqual(x.durchgaenge[0].werte, { dauer_s: 60, gewicht_kg: 20, wiederholungen: 5 });
  assert.equal(e.dauer_s, 60); // ausgeblendete Dauer bleibt Trainingsdauer
});

test("Schnelleintrag ändern: unvollständiger Eintrag ergibt eine verständliche Meldung", () => {
  const leer = { id: "leer", art: "schnelleintrag", status: "fertig", datum: "2026-11-27", bloecke: [] };
  assert.throws(() => ein.planeSchnelleintragAendern(leer, { uebung: pushup, werte: { wiederholungen: 5 }, datum: "2026-11-27" }, { zeit: "z" }), /unvollständig/);
});

test("Schnelleintrag ändern: ohne Wert oder ohne Tag nicht möglich", () => {
  assert.throws(() => ein.planeSchnelleintragAendern(laufAlt(), { uebung: laufen, werte: {}, datum: "2026-11-27" }, { zeit: "z" }), /mindestens einen Wert/);
  assert.throws(() => ein.planeSchnelleintragAendern(laufAlt(), { uebung: laufen, werte: { distanz_m: 1 }, datum: "" }, { zeit: "z" }), /Tag/);
});

// ---------- Tag eines Grease-the-Groove-Tags ändern ----------

test("Tag wechseln: Datum und Uhrzeiten der Haken wandern auf den neuen Tag", () => {
  const h1 = new Date(2026, 10, 28, 0, 30).toISOString(), h2 = new Date(2026, 10, 28, 9, 5).toISOString();
  const e = { id: "g", art: "gtg", datum: "2026-11-28", bloecke: [{ uebungen: [{ durchgaenge: [satz({ wiederholungen: 10 }, { abgehakt_am: h1 }), satz({ wiederholungen: 10 }, { abgehakt_am: h2 }), satz({ wiederholungen: 5 }, { abgehakt_am: null })] }] }] };
  const n = ein.tagWechseln(e, "2026-11-27");
  assert.equal(n.datum, "2026-11-27");
  const ts = n.bloecke[0].uebungen[0].durchgaenge.map((d) => d.abgehakt_am && new Date(d.abgehakt_am));
  assert.deepEqual([ts[0].getDate(), ts[0].getHours(), ts[0].getMinutes()], [27, 0, 30]);
  assert.deepEqual([ts[1].getDate(), ts[1].getHours(), ts[1].getMinutes()], [27, 9, 5]);
  assert.equal(ts[2], null);
  assert.equal(e.datum, "2026-11-28"); // Vorlage unverändert
  assert.equal(ein.tagWechseln(e, "2026-11-28"), e);
});

test("Tag wechseln über den Monatswechsel", () => {
  const t = new Date(ein.aufTagVerschieben(new Date(2026, 11, 1, 23, 59).toISOString(), "2026-11-30"));
  assert.deepEqual([t.getMonth(), t.getDate(), t.getHours(), t.getMinutes()], [10, 30, 23, 59]);
});

test("Grease the Groove: nicht in die Zukunft und nicht auf einen Tag mit anderem Grease-the-Groove-Tag", () => {
  const liste = [{ id: "a", art: "gtg", datum: "2026-11-26" }, { id: "b", art: "gtg", datum: "2026-11-28" }, { id: "s", art: "schnelleintrag", datum: "2026-11-25" }];
  assert.equal(ein.gtgTagFehler("b", "2026-11-27", liste, "2026-11-28"), "");
  assert.equal(ein.gtgTagFehler("b", "2026-11-28", liste, "2026-11-28"), "");
  assert.equal(ein.gtgTagFehler("b", "2026-11-25", liste, "2026-11-28"), "");
  assert.match(ein.gtgTagFehler("b", "2026-11-26", liste, "2026-11-28"), /schon Grease the Groove/);
  assert.match(ein.gtgTagFehler("b", "2026-11-29", liste, "2026-11-28"), /Zukunft/);
  assert.match(ein.gtgTagFehler("b", "", liste, "2026-11-28"), /Tag/);
});
