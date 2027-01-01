// Auswertung: Wochenüberblick und Summentabelle (Datenmodell, Abschnitt 12; Etappe D, Teilschritt 1).
// Reine Rechenlogik ohne Firebase und ohne Seite. Summen werden nur berechnet, nie gespeichert.

import { leistung } from "./eintrag.js";
import { ordneMessgroessen, versteckteUebung, nachName, istAusgeblendet } from "./stamm.js";
import { monatTitel } from "./verlauf.js";

const zwei = (n) => String(n).padStart(2, "0");
const text = (d) => `${d.getUTCFullYear()}-${zwei(d.getUTCMonth() + 1)}-${zwei(d.getUTCDate())}`;

/** Woche von Montag bis Sonntag, in der `datum` liegt. Rechnet mit Kalendertagen, die Zeitumstellung spielt keine Rolle. */
export function wocheVon(datum) {
  const d = new Date(datum + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  const von = text(d);
  d.setUTCDate(d.getUTCDate() + 6);
  return { von, bis: text(d) };
}

/**
 * Wochenleiste der Übersicht: Montag bis Sonntag der Woche, in der `heute` liegt. `trainiert`: mindestens ein fertiger
 * Eintrag an diesem Tag, gezählt wie die Kachel „Einträge“. Ein laufendes Workout zählt erst nach dem Speichern.
 * @returns {{ datum: string, name: string, tag: number, heute: boolean, trainiert: boolean }[]}
 */
export function wochentage(eintraege, heute) {
  const { von, bis } = wocheVon(heute), tage = new Set(zwischen(eintraege, von, bis).map((e) => e.datum));
  return ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"].map((kurz, i) => {
    const d = new Date(von + "T12:00:00Z");
    d.setUTCDate(d.getUTCDate() + i);
    const datum = text(d);
    return { datum, name: datum === heute ? "Heute" : kurz, tag: d.getUTCDate(), heute: datum === heute, trainiert: tage.has(datum) };
  });
}

/** Fertige Einträge mit `datum` von … bis (beide eingeschlossen). */
const zwischen = (eintraege, von, bis) => eintraege.filter((e) => e.status === "fertig" && e.datum >= von && e.datum <= bis);
const trainingsdauer = (eintraege) => eintraege.reduce((s, e) => s + (e.dauer_s || 0), 0);

/**
 * Leistung je Übung über alle Einträge, ohne Aufwärmsätze, `je_seite` doppelt (die eine Summenregel).
 * `tempo_*`: nur Durchgänge mit Distanz und Dauer. Ein Lauf ohne Zeit machte das Tempo sonst zu schnell.
 * @returns {Map<string, object>} uebung_id → Summen
 */
export function leistungJeUebung(eintraege) {
  const m = new Map();
  for (const e of eintraege) for (const b of e.bloecke || []) for (const x of b.uebungen || []) {
    const l = leistung(x);
    if (!l.saetze) continue;
    const s = m.get(x.uebung_id) || { ...leer(), hoechstgewicht: null };
    addiere(s, l);
    if (l.hoechstgewicht != null && (s.hoechstgewicht == null || l.hoechstgewicht > s.hoechstgewicht)) s.hoechstgewicht = l.hoechstgewicht;
    for (const d of x.durchgaenge) {
      if (!d.abgehakt_am || d.aufwaermsatz || !(d.werte?.distanz_m > 0) || !(d.werte?.dauer_s > 0)) continue;
      s.tempo_distanz_m += d.werte.distanz_m;
      s.tempo_dauer_s += d.werte.dauer_s;
    }
    m.set(x.uebung_id, s);
  }
  return m;
}
const SUMMEN = ["wiederholungen", "distanz_m", "dauer_s", "tempo_distanz_m", "tempo_dauer_s"];
const leer = () => Object.fromEntries(SUMMEN.map((k) => [k, 0]));
function addiere(ziel, l) { for (const k of SUMMEN) ziel[k] += l[k] || 0; }

/** Nur die Messgrößen, die die Übung (noch) hat. So ergeben die sichtbaren Zeilen die Summe der Trainingsart. */
function sichtbar(s, messgroessen) {
  const hat = (k) => messgroessen.includes(k);
  const tempo = hat("distanz_m") && hat("dauer_s");
  return {
    wiederholungen: hat("wiederholungen") ? s.wiederholungen : 0,
    distanz_m: hat("distanz_m") ? s.distanz_m : 0,
    dauer_s: hat("dauer_s") ? s.dauer_s : 0,
    tempo_distanz_m: tempo ? s.tempo_distanz_m : 0,
    tempo_dauer_s: tempo ? s.tempo_dauer_s : 0,
    hoechstgewicht: hat("gewicht_kg") && s.hoechstgewicht > 0 ? s.hoechstgewicht : null,
  };
}

/**
 * Wochenüberblick der Startseite: Zahl der Einträge, Trainingsdauer, dazu die Trainingsart mit `auf_startseite`
 * und ihr gewählter Wert: Distanz, Dauer der Sätze oder Zahl der Einträge mit einem gezählten Satz.
 * @returns {{ von: string, bis: string, anzahl: number, dauer_s: number, kachel: { name: string, art: string, wert: number }|null }}
 */
export function wochenueberblick(bestand, heute) {
  const { von, bis } = wocheVon(heute);
  const es = zwischen(bestand.eintraege, von, bis);
  const ta = bestand.trainingsarten.find((t) => t.auf_startseite && !istAusgeblendet(t.id, bestand.uebungen));
  let kachel = null;
  if (ta) {
    const art = ta.startseite_wert || "distanz_m", eigene = bestand.uebungen.filter((u) => u.trainingsart_id === ta.id);
    const je = leistungJeUebung(es);
    const wert = art === "eintraege"
      ? es.filter((e) => { const m = leistungJeUebung([e]); return eigene.some((u) => m.has(u.id)); }).length
      : eigene.filter((u) => je.has(u.id)).reduce((s, u) => s + sichtbar(je.get(u.id), u.messgroessen || [])[art], 0);
    kachel = { name: ta.name, art, wert };
  }
  return { von, bis, anzahl: es.length, dauer_s: trainingsdauer(es), kachel };
}

/**
 * Summentabelle für einen Monat („2026-12“) oder ein Jahr („2026“). Trainingsarten und Übungen nach Namen, archivierte
 * Übungen zuletzt. `einzeln`: eigenständige Trainingsart, eine Zeile mit den Werten ihrer versteckten Übung.
 * @returns {{ anzahl: number, dauer_s: number, gruppen: { id: string, name: string, einzeln: boolean, uebung_id: string|null, summe: object, uebungen: object[] }[] }}
 */
export function summentabelle(bestand, zeitraum) {
  const es = bestand.eintraege.filter((e) => e.status === "fertig" && String(e.datum || "").startsWith(zeitraum + "-"));
  const je = leistungJeUebung(es);
  const gruppen = [...bestand.trainingsarten].sort(nachName).map((ta) => {
    const eigene = bestand.uebungen.filter((u) => u.trainingsart_id === ta.id && je.has(u.id));
    const versteckt = versteckteUebung(ta, bestand.uebungen);
    const uebungen = eigene.map((u) => ({ id: u.id, name: u.name, archiviert: !!u.archiviert, messgroessen: ordneMessgroessen(u.messgroessen), ...sichtbar(je.get(u.id), u.messgroessen || []) }))
      .sort((a, b) => a.archiviert - b.archiviert || nachName(a, b));
    const summe = leer();
    for (const u of uebungen) addiere(summe, u);
    const einzeln = !!versteckt && uebungen.length === 1;
    return { id: ta.id, name: ta.name, einzeln, uebung_id: einzeln ? uebungen[0].id : null, archiviert: einzeln && uebungen[0].archiviert, summe: { ...summe, hoechstgewicht: einzeln ? uebungen[0].hoechstgewicht : null }, uebungen: einzeln ? [] : uebungen, leer: !uebungen.length };
  }).filter((g) => !g.leer).map(({ leer: _l, ...g }) => g);
  return { anzahl: es.length, dauer_s: trainingsdauer(es), gruppen };
}

/** Monat um `n` Monate verschoben: („2026-12“, 1) → „2027-01“. */
export function monatVerschoben(monat, n) {
  const [y, m] = monat.split("-").map(Number);
  const i = y * 12 + (m - 1) + n;
  return `${Math.floor(i / 12)}-${zwei((i % 12) + 1)}`;
}

/**
 * Blättern in der Auswertung. Gemerkt wird immer ein Monat; „Jahr“ zeigt dessen Jahr. Nie über den Monat von heute
 * hinaus, zurück nur bis zum ersten Eintrag. `zurueck`/`weiter`: Beschriftung und Zielmonat, `ziel` null: geht nicht.
 */
export function blaettern(art, monat, heute, eintraege) {
  const jetzt = heute.slice(0, 7), jahr = art === "jahr", schritt = jahr ? 12 : 1;
  const erster = eintraege.reduce((min, e) => (e.status === "fertig" && e.datum && e.datum < min ? e.datum : min), heute);
  const n = jahr ? 4 : 7;
  const vor = monatVerschoben(monat, -schritt), nach = monatVerschoben(monat, schritt);
  const name = (m) => (jahr ? m.slice(0, 4) : monatTitel(m).split(" ")[0]);
  return {
    zeitraum: monat.slice(0, n), titel: jahr ? monat.slice(0, 4) : monatTitel(monat),
    zurueck: { text: name(vor), ziel: vor.slice(0, n) >= erster.slice(0, n) ? vor : null },
    weiter: { text: name(nach), ziel: nach.slice(0, n) > jetzt.slice(0, n) ? null : nach > jetzt ? jetzt : nach },
  };
}

/** Trainingsdauer als Zahl und Einheit: unter 1 Stunde „45“ „Min“, ab 1 Stunde „1:30“ „Std.“. */
export function trainingsdauerTeile(sek) {
  const min = Math.round((sek || 0) / 60);
  return min < 60 ? { zahl: String(min), einheit: "Min" } : { zahl: `${Math.floor(min / 60)}:${zwei(min % 60)}`, einheit: "Std." };
}
