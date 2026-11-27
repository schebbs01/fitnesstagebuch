// Texte und Regeln für die Anzeige. Reine Logik ohne Firebase und ohne Seite, damit sie testbar ist.

const STUNDE = 3600 * 1000;

/**
 * Sicherungszeile auf der Startseite (Datenmodell, Abschnitt 13).
 * Unauffällig „Alles gesichert“. Deutlich erst, wenn Änderungen länger als 24 Stunden offen sind,
 * oder wenn der Speicher nicht dauerhaft ist und gleichzeitig etwas ungesichert ist.
 * @returns {{ text: string, stufe: "ok"|"offen"|"warnung" }}
 */
export function sicherungsStand({ offeneEintraege = 0, offeneSonstige = 0, offen = false, online = true, offenSeit = null, dauerhaft = true, jetzt = Date.now() }) {
  const n = offeneEintraege + offeneSonstige;
  if (!offen && n === 0) return { text: "Alles gesichert", stufe: "ok" };
  let text;
  if (n === 0) text = "Änderungen noch nicht gesichert";
  else if (offeneSonstige === 0) text = `${n} ${n === 1 ? "Eintrag" : "Einträge"} noch nicht gesichert`;
  else text = `${n} ${n === 1 ? "Änderung" : "Änderungen"} noch nicht gesichert`;
  if (!online) text += " · kein Netz";
  let stufe = "offen";
  if (offenSeit !== null && jetzt - offenSeit > 24 * STUNDE) {
    stufe = "warnung";
    text += " · seit über 24 Stunden";
  }
  if (!dauerhaft) {
    stufe = "warnung";
    text += " · Speicher nicht dauerhaft";
  }
  return { text, stufe };
}

/** „Freitag, 27. November“ */
export const datumLang = (d) => d.toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long" });

/** „27.11.2026, 14:30“ */
export const zeitpunktKurz = (iso) =>
  iso ? new Date(iso).toLocaleString("de-DE", { dateStyle: "medium", timeStyle: "short" }) : "–";

/** Kalendertag in Ortszeit als Text, z. B. „2026-11-27“ (Datenmodell, Abschnitt 4). */
export function kalendertag(d = new Date()) {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
