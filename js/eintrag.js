// Einträge: Schnelleintrag, Grease the Groove, Bearbeiten (Datenmodell, Abschnitte 5, 8, 10 und 12).
// Reine Rechenlogik ohne Firebase und ohne Seite, damit die automatischen Tests sie prüfen können.
// Änderungen kommen wie in stamm.js als Liste von Schreibvorgängen zurück: [{ sammlung, daten }].

import { MESSGROESSEN, ordneMessgroessen } from "./stamm.js";

// ---------- Eingabe und Anzeige der Werte (Abschnitt 5) ----------

/** Zahl aus einem Eingabefeld: Komma oder Punkt, leer ergibt null, Unsinn ergibt NaN. */
export function liesZahl(text) {
  const s = String(text ?? "").trim().replace(",", ".");
  if (!s) return null;
  if (!/^\d*\.?\d*$/.test(s) || s === ".") return NaN;
  return Number(s);
}

/** Nur die Ziffern einer Dauer-Eingabe, höchstens sechs (h mm ss). */
export const nurZiffern = (text) => String(text ?? "").replace(/\D/g, "").slice(0, 6);

/**
 * Dauer aus Ziffern: die letzten zwei sind Sekunden, davor Minuten, davor Stunden (3610 wird 36:10).
 * Leer ergibt null. Sekunden oder Minuten ab 60 (bei Stunden) sind ungültig: NaN.
 */
export function dauerAusZiffern(ziffern) {
  const z = nurZiffern(ziffern);
  if (!z) return null;
  const s = Number(z.slice(-2));
  const m = Number(z.slice(-4, -2) || 0);
  const h = Number(z.slice(0, -4) || 0);
  if (s >= 60) return NaN;
  if (h > 0 && m >= 60) return NaN;
  return h * 3600 + m * 60 + s;
}

/** Ziffern als Uhr anzeigen, während getippt wird: „3610“ wird „36:10“, „12345“ wird „1:23:45“. */
export function ziffernAnzeige(ziffern) {
  const z = nurZiffern(ziffern);
  if (z.length <= 2) return z;
  if (z.length <= 4) return `${z.slice(0, -2)}:${z.slice(-2)}`;
  return `${z.slice(0, -4)}:${z.slice(-4, -2)}:${z.slice(-2)}`;
}

/** Sekunden zurück in Ziffern für ein vorbefülltes Feld: 2170 wird „3610“. */
export function ziffernAusDauer(sek) {
  if (sek == null || !(sek >= 0)) return "";
  const h = Math.floor(sek / 3600), m = Math.floor((sek % 3600) / 60), s = Math.round(sek % 60);
  const p = (n) => String(n).padStart(2, "0");
  return h ? `${h}${p(m)}${p(s)}` : `${m}${p(s)}`;
}

/** Dauer anzeigen: m:ss, ab einer Stunde h:mm:ss. */
export function dauerText(sek) {
  if (sek == null) return "";
  const t = Math.round(sek);
  const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60;
  const p = (n) => String(n).padStart(2, "0");
  return h ? `${h}:${p(m)}:${p(s)}` : `${m}:${p(s)}`;
}

/** Zahl mit Komma, höchstens zwei Nachkommastellen, ohne überflüssige Nullen. */
export const zahlText = (n, stellen = 2) => (n == null ? "" : Number(n.toFixed(stellen)).toLocaleString("de-DE", { maximumFractionDigits: stellen }));

/** Distanz anzeigen: unter 1 km in m, ab 1 km in km mit bis zu zwei Nachkommastellen. */
export function distanzText(meter) {
  if (meter == null) return "";
  return meter < 1000 ? `${Math.round(meter)} m` : `${zahlText(meter / 1000)} km`;
}

/** Meter für ein vorbefülltes km-Feld: 6200 wird „6,2“. */
export const kmFeld = (meter) => (meter == null ? "" : zahlText(meter / 1000, 3));

/** Tempo in min/km aus Dauer und Distanz, z. B. „5:50“. Ohne beides leer. */
export function tempoText(dauer_s, distanz_m) {
  if (!(dauer_s > 0) || !(distanz_m > 0)) return "";
  return dauerText(dauer_s / (distanz_m / 1000));
}

/**
 * Werte aus den Eingabefeldern einer Übung. Felder: { gewicht_kg, wiederholungen, distanz_km, dauer_ziffern } als Text.
 * Leere Felder fehlen im Ergebnis (nie 0 für „nicht eingegeben“). Distanz in km eingegeben, in Metern gespeichert.
 * @returns {{ werte: object, fehler: string|null }}
 */
export function werteAusFeldern(messgroessen, felder) {
  const werte = {};
  let fehler = null;
  for (const k of ordneMessgroessen(messgroessen)) {
    let v;
    if (k === "dauer_s") v = dauerAusZiffern(felder.dauer_ziffern);
    else if (k === "distanz_m") { const km = liesZahl(felder.distanz_km); v = km == null || Number.isNaN(km) ? km : Math.round(km * 1000); }
    else v = liesZahl(felder[k]);
    if (v == null) continue;
    if (Number.isNaN(v)) { fehler ||= k === "dauer_s" ? "Die Dauer ist keine gültige Zeit." : "Bitte nur Zahlen eingeben."; continue; }
    if (k === "wiederholungen" && !Number.isInteger(v)) { fehler ||= "Wiederholungen bitte ohne Komma."; continue; }
    werte[k] = v;
  }
  return { werte, fehler };
}

/** Eingabefelder aus gespeicherten Werten (zum Vorbefüllen). */
export function felderAusWerten(werte = {}) {
  return {
    gewicht_kg: werte.gewicht_kg == null ? "" : zahlText(werte.gewicht_kg, 3),
    wiederholungen: werte.wiederholungen == null ? "" : String(werte.wiederholungen),
    distanz_km: kmFeld(werte.distanz_m),
    dauer_ziffern: ziffernAusDauer(werte.dauer_s),
  };
}

/** Hat der Durchgang mindestens einen Wert über 0? */
export const hatWert = (werte) => MESSGROESSEN.some((k) => werte?.[k] > 0);

/** „50 Wdh · 16 kg“ bzw. „6,2 km · 36:10“, in der festen Reihenfolge. `jeSeite` hängt „je Seite“ an Wdh und Dauer. */
export function werteText(werte = {}, jeSeite = false) {
  const js = jeSeite ? " je Seite" : "";
  const teile = [];
  if (werte.gewicht_kg != null) teile.push(`${zahlText(werte.gewicht_kg)} kg`);
  if (werte.wiederholungen != null) teile.push(`${werte.wiederholungen} Wdh${js}`);
  if (werte.distanz_m != null) teile.push(distanzText(werte.distanz_m));
  if (werte.dauer_s != null) teile.push(dauerText(werte.dauer_s) + js);
  return teile.join(" · ");
}

// ---------- Die eine Summenregel (Abschnitt 12) ----------

/**
 * Leistung einer Übung im Block: Summe über alle abgehakten Durchgänge ohne Aufwärmsätze.
 * Wiederholungen und Dauer zählen bei `je_seite` doppelt. Höchstgewicht ohne Aufwärmsätze.
 */
export function leistung(uebungImBlock) {
  const f = uebungImBlock?.je_seite ? 2 : 1;
  const r = { saetze: 0, wiederholungen: 0, distanz_m: 0, dauer_s: 0, hoechstgewicht: null };
  for (const d of uebungImBlock?.durchgaenge || []) {
    if (!d.abgehakt_am || d.aufwaermsatz) continue;
    const w = d.werte || {};
    r.saetze++;
    r.wiederholungen += (w.wiederholungen || 0) * f;
    r.distanz_m += w.distanz_m || 0;
    r.dauer_s += (w.dauer_s || 0) * f;
    if (w.gewicht_kg != null && (r.hoechstgewicht == null || w.gewicht_kg > r.hoechstgewicht)) r.hoechstgewicht = w.gewicht_kg;
  }
  return r;
}

// ---------- Werte vom letzten Mal (Abschnitt 8, Entscheidung 28.11.2026) ----------

/** Zeitpunkt eines Durchgangs zum Vergleichen (abgehakt_am, sonst Erstellung des Eintrags). */
const zeitVon = (d, e) => d.abgehakt_am || e.erstellt_am || "";

/** Alle abgehakten Durchgänge einer Übung, jeweils mit Eintrag, neueste zuletzt. */
function durchgaengeVon(uebungId, eintraege, nurArt = null) {
  const liste = [];
  for (const e of eintraege) {
    if (nurArt && e.art !== nurArt) continue;
    for (const b of e.bloecke || []) for (const x of b.uebungen || []) {
      if (x.uebung_id !== uebungId) continue;
      for (const d of x.durchgaenge || []) if (d.abgehakt_am && !d.aufwaermsatz && !d.teilrunde) liste.push({ d, e, t: zeitVon(d, e) });
    }
  }
  return liste.sort((a, b) => (a.t < b.t ? -1 : a.t > b.t ? 1 : 0));
}

/**
 * Werte vom letzten Mal für ein Formular.
 * Schnelleintrag: vom letzten Schnelleintrag dieser Übung; Grease the Groove: vom letzten Satz eines
 * Grease-the-Groove-Tags dieser Übung. Gibt es das nicht, vom letzten Satz überhaupt (Workout, Schnelleintrag,
 * Grease the Groove). Ohne Satz: null.
 */
export function letzteWerte(uebungId, eintraege, art = "schnelleintrag") {
  const eigene = durchgaengeVon(uebungId, eintraege, art);
  const alle = eigene.length ? eigene : durchgaengeVon(uebungId, eintraege);
  return alle.length ? { ...alle[alle.length - 1].d.werte } : null;
}

/** Die zuletzt im Schnelleintrag benutzte Übung (auch Start von Grease the Groove zählt), sonst null. */
export function zuletztImSchnelleintrag(eintraege, gueltigeIds = null) {
  let best = null, bestT = "";
  for (const e of eintraege) {
    if (e.art !== "schnelleintrag" && e.art !== "gtg") continue;
    const x = e.bloecke?.[0]?.uebungen?.[0];
    if (!x || (gueltigeIds && !gueltigeIds.has(x.uebung_id))) continue;
    const t = e.erstellt_am || "";
    if (t > bestT) { best = x.uebung_id; bestT = t; }
  }
  return best;
}

/** Übungen nach letzter Verwendung in irgendeinem Eintrag, neueste zuerst (für die Auswahlknöpfe). */
export function zuletztBenutzt(eintraege) {
  const t = new Map();
  for (const e of eintraege) for (const b of e.bloecke || []) for (const x of b.uebungen || []) {
    const z = e.erstellt_am || "";
    if (!t.has(x.uebung_id) || t.get(x.uebung_id) < z) t.set(x.uebung_id, z);
  }
  return [...t.entries()].sort((a, b) => (a[1] < b[1] ? 1 : -1)).map(([id]) => id);
}

// ---------- Schnelleintrag (Abschnitt 8) ----------

function neuerDurchgang({ id, werte, abgehakt_am }) {
  return { id, werte: { ...werte }, aufwaermsatz: false, abgehakt_am };
}

/**
 * Neuer Schnelleintrag: `art` schnelleintrag, `status` fertig, ein Block `einmal` mit einer Übung und einem
 * abgehakten Durchgang. `dauer_s` nur, wenn die Übung Dauer erfasst (dann `dauer_quelle` = `bloecke`).
 */
export function planeSchnelleintrag({ uebung, werte, datum, notiz }, { zeit, neueId }) {
  if (!uebung) throw new Error("Bitte eine Übung wählen.");
  if (!datum) throw new Error("Bitte einen Tag wählen.");
  const nur = Object.fromEntries(Object.entries(werte || {}).filter(([k, v]) => uebung.messgroessen.includes(k) && v != null));
  if (!hatWert(nur)) throw new Error("Bitte mindestens einen Wert eingeben.");
  const mitDauer = uebung.messgroessen.includes("dauer_s") && nur.dauer_s > 0;
  const block = {
    id: neueId(), position: 0, format: "einmal", ablauf: "nacheinander",
    uebungen: [{ id: neueId(), position: 0, uebung_id: uebung.id, je_seite: !!uebung.je_seite,
      durchgaenge: [neuerDurchgang({ id: neueId(), werte: nur, abgehakt_am: zeit })] }],
  };
  if (mitDauer) { block.dauer_s = nur.dauer_s; block.dauer_quelle = "berechnet"; }
  const e = { id: neueId(), art: "schnelleintrag", status: "fertig", datum, bloecke: [block], erstellt_am: zeit, geaendert_am: zeit };
  if (mitDauer) { e.dauer_s = nur.dauer_s; e.dauer_quelle = "bloecke"; }
  const n = String(notiz || "").trim();
  if (n) e.notiz = n;
  return { schreiben: [{ sammlung: "eintraege", daten: e }], eintrag: e };
}

/**
 * Gespeicherten Schnelleintrag ändern (Öffnen aus dem Verlauf, Abschnitt 8). Es bleibt dasselbe Dokument:
 * IDs, `erstellt_am` und `abgehakt_am` (Zeitpunkt des ersten Speicherns) bleiben. Übung, Werte, Tag und Notiz
 * werden ersetzt, `dauer_s` an Eintrag und Block neu bestimmt. Bei derselben Übung bleiben `je_seite` und
 * ausgeblendete Werte (abgewählte Messgrößen) erhalten, bei einer anderen Übung gilt deren `je_seite`.
 */
export function planeSchnelleintragAendern(alt, { uebung, werte, datum, notiz }, { zeit }) {
  if (!alt || alt.art !== "schnelleintrag") throw new Error("Das ist kein Schnelleintrag.");
  if (!uebung) throw new Error("Bitte eine Übung wählen.");
  if (!datum) throw new Error("Bitte einen Tag wählen.");
  const nur = Object.fromEntries(Object.entries(werte || {}).filter(([k, v]) => uebung.messgroessen.includes(k) && v != null));
  if (!hatWert(nur)) throw new Error("Bitte mindestens einen Wert eingeben.");
  const b0 = alt.bloecke?.[0], x0 = b0?.uebungen?.[0], d0 = x0?.durchgaenge?.[0];
  if (!d0) throw new Error("Dieser Eintrag ist unvollständig und lässt sich nicht ändern. Bitte löschen und neu erfassen.");
  const gleich = x0.uebung_id === uebung.id;
  const behalten = gleich ? Object.fromEntries(Object.entries(d0.werte || {}).filter(([k]) => !uebung.messgroessen.includes(k))) : {};
  const neueWerte = { ...behalten, ...nur };
  const durchgang = { ...d0, werte: neueWerte };
  const x = { ...x0, uebung_id: uebung.id, je_seite: gleich ? !!x0.je_seite : !!uebung.je_seite, durchgaenge: [durchgang] };
  // Auch eine ausgeblendete, aber gespeicherte Dauer bleibt Trainingsdauer (Abwählen blendet nur aus).
  const mitDauer = neueWerte.dauer_s > 0;
  const { dauer_s: _bd, dauer_quelle: _bq, ...blockRest } = b0;
  const block = { ...blockRest, uebungen: [x] };
  if (mitDauer) { block.dauer_s = neueWerte.dauer_s; block.dauer_quelle = "berechnet"; }
  const { dauer_s: _ed, dauer_quelle: _eq, notiz: _n, ...eintragRest } = alt;
  const e = { ...eintragRest, datum, bloecke: [block], geaendert_am: zeit };
  if (mitDauer) { e.dauer_s = neueWerte.dauer_s; e.dauer_quelle = "bloecke"; }
  const n = String(notiz || "").trim();
  if (n) e.notiz = n;
  return { schreiben: [{ sammlung: "eintraege", daten: e }], eintrag: e };
}

// ---------- Grease the Groove (Abschnitt 8) ----------

/** Der Grease-the-Groove-Eintrag eines Tages, sonst null. Ein Tag läuft, solange `art` = gtg und `datum` = heute. */
export const gtgEintragAm = (eintraege, tag) => eintraege.find((e) => e.art === "gtg" && e.datum === tag) || null;

/** Die Übung im Block eines Grease-the-Groove-Eintrags. */
export const gtgUebung = (e) => e?.bloecke?.[0]?.uebungen?.[0] || null;

/**
 * Was der große Knopf zeigt: Wiederholungen (und Gewicht) des letzten Satzes von heute, beim ersten Satz die
 * Satzgröße aus dem Start. Ohne Eintrag und ohne Start: null.
 */
export function gtgKnopf(eintrag, start) {
  const ds = gtgUebung(eintrag)?.durchgaenge || [];
  const letzter = [...ds].reverse().find((d) => d.werte?.wiederholungen > 0);
  if (letzter) return { wiederholungen: letzter.werte.wiederholungen, gewicht_kg: letzter.werte.gewicht_kg ?? null };
  if (start?.satzgroesse > 0) return { wiederholungen: start.satzgroesse, gewicht_kg: start.gewicht_kg ?? null };
  return null;
}

/**
 * Ein Satz Grease the Groove. Gibt es heute noch keinen Eintrag, entsteht er mit diesem Satz
 * (ein Block `klassisch`, eine Übung, kein `dauer_s`). Sonst kommt der Satz als abgehakter Durchgang dazu.
 */
export function planeGtgSatz({ uebung, tag, wiederholungen, gewicht_kg = null }, eintraege, { zeit, neueId }) {
  if (!uebung) throw new Error("Die Übung gibt es nicht mehr.");
  if (!(Number.isInteger(wiederholungen) && wiederholungen > 0)) throw new Error("Bitte eine Zahl über 0 eingeben.");
  const werte = { wiederholungen };
  if (gewicht_kg != null && uebung.messgroessen.includes("gewicht_kg")) werte.gewicht_kg = gewicht_kg;
  const durchgang = neuerDurchgang({ id: neueId(), werte, abgehakt_am: zeit });
  const alt = gtgEintragAm(eintraege, tag);
  let e;
  if (alt) {
    const x = gtgUebung(alt);
    if (x.uebung_id !== uebung.id) throw new Error("Heute läuft schon Grease the Groove mit einer anderen Übung.");
    e = { ...alt, geaendert_am: zeit, bloecke: [{ ...alt.bloecke[0], uebungen: [{ ...x, durchgaenge: [...x.durchgaenge, durchgang] }] }] };
  } else {
    e = {
      id: neueId(), art: "gtg", status: "fertig", datum: tag, erstellt_am: zeit, geaendert_am: zeit,
      bloecke: [{ id: neueId(), position: 0, format: "klassisch", ablauf: "nacheinander",
        uebungen: [{ id: neueId(), position: 0, uebung_id: uebung.id, je_seite: !!uebung.je_seite, durchgaenge: [durchgang] }] }],
    };
  }
  return { schreiben: [{ sammlung: "eintraege", daten: e }], eintrag: e, durchgang, nummer: gtgUebung(e).durchgaenge.length };
}

/** Rückgängig für einen Satz: Durchgang entfernen; war es der einzige, den Eintrag löschen. */
export function planeGtgSatzRueckgaengig(eintragId, durchgangId, eintraege, { zeit }) {
  const alt = eintraege.find((e) => e.id === eintragId);
  if (!alt) return { schreiben: [] };
  const x = gtgUebung(alt);
  const rest = x.durchgaenge.filter((d) => d.id !== durchgangId);
  if (rest.length === x.durchgaenge.length) return { schreiben: [] };
  if (!rest.length) return { schreiben: [{ sammlung: "eintraege", id: eintragId, loeschen: true }] };
  const e = { ...alt, geaendert_am: zeit, bloecke: [{ ...alt.bloecke[0], uebungen: [{ ...x, durchgaenge: rest }] }] };
  return { schreiben: [{ sammlung: "eintraege", daten: e }] };
}

/** „3 Sätze · 30 Wdh“ für Karte und Verlauf (Wdh wie eingegeben, bei je Seite mit „je Seite“). */
export function gtgZusammenfassung(eintrag) {
  const x = gtgUebung(eintrag);
  if (!x) return "noch kein Satz";
  const saetze = x.durchgaenge.filter((d) => d.abgehakt_am && !d.aufwaermsatz);
  if (!saetze.length) return "noch kein Satz";
  const wdh = saetze.reduce((n, d) => n + (d.werte?.wiederholungen || 0), 0);
  return `${saetze.length} ${saetze.length === 1 ? "Satz" : "Sätze"} · ${wdh} Wdh${x.je_seite ? " je Seite" : ""}`;
}

/** Ist ein gemerkter Start (nur auf dem Gerät) heute noch gültig? */
export function gtgStartGueltig(start, tag, uebungen) {
  return !!start && start.datum === tag && uebungen.some((u) => u.id === start.uebung_id);
}

// ---------- Bearbeiten (Abschnitt 8, Kern der Bearbeiten-Ansicht) ----------

/**
 * Uhrzeit für einen Haken beim Bearbeiten: jetzt, wenn der Eintrag von heute ist; sonst die jetzige Uhrzeit
 * am Tag des Eintrags, damit ein nachgetragener Satz nicht auf einen anderen Tag fällt.
 */
export function hakenZeit(datum, jetzt = new Date()) {
  const p = (n) => String(n).padStart(2, "0");
  const heute = `${jetzt.getFullYear()}-${p(jetzt.getMonth() + 1)}-${p(jetzt.getDate())}`;
  if (!datum || datum === heute) return jetzt.toISOString();
  const [y, m, d] = datum.split("-").map(Number);
  return new Date(y, m - 1, d, jetzt.getHours(), jetzt.getMinutes(), jetzt.getSeconds()).toISOString();
}

/**
 * Zeitpunkt auf einen anderen Kalendertag verschieben, gleiche Uhrzeit (Ortszeit).
 * Wie beim Abschluss (Abschnitt 8): Wechselt der Tag, wandern die Uhrzeiten der Haken mit.
 */
export function aufTagVerschieben(iso, datum) {
  if (!iso) return iso;
  const t = new Date(iso);
  const [y, m, d] = datum.split("-").map(Number);
  return new Date(y, m - 1, d, t.getHours(), t.getMinutes(), t.getSeconds(), t.getMilliseconds()).toISOString();
}

/** Eintrag auf einen anderen Tag legen: `datum` und alle `abgehakt_am` wandern mit. Gleicher Tag: unverändert. */
export function tagWechseln(eintrag, datum) {
  if (!datum || eintrag.datum === datum) return eintrag;
  return { ...eintrag, datum, bloecke: (eintrag.bloecke || []).map((b) => ({ ...b, uebungen: (b.uebungen || []).map((x) => ({
    ...x, durchgaenge: (x.durchgaenge || []).map((d) => ({ ...d, abgehakt_am: aufTagVerschieben(d.abgehakt_am, datum) })) })) })) };
}

/**
 * Darf ein Grease-the-Groove-Tag auf diesen Tag? Nicht in die Zukunft, und nicht auf einen Tag, an dem schon ein
 * anderer Grease-the-Groove-Tag steht (ein Eintrag je Tag). @returns Fehlertext oder ""
 */
export function gtgTagFehler(eintragId, datum, eintraege, heute) {
  if (!datum) return "Bitte einen Tag wählen.";
  if (datum > heute) return "Der Tag liegt in der Zukunft.";
  if (eintraege.some((e) => e.art === "gtg" && e.datum === datum && e.id !== eintragId)) return "An diesem Tag gibt es schon Grease the Groove. Ein Tag je Datum.";
  return "";
}

/**
 * Eintrag nach dem Bearbeiten speichern. Es gilt die Zählregel: Zeilen ohne Haken werden verworfen,
 * Übungen ohne Durchgänge und Blöcke ohne Übungen entfallen. Die Blockdauer wird nicht neu berechnet.
 * Bleibt kein Durchgang übrig, Fehler: dann ist „Löschen“ der Weg.
 */
export function planeEintragSpeichern(entwurf, { zeit }) {
  const bloecke = (entwurf.bloecke || [])
    .map((b) => ({ ...b, uebungen: (b.uebungen || [])
      .map((x) => ({ ...x, durchgaenge: (x.durchgaenge || []).filter((d) => d.abgehakt_am).map(({ platzhalter, zuletzt_offen, ...d }) => d) }))
      .filter((x) => x.durchgaenge.length)
      .map((x, i) => ({ ...x, position: i })) }))
    .filter((b) => b.uebungen.length)
    .map((b, i) => ({ ...b, position: i }));
  if (!bloecke.length) throw new Error("Kein abgehakter Satz übrig. Zum Entfernen „Löschen“ nehmen.");
  const e = { ...entwurf, bloecke, geaendert_am: zeit };
  return { schreiben: [{ sammlung: "eintraege", daten: e }], eintrag: e };
}

/** Offene Zeilen im Entwurf, z. B. „1 Satz offen“, sonst leer. */
export function offeneZeilenText(entwurf) {
  let n = 0;
  for (const b of entwurf.bloecke || []) for (const x of b.uebungen || []) n += (x.durchgaenge || []).filter((d) => !d.abgehakt_am).length;
  return n ? `${n} ${n === 1 ? "Satz" : "Sätze"} ohne Haken. ${n === 1 ? "Er wird" : "Sie werden"} beim Speichern verworfen.` : "";
}
