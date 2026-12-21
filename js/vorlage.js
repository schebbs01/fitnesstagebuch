// Vorlagen, „Meine Workouts“ (Datenmodell, Abschnitt 11; Etappe C).
// Reine Rechenlogik ohne Firebase und ohne Seite, damit die automatischen Tests sie prüfen können.
// Kein Feld darf `undefined` sein (Firestore lehnt das ab).

const nummeriere = (liste) => liste.map((x, i) => ({ ...x, position: i }));
const text = (s) => String(s || "").trim();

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
    bloecke: nummeriere(bloecke.map((b) => {
      const block = { id: neueId(), position: 0, format: b.format, ablauf: b.ablauf || "nacheinander",
        uebungen: nummeriere(b.uebungen.map((x) => ({ id: neueId(), position: 0, uebung_id: x.uebung_id,
          zeilen: (x.durchgaenge || []).map((d) => ({ id: neueId(), werte: { ...(d.werte || {}) }, aufwaermsatz: !!d.aufwaermsatz })) }))) };
      if (text(b.bezeichnung)) block.bezeichnung = text(b.bezeichnung);
      if (text(b.notiz)) block.notiz = text(b.notiz);
      return block;
    })),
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
 * Aufbau für den Start aus einer Vorlage: die gewählten Blöcke mit neuen IDs und Verweis `vorlage_block_id`,
 * die Zeilen offen mit den Werten aus der Vorlage. `je_seite` kommt aus der Übung (`uebungMit`).
 * Die übrigen Blöcke stehen in `abgewaehlt`. Das Workout trägt den Namen der Vorlage.
 * @returns {{ bloecke: object[], vorlage_id: string, abgewaehlt: string[], name?: string }}
 */
export function aufbauAusVorlage(v, blockIds, neueId, uebungMit = () => null) {
  const bloecke = (v.bloecke || []).filter((b) => blockIds.includes(b.id)).map((b) => {
    const { id, uebungen, ...rest } = b;
    return { ...rest, id: neueId(), vorlage_block_id: id, uebungen: nummeriere((uebungen || []).map((x) => ({
      id: neueId(), position: x.position, uebung_id: x.uebung_id, je_seite: !!uebungMit(x.uebung_id)?.je_seite,
      durchgaenge: (x.zeilen || []).map((z) => ({ id: neueId(), werte: { ...(z.werte || {}) }, aufwaermsatz: !!z.aufwaermsatz, abgehakt_am: null })),
    }))) };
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
