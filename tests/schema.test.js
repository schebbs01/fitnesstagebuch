import { test } from "node:test";
import assert from "node:assert/strict";
import { vergleicheVersion, hebeAn, SCHEMA_VERSION } from "../js/schema.js";

test("Versionsvergleich: neu, gleich, umstellen, zu neu, ungültig", () => {
  assert.equal(vergleicheVersion(null, 2), "neu");
  assert.equal(vergleicheVersion(undefined, 2), "neu");
  assert.equal(vergleicheVersion(2, 2), "gleich");
  assert.equal(vergleicheVersion(1, 2), "umstellen");
  assert.equal(vergleicheVersion(3, 2), "zu_neu");
  assert.equal(vergleicheVersion(0, 2), "ungueltig");
  assert.equal(vergleicheVersion("1", 2), "ungueltig");
});

test("App startet mit Schemaversion 1", () => {
  assert.equal(SCHEMA_VERSION, 1);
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
