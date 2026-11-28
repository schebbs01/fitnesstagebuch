// Trainingsarten und Übungen (Datenmodell, Abschnitte 5 bis 7).
// Reine Rechenlogik ohne Firebase und ohne Seite, damit die automatischen Tests sie prüfen können.
// Änderungen kommen als Liste von Schreibvorgängen zurück: [{ sammlung, daten }].
// Die App schreibt eine Liste immer in einem Paket, damit zusammengehörige Dokumente
// (Trainingsart und versteckte Übung) nie halb geändert in der Cloud stehen.

/** Messgrößen in der festen Reihenfolge (Abschnitt 5). */
export const MESSGROESSEN = ["gewicht_kg", "wiederholungen", "distanz_m", "dauer_s"];
export const MESSGROESSE_NAME = { gewicht_kg: "Gewicht", wiederholungen: "Wiederholungen", distanz_m: "Distanz", dauer_s: "Dauer" };

/** Bringt Messgrößen in die feste Reihenfolge, ohne Doppelte und Unbekannte. */
export const ordneMessgroessen = (liste) => MESSGROESSEN.filter((k) => (liste || []).includes(k));

/** „Gewicht, Wiederholungen“ */
export const messgroessenText = (liste) => ordneMessgroessen(liste).map((k) => MESSGROESSE_NAME[k]).join(", ");

/** Vergleichsform eines Namens: Kleinbuchstaben, nur Buchstaben und Ziffern („Push-up“ = „pushup“). */
export const vergleichsName = (s) => String(s || "").toLocaleLowerCase("de-DE").replace(/ß/g, "ss").replace(/[^\p{L}\p{N}]/gu, "");

export const nachName = (a, b) => a.name.localeCompare(b.name, "de-DE", { sensitivity: "base" });

/**
 * Die versteckte Übung einer eigenständigen Trainingsart, sonst null.
 * Erkannt über `eigenstaendig` = ja und ihre einzige Übung, nicht über den Namen (Abschnitt 6).
 */
export function versteckteUebung(trainingsart, uebungen) {
  if (!trainingsart || !trainingsart.eigenstaendig) return null;
  const eigene = uebungen.filter((u) => u.trainingsart_id === trainingsart.id);
  return eigene.length === 1 ? eigene[0] : null;
}

/** Ist diese Übung die versteckte Übung ihrer Trainingsart? */
export function istVersteckt(uebung, bestand) {
  const ta = bestand.trainingsarten.find((t) => t.id === uebung.trainingsart_id);
  return versteckteUebung(ta, bestand.uebungen)?.id === uebung.id;
}

/** Übungen, die in der Übungsliste erscheinen: ohne versteckte Übungen. */
export const sichtbareUebungen = (bestand) => bestand.uebungen.filter((u) => !istVersteckt(u, bestand));

/**
 * Vorhandene Übungen mit ähnlichem Namen (Abschnitt 7, Namensvorschläge).
 * Ähnlich heißt: gleiche Vergleichsform, oder eine enthält die andere (ab 4 Zeichen).
 * Versteckte Übungen zählen mit, unter dem Namen ihrer Trainingsart.
 */
export function aehnlicheNamen(name, eintraege, ausserId = null) {
  const n = vergleichsName(name);
  if (!n) return [];
  return eintraege.filter((x) => {
    if (x.id === ausserId) return false;
    const m = vergleichsName(x.name);
    if (!m) return false;
    if (m === n) return true;
    return Math.min(m.length, n.length) >= 4 && (m.includes(n) || n.includes(m));
  });
}

/**
 * Voreingestellte Trainingsart beim Anlegen einer Übung: die der zuletzt angelegten Übung (Abschnitt 7).
 * Versteckte Übungen zählen nicht, sonst stünde nach dem Anlegen von „Laufen“ Laufen vorne
 * und die nächste Übung löste ungewollt die Rückfrage zur zweiten Übung aus.
 */
export function voreingestellteTrainingsart(bestand) {
  const sichtbar = sichtbareUebungen(bestand).filter((u) => bestand.trainingsarten.some((t) => t.id === u.trainingsart_id));
  if (!sichtbar.length) return null;
  const letzte = sichtbar.reduce((a, b) => (String(b.erstellt_am) > String(a.erstellt_am) ? b : a));
  return letzte.trainingsart_id;
}

/** Wie viele Einträge verwenden diese Übung? */
export function anzahlEintraegeMit(uebungId, eintraege) {
  return eintraege.filter((e) => (e.bloecke || []).some((b) => (b.uebungen || []).some((x) => x.uebung_id === uebungId))).length;
}

/** Hat die Trainingsart eine Distanz, sodass der Schalter „auf der Startseite“ Sinn ergibt? */
export function hatDistanz(trainingsartId, uebungen) {
  return uebungen.some((u) => u.trainingsart_id === trainingsartId && (u.messgroessen || []).includes("distanz_m"));
}

/** Schreibvorgänge, die `auf_startseite` bei allen anderen Trainingsarten entfernen (höchstens eine, Abschnitt 6). */
function startseiteBeiAnderenAus(bestand, ausserId, zeit) {
  return bestand.trainingsarten
    .filter((t) => t.id !== ausserId && t.auf_startseite)
    .map((t) => ({ sammlung: "trainingsarten", daten: { ...t, auf_startseite: false, geaendert_am: zeit } }));
}

function pruefeName(name) {
  const n = String(name || "").trim();
  if (!n) throw new Error("Bitte einen Namen eingeben.");
  return n;
}
function pruefeMessgroessen(liste) {
  const m = ordneMessgroessen(liste);
  if (!m.length) throw new Error("Bitte mindestens eine Messgröße wählen.");
  return m;
}

const neueUebungDaten = ({ id, name, trainingsart_id, messgroessen, je_seite, zeit }) => ({
  id, name, trainingsart_id, messgroessen, je_seite: !!je_seite, archiviert: false, erstellt_am: zeit, geaendert_am: zeit,
});

/**
 * Neue Trainingsart. Eigenständig: dazu die versteckte Übung mit demselben Namen und den Messgrößen.
 * @returns {{ schreiben: Array, trainingsart: object }}
 */
export function planeNeueTrainingsart({ name, eigenstaendig = false, messgroessen = [], auf_startseite = false }, bestand, { zeit, neueId }) {
  const n = pruefeName(name);
  // Startseite nur mit Distanz. Eine neue, nicht eigenständige Trainingsart hat noch keine Übung, also keine Distanz.
  const distanz = !!eigenstaendig && ordneMessgroessen(messgroessen).includes("distanz_m");
  const ta = { id: neueId(), name: n, eigenstaendig: !!eigenstaendig, auf_startseite: !!auf_startseite && distanz, erstellt_am: zeit, geaendert_am: zeit };
  const schreiben = [{ sammlung: "trainingsarten", daten: ta }];
  if (ta.eigenstaendig) {
    schreiben.push({ sammlung: "uebungen", daten: neueUebungDaten({ id: neueId(), name: n, trainingsart_id: ta.id, messgroessen: pruefeMessgroessen(messgroessen), je_seite: false, zeit }) });
  }
  if (ta.auf_startseite) schreiben.push(...startseiteBeiAnderenAus(bestand, ta.id, zeit));
  return { schreiben, trainingsart: ta };
}

/**
 * Trainingsart ändern. Umbenennen einer eigenständigen Trainingsart benennt die versteckte Übung mit um,
 * ihre Messgrößen liegen an der versteckten Übung (Abschnitt 6).
 */
export function planeTrainingsartAendern(id, { name, messgroessen, auf_startseite }, bestand, { zeit }) {
  const alt = bestand.trainingsarten.find((t) => t.id === id);
  if (!alt) throw new Error("Trainingsart nicht gefunden.");
  const n = pruefeName(name);
  const versteckt = versteckteUebung(alt, bestand.uebungen);
  const m = versteckt ? (messgroessen === undefined ? versteckt.messgroessen : pruefeMessgroessen(messgroessen)) : null;
  const distanz = versteckt ? m.includes("distanz_m") : hatDistanz(id, bestand.uebungen);
  const ta = { ...alt, name: n, auf_startseite: !!auf_startseite && distanz, geaendert_am: zeit };
  const schreiben = [{ sammlung: "trainingsarten", daten: ta }];
  if (versteckt) schreiben.push({ sammlung: "uebungen", daten: { ...versteckt, name: n, messgroessen: m, geaendert_am: zeit } });
  if (ta.auf_startseite) schreiben.push(...startseiteBeiAnderenAus(bestand, id, zeit));
  return { schreiben, trainingsart: ta };
}

/**
 * Braucht die Zuordnung zu dieser Trainingsart die Rückfrage „zweite Übung“?
 * Ja, wenn die Trainingsart eigenständig ist und die Übung nicht schon ihre versteckte Übung ist.
 * @returns die bisherige (versteckte) Übung oder null
 */
export function zweiteUebungFuer(trainingsartId, bestand, uebungId = null) {
  const ta = bestand.trainingsarten.find((t) => t.id === trainingsartId);
  const versteckt = versteckteUebung(ta, bestand.uebungen);
  return versteckt && versteckt.id !== uebungId ? versteckt : null;
}

/** Schreibvorgänge für den Wechsel zur zweiten Übung: `eigenstaendig` = nein, bisherige Übung ggf. umbenennen. Kein Weg zurück. */
function wechselZurZweitenUebung(trainingsartId, bestand, neuerNameBisherige, zeit) {
  const ta = bestand.trainingsarten.find((t) => t.id === trainingsartId);
  const bisherige = versteckteUebung(ta, bestand.uebungen);
  const schreiben = [{ sammlung: "trainingsarten", daten: { ...ta, eigenstaendig: false, geaendert_am: zeit } }];
  const neu = String(neuerNameBisherige ?? "").trim();
  if (bisherige && neu && neu !== bisherige.name) {
    schreiben.push({ sammlung: "uebungen", daten: { ...bisherige, name: neu, geaendert_am: zeit } });
  }
  return schreiben;
}

/**
 * Neue Übung.
 * - `trainingsart_id` = "eigen": eine neue eigenständige Trainingsart mit dem Namen der Übung entsteht,
 *   die Übung wird ihre versteckte Übung.
 * - Ist die gewählte Trainingsart eigenständig, muss `zweiteUebung` gesetzt sein ({ nameBisherige }),
 *   nachdem die Rückfrage bestätigt wurde. Sonst Fehler.
 * @returns {{ schreiben: Array, uebung: object, trainingsart: object|null }}
 */
export function planeNeueUebung({ name, trainingsart_id, messgroessen, je_seite = false, zweiteUebung = null }, bestand, { zeit, neueId }) {
  const n = pruefeName(name);
  const m = pruefeMessgroessen(messgroessen);
  if (trainingsart_id === "eigen") {
    const ta = { id: neueId(), name: n, eigenstaendig: true, auf_startseite: false, erstellt_am: zeit, geaendert_am: zeit };
    const u = neueUebungDaten({ id: neueId(), name: n, trainingsart_id: ta.id, messgroessen: m, je_seite, zeit });
    return { schreiben: [{ sammlung: "trainingsarten", daten: ta }, { sammlung: "uebungen", daten: u }], uebung: u, trainingsart: ta };
  }
  if (!bestand.trainingsarten.some((t) => t.id === trainingsart_id)) throw new Error("Bitte eine Trainingsart wählen.");
  const schreiben = [];
  if (zweiteUebungFuer(trainingsart_id, bestand)) {
    if (!zweiteUebung) throw new Error("Rückfrage zur zweiten Übung fehlt.");
    schreiben.push(...wechselZurZweitenUebung(trainingsart_id, bestand, zweiteUebung.nameBisherige, zeit));
  }
  const u = neueUebungDaten({ id: neueId(), name: n, trainingsart_id, messgroessen: m, je_seite, zeit });
  schreiben.push({ sammlung: "uebungen", daten: u });
  return { schreiben, uebung: u, trainingsart: null };
}

/**
 * Übung ändern: Name, Trainingsart, Messgrößen, „je Seite“.
 * „Je Seite“ ist nur änderbar, solange die Übung keine Einträge hat (Etappe A; mit Einträgen kommt die Rückfrage in Etappe D).
 * Wechsel in eine eigenständige Trainingsart braucht wie beim Anlegen `zweiteUebung`.
 */
export function planeUebungAendern(id, { name, trainingsart_id, messgroessen, je_seite, zweiteUebung = null }, bestand, { zeit }) {
  const alt = bestand.uebungen.find((u) => u.id === id);
  if (!alt) throw new Error("Übung nicht gefunden.");
  const n = pruefeName(name);
  const m = pruefeMessgroessen(messgroessen);
  const ziel = trainingsart_id ?? alt.trainingsart_id;
  if (!bestand.trainingsarten.some((t) => t.id === ziel)) throw new Error("Bitte eine Trainingsart wählen.");
  const neuJeSeite = je_seite === undefined ? alt.je_seite : !!je_seite;
  if (neuJeSeite !== !!alt.je_seite && anzahlEintraegeMit(id, bestand.eintraege) > 0) {
    throw new Error("„Je Seite“ lässt sich bei Übungen mit Einträgen erst ab Etappe D ändern.");
  }
  const schreiben = [];
  if (ziel !== alt.trainingsart_id && zweiteUebungFuer(ziel, bestand, id)) {
    if (!zweiteUebung) throw new Error("Rückfrage zur zweiten Übung fehlt.");
    schreiben.push(...wechselZurZweitenUebung(ziel, bestand, zweiteUebung.nameBisherige, zeit));
  }
  const u = { ...alt, name: n, trainingsart_id: ziel, messgroessen: m, je_seite: neuJeSeite, geaendert_am: zeit };
  schreiben.push({ sammlung: "uebungen", daten: u });
  // Hat die bisherige Trainingsart danach keine Distanz mehr, verliert sie den Startseiten-Schalter.
  const altTa = bestand.trainingsarten.find((t) => t.id === alt.trainingsart_id);
  const danach = bestand.uebungen.map((x) => (x.id === id ? u : x));
  if (altTa?.auf_startseite && !hatDistanz(altTa.id, danach)) {
    const schonDa = schreiben.find((s) => s.sammlung === "trainingsarten" && s.daten.id === altTa.id);
    if (schonDa) schonDa.daten.auf_startseite = false;
    else schreiben.unshift({ sammlung: "trainingsarten", daten: { ...altTa, auf_startseite: false, geaendert_am: zeit } });
  }
  return { schreiben, uebung: u };
}

// ---------- Löschen (vorgezogen in Etappe A, nur ohne Verweise) ----------
// Mit Verweisen wird laut Datenmodell archiviert. Das kommt mit Etappe D; bis dahin bleibt die Übung stehen.

/** Wie viele Vorlagen verwenden diese Übung? */
export function anzahlVorlagenMit(uebungId, vorlagen) {
  return (vorlagen || []).filter((v) => (v.bloecke || []).some((b) => (b.uebungen || []).some((x) => x.uebung_id === uebungId))).length;
}

/** Warum eine Übung nicht gelöscht werden kann, oder null. */
export function loeschHindernisUebung(uebungId, bestand, wer = "die Übung") {
  const e = anzahlEintraegeMit(uebungId, bestand.eintraege);
  const v = anzahlVorlagenMit(uebungId, bestand.vorlagen);
  if (!e && !v) return null;
  const teile = [];
  if (e) teile.push(`${e} ${e === 1 ? "Eintrag" : "Einträgen"}`);
  if (v) teile.push(`${v} ${v === 1 ? "Vorlage" : "Vorlagen"}`);
  return `Löschen geht nicht, weil ${wer} schon in ${teile.join(" und ")} steckt. Ab Etappe D lässt sie sich archivieren: Sie verschwindet aus den Listen, die Einträge bleiben.`;
}

/** Warum eine Trainingsart nicht gelöscht werden kann, oder null. */
export function loeschHindernisTrainingsart(trainingsartId, bestand) {
  const ta = bestand.trainingsarten.find((t) => t.id === trainingsartId);
  const versteckt = versteckteUebung(ta, bestand.uebungen);
  if (versteckt) return loeschHindernisUebung(versteckt.id, bestand, "die Trainingsart");
  const n = bestand.uebungen.filter((u) => u.trainingsart_id === trainingsartId).length;
  return n ? `Löschen geht erst, wenn die Trainingsart keine Übungen mehr hat. Verschiebe oder lösche vorher ${n === 1 ? "ihre Übung" : `ihre ${n} Übungen`}.` : null;
}

/** Übung löschen. Verliert ihre Trainingsart dadurch die Distanz, verliert sie den Startseiten-Schalter. */
export function planeUebungLoeschen(id, bestand, { zeit }) {
  const u = bestand.uebungen.find((x) => x.id === id);
  if (!u) throw new Error("Übung nicht gefunden.");
  if (istVersteckt(u, bestand)) throw new Error("Diese Übung gehört zu einer eigenständigen Trainingsart und wird mit ihr gelöscht.");
  const hindernis = loeschHindernisUebung(id, bestand);
  if (hindernis) throw new Error(hindernis);
  const schreiben = [{ sammlung: "uebungen", id, loeschen: true }];
  const ta = bestand.trainingsarten.find((t) => t.id === u.trainingsart_id);
  if (ta?.auf_startseite && !hatDistanz(ta.id, bestand.uebungen.filter((x) => x.id !== id))) {
    schreiben.push({ sammlung: "trainingsarten", daten: { ...ta, auf_startseite: false, geaendert_am: zeit } });
  }
  return { schreiben, uebung: u };
}

/** Trainingsart löschen: nur ohne Übungen; eine eigenständige samt ihrer versteckten Übung, wenn diese unbenutzt ist. */
export function planeTrainingsartLoeschen(id, bestand) {
  const ta = bestand.trainingsarten.find((t) => t.id === id);
  if (!ta) throw new Error("Trainingsart nicht gefunden.");
  const hindernis = loeschHindernisTrainingsart(id, bestand);
  if (hindernis) throw new Error(hindernis);
  const schreiben = [{ sammlung: "trainingsarten", id, loeschen: true }];
  const versteckt = versteckteUebung(ta, bestand.uebungen);
  if (versteckt) schreiben.push({ sammlung: "uebungen", id: versteckt.id, loeschen: true });
  return { schreiben, trainingsart: ta };
}
