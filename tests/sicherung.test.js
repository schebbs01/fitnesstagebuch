import { test } from "node:test";
import assert from "node:assert/strict";
import {
  baueSicherung, liesSicherung, sortiereEintraege, exportDateiname, planeErsetzen,
  teileAuf, setzeZusammen, ueberzaehligeKopien, zaehle, leererBestand, neuesterTag,
} from "../js/sicherung.js";

const bestand = () => ({
  trainingsarten: [{ id: "t1", name: "Krafttraining", erstellt_am: "2026-11-01T10:00:00Z" }],
  uebungen: [{ id: "u1", name: "Push-up", trainingsart_id: "t1", erstellt_am: "2026-11-01T10:01:00Z" }],
  vorlagen: [],
  eintraege: [
    { id: "e3", datum: "2026-11-27", erstellt_am: "2026-11-27T18:00:00Z" },
    { id: "e1", datum: "2026-11-20", startzeit: "2026-11-20T07:00:00Z", erstellt_am: "2026-11-20T08:00:00Z" },
    { id: "e2", datum: "2026-11-27", startzeit: "2026-11-27T06:00:00Z", erstellt_am: "2026-11-27T07:00:00Z" },
  ],
});

test("Einträge nach Tag, dann Startzeit bzw. Erstellung sortiert", () => {
  assert.deepEqual(sortiereEintraege(bestand().eintraege).map((e) => e.id), ["e1", "e2", "e3"]);
});

test("Export enthält Kopfangaben und alle Sammlungen, Einträge sortiert", () => {
  const d = baueSicherung({ konto: "test2@fitness.test", schemaVersion: 1, bestand: bestand(), zeitpunkt: "2026-11-27T19:00:00Z" });
  assert.deepEqual(Object.keys(d), ["schema_version", "exportiert_am", "konto", "trainingsarten", "uebungen", "vorlagen", "eintraege"]);
  assert.equal(d.schema_version, 1);
  assert.deepEqual(d.eintraege.map((e) => e.id), ["e1", "e2", "e3"]);
});

test("Export und Wiederherstellen ergeben denselben Bestand", () => {
  const b = bestand();
  const text = JSON.stringify(baueSicherung({ konto: "k", schemaVersion: 1, bestand: b, zeitpunkt: "z" }));
  const gelesen = liesSicherung(text);
  assert.equal(gelesen.schemaVersion, 1);
  assert.equal(gelesen.konto, "k");
  for (const s of ["trainingsarten", "uebungen", "vorlagen"]) assert.deepEqual(gelesen.bestand[s], b[s]);
  assert.deepEqual(new Set(gelesen.bestand.eintraege.map((e) => e.id)), new Set(b.eintraege.map((e) => e.id)));
});

test("Kopie trägt den Anlass", () => {
  const d = baueSicherung({ konto: "k", schemaVersion: 1, bestand: leererBestand(), zeitpunkt: "z", anlass: "vor Wiederherstellen" });
  assert.equal(liesSicherung(JSON.stringify(d)).anlass, "vor Wiederherstellen");
});

test("Kaputte oder fremde Dateien werden mit verständlicher Meldung abgelehnt", () => {
  assert.throws(() => liesSicherung("kein json"), /kein gültiges JSON/);
  assert.throws(() => liesSicherung("[]"), /keine Sicherung/);
  assert.throws(() => liesSicherung('{"eintraege":[]}'), /Schemaversion/);
  assert.throws(() => liesSicherung('{"schema_version":1,"trainingsarten":[],"uebungen":[],"vorlagen":[]}'), /eintraege/);
  assert.throws(
    () => liesSicherung('{"schema_version":1,"trainingsarten":[],"uebungen":[],"vorlagen":[],"eintraege":[{"text":"alt"}]}'),
    /ohne ID/,
  );
  assert.throws(
    () => liesSicherung('{"schema_version":1,"trainingsarten":[],"uebungen":[],"vorlagen":[],"eintraege":[{"id":"a"},{"id":"a"}]}'),
    /doppelt/,
  );
});

test("Ersetzen: alles Neue schreiben, Überzähliges löschen", () => {
  const aktuell = { ...leererBestand(), eintraege: [{ id: "a" }, { id: "b" }], uebungen: [{ id: "u" }] };
  const neu = { ...leererBestand(), eintraege: [{ id: "b" }, { id: "c" }] };
  const plan = planeErsetzen(aktuell, neu);
  assert.deepEqual(plan.eintraege.schreiben.map((d) => d.id), ["b", "c"]);
  assert.deepEqual(plan.eintraege.loeschen, ["a"]);
  assert.deepEqual(plan.uebungen.loeschen, ["u"]);
  assert.deepEqual(plan.vorlagen, { schreiben: [], loeschen: [] });
});

test("Ersetzen ist wiederholbar: zweiter Lauf löscht nichts mehr", () => {
  const neu = { ...leererBestand(), eintraege: [{ id: "b" }] };
  const plan = planeErsetzen(neu, neu);
  assert.deepEqual(plan.eintraege.loeschen, []);
});

test("Neuester Eintrag für die Vorschau", () => {
  assert.equal(neuesterTag(bestand()), "2026-11-27");
  assert.equal(neuesterTag(leererBestand()), null);
});

test("Zählen für die Vorschau", () => {
  assert.deepEqual(zaehle(bestand()), { trainingsarten: 1, uebungen: 1, vorlagen: 0, eintraege: 3 });
});

test("Aufteilen in Teile respektiert die Bytegrenze und zerschneidet keine Umlaute", () => {
  const text = "Übung ä ö ü ß 💪 ".repeat(50);
  const teile = teileAuf(text, 16);
  assert.ok(teile.length > 1);
  for (const t of teile) assert.ok(new TextEncoder().encode(t).length <= 16);
  assert.equal(teile.join(""), text);
  assert.equal(setzeZusammen(teile.map((t, i) => ({ nr: i, text: t })).reverse(), teile.length), text);
});

test("Kleiner Text ergibt genau einen Teil, leerer Text auch", () => {
  assert.deepEqual(teileAuf("abc", 100), ["abc"]);
  assert.deepEqual(teileAuf("", 100), [""]);
});

test("Unvollständige Kopie wird erkannt", () => {
  assert.throws(() => setzeZusammen([{ nr: 0, text: "a" }], 2), /unvollständig/);
});

test("Es bleiben die drei neuesten Kopien", () => {
  const koepfe = ["2026-11-01", "2026-11-04", "2026-11-02", "2026-11-03"].map((d, i) => ({ id: "k" + i, erstellt_am: d }));
  assert.deepEqual(ueberzaehligeKopien(koepfe), ["k0"]);
  assert.deepEqual(ueberzaehligeKopien(koepfe.slice(0, 3)), []);
});

test("Dateiname in Ortszeit", () => {
  assert.equal(exportDateiname(new Date(2026, 10, 7, 9, 5)), "fitnesstagebuch-2026-11-07-0905.json");
});
