// Diagramme je Übung: je Messgröße eines, über Woche, Monat, 6 Monate oder Jahr (Datenmodell, Abschnitt 12).
// Reine Rechenlogik ohne Firebase und ohne Seite. Gerechnet wird mit der einen Summenregel aus der Auswertung.

import { dauerText, distanzText, zahlText } from "./eintrag.js";
import { ordneMessgroessen } from "./stamm.js";
import { leistungJeUebung, wocheVon, monatVerschoben, trainingsdauerTeile } from "./auswertung.js";

export const ZEITRAEUME = [["woche", "Woche"], ["monat", "Monat"], ["halbjahr", "6 Monate"], ["jahr", "Jahr"]];
const MONATE = ["Jan.", "Feb.", "März", "Apr.", "Mai", "Juni", "Juli", "Aug.", "Sept.", "Okt.", "Nov.", "Dez."];
const TAGE = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];

const datumVon = (tag) => new Date(tag + "T12:00:00Z");
/** Kalendertag um `n` Tage verschoben. */
export function plusTage(tag, n) {
  const d = datumVon(tag);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
const teile = (tag) => tag.split("-").map(Number);

/** „22. Nov. – 22. Dez. 2026“, ein einzelner Tag „Di, 22. Dez. 2026“. */
export function spanneText(von, bis) {
  const [y1, m1, d1] = teile(von), [y2, m2, d2] = teile(bis);
  const ende = `${d2}. ${MONATE[m2 - 1]} ${y2}`;
  if (von === bis) return `${TAGE[datumVon(von).getUTCDay()]}, ${ende}`;
  if (y1 !== y2) return `${d1}. ${MONATE[m1 - 1]} ${y1} – ${ende}`;
  return m1 === m2 ? `${d1}. – ${ende}` : `${d1}. ${MONATE[m1 - 1]} – ${ende}`;
}

/**
 * Die Abschnitte eines Zeitraums, ältester zuerst, je Abschnitt ein Balken: Woche 7 Tage, Monat 31 Tage,
 * 6 Monate 26 Wochen (Montag bis Sonntag), Jahr 12 Kalendermonate. Der letzte endet heute; `zurueck` blättert um ganze Zeiträume.
 * @returns {{ von: string, bis: string, titel: string, achse: string }[]} `achse`: Beschriftung unter dem Balken oder leer
 */
export function abschnitte(art, heute, zurueck = 0) {
  const kappe = (t) => (t > heute ? heute : t);
  if (art === "jahr") {
    return Array.from({ length: 12 }, (_, i) => {
      const monat = monatVerschoben(heute.slice(0, 7), i - 11 - 12 * zurueck), m = Number(monat.slice(5));
      return { von: monat + "-01", bis: kappe(plusTage(monatVerschoben(monat, 1) + "-01", -1)), titel: `${MONATE[m - 1]} ${monat.slice(0, 4)}`, achse: MONATE[m - 1][0] };
    });
  }
  if (art === "halbjahr") {
    const montag = wocheVon(heute).von;
    return Array.from({ length: 26 }, (_, i) => {
      const von = plusTage(montag, 7 * (i - 25 - 26 * zurueck)), bis = kappe(plusTage(von, 6)), [, m, d] = teile(von);
      return { von, bis, titel: spanneText(von, bis), achse: d <= 7 ? MONATE[m - 1] : "" };
    });
  }
  const n = art === "woche" ? 7 : 31;
  return Array.from({ length: n }, (_, i) => {
    const von = plusTage(heute, i - (n - 1) - n * zurueck), [, m, d] = teile(von);
    return { von, bis: von, titel: spanneText(von, von), achse: art === "woche" ? TAGE[datumVon(von).getUTCDay()] : i % 7 === 2 ? `${d}.${m}.` : "" };
  });
}

/** Was ein Diagramm zeigt. `balken`: Summe je Abschnitt; `linie`: Höchstwert oder Tempo, nur wo trainiert wurde. */
const GROESSEN = {
  wiederholungen: { name: "Wiederholungen", form: "balken", wert: (s) => s.wiederholungen, text: (v) => `${zahlText(v)} Wdh` },
  gewicht_kg: { name: "Höchstes Gewicht", form: "linie", wert: (s) => s.hoechstgewicht, text: (v) => `${zahlText(v)} kg` },
  distanz_m: { name: "Distanz", form: "balken", wert: (s) => s.distanz_m, text: distanzText },
  dauer_s: { name: "Dauer", form: "balken", wert: (s) => s.dauer_s, text: dauerText },
  tempo: { name: "Tempo", form: "linie", wert: (s) => (s.tempo_distanz_m > 0 ? s.tempo_dauer_s / (s.tempo_distanz_m / 1000) : 0), text: (v) => `${dauerText(v)} min/km`, umgekehrt: true },
};
const REIHENFOLGE = ["wiederholungen", "gewicht_kg", "distanz_m", "dauer_s", "tempo"];

/**
 * Je Messgröße der Übung ein Diagramm, dazu Tempo bei Distanz und Dauer. `werte` passt zu `spalten`, null: nichts erfasst.
 * `gesamt` gilt für den ganzen Zeitraum: Summe, Höchstgewicht oder Tempo über alle Strecken.
 * @returns {{ groesse, name, form, text, umgekehrt, werte: (number|null)[], gesamt: number|null, achse }[]}
 */
export function diagramme(uebung, eintraege, spalten) {
  const von = spalten[0].von, bis = spalten.at(-1).bis, toepfe = spalten.map(() => []);
  for (const e of eintraege) {
    if (e.status !== "fertig" || !(e.datum >= von && e.datum <= bis)) continue;
    toepfe[spalten.findIndex((s) => e.datum <= s.bis)].push(e);
  }
  const summe = (es) => leistungJeUebung(es).get(uebung.id) || null;
  const je = toepfe.map(summe), alles = summe(toepfe.flat());
  const mg = ordneMessgroessen(uebung.messgroessen), mitTempo = mg.includes("distanz_m") && mg.includes("dauer_s");
  return REIHENFOLGE.filter((k) => mg.includes(k) || (k === "tempo" && mitTempo)).map((k) => {
    const g = GROESSEN[k], werte = je.map((s) => (s && g.wert(s)) || null);
    return { groesse: k, name: g.name, form: g.form, text: g.text, umgekehrt: !!g.umgekehrt, werte, gesamt: (alles && g.wert(alles)) || null, achse: achse(k, werte.filter((w) => w != null)) };
  });
}

/** Runde Schritte: 1, 2, 5, 10, 20, 25, 50 … Zeiten in Schritten, die man als Uhrzeit liest. */
const ZEITSCHRITTE = [1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600];
function schritte(zeit) {
  if (zeit) return [...ZEITSCHRITTE, ...[2, 5, 10, 20, 50, 100, 200, 500, 1000].map((h) => h * 3600)];
  return [0, 1, 2, 3, 4, 5, 6, 7].flatMap((p) => (p ? [1, 2, 2.5, 5] : [1, 2, 5]).map((n) => n * 10 ** p));
}
function zeitMarke(s) {
  if (!s) return "0";
  return s < 60 ? `${s} s` : s % 3600 === 0 ? `${s / 3600} h` : s < 3600 && s % 60 === 0 ? `${s / 60} min` : dauerText(s);
}

/**
 * Achse mit drei Marken. Balken beginnen immer bei null. Linien beginnen knapp unter dem kleinsten Wert,
 * sonst wäre ein Schritt von 55 auf 60 kg kaum zu sehen.
 * @returns {{ min: number, max: number, marken: { wert: number, text: string }[] }|null}
 */
export function achse(groesse, werte) {
  if (!werte.length) return null;
  const hoch = Math.max(...werte), tief = Math.min(...werte), linie = GROESSEN[groesse].form === "linie";
  const liste = schritte(groesse === "dauer_s" || groesse === "tempo");
  let min = 0, schritt;
  if (linie) {
    const luft = Math.max(0, hoch * 0.2 - (hoch - tief)) / 2;
    schritt = liste.find((s) => { min = Math.max(0, Math.floor((tief - luft) / s) * s); return min + 2 * s >= hoch + luft; });
  } else schritt = liste.find((s) => 2 * s >= hoch);
  const km = hoch >= 1000;
  const text = { distanz_m: (v) => (!v ? "0" : km ? `${zahlText(v / 1000)} km` : `${v} m`), dauer_s: zeitMarke, tempo: dauerText, gewicht_kg: (v) => `${zahlText(v)} kg` }[groesse] || ((v) => zahlText(v));
  return { min, max: min + 2 * schritt, marken: [0, 1, 2].map((i) => ({ wert: min + i * schritt, text: text(min + i * schritt) })) };
}

/**
 * Trainingsdauer in der Auswertung: ein Balken je Tag des Monats („2026-12“) oder je Monat des Jahres („2026“).
 * @returns {{ spalten: object[], diagramm: object }} `diagramm` ist gebaut wie die Diagramme je Übung
 */
export function trainingsdauerDiagramm(eintraege, zeitraum) {
  const jahr = zeitraum.length === 4;
  const spalten = jahr
    ? MONATE.map((m, i) => { const von = `${zeitraum}-${String(i + 1).padStart(2, "0")}-01`; return { von, bis: plusTage(monatVerschoben(von.slice(0, 7), 1) + "-01", -1), titel: `${m} ${zeitraum}`, achse: m[0] }; })
    : Array.from({ length: teile(plusTage(monatVerschoben(zeitraum, 1) + "-01", -1))[2] }, (_, i) => {
      const von = plusTage(zeitraum + "-01", i);
      return { von, bis: von, titel: spanneText(von, von), achse: i % 7 === 0 ? `${i + 1}.` : "" };
    });
  const werte = spalten.map((s) => eintraege.reduce((n, e) => n + (e.status === "fertig" && e.datum >= s.von && e.datum <= s.bis ? e.dauer_s || 0 : 0), 0) || null);
  const text = (v) => { const t = trainingsdauerTeile(v); return `${t.zahl} ${t.einheit}`; };
  return { spalten, diagramm: { groesse: "dauer_s", name: "Trainingsdauer", form: "balken", text, umgekehrt: false, werte, gesamt: werte.reduce((a, b) => a + (b || 0), 0) || null, achse: achse("dauer_s", werte.filter((w) => w != null)) } };
}

/** Erster und letzter Tag, an dem die Übung einen gezählten Satz hat. Ohne Satz null. */
export function tageMit(uebung, eintraege) {
  const tage = eintraege.filter((e) => e.status === "fertig" && e.datum && leistungJeUebung([e]).has(uebung.id)).map((e) => e.datum).sort();
  return tage.length ? { erster: tage[0], letzter: tage.at(-1) } : null;
}

/** Zeitraum beim Öffnen: Monat. Liegt darin nichts, der kürzeste längere mit Werten, sonst das Jahr. */
export function anfangsZeitraum(uebung, eintraege, heute) {
  const t = tageMit(uebung, eintraege);
  if (!t) return "monat";
  return ["monat", "halbjahr"].find((art) => t.letzter >= abschnitte(art, heute)[0].von) || "jahr";
}
