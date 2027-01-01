// Laufendes Workout (Datenmodell, Abschnitte 8, 9 und 10; Etappe B, Teilschritt 1).
// Reine Rechenlogik ohne Firebase und ohne Seite, damit die automatischen Tests sie prüfen können.
// Jede Änderung nimmt den Eintrag und gibt einen neuen zurück; die Oberfläche schreibt ihn als ganzes Dokument.
// Kein Feld darf `undefined` sein (Firestore lehnt das ab): Offene Pausen und offene Zeilen tragen `null`.

import { ordneMessgroessen } from "./stamm.js";
import { hatWert } from "./eintrag.js";
import { RUNDEN_FORMATE, istRundenFormat, hatFesteRunden, hatErgebnis, eineRunde, ergebnisImBlock, rahmenDauer, rahmenImBlock, pruefeRahmen, stufenVon, stationsDauer } from "./format.js";

export const FORMATE = ["einmal", "klassisch", "frei", "pyramide", ...RUNDEN_FORMATE];
export const FORMAT_NAME = { einmal: "Einmal", klassisch: "Klassisch", frei: "Frei", emom: "EMOM", intervall: "Intervall", amrap: "AMRAP", for_time: "For Time", pyramide: "Pyramide" };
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
export function planeWorkoutStart({ datum, bloecke = [], vorlage_id = null, abgewaehlt = null, name = "" }, eintraege, { zeit, neueId }) {
  if (laufendesWorkout(eintraege)) throw new Error("Es läuft schon ein Training.");
  if (!datum) throw new Error("Bitte einen Tag angeben.");
  const offen = nummeriere(kopie(bloecke)).map((b) => ({ ...b, uebungen: nummeriere(b.uebungen || []).map((x) => ({
    ...x, durchgaenge: (x.durchgaenge || []).map((d) => ({ ...d, abgehakt_am: null })) })) }));
  const e = { id: neueId(), art: "workout", status: "laufend", datum, startzeit: zeit, pausen: [], bloecke: offen, erstellt_am: zeit, geaendert_am: zeit, ...(vorlage_id ? { vorlage_id } : {}) };
  if (vorlage_id && Array.isArray(abgewaehlt)) e.abgewaehlt = [...abgewaehlt]; // Abschnitt 11: nur für die Frage nach dem Abschluss
  if (String(name || "").trim()) e.name = String(name).trim();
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

/** Summe aller Pausen in Sekunden, eine offene zählt bis zum Ende oder jetzt. */
export function pausenSek(e, jetztMs = Date.now()) {
  const ende = e?.endzeit ? Date.parse(e.endzeit) : jetztMs;
  return Math.floor((e?.pausen || []).reduce((s, p) => s + Math.max(0, (p.ende ? Date.parse(p.ende) : ende) - Date.parse(p.beginn)), 0) / 1000);
}

/** Dauer der laufenden Pause in Sekunden, sonst 0. */
export const pauseLaeuftSek = (e, jetztMs = Date.now()) => (istPausiert(e) ? Math.max(0, Math.floor((jetztMs - Date.parse(pauseSeit(e))) / 1000)) : 0);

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
 * Runden und Pyramiden sind keine Sätze: 10 EMOM-Runden sollen nicht 10 Sätze vorschlagen. Sie zählen nur, wenn es
 * keine Sätze aus einem Workout gibt, und dann mit einem Satz. Eine angefangene Runde zählt nie.
 * @returns {{ saetze: object[], ausWorkout: boolean, datum: string } | null}
 */
export function werteVomLetztenMal(uebung, eintraege) {
  let best = null;
  for (const e of eintraege) for (const b of e.bloecke || []) for (const x of b.uebungen || []) {
    if (x.uebung_id !== uebung.id) continue;
    for (const d of x.durchgaenge || []) {
      if (!d.abgehakt_am || d.aufwaermsatz || d.teilrunde || !hatWert(d.werte)) continue;
      // Sätze aus einem Workout schlagen Runden, diese jeden anderen Satz; innerhalb gleicher Art gewinnt der spätere Haken.
      const rang = e.art !== "workout" ? 0 : istRundenFormat(b.format) || b.format === "pyramide" ? 1 : 2;
      if (!best || rang > best.rang || (rang === best.rang && d.abgehakt_am > best.d.abgehakt_am)) best = { e, x, d, rang };
    }
  }
  if (!best) return null;
  const saetze = best.rang === 2
    ? best.x.durchgaenge.filter((d) => d.abgehakt_am && !d.aufwaermsatz).map((d) => nurMessgroessen(d.werte, uebung))
    : [nurMessgroessen(best.d.werte, uebung)];
  return { saetze, ausWorkout: best.rang === 2, datum: best.e.datum };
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
  if (istRundenFormat(format)) return [werteJeRunde(format, uebung, eintraege, plan)];
  const l = werteVomLetztenMal(uebung, eintraege);
  if (!l) return [{}];
  if (format === "frei") return l.saetze.map((w) => ({ ...w }));
  return [{ ...l.saetze[l.saetze.length - 1] }];
}

/**
 * Vorgabe je Runde: aus dem letzten Block desselben Formats mit dieser Übung, sonst die Werte vom letzten Satz.
 * Bei Intervall gilt für eine Übung mit Dauer die Arbeitszeit der Vorgaben (bei „je Seite“ die Hälfte).
 */
function werteJeRunde(format, uebung, eintraege, rahmen) {
  let best = null;
  for (const e of eintraege) for (const b of e.bloecke || []) if (b.format === format) for (const x of b.uebungen || []) {
    const d = x.uebung_id === uebung.id && (x.durchgaenge || []).find((y) => y.abgehakt_am && !y.teilrunde);
    if (d && (!best || d.abgehakt_am > best.abgehakt_am)) best = d;
  }
  const werte = best ? nurMessgroessen(best.werte, uebung) : { ...werteVomLetztenMal(uebung, eintraege)?.saetze.at(-1) };
  if (format === "intervall" && rahmen?.arbeit_s && uebung.messgroessen.includes("dauer_s")) werte.dauer_s = stationsDauer(rahmen.arbeit_s, uebung.je_seite);
  return werte;
}

/** Zeilen einer Pyramide: je Stufe eine, `stufen` = Wiederholungen, `werte` für alles andere (Gewicht). */
export function zeilenFuerPyramide(uebung, stufen, werte = {}) {
  if (!uebung.messgroessen.includes("wiederholungen")) throw new Error("Eine Pyramide braucht eine Übung mit Wiederholungen.");
  return stufen.map((n) => ({ ...nurMessgroessen(werte, uebung), wiederholungen: n }));
}

// ---------- Blöcke, Übungen, Zeilen (Abschnitte 9 und 10) ----------

const neueZeile = (werte, neueId) => ({ id: neueId(), werte: { ...werte }, aufwaermsatz: false, abgehakt_am: null });

const nummeriere = (liste) => liste.map((x, i) => ({ ...x, position: i }));

/** Übung im Block: `je_seite` wird aus der Übung kopiert (Abschnitt 10). */
function neueUebungImBlock(uebung, zeilen, neueId) {
  return { id: neueId(), position: 0, uebung_id: uebung.id, je_seite: !!uebung.je_seite, durchgaenge: zeilen.map((w) => neueZeile(w, neueId)) };
}

/** Neuer Block am Ende des Workouts mit einer Übung und offenen Zeilen. */
export function blockHinzufuegen(e, { format, uebung, zeilen, rahmen }, neueId) {
  if (!FORMATE.includes(format)) throw new Error("Unbekanntes Format.");
  if (!uebung) throw new Error("Bitte eine Übung wählen.");
  const z = format === "einmal" || istRundenFormat(format) ? [zeilen?.[0] || {}] : (zeilen?.length ? zeilen : [{}]);
  const block = { id: neueId(), position: 0, format, ablauf: format === "pyramide" ? "im_wechsel" : "nacheinander", uebungen: [neueUebungImBlock(uebung, z, neueId)] };
  if (istRundenFormat(format)) block.rahmen = pruefeRahmen(format, rahmen);
  return { ...e, bloecke: nummeriere([...(e.bloecke || []), block]) };
}

/** „+ Übung“ in einem Block (nicht bei Einmal: dort eine Übung). */
export function uebungHinzufuegen(e, blockId, { uebung, zeilen }, neueId) {
  return mitBlock(e, blockId, (b) => {
    if (b.format === "einmal") throw new Error("Ein Block „Einmal“ hat genau eine Übung.");
    if (!uebung) throw new Error("Bitte eine Übung wählen.");
    if (istRundenFormat(b.format) && hatErgebnis(b)) throw new Error("Erst das Ergebnis zurücknehmen, dann eine Übung hinzufügen.");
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

/**
 * Werte, die ein Haken übernimmt: die eingetragenen, Lücken aus dem grauen `platzhalter` (Abschnitt 10; nur an
 * Zeilen, die beim letzten Durchlauf der Vorlage nicht gemacht wurden).
 */
export const wirksameWerte = (d) => ({ ...(d?.platzhalter || {}), ...(d?.werte || {}) });

/** Zeile abgehakt: Werte samt Platzhalter übernehmen; `platzhalter` und `zuletzt_offen` gibt es nur an offenen Zeilen. */
function abgehakteZeile(d, zeit) {
  const { platzhalter: _p, zuletzt_offen: _z, ...rest } = d;
  return { ...rest, werte: wirksameWerte(d), abgehakt_am: zeit };
}

/** Werte der Zeile, von der eine neue Zeile ausgeht: letzte Zeile ohne Aufwärmsatz, sonst die letzte. */
function vorlageFuerNeueZeile(x) {
  const ds = x.durchgaenge || [];
  return wirksameWerte([...ds].reverse().find((d) => !d.aufwaermsatz) || ds[ds.length - 1]);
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
  if (istRundenFormat(block.format)) { // hier steht die Runde am Durchgang
    const nrn = [...new Set(xs.flatMap((x) => x.durchgaenge.map((d) => d.runde || 0)))].filter(Boolean).sort((a, b) => a - b);
    return nrn.map((nr) => ({ nr, zeilen: xs.flatMap((x) => x.durchgaenge.filter((d) => d.runde === nr).map((d) => ({ x, d, satzNr: nr }))) }));
  }
  const nummern = xs.map((x) => { let n = 0; return x.durchgaenge.map((d) => (d.aufwaermsatz ? 0 : ++n)); });
  const r = Math.max(0, ...xs.map((x) => x.durchgaenge.length));
  return Array.from({ length: r }, (_, i) => ({
    nr: i + 1,
    zeilen: xs.flatMap((x, j) => (x.durchgaenge[i] ? [{ x, d: x.durchgaenge[i], satzNr: nummern[j][i] }] : [])),
  }));
}

/** Passt eine Zeile unter die Überschriften? Die Felder stehen rechtsbündig, deshalb zählen die letzten Spalten. */
export const passtZuSpalten = (mg, spalten) => mg.length > 0 && mg.length <= spalten.length && mg.join() === spalten.slice(-mg.length).join();

/**
 * Spalten einer Runde „Im Wechsel“: die Messgrößen, unter die die meisten Zeilen passen, sonst die längeren, sonst die ersten.
 * Zeilen mit drei und mehr Werten haben eine eigene Zeile für ihre Felder und zählen nicht mit.
 * @param {string[][]} masse Messgrößen je Zeile
 */
export function rundenSpalten(masse) {
  const passend = (spalten) => masse.filter((mg) => passtZuSpalten(mg, spalten)).length;
  return masse.filter((mg) => mg.length > 0 && mg.length < 3)
    .reduce((beste, mg) => { const n = passend(mg) - passend(beste); return n > 0 || (n === 0 && mg.length > beste.length) ? mg : beste; }, []);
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
  return mitZeile(e, zeileId, (d, x, b) => {
    if (d.abgehakt_am) { d.abgehakt_am = null; return; }
    if (b.format !== "intervall" && !hatWert(wirksameWerte(d))) throw new Error(OHNE_WERT);
    x.durchgaenge[x.durchgaenge.indexOf(d)] = abgehakteZeile(d, zeit);
  });
}

/** „Ergebnis eintragen“ bei Formaten mit Runden (Regeln in format.js). */
export const ergebnisEintragen = (e, blockId, ergebnis, { zeit, neueId }) => mitBlock(e, blockId, (b) => ergebnisImBlock(b, ergebnis, { zeit, neueId }));

/** Ergebnis zurücknehmen: Der Block steht wieder bei einer Vorgabe je Runde. */
export const ergebnisZuruecknehmen = (e, blockId) => mitBlock(e, blockId, (b) => {
  const neu = eineRunde(b);
  return { ...neu, uebungen: neu.uebungen.map((x) => ({ ...x, durchgaenge: x.durchgaenge.map((d) => ({ ...d, abgehakt_am: null })) })) };
});

/** Vorgaben (Runden, Zeiten) eines Blocks ändern. */
export const rahmenSetzen = (e, blockId, rahmen) => mitBlock(e, blockId, (b) => rahmenImBlock(b, rahmen));

/** Stufen für eine weitere Übung in einer Pyramide: wie bei der ersten Übung des Blocks. */
export const stufenImBlock = (e, blockId) => stufenVon((e.bloecke || []).find((b) => b.id === blockId)?.uebungen[0]);

/**
 * „Alle abhaken“ je Block: Alle offenen Zeilen mit Wert bekommen dieselbe Uhrzeit. Zeilen ohne Wert bleiben offen.
 * Runden: Steht ihre Zahl vorher fest (EMOM, Intervall), gelten alle als geschafft. AMRAP und For Time bleiben offen,
 * dort fehlt das Ergebnis (`ohneErgebnis`).
 * @returns {{ eintrag, abgehakt: number, ohneWert: number, ohneErgebnis: number }}
 */
export function alleAbhaken(e, blockId, zeit, neueId = () => crypto.randomUUID()) {
  let abgehakt = 0, ohneWert = 0;
  const block = (e.bloecke || []).find((b) => b.id === blockId);
  if (block && istRundenFormat(block.format)) {
    if (hatErgebnis(block)) return { eintrag: e, abgehakt, ohneWert, ohneErgebnis: 0 };
    if (!hatFesteRunden(block.format) || block.format === "for_time") return { eintrag: e, abgehakt, ohneWert, ohneErgebnis: 1 };
    if (block.format === "emom") ohneWert = block.uebungen.filter((x) => !hatWert(wirksameWerte(x.durchgaenge[0]))).length;
    if (ohneWert) return { eintrag: e, abgehakt, ohneWert, ohneErgebnis: 0 };
    const neu = ergebnisEintragen(e, blockId, { volle: block.rahmen.runden }, { zeit, neueId });
    return { eintrag: neu, abgehakt: block.rahmen.runden * block.uebungen.length, ohneWert, ohneErgebnis: 0 };
  }
  const neu = mitBlock(e, blockId, (b) => ({ ...b, uebungen: b.uebungen.map((x) => ({ ...x, durchgaenge: x.durchgaenge.map((d) => {
    if (d.abgehakt_am) return d;
    if (!hatWert(wirksameWerte(d))) { ohneWert++; return d; }
    abgehakt++;
    return abgehakteZeile(d, zeit);
  }) })) }));
  return { eintrag: neu, abgehakt, ohneWert, ohneErgebnis: 0 };
}

/** Hat der Block offene Zeilen? */
export const hatOffeneZeilen = (b) => (b.uebungen || []).some((x) => x.durchgaenge.some((d) => !d.abgehakt_am));

/** Zeit seit Blockbeginn in Sekunden, ohne Pausen: seit dem letzten Haken im Workout, sonst seit dem Start. */
export function blockzeitSek(e, jetztMs = Date.now()) {
  const ab = letzterHaken(e);
  return Math.max(0, laufzeitSek(e, jetztMs) - (ab ? laufzeitSek({ ...e, endzeit: null }, Date.parse(ab)) : 0));
}

/** Einmal mit Dauer: „Zeit übernehmen“ setzt die Dauer der (offenen) Zeile auf die Zeit seit Blockbeginn. */
export function blockzeitUebernehmen(e, blockId, jetztMs = Date.now()) {
  const b = (e.bloecke || []).find((x) => x.id === blockId);
  const d = b?.uebungen?.[0]?.durchgaenge?.[0];
  if (!d) throw new Error("Den Block gibt es nicht mehr.");
  const s = blockzeitSek(e, jetztMs);
  return mitZeile(e, d.id, (z) => { z.werte = { ...z.werte, dauer_s: s }; });
}

/** Messgrößen einer Übung im Block, in der festen Reihenfolge (für Zeilen und Plan). */
export const messgroessenVon = (uebung, x) => ordneMessgroessen(uebung?.messgroessen || Object.keys(x?.durchgaenge?.[0]?.werte || {}));

/**
 * Kurzform für die Vorschau: gleiches Gewicht nur einmal, „12 kg · 10, 8, ○ Wdh je Seite“.
 * „○“ steht für einen beim letzten Mal nicht gemachten Satz (`zuletzt_offen`). `einText` schreibt einen einzelnen Satz.
 */
export function satzUebersicht(saetze, einText) {
  const da = saetze.filter((w) => !w.zuletzt_offen), gewicht = da[0]?.gewicht_kg ?? null;
  const text = (w) => (w.zuletzt_offen ? "○" : einText(w));
  const nurZahlen = da.length > 0 && da.every((w) => w.wiederholungen != null && w.distanz_m == null && w.dauer_s == null && (w.gewicht_kg ?? null) === gewicht);
  if (!nurZahlen || new Set(saetze.map(text)).size === 1) return letztesMalText({ saetze }, text);
  // Der erste Satz liefert Gewicht und Endung („12 kg · 10 Wdh je Seite“), an die Stelle seiner Zahl kommen alle.
  const zahlen = saetze.map((w) => (w.zuletzt_offen ? "○" : w.wiederholungen)).join(", ");
  return einText(da[0]).replace(`${da[0].wiederholungen} Wdh`, `${zahlen} Wdh`);
}

/** Kurzer Text zu den Werten vom letzten Mal: „3 × 10 · 16 kg“ bzw. „10, 8, 6“. */
export function letztesMalText(l, werteText) {
  if (!l) return "";
  const ws = l.saetze;
  const gleich = ws.every((w) => werteText(w) === werteText(ws[0])); // nicht als JSON: Firestore ändert die Reihenfolge der Felder
  if (gleich) return (ws.length > 1 ? `${ws.length} × ` : "") + werteText(ws[0]);
  return ws.map((w) => werteText(w)).join(", ");
}

// ---------- „Fertig“ und Abschluss (Abschnitt 8, Etappe B, Teilschritt 2) ----------

/** Ist „Fertig“ getippt (Ende gesetzt), aber noch nicht gespeichert? Dann zeigt die App den Abschluss. */
export const istBeendet = (e) => !!e?.endzeit && e.status === "laufend";

/**
 * „Fertig“ (oder „So beenden“ bei „Vergessen zu stoppen“): `endzeit` setzen. Eine laufende Pause endet dort;
 * Pausen, die erst nach dem Ende beginnen, entfallen (z. B. Ende beim letzten Haken vor einer vergessenen Pause).
 */
export function beenden(e, zeit) {
  if (Date.parse(zeit) < Date.parse(e.startzeit)) zeit = e.startzeit;
  const pausen = (e.pausen || [])
    .filter((p) => p.beginn < zeit)
    .map((p) => ({ beginn: p.beginn, ende: !p.ende || p.ende > zeit ? zeit : p.ende }));
  return { ...e, endzeit: zeit, pausen };
}

/**
 * „Weiter trainieren“ aus dem Abschluss: Das Ende wird zurückgenommen, die Zeit seit „Fertig“ zählt als Pause
 * (Micha, 20.12.2026). Die Uhr läuft dort weiter, wo sie stand.
 */
export function weiterTrainieren(e, zeit) {
  if (!e.endzeit) return e;
  const { endzeit, ...rest } = e;
  const pausen = [...(e.pausen || [])];
  if (zeit > endzeit) pausen.push({ beginn: endzeit, ende: zeit });
  return { ...rest, pausen };
}

/** Zeitpunkt des letzten Hakens im Workout, sonst null. */
export function letzterHaken(e) {
  let t = null;
  for (const b of e.bloecke || []) for (const x of b.uebungen || []) for (const d of x.durchgaenge || []) if (d.abgehakt_am && (!t || d.abgehakt_am > t)) t = d.abgehakt_am;
  return t;
}

/** Grenzen für „Vergessen zu stoppen“ (Abschnitt 8; geschätzt, Abschnitt 16). */
export const VERGESSEN_OFFEN_MS = 3 * 3600 * 1000;
export const VERGESSEN_PAUSE_MS = 3600 * 1000;

/**
 * „Vergessen zu stoppen“: Workout länger als 3 Stunden offen oder Pause länger als 1 Stunde. `bestaetigt` ist der
 * Zeitpunkt des letzten „Läuft noch“ (nur auf dem Gerät gemerkt); ab dort zählen die Grenzen neu.
 * @returns {{ vorschlag: string|null, grund: "offen"|"pause" } | null}  Vorschlag fürs Ende: letzter Haken,
 *   sonst Beginn der Pause, sonst null (dann Dauer im Abschluss eintragen).
 */
export function vergessenZuStoppen(e, jetztMs = Date.now(), bestaetigt = null) {
  if (!e || e.endzeit || e.status !== "laufend") return null;
  const ab = (t) => Math.max(Date.parse(t), bestaetigt ? Date.parse(bestaetigt) : 0);
  let grund = null;
  if (istPausiert(e) && jetztMs - ab(pauseSeit(e)) > VERGESSEN_PAUSE_MS) grund = "pause";
  else if (jetztMs - ab(e.startzeit) > VERGESSEN_OFFEN_MS) grund = "offen";
  if (!grund) return null;
  return { grund, vorschlag: letzterHaken(e) || pauseSeit(e) || null };
}

/** Offene Zeilen je Übung für die Warnung im Abschluss: [{ uebung_id, offen }] bzw. bei Runden ohne Ergebnis [{ block, offen: 1 }], in der Reihenfolge des Workouts. */
export function offeneUebungen(e) {
  const out = [];
  for (const b of e.bloecke || []) {
    // Runden: offen ist hier nur das Ergebnis des ganzen Blocks.
    if (istRundenFormat(b.format)) { if (!hatErgebnis(b)) out.push({ block: b, offen: 1 }); continue; }
    for (const x of b.uebungen || []) {
      const n = x.durchgaenge.filter((d) => !d.abgehakt_am).length;
      if (n) out.push({ uebung_id: x.uebung_id, offen: n });
    }
  }
  return out;
}

/** Hat das Workout mindestens einen abgehakten Satz? */
export const hatHaken = (e) => !!letzterHaken(e);

/** Schwelle für gesammeltes Abhaken (Abschnitt 9; Vorschlag, in Etappe B prüfen). */
export const GESAMMELT_MS = 10 * 1000;

/** Pausenzeit in Millisekunden innerhalb [von, bis]. */
function pauseZwischen(pausen, von, bis) {
  let s = 0;
  for (const p of pausen || []) {
    const b = Math.max(Date.parse(p.beginn), von), x = Math.min(Date.parse(p.ende || p.beginn), bis);
    if (x > b) s += x - b;
  }
  return s;
}

/** Dauer, die ohne die Uhrzeiten der Haken feststeht: Vorgaben der Runden oder die eingetragene Dauer des einzigen Satzes. */
export function bekannteDauer(b) {
  if (istRundenFormat(b.format)) return rahmenDauer(b) ?? null;
  const ds = b.uebungen.flatMap((x) => x.durchgaenge.filter((d) => d.abgehakt_am));
  const s = b.format === "einmal" || ds.length === 1 ? ds[0]?.werte?.dauer_s : null;
  return Number.isFinite(s) ? s : null;
}

const beieinander = (z) => Math.max(...z) - Math.min(...z) <= GESAMMELT_MS;

/**
 * Haken je Block, die für die Zeitrechnung gelten. Nachgeholte Haken fallen weg: einzelne oder gesammelt gesetzte,
 * die erst kamen, als ein späterer Block schon begonnen war, und die vom „Alle abhaken“ im Abschluss (= `endzeit`),
 * außer sie schließen den letzten Block ab. Ein einzelner Haken genau am Ende bleibt („So beenden“ setzt das Ende auf
 * den letzten Haken). Verstreute späte Haken gelten: Block wirklich später gemacht oder zwischen Blöcken gewechselt.
 */
function gueltigeHaken(e) {
  const ende = e.endzeit ? Date.parse(e.endzeit) : null;
  const alle = (e.bloecke || []).map((b) => b.uebungen.flatMap((x) => x.durchgaenge.filter((d) => d.abgehakt_am).map((d) => Date.parse(d.abgehakt_am))));
  const nurEiner = alle.flat().filter((t) => t === ende).length === 1;
  const ohneEnde = alle.map((z, i) => ((!nurEiner && z.every((t) => t === ende)) || alle.slice(i + 1).some((s) => s.length) ? z.filter((t) => t !== ende) : z));
  return ohneEnde.map((z, i) => {
    const danach = Math.min(...ohneEnde.slice(i + 1).flat());
    const spaet = z.filter((t) => t > danach), frueh = z.filter((t) => t <= danach);
    return spaet.length && beieinander(spaet) ? frueh : z;
  });
}

/**
 * Blockdauer je Block (Abschnitt 9), auf die abgehakten Zeilen angewandt. Steht die Dauer fest (Runden, einziger Satz
 * mit Dauer), gilt sie. Sonst: letzter Haken im Block − letzter Haken eines anderen Blocks davor (sonst `startzeit`),
 * ohne Pausen und ohne die bekannte Dauer dazwischenliegender Blöcke, deren Haken nachgeholt wurde. Keine Blockdauer,
 * wenn alle Haken (mindestens zwei) innerhalb von 10 Sekunden liegen oder die Zeiten nichts Sicheres hergeben.
 * @returns {(number|null)[]} Sekunden je Block
 */
export function blockdauern(e) {
  const bloecke = e.bloecke || [];
  const haken = gueltigeHaken(e);
  return bloecke.map((b, i) => {
    if (b.format === "einmal" || istRundenFormat(b.format)) return bekannteDauer(b);
    const fest = bekannteDauer(b);
    if (fest != null) return fest;
    const zeiten = haken[i];
    if (!zeiten.length || (zeiten.length >= 2 && beieinander(zeiten))) return null;
    const erster = Math.min(...zeiten), letzter = Math.max(...zeiten);
    // Haken eines anderen Blocks mittendrin: zwischen den Blöcken gewechselt, die Zeit lässt sich nicht aufteilen.
    if (haken.some((h, k) => k !== i && h.some((t) => t > erster && t < letzter))) return null;
    let start = Date.parse(e.startzeit), davor = -1;
    haken.forEach((h, k) => { if (k !== i) for (const t of h) if (t < erster && t > start) { start = t; davor = k; } });
    // Mindestens die Zeit vom ersten bis zum letzten Haken: Die ist gemessen, auch wenn die nachgeholte Dauer davor
    // unbekannt ist oder nicht in die Zeit passt (z. B. Lauf vor dem „Starten“ gemacht).
    const gemessen = letzter - erster - pauseZwischen(e.pausen, erster, letzter);
    let ms = letzter - start - pauseZwischen(e.pausen, start, letzter);
    for (let k = davor + 1; k < i; k++) {
      if (haken[k].length || !bloecke[k].uebungen.some((x) => x.durchgaenge.some((d) => d.abgehakt_am))) continue;
      const s = bekannteDauer(bloecke[k]);
      ms = s == null ? gemessen : Math.max(gemessen, ms - s * 1000);
    }
    return ms > 0 ? Math.round(ms / 1000) : null;
  });
}

/** Zeitpunkt um ganze Kalendertage verschieben, mit gleicher Uhrzeit (auch über eine Zeitumstellung). */
function umTageVerschoben(iso, tage) {
  if (!iso || !tage) return iso;
  const d = new Date(iso);
  d.setDate(d.getDate() + tage);
  return d.toISOString();
}

const tageZwischen = (von, bis) => Math.round((Date.parse(bis + "T12:00:00Z") - Date.parse(von + "T12:00:00Z")) / 86400000);

/**
 * Speichern im Abschluss. Offene Zeilen werden verworfen, Übungen und Blöcke ohne Zeile entfallen. Die Blockdauer
 * wird jetzt berechnet. Ein anderer Tag verschiebt Start, Ende, Pausen und Haken um ganze Tage. Eine geänderte Dauer
 * gilt als eingegeben. Ohne jeden Haken bleibt ein Workout ohne Blöcke, das nur mit seiner Dauer zählt (Micha).
 * @param {{ dauer_s: number|null, datum: string, name?: string, notiz?: string }} abschluss  `dauer_s` null:
 *   Stoppuhr; `datum` der Kalendertag
 */
export function planeAbschluss(e, { dauer_s = null, datum, name = "", notiz = "" }, { zeit, heute }) {
  if (!e.endzeit) throw new Error("Erst „Fertig“ tippen.");
  if (!datum) throw new Error("Bitte einen Tag angeben.");
  if (heute && datum > heute) throw new Error("Der Tag darf nicht in der Zukunft liegen.");
  const uhr = laufzeitSek(e);
  if (dauer_s != null && (!Number.isFinite(dauer_s) || dauer_s <= 0)) throw new Error("Bitte eine Dauer größer als 0 eintragen.");
  // Blöcke bereinigen, dann die Blockdauer auf den gemachten Sätzen berechnen.
  let bloecke = nurAbgehakt(e.bloecke);
  const dauern = blockdauern({ ...e, bloecke });
  bloecke = bloecke.map((b, i) => {
    const { dauer_s: _d, dauer_quelle: _q, ...rest } = b;
    return dauern[i] == null ? rest : { ...rest, dauer_s: dauern[i], dauer_quelle: b.format === "for_time" ? "eingegeben" : "berechnet" };
  });
  const eingegeben = dauer_s != null && dauer_s !== uhr;
  const fertig = {
    ...mitNameNotiz(tagVerschoben({ ...e, bloecke }, datum), name, notiz),
    status: "fertig",
    dauer_s: eingegeben ? dauer_s : uhr,
    dauer_quelle: eingegeben ? "eingegeben" : "stoppuhr",
    geaendert_am: zeit,
  };
  return { schreiben: [{ sammlung: "eintraege", daten: fertig }], eintrag: fertig };
}

/** Workout auf einen anderen Kalendertag: Start, Ende, Pausen und Haken wandern um ganze Tage mit gleicher Uhrzeit. */
export function tagVerschoben(e, datum) {
  const tage = tageZwischen(e.datum, datum);
  if (!tage) return { ...e, datum };
  const v = (t) => umTageVerschoben(t, tage);
  const neu = { ...e, datum,
    bloecke: (e.bloecke || []).map((b) => ({ ...b, uebungen: b.uebungen.map((x) => ({ ...x, durchgaenge: x.durchgaenge.map((d) => ({ ...d, abgehakt_am: v(d.abgehakt_am) })) })) })) };
  if (e.startzeit) neu.startzeit = v(e.startzeit);
  if (e.endzeit) neu.endzeit = v(e.endzeit);
  if (e.pausen) neu.pausen = e.pausen.map((p) => ({ beginn: v(p.beginn), ende: v(p.ende) }));
  return neu;
}

/** Name und Notiz setzen (getrimmt); leer entfernt das Feld. */
function mitNameNotiz(e, name, notiz) {
  const { name: _n, notiz: _no, ...rest } = e;
  const n = String(name || "").trim(), no = String(notiz || "").trim();
  return { ...rest, ...(n ? { name: n } : {}), ...(no ? { notiz: no } : {}) };
}

/** Offene Zeilen verwerfen; Übungen und Blöcke ohne Zeile entfallen. */
function nurAbgehakt(bloecke) {
  return nummeriere((bloecke || [])
    .map((b) => ({ ...b, uebungen: nummeriere(b.uebungen.map((x) => ({ ...x, durchgaenge: x.durchgaenge.filter((d) => d.abgehakt_am) })).filter((x) => x.durchgaenge.length)) }))
    .filter((b) => b.uebungen.length));
}

/** „Alle abhaken“ im Abschluss: alle Blöcke, Uhrzeit = Ende des Workouts (sonst zählte die Zeit im Abschluss zum Block). */
export function alleAbhakenImAbschluss(e, neueId) {
  let abgehakt = 0, ohneWert = 0, ohneErgebnis = 0, neu = e;
  for (const b of e.bloecke || []) {
    const r = alleAbhaken(neu, b.id, e.endzeit, neueId);
    neu = r.eintrag; abgehakt += r.abgehakt; ohneWert += r.ohneWert; ohneErgebnis += r.ohneErgebnis;
  }
  return { eintrag: neu, abgehakt, ohneWert, ohneErgebnis };
}

// ---------- Fertiges Workout bearbeiten (Abschnitt 8, Etappe B, Teilschritt 3) ----------

/**
 * Speichern in der Bearbeiten-Ansicht (Micha: erst mit „Speichern“). Offene Zeilen werden verworfen wie im Abschluss.
 * Die Blockdauer wird nicht neu berechnet; von Hand gesetzte gilt als eingegeben, leer entfernt sie.
 * @param {object} original  der gespeicherte Eintrag
 * @param {object} kopie  die bearbeitete Kopie
 * @param {{ dauer_s?: number|null, datum: string, name?: string, notiz?: string, blockdauer?: Object<string, number|null> }} a
 *   `dauer_s` undefined: unverändert; `blockdauer`: nur die geänderten Blöcke
 */
export function planeBearbeitet(original, kopie, { dauer_s, datum, name = "", notiz = "", blockdauer = {} }, { zeit, heute }) {
  if (!datum) throw new Error("Bitte einen Tag angeben.");
  if (heute && datum > heute) throw new Error("Der Tag darf nicht in der Zukunft liegen.");
  if (dauer_s !== undefined && dauer_s !== null && (!Number.isFinite(dauer_s) || dauer_s <= 0)) throw new Error("Bitte eine Dauer größer als 0 eintragen.");
  const bloecke = nurAbgehakt(kopie.bloecke).map((b) => {
    if (!(b.id in blockdauer)) return b;
    const { dauer_s: _d, dauer_quelle: _q, ...rest } = b;
    const s = blockdauer[b.id];
    if (s != null && (!Number.isFinite(s) || s < 0)) throw new Error("Bitte die Blockdauer prüfen.");
    return s == null ? rest : { ...rest, dauer_s: s, dauer_quelle: "eingegeben" };
  });
  let e = mitNameNotiz(tagVerschoben({ ...kopie, bloecke }, datum), name, notiz);
  if (dauer_s !== undefined && dauer_s !== original.dauer_s) {
    if (dauer_s == null) { const { dauer_s: _d, dauer_quelle: _q, ...rest } = e; e = rest; }
    else e = { ...e, dauer_s, dauer_quelle: "eingegeben" };
  }
  e = { ...e, geaendert_am: zeit };
  return { schreiben: [{ sammlung: "eintraege", daten: e }], eintrag: e };
}

// ---------- Start aus dem Verlauf (Abschnitt 8) ----------

/**
 * Fertige Workouts der letzten `tage` Tage (ohne Schnelleinträge und Grease the Groove), neueste zuerst.
 * Workouts ohne Blöcke (nichts abgehakt, nur die Dauer gespeichert) fehlen: Daran gibt es nichts zu wiederholen.
 */
export function workoutsZumStart(eintraege, heute, tage = 7) {
  const d = new Date(heute + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() - (tage - 1));
  const ab = d.toISOString().slice(0, 10);
  return eintraege
    .filter((e) => e.art === "workout" && e.status === "fertig" && e.datum >= ab && e.datum <= heute && (e.bloecke || []).length > 0)
    .sort((a, b) => (b.datum + (b.startzeit || "")).localeCompare(a.datum + (a.startzeit || "")));
}

/**
 * Aufbau eines alten Workouts als neuer Ausgangspunkt: die gewählten Blöcke mit neuen IDs, die Werte von damals als
 * offene Zeilen (Aufwärmsätze bleiben markiert), ohne Blockdauer. `je_seite` kommt aus der Übung (`uebungMit`).
 * Stammt es aus einer Vorlage, bleiben `vorlage_id` und `vorlage_block_id`.
 * @returns {{ bloecke: object[], vorlage_id?: string }}
 */
export function aufbauAusWorkout(e, blockIds, neueId, uebungMit = () => null) {
  const bloecke = (e.bloecke || []).filter((b) => blockIds.includes(b.id)).map(eineRunde).map((b) => {
    const { id: _i, dauer_s: _d, dauer_quelle: _q, uebungen, ...rest } = b;
    return { ...rest, id: neueId(), uebungen: uebungen.map((x) => ({
      id: neueId(), position: x.position, uebung_id: x.uebung_id,
      je_seite: uebungMit(x.uebung_id) ? !!uebungMit(x.uebung_id).je_seite : !!x.je_seite,
      durchgaenge: x.durchgaenge.map((d) => ({ id: neueId(), werte: { ...d.werte }, aufwaermsatz: !!d.aufwaermsatz, abgehakt_am: null })),
    })) };
  });
  return { bloecke: nummeriere(bloecke), ...(e.vorlage_id ? { vorlage_id: e.vorlage_id } : {}) };
}
