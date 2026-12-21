import { test } from "node:test";
import assert from "node:assert/strict";
import * as v from "../js/vorlage.js";
import * as w from "../js/workout.js";

const ids = (p = "id") => { let n = 0; return () => p + ++n; };
const swing = { id: "u-swing", name: "Swing", trainingsart_id: "t-kraft", messgroessen: ["gewicht_kg", "wiederholungen"], je_seite: false };
const getup = { id: "u-getup", name: "Turkish Get-up", trainingsart_id: "t-kraft", messgroessen: ["gewicht_kg", "wiederholungen"], je_seite: true };
const uebungMit = (id) => ({ "u-swing": swing, "u-getup": getup })[id] || null;
const T0 = "2026-12-21T09:00:00.000Z";

function ohneUndefined(x, pfad = "dok") {
  if (x === undefined) assert.fail(`${pfad} ist undefined`);
  if (x && typeof x === "object") for (const [k, y] of Object.entries(x)) ohneUndefined(y, `${pfad}.${k}`);
}

/** Entwurf „Kettlebell A“: Get-ups Klassisch 3 × 3 mit 16 kg (je Seite), Swings Frei mit Notiz. */
function entwurf(neueId = ids("e")) {
  let e = { name: "  Kettlebell A ", bloecke: [] };
  e = w.blockHinzufuegen(e, { format: "klassisch", uebung: getup, zeilen: [{ gewicht_kg: 16, wiederholungen: 3 }, { gewicht_kg: 16, wiederholungen: 3 }, { gewicht_kg: 16, wiederholungen: 3 }] }, neueId);
  e = w.blockHinzufuegen(e, { format: "frei", uebung: swing, zeilen: [{ gewicht_kg: 24, wiederholungen: 20 }] }, neueId);
  e = w.blockText(e, e.bloecke[1].id, "notiz", "10 Minuten, Satzgröße nach Gefühl");
  e = w.aufwaermsatzUmschalten(e, e.bloecke[0].uebungen[0].durchgaenge[0].id);
  return e;
}

test("Speichern in „Workout anlegen“: Vorlage mit Aufbau, Werten und Namen, ohne je_seite, ein Dokument", () => {
  const p = v.planeVorlageAusEntwurf(entwurf(), { zeit: T0, neueId: ids("v") });
  assert.equal(p.schreiben.length, 1);
  assert.equal(p.schreiben[0].sammlung, "vorlagen");
  const t = p.vorlage;
  assert.equal(t.name, "Kettlebell A");
  assert.equal(t.archiviert, false);
  assert.equal(t.erstellt_am, T0);
  assert.equal(t.werte_geaendert_am, undefined, "nur die Verwaltung setzt werte_geaendert_am");
  assert.deepEqual(t.bloecke.map((b) => [b.position, b.format, b.ablauf]), [[0, "klassisch", "nacheinander"], [1, "frei", "nacheinander"]]);
  assert.equal(t.bloecke[1].notiz, "10 Minuten, Satzgröße nach Gefühl");
  const x = t.bloecke[0].uebungen[0];
  assert.equal(x.uebung_id, "u-getup");
  assert.equal(x.je_seite, undefined);
  assert.equal(x.durchgaenge, undefined);
  assert.deepEqual(x.zeilen.map((z) => [z.werte.wiederholungen, z.aufwaermsatz]), [[3, true], [3, false], [3, false]]);
  ohneUndefined(t);
});

test("Speichern ohne Namen und ohne Block", () => {
  const e = entwurf(); delete e.name;
  assert.equal(v.planeVorlageAusEntwurf(e, { zeit: T0, neueId: ids() }).vorlage.name, undefined);
  assert.throws(() => v.planeVorlageAusEntwurf({ bloecke: [] }, { zeit: T0, neueId: ids() }), /Block/);
});

test("Start aus der Vorlage: Werte aus der Vorlage, offene Zeilen, Verweise, abgewählte Blöcke, Name", () => {
  const t = v.planeVorlageAusEntwurf(entwurf(), { zeit: T0, neueId: ids("v") }).vorlage;
  const a = v.aufbauAusVorlage(t, [t.bloecke[0].id], ids("n"), uebungMit);
  assert.equal(a.vorlage_id, t.id);
  assert.equal(a.name, "Kettlebell A");
  assert.deepEqual(a.abgewaehlt, [t.bloecke[1].id]);
  assert.equal(a.bloecke.length, 1);
  const b = a.bloecke[0];
  assert.equal(b.vorlage_block_id, t.bloecke[0].id);
  assert.notEqual(b.id, t.bloecke[0].id);
  assert.equal(b.uebungen[0].je_seite, true, "je_seite kommt aus der Übung");
  assert.deepEqual(b.uebungen[0].durchgaenge.map((d) => [d.werte.gewicht_kg, d.werte.wiederholungen, d.aufwaermsatz, d.abgehakt_am]),
    [[16, 3, true, null], [16, 3, false, null], [16, 3, false, null]]);
  // starten: Eintrag trägt Verweis, abgewählte Blöcke und Namen
  const e = w.planeWorkoutStart({ datum: "2026-12-21", ...a }, [], { zeit: T0, neueId: ids("w") }).eintrag;
  assert.equal(e.vorlage_id, t.id);
  assert.deepEqual(e.abgewaehlt, [t.bloecke[1].id]);
  assert.equal(e.name, "Kettlebell A");
  assert.equal(e.bloecke[0].vorlage_block_id, t.bloecke[0].id);
  ohneUndefined(e);
  // die Vorlage selbst bleibt unverändert
  assert.equal(t.bloecke[0].uebungen[0].zeilen[0].werte.gewicht_kg, 16);
});

test("Alle Blöcke gewählt: abgewaehlt ist leer; Vorlage ohne Namen gibt keinen Namen weiter", () => {
  const e = entwurf(); delete e.name;
  const t = v.planeVorlageAusEntwurf(e, { zeit: T0, neueId: ids("v") }).vorlage;
  const a = v.aufbauAusVorlage(t, t.bloecke.map((b) => b.id), ids("n"), uebungMit);
  assert.deepEqual(a.abgewaehlt, []);
  assert.equal(a.name, undefined);
  assert.equal(a.bloecke[1].notiz, "10 Minuten, Satzgröße nach Gefühl");
});

test("Spontaner Start hat kein abgewaehlt und keinen Namen", () => {
  const e = w.planeWorkoutStart({ datum: "2026-12-21" }, [], { zeit: T0, neueId: ids() }).eintrag;
  assert.equal(e.abgewaehlt, undefined);
  assert.equal(e.name, undefined);
});

test("„Meine Workouts“: noch nie gemachte oben, dann nach zuletzt gemacht; archivierte fehlen", () => {
  const vl = [
    { id: "a", erstellt_am: "2026-12-01T00:00:00Z" },
    { id: "b", erstellt_am: "2026-12-02T00:00:00Z" },
    { id: "c", erstellt_am: "2026-12-03T00:00:00Z" },
    { id: "d", erstellt_am: "2026-12-04T00:00:00Z" },
    { id: "x", erstellt_am: "2026-12-05T00:00:00Z", archiviert: true },
  ];
  const ein = [
    { vorlage_id: "a", status: "fertig", datum: "2026-12-10", endzeit: "2026-12-10T10:00:00Z" },
    { vorlage_id: "b", status: "fertig", datum: "2026-12-15", endzeit: "2026-12-15T10:00:00Z" },
    { vorlage_id: "a", status: "fertig", datum: "2026-12-08", endzeit: "2026-12-08T10:00:00Z" },
    { vorlage_id: "c", status: "laufend", datum: "2026-12-21", startzeit: "2026-12-21T10:00:00Z" },
  ];
  const s = v.vorlagenSortiert(vl, ein);
  assert.deepEqual(s.map((x) => x.vorlage.id), ["d", "c", "b", "a"]);
  assert.equal(s[3].zuletzt.datum, "2026-12-10");
  assert.equal(s[1].zuletzt, null, "ein laufendes Workout zählt nicht als gemacht");
});

test("Vorlage löschen: ohne Verweise gelöscht, mit Verweisen archiviert", () => {
  const t = { id: "v1", name: "A", archiviert: false };
  const weg = v.planeVorlageLoeschen(t, [{ id: "e1" }], { zeit: T0 });
  assert.equal(weg.archiviert, false);
  assert.deepEqual(weg.schreiben, [{ sammlung: "vorlagen", id: "v1", loeschen: true }]);
  const arch = v.planeVorlageLoeschen(t, [{ id: "e1", vorlage_id: "v1", status: "laufend" }], { zeit: T0 });
  assert.equal(arch.archiviert, true);
  assert.equal(arch.schreiben[0].daten.archiviert, true);
  assert.equal(arch.schreiben[0].daten.geaendert_am, T0);
});
