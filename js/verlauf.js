// Verlauf: Reihenfolge, Monate, „Zuletzt“ und Zeilentexte (Datenmodell, Abschnitt 12, „Startseite“ und „Verlaufsliste“).
// Reine Logik ohne Firebase und ohne Seite, damit die automatischen Tests sie prüfen können.

import { gtgZusammenfassung, werteText, dauerText } from "./eintrag.js";

const MONATE = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
const MONATE_KURZ = ["Jan.", "Feb.", "März", "Apr.", "Mai", "Juni", "Juli", "Aug.", "Sept.", "Okt.", "Nov.", "Dez."];
const WOCHENTAGE = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];

/** Zeitpunkt innerhalb eines Tages: `startzeit`, sonst `erstellt_am`. */
const zeitImTag = (e) => e.startzeit || e.erstellt_am || "";

/**
 * Einträge für den Verlauf, neueste zuerst: nach `datum`, innerhalb eines Tages nach `startzeit`, sonst nach
 * `erstellt_am`. Ein laufendes Workout gehört nicht in den Verlauf.
 */
export function sortiereVerlauf(eintraege) {
  const vgl = (a, b) => (a < b ? 1 : a > b ? -1 : 0);
  return eintraege
    .filter((e) => e.status !== "laufend" && e.datum)
    .sort((a, b) => vgl(a.datum, b.datum) || vgl(zeitImTag(a), zeitImTag(b)) || vgl(a.id || "", b.id || ""));
}

/** Die ersten Einträge des Verlaufs für „Zuletzt“ auf der Startseite. */
export const zuletzt = (eintraege, anzahl = 3) => sortiereVerlauf(eintraege).slice(0, anzahl);

/** „November 2026“ aus „2026-11-27“. */
export function monatTitel(datum) {
  const [y, m] = datum.split("-").map(Number);
  return `${MONATE[m - 1]} ${y}`;
}

/** Verlauf nach Monaten gegliedert: [{ monat: "2026-11", titel: "November 2026", eintraege }], neueste zuerst. */
export function nachMonaten(eintraege) {
  const gruppen = [];
  for (const e of sortiereVerlauf(eintraege)) {
    const monat = e.datum.slice(0, 7);
    let g = gruppen[gruppen.length - 1];
    if (!g || g.monat !== monat) gruppen.push((g = { monat, titel: monatTitel(e.datum), eintraege: [] }));
    g.eintraege.push(e);
  }
  return gruppen;
}

/** „Heute“, „Gestern“ oder „Do, 26. Nov.“ (mit Jahr, wenn es nicht das Jahr von heute ist). */
export function tagText(datum, heute, gestern) {
  if (datum === heute) return "Heute";
  if (datum === gestern) return "Gestern";
  const [y, m, d] = datum.split("-").map(Number);
  const wt = WOCHENTAGE[new Date(y, m - 1, d).getDay()];
  const jahr = heute && heute.slice(0, 4) !== String(y) ? ` ${y}` : "";
  return `${wt}, ${d}. ${MONATE_KURZ[m - 1]}${jahr}`;
}

/**
 * Text einer Zeile in Verlauf und „Zuletzt“.
 * `name(uebung_id)` liefert den angezeigten Namen der Übung (die versteckte Übung heißt wie ihre Trainingsart).
 * - Grease the Groove: „Grease the Groove · Push-ups · 8 Sätze · 86 Wdh“, bei mehreren Übungen „… · Push-ups, Squats · 5 Sätze“
 * - Schnelleintrag: „Push-ups · 50 Wdh“ bzw. „Laufen · 6,2 km · 36:10“
 * - Workout: „Kettlebell A · 3 Übungen · 45:00“ (ohne Namen „Training“)
 */
export function zeilenText(e, name) {
  const bloecke = e.bloecke || [];
  const erste = bloecke[0]?.uebungen?.[0];
  if (e.art === "gtg") {
    const xs = bloecke[0]?.uebungen || []; // ab drei Übungen nur ihre Zahl, sonst wird die Zeile zu lang
    return `Grease the Groove · ${xs.length > 2 ? `${xs.length} Übungen` : xs.map((x) => name(x.uebung_id)).join(", ")} · ${gtgZusammenfassung(e)}`;
  }
  if (e.art === "schnelleintrag") {
    if (!erste) return "Schnelleintrag ohne Übung";
    const w = werteText(erste?.durchgaenge?.[0]?.werte || {}, !!erste?.je_seite);
    return [name(erste?.uebung_id), w].filter(Boolean).join(" · ");
  }
  const ids = new Set();
  for (const b of bloecke) for (const x of b.uebungen || []) ids.add(x.uebung_id);
  const teile = [e.name || "Training", `${ids.size} ${ids.size === 1 ? "Übung" : "Übungen"}`];
  if (e.dauer_s != null) teile.push(dauerText(e.dauer_s));
  return teile.join(" · ");
}
