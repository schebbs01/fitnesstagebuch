// Übernahme von Läufen aus dem CSV-Export von Garmin Connect (Datenmodell, Abschnitt 13).
// Reine Rechenlogik ohne Firebase und ohne Seite. Aus jedem Lauf wird ein gewöhnlicher Schnelleintrag.

import { planeSchnelleintrag } from "./eintrag.js";

/** Kürzere Läufe bleiben weg (Micha, 22.12.2026): Fehlstarts und Tests. */
export const LAUF_MINDESTDISTANZ_M = 1000;
const ART_LAUFEN = "Laufen";
const SPALTEN = ["Aktivitätstyp", "Datum", "Distanz", "Zeit"];

/** CSV in Zeilen und Felder zerlegen: Komma als Trenner, Felder auch in Anführungszeichen ("" ist ein Zeichen). */
export function zerlegeCsv(text) {
  const zeilen = [];
  let zeile = [], feld = "", inAnf = false;
  const t = String(text).replace(/^\uFEFF/, "");
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (inAnf) {
      if (c === '"' && t[i + 1] === '"') { feld += '"'; i++; } else if (c === '"') inAnf = false; else feld += c;
    } else if (c === '"') inAnf = true;
    else if (c === ",") { zeile.push(feld); feld = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && t[i + 1] === "\n") i++;
      zeile.push(feld); zeilen.push(zeile); zeile = []; feld = "";
    } else feld += c;
  }
  if (feld || zeile.length) { zeile.push(feld); zeilen.push(zeile); }
  return zeilen.filter((z) => z.some((f) => f.trim()));
}

/** Kilometer mit Komma oder Punkt („5,01“, „5.01“) in Meter. Garmin schreibt je nach Export beides. Sonst null. */
export function meterAus(text) {
  const s = String(text ?? "").trim();
  return /^\d+([.,]\d+)?$/.test(s) ? Math.round(Number(s.replace(",", ".")) * 1000) : null;
}

/** „00:35:13“, „00:00:54,2“ oder „35:13“ in ganze Sekunden, sonst null. */
export function sekundenAus(text) {
  const m = /^(?:(\d+):)?(\d{1,2}):(\d{1,2})(?:[.,](\d+))?$/.exec(String(text ?? "").trim());
  if (!m || Number(m[2]) > 59 || Number(m[3]) > 59) return null;
  return Math.round(Number(m[1] || 0) * 3600 + Number(m[2]) * 60 + Number(`${m[3]}.${m[4] || 0}`));
}

/** „2026-11-08 13:19:30“ (Ortszeit) prüfen und zerlegen. Sonst null. */
function startAus(text) {
  const m = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})$/.exec(String(text ?? "").trim());
  if (!m) return null;
  const [y, mo, d, h, mi, s] = m.slice(1).map(Number);
  const t = new Date(y, mo - 1, d, h, mi, s);
  if (t.getMonth() !== mo - 1 || t.getDate() !== d) return null;
  return { datum: `${m[1]}-${m[2]}-${m[3]}`, zeit: t, kennung: `garmin-${m.slice(1, 4).join("")}-${m.slice(4).join("")}` };
}

/**
 * Liest den Export. Die ID entsteht aus dem Startzeitpunkt: Derselbe Lauf bekommt immer dieselbe ID und kann deshalb
 * nie doppelt entstehen. `zuKurz`, `andere` (keine Läufe) und `unlesbar` sind Anzahlen für die Vorschau.
 * @returns {{ laeufe: { id, datum, ende, distanz_m, dauer_s }[], zuKurz: number, andere: number, unlesbar: number }} neueste zuerst
 */
export function liesGarmin(text) {
  const [kopf, ...zeilen] = zerlegeCsv(text);
  const spalte = Object.fromEntries(SPALTEN.map((s) => [s, (kopf || []).map((k) => k.trim()).indexOf(s)]));
  const fehlt = SPALTEN.filter((s) => spalte[s] < 0);
  if (fehlt.length) throw new Error(`Das ist kein deutscher Garmin-Export. Es fehlt: ${fehlt.join(", ")}.`);
  const laeufe = new Map();
  let zuKurz = 0, andere = 0, unlesbar = 0;
  for (const z of zeilen) {
    if ((z[spalte.Aktivitätstyp] || "").trim() !== ART_LAUFEN) { andere++; continue; }
    const start = startAus(z[spalte.Datum]), distanz_m = meterAus(z[spalte.Distanz]), dauer_s = sekundenAus(z[spalte.Zeit]);
    if (!start || distanz_m == null || !dauer_s) { unlesbar++; continue; }
    if (distanz_m < LAUF_MINDESTDISTANZ_M) { zuKurz++; continue; }
    laeufe.set(start.kennung, { id: start.kennung, datum: start.datum, ende: new Date(start.zeit.getTime() + dauer_s * 1000).toISOString(), distanz_m, dauer_s });
  }
  return { laeufe: [...laeufe.values()].sort((a, b) => (a.id < b.id ? 1 : -1)), zuKurz, andere, unlesbar };
}

/** Übungen, die einen Lauf aufnehmen können: mit Distanz und Dauer, nicht je Seite, nicht archiviert. */
export const zielUebungen = (bestand) => bestand.uebungen.filter((u) => !u.archiviert && !u.je_seite
  && ["distanz_m", "dauer_s"].every((k) => (u.messgroessen || []).includes(k)) && bestand.trainingsarten.some((t) => t.id === u.trainingsart_id));

const istGarmin = (id) => String(id).startsWith("garmin-");

/**
 * Lage je Lauf: `da` (schon übernommen, wird nie überschrieben), `selbst` (an dem Tag steht schon ein eigener Eintrag
 * derselben Trainingsart, vermutlich derselbe Lauf) oder `neu`.
 */
export function lageDerLaeufe(laeufe, uebung, bestand) {
  const ids = new Set(bestand.eintraege.map((e) => e.id));
  const gruppe = new Set(bestand.uebungen.filter((u) => u.trainingsart_id === uebung.trainingsart_id).map((u) => u.id));
  const tage = new Set(bestand.eintraege.filter((e) => !istGarmin(e.id) && (e.bloecke || []).some((b) => (b.uebungen || []).some((x) => gruppe.has(x.uebung_id)))).map((e) => e.datum));
  return laeufe.map((l) => ({ ...l, lage: ids.has(l.id) ? "da" : tage.has(l.datum) ? "selbst" : "neu" }));
}

/**
 * Schnelleinträge für die Läufe, die übernommen werden: alle neuen, dazu die an Tagen mit eigenem Eintrag, die in
 * `trotzdem` stehen. `erstellt_am` und der Haken tragen das Ende des Laufs. Sonst gälten alte Läufe als „zuletzt“ und
 * stünden als Vorschlag im Schnelleintrag.
 */
export function planeUebernahme(laeufe, uebung, bestand, trotzdem, { zeit, neueId }) {
  return lageDerLaeufe(laeufe, uebung, bestand)
    .filter((l) => l.lage === "neu" || (l.lage === "selbst" && trotzdem.includes(l.id)))
    .map((l) => ({ ...planeSchnelleintrag({ uebung, datum: l.datum, werte: { distanz_m: l.distanz_m, dauer_s: l.dauer_s } }, { zeit: l.ende, neueId }).eintrag, id: l.id, geaendert_am: zeit }));
}
