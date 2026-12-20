import { test } from "node:test";
import assert from "node:assert/strict";
import {
  istBeendet, darfNeuStarten, zaehleNeustart, packeZustand, entpackeZustand,
  NEUSTART_SPERRE_MS, ZUSTAND_MAX_ALTER_MS,
} from "../js/neustart.js";

const T0 = Date.parse("2026-12-20T12:00:00Z");

test("Neustart: erkennt den stillgelegten Firestore-Zugang", () => {
  assert.equal(istBeendet({ code: "failed-precondition", message: "The client has already been terminated." }), true);
  assert.equal(istBeendet({ code: "failed-precondition", message: "Failed to obtain exclusive access" }), false);
  assert.equal(istBeendet({ code: "unavailable", message: "The client has already been terminated." }), false);
  assert.equal(istBeendet(new Error("Kein Internet.")), false);
  assert.equal(istBeendet(null), false);
});

test("Neustart: nicht zweimal kurz hintereinander", () => {
  assert.equal(darfNeuStarten(null, T0), true);
  assert.equal(darfNeuStarten(T0, T0 + 5000), false);
  assert.equal(darfNeuStarten(T0, T0 + NEUSTART_SPERRE_MS), true);
  assert.equal(darfNeuStarten(String(T0), T0 + 1000), false); // aus dem Speicher kommt Text
  assert.equal(darfNeuStarten(T0 + 60000, T0), true);          // Uhr zurückgestellt: nicht für immer sperren
});

test("Neustart: Zähler", () => {
  assert.deepEqual(zaehleNeustart(null, "a"), { anzahl: 1, zuletzt: "a" });
  assert.deepEqual(zaehleNeustart({ anzahl: 2, zuletzt: "a" }, "b"), { anzahl: 3, zuletzt: "b" });
  assert.deepEqual(zaehleNeustart({ anzahl: "kaputt" }, "b"), { anzahl: 1, zuletzt: "b" });
});

test("Neustart: Zustand kommt unverändert zurück", () => {
  const zustand = { ansicht: "schnell", schnell: { uebung_id: "u1", felder: { wdh: "12" }, notiz: "Knie ok" }, nachholen: [] };
  const z = entpackeZustand(packeZustand({ uid: "x", zeitMs: T0, zustand }), { uid: "x", jetztMs: T0 + 2000 });
  assert.deepEqual(z, zustand);
});

test("Neustart: fremdes Konto, zu alt oder kaputt wird verworfen", () => {
  const text = packeZustand({ uid: "x", zeitMs: T0, zustand: { ansicht: "heute" } });
  assert.equal(entpackeZustand(text, { uid: "y", jetztMs: T0 }), null);
  assert.equal(entpackeZustand(text, { uid: "x", jetztMs: T0 + ZUSTAND_MAX_ALTER_MS + 1 }), null);
  assert.equal(entpackeZustand("{kaputt", { uid: "x", jetztMs: T0 }), null);
  assert.equal(entpackeZustand(null, { uid: "x", jetztMs: T0 }), null);
  assert.equal(entpackeZustand(text, { uid: null, jetztMs: T0 }), null);
});

test("Neustart: Wiederherstellen mitten im Ersetzen steht danach auf „Erneut versuchen“", () => {
  const wh = { phase: "laeuft", quelle: { bestand: {} }, kopieAngelegt: true, kopien: [] };
  const z = entpackeZustand(packeZustand({ uid: "x", zeitMs: T0, zustand: { wh } }), { uid: "x", jetztMs: T0 });
  assert.equal(z.wh.phase, "fehler");
  assert.equal(z.wh.kopieAngelegt, true); // keine zweite Kopie vom halb ersetzten Stand
  assert.match(z.wh.fehler, /neu gestartet/);
});

test("Neustart: Vorschau ohne Datei (zu groß zum Merken) geht zurück zur Auswahl", () => {
  const wh = { phase: "vorschau", quelle: null, kopieAngelegt: false };
  const z = entpackeZustand(packeZustand({ uid: "x", zeitMs: T0, zustand: { wh } }), { uid: "x", jetztMs: T0 });
  assert.equal(z.wh.phase, "quelle");
  assert.equal(z.wh.kopien, null);
});

test("Neustart: Liste der Kopien wird neu geladen, nachzuholende Schreibvorgänge bleiben", () => {
  const liste = [{ sammlung: "eintraege", daten: { id: "e1" } }];
  const z = entpackeZustand(packeZustand({ uid: "x", zeitMs: T0, zustand: { wh: { phase: "quelle", kopien: [{ id: "k" }] }, nachholen: [liste] } }), { uid: "x", jetztMs: T0 });
  assert.equal(z.wh.kopien, null);
  assert.deepEqual(z.nachholen, [liste]);
});
