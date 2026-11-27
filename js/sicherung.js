// Export, automatische Kopien und Wiederherstellen (Datenmodell, Abschnitt 13).
// Reine Rechenlogik ohne Firebase, damit die automatischen Tests sie prüfen können.

/** Die Sammlungen, die zum Bestand gehören. Kopien (`sicherungen`) und `meta` gehören nicht dazu. */
export const SAMMLUNGEN = ["trainingsarten", "uebungen", "vorlagen", "eintraege"];

/** So viele automatische Kopien bleiben erhalten (festgelegt 27.11.2026). */
export const KOPIEN_BEHALTEN = 3;

/** Größe eines Teils einer Kopie. Firestore erlaubt 1 MB je Dokument, mit Abstand für die übrigen Felder. */
export const TEIL_MAX_BYTES = 900_000;

export const leererBestand = () => Object.fromEntries(SAMMLUNGEN.map((s) => [s, []]));

/** Einträge nach Tag, innerhalb des Tages nach Startzeit, sonst nach Erstellung (Abschnitt 12, Verlaufsliste). */
export function sortiereEintraege(liste) {
  const schluessel = (e) => [e.datum || "", e.startzeit || e.erstellt_am || "", e.id || ""];
  return [...liste].sort((a, b) => {
    const x = schluessel(a), y = schluessel(b);
    for (let i = 0; i < x.length; i++) {
      if (x[i] < y[i]) return -1;
      if (x[i] > y[i]) return 1;
    }
    return 0;
  });
}

const nachErstellung = (liste) =>
  [...liste].sort((a, b) => (a.erstellt_am || "").localeCompare(b.erstellt_am || "") || (a.id || "").localeCompare(b.id || ""));

/** Baut den Inhalt einer Exportdatei oder einer automatischen Kopie. */
export function baueSicherung({ konto, schemaVersion, bestand, zeitpunkt, anlass }) {
  const daten = { schema_version: schemaVersion, exportiert_am: zeitpunkt, konto: konto || null };
  if (anlass) daten.anlass = anlass;
  daten.trainingsarten = nachErstellung(bestand.trainingsarten || []);
  daten.uebungen = nachErstellung(bestand.uebungen || []);
  daten.vorlagen = nachErstellung(bestand.vorlagen || []);
  daten.eintraege = sortiereEintraege(bestand.eintraege || []);
  return daten;
}

/** Dateiname für den Export, in Ortszeit: fitnesstagebuch-2026-11-27-1430.json */
export function exportDateiname(d) {
  const p = (n) => String(n).padStart(2, "0");
  return `fitnesstagebuch-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.json`;
}

/**
 * Liest eine Exportdatei oder Kopie und prüft sie.
 * Wirft einen Fehler mit verständlicher Meldung, wenn etwas nicht stimmt.
 */
export function liesSicherung(text) {
  let d;
  try {
    d = JSON.parse(text);
  } catch (_) {
    throw new Error("Die Datei ist keine lesbare Sicherung (kein gültiges JSON).");
  }
  if (!d || typeof d !== "object" || Array.isArray(d)) throw new Error("Die Datei ist keine Sicherung des Fitness-Tagebuchs.");
  if (!Number.isInteger(d.schema_version) || d.schema_version < 1)
    throw new Error("In der Datei fehlt die Schemaversion. Sie stammt vermutlich nicht aus dieser App.");
  const bestand = {};
  for (const s of SAMMLUNGEN) {
    const liste = d[s];
    if (!Array.isArray(liste)) throw new Error(`In der Datei fehlt der Teil „${s}“.`);
    const ids = new Set();
    for (const doc of liste) {
      if (!doc || typeof doc !== "object" || typeof doc.id !== "string" || !doc.id)
        throw new Error(`Im Teil „${s}“ steht ein Dokument ohne ID.`);
      if (ids.has(doc.id)) throw new Error(`Im Teil „${s}“ kommt die ID ${doc.id} doppelt vor.`);
      ids.add(doc.id);
    }
    bestand[s] = liste;
  }
  return {
    schemaVersion: d.schema_version,
    zeitpunkt: typeof d.exportiert_am === "string" ? d.exportiert_am : null,
    konto: typeof d.konto === "string" ? d.konto : null,
    anlass: typeof d.anlass === "string" ? d.anlass : null,
    bestand,
  };
}

/** Tag des neuesten Eintrags („2026-11-27“) oder null. Zeigt in der Vorschau, ob eine Sicherung alt ist. */
export function neuesterTag(bestand) {
  let max = null;
  for (const e of bestand.eintraege || []) if (e.datum && (max === null || e.datum > max)) max = e.datum;
  return max;
}

/** Zahlen für die Vorschau. Versteckte Übungen eigenständiger Trainingsarten zählen als Übung mit. */
export function zaehle(bestand) {
  return Object.fromEntries(SAMMLUNGEN.map((s) => [s, (bestand[s] || []).length]));
}

/**
 * Plant das Ersetzen des Bestands: alles aus `neu` schreiben, was in `aktuell` fehlt, löschen.
 * Zuerst schreiben, dann löschen. Bricht der Vorgang ab, ergibt ein erneuter Lauf dasselbe Ergebnis.
 */
export function planeErsetzen(aktuell, neu) {
  const plan = {};
  for (const s of SAMMLUNGEN) {
    const behalten = new Set((neu[s] || []).map((d) => d.id));
    plan[s] = {
      schreiben: neu[s] || [],
      loeschen: (aktuell[s] || []).map((d) => d.id).filter((id) => !behalten.has(id)),
    };
  }
  return plan;
}

const utf8Laenge = (zeichen) => {
  const c = zeichen.codePointAt(0);
  return c < 0x80 ? 1 : c < 0x800 ? 2 : c < 0x10000 ? 3 : 4;
};

/** Teilt einen Text in Stücke von höchstens `maxBytes` (UTF-8), ohne ein Zeichen zu zerschneiden. */
export function teileAuf(text, maxBytes = TEIL_MAX_BYTES) {
  if (maxBytes < 4) throw new Error("maxBytes zu klein");
  const teile = [];
  let aktuell = "", bytes = 0;
  for (const z of text) {
    const n = utf8Laenge(z);
    if (bytes + n > maxBytes) {
      teile.push(aktuell);
      aktuell = "";
      bytes = 0;
    }
    aktuell += z;
    bytes += n;
  }
  if (aktuell || teile.length === 0) teile.push(aktuell);
  return teile;
}

/** Setzt die Teile einer Kopie wieder zusammen. Erwartet Objekte mit `nr` und `text`. */
export function setzeZusammen(teile, erwarteteAnzahl) {
  if (erwarteteAnzahl !== undefined && teile.length !== erwarteteAnzahl)
    throw new Error(`Die Kopie ist unvollständig (${teile.length} von ${erwarteteAnzahl} Teilen).`);
  return [...teile].sort((a, b) => a.nr - b.nr).map((t) => t.text).join("");
}

/** IDs der Kopien, die über die erlaubte Zahl hinausgehen (die ältesten). */
export function ueberzaehligeKopien(koepfe, behalten = KOPIEN_BEHALTEN) {
  return [...koepfe]
    .sort((a, b) => (b.erstellt_am || "").localeCompare(a.erstellt_am || ""))
    .slice(behalten)
    .map((k) => k.id);
}
