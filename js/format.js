// Formate mit Runden: EMOM, Intervall, AMRAP, For Time (Datenmodell, Abschnitt 9; seit Schemaversion 3).
// Reine Rechenlogik ohne Firebase und ohne Seite, damit die automatischen Tests sie prüfen können.
//
// Offen (noch kein Ergebnis) hat jede Übung genau eine Zeile: die Vorgabe je Runde. „Ergebnis eintragen“ macht daraus
// einen Durchgang je geschaffter Runde (`runde`) und einen für die angefangene (`teilrunde`). So zählen alle Summen wie
// bei Sätzen, und das Ergebnis lässt sich immer aus den Durchgängen ablesen.

import { hatWert, dauerText } from "./eintrag.js";

export const RUNDEN_FORMATE = ["emom", "intervall", "amrap", "for_time"];
export const istRundenFormat = (format) => RUNDEN_FORMATE.includes(format);
/** Formate, bei denen die Zahl der Runden vorher feststeht (alle außer AMRAP). */
export const hatFesteRunden = (format) => ["emom", "intervall", "for_time"].includes(format);

/** Felder der Vorgaben je Format. */
export const RAHMEN_FELDER = {
  emom: ["runden", "intervall_s"],
  intervall: ["runden", "arbeit_s", "pause_s"],
  amrap: ["zeitlimit_s"],
  for_time: ["runden"],
};
export const RAHMEN_NAME = { runden: "Runden", intervall_s: "Neue Runde alle", arbeit_s: "Arbeit", pause_s: "Pause", zeitlimit_s: "Zeit" };
const RAHMEN_ANFANG = {
  emom: { runden: 10, intervall_s: 60 },
  intervall: { runden: 8, arbeit_s: 20, pause_s: 10 },
  amrap: { zeitlimit_s: 600 },
  for_time: { runden: 3 },
};
export const MAX_RUNDEN = 100;

const wann = (e) => (e.datum || "") + (e.startzeit || e.erstellt_am || "");

/** Vorgaben für einen neuen Block: wie beim letzten Block dieses Formats, sonst übliche Anfangswerte. */
export function rahmenVorschlag(format, eintraege) {
  let best = null;
  for (const e of eintraege) for (const b of e.bloecke || []) if (b.format === format && b.rahmen && (!best || wann(e) >= wann(best.e))) best = { e, b };
  return { ...(best ? best.b.rahmen : RAHMEN_ANFANG[format]) };
}

/** Prüft Vorgaben und gibt nur die Felder des Formats zurück. */
export function pruefeRahmen(format, rahmen) {
  const r = {};
  for (const k of RAHMEN_FELDER[format] || []) {
    const v = rahmen?.[k];
    if (k === "runden") {
      if (!Number.isInteger(v) || v < 1 || v > MAX_RUNDEN) throw new Error(`Bitte 1 bis ${MAX_RUNDEN} Runden eintragen.`);
    } else if (k === "pause_s" ? !(Number.isFinite(v ?? 0) && (v ?? 0) >= 0) : !(v > 0)) {
      throw new Error(`${RAHMEN_NAME[k]}: bitte eine Zeit eintragen, z. B. 100 für 1:00.`);
    }
    r[k] = v ?? 0;
  }
  return r;
}

/** „10 Runden · alle 1:00“, „8 Runden · 0:20 Arbeit, 0:10 Pause“, „10:00“, „3 Runden“. */
export function rahmenText(b) {
  const r = b?.rahmen;
  if (!r || !istRundenFormat(b.format)) return "";
  const runden = `${r.runden} ${r.runden === 1 ? "Runde" : "Runden"}`;
  if (b.format === "emom") return `${runden} · alle ${dauerText(r.intervall_s)}`;
  if (b.format === "intervall") return `${runden} · ${dauerText(r.arbeit_s)} Arbeit${r.pause_s ? `, ${dauerText(r.pause_s)} Pause` : ""}`;
  if (b.format === "amrap") return dauerText(r.zeitlimit_s);
  return runden;
}

const zeilen = (b) => (b.uebungen || []).flatMap((x) => x.durchgaenge || []);

/** Ist für den Block schon ein Ergebnis eingetragen? */
export const hatErgebnis = (b) => zeilen(b).some((d) => d.abgehakt_am);

/** Vorgabe je Runde, aus welcher Zeile auch immer: die offene, sonst die erste volle Runde, sonst die der angefangenen. */
function vorgabeVon(x) {
  const ds = x.durchgaenge || [];
  const voll = ds.find((d) => !d.teilrunde);
  return { ...(voll ? { ...(voll.platzhalter || {}), ...voll.werte } : ds[0]?.vorgabe || {}) };
}

/** Block ohne Ergebnis: eine offene Zeile je Übung. Andere Formate bleiben unverändert. */
export function eineRunde(b) {
  if (!istRundenFormat(b?.format)) return b;
  const { dauer_s: _d, dauer_quelle: _q, ...rest } = b;
  return { ...rest, uebungen: (b.uebungen || []).map((x) => {
    const d = x.durchgaenge?.find((y) => !y.teilrunde) || x.durchgaenge?.[0];
    if (!d) return x;
    // Eine noch offene Zeile behält ihren blassen Vorschlag vom letzten Durchlauf.
    if (!d.abgehakt_am && !d.teilrunde) { const { runde: _r, ...offen } = d; return { ...x, durchgaenge: [offen] }; }
    return { ...x, durchgaenge: [{ id: d.id, werte: vorgabeVon(x), aufwaermsatz: false, abgehakt_am: null }] };
  }) };
}

/** Maß, in dem die angefangene Runde gezählt wird: Wiederholungen, sonst Distanz, sonst Dauer. */
export const teilMass = (messgroessen) => ["wiederholungen", "distanz_m", "dauer_s"].find((k) => messgroessen.includes(k)) || null;

/**
 * Ergebnis aus den Durchgängen: volle Runden und Werte der angefangenen Runde je Übung im Block.
 * @returns {{ volle: number, teil: Object<string, object>, dauer_s: number|null } | null}
 */
export function ergebnisVon(b) {
  if (!hatErgebnis(b)) return null;
  let volle = 0;
  const teil = {};
  for (const x of b.uebungen) for (const d of x.durchgaenge) {
    if (!d.abgehakt_am) continue;
    if (d.teilrunde) teil[x.id] = d.werte;
    else volle = Math.max(volle, d.runde || 0);
  }
  return { volle, teil, dauer_s: b.dauer_s ?? null };
}

/**
 * Blockdauer aus den Vorgaben. EMOM und Intervall: begonnene Runden (nach der letzten Station keine Pause mehr),
 * AMRAP: die ganze Zeit. For Time: die eingetragene Zeit.
 */
export function rahmenDauer(b) {
  const e = ergebnisVon(b), r = b.rahmen || {};
  if (!e) return null;
  if (b.format === "for_time") return b.dauer_s ?? null;
  if (b.format === "amrap") return r.zeitlimit_s ?? null;
  const n = e.volle + (Object.keys(e.teil).length ? 1 : 0);
  if (b.format === "emom") return n * r.intervall_s;
  return Math.max(0, n * b.uebungen.length * (r.arbeit_s + r.pause_s) - r.pause_s);
}

/**
 * „Ergebnis eintragen“ (gesammelt, Micha, 22.12.2026). `teil`: Werte der angefangenen Runde je Übung im Block.
 * Steht schon ein Ergebnis, bleiben vorhandene Runden mit ihren Korrekturen, nur die Zahl ändert sich.
 * Bei Intervall geht es auch ohne Wert: Die Arbeitszeit steht in den Vorgaben.
 */
export function ergebnisImBlock(b, { volle, teil = {}, dauer_s = null }, { zeit, neueId }) {
  if (!Number.isInteger(volle) || volle < 0 || volle > MAX_RUNDEN) throw new Error("Bitte die geschafften Runden als ganze Zahl eintragen.");
  const hatTeil = Object.values(teil).some(hatWert);
  if (hatFesteRunden(b.format) && volle > b.rahmen.runden) throw new Error(`Geplant sind nur ${b.rahmen.runden} Runden.`);
  if (hatFesteRunden(b.format) && volle === b.rahmen.runden && hatTeil) throw new Error("Alle Runden geschafft und zusätzlich eine angefangene, das passt nicht zusammen.");
  if (!volle && !hatTeil) throw new Error("Bitte die geschafften Runden eintragen.");
  if (b.format === "for_time" && !(dauer_s > 0)) throw new Error("Bitte deine Zeit eintragen, z. B. 1230 für 12:30.");
  const uebungen = b.uebungen.map((x) => {
    const vorgabe = vorgabeVon(x);
    if (volle && b.format !== "intervall" && !hatWert(vorgabe)) throw new Error("Erst bei jeder Übung einen Wert je Runde eintragen.");
    const durchgaenge = [];
    for (let runde = 1; runde <= volle; runde++) {
      const da = x.durchgaenge.find((d) => d.abgehakt_am && !d.teilrunde && d.runde === runde);
      durchgaenge.push(da || { id: neueId(), werte: { ...vorgabe }, aufwaermsatz: false, abgehakt_am: zeit, runde });
    }
    if (hatWert(teil[x.id])) durchgaenge.push({ id: neueId(), werte: { ...vorgabe, ...teil[x.id] }, aufwaermsatz: false, abgehakt_am: zeit, runde: volle + 1, teilrunde: true, vorgabe });
    // Nicht erreichte Übung: ihre Vorgabe bleibt als offene Zeile stehen, bis das Workout gespeichert wird.
    if (!durchgaenge.length) durchgaenge.push({ id: neueId(), werte: vorgabe, aufwaermsatz: false, abgehakt_am: null });
    return { ...x, durchgaenge };
  });
  const { dauer_s: _d, dauer_quelle: _q, ...rest } = b;
  const neu = { ...rest, uebungen };
  if (b.format === "for_time") return { ...neu, dauer_s, dauer_quelle: "eingegeben" };
  const s = rahmenDauer(neu);
  return s == null ? neu : { ...neu, dauer_s: s, dauer_quelle: "berechnet" };
}

/** Kurzer Text zum Ergebnis: „Alle 10 Runden“, „8 von 10 Runden“, „6 Runden + angefangene Runde“, „3 Runden in 12:30“. */
export function ergebnisText(b) {
  const e = ergebnisVon(b);
  if (!e) return "";
  const soll = hatFesteRunden(b.format) ? b.rahmen?.runden : null;
  let t = soll ? (e.volle >= soll ? (soll === 1 ? "1 Runde" : `Alle ${soll} Runden`) : `${e.volle} von ${soll} Runden`) : `${e.volle} ${e.volle === 1 ? "Runde" : "Runden"}`;
  if (Object.keys(e.teil).length) t += " + angefangene Runde";
  if (b.format === "for_time" && b.dauer_s != null) t += ` in ${dauerText(b.dauer_s)}`;
  return t;
}

/** Dauer einer Übung je Station bei Intervall: die Arbeitszeit, bei „je Seite“ die Hälfte (Dauer steht pro Seite). */
export const stationsDauer = (arbeit_s, jeSeite) => (jeSeite ? Math.round(arbeit_s / 2) : arbeit_s);

/** Vorgaben ändern. Bei Intervall wandert eine Dauer, die der alten Arbeitszeit entsprach, in offenen Zeilen mit. */
export function rahmenImBlock(b, rahmen) {
  if (!istRundenFormat(b.format)) throw new Error("Dieses Format hat keine Vorgaben.");
  const neu = pruefeRahmen(b.format, rahmen), alt = b.rahmen?.arbeit_s;
  const e = ergebnisVon(b);
  if (e && neu.runden && e.volle > neu.runden) throw new Error(`Eingetragen sind schon ${e.volle} Runden. Erst das Ergebnis ändern.`);
  const mit = { ...b, rahmen: neu, uebungen: b.format !== "intervall" ? b.uebungen : b.uebungen.map((x) => ({ ...x,
    durchgaenge: x.durchgaenge.map((d) => (!d.abgehakt_am && alt && d.werte?.dauer_s === stationsDauer(alt, x.je_seite) ? { ...d, werte: { ...d.werte, dauer_s: stationsDauer(neu.arbeit_s, x.je_seite) } } : d)) })) };
  if (!e || b.format === "for_time" || b.dauer_quelle === "eingegeben") return mit;
  const s = rahmenDauer(mit);
  return s == null ? mit : { ...mit, dauer_s: s, dauer_quelle: "berechnet" };
}

// ---------- Pyramide: gewöhnliche Sätze, deren Wiederholungen je Stufe vorgegeben sind ----------

export const MAX_STUFEN = 30;

/** Getippte Wiederholungen je Stufe (ein Feld je Stufe) → Zahlen. Ein leeres Feld oder 0 ist ein Fehler. */
export function pruefeStufen(felder) {
  if (!felder?.length || felder.length > MAX_STUFEN) throw new Error(`Bitte 1 bis ${MAX_STUFEN} Stufen.`);
  return felder.map((t, i) => {
    const n = Number(t);
    if (!Number.isInteger(n) || n < 1 || n > 1000) throw new Error(`Stufe ${i + 1}: bitte die Wiederholungen eintragen.`);
    return n;
  });
}

/** Stufen einer Übung im Block, z. B. für die zweite Übung derselben Pyramide. */
export const stufenVon = (x) => (x?.durchgaenge || []).filter((d) => !d.aufwaermsatz).map((d) => d.werte?.wiederholungen ?? d.platzhalter?.wiederholungen).filter((n) => n > 0);

/** Stufen der letzten Pyramide mit dieser Übung, sonst leer. */
export function letzteStufen(uebungId, eintraege) {
  let best = null;
  for (const e of eintraege) for (const b of e.bloecke || []) if (b.format === "pyramide") for (const x of b.uebungen) {
    if (x.uebung_id === uebungId && stufenVon(x).length && (!best || wann(e) >= wann(best.e))) best = { e, x };
  }
  return best ? stufenVon(best.x) : [];
}
