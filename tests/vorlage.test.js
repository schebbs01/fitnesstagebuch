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

// ---------- Werte vom letzten Durchlauf (Teilschritt 2) ----------

const T = (tag, uhr = "10:00") => `2026-12-${tag}T${uhr}:00.000Z`;

/** Vorlage mit einem Block Klassisch: Swings, Zeilen mit den gegebenen Wiederholungen. */
function vorlageSwing(wdh = [10, 10, 10], warm = []) {
  return { id: "v1", archiviert: false, erstellt_am: T(1), bloecke: [{ id: "vb1", position: 0, format: "klassisch", ablauf: "nacheinander",
    uebungen: [{ id: "vx", position: 0, uebung_id: "u-swing", zeilen: wdh.map((n, i) => ({ id: "z" + i, werte: { gewicht_kg: 16, wiederholungen: n }, aufwaermsatz: warm.includes(i) })) }] }] };
}
/** Fertiger Durchlauf am `tag` mit den gemachten Sätzen: [Gewicht, Wdh, Aufwärmsatz?]. */
function durchlauf(tag, saetze, blockId = "vb1", extra = {}) {
  return { id: "e" + tag, art: "workout", status: "fertig", datum: `2026-12-${tag}`, startzeit: T(tag, "09:00"), endzeit: T(tag), vorlage_id: "v1",
    bloecke: [{ id: "b" + tag, position: 0, format: "klassisch", vorlage_block_id: blockId, uebungen: [{ id: "x", position: 0, uebung_id: "u-swing", je_seite: false,
      durchgaenge: saetze.map(([kg, n, wa], i) => ({ id: "d" + i, werte: { gewicht_kg: kg, wiederholungen: n }, aufwaermsatz: !!wa, abgehakt_am: T(tag) })) }] }], ...extra };
}
const start = (t, ein, blockIds = t.bloecke.map((b) => b.id)) => v.aufbauAusVorlage(t, blockIds, ids("n"), uebungMit, ein);
const zeilen = (a) => a.bloecke[0].uebungen[0].durchgaenge;
const wdh = (a) => zeilen(a).map((d) => d.werte.wiederholungen ?? null);

test("Letzter Durchlauf: 3 × 10 geplant, 10 und 8 gemacht → 10, 8 und leere Zeile mit Platzhalter 10", () => {
  const a = start(vorlageSwing(), [durchlauf(15, [[18, 10], [18, 8]])]);
  assert.deepEqual(zeilen(a).map((d) => d.werte), [{ gewicht_kg: 18, wiederholungen: 10 }, { gewicht_kg: 18, wiederholungen: 8 }, {}]);
  assert.deepEqual(zeilen(a).map((d) => !!d.zuletzt_offen), [false, false, true]);
  assert.deepEqual(zeilen(a)[2].platzhalter, { gewicht_kg: 16, wiederholungen: 10 });
  assert.equal("platzhalter" in zeilen(a)[0], false);
  assert.ok(zeilen(a).every((d) => d.abgehakt_am === null));
  ohneUndefined(a);
});

test("Letzter Durchlauf: der jüngste fertige zählt; mehr Sätze als in der Vorlage kommen nicht dazu", () => {
  const ein = [durchlauf(15, [[16, 9], [16, 9], [16, 9]]), durchlauf(18, [[16, 12], [16, 11], [16, 10], [16, 9]]), durchlauf(12, [[16, 1]]),
    durchlauf(20, [[16, 99]], "vb1", { status: "laufend" })];
  assert.deepEqual(wdh(start(vorlageSwing(), ein)), [12, 11, 10]);
});

test("Letzter Durchlauf je Block: ein zuletzt abgewählter Block nimmt seinen letzten echten Durchlauf", () => {
  const t = vorlageSwing();
  t.bloecke.push({ ...structuredClone(t.bloecke[0]), id: "vb2", position: 1 });
  const a = start(t, [durchlauf(15, [[16, 7], [16, 7], [16, 7]], "vb2"), durchlauf(18, [[16, 12], [16, 12], [16, 12]])]);
  assert.deepEqual(a.bloecke.map((b) => b.uebungen[0].durchgaenge[0].werte.wiederholungen), [12, 7]);
});

test("In der Verwaltung geändert: einmal die Werte aus der Vorlage, nach dem nächsten Durchlauf wieder dessen Werte", () => {
  const t = { ...vorlageSwing([20, 20]), werte_geaendert_am: T(16) };
  assert.deepEqual(wdh(start(t, [durchlauf(15, [[16, 5], [16, 5]])])), [20, 20]);
  assert.deepEqual(wdh(start(t, [durchlauf(15, [[16, 5], [16, 5]]), durchlauf(17, [[16, 6], [16, 6]])])), [6, 6]);
});

test("Aufwärmsätze werden getrennt zugeordnet: ein ausgelassener Aufwärmsatz verschiebt die Arbeitssätze nicht", () => {
  const a = start(vorlageSwing([5, 10, 10], [0]), [durchlauf(15, [[20, 11], [20, 9]])]);
  assert.deepEqual(wdh(a), [null, 11, 9]);
  assert.deepEqual(zeilen(a).map((d) => [d.aufwaermsatz, !!d.zuletzt_offen]), [[true, true], [false, false], [false, false]]);
});

test("Dieselbe Übung zweimal im Block: über die Reihenfolge; eine gar nicht gemachte Übung ist ganz offen", () => {
  const t = vorlageSwing([10]);
  const x = t.bloecke[0].uebungen[0];
  t.bloecke[0].uebungen = [x, { ...x, id: "vx2" }, { ...x, id: "vx3", uebung_id: "u-getup" }];
  const e = durchlauf(15, [[16, 11]]);
  e.bloecke[0].uebungen.push({ ...structuredClone(e.bloecke[0].uebungen[0]), id: "x2" });
  e.bloecke[0].uebungen[1].durchgaenge[0].werte.wiederholungen = 6;
  const us = start(t, [e]).bloecke[0].uebungen;
  assert.deepEqual(us.map((u) => u.durchgaenge[0].werte.wiederholungen ?? null), [11, 6, null]);
  assert.equal(us[2].durchgaenge[0].zuletzt_offen, true);
});

test("Haken übernimmt den Platzhalter und entfernt die Kennzeichnung; Getipptes geht vor", () => {
  const a = start(vorlageSwing(), [durchlauf(15, [[18, 10]])]);
  let e = w.planeWorkoutStart({ datum: "2026-12-21", ...a }, [], { zeit: T0, neueId: ids("w") }).eintrag;
  const [, z2, z3] = e.bloecke[0].uebungen[0].durchgaenge;
  assert.ok(z2.zuletzt_offen && z2.platzhalter, "der Start behält Platzhalter und Kennzeichen");
  e = w.hakenUmschalten(e, z2.id, T(21));
  e = w.werteSetzen(e, { [z3.id]: { wiederholungen: 6 } }, () => ["gewicht_kg", "wiederholungen"]);
  e = w.hakenUmschalten(e, z3.id, T(21));
  const d = e.bloecke[0].uebungen[0].durchgaenge;
  assert.deepEqual(d[1], { id: z2.id, werte: { gewicht_kg: 16, wiederholungen: 10 }, aufwaermsatz: false, abgehakt_am: T(21) });
  assert.deepEqual(d[2].werte, { gewicht_kg: 16, wiederholungen: 6 });
  assert.equal("zuletzt_offen" in d[2], false);
});

test("„Alle abhaken“ übernimmt Platzhalter; „+ Satz“ nach einer leeren Zeile trägt deren Vorschlag", () => {
  const a = start(vorlageSwing(), [durchlauf(15, [[18, 10]])]);
  const e = w.planeWorkoutStart({ datum: "2026-12-21", ...a }, [], { zeit: T0, neueId: ids("w") }).eintrag;
  const r = w.alleAbhaken(e, e.bloecke[0].id, T(21));
  assert.equal(r.abgehakt, 3);
  assert.equal(r.ohneWert, 0);
  assert.deepEqual(r.eintrag.bloecke[0].uebungen[0].durchgaenge.map((d) => d.werte.wiederholungen), [10, 10, 10]);
  assert.ok(r.eintrag.bloecke[0].uebungen[0].durchgaenge.every((d) => !("platzhalter" in d) && !("zuletzt_offen" in d)));
  const plus = w.zeileHinzufuegen(e, e.bloecke[0].uebungen[0].id, ids("p"));
  assert.deepEqual(plus.bloecke[0].uebungen[0].durchgaenge[3].werte, { gewicht_kg: 16, wiederholungen: 10 });
  ohneUndefined(r.eintrag);
});

// ---------- Frage nach dem Abschluss (Teilschritt 3) ----------

/** Vorlage mit drei Blöcken: vb1 Swing 3 Zeilen, vb2 Swing 2 Zeilen, vb3 Get-up 1 Zeile. */
function vorlageDrei() {
  const t = vorlageSwing();
  const b = (id, uebung_id, n, position) => ({ id, position, format: "klassisch", ablauf: "nacheinander", uebungen: [{ id: id + "x", position: 0, uebung_id,
    zeilen: Array.from({ length: n }, (_, i) => ({ id: id + "z" + i, werte: { gewicht_kg: 16, wiederholungen: 10 }, aufwaermsatz: false })) }] });
  return { ...t, name: "Kraft", bloecke: [t.bloecke[0], b("vb2", "u-swing", 2, 1), b("vb3", "u-getup", 1, 2)] };
}
const laeuft = (a) => w.planeWorkoutStart({ datum: "2026-12-22", ...a }, [], { zeit: T(22, "09:00"), neueId: ids("w") }).eintrag;
const hake = (e, ...nrn) => { const ds = e.bloecke.flatMap((b) => b.uebungen.flatMap((x) => x.durchgaenge)); return nrn.reduce((x, n) => w.hakenUmschalten(x, ds[n].id, T(22, "09:10")), e); };
const fertig = (e) => w.planeAbschluss({ ...e, endzeit: T(22) }, { datum: "2026-12-22", name: e.name }, { zeit: T(22), heute: "2026-12-22" }).eintrag;
const arten = (e, t) => v.abweichungen(e, t).map((x) => x.art);
const Z = () => ({ zeit: T(22, "11:00"), neueId: ids("q") });

test("Keine Frage: Werte geändert, Sätze offen, Block beim Start abgewählt", () => {
  const t = vorlageDrei();
  let e = hake(laeuft(start(t, [], ["vb1", "vb3"])), 0);
  e = w.werteSetzen(e, { [e.bloecke[0].uebungen[0].durchgaenge[1].id]: { wiederholungen: 3 } }, () => ["wiederholungen"]);
  assert.equal(v.vorlagenFrage(e, [t]), null);
});

test("Frage bei spontanem Workout; keine Frage ohne Block", () => {
  const e = laeuft({ bloecke: start(vorlageDrei(), []).bloecke.map(({ vorlage_block_id: _v, ...b }) => b) });
  assert.deepEqual(v.vorlagenFrage(e, []), { vorlage: null, aktualisieren: false, abweichungen: [] });
  assert.equal(v.vorlagenFrage(laeuft({}), []), null);
});

test("Abweichungen: Satz mehr oder weniger, Übung oder Block dazu oder weg, Ablauf geändert", () => {
  const t = vorlageDrei(), e = laeuft(start(t, []));
  const x = e.bloecke[0].uebungen[0];
  assert.deepEqual(v.abweichungen(w.zeileHinzufuegen(e, x.id, ids("p")), t), [{ art: "zeilen", uebung_id: "u-swing", ist: 4, soll: 3 }]);
  assert.deepEqual(v.abweichungen(w.zeileLoeschen(e, x.durchgaenge[0].id), t), [{ art: "zeilen", uebung_id: "u-swing", ist: 2, soll: 3 }]);
  assert.deepEqual(arten(w.blockLoeschen(e, e.bloecke[1].id), t), ["block_weg"]);
  assert.deepEqual(arten(w.ablaufSetzen(e, e.bloecke[0].id, "im_wechsel"), t), ["ablauf"]);
  const mitUebung = structuredClone(e); mitUebung.bloecke[0].uebungen.push({ ...structuredClone(x), id: "neu", uebung_id: "u-getup" });
  assert.deepEqual(arten(mitUebung, t), ["uebung_neu"]);
  const mitBlock = structuredClone(e); const { vorlage_block_id: _v, ...frei } = structuredClone(e.bloecke[2]); mitBlock.bloecke.push({ ...frei, id: "bneu" });
  assert.deepEqual(arten(mitBlock, t), ["block_neu"]);
  assert.equal(v.vorlagenFrage(mitBlock, [t]).aktualisieren, true);
  assert.equal(v.vorlagenFrage(mitBlock, [{ ...t, archiviert: true }]).aktualisieren, false);
});

test("„Workout wiederholen“ aus einer Vorlage: weniger zählt nicht, mehr schon, dann ohne „Vorlage aktualisieren“", () => {
  const t = vorlageDrei();
  const alt = fertig(hake(laeuft(start(t, [])), 0, 1));
  const e = laeuft(w.aufbauAusWorkout(alt, alt.bloecke.map((b) => b.id), ids("r"), uebungMit));
  assert.equal(v.vorlagenFrage(e, [t]), null);
  const x = e.bloecke[0].uebungen[0].id;
  const drei = w.zeileHinzufuegen(e, x, ids("p"));
  assert.equal(v.vorlagenFrage(drei, [t]), null, "wieder so viele wie in der Vorlage");
  const f = v.vorlagenFrage(w.zeileHinzufuegen(drei, x, ids("o")), [t]);
  assert.equal(f.abweichungen.length, 1);
  assert.equal(f.aktualisieren, false);
});

test("Neue Vorlage: geplanter Aufbau samt offener Zeilen, das Workout ist ihr erster Durchlauf", () => {
  const t = vorlageDrei();
  const geplant = hake(laeuft(start(t, [durchlauf(15, [[18, 9]])], ["vb1", "vb3"])), 0);
  const p = v.planeNeueVorlage(geplant, fertig(geplant), "Neu", Z());
  assert.equal(p.vorlage.name, "Neu");
  assert.deepEqual(p.vorlage.bloecke[0].uebungen[0].zeilen.map((z) => z.werte), [{ gewicht_kg: 18, wiederholungen: 9 }, { gewicht_kg: 16, wiederholungen: 10 }, { gewicht_kg: 16, wiederholungen: 10 }]);
  assert.equal(p.eintrag.vorlage_id, p.vorlage.id);
  assert.equal(p.eintrag.bloecke[0].vorlage_block_id, p.vorlage.bloecke[0].id);
  assert.equal("abgewaehlt" in p.eintrag, false);
  assert.equal(p.eintrag.bloecke[0].uebungen[0].durchgaenge.length, 1);
  assert.deepEqual(zeilen(start(p.vorlage, [p.eintrag])).map((d) => !!d.zuletzt_offen), [false, true, true]);
  assert.equal(p.schreiben.length, 2);
  ohneUndefined(p);
});

test("Vorlage aktualisieren: IDs, Name und abgewählter Block bleiben, neuer Block kommt dazu", () => {
  const t = { ...vorlageDrei(), werte_geaendert_am: T(1) };
  let geplant = laeuft(start(t, [], ["vb1", "vb3"]));
  geplant = hake(w.zeileHinzufuegen(geplant, geplant.bloecke[0].uebungen[0].id, ids("p")), 0);
  const { vorlage_block_id: _v, ...frei } = structuredClone(geplant.bloecke[0]);
  geplant.bloecke.push({ ...frei, id: "bneu", position: 2 });
  const p = v.planeVorlageAktualisieren(t, geplant, fertig({ ...geplant, name: "Anders" }), Z());
  assert.deepEqual(p.vorlage.bloecke.slice(0, 3).map((b) => b.id), ["vb1", "vb2", "vb3"]);
  assert.deepEqual(p.vorlage.bloecke.map((b) => b.position), [0, 1, 2, 3]);
  assert.equal(p.vorlage.bloecke[0].uebungen[0].zeilen.length, 4);
  assert.deepEqual(p.vorlage.bloecke[1].uebungen, t.bloecke[1].uebungen);
  assert.equal(p.vorlage.name, "Kraft");
  assert.equal(p.vorlage.werte_geaendert_am, T(1));
  assert.equal(p.eintrag.bloecke.find((b) => b.id === "bneu").vorlage_block_id, p.vorlage.bloecke[3].id);
  assert.equal(v.vorlagenFrage(laeuft(start(p.vorlage, [p.eintrag])), [p.vorlage]), null, "danach passt der Aufbau");
  ohneUndefined(p);
});

test("Name der neuen Vorlage: vergeben → mit Zahl; archivierte zählen nicht", () => {
  const vs = [{ name: "Kraft" }, { name: "kraft 2" }, { name: "Alt", archiviert: true }];
  assert.deepEqual(["Kraft", "Alt", " Neu ", ""].map((n) => v.freierName(n, vs)), ["Kraft 3", "Alt", "Neu", ""]);
});

// ---------- Vorlage in der Verwaltung ändern (Etappe D, Teilschritt 2) ----------

const oeffne = (t, ein) => v.vorlageOeffnen(t, ids("o"), uebungMit, ein);

test("Verwaltung zeigt die Werte des nächsten Starts; nach dem Ändern gelten einmal die Werte der Vorlage", () => {
  const t = vorlageDrei(), ein = [durchlauf(15, [[18, 10], [18, 8]])];
  const k = oeffne(t, ein);
  assert.deepEqual(zeilen(k).map((d) => d.werte.wiederholungen ?? null), [10, 8, null]);
  const neu = w.werteSetzen(k, { [zeilen(k)[0].id]: { gewicht_kg: 20, wiederholungen: 5 } }, () => ["gewicht_kg", "wiederholungen"]);
  const p = v.planeVorlageBearbeitet(t, k.bloecke, neu, "Kraft", Z());
  assert.equal(p.vorlage.werte_geaendert_am, T(22, "11:00"));
  assert.deepEqual(p.vorlage.bloecke.map((b) => b.id), ["vb1", "vb2", "vb3"]);
  const a = start(p.vorlage, ein);
  assert.deepEqual(zeilen(a).map((d) => d.werte), [{ gewicht_kg: 20, wiederholungen: 5 }, { gewicht_kg: 18, wiederholungen: 8 }, { gewicht_kg: 16, wiederholungen: 10 }]);
  assert.ok(zeilen(a).every((d) => !d.zuletzt_offen));
  ohneUndefined(p);
});

test("Verwaltung: nur der Name geändert → letzter Durchlauf bleibt gültig; nichts geändert → nichts schreiben", () => {
  const t = vorlageDrei(), ein = [durchlauf(15, [[18, 10]])], k = oeffne(t, ein);
  const p = v.planeVorlageBearbeitet(t, k.bloecke, k, " Kraft A ", Z());
  assert.equal(p.vorlage.name, "Kraft A");
  assert.equal("werte_geaendert_am" in p.vorlage, false);
  assert.deepEqual(p.vorlage.bloecke, t.bloecke);
  assert.equal("name" in v.planeVorlageBearbeitet(t, k.bloecke, k, "", Z()).vorlage, false);
  assert.deepEqual(v.planeVorlageBearbeitet(t, k.bloecke, k, "Kraft", Z()).schreiben, []);
});

test("Verwaltung: Block löschen und hinzufügen, neue Vorlage anlegen, nicht ohne Block", () => {
  const t = vorlageDrei(), k = oeffne(t, []);
  const ohne = w.blockLoeschen(k, k.bloecke[1].id);
  const { vorlage_block_id: _v, ...frei } = structuredClone(k.bloecke[2]);
  const p = v.planeVorlageBearbeitet(t, k.bloecke, { bloecke: [...ohne.bloecke, { ...frei, id: "bneu" }] }, "Kraft", Z());
  assert.deepEqual(p.vorlage.bloecke.slice(0, 2).map((b) => b.id), ["vb1", "vb3"]);
  assert.equal(p.vorlage.bloecke.length, 3);
  assert.deepEqual(p.vorlage.bloecke.map((b) => b.position), [0, 1, 2]);
  const neu = v.planeVorlageBearbeitet(null, [], k, "Neu", Z());
  assert.equal(neu.vorlage.name, "Neu");
  assert.equal(neu.vorlage.bloecke.some((b) => ["vb1", "vb2", "vb3"].includes(b.id)), false);
  assert.throws(() => v.planeVorlageBearbeitet(t, k.bloecke, { bloecke: [] }, "x", Z()), /Block/);
  assert.throws(() => v.planeVorlageBearbeitet(null, [], { bloecke: [] }, "x", Z()), /Block/);
});
