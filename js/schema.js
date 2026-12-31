// Schemaversion und Umstellungen (Datenmodell, Abschnitt 13).
// Reine Rechenlogik ohne Firebase, damit die automatischen Tests sie prüfen können.

/** Schemaversion, die diese App-Fassung schreibt und versteht. */
export const SCHEMA_VERSION = 5;

/**
 * Umstellungen von einer Version auf die nächste.
 * Schlüssel: Zielversion. Wert: Funktion, die einen Bestand der Vorversion
 * in einen Bestand der Zielversion umbaut. Sie darf den übergebenen Bestand
 * nicht verändern, sondern gibt einen neuen zurück.
 */
export const UMSTELLUNGEN = {
  2: ergaenzeFehlendeFelder,
  // 3: neue Formate mit `rahmen`, `runde` und `teilrunde`. Vorhandene Daten bleiben, wie sie sind. Die neue Nummer
  // verhindert, dass eine ältere App-Fassung Blöcke bearbeitet, die sie nicht kennt.
  3: (bestand) => ({ ...bestand }),
  // 4: `startseite_wert` an der Trainingsart. Bisher zeigte die Kachel immer die Distanz, das bleibt so.
  4: (bestand) => ({ ...bestand, trainingsarten: liste(bestand.trainingsarten).map((t) => mitStandard(t, { startseite_wert: "distanz_m" })) }),
  // 5: Grease the Groove mit mehreren Übungen und `gtg_beendet_am`. Vorhandene Daten bleiben, wie sie sind. Eine ältere
  // App-Fassung würde beim nächsten Satz die weiteren Übungen des Tages verwerfen, das verhindert die neue Nummer.
  5: (bestand) => ({ ...bestand }),
};

// ---------- Umstellung auf Schemaversion 2: fehlende Felder ergänzen ----------
// Ergänzt nur, was fehlt, mit dem Standardwert aus dem Datenmodell. Vorhandene Werte bleiben unangetastet,
// auch `geaendert_am`. Mehrfaches Anwenden ergibt dasselbe (wichtig für „Erneut versuchen“).

const fehlt = (wert) => wert === undefined || wert === null;
const mitStandard = (obj, standard) => {
  const neu = { ...obj };
  for (const [k, v] of Object.entries(standard)) if (fehlt(neu[k])) neu[k] = v;
  return neu;
};
/** `erstellt_am` und `geaendert_am`: Fehlt eins, gilt das andere. Fehlen beide, bleibt es so. */
const mitZeitpunkten = (d) => {
  const neu = { ...d };
  if (fehlt(neu.erstellt_am) && !fehlt(neu.geaendert_am)) neu.erstellt_am = neu.geaendert_am;
  if (fehlt(neu.geaendert_am) && !fehlt(neu.erstellt_am)) neu.geaendert_am = neu.erstellt_am;
  return neu;
};
const liste = (x) => (Array.isArray(x) ? x : []);

function ergaenzeBloecke(bloecke, jeSeiteVon) {
  return liste(bloecke).map((b) => ({
    ...mitStandard(b, { ablauf: "nacheinander" }),
    uebungen: liste(b.uebungen).map((x) => ({
      ...mitStandard(x, { je_seite: jeSeiteVon(x.uebung_id) }),
      durchgaenge: liste(x.durchgaenge).map((d) => mitStandard(d, { werte: {}, aufwaermsatz: false })),
    })),
  }));
}

/** Umstellung 1 → 2. Gibt einen neuen Bestand zurück, der übergebene bleibt unverändert. */
export function ergaenzeFehlendeFelder(bestand) {
  const uebungen = liste(bestand.uebungen).map((u) => mitStandard(mitZeitpunkten(u), { archiviert: false, je_seite: false }));
  const jeSeite = new Map(uebungen.map((u) => [u.id, !!u.je_seite]));
  const jeSeiteVon = (id) => jeSeite.get(id) ?? false;
  return {
    ...bestand,
    trainingsarten: liste(bestand.trainingsarten).map((t) => mitStandard(mitZeitpunkten(t), { eigenstaendig: false, auf_startseite: false })),
    uebungen,
    // Vorlagen gibt es erst ab Etappe C; ihre Zeilen sind anders gebaut als Einträge, daher nur die Kopfdaten.
    vorlagen: liste(bestand.vorlagen).map((v) => mitStandard(mitZeitpunkten(v), { archiviert: false })),
    eintraege: liste(bestand.eintraege).map((e) => ({ ...mitZeitpunkten(e), bloecke: ergaenzeBloecke(e.bloecke, jeSeiteVon) })),
  };
}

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
