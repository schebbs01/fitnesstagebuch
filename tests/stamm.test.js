import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ordneMessgroessen, messgroessenText, vergleichsName, versteckteUebung, sichtbareUebungen, aehnlicheNamen,
  voreingestellteTrainingsart, anzahlEintraegeMit, startseiteWerte, zweiteUebungFuer,
  planeNeueTrainingsart, planeTrainingsartAendern, planeNeueUebung, planeUebungAendern,
  planeUebungLoeschen, planeTrainingsartLoeschen, verwendungText, planeEinblenden, istAusgeblendet, mitJeSeite,
} from "../js/stamm.js";
import { leistung } from "../js/eintrag.js";

const zeit = "2026-11-28T10:00:00.000Z";
const ids = () => { let n = 0; return () => "neu" + ++n; };
const opt = () => ({ zeit, neueId: ids() });

const bestand = () => ({
  trainingsarten: [
    { id: "kraft", name: "Krafttraining", eigenstaendig: false, auf_startseite: false },
    { id: "lauf", name: "Laufen", eigenstaendig: true, auf_startseite: true },
  ],
  uebungen: [
    { id: "push", name: "Push-up", trainingsart_id: "kraft", messgroessen: ["wiederholungen"], je_seite: false, erstellt_am: "2026-11-01T10:00:00Z" },
    { id: "laufen", name: "Laufen", trainingsart_id: "lauf", messgroessen: ["distanz_m", "dauer_s"], je_seite: false, erstellt_am: "2026-11-05T10:00:00Z" },
    { id: "swing", name: "Kettlebell Swing", trainingsart_id: "kraft", messgroessen: ["gewicht_kg", "wiederholungen"], je_seite: false, erstellt_am: "2026-11-03T10:00:00Z" },
  ],
  vorlagen: [],
  eintraege: [
    { id: "e1", bloecke: [{ uebungen: [{ uebung_id: "push" }] }] },
    { id: "e2", bloecke: [{ uebungen: [{ uebung_id: "swing" }] }, { uebungen: [{ uebung_id: "push" }] }] },
  ],
});
const geschrieben = (plan, sammlung) => plan.schreiben.filter((s) => s.sammlung === sammlung).map((s) => s.daten);

test("Messgrößen stehen immer in der festen Reihenfolge, ohne Doppelte", () => {
  assert.deepEqual(ordneMessgroessen(["dauer_s", "gewicht_kg", "dauer_s", "quatsch", "wiederholungen"]), ["gewicht_kg", "wiederholungen", "dauer_s"]);
  assert.equal(messgroessenText(["distanz_m", "gewicht_kg"]), "Gewicht, Distanz");
});

test("Vergleichsform ignoriert Groß-/Kleinschreibung, Bindestriche und Leerzeichen", () => {
  assert.equal(vergleichsName("Push-up"), vergleichsName("push up"));
  assert.equal(vergleichsName("Pushup"), "pushup");
  assert.equal(vergleichsName("Fußgelenk"), "fussgelenk");
});

test("Ähnliche Namen: gleich oder enthalten, die eigene Übung zählt nicht", () => {
  const u = bestand().uebungen;
  assert.deepEqual(aehnlicheNamen("pushup", u).map((x) => x.id), ["push"]);
  assert.deepEqual(aehnlicheNamen("Swing", u).map((x) => x.id), ["swing"]);
  assert.deepEqual(aehnlicheNamen("Push-up", u, "push"), []);
  assert.deepEqual(aehnlicheNamen("Ab", u), []); // zu kurz für „enthält“
  assert.deepEqual(aehnlicheNamen("", u), []);
});

test("Versteckte Übung: nur bei eigenständiger Trainingsart mit genau einer Übung, unabhängig vom Namen", () => {
  const b = bestand();
  assert.equal(versteckteUebung(b.trainingsarten[1], b.uebungen).id, "laufen");
  assert.equal(versteckteUebung(b.trainingsarten[0], b.uebungen), null);
  b.uebungen[1].name = "Dauerlauf"; // anderer Name, trotzdem versteckt
  assert.equal(versteckteUebung(b.trainingsarten[1], b.uebungen).id, "laufen");
  assert.deepEqual(sichtbareUebungen(b).map((u) => u.id), ["push", "swing"]);
});

test("Voreingestellte Trainingsart: die der zuletzt angelegten sichtbaren Übung", () => {
  const b = bestand();
  assert.equal(voreingestellteTrainingsart(b), "kraft"); // Laufen ist neuer, aber versteckt
  assert.equal(voreingestellteTrainingsart({ trainingsarten: [], uebungen: [], eintraege: [] }), null);
});

test("Einträge je Übung zählen jeden Eintrag einmal", () => {
  const e = bestand().eintraege;
  assert.equal(anzahlEintraegeMit("push", e), 2);
  assert.equal(anzahlEintraegeMit("swing", e), 1);
  assert.equal(anzahlEintraegeMit("laufen", e), 0);
});

test("Distanz der Trainingsart für den Startseiten-Schalter", () => {
  const u = bestand().uebungen;
  assert.ok(startseiteWerte("lauf", u).includes("distanz_m"));
  assert.ok(!startseiteWerte("kraft", u).includes("distanz_m"));
});

test("Neue normale Trainingsart: ein Dokument mit allen Feldern", () => {
  const p = planeNeueTrainingsart({ name: "  Mobility " }, bestand(), opt());
  assert.equal(p.schreiben.length, 1);
  assert.deepEqual(p.trainingsart, { id: "neu1", name: "Mobility", eigenstaendig: false, auf_startseite: false, startseite_wert: "distanz_m", erstellt_am: zeit, geaendert_am: zeit });
});

test("Neue eigenständige Trainingsart legt die versteckte Übung mit an", () => {
  const p = planeNeueTrainingsart({ name: "Schwimmen", eigenstaendig: true, messgroessen: ["dauer_s", "distanz_m"] }, bestand(), opt());
  const [u] = geschrieben(p, "uebungen");
  assert.equal(u.name, "Schwimmen");
  assert.equal(u.trainingsart_id, p.trainingsart.id);
  assert.deepEqual(u.messgroessen, ["distanz_m", "dauer_s"]);
  assert.equal(u.archiviert, false);
  assert.equal(u.je_seite, false);
});

test("Ohne Name oder ohne Messgröße wird nichts angelegt", () => {
  assert.throws(() => planeNeueTrainingsart({ name: " " }, bestand(), opt()), /Namen/);
  assert.throws(() => planeNeueTrainingsart({ name: "Rad", eigenstaendig: true, messgroessen: [] }, bestand(), opt()), /Messgröße/);
});

test("Höchstens eine Trainingsart auf der Startseite", () => {
  const p = planeNeueTrainingsart({ name: "Rad", eigenstaendig: true, messgroessen: ["distanz_m"], auf_startseite: true }, bestand(), opt());
  const ta = geschrieben(p, "trainingsarten");
  assert.equal(ta.find((t) => t.id === "lauf").auf_startseite, false);
  assert.equal(ta.find((t) => t.name === "Rad").auf_startseite, true);
  const ohne = planeTrainingsartAendern("kraft", { name: "Krafttraining" }, bestand(), { zeit });
  assert.equal(ohne.schreiben.length, 1); // Schalter aus: andere bleiben unberührt
});

test("Umbenennen einer eigenständigen Trainingsart benennt die versteckte Übung mit um", () => {
  const p = planeTrainingsartAendern("lauf", { name: "Joggen", messgroessen: ["distanz_m", "dauer_s", "gewicht_kg"], auf_startseite: true }, bestand(), { zeit });
  const [u] = geschrieben(p, "uebungen");
  assert.equal(u.id, "laufen");
  assert.equal(u.name, "Joggen");
  assert.deepEqual(u.messgroessen, ["gewicht_kg", "distanz_m", "dauer_s"]);
  assert.equal(geschrieben(p, "trainingsarten")[0].name, "Joggen");
});

test("Neue Übung in normaler Trainingsart", () => {
  const p = planeNeueUebung({ name: "Row", trainingsart_id: "kraft", messgroessen: ["wiederholungen", "gewicht_kg"], je_seite: true }, bestand(), opt());
  assert.equal(p.schreiben.length, 1);
  assert.deepEqual(p.uebung, { id: "neu1", name: "Row", trainingsart_id: "kraft", messgroessen: ["gewicht_kg", "wiederholungen"], je_seite: true, archiviert: false, erstellt_am: zeit, geaendert_am: zeit });
});

test("Neue Übung „eigenständig“: neue Trainingsart mit dem Namen der Übung, Übung wird versteckt", () => {
  const p = planeNeueUebung({ name: "Seilspringen", trainingsart_id: "eigen", messgroessen: ["dauer_s"] }, bestand(), opt());
  assert.equal(p.trainingsart.name, "Seilspringen");
  assert.equal(p.trainingsart.eigenstaendig, true);
  assert.equal(p.uebung.trainingsart_id, p.trainingsart.id);
  const danach = { ...bestand(), trainingsarten: [...bestand().trainingsarten, p.trainingsart], uebungen: [...bestand().uebungen, p.uebung] };
  assert.ok(!sichtbareUebungen(danach).some((u) => u.id === p.uebung.id));
});

test("Zweite Übung für eine eigenständige Trainingsart braucht die Rückfrage", () => {
  assert.equal(zweiteUebungFuer("lauf", bestand()).id, "laufen");
  assert.equal(zweiteUebungFuer("kraft", bestand()), null);
  assert.equal(zweiteUebungFuer("lauf", bestand(), "laufen"), null); // die versteckte Übung selbst
  assert.throws(() => planeNeueUebung({ name: "Intervalllauf", trainingsart_id: "lauf", messgroessen: ["distanz_m"] }, bestand(), opt()), /Rückfrage/);
});

test("Zweite Übung: Trainingsart nicht mehr eigenständig, bisherige Übung umbenannt und sichtbar", () => {
  const b = bestand();
  const p = planeNeueUebung({ name: "Intervalllauf", trainingsart_id: "lauf", messgroessen: ["distanz_m", "dauer_s"], zweiteUebung: { nameBisherige: " Dauerlauf " } }, b, opt());
  const ta = geschrieben(p, "trainingsarten")[0];
  assert.equal(ta.eigenstaendig, false);
  assert.equal(ta.name, "Laufen");
  assert.equal(ta.auf_startseite, true); // km-Kachel bleibt
  const uebungen = geschrieben(p, "uebungen");
  assert.equal(uebungen.find((u) => u.id === "laufen").name, "Dauerlauf");
  assert.equal(uebungen.find((u) => u.name === "Intervalllauf").trainingsart_id, "lauf");
  const danach = { ...b, trainingsarten: b.trainingsarten.map((t) => (t.id === "lauf" ? ta : t)), uebungen: [...b.uebungen.filter((u) => u.id !== "laufen"), ...uebungen] };
  assert.deepEqual(sichtbareUebungen(danach).map((u) => u.name).sort(), ["Dauerlauf", "Intervalllauf", "Kettlebell Swing", "Push-up"]);
});

test("Zweite Übung ohne neuen Namen: bisherige Übung bleibt, wie sie ist", () => {
  const p = planeNeueUebung({ name: "Intervalllauf", trainingsart_id: "lauf", messgroessen: ["distanz_m"], zweiteUebung: { nameBisherige: "" } }, bestand(), opt());
  assert.ok(!geschrieben(p, "uebungen").some((u) => u.id === "laufen"));
});

test("Kein Weg zurück: nach der zweiten Übung bleibt eine Trainingsart mit einer Übung sichtbar", () => {
  const b = bestand();
  b.trainingsarten[1].eigenstaendig = false; // nach dem Wechsel, zweite Übung wieder weg
  assert.equal(versteckteUebung(b.trainingsarten[1], b.uebungen), null);
  assert.ok(sichtbareUebungen(b).some((u) => u.id === "laufen"));
});

test("Übung ändern: umbenennen, verschieben, Messgröße abwählen", () => {
  const b = { ...bestand(), trainingsarten: [...bestand().trainingsarten, { id: "mob", name: "Mobility", eigenstaendig: false }] };
  const p = planeUebungAendern("swing", { name: "KB Swing", trainingsart_id: "mob", messgroessen: ["wiederholungen"] }, b, { zeit });
  assert.equal(p.schreiben.length, 1);
  assert.equal(p.uebung.name, "KB Swing");
  assert.equal(p.uebung.trainingsart_id, "mob");
  assert.deepEqual(p.uebung.messgroessen, ["wiederholungen"]);
  assert.equal(p.uebung.erstellt_am, "2026-11-03T10:00:00Z");
  assert.equal(p.uebung.geaendert_am, zeit);
});

test("Übung in eine eigenständige Trainingsart verschieben braucht die Rückfrage", () => {
  assert.throws(() => planeUebungAendern("swing", { name: "Swing", trainingsart_id: "lauf", messgroessen: ["wiederholungen"] }, bestand(), { zeit }), /Rückfrage/);
  const p = planeUebungAendern("swing", { name: "Swing", trainingsart_id: "lauf", messgroessen: ["wiederholungen"], zweiteUebung: { nameBisherige: "Dauerlauf" } }, bestand(), { zeit });
  assert.equal(geschrieben(p, "trainingsarten")[0].eigenstaendig, false);
});

test("„Je Seite“ ohne Einträge frei änderbar, mit Einträgen nur nach Rückfrage", () => {
  const b = bestand();
  b.uebungen.push({ id: "getup", name: "Get-up", trainingsart_id: "kraft", messgroessen: ["wiederholungen"], je_seite: false });
  assert.equal(planeUebungAendern("getup", { name: "Get-up", messgroessen: ["wiederholungen"], je_seite: true }, b, { zeit }).uebung.je_seite, true);
  assert.throws(() => planeUebungAendern("push", { name: "Push-up", messgroessen: ["wiederholungen"], je_seite: true }, b, { zeit }), /bisherigen/);
  assert.equal(planeUebungAendern("push", { name: "Push-ups", messgroessen: ["wiederholungen"], je_seite: false }, b, { zeit }).uebung.name, "Push-ups");
});

test("Startseiten-Schalter nur bei Trainingsarten mit Distanz, Laufen behält ihn sonst", () => {
  const ohne = planeNeueTrainingsart({ name: "Rad", eigenstaendig: true, messgroessen: ["dauer_s"], auf_startseite: true }, bestand(), opt());
  assert.equal(ohne.trainingsart.auf_startseite, false);
  assert.equal(ohne.schreiben.length, 2); // Laufen bleibt unberührt
  const normal = planeNeueTrainingsart({ name: "Mobility", auf_startseite: true }, bestand(), opt());
  assert.equal(normal.trainingsart.auf_startseite, false);
  const kraft = planeTrainingsartAendern("kraft", { name: "Krafttraining", auf_startseite: true }, bestand(), { zeit });
  assert.equal(kraft.trainingsart.auf_startseite, false);
  assert.equal(kraft.schreiben.length, 1);
  const lauf = planeTrainingsartAendern("lauf", { name: "Laufen", messgroessen: ["dauer_s"], auf_startseite: true }, bestand(), { zeit });
  assert.equal(lauf.trainingsart.auf_startseite, false); // Distanz abgewählt
});

test("Verliert eine Trainingsart durch Ändern einer Übung ihre Distanz, verliert sie den Startseiten-Schalter", () => {
  const b = bestand();
  b.trainingsarten[1].eigenstaendig = false; // Laufen nach dem Wechsel zur zweiten Übung, nur Dauerlauf übrig
  const p = planeUebungAendern("laufen", { name: "Laufen", messgroessen: ["dauer_s"] }, b, { zeit });
  assert.equal(geschrieben(p, "trainingsarten").find((t) => t.id === "lauf").auf_startseite, false);
  const weg = planeUebungAendern("laufen", { name: "Laufen", trainingsart_id: "kraft", messgroessen: ["distanz_m"] }, b, { zeit });
  assert.equal(geschrieben(weg, "trainingsarten").find((t) => t.id === "lauf").auf_startseite, false);
  const bleibt = planeUebungAendern("laufen", { name: "Dauerlauf", messgroessen: ["distanz_m", "dauer_s"] }, b, { zeit });
  assert.equal(geschrieben(bleibt, "trainingsarten").length, 0);
});

test("Übung ohne Einträge und Vorlagen lässt sich löschen", () => {
  const b = bestand();
  b.uebungen.push({ id: "row", name: "Row", trainingsart_id: "kraft", messgroessen: ["wiederholungen"] });
  const p = planeUebungLoeschen("row", b, { zeit });
  assert.deepEqual(p.schreiben, [{ sammlung: "uebungen", id: "row", loeschen: true }]);
});

test("Übung mit Einträgen oder in einer Vorlage (auch archiviert) wird archiviert statt gelöscht", () => {
  const b = bestand();
  const p = planeUebungLoeschen("push", b, { zeit });
  assert.equal(p.archiviert, true);
  assert.equal(p.schreiben.length, 1);
  assert.deepEqual(p.schreiben[0].daten, { ...b.uebungen.find((u) => u.id === "push"), archiviert: true, geaendert_am: zeit });
  assert.equal(verwendungText("push", b), "2 Einträgen");
  b.uebungen.push({ id: "row", name: "Row", trainingsart_id: "kraft", messgroessen: ["wiederholungen"] });
  assert.equal(verwendungText("row", b), null);
  b.vorlagen = [{ id: "v1", archiviert: true, bloecke: [{ uebungen: [{ uebung_id: "row" }] }] }];
  assert.equal(verwendungText("row", b), "1 Workout");
  assert.equal(planeUebungLoeschen("row", b, { zeit }).archiviert, true);
  assert.throws(() => planeUebungLoeschen("laufen", b, { zeit }), /eigenständigen/);
});

test("Wieder einblenden; Trainingsart fehlt in der Auswahl, solange alle ihre Übungen archiviert sind", () => {
  const b = bestand();
  assert.equal(istAusgeblendet("kraft", b.uebungen), false);
  assert.equal(istAusgeblendet("gibtsnicht", b.uebungen), false); // ohne Übungen bleibt sie wählbar
  b.uebungen = b.uebungen.map((u) => (u.trainingsart_id === "kraft" ? { ...u, archiviert: true } : u));
  assert.equal(istAusgeblendet("kraft", b.uebungen), true);
  assert.notEqual(voreingestellteTrainingsart(b), "kraft");
  const p = planeEinblenden("push", b, { zeit });
  assert.equal(p.uebung.archiviert, false);
  assert.equal(istAusgeblendet("kraft", b.uebungen.map((u) => (u.id === "push" ? p.uebung : u))), false);
});

// Zwei Einträge mit derselben Übung, dazu eine fremde Übung im selben Block
const jsBestand = () => {
  const b = bestand();
  const x = (uebung_id, je_seite, n) => ({ id: uebung_id + n, uebung_id, je_seite, durchgaenge: [{ id: "d" + n, werte: { wiederholungen: n }, aufwaermsatz: false, abgehakt_am: "2026-12-20T10:00:00.000Z" }] });
  b.eintraege = [
    { id: "a", datum: "2026-12-20", bloecke: [{ id: "b1", uebungen: [x("push", false, 10), x("swing", false, 20)] }] },
    { id: "b", datum: "2026-12-21", bloecke: [{ id: "b2", uebungen: [x("push", true, 5)] }] },
    { id: "c", datum: "2026-12-21", bloecke: [{ id: "b3", uebungen: [x("swing", false, 7)] }] },
  ];
  return b;
};
const push = { name: "Push-up", messgroessen: ["wiederholungen"], je_seite: true };

test("„Je Seite“ nur für neue Einträge: kein Eintrag wird geschrieben", () => {
  const p = planeUebungAendern("push", { ...push, bisherige: false }, jsBestand(), { zeit });
  assert.equal(p.uebung.je_seite, true);
  assert.equal(geschrieben(p, "eintraege").length, 0);
});

test("„Je Seite“ auch für bisherige: nur betroffene Einträge, nur diese Übung, Werte unverändert, Summe verdoppelt", () => {
  const b = jsBestand(), vorher = structuredClone(b);
  const p = planeUebungAendern("push", { ...push, bisherige: true }, b, { zeit });
  const e = geschrieben(p, "eintraege");
  assert.deepEqual(e.map((x) => x.id), ["a"]);
  const [xp, xs] = e[0].bloecke[0].uebungen;
  assert.equal(xp.je_seite, true);
  assert.equal(xs.je_seite, false);
  assert.deepEqual(xp.durchgaenge, vorher.eintraege[0].bloecke[0].uebungen[0].durchgaenge);
  assert.equal(leistung(vorher.eintraege[0].bloecke[0].uebungen[0]).wiederholungen, 10);
  assert.equal(leistung(xp).wiederholungen, 20);
  assert.deepEqual(b, vorher); // Bestand selbst bleibt unberührt
  assert.deepEqual(mitJeSeite(mitJeSeite(vorher.eintraege[0], "push", true), "push", false), vorher.eintraege[0]);
});

test("„Je Seite“ ohne Rückfrage, wenn alle Einträge den neuen Wert schon haben", () => {
  const b = jsBestand();
  b.eintraege = [b.eintraege[1]];
  assert.equal(planeUebungAendern("push", push, b, { zeit }).schreiben.length, 1);
});

test("Löschen der letzten Distanz-Übung nimmt den Startseiten-Schalter", () => {
  const b = bestand();
  b.trainingsarten[1].eigenstaendig = false;
  b.uebungen.push({ id: "intervall", name: "Intervalllauf", trainingsart_id: "lauf", messgroessen: ["dauer_s"] });
  const p = planeUebungLoeschen("laufen", b, { zeit });
  assert.equal(p.schreiben.find((s) => s.sammlung === "trainingsarten").daten.auf_startseite, false);
});

test("Trainingsart: nur ohne Übungen löschbar, eigenständige samt versteckter Übung", () => {
  const b = bestand();
  assert.throws(() => planeTrainingsartLoeschen("kraft", b), /zuerst alle Übungen verschieben oder löschen, auch archivierte/);
  const lauf = planeTrainingsartLoeschen("lauf", b);
  assert.deepEqual(lauf.schreiben.map((s) => s.id), ["lauf", "laufen"]);
  b.eintraege.push({ id: "e3", bloecke: [{ uebungen: [{ uebung_id: "laufen" }] }] });
  const archiv = planeTrainingsartLoeschen("lauf", b, { zeit });
  assert.equal(archiv.archiviert, true);
  assert.deepEqual(archiv.schreiben.map((s) => [s.sammlung, s.daten.id, s.daten.archiviert]), [["uebungen", "laufen", true]]);
  b.trainingsarten.push({ id: "leer", name: "Mobility", eigenstaendig: false });
  assert.deepEqual(planeTrainingsartLoeschen("leer", b).schreiben, [{ sammlung: "trainingsarten", id: "leer", loeschen: true }]);
});

test("Kachelwerte: Distanz und Dauer nur mit passender Messgröße, Einträge ab der ersten Übung", () => {
  const b = bestand();
  assert.deepEqual(startseiteWerte("lauf", b.uebungen), ["distanz_m", "dauer_s", "eintraege"]);
  assert.deepEqual(startseiteWerte("x", [{ trainingsart_id: "x", messgroessen: ["wiederholungen"] }]), ["eintraege"]);
  assert.deepEqual(startseiteWerte("leer", b.uebungen), []);
});

test("Kachelwert: Krafttraining mit Einträgen auf die Startseite, Laufen verliert den Schalter", () => {
  const p = planeTrainingsartAendern("kraft", { name: "Krafttraining", auf_startseite: true, startseite_wert: "eintraege" }, bestand(), { zeit });
  assert.deepEqual([p.trainingsart.auf_startseite, p.trainingsart.startseite_wert], [true, "eintraege"]);
  assert.equal(geschrieben(p, "trainingsarten").find((t) => t.id === "lauf").auf_startseite, false);
});

test("Kachelwert: Die Kachel bleibt, solange ihr Wert möglich ist, auch wenn die Distanz wegfällt", () => {
  const b = bestand();
  Object.assign(b.trainingsarten[1], { eigenstaendig: false, startseite_wert: "dauer_s" });
  const p = planeUebungAendern("laufen", { name: "Laufen", messgroessen: ["dauer_s"] }, b, { zeit });
  assert.equal(geschrieben(p, "trainingsarten").length, 0);
  const weg = planeUebungAendern("laufen", { name: "Laufen", messgroessen: ["distanz_m"] }, b, { zeit });
  assert.equal(geschrieben(weg, "trainingsarten")[0].auf_startseite, false);
});
