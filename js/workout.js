// Laufendes Workout (Datenmodell, Abschnitte 8, 9 und 10; Etappe B, Teilschritt 1).
// Reine Rechenlogik ohne Firebase und ohne Seite, damit die automatischen Tests sie prüfen können.
// Jede Änderung nimmt den Eintrag und gibt einen neuen zurück; die Oberfläche schreibt ihn als ganzes Dokument.
// Kein Feld darf `undefined` sein (Firestore lehnt das ab): Offene Pausen und offene Zeilen tragen `null`.

import { ordneMessgroessen } from "./stamm.js";
import { hatWert } from "./eintrag.js";

export const FORMATE = ["einmal", "klassisch", "frei"];
export const FORMAT_NAME = { einmal: "Einmal", klassisch: "Klassisch", frei: "Frei" };
/** Sätze im Plan, wenn die Übung noch nie gemacht wurde (Micha, 20.12.2026). */
export const SAETZE_OHNE_VORWERT = 3;

const kopie = (x) => structuredClone(x);

// ---------- Eintrag und Stoppuhr (Abschnitt 8) ----------

/** Das laufende Workout, sonst null. Es gibt höchstens eins. */
export const laufendesWorkout = (eintraege) => eintraege.find((e) => e.art === "workout" && e.status === "laufend") || null;

/**
 * „Starten“: Eintrag mit `status` laufend, `startzeit` jetzt. Spontan ohne Blöcke, nach „Workout anlegen“ mit den
 * Blöcken des Entwurfs; deren Zeilen sind alle offen. Läuft schon eins, Fehler (nur eins gleichzeitig).
 */
export function planeWorkoutStart({ datum, bloecke = [] }, eintraege, { zeit, neueId }) {
  if (laufendesWorkout(eintraege)) throw new Error("Es läuft schon ein Workout.");
  if (!datum) throw new Error("Bitte einen Tag angeben.");
  const offen = nummeriere(kopie(bloecke)).map((b) => ({ ...b, uebungen: nummeriere(b.uebungen || []).map((x) => ({
    ...x, durchgaenge: (x.durchgaenge || []).map((d) => ({ ...d, abgehakt_am: null })) })) }));
  const e = { id: neueId(), art: "workout", status: "laufend", datum, startzeit: zeit, pausen: [], bloecke: offen, erstellt_am: zeit, geaendert_am: zeit };
  return { schreiben: [{ sammlung: "eintraege", daten: e }], eintrag: e };
}

/** Entwurf von „Workout anlegen“: liegt nur auf dem Gerät, bis „Starten“ daraus einen Eintrag macht. */
export const neuerEntwurf = () => ({ bloecke: [] });

/** Läuft gerade eine Pause? */
export const istPausiert = (e) => { const p = e?.pausen || []; return p.length > 0 && !p[p.length - 1].ende; };

/** Beginn der laufenden Pause, sonst null. */
export const pauseSeit = (e) => (istPausiert(e) ? e.pausen[e.pausen.length - 1].beginn : null);

/**
 * Angezeigte Zeit in Sekunden: (Ende oder jetzt) − Start − Summe der Pausen. Eine offene Pause zählt bis jetzt.
 * Nur Anzeige, gespeichert werden die Zeitpunkte.
 */
export function laufzeitSek(e, jetztMs = Date.now()) {
  if (!e?.startzeit) return 0;
  const ende = e.endzeit ? Date.parse(e.endzeit) : jetztMs;
  let pause = 0;
  for (const p of e.pausen || []) {
    const b = Date.parse(p.beginn), x = p.ende ? Date.parse(p.ende) : ende;
    pause += Math.max(0, Math.min(x, ende) - b);
  }
  return Math.max(0, Math.floor((ende - Date.parse(e.startzeit) - pause) / 1000));
}

/** Pause beginnt. Läuft schon eine, bleibt alles, wie es ist. */
export function pausieren(e, zeit) {
  if (istPausiert(e)) return e;
  return { ...e, pausen: [...(e.pausen || []), { beginn: zeit, ende: null }] };
}

/** „Weiter“ beendet die laufende Pause. */
export function weiter(e, zeit) {
  if (!istPausiert(e)) return e;
  const p = e.pausen.map((x) => ({ ...x }));
  p[p.length - 1].ende = zeit;
  return { ...e, pausen: p };
}

// ---------- Werte vom letzten Mal (Abschnitt 9, Entscheidung Micha 20.12.2026) ----------

const nurMessgroessen = (werte, uebung) =>
  Object.fromEntries(Object.entries(werte || {}).filter(([k, v]) => uebung.messgroessen.includes(k) && v != null));

/**
 * Werte vom letzten Mal für eine Übung im Workout.
 * Aus dem letzten Workout mit dieser Übung (auch früher im selben Workout): alle gemachten Sätze ohne Aufwärmsätze,
 * in ihrer Reihenfolge. Maßgeblich ist der zuletzt abgehakte Satz. Gab es noch kein Workout mit der Übung: nur die
 * Werte vom letzten Satz überhaupt (Schnelleintrag, Grease the Groove), `ausWorkout` = false. Sonst null.
 * @returns {{ saetze: object[], ausWorkout: boolean, datum: string } | null}
 */
export function werteVomLetztenMal(uebung, eintraege) {
  let best = null;
  for (const e of eintraege) for (const b of e.bloecke || []) for (const x of b.uebungen || []) {
    if (x.uebung_id !== uebung.id) continue;
    for (const d of x.durchgaenge || []) {
      if (!d.abgehakt_am || d.aufwaermsatz) continue;
      const imWorkout = e.art === "workout";
      // Ein Workout schlägt jeden anderen Satz; innerhalb gleicher Art gewinnt der spätere Haken.
      if (!best || (imWorkout && !best.imWorkout) || (imWorkout === best.imWorkout && d.abgehakt_am > best.d.abgehakt_am)) best = { e, x, d, imWorkout };
    }
  }
  if (!best) return null;
  const saetze = best.imWorkout
    ? best.x.durchgaenge.filter((d) => d.abgehakt_am && !d.aufwaermsatz).map((d) => nurMessgroessen(d.werte, uebung))
    : [nurMessgroessen(best.d.werte, uebung)];
  return { saetze, ausWorkout: best.imWorkout, datum: best.e.datum };
}

/**
 * Vorschlag für das Plan-Fenster (Klassisch): Zahl der Sätze und Werte vom letzten Satz.
 * Ohne Workout mit dieser Übung: 3 Sätze; ohne jeden Satz bleiben die Werte leer (keine erfundenen Werte).
 */
export function planVorschlag(uebung, eintraege) {
  const l = werteVomLetztenMal(uebung, eintraege);
  if (!l) return { saetze: SAETZE_OHNE_VORWERT, werte: {} };
  return { saetze: l.ausWorkout ? l.saetze.length : SAETZE_OHNE_VORWERT, werte: { ...l.saetze[l.saetze.length - 1] } };
}

/**
 * Zeilen für eine neue Übung im Block, je Format. Einmal: eine Zeile mit den Werten vom letzten Satz.
 * Frei: alle Sätze vom letzten Workout (sonst eine Zeile). Klassisch: aus dem Plan (`plan` = { saetze, werte }).
 * @returns {object[]} Werte je Zeile
 */
export function zeilenFuerFormat(format, uebung, eintraege, plan = null) {
  if (format === "klassisch") {
    const p = plan || planVorschlag(uebung, eintraege);
    const n = Math.max(1, Math.min(30, Math.round(p.saetze) || 1));
    return Array.from({ length: n }, () => nurMessgroessen(p.werte, uebung));
  }
  const l = werteVomLetztenMal(uebung, eintraege);
  if (!l) return [{}];
  if (format === "frei") return l.saetze.map((w) => ({ ...w }));
  return [{ ...l.saetze[l.saetze.length - 1] }];
}

// ---------- Blöcke, Übungen, Zeilen (Abschnitte 9 und 10) ----------

const neueZeile = (werte, neueId) => ({ id: neueId(), werte: { ...werte }, aufwaermsatz: false, abgehakt_am: null });

const nummeriere = (liste) => liste.map((x, i) => ({ ...x, position: i }));

/** Übung im Block: `je_seite` wird aus der Übung kopiert (Abschnitt 10). */
function neueUebungImBlock(uebung, zeilen, neueId) {
  return { id: neueId(), position: 0, uebung_id: uebung.id, je_seite: !!uebung.je_seite, durchgaenge: zeilen.map((w) => neueZeile(w, neueId)) };
}

/** Neuer Block am Ende des Workouts mit einer Übung und offenen Zeilen. */
export function blockHinzufuegen(e, { format, uebung, zeilen }, neueId) {
  if (!FORMATE.includes(format)) throw new Error("Unbekanntes Format.");
  if (!uebung) throw new Error("Bitte eine Übung wählen.");
  const z = format === "einmal" ? [zeilen?.[0] || {}] : (zeilen?.length ? zeilen : [{}]);
  const block = { id: neueId(), position: 0, format, ablauf: "nacheinander", uebungen: [neueUebungImBlock(uebung, z, neueId)] };
  return { ...e, bloecke: nummeriere([...(e.bloecke || []), block]) };
}

/** „+ Übung“ in einem Block (nicht bei Einmal: dort eine Übung). */
export function uebungHinzufuegen(e, blockId, { uebung, zeilen }, neueId) {
  return mitBlock(e, blockId, (b) => {
    if (b.format === "einmal") throw new Error("Ein Block „Einmal“ hat genau eine Übung.");
    if (!uebung) throw new Error("Bitte eine Übung wählen.");
    return { ...b, uebungen: nummeriere([...b.uebungen, neueUebungImBlock(uebung, zeilen?.length ? zeilen : [{}], neueId)]) };
  });
}

function mitBlock(e, blockId, f) {
  let gefunden = false;
  const bloecke = (e.bloecke || []).map((b) => (b.id === blockId ? ((gefunden = true), f(b)) : b));
  if (!gefunden) throw new Error("Den Block gibt es nicht mehr.");
  return { ...e, bloecke: nummeriere(bloecke.filter(Boolean)) };
}

/** Findet eine Zeile: { b, x, d } oder null. */
export function findeZeile(e, zeileId) {
  for (const b of e.bloecke || []) for (const x of b.uebungen || []) for (const d of x.durchgaenge || []) if (d.id === zeileId) return { b, x, d };
  return null;
}

function mitZeile(e, zeileId, f) {
  const z = findeZeile(e, zeileId);
  if (!z) throw new Error("Den Satz gibt es nicht mehr.");
  const neu = kopie(e);
  const t = findeZeile(neu, zeileId);
  f(t.d, t.x, t.b);
  return neu;
}

/** Werte der Zeile, von der eine neue Zeile ausgeht: letzte Zeile ohne Aufwärmsatz, sonst die letzte. */
function vorlageFuerNeueZeile(x) {
  const ds = x.durchgaenge || [];
  return ([...ds].reverse().find((d) => !d.aufwaermsatz) || ds[ds.length - 1])?.werte || {};
}

/** „+ Satz“ (Klassisch) bzw. „+ Durchgang“ (Frei): offene Zeile mit den Werten der letzten Zeile dieser Übung. */
export function zeileHinzufuegen(e, uebungImBlockId, neueId) {
  const neu = kopie(e);
  for (const b of neu.bloecke || []) for (const x of b.uebungen || []) {
    if (x.id !== uebungImBlockId) continue;
    if (b.format === "einmal") throw new Error("Ein Block „Einmal“ hat genau einen Durchgang.");
    x.durchgaenge.push(neueZeile(vorlageFuerNeueZeile(x), neueId));
    return neu;
  }
  throw new Error("Die Übung gibt es nicht mehr.");
}

/** „+ Runde“ bei Ablauf „Im Wechsel“: jede Übung des Blocks bekommt eine Zeile (Abschnitt 9). */
export function rundeHinzufuegen(e, blockId, neueId) {
  return mitBlock(e, blockId, (b) => ({ ...b, uebungen: b.uebungen.map((x) => ({ ...x, durchgaenge: [...x.durchgaenge, neueZeile(vorlageFuerNeueZeile(x), neueId)] })) }));
}

/**
 * Runden für die Anzeige „Im Wechsel“: Runde r enthält die r-te Zeile jeder Übung, in der Reihenfolge der Übungen.
 * Ungleiche Satzzahlen bleiben möglich. Die Runde wird nicht gespeichert.
 * @returns {{ nr: number, zeilen: { x, d, satzNr }[] }[]}
 */
export function runden(block) {
  const xs = block.uebungen || [];
  const nummern = xs.map((x) => { let n = 0; return x.durchgaenge.map((d) => (d.aufwaermsatz ? 0 : ++n)); });
  const r = Math.max(0, ...xs.map((x) => x.durchgaenge.length));
  return Array.from({ length: r }, (_, i) => ({
    nr: i + 1,
    zeilen: xs.flatMap((x, j) => (x.durchgaenge[i] ? [{ x, d: x.durchgaenge[i], satzNr: nummern[j][i] }] : [])),
  }));
}

/** Ablauf am Block: `nacheinander` oder `im_wechsel`. */
export function ablaufSetzen(e, blockId, ablauf) {
  if (!["nacheinander", "im_wechsel"].includes(ablauf)) throw new Error("Unbekannter Ablauf.");
  return mitBlock(e, blockId, (b) => ({ ...b, ablauf }));
}

/** Freier Text am Block (`notiz` oder `bezeichnung`). Leer entfernt das Feld. */
export function blockText(e, blockId, feld, text) {
  if (!["notiz", "bezeichnung"].includes(feld)) throw new Error("Unbekanntes Feld.");
  return mitBlock(e, blockId, (b) => {
    const { [feld]: _alt, ...rest } = b;
    const t = String(text ?? "").trim();
    return t ? { ...rest, [feld]: t } : rest;
  });
}

/** Block löschen (nach Rückfrage in der Oberfläche). */
export const blockLoeschen = (e, blockId) => mitBlock(e, blockId, () => null);

/** Zeile löschen. Hat die Übung danach keine Zeile mehr, entfällt sie; ein Block ohne Übung ebenso. */
export function zeileLoeschen(e, zeileId) {
  if (!findeZeile(e, zeileId)) throw new Error("Den Satz gibt es nicht mehr.");
  const bloecke = (e.bloecke || [])
    .map((b) => ({ ...b, uebungen: nummeriere(b.uebungen.map((x) => ({ ...x, durchgaenge: x.durchgaenge.filter((d) => d.id !== zeileId) })).filter((x) => x.durchgaenge.length)) }))
    .filter((b) => b.uebungen.length);
  return { ...e, bloecke: nummeriere(bloecke) };
}

/** Satzmenü: Aufwärmsatz markieren oder aufheben. */
export const aufwaermsatzUmschalten = (e, zeileId) => mitZeile(e, zeileId, (d) => { d.aufwaermsatz = !d.aufwaermsatz; });

/**
 * Getippte Werte übernehmen (gebündelt). `aenderungen`: { zeileId: werte } mit den Werten der angezeigten Messgrößen
 * (`messgroessen`). Werte anderer Messgrößen bleiben (Abwählen blendet nur aus). Verschwundene Zeilen werden übergangen.
 */
export function werteSetzen(e, aenderungen, messgroessenVon) {
  const neu = kopie(e);
  for (const [id, werte] of Object.entries(aenderungen)) {
    const z = findeZeile(neu, id);
    if (!z) continue;
    const mg = messgroessenVon(z.x);
    const behalten = Object.fromEntries(Object.entries(z.d.werte || {}).filter(([k]) => !mg.includes(k)));
    z.d.werte = { ...behalten, ...werte };
  }
  return neu;
}

// ---------- Abhaken (Abschnitt 10) ----------

export const OHNE_WERT = "Erst einen Wert eintragen, dann abhaken.";

/**
 * Haken an einer Zeile setzen oder zurücknehmen. Der Haken übernimmt die eingetragenen Werte und speichert die
 * Uhrzeit (`zeit`, immer die echte Uhrzeit). Eine Zeile ohne Wert lässt sich nicht abhaken (keine 0, Abschnitt 10).
 */
export function hakenUmschalten(e, zeileId, zeit) {
  return mitZeile(e, zeileId, (d) => {
    if (d.abgehakt_am) { d.abgehakt_am = null; return; }
    if (!hatWert(d.werte)) throw new Error(OHNE_WERT);
    d.abgehakt_am = zeit;
  });
}

/**
 * „Alle abhaken“ je Block: Alle offenen Zeilen mit Wert bekommen dieselbe Uhrzeit. Zeilen ohne Wert bleiben offen.
 * @returns {{ eintrag, abgehakt: number, ohneWert: number }}
 */
export function alleAbhaken(e, blockId, zeit) {
  let abgehakt = 0, ohneWert = 0;
  const neu = mitBlock(e, blockId, (b) => ({ ...b, uebungen: b.uebungen.map((x) => ({ ...x, durchgaenge: x.durchgaenge.map((d) => {
    if (d.abgehakt_am) return d;
    if (!hatWert(d.werte)) { ohneWert++; return d; }
    abgehakt++;
    return { ...d, abgehakt_am: zeit };
  }) })) }));
  return { eintrag: neu, abgehakt, ohneWert };
}

/** Hat der Block offene Zeilen? */
export const hatOffeneZeilen = (b) => (b.uebungen || []).some((x) => x.durchgaenge.some((d) => !d.abgehakt_am));

/** Einmal mit Dauer: „Zeit seit Start übernehmen“ setzt die Dauer der (offenen) Zeile auf die Laufzeit. */
export function zeitSeitStartUebernehmen(e, blockId, jetztMs = Date.now()) {
  const b = (e.bloecke || []).find((x) => x.id === blockId);
  const d = b?.uebungen?.[0]?.durchgaenge?.[0];
  if (!d) throw new Error("Den Block gibt es nicht mehr.");
  const s = laufzeitSek(e, jetztMs);
  return mitZeile(e, d.id, (z) => { z.werte = { ...z.werte, dauer_s: s }; });
}

/** Messgrößen einer Übung im Block, in der festen Reihenfolge (für Zeilen und Plan). */
export const messgroessenVon = (uebung, x) => ordneMessgroessen(uebung?.messgroessen || Object.keys(x?.durchgaenge?.[0]?.werte || {}));

/** Kurzer Text zu den Werten vom letzten Mal: „3 × 10 · 16 kg“ bzw. „10, 8, 6“. */
export function letztesMalText(l, werteText) {
  if (!l) return "";
  const ws = l.saetze;
  const gleich = ws.every((w) => JSON.stringify(w) === JSON.stringify(ws[0]));
  if (gleich) return (ws.length > 1 ? `${ws.length} × ` : "") + werteText(ws[0]);
  return ws.map((w) => werteText(w)).join(", ");
}
