import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import * as w from "../js/workout.js";
import { werteText } from "../js/eintrag.js";

const ids = () => { let n = 0; return () => "id" + ++n; };
const pushup = { id: "u-push", name: "Push-up", trainingsart_id: "t-kraft", messgroessen: ["wiederholungen"], je_seite: false };
const swing = { id: "u-swing", name: "Swing", trainingsart_id: "t-kraft", messgroessen: ["gewicht_kg", "wiederholungen"], je_seite: false };
const getup = { id: "u-getup", name: "Turkish Get-up", trainingsart_id: "t-kraft", messgroessen: ["gewicht_kg", "wiederholungen"], je_seite: true };
const plank = { id: "u-plank", name: "Plank", trainingsart_id: "t-kraft", messgroessen: ["dauer_s"], je_seite: false };

const T0 = "2026-12-20T09:00:00.000Z";
const ms = (iso) => Date.parse(iso);
const plus = (iso, sek) => new Date(ms(iso) + sek * 1000).toISOString();

/** Firestore lehnt `undefined` ab: kein Feld darf so im Dokument stehen. */
function ohneUndefined(x, pfad = "eintrag") {
  if (x === undefined) assert.fail(`${pfad} ist undefined`);
  if (x && typeof x === "object") for (const [k, v] of Object.entries(x)) ohneUndefined(v, `${pfad}.${k}`);
}

function gestartet(neueId = ids()) {
  return w.planeWorkoutStart({ datum: "2026-12-20" }, [], { zeit: T0, neueId }).eintrag;
}

// ---------- Start und Stoppuhr ----------

test("Spontan starten: laufendes Workout ohne Blöcke, Stoppuhr ab jetzt, ein Dokument", () => {
  const p = w.planeWorkoutStart({ datum: "2026-12-20" }, [], { zeit: T0, neueId: ids() });
  assert.equal(p.schreiben.length, 1);
  assert.equal(p.schreiben[0].sammlung, "eintraege");
  const e = p.eintrag;
  assert.equal(e.art, "workout");
  assert.equal(e.status, "laufend");
  assert.equal(e.startzeit, T0);
  assert.deepEqual(e.pausen, []);
  assert.deepEqual(e.bloecke, []);
  assert.equal(e.datum, "2026-12-20");
  ohneUndefined(e);
});

test("Starten nach „Workout anlegen“: Blöcke aus dem Entwurf, alle Zeilen offen, Stoppuhr erst jetzt", () => {
  const neueId = ids();
  let entwurf = w.neuerEntwurf();
  entwurf = w.blockHinzufuegen(entwurf, { format: "klassisch", uebung: swing, zeilen: [{ gewicht_kg: 24, wiederholungen: 20 }, { gewicht_kg: 24, wiederholungen: 20 }] }, neueId);
  entwurf = w.blockHinzufuegen(entwurf, { format: "einmal", uebung: plank, zeilen: [{ dauer_s: 60 }] }, neueId);
  entwurf.bloecke[0].uebungen[0].durchgaenge[0].abgehakt_am = "2026-12-20T08:00:00.000Z"; // darf im Entwurf nicht vorkommen
  const start = plus(T0, 900);
  const e = w.planeWorkoutStart({ datum: "2026-12-20", bloecke: entwurf.bloecke }, [], { zeit: start, neueId }).eintrag;
  assert.equal(e.startzeit, start);
  assert.equal(e.status, "laufend");
  assert.equal(e.bloecke.length, 2);
  assert.deepEqual(e.bloecke.map((b) => b.position), [0, 1]);
  assert.ok(e.bloecke.every((b) => b.uebungen.every((x) => x.durchgaenge.every((d) => d.abgehakt_am === null))));
  assert.deepEqual(e.bloecke[0].uebungen[0].durchgaenge[1].werte, { gewicht_kg: 24, wiederholungen: 20 });
  assert.equal(w.laufzeitSek(e, ms(plus(T0, 960))), 60, "Planungszeit zählt nicht");
  assert.equal(entwurf.bloecke[0].uebungen[0].durchgaenge[0].abgehakt_am, "2026-12-20T08:00:00.000Z", "Entwurf bleibt unverändert");
  ohneUndefined(e);
});

test("Höchstens ein laufendes Workout", () => {
  const e = gestartet();
  assert.equal(w.laufendesWorkout([e]), e);
  assert.throws(() => w.planeWorkoutStart({ datum: "2026-12-20" }, [e], { zeit: T0, neueId: ids() }), /läuft schon/);
  assert.equal(w.laufendesWorkout([{ ...e, status: "fertig" }]), null);
});

test("Stoppuhr: Anzeige = jetzt − Start − Pausen, offene Pause zählt bis jetzt", () => {
  let e = gestartet();
  assert.equal(w.laufzeitSek(e, ms(plus(T0, 600))), 600);
  e = w.pausieren(e, plus(T0, 600));
  assert.ok(w.istPausiert(e));
  assert.equal(w.pauseSeit(e), plus(T0, 600));
  assert.equal(w.laufzeitSek(e, ms(plus(T0, 900))), 600); // während der Pause steht die Uhr
  ohneUndefined(e); // offene Pause: ende = null
  assert.equal(e.pausen[0].ende, null);
  e = w.weiter(e, plus(T0, 1200));
  assert.ok(!w.istPausiert(e));
  assert.equal(w.laufzeitSek(e, ms(plus(T0, 1800))), 1200); // 30 Minuten minus 10 Minuten Pause
  e = w.pausieren(e, plus(T0, 1800));
  e = w.weiter(e, plus(T0, 1860));
  assert.equal(w.laufzeitSek(e, ms(plus(T0, 2000))), 2000 - 600 - 60);
});

test("Stoppuhr: doppeltes Pause bzw. Weiter ändert nichts", () => {
  let e = w.pausieren(gestartet(), plus(T0, 60));
  assert.equal(w.pausieren(e, plus(T0, 120)).pausen.length, 1);
  const f = w.weiter(e, plus(T0, 120));
  assert.equal(w.weiter(f, plus(T0, 180)), f);
});

test("Stoppuhr: mit Endzeit zählt nur bis zum Ende, nie negativ", () => {
  const e = { ...gestartet(), endzeit: plus(T0, 300) };
  assert.equal(w.laufzeitSek(e, ms(plus(T0, 9999))), 300);
  assert.equal(w.laufzeitSek(gestartet(), ms(T0) - 5000), 0);
});

// ---------- Werte vom letzten Mal ----------

const workoutMit = (id, uebung, saetze, { art = "workout", zeit = "2026-12-10T10:00:00.000Z", datum = "2026-12-10" } = {}) => ({
  id, art, status: "fertig", datum, erstellt_am: zeit,
  bloecke: [{ id: id + "-b", format: "klassisch", uebungen: [{ id: id + "-x", uebung_id: uebung.id, je_seite: !!uebung.je_seite,
    durchgaenge: saetze.map((s, i) => ({ id: `${id}-d${i}`, werte: s.werte, aufwaermsatz: !!s.aufw, abgehakt_am: s.offen ? null : plus(zeit, i * 60) })) }] }],
});

test("Werte vom letzten Mal: aus dem letzten Workout, alle gemachten Sätze ohne Aufwärmsätze und offene Zeilen", () => {
  const alt = workoutMit("w1", swing, [{ werte: { gewicht_kg: 16, wiederholungen: 20 } }]);
  const neu = workoutMit("w2", swing, [
    { werte: { gewicht_kg: 8, wiederholungen: 10 }, aufw: true },
    { werte: { gewicht_kg: 24, wiederholungen: 20 } },
    { werte: { gewicht_kg: 24, wiederholungen: 15 } },
    { werte: { gewicht_kg: 24, wiederholungen: 15 }, offen: true },
  ], { zeit: "2026-12-15T10:00:00.000Z", datum: "2026-12-15" });
  const l = w.werteVomLetztenMal(swing, [neu, alt]);
  assert.deepEqual(l.saetze, [{ gewicht_kg: 24, wiederholungen: 20 }, { gewicht_kg: 24, wiederholungen: 15 }]);
  assert.equal(l.ausWorkout, true);
  assert.equal(l.datum, "2026-12-15");
});

test("Werte vom letzten Mal: Workout schlägt späteren Grease-the-Groove- oder Schnelleintrag-Satz", () => {
  const training = workoutMit("w1", pushup, [{ werte: { wiederholungen: 20 } }, { werte: { wiederholungen: 20 } }, { werte: { wiederholungen: 18 } }]);
  const gtg = workoutMit("g1", pushup, [{ werte: { wiederholungen: 10 } }], { art: "gtg", zeit: "2026-12-18T08:00:00.000Z", datum: "2026-12-18" });
  const l = w.werteVomLetztenMal(pushup, [gtg, training]);
  assert.equal(l.ausWorkout, true);
  assert.deepEqual(l.saetze.map((s) => s.wiederholungen), [20, 20, 18]);
});

test("Werte vom letzten Mal: ohne Workout nur der letzte Satz überhaupt", () => {
  const s1 = workoutMit("s1", pushup, [{ werte: { wiederholungen: 40 } }], { art: "schnelleintrag", zeit: "2026-12-01T10:00:00.000Z" });
  const g1 = workoutMit("g1", pushup, [{ werte: { wiederholungen: 10 } }, { werte: { wiederholungen: 12 } }], { art: "gtg", zeit: "2026-12-05T10:00:00.000Z" });
  const l = w.werteVomLetztenMal(pushup, [s1, g1]);
  assert.equal(l.ausWorkout, false);
  assert.deepEqual(l.saetze, [{ wiederholungen: 12 }]);
  assert.equal(w.werteVomLetztenMal(swing, [s1, g1]), null);
});

test("Werte vom letzten Mal: auch früher im selben laufenden Workout, nur Messgrößen der Übung", () => {
  let e = gestartet();
  e = w.blockHinzufuegen(e, { format: "klassisch", uebung: swing, zeilen: [{ gewicht_kg: 20, wiederholungen: 10, distanz_m: 5 }] }, ids());
  const d = e.bloecke[0].uebungen[0].durchgaenge[0];
  e = w.hakenUmschalten(e, d.id, plus(T0, 60));
  const l = w.werteVomLetztenMal(swing, [e]);
  assert.deepEqual(l.saetze, [{ gewicht_kg: 20, wiederholungen: 10 }]);
});

test("Plan-Vorschlag (Klassisch): Sätze und Werte vom letzten Workout, sonst 3 Sätze und leere Felder", () => {
  const training = workoutMit("w1", swing, [{ werte: { gewicht_kg: 24, wiederholungen: 20 } }, { werte: { gewicht_kg: 24, wiederholungen: 15 } }]);
  assert.deepEqual(w.planVorschlag(swing, [training]), { saetze: 2, werte: { gewicht_kg: 24, wiederholungen: 15 } });
  assert.deepEqual(w.planVorschlag(swing, []), { saetze: 3, werte: {} });
  const schnell = workoutMit("s1", swing, [{ werte: { gewicht_kg: 16, wiederholungen: 50 } }], { art: "schnelleintrag" });
  assert.deepEqual(w.planVorschlag(swing, [schnell]), { saetze: 3, werte: { gewicht_kg: 16, wiederholungen: 50 } });
});

test("Zeilen je Format: Einmal eine Zeile, Frei alle Sätze vom letzten Mal, Klassisch aus dem Plan", () => {
  const training = workoutMit("w1", pushup, [{ werte: { wiederholungen: 20 } }, { werte: { wiederholungen: 15 } }]);
  assert.deepEqual(w.zeilenFuerFormat("einmal", pushup, [training]), [{ wiederholungen: 15 }]);
  assert.deepEqual(w.zeilenFuerFormat("frei", pushup, [training]), [{ wiederholungen: 20 }, { wiederholungen: 15 }]);
  assert.deepEqual(w.zeilenFuerFormat("frei", pushup, []), [{}]);
  assert.deepEqual(w.zeilenFuerFormat("einmal", plank, []), [{}]);
  assert.deepEqual(w.zeilenFuerFormat("klassisch", pushup, [], { saetze: 4, werte: { wiederholungen: 12, gewicht_kg: 8 } }),
    Array(4).fill({ wiederholungen: 12 }));
  assert.equal(w.zeilenFuerFormat("klassisch", pushup, [], { saetze: 0, werte: {} }).length, 1);
});

// ---------- Blöcke und Zeilen ----------

test("Block hinzufügen: Format, Ablauf nacheinander, je Seite aus der Übung, offene Zeilen", () => {
  const neueId = ids();
  let e = gestartet(neueId);
  e = w.blockHinzufuegen(e, { format: "klassisch", uebung: getup, zeilen: [{ gewicht_kg: 16, wiederholungen: 3 }, { gewicht_kg: 16, wiederholungen: 3 }] }, neueId);
  e = w.blockHinzufuegen(e, { format: "einmal", uebung: plank, zeilen: [{ dauer_s: 45 }, { dauer_s: 60 }] }, neueId);
  assert.equal(e.bloecke.length, 2);
  const [b1, b2] = e.bloecke;
  assert.deepEqual([b1.position, b2.position], [0, 1]);
  assert.equal(b1.format, "klassisch");
  assert.equal(b1.ablauf, "nacheinander");
  assert.equal(b1.uebungen[0].je_seite, true);
  assert.equal(b1.uebungen[0].durchgaenge.length, 2);
  assert.ok(b1.uebungen[0].durchgaenge.every((d) => d.abgehakt_am === null && d.aufwaermsatz === false));
  assert.equal(b2.uebungen[0].durchgaenge.length, 1, "Einmal: genau ein Durchgang");
  assert.throws(() => w.uebungHinzufuegen(e, b2.id, { uebung: pushup, zeilen: [{}] }, neueId), /genau eine Übung/);
  ohneUndefined(e);
});

test("+ Übung, + Satz und + Runde übernehmen die Werte der letzten Zeile (ohne Aufwärmsatz)", () => {
  const neueId = ids();
  let e = gestartet(neueId);
  e = w.blockHinzufuegen(e, { format: "klassisch", uebung: swing, zeilen: [{ gewicht_kg: 24, wiederholungen: 20 }] }, neueId);
  const b = e.bloecke[0];
  e = w.uebungHinzufuegen(e, b.id, { uebung: pushup, zeilen: [{ wiederholungen: 10 }, { wiederholungen: 8 }] }, neueId);
  const [xs, xp] = e.bloecke[0].uebungen;
  assert.equal(xp.position, 1);
  e = w.zeileHinzufuegen(e, xs.id, neueId);
  assert.deepEqual(e.bloecke[0].uebungen[0].durchgaenge[1].werte, { gewicht_kg: 24, wiederholungen: 20 });
  // Letzte Zeile als Aufwärmsatz markiert: die neue Zeile nimmt die letzte echte.
  e = w.aufwaermsatzUmschalten(e, e.bloecke[0].uebungen[1].durchgaenge[1].id);
  e = w.rundeHinzufuegen(e, b.id, neueId);
  assert.equal(e.bloecke[0].uebungen[0].durchgaenge.length, 3);
  assert.equal(e.bloecke[0].uebungen[1].durchgaenge.length, 3);
  assert.deepEqual(e.bloecke[0].uebungen[1].durchgaenge[2].werte, { wiederholungen: 10 });
  assert.equal(e.bloecke[0].uebungen[1].durchgaenge[2].abgehakt_am, null);
  ohneUndefined(e);
});

test("Einmal hat kein + Satz", () => {
  const neueId = ids();
  let e = w.blockHinzufuegen(gestartet(neueId), { format: "einmal", uebung: plank, zeilen: [{}] }, neueId);
  assert.throws(() => w.zeileHinzufuegen(e, e.bloecke[0].uebungen[0].id, neueId), /genau einen Durchgang/);
});

test("Runden im Wechsel: Reihenfolge nach Stelle in der Liste, ungleiche Satzzahlen, Aufwärmsatz ohne Nummer", () => {
  const block = { uebungen: [
    { id: "a", durchgaenge: [{ id: "a1", aufwaermsatz: true }, { id: "a2" }, { id: "a3" }] },
    { id: "b", durchgaenge: [{ id: "b1" }, { id: "b2" }] },
  ] };
  const r = w.runden(block);
  assert.equal(r.length, 3);
  assert.deepEqual(r.map((x) => x.nr), [1, 2, 3]);
  assert.deepEqual(r[0].zeilen.map((z) => z.d.id), ["a1", "b1"]);
  assert.deepEqual(r[1].zeilen.map((z) => z.d.id), ["a2", "b2"]);
  assert.deepEqual(r[2].zeilen.map((z) => z.d.id), ["a3"]);
  assert.deepEqual(r[0].zeilen.map((z) => z.satzNr), [0, 1]);
  assert.deepEqual(r[1].zeilen.map((z) => z.satzNr), [1, 2]);
  assert.deepEqual(w.runden({ uebungen: [] }), []);
});

test("Ablauf, Notiz und Bezeichnung am Block; leerer Text entfernt das Feld", () => {
  const neueId = ids();
  let e = w.blockHinzufuegen(gestartet(neueId), { format: "frei", uebung: pushup, zeilen: [{}] }, neueId);
  const id = e.bloecke[0].id;
  e = w.ablaufSetzen(e, id, "im_wechsel");
  assert.equal(e.bloecke[0].ablauf, "im_wechsel");
  assert.throws(() => w.ablaufSetzen(e, id, "kreuz"));
  e = w.blockText(e, id, "notiz", "  3 Runden auf Zeit ");
  e = w.blockText(e, id, "bezeichnung", "Finisher");
  assert.equal(e.bloecke[0].notiz, "3 Runden auf Zeit");
  assert.equal(e.bloecke[0].bezeichnung, "Finisher");
  e = w.blockText(e, id, "notiz", "  ");
  assert.ok(!("notiz" in e.bloecke[0]));
  ohneUndefined(e);
});

test("Block löschen und Zeile löschen; leere Übung und leerer Block entfallen", () => {
  const neueId = ids();
  let e = gestartet(neueId);
  e = w.blockHinzufuegen(e, { format: "klassisch", uebung: swing, zeilen: [{ wiederholungen: 1 }, { wiederholungen: 2 }] }, neueId);
  e = w.blockHinzufuegen(e, { format: "einmal", uebung: plank, zeilen: [{ dauer_s: 30 }] }, neueId);
  const [b1, b2] = e.bloecke;
  let f = w.zeileLoeschen(e, b1.uebungen[0].durchgaenge[0].id);
  assert.equal(f.bloecke[0].uebungen[0].durchgaenge.length, 1);
  f = w.zeileLoeschen(f, b2.uebungen[0].durchgaenge[0].id);
  assert.equal(f.bloecke.length, 1, "Block ohne Zeile entfällt");
  f = w.blockLoeschen(e, b1.id);
  assert.deepEqual(f.bloecke.map((b) => [b.id, b.position]), [[b2.id, 0]]);
  assert.throws(() => w.blockLoeschen(f, b1.id), /gibt es nicht mehr/);
});

// ---------- Abhaken ----------

test("Haken übernimmt die Werte mit Uhrzeit, ein zweiter Tipp nimmt ihn zurück; ohne Wert kein Haken", () => {
  const neueId = ids();
  let e = w.blockHinzufuegen(gestartet(neueId), { format: "klassisch", uebung: swing, zeilen: [{ gewicht_kg: 24, wiederholungen: 20 }, {}] }, neueId);
  const [d1, d2] = e.bloecke[0].uebungen[0].durchgaenge;
  const t = plus(T0, 300);
  e = w.hakenUmschalten(e, d1.id, t);
  assert.equal(w.findeZeile(e, d1.id).d.abgehakt_am, t);
  assert.deepEqual(w.findeZeile(e, d1.id).d.werte, { gewicht_kg: 24, wiederholungen: 20 });
  e = w.hakenUmschalten(e, d1.id, plus(T0, 400));
  assert.equal(w.findeZeile(e, d1.id).d.abgehakt_am, null);
  assert.throws(() => w.hakenUmschalten(e, d2.id, t), { message: w.OHNE_WERT });
  // Kein automatisches Abhaken beim Ändern eines Werts.
  e = w.werteSetzen(e, { [d2.id]: { wiederholungen: 12 } }, () => ["gewicht_kg", "wiederholungen"]);
  assert.equal(w.findeZeile(e, d2.id).d.abgehakt_am, null);
  assert.deepEqual(w.findeZeile(e, d2.id).d.werte, { wiederholungen: 12 });
});

test("Werte setzen: Werte ausgeblendeter Messgrößen bleiben, verschwundene Zeilen werden übergangen", () => {
  const neueId = ids();
  let e = w.blockHinzufuegen(gestartet(neueId), { format: "frei", uebung: swing, zeilen: [{ wiederholungen: 5 }] }, neueId);
  const d = e.bloecke[0].uebungen[0].durchgaenge[0];
  e.bloecke[0].uebungen[0].durchgaenge[0].werte.distanz_m = 100; // alter Wert einer abgewählten Messgröße
  e = w.werteSetzen(e, { [d.id]: { gewicht_kg: 16, wiederholungen: 7 }, gibtsnicht: { wiederholungen: 1 } }, () => ["gewicht_kg", "wiederholungen"]);
  assert.deepEqual(w.findeZeile(e, d.id).d.werte, { distanz_m: 100, gewicht_kg: 16, wiederholungen: 7 });
});

test("Alle abhaken: offene Zeilen mit Wert bekommen dieselbe Uhrzeit, Zeilen ohne Wert bleiben offen, gemachte bleiben", () => {
  const neueId = ids();
  let e = w.blockHinzufuegen(gestartet(neueId), { format: "klassisch", uebung: pushup, zeilen: [{ wiederholungen: 10 }, { wiederholungen: 10 }, {}] }, neueId);
  const [d1] = e.bloecke[0].uebungen[0].durchgaenge;
  e = w.hakenUmschalten(e, d1.id, plus(T0, 60));
  const r = w.alleAbhaken(e, e.bloecke[0].id, plus(T0, 600));
  assert.equal(r.abgehakt, 1);
  assert.equal(r.ohneWert, 1);
  const ds = r.eintrag.bloecke[0].uebungen[0].durchgaenge;
  assert.deepEqual(ds.map((d) => d.abgehakt_am), [plus(T0, 60), plus(T0, 600), null]);
  assert.ok(w.hatOffeneZeilen(r.eintrag.bloecke[0]));
});

test("Einmal mit Dauer: Zeit übernehmen zählt ab Start, ohne Pausen", () => {
  const neueId = ids();
  let e = w.blockHinzufuegen(gestartet(neueId), { format: "einmal", uebung: plank, zeilen: [{}] }, neueId);
  e = w.pausieren(e, plus(T0, 300));
  e = w.weiter(e, plus(T0, 360));
  e = w.blockzeitUebernehmen(e, e.bloecke[0].id, ms(plus(T0, 660)));
  assert.deepEqual(e.bloecke[0].uebungen[0].durchgaenge[0].werte, { dauer_s: 600 });
  assert.equal(e.bloecke[0].uebungen[0].durchgaenge[0].abgehakt_am, null, "nicht automatisch abgehakt");
});

test("Text zu den Werten vom letzten Mal", () => {
  const wt = (x) => Object.values(x).join("/");
  assert.equal(w.letztesMalText({ saetze: [{ wiederholungen: 10 }, { wiederholungen: 10 }, { wiederholungen: 10 }] }, wt), "3 × 10");
  assert.equal(w.letztesMalText({ saetze: [{ wiederholungen: 10 }, { wiederholungen: 8 }] }, wt), "10, 8");
  assert.equal(w.letztesMalText({ saetze: [{ wiederholungen: 50 }] }, wt), "50");
  assert.equal(w.letztesMalText(null, wt), "");
});

// ---------- Service Worker ----------

test("Jede Datei in js/ steht in DATEIEN des Service Workers (sonst fehlt sie offline)", () => {
  const sw = readFileSync(new URL("../sw.js", import.meta.url), "utf8");
  for (const f of readdirSync(new URL("../js/", import.meta.url)).filter((f) => f.endsWith(".js"))) {
    assert.ok(sw.includes(`"./js/${f}"`), `js/${f} fehlt in DATEIEN in sw.js`);
  }
});

// ---------- Fertig und Abschluss (Teilschritt 2) ----------

/** Workout mit Block 1 Swing 3 Sätze (Haken bei +60, +120, +180 s) und Block 2 Plank einmal (Haken +400 s). */
function trainiert() {
  const neueId = ids();
  let e = gestartet(neueId);
  e = w.blockHinzufuegen(e, { format: "klassisch", uebung: swing, zeilen: [{ gewicht_kg: 24, wiederholungen: 10 }, { gewicht_kg: 24, wiederholungen: 10 }, { gewicht_kg: 24, wiederholungen: 10 }] }, neueId);
  e = w.blockHinzufuegen(e, { format: "einmal", uebung: plank, zeilen: [{ dauer_s: 60 }] }, neueId);
  const [a, b, c] = e.bloecke[0].uebungen[0].durchgaenge;
  e = w.hakenUmschalten(e, a.id, plus(T0, 60));
  e = w.hakenUmschalten(e, b.id, plus(T0, 120));
  e = w.hakenUmschalten(e, c.id, plus(T0, 180));
  e = w.hakenUmschalten(e, e.bloecke[1].uebungen[0].durchgaenge[0].id, plus(T0, 400));
  return e;
}

test("Fertig setzt das Ende und beendet eine laufende Pause; Abschluss wird angezeigt", () => {
  let e = w.pausieren(gestartet(), plus(T0, 600));
  e = w.beenden(e, plus(T0, 900));
  assert.equal(e.endzeit, plus(T0, 900));
  assert.deepEqual(e.pausen, [{ beginn: plus(T0, 600), ende: plus(T0, 900) }]);
  assert.ok(w.istBeendet(e));
  assert.equal(w.laufzeitSek(e, ms(plus(T0, 5000))), 600, "Uhr steht nach Fertig");
  ohneUndefined(e);
});

test("Ende vor einer Pause: spätere Pause entfällt, laufende wird abgeschnitten", () => {
  let e = w.pausieren(gestartet(), plus(T0, 600));
  e = w.beenden(e, plus(T0, 300));
  assert.deepEqual(e.pausen, []);
  assert.equal(w.laufzeitSek(e), 300);
});

test("Weiter trainieren: Zeit seit Fertig zählt als Pause, Uhr läuft weiter, wo sie stand", () => {
  let e = w.beenden(gestartet(), plus(T0, 900));
  e = w.weiterTrainieren(e, plus(T0, 960));
  assert.equal(e.endzeit, undefined);
  assert.ok(!w.istBeendet(e));
  assert.equal(w.laufzeitSek(e, ms(plus(T0, 960))), 900);
  assert.equal(w.laufzeitSek(e, ms(plus(T0, 1020))), 960);
  ohneUndefined(e);
});

test("Vergessen zu stoppen: nach 3 Stunden offen oder 1 Stunde Pause, Vorschlag letzter Haken", () => {
  const e = trainiert();
  assert.equal(w.vergessenZuStoppen(e, ms(plus(T0, 3 * 3600))), null);
  const v = w.vergessenZuStoppen(e, ms(plus(T0, 3 * 3600 + 1)));
  assert.deepEqual(v, { grund: "offen", vorschlag: plus(T0, 400) });
  // „Läuft noch“ bestätigt: Grenze zählt ab dort neu
  assert.equal(w.vergessenZuStoppen(e, ms(plus(T0, 4 * 3600)), plus(T0, 3 * 3600 + 10)), null);
  // Pause länger als 1 Stunde
  const p = w.pausieren(e, plus(T0, 500));
  assert.equal(w.vergessenZuStoppen(p, ms(plus(T0, 500 + 3600))), null);
  assert.equal(w.vergessenZuStoppen(p, ms(plus(T0, 500 + 3601))).grund, "pause");
  // ohne Haken: Beginn der Pause, sonst kein Vorschlag
  assert.equal(w.vergessenZuStoppen(w.pausieren(gestartet(), plus(T0, 50)), ms(plus(T0, 3700))).vorschlag, plus(T0, 50));
  assert.equal(w.vergessenZuStoppen(gestartet(), ms(plus(T0, 4 * 3600))).vorschlag, null);
  // beendet: keine Frage
  assert.equal(w.vergessenZuStoppen(w.beenden(e, plus(T0, 500)), ms(plus(T0, 9 * 3600))), null);
});

test("Blockdauer: letzter Haken minus letzter Haken davor, erster ab Start, Einmal aus der Dauer im Satz", () => {
  const e = trainiert();
  assert.deepEqual(w.blockdauern(e), [180, 60]);
  // Pause im Block wird abgezogen
  const mitPause = { ...e, pausen: [{ beginn: plus(T0, 100), ende: plus(T0, 130) }] };
  assert.deepEqual(w.blockdauern(mitPause), [150, 60]);
});

test("Blockdauer: keine bei gesammeltem Abhaken (alle innerhalb 10 s) und bei Haken gegen die Reihenfolge", () => {
  const neueId = ids();
  let e = gestartet(neueId);
  e = w.blockHinzufuegen(e, { format: "klassisch", uebung: pushup, zeilen: [{ wiederholungen: 10 }, { wiederholungen: 10 }] }, neueId);
  e = w.blockHinzufuegen(e, { format: "klassisch", uebung: swing, zeilen: [{ gewicht_kg: 16, wiederholungen: 10 }] }, neueId);
  e = w.alleAbhaken(e, e.bloecke[0].id, plus(T0, 600)).eintrag;
  e = w.hakenUmschalten(e, e.bloecke[1].uebungen[0].durchgaenge[0].id, plus(T0, 300));
  assert.deepEqual(w.blockdauern(e), [null, null]);
  // Ein einzelner Haken ist kein gesammeltes Abhaken
  let f = gestartet(neueId);
  f = w.blockHinzufuegen(f, { format: "klassisch", uebung: pushup, zeilen: [{ wiederholungen: 10 }] }, neueId);
  f = w.hakenUmschalten(f, f.bloecke[0].uebungen[0].durchgaenge[0].id, plus(T0, 90));
  assert.deepEqual(w.blockdauern(f), [90]);
});

test("Zeit übernehmen im späteren Block: ab dem letzten Haken, ohne Pausen danach", () => {
  const e = trainiert(); // letzter Haken bei 400
  assert.equal(w.blockzeitSek(e, ms(plus(T0, 580))), 180);
  const p = w.weiter(w.pausieren(e, plus(T0, 450)), plus(T0, 510));
  assert.equal(w.blockzeitSek(p, ms(plus(T0, 580))), 120);
  assert.equal(w.blockzeitSek(w.pausieren(e, plus(T0, 450)), ms(plus(T0, 999))), 50, "steht während der Pause");
});

test("Pausenzeit: laufende Pause und Summe", () => {
  let e = w.weiter(w.pausieren(gestartet(), plus(T0, 100)), plus(T0, 160));
  assert.equal(w.pauseLaeuftSek(e, ms(plus(T0, 200))), 0);
  e = w.pausieren(e, plus(T0, 300));
  assert.equal(w.pauseLaeuftSek(e, ms(plus(T0, 330))), 30);
  assert.equal(w.pausenSek(e, ms(plus(T0, 330))), 90);
  assert.equal(w.pausenSek(w.beenden(e, plus(T0, 400)), ms(plus(T0, 9999))), 160);
});

// Blöcke nur mit dem, was die Blockdauer braucht: [format, [Haken in s, Werte], …]
const zeitWorkout = (bloecke, extra = {}) => ({ startzeit: T0, pausen: [], ...extra, bloecke: bloecke.map(([format, ...ds]) => ({
  format, uebungen: [{ durchgaenge: ds.map(([s, werte = { wiederholungen: 5 }]) => ({ abgehakt_am: plus(T0, s), werte })) }] })) });

test("Blockdauer: Lauf erst am Ende abgehakt (Training vom 30.12.2026)", () => {
  const lauf = ["klassisch", [3765, { distanz_m: 5000, dauer_s: 2157 }]];
  const kraft = ["klassisch", [2460], [2700], [3540]];
  const dehnen = ["einmal", [3766, { dauer_s: 180 }]];
  assert.deepEqual(w.blockdauern(zeitWorkout([lauf, kraft, dehnen])), [2157, 3540 - 2157, 180]);
  // so war es wirklich: Lauf und Dehnen mit „Alle abhaken“ im Abschluss, Haken = Ende
  const amEnde = [["klassisch", [3765, { dauer_s: 2157 }]], kraft, ["einmal", [3765, { dauer_s: 180 }]]];
  assert.deepEqual(w.blockdauern(zeitWorkout(amEnde, { endzeit: plus(T0, 3765) })), [2157, 3540 - 2157, 180]);
  // Pause zwischen Lauf und Kraft zählt nicht
  assert.deepEqual(w.blockdauern(zeitWorkout([lauf, kraft], { pausen: [{ beginn: plus(T0, 2200), ende: plus(T0, 2300) }] })), [2157, 3540 - 2157 - 100]);
  // rechtzeitig abgehakt: der Haken gilt als Beginn des nächsten Blocks
  assert.deepEqual(w.blockdauern(zeitWorkout([["klassisch", [2200, { dauer_s: 2157 }]], kraft])), [2157, 1340]);
});

test("Blockdauer: nachgeholter Lauf länger als die Zeit davor oder ohne Dauer: ab dem ersten Haken (Micha, 31.12.2026)", () => {
  const kraft = ["klassisch", [27.2], [47.4]], pausen = [{ beginn: plus(T0, 4.8), ende: plus(T0, 21.2) }];
  assert.deepEqual(w.blockdauern(zeitWorkout([["einmal", [53.3, { dauer_s: 50 }]], kraft], { pausen })), [50, 20]);
  assert.deepEqual(w.blockdauern(zeitWorkout([["einmal", [53.3, { distanz_m: 1000 }]], kraft], { pausen })), [null, 20]);
  // passt die Dauer, zählt weiter die Zeit nach dem Lauf
  assert.deepEqual(w.blockdauern(zeitWorkout([["einmal", [53.3, { dauer_s: 5 }]], kraft], { pausen })), [5, 26]);
});

test("Blockdauer: ein vergessener Satz nachgeholt, Block später gemacht, Blöcke im Wechsel", () => {
  assert.deepEqual(w.blockdauern(zeitWorkout([["klassisch", [60], [180], [900]], ["klassisch", [300], [600]]])), [180, 420]);
  assert.deepEqual(w.blockdauern(zeitWorkout([["klassisch", [700], [900]], ["klassisch", [300], [600]]])), [300, 600]);
  assert.deepEqual(w.blockdauern(zeitWorkout([["klassisch", [60], [400], [900]], ["klassisch", [300], [600]]])), [null, null]);
});

test("Blockdauer: Alle abhaken im Abschluss", () => {
  const ende = { endzeit: plus(T0, 1000) };
  // nur der letzte Satz des letzten Blocks fehlte: Block läuft bis zum Ende
  assert.deepEqual(w.blockdauern(zeitWorkout([["klassisch", [60], [180]], ["klassisch", [300], [1000]]], ende)), [180, 820]);
  // „So beenden“: Ende = letzter Haken, der echt gesetzt wurde
  assert.deepEqual(w.blockdauern(zeitWorkout([["klassisch", [60], [180]], ["klassisch", [1000]]], ende)), [180, 820]);
  // nichts einzeln abgehakt: keine Blockdauer
  assert.deepEqual(w.blockdauern(zeitWorkout([["klassisch", [1000]], ["klassisch", [1000], [1000]]], ende)), [null, null]);
  // Satz in Block 1 vergessen, Block 2 gar nicht abgehakt
  assert.deepEqual(w.blockdauern(zeitWorkout([["klassisch", [60], [180], [1000]], ["klassisch", [1000]]], ende)), [180, null]);
});

test("Abschluss: offene Zeilen verworfen, Blockdauer, Stoppuhr-Dauer, fertig, ein Dokument", () => {
  const neueId = ids();
  let e = trainiert();
  e = w.zeileHinzufuegen(e, e.bloecke[0].uebungen[0].id, neueId); // offen
  e = w.blockHinzufuegen(e, { format: "klassisch", uebung: pushup, zeilen: [{ wiederholungen: 10 }] }, neueId); // ganz offen
  assert.deepEqual(w.offeneUebungen(e), [{ uebung_id: "u-swing", offen: 1 }, { uebung_id: "u-push", offen: 1 }]);
  e = w.beenden(e, plus(T0, 1800));
  const p = w.planeAbschluss(e, { dauer_s: null, datum: "2026-12-20", name: "  Kettlebell ", notiz: "" }, { zeit: plus(T0, 1900), heute: "2026-12-20" });
  assert.equal(p.schreiben.length, 1);
  const f = p.eintrag;
  assert.equal(f.status, "fertig");
  assert.equal(f.dauer_s, 1800);
  assert.equal(f.dauer_quelle, "stoppuhr");
  assert.equal(f.name, "Kettlebell");
  assert.equal(f.notiz, undefined);
  assert.equal(f.bloecke.length, 2);
  assert.equal(f.bloecke[0].uebungen[0].durchgaenge.length, 3);
  assert.deepEqual(f.bloecke.map((b) => [b.dauer_s, b.dauer_quelle]), [[180, "berechnet"], [60, "berechnet"]]);
  assert.deepEqual(f.bloecke.map((b) => b.position), [0, 1]);
  ohneUndefined(f);
});

test("Abschluss: geänderte Dauer gilt als eingegeben, gleiche als Stoppuhr", () => {
  const e = w.beenden(trainiert(), plus(T0, 1800));
  const z = { zeit: plus(T0, 1900), heute: "2026-12-20" };
  assert.equal(w.planeAbschluss(e, { dauer_s: 2700, datum: "2026-12-20" }, z).eintrag.dauer_quelle, "eingegeben");
  assert.equal(w.planeAbschluss(e, { dauer_s: 2700, datum: "2026-12-20" }, z).eintrag.dauer_s, 2700);
  assert.equal(w.planeAbschluss(e, { dauer_s: 1800, datum: "2026-12-20" }, z).eintrag.dauer_quelle, "stoppuhr");
  assert.throws(() => w.planeAbschluss(e, { dauer_s: 0, datum: "2026-12-20" }, z));
  assert.throws(() => w.planeAbschluss(e, { datum: "2026-12-21" }, z), /Zukunft/);
});

test("Abschluss an einem anderen Tag: Start, Ende, Pausen und Haken wandern mit gleicher Uhrzeit", () => {
  let e = w.pausieren(trainiert(), plus(T0, 500));
  e = w.weiter(e, plus(T0, 560));
  e = w.beenden(e, plus(T0, 1800));
  const f = w.planeAbschluss(e, { datum: "2026-12-18" }, { zeit: plus(T0, 1900), heute: "2026-12-20" }).eintrag;
  const zwei = (iso) => new Date(ms(iso) - 2 * 86400000).toISOString();
  assert.equal(f.datum, "2026-12-18");
  assert.equal(f.startzeit, zwei(T0));
  assert.equal(f.endzeit, zwei(plus(T0, 1800)));
  assert.deepEqual(f.pausen, [{ beginn: zwei(plus(T0, 500)), ende: zwei(plus(T0, 560)) }]);
  assert.equal(f.bloecke[0].uebungen[0].durchgaenge[0].abgehakt_am, zwei(plus(T0, 60)));
  assert.equal(f.dauer_s, 1740);
  assert.deepEqual(f.bloecke.map((b) => b.dauer_s), [180, 60]);
});

test("Abschluss ohne jeden Haken: Workout ohne Blöcke, zählt nur mit der Dauer", () => {
  const neueId = ids();
  let e = gestartet(neueId);
  e = w.blockHinzufuegen(e, { format: "klassisch", uebung: pushup, zeilen: [{ wiederholungen: 10 }] }, neueId);
  assert.ok(!w.hatHaken(e));
  e = w.beenden(e, plus(T0, 1200));
  const f = w.planeAbschluss(e, { datum: "2026-12-20" }, { zeit: plus(T0, 1300), heute: "2026-12-20" }).eintrag;
  assert.deepEqual(f.bloecke, []);
  assert.equal(f.dauer_s, 1200);
  assert.throws(() => w.planeAbschluss(gestartet(), { datum: "2026-12-20" }, { zeit: T0 }), /Fertig/);
});

test("Alle abhaken im Abschluss: alle Blöcke, Uhrzeit des Endes, Zeilen ohne Wert bleiben offen", () => {
  const neueId = ids();
  let e = gestartet(neueId);
  e = w.blockHinzufuegen(e, { format: "klassisch", uebung: pushup, zeilen: [{ wiederholungen: 10 }, {}] }, neueId);
  e = w.blockHinzufuegen(e, { format: "einmal", uebung: plank, zeilen: [{ dauer_s: 45 }] }, neueId);
  e = w.beenden(e, plus(T0, 900));
  const r = w.alleAbhakenImAbschluss(e);
  assert.equal(r.abgehakt, 2);
  assert.equal(r.ohneWert, 1);
  assert.equal(r.eintrag.bloecke[1].uebungen[0].durchgaenge[0].abgehakt_am, plus(T0, 900));
});

// ---------- Bearbeiten und Start aus dem Verlauf (Teilschritt 3) ----------

function gespeichert() {
  const e = w.beenden(trainiert(), plus(T0, 1800));
  return w.planeAbschluss(e, { datum: "2026-12-20" }, { zeit: plus(T0, 1900), heute: "2026-12-20" }).eintrag;
}

test("Bearbeiten: Dauer nur bei Änderung eingegeben, Blockdauer nicht neu berechnet, von Hand eingegeben", () => {
  const original = gespeichert();
  const z = { zeit: plus(T0, 5000), heute: "2026-12-21" };
  let kopie = structuredClone(original);
  // Haken später nachgetragen: Blockdauer bleibt trotzdem
  kopie = w.zeileHinzufuegen(kopie, kopie.bloecke[0].uebungen[0].id, ids());
  const neu = kopie.bloecke[0].uebungen[0].durchgaenge[3];
  kopie = w.hakenUmschalten(kopie, neu.id, plus(T0, 4000));
  let f = w.planeBearbeitet(original, kopie, { datum: "2026-12-20" }, z).eintrag;
  assert.equal(f.dauer_quelle, "stoppuhr");
  assert.equal(f.dauer_s, 1800);
  assert.equal(f.bloecke[0].uebungen[0].durchgaenge.length, 4);
  assert.deepEqual(f.bloecke.map((b) => b.dauer_s), [180, 60]);
  f = w.planeBearbeitet(original, kopie, { dauer_s: 2400, datum: "2026-12-20", blockdauer: { [kopie.bloecke[0].id]: 300, [kopie.bloecke[1].id]: null } }, z).eintrag;
  assert.equal(f.dauer_s, 2400);
  assert.equal(f.dauer_quelle, "eingegeben");
  assert.deepEqual(f.bloecke.map((b) => [b.dauer_s, b.dauer_quelle]), [[300, "eingegeben"], [undefined, undefined]]);
  assert.equal(f.status, "fertig");
  ohneUndefined(f);
});

test("Bearbeiten: offene Zeilen verworfen, anderer Tag verschiebt alles, Name und Notiz", () => {
  const original = gespeichert();
  let kopie = structuredClone(original);
  kopie = w.blockHinzufuegen(kopie, { format: "klassisch", uebung: pushup, zeilen: [{ wiederholungen: 10 }] }, ids()); // offen
  const f = w.planeBearbeitet(original, kopie, { datum: "2026-12-19", name: "Abend", notiz: " müde " }, { zeit: plus(T0, 5000), heute: "2026-12-21" }).eintrag;
  assert.equal(f.bloecke.length, 2);
  assert.equal(f.datum, "2026-12-19");
  assert.equal(f.startzeit, new Date(ms(T0) - 86400000).toISOString());
  assert.equal(f.name, "Abend");
  assert.equal(f.notiz, "müde");
  assert.throws(() => w.planeBearbeitet(original, kopie, { datum: "2026-12-22" }, { zeit: T0, heute: "2026-12-21" }), /Zukunft/);
});

test("Start aus dem Verlauf: nur fertige Workouts mit Blöcken der letzten 7 bzw. 30 Tage, neueste zuerst", () => {
  const e = (id, datum, art = "workout", status = "fertig") => ({ id, art, status, datum, startzeit: datum + "T08:00:00.000Z", bloecke: [{ id: "b-" + id }] });
  const ohne = { ...e("o", "2026-12-21"), bloecke: [] }; // nichts abgehakt, nur Dauer: nichts zu wiederholen
  const liste = [e("a", "2026-12-21"), e("b", "2026-12-15"), e("c", "2026-12-14"), e("d", "2026-11-22"), e("e", "2026-11-21"),
    e("s", "2026-12-20", "schnelleintrag"), e("g", "2026-12-20", "gtg"), e("l", "2026-12-21", "workout", "laufend"), ohne];
  assert.deepEqual(w.workoutsZumStart(liste, "2026-12-21").map((x) => x.id), ["a", "b"]);
  assert.deepEqual(w.workoutsZumStart(liste, "2026-12-21", 30).map((x) => x.id), ["a", "b", "c", "d"]);
});

test("Aufbau aus einem alten Workout: gewählte Blöcke, neue IDs, Werte als offene Zeilen, ohne Blockdauer", () => {
  const alt = gespeichert();
  const neueId = ids();
  const a = w.aufbauAusWorkout(alt, [alt.bloecke[0].id], () => "n" + neueId(), (id) => (id === "u-swing" ? swing : null));
  assert.equal(a.bloecke.length, 1);
  const b = a.bloecke[0];
  assert.notEqual(b.id, alt.bloecke[0].id);
  assert.equal(b.dauer_s, undefined);
  assert.equal(b.position, 0);
  assert.deepEqual(b.uebungen[0].durchgaenge.map((d) => [d.werte.wiederholungen, d.abgehakt_am]), [[10, null], [10, null], [10, null]]);
  // daraus starten: Stoppuhr ab jetzt, alles offen
  const e = w.planeWorkoutStart({ datum: "2026-12-21", bloecke: a.bloecke }, [], { zeit: plus(T0, 86400), neueId }).eintrag;
  assert.equal(e.bloecke[0].uebungen[0].uebung_id, "u-swing");
  assert.ok(w.hatOffeneZeilen(e.bloecke[0]));
  ohneUndefined(e);
  // aus einer Vorlage: Verweis bleibt
  assert.equal(w.aufbauAusWorkout({ ...alt, vorlage_id: "v1" }, [], neueId).vorlage_id, "v1");
});

test("Satzübersicht: gleiches Gewicht nur einmal, ○ für nicht gemachte Sätze", () => {
  const js = (x) => werteText(x, true), s = (gewicht_kg, wiederholungen) => ({ gewicht_kg, wiederholungen }), o = { zuletzt_offen: true };
  assert.equal(w.satzUebersicht([s(12, 10), s(12, 8), o], js), "12 kg · 10, 8, ○ Wdh je Seite");
  assert.equal(w.satzUebersicht([s(12, 10), s(12, 10)], js), "2 × 12 kg · 10 Wdh je Seite");
  assert.equal(w.satzUebersicht([s(12, 10), s(16, 8)], (x) => werteText(x)), "12 kg · 10 Wdh, 16 kg · 8 Wdh");
  assert.equal(w.satzUebersicht([{ wiederholungen: 12 }, { wiederholungen: 9 }], (x) => werteText(x)), "12, 9 Wdh");
  assert.equal(w.satzUebersicht([{ dauer_s: 25 }, { dauer_s: 30 }], (x) => werteText(x)), "0:25, 0:30");
  assert.equal(w.satzUebersicht([s(10, 10), s(10, 8)], (x) => werteText(x)), "10 kg · 10, 8 Wdh");
  assert.equal(w.satzUebersicht([o, o], js), "2 × ○");
});

test("Im Wechsel: Überschrift der Runde passt zu den meisten Zeilen", () => {
  const kgWdh = ["gewicht_kg", "wiederholungen"], wdh = ["wiederholungen"], zeit = ["dauer_s"], lauf = ["distanz_m", "dauer_s"];
  assert.deepEqual(w.rundenSpalten([kgWdh, kgWdh]), kgWdh);
  assert.deepEqual(w.rundenSpalten([wdh, kgWdh, zeit]), kgWdh, "ein einzelnes Wdh-Feld steht unter „Wdh“");
  assert.deepEqual(w.rundenSpalten([lauf, zeit]), lauf, "nur Läufe: km und Zeit");
  assert.deepEqual(w.rundenSpalten([zeit, wdh]), zeit, "bei Gleichstand die erste Zeile");
  assert.deepEqual(w.rundenSpalten([["gewicht_kg", "wiederholungen", "dauer_s"], wdh]), wdh, "drei Werte zählen nicht mit");
  assert.deepEqual(w.rundenSpalten([]), []);
  assert.equal(w.passtZuSpalten(wdh, kgWdh), true);
  assert.equal(w.passtZuSpalten(["gewicht_kg"], kgWdh), false, "ein einzelnes kg-Feld stünde unter „Wdh“");
  assert.equal(w.passtZuSpalten(lauf, kgWdh), false);
  assert.equal(w.passtZuSpalten(zeit, []), false);
});
