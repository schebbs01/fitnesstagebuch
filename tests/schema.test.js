import { test } from "node:test";
import assert from "node:assert/strict";
import { vergleicheVersion, hebeAn, SCHEMA_VERSION, ergaenzeFehlendeFelder } from "../js/schema.js";
import { baueSicherung, liesSicherung, planeErsetzen } from "../js/sicherung.js";

test("Versionsvergleich: neu, gleich, umstellen, zu neu, ungültig", () => {
  assert.equal(vergleicheVersion(null, 2), "neu");
  assert.equal(vergleicheVersion(undefined, 2), "neu");
  assert.equal(vergleicheVersion(2, 2), "gleich");
  assert.equal(vergleicheVersion(1, 2), "umstellen");
  assert.equal(vergleicheVersion(3, 2), "zu_neu");
  assert.equal(vergleicheVersion(0, 2), "ungueltig");
  assert.equal(vergleicheVersion("1", 2), "ungueltig");
});

test("App schreibt Schemaversion 5", () => {
  assert.equal(SCHEMA_VERSION, 5);
});

test("Anheben läuft Schritt für Schritt und lässt das Original unverändert", () => {
  const umstellungen = {
    2: (b) => ({ ...b, eintraege: b.eintraege.map((e) => ({ ...e, v2: true })) }),
    3: (b) => ({ ...b, eintraege: b.eintraege.map((e) => ({ ...e, v3: e.v2 === true })) }),
  };
  const alt = { trainingsarten: [], uebungen: [], vorlagen: [], eintraege: [{ id: "a" }] };
  const neu = hebeAn(alt, 1, 3, umstellungen);
  assert.deepEqual(neu.eintraege, [{ id: "a", v2: true, v3: true }]);
  assert.deepEqual(alt.eintraege, [{ id: "a" }]);
});

test("Gleiche Version: Bestand bleibt gleich", () => {
  const b = { trainingsarten: [], uebungen: [], vorlagen: [], eintraege: [{ id: "x" }] };
  assert.deepEqual(hebeAn(b, 1, 1, {}), b);
});

test("Fehlende Umstellung und neuere Daten werden abgelehnt", () => {
  const b = { trainingsarten: [], uebungen: [], vorlagen: [], eintraege: [] };
  assert.throws(() => hebeAn(b, 1, 2, {}), /Umstellung auf Schemaversion 2 fehlt/);
  assert.throws(() => hebeAn(b, 3, 2, {}), /neuer als diese App/);
});

// ---------- Umstellung 1 → 2: fehlende Felder ergänzen ----------

const Z = "2026-11-27T10:00:00.000Z";
const vollstaendig = () => ({
  trainingsarten: [{ id: "t1", name: "Kraft", eigenstaendig: false, auf_startseite: false, erstellt_am: Z, geaendert_am: Z }],
  uebungen: [{ id: "u1", name: "Swing", trainingsart_id: "t1", messgroessen: ["wiederholungen"], je_seite: true, archiviert: false, erstellt_am: Z, geaendert_am: Z }],
  vorlagen: [],
  eintraege: [{
    id: "e1", art: "schnelleintrag", status: "fertig", datum: "2026-11-27", erstellt_am: Z, geaendert_am: Z, notiz: "gut",
    bloecke: [{ id: "b1", position: 0, format: "einmal", ablauf: "nacheinander", uebungen: [{
      id: "x1", position: 0, uebung_id: "u1", je_seite: true,
      durchgaenge: [{ id: "d1", werte: { wiederholungen: 10 }, aufwaermsatz: false, abgehakt_am: Z }],
    }] }],
  }],
});

test("Umstellung 1 → 2 lässt vollständige Daten genau so, wie sie sind", () => {
  const b = vollstaendig();
  assert.deepEqual(hebeAn(b, 1, 2), b);
});

test("Umstellung 1 → 2 ergänzt fehlende Felder mit den Standardwerten", () => {
  const alt = {
    trainingsarten: [{ id: "t1", name: "Kraft", erstellt_am: Z }],
    uebungen: [{ id: "u1", name: "Swing", trainingsart_id: "t1", messgroessen: ["wiederholungen"], je_seite: true, geaendert_am: Z },
      { id: "u2", name: "Squat", trainingsart_id: "t1", messgroessen: ["wiederholungen"], erstellt_am: Z, geaendert_am: Z }],
    vorlagen: [{ id: "v1", name: "Montag", erstellt_am: Z, geaendert_am: Z, bloecke: [] }],
    eintraege: [
      { id: "e1", art: "gtg", status: "fertig", datum: "2026-11-27", erstellt_am: Z, geaendert_am: Z,
        bloecke: [{ id: "b1", position: 0, format: "klassisch", uebungen: [
          { id: "x1", position: 0, uebung_id: "u1", durchgaenge: [{ id: "d1", werte: { wiederholungen: 5 }, abgehakt_am: Z }, { id: "d2", abgehakt_am: Z }] },
          { id: "x2", position: 1, uebung_id: "weg", je_seite: true, durchgaenge: [] },
        ] }] },
      { id: "e2", art: "schnelleintrag", status: "fertig", datum: "2026-11-26", erstellt_am: Z, geaendert_am: Z },
    ],
  };
  const neu = hebeAn(alt, 1, 2);
  assert.deepEqual(neu.trainingsarten[0], { id: "t1", name: "Kraft", erstellt_am: Z, geaendert_am: Z, eigenstaendig: false, auf_startseite: false });
  assert.equal(neu.uebungen[0].erstellt_am, Z);
  assert.equal(neu.uebungen[0].archiviert, false);
  assert.equal(neu.uebungen[0].je_seite, true, "vorhandener Wert bleibt");
  assert.equal(neu.uebungen[1].je_seite, false);
  assert.equal(neu.vorlagen[0].archiviert, false);
  assert.deepEqual(neu.vorlagen[0].bloecke, [], "Vorlagen-Blöcke bleiben unberührt");
  const b = neu.eintraege[0].bloecke[0];
  assert.equal(b.ablauf, "nacheinander");
  assert.equal(b.uebungen[0].je_seite, true, "je Seite aus der Übung kopiert");
  assert.equal(b.uebungen[1].je_seite, true, "vorhandener Wert bleibt, auch ohne Übung");
  assert.deepEqual(b.uebungen[0].durchgaenge[0], { id: "d1", werte: { wiederholungen: 5 }, abgehakt_am: Z, aufwaermsatz: false });
  assert.deepEqual(b.uebungen[0].durchgaenge[1], { id: "d2", abgehakt_am: Z, werte: {}, aufwaermsatz: false });
  assert.deepEqual(neu.eintraege[1].bloecke, []);
  assert.equal(alt.uebungen[1].je_seite, undefined, "Original unverändert");
});

test("Umstellung 1 → 2 ändert keine Werte, nur Fehlendes (auch geaendert_am bleibt)", () => {
  const b = vollstaendig();
  b.uebungen[0].archiviert = true;
  b.eintraege[0].bloecke[0].uebungen[0].durchgaenge[0].aufwaermsatz = true;
  b.eintraege[0].geaendert_am = "2026-11-28T08:00:00.000Z";
  assert.deepEqual(hebeAn(b, 1, 2), b);
});

test("Umstellung 1 → 2 zweimal angewendet ergibt dasselbe", () => {
  const alt = { trainingsarten: [{ id: "t1", name: "A" }], uebungen: [], vorlagen: [], eintraege: [{ id: "e", bloecke: [{ id: "b", uebungen: [{ id: "x", durchgaenge: [{ id: "d" }] }] }] }] };
  const einmal = ergaenzeFehlendeFelder(alt);
  assert.deepEqual(ergaenzeFehlendeFelder(einmal), einmal);
});

test("Umstellung 1 → 2 mit leerem Bestand und fehlenden Sammlungen (echtes Konto zu Beginn von Etappe B)", () => {
  assert.deepEqual(hebeAn({ trainingsarten: [], uebungen: [], vorlagen: [], eintraege: [] }, 1, 2),
    { trainingsarten: [], uebungen: [], vorlagen: [], eintraege: [] });
  assert.deepEqual(hebeAn({}, 1, 2), { trainingsarten: [], uebungen: [], vorlagen: [], eintraege: [] });
});

test("Umstellung schreibt alle Dokumente neu und löscht nichts", () => {
  const b = vollstaendig();
  const plan = planeErsetzen(b, hebeAn(b, 1, 2));
  for (const s of Object.keys(plan)) assert.deepEqual(plan[s].loeschen, []);
  assert.equal(plan.eintraege.schreiben.length, 1);
  assert.equal(plan.uebungen.schreiben.length, 1);
});

test("Wiederherstellen: Datei oder Kopie mit Schemaversion 1 wird auf 2 angehoben", () => {
  const alt = vollstaendig();
  delete alt.uebungen[0].archiviert;
  const text = JSON.stringify(baueSicherung({ konto: "test2@fitness.test", schemaVersion: 1, bestand: alt, zeitpunkt: Z, anlass: "vor Wiederherstellen" }));
  const q = liesSicherung(text);
  assert.equal(q.schemaVersion, 1);
  assert.equal(vergleicheVersion(q.schemaVersion), "umstellen");
  const neu = hebeAn(q.bestand, q.schemaVersion);
  assert.equal(neu.uebungen[0].archiviert, false);
  assert.deepEqual(neu.eintraege, vollstaendig().eintraege);
});

test("Wiederherstellen: Datei mit Schemaversion 2 bekommt nur den Kachelwert, eine neuere wird abgelehnt", () => {
  const b = vollstaendig();
  const zwei = liesSicherung(JSON.stringify(baueSicherung({ konto: null, schemaVersion: 2, bestand: b, zeitpunkt: Z })));
  assert.deepEqual(hebeAn(zwei.bestand, zwei.schemaVersion), { ...b, trainingsarten: b.trainingsarten.map((t) => ({ ...t, startseite_wert: "distanz_m" })) });
  const sechs = liesSicherung(JSON.stringify(baueSicherung({ konto: null, schemaVersion: 6, bestand: b, zeitpunkt: Z })));
  assert.equal(vergleicheVersion(sechs.schemaVersion), "zu_neu");
  assert.throws(() => hebeAn(sechs.bestand, sechs.schemaVersion), /neuer als diese App/);
});

test("Umstellung 3 → 4: Trainingsarten bekommen den Kachelwert Distanz, sonst ändert sich nichts", () => {
  const b = vollstaendig();
  const neu = hebeAn(b, 3);
  assert.equal(neu.trainingsarten[0].startseite_wert, "distanz_m");
  assert.deepEqual({ ...neu, trainingsarten: b.trainingsarten }, b);
  neu.trainingsarten[0].startseite_wert = "eintraege";
  assert.equal(hebeAn(neu, 3).trainingsarten[0].startseite_wert, "eintraege"); // zweimal angewendet: gewählter Wert bleibt
});

test("Umstellung 4 → 5 ändert nichts (nur Schutz vor älteren Fassungen)", () => {
  const b = hebeAn(vollstaendig(), 3, 4);
  assert.deepEqual(hebeAn(b, 4), b);
});
