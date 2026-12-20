// Neustart nach Verlust des Datenbankzugangs (Etappe B, Fassung 0.5.1).
//
// Ursache (Firebase 10.12.2, Quellcode geprüft): Firestore hört selbst auf das Ereignis „pagehide“.
// In Safari-artigen Browsern (Kennung enthält „Safari“, aber nicht „Chrome“, und „Mobile/15…“, also jedes
// iPhone) legt es dabei seinen Zugang dauerhaft still. Jede spätere Abfrage wirft dann
// „The client has already been terminated.“, angefangene Vorgänge bleiben für immer hängen.
// Nur ein frischer Start der Seite hilft. Dieses Modul enthält die reinen Regeln dafür, ohne Firebase.

/** Zwei automatische Neustarts kurz hintereinander helfen nicht: dann eine Meldung statt Endlosschleife. */
export const NEUSTART_SPERRE_MS = 20 * 1000;
/** Ein beiseitegelegter Zustand gilt nur für einen Neustart gleich danach. */
export const ZUSTAND_MAX_ALTER_MS = 10 * 60 * 1000;

/** Ist das der Fehler eines stillgelegten Firestore-Zugangs? */
export function istBeendet(e) {
  return !!e && e.code === "failed-precondition" && /already been terminated/i.test(e.message || "");
}

/** Darf die App sich jetzt selbst neu starten? `zuletztMs`: Zeitpunkt des letzten automatischen Neustarts. */
export function darfNeuStarten(zuletztMs, jetztMs) {
  const z = Number(zuletztMs);
  return !z || jetztMs < z || jetztMs - z >= NEUSTART_SPERRE_MS;
}

/** Zähler für den Reiter „Sicherung“: Anzahl und letzter Zeitpunkt. */
export function zaehleNeustart(alt, zeitIso) {
  const anzahl = (alt && Number.isInteger(alt.anzahl) ? alt.anzahl : 0) + 1;
  return { anzahl, zuletzt: zeitIso };
}

/** Packt den Zustand für den Neustart ein. `zustand` muss sich als JSON speichern lassen. */
export function packeZustand({ uid, zeitMs, zustand }) {
  return JSON.stringify({ uid, zeit: zeitMs, zustand });
}

/**
 * Packt den Zustand nach dem Neustart wieder aus. Gibt null zurück, wenn er fehlt, kaputt ist,
 * zu einem anderen Konto gehört oder zu alt ist. Danach passt er ihn an die neue Lage an:
 * Ein Wiederherstellen, das mitten im Ersetzen war, steht auf „Erneut versuchen“ statt auf „läuft“,
 * und die Liste der Kopien wird neu geladen.
 */
export function entpackeZustand(text, { uid, jetztMs }) {
  if (!text || !uid) return null;
  let p;
  try { p = JSON.parse(text); } catch (_) { return null; }
  if (!p || p.uid !== uid || typeof p.zeit !== "number" || !p.zustand) return null;
  if (jetztMs - p.zeit > ZUSTAND_MAX_ALTER_MS || jetztMs < p.zeit) return null;
  const z = p.zustand;
  if (z.wh) {
    if (z.wh.phase === "laeuft") {
      z.wh.phase = "fehler";
      z.wh.fehler = "Die App wurde neu gestartet, während der Bestand ersetzt wurde.";
    }
    if (z.wh.phase === "quelle") z.wh.kopien = null;
    if (z.wh.phase !== "quelle" && !z.wh.quelle) { z.wh.phase = "quelle"; z.wh.kopien = null; }
  }
  if (!Array.isArray(z.nachholen)) z.nachholen = [];
  return z;
}

/** Meldung nach dem Neustart. */
export function neustartMeldung({ dateiFehlt = false } = {}) {
  return dateiFehlt
    ? "Die Verbindung zum Speicher war unterbrochen, die App wurde neu gestartet. Die Datei war zu groß zum Merken: bitte noch einmal wählen."
    : "Die Verbindung zum Speicher war unterbrochen, die App wurde neu gestartet. Es ist nichts verloren.";
}

export const NEUSTART_GESPERRT_MELDUNG =
  "Die Verbindung zum Speicher ist unterbrochen und ein Neustart hat nicht geholfen. Bitte die App ganz schließen und neu öffnen.";
