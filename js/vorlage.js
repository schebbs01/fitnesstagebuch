// Vorlagen, „Meine Workouts“ (Datenmodell, Abschnitt 11; Etappe C).
// Reine Rechenlogik ohne Firebase und ohne Seite, damit die automatischen Tests sie prüfen können.
// Kein Feld darf `undefined` sein (Firestore lehnt das ab).

import { hatWert } from "./eintrag.js";
import { wirksameWerte } from "./workout.js";
import { eineRunde, istRundenFormat } from "./format.js";

const nummeriere = (liste) => liste.map((x, i) => ({ ...x, position: i }));
const text = (s) => String(s || "").trim();

/** Block eines Workouts als Block einer Vorlage: Aufbau mit Werten, offene Zeilen mit ihrem Platzhalter. Ohne `je_seite`. */
function vorlagenBlock(voll, id, neueId) {
  const b = eineRunde(voll); // Runden: gespeichert wird die Vorgabe je Runde, nicht das Ergebnis
  const block = { id, position: 0, format: b.format, ablauf: b.ablauf || "nacheinander",
    uebungen: nummeriere(b.uebungen.map((x) => ({ id: neueId(), position: 0, uebung_id: x.uebung_id,
      zeilen: (x.durchgaenge || []).map((d) => ({ id: neueId(), werte: wirksameWerte(d), aufwaermsatz: !!d.aufwaermsatz })) }))) };
  if (b.rahmen) block.rahmen = { ...b.rahmen };
  if (text(b.bezeichnung)) block.bezeichnung = text(b.bezeichnung);
  if (text(b.notiz)) block.notiz = text(b.notiz);
  return block;
}

/**
 * „Speichern“ in „Workout anlegen“: Aus dem Entwurf wird eine Vorlage. Gespeichert wird der Aufbau
 * (Blöcke, Übungen, Zeilen mit ihren Werten), nicht `je_seite` (kommt beim Start aus der Übung).
 * @returns {{ schreiben: object[], vorlage: object }}
 */
export function planeVorlageAusEntwurf(entwurf, { zeit, neueId }) {
  const bloecke = (entwurf?.bloecke || []).filter((b) => (b.uebungen || []).length);
  if (!bloecke.length) throw new Error("Erst einen Block hinzufügen.");
  const v = {
    id: neueId(),
    bloecke: nummeriere(bloecke.map((b) => vorlagenBlock(b, neueId(), neueId))),
    archiviert: false,
    erstellt_am: zeit,
    geaendert_am: zeit,
  };
  if (text(entwurf.name)) v.name = text(entwurf.name);
  return { schreiben: [{ sammlung: "vorlagen", daten: v }], vorlage: v };
}

const reihenfolge = (e) => (e.datum || "") + (e.endzeit || e.startzeit || e.erstellt_am || "");

/** Letzter fertiger Eintrag aus dieser Vorlage („zuletzt gemacht“), sonst null. */
export function zuletztGemacht(vorlageId, eintraege) {
  let best = null;
  for (const e of eintraege) {
    if (e.vorlage_id !== vorlageId || e.status !== "fertig") continue;
    if (!best || reihenfolge(e) > reihenfolge(best)) best = e;
  }
  return best;
}

/**
 * „Meine Workouts“: Vorlagen ohne archivierte. Noch nie gemachte oben (neueste zuerst), danach nach
 * „zuletzt gemacht“, neueste zuerst. Gleiche Sortierung in der Verwaltung.
 * @returns {{ vorlage: object, zuletzt: object|null }[]}
 */
export function vorlagenSortiert(vorlagen, eintraege) {
  return (vorlagen || []).filter((v) => !v.archiviert)
    .map((v) => ({ vorlage: v, zuletzt: zuletztGemacht(v.id, eintraege) }))
    .sort((a, b) => {
      if (!a.zuletzt !== !b.zuletzt) return a.zuletzt ? 1 : -1;
      if (!a.zuletzt) return String(b.vorlage.erstellt_am || "").localeCompare(String(a.vorlage.erstellt_am || ""));
      return reihenfolge(b.zuletzt).localeCompare(reihenfolge(a.zuletzt));
    });
}

/**
 * Letzter Durchlauf eines Vorlagen-Blocks: der letzte fertige Eintrag, in dem er vorkam (`vorlage_block_id`), sonst
 * null. Ein beim letzten Start abgewählter Block nimmt so seinen letzten echten Durchlauf. Wurde die Vorlage danach
 * in der Verwaltung geändert (`werte_geaendert_am`), ebenfalls null: Dann gelten die Werte aus der Vorlage.
 * @returns {object|null} der Block im Eintrag
 */
export function letzterDurchlauf(v, blockId, eintraege) {
  let best = null;
  for (const e of eintraege) {
    if (e.status !== "fertig") continue;
    const block = (e.bloecke || []).find((b) => b.vorlage_block_id === blockId);
    if (block && (!best || reihenfolge(e) > reihenfolge(best.e))) best = { e, block };
  }
  if (!best || (v.werte_geaendert_am && v.werte_geaendert_am > (best.e.endzeit || ""))) return null;
  return best.block;
}

/**
 * Zeilen einer Übung beim Start (Abschnitt 11). Die Zahl der Zeilen bestimmt immer die Vorlage. Mit letztem Durchlauf
 * (`gemacht`): Seine Sätze füllen die Zeilen der Reihe nach, Aufwärmsätze und übrige Sätze getrennt; was übrig bleibt,
 * wurde nicht gemacht: leer, `zuletzt_offen`, Werte der Vorlage als `platzhalter`.
 */
function zeilenBeimStart(zeilen, gemacht, neueId) {
  const rest = { warm: (gemacht || []).filter((d) => d.aufwaermsatz), satz: (gemacht || []).filter((d) => !d.aufwaermsatz) };
  return zeilen.map((z) => {
    const zeile = { id: neueId(), werte: { ...(z.werte || {}) }, aufwaermsatz: !!z.aufwaermsatz, abgehakt_am: null };
    if (!gemacht) return zeile;
    const d = rest[z.aufwaermsatz ? "warm" : "satz"].shift();
    if (d) return { ...zeile, werte: { ...(d.werte || {}) } };
    return { ...zeile, werte: {}, zuletzt_offen: true, ...(hatWert(z.werte) ? { platzhalter: { ...z.werte } } : {}) };
  });
}

/** Runden: Die Werte kommen aus der ersten vollen Runde. Gab es keine, gelten die der Vorlage (null). */
function volleRunden(gemacht) {
  const voll = (gemacht || []).filter((d) => !d.teilrunde);
  return voll.length ? voll : null;
}

/**
 * Aufbau für den Start aus einer Vorlage: die gewählten Blöcke mit neuen IDs und Verweis `vorlage_block_id`,
 * alle Zeilen offen mit den Werten vom letzten Durchlauf je Block, sonst aus der Vorlage. `je_seite` kommt aus der
 * Übung (`uebungMit`). Die übrigen Blöcke stehen in `abgewaehlt`. Das Workout trägt den Namen der Vorlage.
 * @returns {{ bloecke: object[], vorlage_id: string, abgewaehlt: string[], name?: string }}
 */
export function aufbauAusVorlage(v, blockIds, neueId, uebungMit = () => null, eintraege = []) {
  const bloecke = (v.bloecke || []).filter((b) => blockIds.includes(b.id)).map((b) => {
    const { id, uebungen, ...rest } = b;
    const durchlauf = letzterDurchlauf(v, id, eintraege);
    const gesehen = {}; // dieselbe Übung zweimal im Block: über die Reihenfolge zuordnen
    return { ...rest, id: neueId(), vorlage_block_id: id, uebungen: nummeriere((uebungen || []).map((x) => {
      const n = gesehen[x.uebung_id] = (gesehen[x.uebung_id] ?? -1) + 1;
      const gemacht = durchlauf ? (durchlauf.uebungen || []).filter((y) => y.uebung_id === x.uebung_id)[n]?.durchgaenge || [] : null;
      return { id: neueId(), position: x.position, uebung_id: x.uebung_id, je_seite: !!uebungMit(x.uebung_id)?.je_seite,
        durchgaenge: zeilenBeimStart(x.zeilen || [], istRundenFormat(b.format) ? volleRunden(gemacht) : gemacht, neueId) };
    })) };
  });
  const a = { bloecke: nummeriere(bloecke), vorlage_id: v.id, abgewaehlt: (v.bloecke || []).map((b) => b.id).filter((id) => !blockIds.includes(id)) };
  if (text(v.name)) a.name = text(v.name);
  return a;
}

/** Zahl der Einträge, die auf die Vorlage verweisen (auch ein laufendes Workout). */
export const anzahlEintraegeAus = (vorlageId, eintraege) => eintraege.filter((e) => e.vorlage_id === vorlageId).length;

/**
 * „Löschen“: Verweisen Einträge auf die Vorlage, wird sie nur archiviert, sonst wirklich gelöscht (Abschnitt 11).
 * @returns {{ schreiben: object[], archiviert: boolean }}
 */
export function planeVorlageLoeschen(v, eintraege, { zeit }) {
  if (anzahlEintraegeAus(v.id, eintraege)) return { schreiben: [{ sammlung: "vorlagen", daten: { ...v, archiviert: true, geaendert_am: zeit } }], archiviert: true };
  return { schreiben: [{ sammlung: "vorlagen", id: v.id, loeschen: true }], archiviert: false };
}

// ---------- Frage nach dem Abschluss: „Als Vorlage speichern?“ (Abschnitt 11, Etappe C, Teilschritt 3) ----------

/** Wie oft kommt jede Übung im Block vor, mit ihren Zeilenzahlen: Map uebung_id → [Zeilen, Zeilen …] */
function zeilenJeUebung(uebungen, feld) {
  const m = new Map();
  for (const x of uebungen || []) m.set(x.uebung_id, [...(m.get(x.uebung_id) || []), (x[feld] || []).length]);
  return m;
}

/** Andere Vorgaben (Runden, Zeiten)? */
const rahmenAnders = (a, b) => [...new Set([...Object.keys(a || {}), ...Object.keys(b || {})])].some((k) => (a?.[k] ?? 0) !== (b?.[k] ?? 0));

/**
 * Worin weicht der geplante Aufbau eines Workouts (mit offenen Zeilen) von seiner Vorlage ab? Zählt: Block, Übung oder
 * Zeile hinzugefügt oder gelöscht, Format, Ablauf oder Vorgaben (Runden, Zeiten) geändert. Zählt nicht: Werte, Haken, beim Start abgewählte Blöcke.
 * Nach „Workout wiederholen“ (kein `abgewaehlt` am Eintrag) zählt nichts, was fehlt: Der Tag war womöglich kürzer.
 * @returns {{ art: string, uebung_id?: string, ist?: number, soll?: number, block?: object }[]}
 */
export function abweichungen(e, v) {
  const wiederholung = !Array.isArray(e.abgewaehlt);
  const out = [];
  const da = (e.bloecke || []).filter((b) => (b.uebungen || []).length).map(eineRunde);
  for (const b of da) {
    const vb = (v.bloecke || []).find((x) => x.id === b.vorlage_block_id);
    if (!vb) { out.push({ art: "block_neu", block: b }); continue; }
    if (b.format !== vb.format) out.push({ art: "format", block: b });
    else if (!wiederholung && rahmenAnders(b.rahmen, vb.rahmen)) out.push({ art: "rahmen", block: b, vorher: vb });
    if ((b.ablauf || "nacheinander") !== (vb.ablauf || "nacheinander")) out.push({ art: "ablauf", block: b });
    const ist = zeilenJeUebung(b.uebungen, "durchgaenge"), soll = zeilenJeUebung(vb.uebungen, "zeilen");
    for (const uebung_id of new Set([...soll.keys(), ...ist.keys()])) {
      const i = ist.get(uebung_id) || [], s = soll.get(uebung_id) || [];
      for (let n = 0; n < Math.max(i.length, s.length); n++) {
        if (n >= s.length) out.push({ art: "uebung_neu", uebung_id });
        else if (n >= i.length) { if (!wiederholung) out.push({ art: "uebung_weg", uebung_id }); }
        else if (i[n] > s[n] || (i[n] < s[n] && !wiederholung)) out.push({ art: "zeilen", uebung_id, ist: i[n], soll: s[n] });
      }
    }
  }
  if (!wiederholung) for (const vb of v.bloecke || []) {
    if (!e.abgewaehlt.includes(vb.id) && !da.some((b) => b.vorlage_block_id === vb.id)) out.push({ art: "block_weg", block: vb });
  }
  return out;
}

/**
 * Fragt die App nach dem Abschluss „Als Vorlage speichern?“ `geplant` ist das Workout vor dem Verwerfen der offenen Zeilen.
 * „Vorlage aktualisieren“ gibt es nur nach einem Start aus „Meine Workouts“ und nur, wenn die Vorlage noch sichtbar ist.
 * @returns {null | { vorlage: object|null, aktualisieren: boolean, abweichungen: object[] }} null: keine Frage
 */
export function vorlagenFrage(geplant, vorlagen) {
  if (!(geplant?.bloecke || []).some((b) => (b.uebungen || []).length)) return null;
  const vorlage = geplant.vorlage_id ? (vorlagen || []).find((v) => v.id === geplant.vorlage_id) || null : null;
  if (!vorlage) return { vorlage: null, aktualisieren: false, abweichungen: [] };
  const ab = abweichungen(geplant, vorlage);
  return ab.length ? { vorlage, aktualisieren: Array.isArray(geplant.abgewaehlt) && !vorlage.archiviert, abweichungen: ab } : null;
}

/** Vorschlag für den Namen einer neuen Vorlage: Ist er unter „Meine Workouts“ schon vergeben, mit Zahl dahinter. */
export function freierName(name, vorlagen) {
  const n = text(name);
  const vergeben = new Set((vorlagen || []).filter((v) => !v.archiviert).map((v) => text(v.name).toLowerCase()));
  if (!n || !vergeben.has(n.toLowerCase())) return n;
  let i = 2;
  while (vergeben.has(`${n} ${i}`.toLowerCase())) i++;
  return `${n} ${i}`;
}

/** Eintrag mit den Block-IDs der Vorlage: So zählt das Workout als ihr Durchlauf. `idJeBlock`: Block im Eintrag → Block der Vorlage. */
const mitVorlage = (e, vorlage_id, idJeBlock, zeit) => ({ ...e, vorlage_id, geaendert_am: zeit,
  bloecke: (e.bloecke || []).map((b) => (idJeBlock.has(b.id) ? { ...b, vorlage_block_id: idJeBlock.get(b.id) } : b)) });

/**
 * „Als Vorlage speichern“ / „Neue Vorlage anlegen“: Vorlage aus dem geplanten Aufbau; das fertige Workout
 * (`eintrag`) verweist danach auf sie und zählt als ihr erster Durchlauf.
 */
export function planeNeueVorlage(geplant, eintrag, name, { zeit, neueId }) {
  const { vorlage } = planeVorlageAusEntwurf({ bloecke: geplant.bloecke, name }, { zeit, neueId });
  const quelle = geplant.bloecke.filter((b) => (b.uebungen || []).length);
  const { abgewaehlt: _a, ...rest } = eintrag; // gehörte zur alten Vorlage
  const e = mitVorlage(rest, vorlage.id, new Map(quelle.map((b, i) => [b.id, vorlage.bloecke[i].id])), zeit);
  return { schreiben: [{ sammlung: "vorlagen", daten: vorlage }, { sammlung: "eintraege", daten: e }], vorlage, eintrag: e };
}

/**
 * „Vorlage aktualisieren“: Der geplante Aufbau ersetzt den bisherigen. Bekannte Blöcke behalten ihre ID, beim Start
 * abgewählte bleiben an ihrer Stelle erhalten. Name und `werte_geaendert_am` bleiben unverändert.
 */
export function planeVorlageAktualisieren(v, geplant, eintrag, { zeit, neueId }) {
  const quelle = (geplant.bloecke || []).filter((b) => (b.uebungen || []).length);
  if (!quelle.length) throw new Error("Das Training hat keinen Block.");
  const alt = (v.bloecke || []).map((b) => b.id);
  const idJeBlock = new Map(quelle.map((b) => [b.id, alt.includes(b.vorlage_block_id) ? b.vorlage_block_id : neueId()]));
  const bloecke = quelle.map((b) => vorlagenBlock(b, idJeBlock.get(b.id), neueId));
  v.bloecke.forEach((b, i) => {
    if (!(geplant.abgewaehlt || []).includes(b.id) || bloecke.some((x) => x.id === b.id)) return;
    // hinter den nächsten Vorgänger aus der Vorlage, der noch da ist, sonst an den Anfang
    const davor = alt.slice(0, i).reverse().find((id) => bloecke.some((x) => x.id === id));
    bloecke.splice(davor ? bloecke.findIndex((x) => x.id === davor) + 1 : 0, 0, b);
  });
  const vorlage = { ...v, bloecke: nummeriere(bloecke), geaendert_am: zeit };
  const e = mitVorlage(eintrag, v.id, idJeBlock, zeit);
  return { schreiben: [{ sammlung: "vorlagen", daten: vorlage }, { sammlung: "eintraege", daten: e }], vorlage, eintrag: e };
}

// ---------- Vorlagen in der Verwaltung (Abschnitt 11, Etappe D, Teilschritt 2) ----------

/** Vorlage zum Bearbeiten öffnen: ganzer Aufbau mit den Werten, mit denen der nächste Start tatsächlich beginnt. */
export const vorlageOeffnen = (v, neueId, uebungMit, eintraege) =>
  ({ bloecke: aufbauAusVorlage(v, (v.bloecke || []).map((b) => b.id), neueId, uebungMit, eintraege).bloecke });

/**
 * „Speichern“ in der Verwaltung. `v` null: neue Vorlage. `vorher`: die Blöcke beim Öffnen. Geänderte Blöcke oder Werte
 * setzen `werte_geaendert_am`, der nächste Start beginnt dann mit den Werten aus der Vorlage. Ein neuer Name allein nicht:
 * Der letzte Durchlauf bleibt gültig. Bekannte Blöcke behalten ihre ID.
 * @returns {{ schreiben: object[], vorlage: object }} `schreiben` leer: nichts geändert
 */
export function planeVorlageBearbeitet(v, vorher, kopie, name, { zeit, neueId }) {
  if (!v) return planeVorlageAusEntwurf({ bloecke: kopie.bloecke, name }, { zeit, neueId });
  const quelle = (kopie.bloecke || []).filter((b) => (b.uebungen || []).length);
  if (!quelle.length) throw new Error("Erst einen Block hinzufügen.");
  const { name: alterName, ...rest } = v;
  const neu = { ...rest, ...(text(name) ? { name: text(name) } : {}) };
  const aufbauNeu = JSON.stringify(kopie.bloecke) !== JSON.stringify(vorher);
  if (!aufbauNeu && text(name) === text(alterName)) return { schreiben: [], vorlage: v };
  neu.geaendert_am = zeit;
  if (aufbauNeu) {
    neu.bloecke = nummeriere(quelle.map((b) => vorlagenBlock(b, b.vorlage_block_id || neueId(), neueId)));
    neu.werte_geaendert_am = zeit;
  }
  return { schreiben: [{ sammlung: "vorlagen", daten: neu }], vorlage: neu };
}
