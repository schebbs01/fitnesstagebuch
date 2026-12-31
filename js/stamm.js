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

/** Hat die Trainingsart Übungen und sind alle archiviert? Dann fehlt sie in den Auswahllisten (Abschnitt 6). */
export function istAusgeblendet(trainingsartId, uebungen) {
  const eigene = uebungen.filter((u) => u.trainingsart_id === trainingsartId);
  return eigene.length > 0 && eigene.every((u) => u.archiviert);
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
  const sichtbar = sichtbareUebungen(bestand).filter((u) => bestand.trainingsarten.some((t) => t.id === u.trainingsart_id) && !istAusgeblendet(u.trainingsart_id, bestand.uebungen));
  if (!sichtbar.length) return null;
  const letzte = sichtbar.reduce((a, b) => (String(b.erstellt_am) > String(a.erstellt_am) ? b : a));
  return letzte.trainingsart_id;
}

/** Wie viele Einträge verwenden diese Übung? */
export function anzahlEintraegeMit(uebungId, eintraege) {
  return eintraege.filter((e) => (e.bloecke || []).some((b) => (b.uebungen || []).some((x) => x.uebung_id === uebungId))).length;
}

/** Was die Kachel einer Trainingsart auf der Startseite zeigen kann (Abschnitt 6), in dieser Reihenfolge angeboten. */
export const STARTSEITE_WERTE = ["distanz_m", "dauer_s", "eintraege"];
export const STARTSEITE_NAME = { distanz_m: "Distanz", dauer_s: "Dauer", eintraege: "Einträge" };

/** Mögliche Kachelwerte: Distanz und Dauer nur, wenn eine Übung sie erfasst, Einträge ab der ersten Übung. */
export function startseiteWerte(trainingsartId, uebungen) {
  const eigene = uebungen.filter((u) => u.trainingsart_id === trainingsartId);
  return STARTSEITE_WERTE.filter((w) => eigene.some((u) => w === "eintraege" || (u.messgroessen || []).includes(w)));
}
/** Kann die Trainingsart ihren gewählten Kachelwert (noch) zeigen? Ältere Daten ohne Angabe: Distanz. */
const kachelMoeglich = (ta, uebungen) => startseiteWerte(ta.id, uebungen).includes(ta.startseite_wert || "distanz_m");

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
export function planeNeueTrainingsart({ name, eigenstaendig = false, messgroessen = [], auf_startseite = false, startseite_wert = "distanz_m" }, bestand, { zeit, neueId }) {
  const n = pruefeName(name);
  // Eine neue, nicht eigenständige Trainingsart hat noch keine Übung, also nichts für die Startseite.
  const id = neueId();
  const moeglich = !!eigenstaendig && startseiteWerte(id, [{ trainingsart_id: id, messgroessen }]).includes(startseite_wert);
  const ta = { id, name: n, eigenstaendig: !!eigenstaendig, auf_startseite: !!auf_startseite && moeglich, startseite_wert, erstellt_am: zeit, geaendert_am: zeit };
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
export function planeTrainingsartAendern(id, { name, messgroessen, auf_startseite, startseite_wert }, bestand, { zeit }) {
  const alt = bestand.trainingsarten.find((t) => t.id === id);
  if (!alt) throw new Error("Trainingsart nicht gefunden.");
  const n = pruefeName(name);
  const versteckt = versteckteUebung(alt, bestand.uebungen);
  const m = versteckt ? (messgroessen === undefined ? versteckt.messgroessen : pruefeMessgroessen(messgroessen)) : null;
  const wert = startseite_wert || alt.startseite_wert || "distanz_m";
  const moeglich = kachelMoeglich({ id, startseite_wert: wert }, versteckt ? [{ ...versteckt, messgroessen: m }] : bestand.uebungen);
  const ta = { ...alt, name: n, auf_startseite: !!auf_startseite && moeglich, startseite_wert: wert, geaendert_am: zeit };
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

/** Eintrag mit neuem „je Seite“ in allen Übungen im Block, die auf diese Übung verweisen. Werte bleiben, wie sie sind. */
export function mitJeSeite(eintrag, uebungId, jeSeite) {
  return { ...eintrag, bloecke: (eintrag.bloecke || []).map((b) => ({ ...b,
    uebungen: (b.uebungen || []).map((x) => (x.uebung_id === uebungId ? { ...x, je_seite: !!jeSeite } : x)) })) };
}

/** Einträge, die diese Übung mit einem anderen „je Seite“ gespeichert haben. Nur für sie braucht es die Rückfrage. */
export const eintraegeMitAnderemJeSeite = (uebungId, jeSeite, eintraege) =>
  eintraege.filter((e) => (e.bloecke || []).some((b) => (b.uebungen || []).some((x) => x.uebung_id === uebungId && !!x.je_seite !== !!jeSeite)));

/**
 * Übung ändern: Name, Trainingsart, Messgrößen, „je Seite“.
 * Ändert sich „je Seite“ und gibt es Einträge mit dem alten Wert, muss `bisherige` gesetzt sein (Abschnitt 7):
 * false = nur neue Einträge, true = auch die bisherigen. Bei true legt die App vorher eine Kopie an.
 * Wechsel in eine eigenständige Trainingsart braucht wie beim Anlegen `zweiteUebung`.
 */
export function planeUebungAendern(id, { name, trainingsart_id, messgroessen, je_seite, bisherige = null, zweiteUebung = null }, bestand, { zeit }) {
  const alt = bestand.uebungen.find((u) => u.id === id);
  if (!alt) throw new Error("Übung nicht gefunden.");
  const n = pruefeName(name);
  const m = pruefeMessgroessen(messgroessen);
  const ziel = trainingsart_id ?? alt.trainingsart_id;
  if (!bestand.trainingsarten.some((t) => t.id === ziel)) throw new Error("Bitte eine Trainingsart wählen.");
  const neuJeSeite = je_seite === undefined ? alt.je_seite : !!je_seite;
  const andere = neuJeSeite !== !!alt.je_seite ? eintraegeMitAnderemJeSeite(id, neuJeSeite, bestand.eintraege) : [];
  if (andere.length && bisherige == null) throw new Error("Bitte wählen, ob „Einseitige Übung“ auch für die bisherigen Einträge gilt.");
  const schreiben = [];
  if (ziel !== alt.trainingsart_id && zweiteUebungFuer(ziel, bestand, id)) {
    if (!zweiteUebung) throw new Error("Rückfrage zur zweiten Übung fehlt.");
    schreiben.push(...wechselZurZweitenUebung(ziel, bestand, zweiteUebung.nameBisherige, zeit));
  }
  const u = { ...alt, name: n, trainingsart_id: ziel, messgroessen: m, je_seite: neuJeSeite, geaendert_am: zeit };
  schreiben.push({ sammlung: "uebungen", daten: u });
  if (bisherige) for (const e of andere) schreiben.push({ sammlung: "eintraege", daten: { ...mitJeSeite(e, id, neuJeSeite), geaendert_am: zeit } });
  // Kann die bisherige Trainingsart ihren Kachelwert danach nicht mehr zeigen, verliert sie den Startseiten-Schalter.
  const altTa = bestand.trainingsarten.find((t) => t.id === alt.trainingsart_id);
  const danach = bestand.uebungen.map((x) => (x.id === id ? u : x));
  if (altTa?.auf_startseite && !kachelMoeglich(altTa, danach)) {
    const schonDa = schreiben.find((s) => s.sammlung === "trainingsarten" && s.daten.id === altTa.id);
    if (schonDa) schonDa.daten.auf_startseite = false;
    else schreiben.unshift({ sammlung: "trainingsarten", daten: { ...altTa, auf_startseite: false, geaendert_am: zeit } });
  }
  return { schreiben, uebung: u };
}

// ---------- Löschen und Archivieren (Abschnitte 6 und 7) ----------
// Ein Knopf „Löschen“: ohne Verweise wirklich gelöscht, sonst archiviert (ausgeblendet, Daten bleiben).

/** Wie viele Vorlagen verwenden diese Übung? Auch archivierte zählen. */
export function anzahlVorlagenMit(uebungId, vorlagen) {
  return (vorlagen || []).filter((v) => (v.bloecke || []).some((b) => (b.uebungen || []).some((x) => x.uebung_id === uebungId))).length;
}

/** Wo die Übung steckt („3 Einträgen und 1 Vorlage“), oder null, wenn nirgends. */
export function verwendungText(uebungId, bestand) {
  const e = anzahlEintraegeMit(uebungId, bestand.eintraege);
  const v = anzahlVorlagenMit(uebungId, bestand.vorlagen);
  const teile = [];
  if (e) teile.push(`${e} ${e === 1 ? "Eintrag" : "Einträgen"}`);
  if (v) teile.push(`${v} ${v === 1 ? "Vorlage" : "Vorlagen"}`);
  return teile.join(" und ") || null;
}

/** Warum eine Trainingsart nicht gelöscht werden kann, oder null. Eine eigenständige folgt der Regel ihrer Übung. */
export function loeschHindernisTrainingsart(trainingsartId, bestand) {
  const ta = bestand.trainingsarten.find((t) => t.id === trainingsartId);
  if (versteckteUebung(ta, bestand.uebungen)) return null;
  return bestand.uebungen.some((u) => u.trainingsart_id === trainingsartId)
    ? "Zum Löschen zuerst alle Übungen verschieben oder löschen, auch archivierte." : null;
}

const archiviere = (u, zeit) => ({ sammlung: "uebungen", daten: { ...u, archiviert: true, geaendert_am: zeit } });

/**
 * Übung löschen, bei Verweisen archivieren. Verliert ihre Trainingsart durch das Löschen den Kachelwert, verliert sie den Startseiten-Schalter.
 * @returns {{ schreiben: object[], uebung: object, archiviert: boolean }}
 */
export function planeUebungLoeschen(id, bestand, { zeit }) {
  const u = bestand.uebungen.find((x) => x.id === id);
  if (!u) throw new Error("Übung nicht gefunden.");
  if (istVersteckt(u, bestand)) throw new Error("Diese Übung gehört zu einer eigenständigen Trainingsart und wird mit ihr gelöscht.");
  if (verwendungText(id, bestand)) return { schreiben: [archiviere(u, zeit)], uebung: u, archiviert: true };
  const schreiben = [{ sammlung: "uebungen", id, loeschen: true }];
  const ta = bestand.trainingsarten.find((t) => t.id === u.trainingsart_id);
  if (ta?.auf_startseite && !kachelMoeglich(ta, bestand.uebungen.filter((x) => x.id !== id))) {
    schreiben.push({ sammlung: "trainingsarten", daten: { ...ta, auf_startseite: false, geaendert_am: zeit } });
  }
  return { schreiben, uebung: u, archiviert: false };
}

/** Trainingsart löschen: nur ohne Übungen; eine eigenständige samt versteckter Übung, bei Verweisen wird diese archiviert. */
export function planeTrainingsartLoeschen(id, bestand, { zeit } = {}) {
  const ta = bestand.trainingsarten.find((t) => t.id === id);
  if (!ta) throw new Error("Trainingsart nicht gefunden.");
  const hindernis = loeschHindernisTrainingsart(id, bestand);
  if (hindernis) throw new Error(hindernis);
  const versteckt = versteckteUebung(ta, bestand.uebungen);
  if (versteckt && verwendungText(versteckt.id, bestand)) return { schreiben: [archiviere(versteckt, zeit)], trainingsart: ta, archiviert: true };
  const schreiben = [{ sammlung: "trainingsarten", id, loeschen: true }];
  if (versteckt) schreiben.push({ sammlung: "uebungen", id: versteckt.id, loeschen: true });
  return { schreiben, trainingsart: ta, archiviert: false };
}

/** „Wieder einblenden“ */
export function planeEinblenden(uebungId, bestand, { zeit }) {
  const u = bestand.uebungen.find((x) => x.id === uebungId);
  if (!u) throw new Error("Übung nicht gefunden.");
  const uebung = { ...u, archiviert: false, geaendert_am: zeit };
  return { schreiben: [{ sammlung: "uebungen", daten: uebung }], uebung };
}
