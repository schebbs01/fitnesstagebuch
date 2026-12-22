// Alle Läufe hier sind erfunden. Der echte Export kommt nie ins Repository.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as g from "../js/garmin.js";
import { letzteWerte, zuletztImSchnelleintrag } from "../js/eintrag.js";

const KOPF = "Aktivitätstyp,Datum,Favorit,Titel,Distanz,Kalorien,Zeit";
const csv = (...z) => [KOPF, ...z].join("\n");
const lauf = (start, km, zeit) => `Laufen,${start},false,"Erfunden, ""Park""","${km}","300","${zeit}"`;
const STAMM = {
  trainingsarten: [{ id: "lauf", name: "Laufen" }, { id: "kraft", name: "Kraft" }],
  uebungen: [{ id: "l1", trainingsart_id: "lauf", messgroessen: ["distanz_m", "dauer_s"] }, { id: "l2", trainingsart_id: "lauf", messgroessen: ["distanz_m", "dauer_s"] },
    { id: "p", trainingsart_id: "kraft", messgroessen: ["wiederholungen"] }, { id: "alt", trainingsart_id: "lauf", messgroessen: ["distanz_m", "dauer_s"], archiviert: true }],
  eintraege: [],
};
let n = 0;
const uhr = { zeit: "2030-06-01T10:00:00.000Z", neueId: () => "id" + ++n };

test("CSV: Anführungszeichen, Komma im Feld, Zeilenenden, BOM", () => {
  assert.deepEqual(g.zerlegeCsv('\uFEFFa,b\r\n"x, ""y""",2\r\n\r\n'), [["a", "b"], ['x, "y"', "2"]]);
});

test("Zahlen mit Komma und mit Punkt, Zeit mit Zehnteln", () => {
  assert.deepEqual(["5,01", "5.01", "12", "--", "", "1.234,5"].map(g.meterAus), [5010, 5010, 12000, null, null, null]);
  assert.deepEqual(["00:35:13", "01:00:00", "00:00:54,2", "00:22:15.6", "35:13", "--", "00:61:00"].map(g.sekundenAus), [2113, 3600, 54, 1336, 2113, null, null]);
});

test("Lesen: nur Läufe ab 1 km, neueste zuerst; der Rest wird gezählt, nicht verschwiegen", () => {
  const r = g.liesGarmin(csv(lauf("2030-01-02 08:00:00", "5,01", "00:30:00"), lauf("2030-03-04 09:00:00", "1,00", "00:06:00"), lauf("2030-03-05 09:00:00", "0,99", "00:06:00"),
    'Yoga,2030-01-03 08:00:00,false,"x","0,00","1","00:10:00"', lauf("2030-02-31 08:00:00", "5,00", "00:30:00"), lauf("2030-01-05 08:00:00", "--", "00:30:00"), lauf("2030-01-02 08:00:00", "5,01", "00:30:00")));
  assert.deepEqual(r.laeufe.map((l) => [l.id, l.datum, l.distanz_m, l.dauer_s]), [["garmin-20300304-090000", "2030-03-04", 1000, 360], ["garmin-20300102-080000", "2030-01-02", 5010, 1800]]);
  assert.deepEqual([r.zuKurz, r.andere, r.unlesbar], [1, 1, 2]);
  assert.equal(r.laeufe[1].ende, new Date(2030, 0, 2, 8, 30).toISOString());
  assert.throws(() => g.liesGarmin("a,b\n1,2"), /kein deutscher Garmin-Export/);
  assert.throws(() => g.liesGarmin(""), /kein deutscher Garmin-Export/);
});

test("Zielübungen: nur mit Distanz und Dauer, nicht archiviert", () => {
  assert.deepEqual(g.zielUebungen(STAMM).map((u) => u.id), ["l1", "l2"]);
});

test("Übernahme ist wiederholbar und überschreibt nichts", () => {
  const { laeufe } = g.liesGarmin(csv(lauf("2030-01-02 08:00:00", "5,01", "00:30:00"), lauf("2030-03-04 09:00:00", "6", "00:36:00")));
  const erst = g.planeUebernahme(laeufe, STAMM.uebungen[0], STAMM, [], uhr);
  assert.equal(erst.length, 2);
  const e = erst[1], x = e.bloecke[0].uebungen[0];
  assert.deepEqual([e.id, e.art, e.status, e.datum, e.dauer_s, e.dauer_quelle, e.geaendert_am], ["garmin-20300102-080000", "schnelleintrag", "fertig", "2030-01-02", 1800, "bloecke", uhr.zeit]);
  assert.deepEqual([x.uebung_id, x.durchgaenge[0].werte], ["l1", { distanz_m: 5010, dauer_s: 1800 }]);
  // Auch wenn ein Lauf inzwischen von Hand geändert oder einer anderen Übung zugeordnet wurde.
  const da = { ...STAMM, eintraege: [{ ...e, datum: "2030-01-09" }, erst[0]] };
  assert.deepEqual(g.planeUebernahme(laeufe, STAMM.uebungen[1], da, [], uhr), []);
  assert.deepEqual(g.lageDerLaeufe(laeufe, STAMM.uebungen[1], da).map((l) => l.lage), ["da", "da"]);
});

test("Tag mit eigenem Lauf: nur auf Wunsch; andere Trainingsart und andere Garmin-Läufe stören nicht", () => {
  const { laeufe } = g.liesGarmin(csv(lauf("2030-01-02 08:00:00", "5", "00:30:00"), lauf("2030-01-02 18:00:00", "3", "00:20:00"), lauf("2030-03-04 09:00:00", "6", "00:36:00")));
  const eigen = (id, uebung_id, datum) => ({ id, status: "fertig", datum, bloecke: [{ uebungen: [{ uebung_id, durchgaenge: [] }] }] });
  const b = { ...STAMM, eintraege: [eigen("a", "l2", "2030-01-02"), eigen("b", "p", "2030-03-04")] };
  assert.deepEqual(g.lageDerLaeufe(laeufe, STAMM.uebungen[0], b).map((l) => l.lage), ["neu", "selbst", "selbst"]);
  assert.deepEqual(g.planeUebernahme(laeufe, STAMM.uebungen[0], b, ["garmin-20300102-180000"], uhr).map((e) => e.id), ["garmin-20300304-090000", "garmin-20300102-180000"]);
  const nurGarmin = { ...STAMM, eintraege: [eigen("garmin-20300102-080000", "l1", "2030-01-02")] };
  assert.deepEqual(g.lageDerLaeufe(laeufe, STAMM.uebungen[0], nurGarmin).map((l) => l.lage), ["neu", "neu", "da"]);
});

test("Alte Läufe verdrängen nicht die Werte vom letzten Mal", () => {
  const t = "2031-01-01T10:00:00Z";
  const frisch = { id: "f", art: "schnelleintrag", status: "fertig", datum: "2031-01-01", erstellt_am: t, bloecke: [{ uebungen: [{ uebung_id: "l2", durchgaenge: [{ werte: { distanz_m: 7000 }, abgehakt_am: t }] }] }] };
  const { laeufe } = g.liesGarmin(csv(lauf("2030-01-02 08:00:00", "5", "00:30:00")));
  const alle = [frisch, ...g.planeUebernahme(laeufe, STAMM.uebungen[1], STAMM, [], uhr)];
  assert.equal(zuletztImSchnelleintrag(alle), "l2");
  assert.deepEqual(letzteWerte("l2", alle), { distanz_m: 7000 });
});
