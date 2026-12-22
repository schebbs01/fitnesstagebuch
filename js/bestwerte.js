// Bestwerte und Verlauf je Übung (Datenmodell, Abschnitt 12).
// Reine Rechenlogik ohne Firebase und ohne Seite. Bestwerte werden nur berechnet, nie gespeichert.

import { leistung, hatWert, werteText, dauerText, distanzText, zahlText, tempoText } from "./eintrag.js";
import { ordneMessgroessen } from "./stamm.js";
import { sortiereVerlauf } from "./verlauf.js";

/** Tempo zählt erst ab dieser Distanz, sonst wäre jeder kurze Sprint das beste Tempo. */
export const TEMPO_MINDESTDISTANZ_M = 1000;

/** Nur die Werte der Messgrößen, die die Übung (noch) erfasst. */
const nurErfasst = (werte, messgroessen) => Object.fromEntries(messgroessen.filter((k) => werte?.[k] != null).map((k) => [k, werte[k]]));

/** Alle gemachten Sätze einer Übung in einem Eintrag, ohne Aufwärmsätze, mit dem `je_seite` ihres Blocks. */
function saetzeIn(eintrag, uebung) {
  const mg = ordneMessgroessen(uebung.messgroessen), liste = [];
  for (const b of eintrag.bloecke || []) for (const x of b.uebungen || []) {
    if (x.uebung_id !== uebung.id) continue;
    for (const d of x.durchgaenge || []) if (d.abgehakt_am && !d.aufwaermsatz) liste.push({ werte: nurErfasst(d.werte, mg), je_seite: !!x.je_seite, teilrunde: !!d.teilrunde });
  }
  return liste;
}

/**
 * Was ein einzelner Satz zu den Bestwerten beiträgt: [{ schluessel, art, rang, … }]. Höherer `rang` ist besser.
 * Verglichen wird wie in den Summen (`je_seite` zählt beide Seiten), gezeigt wird der eingetragene Wert.
 * Distanz und Tempo vergleichen so genau, wie die App sie anzeigt: „bisher 5,01 km, jetzt 5,01 km“ ist kein Bestwert.
 */
function beitraege({ werte: w, je_seite }, mg) {
  const f = je_seite ? 2 : 1, o = [];
  const mitGewicht = mg.includes("gewicht_kg"), kg = w.gewicht_kg > 0 ? w.gewicht_kg : 0;
  if (kg) o.push({ schluessel: "gewicht", art: "gewicht", rang: kg, werte: w, je_seite });
  if (w.wiederholungen > 0) {
    o.push(mitGewicht ? { schluessel: `wdh:${kg}`, art: "wdh_gewicht", gewicht_kg: kg, rang: w.wiederholungen * f, werte: w, je_seite }
      : { schluessel: "wdh", art: "wiederholungen", rang: w.wiederholungen * f, werte: w, je_seite });
  }
  if (w.distanz_m > 0) o.push({ schluessel: "distanz", art: "distanz", rang: w.distanz_m < 1000 ? Math.round(w.distanz_m) : Math.round(w.distanz_m / 10) * 10, werte: w, je_seite });
  if (w.dauer_s > 0) o.push({ schluessel: "dauer", art: "dauer", rang: Math.round(w.dauer_s * f), werte: w, je_seite });
  if (w.dauer_s > 0 && w.distanz_m >= TEMPO_MINDESTDISTANZ_M) o.push({ schluessel: "tempo", art: "tempo", rang: -Math.round(w.dauer_s / (w.distanz_m / 1000)), werte: w, je_seite });
  return o;
}

const ARTEN = ["gewicht", "wdh_gewicht", "wiederholungen", "distanz", "tempo", "dauer"];

/**
 * Bestwerte einer Übung über alle fertigen Einträge. Ein Bestwert gehört zu einem einzelnen Satz, nie zu einer
 * Tagessumme; ein Schnelleintrag gilt als ein Satz. Aufwärmsätze und angefangene Runden zählen nicht.
 * Bei Gleichstand gilt der Tag, an dem der Wert zuerst erreicht wurde.
 * @returns {{ schluessel, art, rang, werte, je_seite, gewicht_kg?, datum, eintrag_id }[]} Gewicht, je Gewicht (schwerstes zuerst), Wdh, Distanz, Tempo, Dauer
 */
export function bestwerte(uebung, eintraege) {
  const mg = ordneMessgroessen(uebung.messgroessen), best = new Map();
  for (const e of sortiereVerlauf(eintraege).reverse()) for (const s of saetzeIn(e, uebung)) {
    if (s.teilrunde) continue;
    for (const b of beitraege(s, mg)) if (!best.has(b.schluessel) || b.rang > best.get(b.schluessel).rang) best.set(b.schluessel, { ...b, datum: e.datum, eintrag_id: e.id });
  }
  return [...best.values()].sort((a, b) => ARTEN.indexOf(a.art) - ARTEN.indexOf(b.art) || (b.gewicht_kg || 0) - (a.gewicht_kg || 0));
}

/** Beschriftung und Wert eines Bestwerts, z. B. „Höchstgewicht“ „60 kg“, „Mit 24 kg“ „8 Wdh“. */
export function bestwertText(b) {
  const js = b.je_seite ? " je Seite" : "", w = b.werte;
  const wdh = `${w.wiederholungen} Wdh${js}`;
  switch (b.art) {
    case "gewicht": return { name: "Höchstgewicht", wert: `${zahlText(w.gewicht_kg)} kg` };
    case "wdh_gewicht": return { name: b.gewicht_kg ? `Mit ${zahlText(b.gewicht_kg)} kg` : "Ohne Gewicht", wert: wdh };
    case "wiederholungen": return { name: "Meiste Wiederholungen", wert: wdh };
    case "distanz": return { name: "Weiteste Strecke", wert: distanzText(w.distanz_m) };
    case "tempo": return { name: "Schnellstes Tempo", wert: `${tempoText(w.dauer_s, w.distanz_m)} min/km`, zusatz: distanzText(w.distanz_m) };
    default: return { name: "Längste Dauer", wert: dauerText(w.dauer_s) + js };
  }
}

/**
 * Neue Bestwerte durch einen gerade gespeicherten Eintrag. `vorher`: die Einträge vor dem Speichern; ein früherer
 * Stand desselben Eintrags (Grease the Groove, Satz für Satz) zählt als bisher.
 * Nichts gemeldet wird beim ersten Eintrag einer Übung, bei Gleichstand und bei einem Wert, den es noch nie gab
 * (erstes Mal mit diesem Gewicht). Erfasst die Übung auch Distanz, wird die Dauer nicht gemeldet: Langsamer laufen
 * wäre sonst ein Bestwert.
 * @returns {{ uebung_id, neu, bisher }[]}
 */
export function neueBestwerte(eintrag, vorher, uebungen) {
  const andere = vorher.filter((e) => e.id !== eintrag.id && e.status === "fertig");
  const ids = new Set((eintrag.bloecke || []).flatMap((b) => (b.uebungen || []).map((x) => x.uebung_id)));
  const liste = [];
  for (const id of ids) {
    const u = uebungen.find((x) => x.id === id);
    if (!u || !andere.some((e) => saetzeIn(e, u).some((s) => hatWert(s.werte)))) continue;
    const alt = new Map(bestwerte(u, vorher.filter((e) => e.status === "fertig")).map((b) => [b.schluessel, b]));
    for (const neu of bestwerte(u, [eintrag])) {
      const bisher = alt.get(neu.schluessel);
      if (!bisher || neu.rang <= bisher.rang) continue;
      if (neu.art === "dauer" && u.messgroessen.includes("distanz_m")) continue;
      liste.push({ uebung_id: id, neu, bisher });
    }
  }
  return liste;
}

const MAX_GEMELDET = 3;

/** „Neuer Bestwert: Kniebeuge 60 kg (bisher 55 kg)“, bei mehreren höchstens drei und „2 weitere“. Leer ohne Bestwert. */
export function meldungText(liste, name) {
  if (!liste.length) return "";
  const teile = liste.slice(0, MAX_GEMELDET).map(({ uebung_id, neu, bisher }) => {
    const mit = neu.art === "wdh_gewicht" ? (neu.gewicht_kg ? ` mit ${zahlText(neu.gewicht_kg)} kg:` : " ohne Gewicht:") : "";
    return `${name(uebung_id)}${mit} ${bestwertText(neu).wert} (bisher ${bestwertText(bisher).wert})`;
  });
  const rest = liste.length - teile.length;
  return `${liste.length === 1 ? "Neuer Bestwert" : "Neue Bestwerte"}: ${teile.join(", ")}${rest ? ` und ${rest} ${rest === 1 ? "weiterer" : "weitere"}` : ""}`;
}

/** Sätze als Text, gleiche hintereinander zusammengefasst: „5 × 10 Wdh, 25 Wdh“. */
function saetzeText(saetze) {
  const gruppen = [];
  for (const s of saetze) {
    const t = hatWert(s.werte) ? werteText(s.werte, s.je_seite) + (s.teilrunde ? " (angefangene Runde)" : "") : "ohne Wert";
    const g = gruppen[gruppen.length - 1];
    if (g && g.t === t) g.n++; else gruppen.push({ t, n: 1 });
  }
  return gruppen.map((g) => (g.n > 1 ? `${g.n} × ${g.t}` : g.t)).join(", ");
}

/**
 * Verlauf einer Übung, neueste zuerst: je fertigem Eintrag seine Sätze. `summe`: Wiederholungen zusammen bei mehreren
 * Sätzen (wie in der Auswertung), `tempo` bei einem einzelnen Satz mit Distanz und Dauer. `bestwert`: Der Eintrag hält
 * zurzeit einen Bestwert.
 * @returns {{ eintrag, text: string, summe: number|null, tempo: string, bestwert: boolean }[]}
 */
export function verlaufJeUebung(uebung, eintraege) {
  const halter = new Set(bestwerte(uebung, eintraege).map((b) => b.eintrag_id));
  const liste = [];
  for (const e of sortiereVerlauf(eintraege)) {
    if (e.status !== "fertig") continue;
    const saetze = saetzeIn(e, uebung);
    if (!saetze.length) continue;
    const summe = saetze.reduce((n, s) => n + leistung({ je_seite: s.je_seite, durchgaenge: [{ abgehakt_am: "x", werte: s.werte }] }).wiederholungen, 0);
    const w = saetze.length === 1 ? saetze[0].werte : {};
    liste.push({ eintrag: e, text: saetzeText(saetze), summe: saetze.length > 1 && summe ? summe : null, tempo: tempoText(w.dauer_s, w.distanz_m), bestwert: halter.has(e.id) });
  }
  return liste;
}
