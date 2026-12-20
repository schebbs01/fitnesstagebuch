import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import * as w from "../js/workout.js";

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

test("Einmal mit Dauer: Zeit seit Start übernehmen (ohne Pausen)", () => {
  const neueId = ids();
  let e = w.blockHinzufuegen(gestartet(neueId), { format: "einmal", uebung: plank, zeilen: [{}] }, neueId);
  e = w.pausieren(e, plus(T0, 300));
  e = w.weiter(e, plus(T0, 360));
  e = w.zeitSeitStartUebernehmen(e, e.bloecke[0].id, ms(plus(T0, 660)));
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
