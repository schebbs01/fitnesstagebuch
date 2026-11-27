// Schemaversion und Umstellungen (Datenmodell, Abschnitt 13).
// Reine Rechenlogik ohne Firebase, damit die automatischen Tests sie prüfen können.

/** Schemaversion, die diese App-Fassung schreibt und versteht. */
export const SCHEMA_VERSION = 1;

/**
 * Umstellungen von einer Version auf die nächste.
 * Schlüssel: Zielversion. Wert: Funktion, die einen Bestand der Vorversion
 * in einen Bestand der Zielversion umbaut. Sie darf den übergebenen Bestand
 * nicht verändern, sondern gibt einen neuen zurück.
 */
export const UMSTELLUNGEN = {};

/**
 * Vergleicht die Schemaversion in der Cloud mit der App.
 * @returns {"neu"|"gleich"|"umstellen"|"zu_neu"|"ungueltig"}
 */
export function vergleicheVersion(cloud, app = SCHEMA_VERSION) {
  if (cloud === null || cloud === undefined) return "neu";
  if (!Number.isInteger(cloud) || cloud < 1) return "ungueltig";
  if (cloud === app) return "gleich";
  return cloud < app ? "umstellen" : "zu_neu";
}

/**
 * Hebt einen Bestand Schritt für Schritt von Version `von` auf Version `nach`.
 * Der übergebene Bestand bleibt unverändert.
 */
export function hebeAn(bestand, von, nach = SCHEMA_VERSION, umstellungen = UMSTELLUNGEN) {
  if (von > nach) throw new Error(`Daten mit Schemaversion ${von} sind neuer als diese App (${nach}).`);
  let b = structuredClone(bestand);
  for (let v = von + 1; v <= nach; v++) {
    const schritt = umstellungen[v];
    if (typeof schritt !== "function") throw new Error(`Umstellung auf Schemaversion ${v} fehlt.`);
    b = schritt(b);
  }
  return b;
}
