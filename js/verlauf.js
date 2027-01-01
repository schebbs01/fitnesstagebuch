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

/** „28. Dez. – 3. Jan.“, im selben Monat „11. – 17. Jan.“. Ohne Jahr, für die laufende Woche. */
export function spanneKurz(von, bis) {
  const [, m1, d1] = von.split("-").map(Number), [, m2, d2] = bis.split("-").map(Number);
  return `${d1}.${m1 === m2 ? "" : ` ${MONATE_KURZ[m1 - 1]}`} – ${d2}. ${MONATE_KURZ[m2 - 1]}`;
}

/**
 * Text einer Zeile in Verlauf und „Zuletzt“: oben der Name, darunter (nach dem Tag) die Werte.
 * `name(uebung_id)` liefert den angezeigten Namen der Übung (die versteckte Übung heißt wie ihre Trainingsart).
 * - Grease the Groove: „Push-ups · 8 Sätze · 86 Wdh“, bei zwei Übungen „Push-ups, Squats · 5 Sätze“, ab drei „3 Übungen · 9 Sätze“
 * - Schnelleintrag: „Push-ups“, darunter „50 Wdh“
 * - Workout: „Kettlebell A“, darunter „3 Übungen · 45:00“. Ohne Namen sagen die Übungen, welches Training es war.
 * @returns {{ titel: string, werte: string }}
 */
export function zeilenTeile(e, name) {
  const bloecke = e.bloecke || [];
  if (e.art === "gtg") {
    const xs = bloecke[0]?.uebungen || []; // ab drei Übungen nur ihre Zahl, sonst wird die Zeile zu lang
    return { titel: "Grease the Groove", werte: `${xs.length > 2 ? `${xs.length} Übungen` : xs.map((x) => name(x.uebung_id)).join(", ")} · ${gtgZusammenfassung(e)}` };
  }
  if (e.art === "schnelleintrag") {
    const erste = bloecke[0]?.uebungen?.[0];
    if (!erste) return { titel: "Schnelleintrag ohne Übung", werte: "" };
    return { titel: name(erste.uebung_id), werte: werteText(erste.durchgaenge?.[0]?.werte || {}, !!erste.je_seite) };
  }
  const ids = [...new Set(bloecke.flatMap((b) => (b.uebungen || []).map((x) => x.uebung_id)))];
  const zahl = ids.length ? `${ids.length} ${ids.length === 1 ? "Übung" : "Übungen"}` : "ohne Übungen";
  return { titel: e.name || ids.map(name).join(", ") || "Training", werte: [zahl, e.dauer_s != null && dauerText(e.dauer_s)].filter(Boolean).join(" · ") };
}
