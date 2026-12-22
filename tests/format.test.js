import { test } from "node:test";
import assert from "node:assert/strict";
import * as f from "../js/format.js";
import * as w from "../js/workout.js";
import * as v from "../js/vorlage.js";
import { leistung } from "../js/eintrag.js";

const ids = () => { let n = 0; return () => "id" + ++n; };
const swing = { id: "u-swing", messgroessen: ["gewicht_kg", "wiederholungen"], je_seite: false };
const pushup = { id: "u-push", messgroessen: ["wiederholungen"], je_seite: false };
const plank = { id: "u-plank", messgroessen: ["dauer_s"], je_seite: false };
const T0 = "2026-12-22T09:00:00.000Z";
const nach = (s) => new Date(Date.parse(T0) + s * 1000).toISOString();
function ohneUndefined(x, p = "eintrag") {
  if (x === undefined) assert.fail(`${p} ist undefined`);
  if (x && typeof x === "object") for (const [k, y] of Object.entries(x)) ohneUndefined(y, `${p}.${k}`);
}
const RAHMEN = { emom: { runden: 10, intervall_s: 60 }, intervall: { runden: 8, arbeit_s: 20, pause_s: 10 }, amrap: { zeitlimit_s: 600 }, for_time: { runden: 3 } };

function mitBlock(format, neueId = ids(), rahmen = RAHMEN[format]) {
  let e = w.planeWorkoutStart({ datum: "2026-12-22" }, [], { zeit: T0, neueId }).eintrag;
  e = w.blockHinzufuegen(e, { format, rahmen, uebung: swing, zeilen: [{ gewicht_kg: 16, wiederholungen: 15 }] }, neueId);
  return w.uebungHinzufuegen(e, e.bloecke[0].id, { uebung: pushup, zeilen: [{ wiederholungen: 10 }] }, neueId);
}
const eintragen = (e, erg, neueId, zeit = nach(700)) => w.ergebnisEintragen(e, e.bloecke[0].id, erg, { zeit, neueId });
const speichern = (e, ende = 900) => w.planeAbschluss(w.beenden(e, nach(ende)), { datum: "2026-12-22" }, { zeit: nach(ende + 10), heute: "2026-12-22" }).eintrag;

test("EMOM: alle Runden auf einmal, die Summen zählen jede Runde, Blockdauer aus den Vorgaben", () => {
  const neueId = ids();
  const e = speichern(eintragen(mitBlock("emom", neueId), { volle: 10 }, neueId));
  const [b] = e.bloecke;
  assert.equal(leistung(b.uebungen[0]).wiederholungen, 150);
  assert.equal(leistung(b.uebungen[1]).wiederholungen, 100);
  assert.deepEqual(b.uebungen[0].durchgaenge.map((d) => d.runde), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  assert.equal(b.dauer_s, 600);
  assert.equal(b.dauer_quelle, "berechnet");
  assert.equal(f.ergebnisText(b), "Alle 10 Runden");
  ohneUndefined(e);
});

test("EMOM: weniger Runden und mehr als geplant", () => {
  const neueId = ids(), e = mitBlock("emom", neueId);
  const b = eintragen(e, { volle: 8 }, neueId).bloecke[0];
  assert.equal(f.ergebnisText(b), "8 von 10 Runden");
  assert.equal(b.dauer_s, 480);
  assert.throws(() => eintragen(e, { volle: 11 }, neueId), /nur 10 Runden/);
  assert.throws(() => eintragen(e, { volle: 0 }, neueId), /geschafften Runden/);
  assert.throws(() => eintragen(e, { volle: 2.5 }, neueId), /ganze Zahl/);
  assert.throws(() => eintragen(e, { volle: 10, teil: { [b.uebungen[0].id]: { wiederholungen: 3 } } }, neueId), /passt nicht/);
});

test("AMRAP: volle Runden plus angefangene; nicht erreichte Übung zählt dort nicht", () => {
  const neueId = ids(), e = mitBlock("amrap", neueId);
  const x = e.bloecke[0].uebungen[0].id;
  const s = speichern(eintragen(e, { volle: 6, teil: { [x]: { wiederholungen: 7 } } }, neueId));
  const [a, p] = s.bloecke[0].uebungen;
  assert.equal(leistung(a).wiederholungen, 6 * 15 + 7);
  assert.equal(a.durchgaenge.at(-1).werte.gewicht_kg, 16, "Gewicht gilt auch in der angefangenen Runde");
  assert.equal(leistung(p).wiederholungen, 60);
  assert.equal(s.bloecke[0].dauer_s, 600);
  assert.equal(f.ergebnisText(s.bloecke[0]), "6 Runden + angefangene Runde");
  ohneUndefined(s);
});

test("AMRAP nur mit angefangener Runde: Vorgabe geht nicht verloren", () => {
  const neueId = ids(), e = mitBlock("amrap", neueId);
  const x = e.bloecke[0].uebungen[0].id;
  const nurTeil = eintragen(e, { volle: 0, teil: { [x]: { wiederholungen: 7 } } }, neueId);
  assert.deepEqual(w.offeneUebungen(nurTeil), [], "die nicht erreichte Übung gilt nicht als vergessen");
  assert.deepEqual(f.eineRunde(nurTeil.bloecke[0]).uebungen.map((y) => y.durchgaenge[0].werte), [{ gewicht_kg: 16, wiederholungen: 15 }, { wiederholungen: 10 }]);
  const danach = eintragen(nurTeil, { volle: 2 }, neueId).bloecke[0];
  assert.equal(leistung(danach.uebungen[0]).wiederholungen, 30);
  assert.equal(speichern(nurTeil).bloecke[0].uebungen.length, 1);
});

test("For Time: Zeit ist Pflicht und wird die Blockdauer", () => {
  const neueId = ids(), e = mitBlock("for_time", neueId);
  assert.throws(() => eintragen(e, { volle: 3 }, neueId), /deine Zeit/);
  const b = speichern(eintragen(e, { volle: 3, dauer_s: 750 }, neueId)).bloecke[0];
  assert.equal(b.dauer_s, 750);
  assert.equal(b.dauer_quelle, "eingegeben");
  assert.equal(f.ergebnisText(b), "Alle 3 Runden in 12:30");
});

test("Intervall: geht ohne Wert, Dauer kommt aus der Arbeitszeit, Zirkel rechnet alle Stationen", () => {
  const neueId = ids();
  assert.deepEqual(w.zeilenFuerFormat("intervall", plank, [], RAHMEN.intervall), [{ dauer_s: 20 }]);
  assert.deepEqual(w.zeilenFuerFormat("intervall", { ...plank, je_seite: true }, [], { runden: 3, arbeit_s: 40, pause_s: 20 }), [{ dauer_s: 20 }], "40 s für beide Seiten zusammen");
  let e = w.planeWorkoutStart({ datum: "2026-12-22" }, [], { zeit: T0, neueId }).eintrag;
  e = w.blockHinzufuegen(e, { format: "intervall", rahmen: { runden: 3, arbeit_s: 40, pause_s: 20 }, uebung: pushup, zeilen: [{}] }, neueId);
  e = w.uebungHinzufuegen(e, e.bloecke[0].id, { uebung: plank, zeilen: [{ dauer_s: 40 }] }, neueId);
  const b = eintragen(e, { volle: 3 }, neueId).bloecke[0];
  assert.equal(b.dauer_s, 3 * 2 * 60 - 20);
  assert.equal(leistung(b.uebungen[0]).wiederholungen, 0);
  assert.equal(leistung(b.uebungen[1]).dauer_s, 120);
  const neu = w.rahmenSetzen(e, e.bloecke[0].id, { runden: 3, arbeit_s: 30, pause_s: 0 }).bloecke[0];
  assert.equal(neu.uebungen[1].durchgaenge[0].werte.dauer_s, 30);
});

test("Ergebnis ändern behält Korrekturen einzelner Runden; zurücknehmen stellt die Vorgabe wieder her", () => {
  const neueId = ids();
  let e = eintragen(mitBlock("emom", neueId), { volle: 10 }, neueId);
  const r2 = e.bloecke[0].uebungen[0].durchgaenge[1].id;
  e = w.werteSetzen(e, { [r2]: { gewicht_kg: 16, wiederholungen: 12 } }, () => ["gewicht_kg", "wiederholungen"]);
  e = eintragen(e, { volle: 9 }, neueId);
  assert.equal(leistung(e.bloecke[0].uebungen[0]).wiederholungen, 9 * 15 - 3);
  const b = w.ergebnisZuruecknehmen(e, e.bloecke[0].id).bloecke[0];
  assert.equal(f.hatErgebnis(b), false);
  assert.ok(b.uebungen.every((x) => x.durchgaenge.length === 1 && !("runde" in x.durchgaenge[0])));
  assert.equal("dauer_s" in b, false);
});

test("Vorgaben prüfen und vorschlagen", () => {
  assert.throws(() => f.pruefeRahmen("emom", { runden: 0, intervall_s: 60 }), /Runden/);
  assert.throws(() => f.pruefeRahmen("amrap", {}), /Zeit/);
  assert.deepEqual(f.pruefeRahmen("intervall", { runden: 8, arbeit_s: 20, pause_s: null }), { runden: 8, arbeit_s: 20, pause_s: 0 });
  assert.deepEqual(f.rahmenVorschlag("intervall", []), RAHMEN.intervall);
  const neueId = ids(), alt = speichern(eintragen(mitBlock("emom", neueId, { runden: 12, intervall_s: 90 }), { volle: 12 }, neueId));
  assert.deepEqual(f.rahmenVorschlag("emom", [alt]), { runden: 12, intervall_s: 90 });
  assert.equal(f.rahmenText(alt.bloecke[0]), "12 Runden · alle 1:30");
});

test("Abschluss: fehlendes Ergebnis wird gemeldet; „Alle abhaken“ nur, wo die Runden feststehen", () => {
  const neueId = ids(), emom = mitBlock("emom", neueId), amrap = mitBlock("amrap", neueId);
  assert.equal(w.offeneUebungen(emom).length, 1);
  assert.equal(w.offeneUebungen(emom)[0].block.format, "emom");
  const r = w.alleAbhakenImAbschluss(w.beenden(emom, nach(900)), neueId);
  assert.equal(f.ergebnisVon(r.eintrag.bloecke[0]).volle, 10);
  const a = w.alleAbhakenImAbschluss(w.beenden(amrap, nach(900)), neueId);
  assert.equal(a.ohneErgebnis, 1);
  assert.equal(f.hatErgebnis(a.eintrag.bloecke[0]), false);
  assert.deepEqual(speichern(amrap).bloecke, [], "ohne Ergebnis zählt der Block nicht");
});

test("EMOM-Runden und angefangene Runden verfälschen den Vorschlag für Sätze nicht", () => {
  const neueId = ids();
  const alt = speichern(eintragen(mitBlock("amrap", neueId), { volle: 6, teil: {} }, neueId));
  assert.deepEqual(w.planVorschlag(swing, [alt]), { saetze: 3, werte: { gewicht_kg: 16, wiederholungen: 15 } });
  assert.deepEqual(w.zeilenFuerFormat("amrap", swing, [alt]), [{ gewicht_kg: 16, wiederholungen: 15 }]);
});

test("Vorlage: speichert die Vorgabe je Runde; Start, Abweichung und Wiederholen", () => {
  const neueId = ids(), zu = { zeit: T0, neueId };
  let e = mitBlock("emom", neueId);
  const { vorlage } = v.planeVorlageAusEntwurf({ bloecke: e.bloecke, name: "E" }, zu);
  assert.deepEqual(vorlage.bloecke[0].rahmen, RAHMEN.emom);
  assert.equal(vorlage.bloecke[0].uebungen[0].zeilen.length, 1);
  const a = v.aufbauAusVorlage(vorlage, [vorlage.bloecke[0].id], neueId);
  let lauf = w.planeWorkoutStart({ datum: "2026-12-22", ...a }, [], zu).eintrag;
  const template = lauf.bloecke[0].uebungen[0].durchgaenge[0].id;
  lauf = w.werteSetzen(lauf, { [template]: { gewicht_kg: 20, wiederholungen: 15 } }, () => ["gewicht_kg", "wiederholungen"]);
  lauf = eintragen(lauf, { volle: 8 }, neueId);
  assert.equal(v.vorlagenFrage(lauf, [vorlage]), null, "weniger geschaffte Runden sind kein geänderter Aufbau");
  const fertig = speichern(lauf);
  const zweiter = v.aufbauAusVorlage(vorlage, [vorlage.bloecke[0].id], neueId, () => null, [fertig]);
  assert.equal(zweiter.bloecke[0].uebungen[0].durchgaenge.length, 1);
  assert.equal(zweiter.bloecke[0].uebungen[0].durchgaenge[0].werte.gewicht_kg, 20, "Werte vom letzten Durchlauf");
  assert.equal(zweiter.bloecke[0].rahmen.runden, 10);
  const mehr = w.rahmenSetzen(w.ergebnisZuruecknehmen(lauf, lauf.bloecke[0].id), lauf.bloecke[0].id, { runden: 12, intervall_s: 60 });
  assert.deepEqual(v.abweichungen(mehr, vorlage).map((x) => x.art), ["rahmen"]);
  const wdh = w.aufbauAusWorkout(fertig, [fertig.bloecke[0].id], neueId);
  assert.equal(wdh.bloecke[0].uebungen[0].durchgaenge.length, 1);
  assert.equal(f.hatErgebnis(wdh.bloecke[0]), false);
  assert.equal("dauer_s" in wdh.bloecke[0], false);
  ohneUndefined(vorlage); ohneUndefined(zweiter); ohneUndefined(wdh);
});

test("Vorlage nach einem AMRAP mit nur einer angefangenen Runde: Vorgabe statt Teilwert", () => {
  const neueId = ids(), e = mitBlock("amrap", neueId);
  const { vorlage } = v.planeVorlageAusEntwurf({ bloecke: e.bloecke }, { zeit: T0, neueId });
  const start = () => v.aufbauAusVorlage(vorlage, [vorlage.bloecke[0].id], neueId, () => null, alle);
  let alle = [];
  const lauf = w.planeWorkoutStart({ datum: "2026-12-22", ...start() }, [], { zeit: T0, neueId }).eintrag;
  alle = [speichern(eintragen(lauf, { volle: 0, teil: { [lauf.bloecke[0].uebungen[0].id]: { wiederholungen: 4 } } }, neueId))];
  assert.deepEqual(start().bloecke[0].uebungen.map((x) => x.durchgaenge[0].werte), [{ gewicht_kg: 16, wiederholungen: 15 }, { wiederholungen: 10 }]);
});

test("Pyramide: Stufen aus Feldern, gewöhnliche Sätze im Wechsel, zweite Übung mit denselben Stufen", () => {
  assert.deepEqual(f.pruefeStufen(["1", "2", "3", "2", "1"]), [1, 2, 3, 2, 1]);
  assert.throws(() => f.pruefeStufen([]), /Stufen/);
  assert.throws(() => f.pruefeStufen(["3", ""]), /Stufe 2/);
  assert.throws(() => f.pruefeStufen(["0", "3"]), /Stufe 1/);
  assert.throws(() => w.zeilenFuerPyramide(plank, [1]), /Wiederholungen/);
  const neueId = ids();
  let e = w.planeWorkoutStart({ datum: "2026-12-22" }, [], { zeit: T0, neueId }).eintrag;
  e = w.blockHinzufuegen(e, { format: "pyramide", uebung: swing, zeilen: w.zeilenFuerPyramide(swing, [21, 15, 9], { gewicht_kg: 16 }) }, neueId);
  const b = e.bloecke[0];
  assert.equal(b.ablauf, "im_wechsel");
  assert.deepEqual(b.uebungen[0].durchgaenge.map((d) => d.werte), [21, 15, 9].map((n) => ({ gewicht_kg: 16, wiederholungen: n })));
  assert.deepEqual(w.stufenImBlock(e, b.id), [21, 15, 9]);
  const s = speichern(w.alleAbhaken(e, b.id, nach(500)).eintrag);
  assert.equal(leistung(s.bloecke[0].uebungen[0]).wiederholungen, 45);
  assert.deepEqual(f.letzteStufen("u-swing", [s]), [21, 15, 9]);
});

test("Einzelne Runden: nach Runde gegliedert, auch wenn eine gelöscht wurde", () => {
  const neueId = ids();
  let e = eintragen(mitBlock("emom", neueId), { volle: 3 }, neueId);
  e = w.zeileLoeschen(e, e.bloecke[0].uebungen[0].durchgaenge[1].id);
  assert.deepEqual(w.runden(e.bloecke[0]).map((r) => [r.nr, r.zeilen.length]), [[1, 2], [2, 1], [3, 2]]);
});

test("Kurztext: gleiche Werte werden zusammengefasst, auch wenn ihre Felder anders geordnet sind", () => {
  const t = w.letztesMalText({ saetze: [{ gewicht_kg: 16, wiederholungen: 10 }, { wiederholungen: 10, gewicht_kg: 16 }] }, (x) => `${x.wiederholungen} Wdh`);
  assert.equal(t, "2 × 10 Wdh");
});
