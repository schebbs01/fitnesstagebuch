// Oberfläche des Fitness-Tagebuchs. Etappe A: Anmeldung, Spiegelung, Sicherung (Teilschritt 1),
// Trainingsarten und Übungen (Teilschritt 2).
import * as sp from "./speicher.js";
import { SCHEMA_VERSION, vergleicheVersion, hebeAn } from "./schema.js";
import { SAMMLUNGEN, leererBestand, baueSicherung, exportDateiname, liesSicherung, zaehle, planeErsetzen, neuesterTag } from "./sicherung.js";
import { sicherungsStand, datumLang, zeitpunktKurz } from "./anzeige.js";
import { APP_VERSION, NUR_KONTO, kontoErlaubt } from "./version.js";
import * as stamm from "./stamm.js";

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const ls = {
  get(k) { try { return localStorage.getItem("ft-" + k); } catch (_) { return null; } },
  set(k, v) { try { v == null ? localStorage.removeItem("ft-" + k) : localStorage.setItem("ft-" + k, v); } catch (_) { /* ohne Speicher weiter */ } },
};

// ---------- Zustand ----------
const st = {
  nutzer: undefined,          // undefined: Anmeldung wird noch geprüft; null: nicht angemeldet
  bestand: leererBestand(),
  spiegel: {},                // je Sammlung: { offeneIds, offen }
  geladen: new Set(),         // Sammlungen, deren erster Stand da ist
  schema: { status: "pruefe", text: "" }, // pruefe | ok | wartet_netz | umstellung | zu_neu | fehler
  ansicht: "heute",           // heute | verwalten | wiederherstellen | formular
  reiter: "uebungen",         // Verwalten: uebungen | trainingsarten | sicherung
  form: null,                 // offenes Formular für Übung oder Trainingsart (siehe „Formulare“)
  dauerhaft: true,
  abmeldenFragen: false,
  wh: null,                   // Wiederherstellen: { phase, kopien, quelle, fehler, kopieAngelegt }
};
let beendeSpiegelung = null;

/** Schreiben ist nur erlaubt, wenn der Datenstand geprüft ist und zur App passt. */
export const darfSchreiben = () => st.schema.status === "ok" && kontoErlaubt(st.nutzer?.email);

// ---------- Meldung unten ----------
function melde(text, { knopf, aktion, dauer = 3500 } = {}) {
  const m = $("meldung");
  m.innerHTML = `<span>${esc(text)}</span>${knopf ? `<button type="button">${esc(knopf)}</button>` : ""}`;
  if (knopf) m.querySelector("button").onclick = () => { m.hidden = true; aktion(); };
  m.hidden = false;
  clearTimeout(melde.t);
  if (dauer) melde.t = setTimeout(() => (m.hidden = true), dauer);
}

// ---------- Spiegelung und Sicherungsstand ----------
function offenInsgesamt() {
  return SAMMLUNGEN.some((s) => st.spiegel[s]?.offen || st.spiegel[s]?.offeneIds.length);
}
function aktuellerStand() {
  const offeneEintraege = st.spiegel.eintraege?.offeneIds.length || 0;
  const offeneSonstige = SAMMLUNGEN.filter((s) => s !== "eintraege").reduce((n, s) => n + (st.spiegel[s]?.offeneIds.length || 0), 0);
  const seit = ls.get("offen-seit");
  return sicherungsStand({
    offeneEintraege, offeneSonstige, offen: offenInsgesamt(), online: navigator.onLine,
    offenSeit: seit ? Number(seit) : null, dauerhaft: st.dauerhaft,
  });
}
function merkeOffenSeit() {
  if (offenInsgesamt()) { if (!ls.get("offen-seit")) ls.set("offen-seit", String(Date.now())); }
  else ls.set("offen-seit", null);
}

function starteSpiegelung() {
  beendeSpiegelung = sp.beobachteBestand(st.nutzer.uid, (m) => {
    st.bestand[m.sammlung] = m.docs;
    st.spiegel[m.sammlung] = { offeneIds: m.offeneIds, offen: m.offen };
    st.geladen.add(m.sammlung);
    merkeOffenSeit();
    if (m.vomServer && !offenInsgesamt()) ls.set("abgleich", new Date().toISOString());
    zeichneHintergrund();
  }, (e) => melde("Spiegelung: " + sp.fehlerText(e)));
}

// ---------- Schemaversion prüfen und umstellen (Datenmodell, Abschnitt 13) ----------
function setzeSchemaStatus(status, text = "") { st.schema = { status, text }; zeichneHintergrund(); }

async function pruefeSchema() {
  const uid = st.nutzer.uid;
  if (!kontoErlaubt(st.nutzer.email)) return setzeSchemaStatus("falsches_konto");
  setzeSchemaStatus("pruefe");
  try {
    const { version, vomServer } = await sp.leseSchema(uid);
    const lage = vergleicheVersion(version);
    if (lage === "gleich") return setzeSchemaStatus("ok");
    if (lage === "zu_neu") return setzeSchemaStatus("zu_neu");
    if (lage === "ungueltig") return setzeSchemaStatus("fehler", `Die Schemaversion in der Cloud ist ungültig (${version}).`);
    if (!vomServer) return setzeSchemaStatus("wartet_netz");
    if (lage === "neu") {
      await sp.setzeSchema(uid, SCHEMA_VERSION);
      return setzeSchemaStatus("ok");
    }
    // Ältere Version in der Cloud: Kopie, umstellen, zuletzt die Version setzen.
    setzeSchemaStatus("umstellung");
    const bestand = await sp.leseBestandVomServer(uid);
    await sp.legeKopieAn(uid, {
      konto: st.nutzer.email, schemaVersion: version, bestand,
      anlass: `vor Umstellung auf Schemaversion ${SCHEMA_VERSION}`,
    });
    const neu = hebeAn(bestand, version);
    await sp.fuehreAus(uid, planeErsetzen(bestand, neu));
    await sp.setzeSchema(uid, SCHEMA_VERSION);
    setzeSchemaStatus("ok");
    melde(`Daten auf Schemaversion ${SCHEMA_VERSION} umgestellt. Vorher wurde eine Kopie angelegt.`, { dauer: 6000 });
  } catch (e) {
    setzeSchemaStatus(navigator.onLine ? "fehler" : "wartet_netz", sp.fehlerText(e));
  }
}

function schemaHinweis() {
  const s = st.schema;
  const box = (titel, text, knopf) => `<div class="hinweis" role="alert"><b>${esc(titel)}</b><span>${esc(text)}</span>${knopf || ""}</div>`;
  switch (s.status) {
    case "falsches_konto": return box("Falsches Konto", `Angemeldet ist ${st.nutzer.email}. Diese Fassung der App ist nur zum Ausprobieren im Testkonto ${NUR_KONTO} da und speichert in keinem anderen Konto etwas. Bitte unter „Verwalten“ im Reiter „Sicherung“ abmelden und mit dem Testkonto anmelden.`);
    case "pruefe": return `<p class="small">Datenstand wird geprüft …</p>`;
    case "wartet_netz": return box("Wartet auf Internet", "Die App muss den Datenstand einmal mit der Cloud abgleichen. Bis dahin wird nichts gespeichert.");
    case "umstellung": return box("Daten werden umgestellt", "Vorher entsteht eine Kopie. Bitte die App offen lassen.");
    case "zu_neu": return box("Update nötig", "Die Daten stammen von einer neueren Fassung der App. Bitte die App schließen und neu öffnen, damit das Update lädt. Bis dahin wird nichts gespeichert.");
    case "fehler": return box("Datenstand nicht geprüft", s.text + " Bis dahin wird nichts gespeichert.",
      `<button class="btn secondary" data-a="schemaErneut">Erneut versuchen</button>`);
    default: return "";
  }
}

// ---------- Ansichten ----------
function vAnmeldung() {
  return `
  <header><div class="eyebrow">Fitness-Tagebuch</div><h1>Anmelden</h1></header>
  <form class="form" id="anmeldeformular">
    <label class="feld"><span class="lbl">E-Mail</span>
      <input class="textin" id="a-mail" type="email" autocomplete="username" inputmode="email" required></label>
    <label class="feld"><span class="lbl">Passwort</span>
      <input class="textin" id="a-pass" type="password" autocomplete="current-password" required></label>
    <button class="btn big primary" type="submit">Anmelden</button>
    <p class="small">Die Anmeldung braucht einmal Internet. Danach bleibt die App angemeldet, auch offline.</p>
  </form>
  <div class="spacer"></div>`;
}

function sicherungsZeile() {
  const s = aktuellerStand();
  return `<p class="backup ${s.stufe}"><span class="dot"></span>${esc(s.text)}</p>`;
}

function vHeute() {
  const n = st.bestand.eintraege.length;
  return `
  <header class="hrow"><div><div class="eyebrow">${esc(datumLang(new Date()))}${NUR_KONTO ? ` · ${kontoErlaubt(st.nutzer.email) ? "Testkonto" : "falsches Konto"}` : ""}</div><h1>Heute</h1></div>
    <button class="ghost" data-a="verwalten">Verwalten</button></header>
  ${schemaHinweis()}
  <section class="sec"><div class="eyebrow">Zuletzt</div>
    <p class="small">${st.geladen.has("eintraege") ? (n ? `${n} ${n === 1 ? "Eintrag" : "Einträge"} gespeichert.` : "Noch keine Einträge.") : "Lädt …"}</p>
    ${sicherungsZeile()}</section>
  <div class="spacer"></div>
  <p class="fuss">Fassung ${esc(APP_VERSION)} · Schemaversion ${SCHEMA_VERSION}</p>`;
}

function vVerwalten() {
  const reiter = (k, l) => `<button data-a="reiter" data-v="${k}" aria-pressed="${st.reiter === k}">${l}</button>`;
  const inhalt = { uebungen: vReiterUebungen, trainingsarten: vReiterTrainingsarten, sicherung: vReiterSicherung }[st.reiter]();
  return `
  <header class="bar"><button class="link" data-a="heute">‹ Zurück</button><h2>Verwalten</h2><span></span></header>
  <div class="tabs">${reiter("uebungen", "Übungen")}${reiter("trainingsarten", "Trainingsarten")}${reiter("sicherung", "Sicherung")}</div>
  ${schemaHinweis()}
  ${inhalt}`;
}

const taName = (id) => st.bestand.trainingsarten.find((t) => t.id === id)?.name || "ohne Trainingsart";

function vReiterUebungen() {
  const sichtbar = stamm.sichtbareUebungen(st.bestand);
  const gruppen = [...st.bestand.trainingsarten].sort(stamm.nachName).map((ta) => {
    const xs = sichtbar.filter((u) => u.trainingsart_id === ta.id).sort(stamm.nachName);
    if (!xs.length) return "";
    return `<div class="ghead">${esc(ta.name)}</div>` + xs.map((u) => `<button class="zeile" data-a="uebungBearbeiten" data-id="${esc(u.id)}">
      <span class="stack"><b>${esc(u.name)}</b><span class="sub">${esc(stamm.messgroessenText(u.messgroessen))}${u.je_seite ? " · je Seite" : ""}</span></span>
      <span class="go">Bearbeiten</span></button>`).join("");
  }).join("");
  const geladen = st.geladen.has("uebungen") && st.geladen.has("trainingsarten");
  return `
  <div class="zeilen">${!geladen ? `<p class="small">Lädt …</p>` : gruppen || `<p class="small">Noch keine Übungen.</p>`}</div>
  <p class="small">Eigenständige Trainingsarten wie Laufen stehen unter „Trainingsarten“.</p>
  <div class="spacer"></div>
  <div class="actions"><button class="btn big primary" data-a="uebungNeu" ${darfSchreiben() ? "" : "disabled"}>Neue Übung</button></div>`;
}

function vReiterTrainingsarten() {
  const zeilen = [...st.bestand.trainingsarten].sort(stamm.nachName).map((ta) => {
    const versteckt = stamm.versteckteUebung(ta, st.bestand.uebungen);
    const n = st.bestand.uebungen.filter((u) => u.trainingsart_id === ta.id).length;
    const sub = versteckt ? "eigenständig · " + stamm.messgroessenText(versteckt.messgroessen) : `${n} ${n === 1 ? "Übung" : "Übungen"}`;
    return `<button class="zeile" data-a="taBearbeiten" data-id="${esc(ta.id)}">
      <span class="stack"><b>${esc(ta.name)}</b><span class="sub">${esc(sub)}${ta.auf_startseite ? " · auf der Startseite" : ""}</span></span>
      <span class="go">Bearbeiten</span></button>`;
  }).join("");
  return `
  <p class="small">Eine Trainingsart ist die Sportart. Krafttraining besteht aus Übungen, Laufen steht für sich (eigenständig).</p>
  <div class="zeilen">${!st.geladen.has("trainingsarten") ? `<p class="small">Lädt …</p>` : zeilen || `<p class="small">Noch keine Trainingsarten.</p>`}</div>
  <div class="spacer"></div>
  <div class="actions"><button class="btn big primary" data-a="taNeu" ${darfSchreiben() ? "" : "disabled"}>Neue Trainingsart</button></div>`;
}

function vReiterSicherung() {
  const s = aktuellerStand();
  const offen = offenInsgesamt();
  const alleGeladen = SAMMLUNGEN.every((x) => st.geladen.has(x));
  const abmelden = offen
    ? `<p class="small">Abmelden geht erst, wenn alles gesichert ist.</p>`
    : st.abmeldenFragen
      ? `<div class="hinweis"><span>Wirklich abmelden? Auf diesem Gerät bleiben die Daten, in der Cloud ändert sich nichts.</span>
          <div class="zeilen"><button class="btn danger" data-a="abmeldenJa">Abmelden</button><button class="btn secondary" data-a="abmeldenNein">Angemeldet bleiben</button></div></div>`
      : `<button class="link warn" style="align-self:flex-start" data-a="abmeldenFrage">Abmelden</button>`;
  return `
  <section class="sec">
    <div class="karte">
      <dl class="angaben">
        <dt>Angemeldet als</dt><dd>${esc(st.nutzer.email)}</dd>
        <dt>Spiegelung</dt><dd class="${s.stufe === "ok" ? "gut" : "schlecht"}">${esc(s.text)}</dd>
        <dt>Internet</dt><dd>${navigator.onLine ? "verbunden" : "offline"}</dd>
        <dt>Letzter Abgleich</dt><dd>${esc(zeitpunktKurz(ls.get("abgleich")))}</dd>
        <dt>Speicher dauerhaft</dt><dd class="${st.dauerhaft ? "gut" : "schlecht"}">${st.dauerhaft ? "ja" : "nein"}</dd>
        <dt>Datenstand</dt><dd>Schemaversion ${SCHEMA_VERSION}${st.schema.status === "ok" ? "" : " (nicht geprüft)"}</dd>
        <dt>App-Fassung</dt><dd>${esc(APP_VERSION)}</dd>
      </dl>
      <button class="btn secondary" data-a="export" ${alleGeladen ? "" : "disabled"}>JSON herunterladen</button>
      <button class="btn secondary" data-a="whStart" ${kontoErlaubt(st.nutzer.email) ? "" : "disabled"}>Wiederherstellen</button>
    </div>
    ${abmelden}
  </section>
  <div class="spacer"></div>`;
}

// ---------- Formulare: Übung und Trainingsart ----------
// Das Namensfeld wird nie neu gezeichnet, solange das Formular offen ist (sonst schließt sich am iPhone
// die Tastatur mitten im Tippen). Alles Übrige steht in #form-rest und wird bei Bedarf allein erneuert.

const chip = (aktion, wert, gedrueckt, text, extra = "") =>
  `<button class="chip" data-a="${aktion}" data-v="${esc(wert)}" aria-pressed="${!!gedrueckt}" ${extra}>${text}</button>`;
const schalter = (aktion, an, titel, erklaerung, gesperrt = false) =>
  `<button class="toggle" data-a="${aktion}" aria-pressed="${!!an}" ${gesperrt ? "disabled" : ""}><span>${esc(titel)}<small>${esc(erklaerung)}</small></span><span class="sw"></span></button>`;
const messgroessenChips = (aktion, liste) =>
  `<div class="chips">${stamm.MESSGROESSEN.map((k) => chip(aktion, k, liste.includes(k), stamm.MESSGROESSE_NAME[k])).join("")}</div>`;

/** Darf „Eigenständig: Name“ angeboten werden? Nur beim Anlegen und wenn es noch keine Trainingsart mit dem Namen gibt. */
function eigenAngebot(f) {
  const n = f.name.trim();
  return f.neu && !!n && !st.bestand.trainingsarten.some((t) => stamm.vergleichsName(t.name) === stamm.vergleichsName(n));
}

function aehnlichHinweis(f) {
  if (!f.name.trim()) return "";
  if (f.art === "trainingsart") {
    const gleich = stamm.aehnlicheNamen(f.name, st.bestand.trainingsarten, f.id);
    return gleich.length ? `<p class="aehnlich">Ähnlich: ${gleich.map((t) => `„${esc(t.name)}“`).join(", ")} gibt es schon.</p>` : "";
  }
  const gleich = stamm.aehnlicheNamen(f.name, st.bestand.uebungen, f.id);
  if (!gleich.length) return "";
  return `<p class="aehnlich">Ähnlich: ${gleich.map((u) => stamm.istVersteckt(u, st.bestand)
    ? `„${esc(u.name)}“ gibt es schon als eigenständige Trainingsart`
    : `„${esc(u.name)}“ gibt es schon (${esc(taName(u.trainingsart_id))})`).join(", ")}.</p>`;
}

function uebungFormRest(f) {
  const vor = stamm.voreingestellteTrainingsart(st.bestand);
  const tas = [...st.bestand.trainingsarten].sort(stamm.nachName);
  // Auswahlliste statt Knöpfen: bleibt auch mit vielen Trainingsarten übersichtlich (am iPhone als Auswahlrad).
  const option = (wert, text) => `<option value="${esc(wert)}" ${f.trainingsart_id === wert ? "selected" : ""}>${esc(text)}</option>`;
  const taAuswahl = `<select class="textin auswahl" id="f-ta" data-b="trainingsart">
      ${f.trainingsart_id ? "" : `<option value="" selected disabled>Bitte wählen</option>`}
      ${tas.map((t) => option(t.id, t.name + (t.eigenstaendig ? " (eigenständig)" : "") + (f.neu && t.id === vor ? " · zuletzt" : ""))).join("")}
      ${eigenAngebot(f) ? option("eigen", `Eigenständig: „${f.name.trim()}“ als eigene Trainingsart`) : ""}
      <option value="__neu">Neue Trainingsart anlegen …</option>
    </select>`;
  const hindernis = f.neu ? null : stamm.loeschHindernisUebung(f.id, st.bestand);
  const anzahl = f.neu ? 0 : stamm.anzahlEintraegeMit(f.id, st.bestand.eintraege);
  const jeSeiteGesperrt = anzahl > 0;
  const fertig = f.name.trim() && f.messgroessen.length && f.trainingsart_id;
  return `
    ${aehnlichHinweis(f)}
    <label class="feld" for="f-ta"><span class="lbl">Gehört zu Trainingsart</span>${taAuswahl}</label><div>
      ${f.trainingsart_id === "eigen" ? `<p class="small">Es entsteht die Trainingsart „${esc(f.name.trim())}“, die für sich steht, wie Laufen. Sie erscheint dann unter „Trainingsarten“.</p>` : ""}</div>
    <div class="feld"><span class="lbl">Was wird erfasst?</span>${messgroessenChips("fMg", f.messgroessen)}
      ${f.neu ? "" : `<p class="small">Abwählen blendet nur aus. Gespeicherte Werte bleiben erhalten.</p>`}</div>
    ${f.trainingsart_id === "eigen" ? "" : schalter("fJeSeite", f.je_seite, "Je Seite", "Einseitige Übung, gezählt wird für beide Seiten.", jeSeiteGesperrt)}
    ${jeSeiteGesperrt ? `<p class="small">„Je Seite“ lässt sich nicht mehr ändern, weil die Übung schon in ${anzahl} ${anzahl === 1 ? "Eintrag" : "Einträgen"} steckt. Das geht ab Etappe D, dann mit der Frage, ob die bisherigen Einträge mitgeändert werden.</p>` : ""}
    ${f.neu ? "" : `<p class="small">Umbenennen und Wechsel der Trainingsart wirken auch auf alte Einträge.</p>`}
    <div class="spacer"></div>
    ${f.neu ? "" : loeschBereich(f, "Übung", hindernis, "fLoeschen")}
    <div class="actions"><button class="btn big primary" data-a="fSpeichern" ${fertig && darfSchreiben() ? "" : "disabled"}>${f.neu ? "Anlegen" : "Speichern"}</button></div>`;
}

/** Löschen mit Rückfrage. Geht es nicht (Verweise), steht dort warum. */
function loeschBereich(f, was, hindernis, aktion) {
  if (hindernis) return `<p class="small">${esc(hindernis)}</p>`;
  if (!f.loeschFrage) return `<button class="link warn" style="align-self:center" data-a="loeschFrage" ${darfSchreiben() ? "" : "disabled"}>${was} löschen</button>`;
  return `<div class="hinweis"><span>„${esc(f.name.trim() || f.altName)}“ wirklich löschen? Sie wird nicht verwendet und verschwindet ganz.</span>
    <div class="zeilen"><button class="btn danger" data-a="${aktion}">Löschen</button><button class="btn secondary" data-a="loeschNein">Behalten</button></div></div>`;
}

function taFormRest(f) {
  const versteckt = f.neu ? null : stamm.versteckteUebung(st.bestand.trainingsarten.find((t) => t.id === f.id), st.bestand.uebungen);
  const eigen = f.neu ? f.eigenstaendig : !!versteckt;
  const distanz = eigen ? f.messgroessen.includes("distanz_m") : stamm.hatDistanz(f.id, st.bestand.uebungen);
  const andere = st.bestand.trainingsarten.find((t) => t.auf_startseite && t.id !== f.id);
  const fertig = f.name.trim() && (!eigen || f.messgroessen.length);
  return `
    ${aehnlichHinweis(f)}
    ${f.neu && !f.zurueck ? schalter("taEigen", f.eigenstaendig, "Eigenständig, ohne einzelne Übungen", "wie Laufen oder Schwimmen") : ""}
    ${!f.neu && eigen ? `<p class="small">Eigenständig, ohne einzelne Übungen.</p>` : ""}
    ${eigen ? `<div class="feld"><span class="lbl">Was wird erfasst?</span>${messgroessenChips("taMg", f.messgroessen)}
      ${f.neu ? "" : `<p class="small">Abwählen blendet nur aus. Gespeicherte Werte bleiben erhalten.</p>`}</div>` : ""}
    ${distanz ? schalter("taStart", f.auf_startseite, "Distanz auf der Startseite zeigen",
      andere ? `Geht bei genau einer Trainingsart. „${andere.name}“ verliert den Schalter.` : "Geht bei genau einer Trainingsart.") +
      `<p class="small">Die Kachel erscheint, sobald die Startseite den Wochenüberblick bekommt (Etappe D).</p>` : ""}
    ${f.neu ? "" : `<p class="small">Umbenennen wirkt überall, auch in alten Einträgen.</p>`}
    <div class="spacer"></div>
    ${f.neu ? "" : loeschBereich(f, "Trainingsart", stamm.loeschHindernisTrainingsart(f.id, st.bestand), "taLoeschen")}
    <div class="actions"><button class="btn big primary" data-a="taSpeichern" ${fertig && darfSchreiben() ? "" : "disabled"}>${f.neu ? "Anlegen" : "Speichern"}</button></div>`;
}

function vRueckfrage(f) {
  const r = f.rueckfrage;
  const ta = st.bestand.trainingsarten.find((t) => t.id === f.trainingsart_id);
  return `
  <header class="bar"><button class="link" data-a="rueckfrageZurueck">Zurück</button><h2>Zweite Übung</h2><span></span></header>
  <p>${esc(ta?.name)} bekommt eine zweite Übung. Deine bisherigen Einträge stehen dann unter der Übung „${esc(r.bisherige.name)}“.</p>
  <label class="feld"><span class="lbl">Bisherige Übung heißt künftig</span>
    <input class="textin" id="f-bisherige" data-b="nameBisherige" data-markieren value="${esc(r.nameBisherige)}" autocomplete="off"></label>
  <p class="small">Zum Beispiel „Dauerlauf“. Danach stehen beide Übungen einzeln in der Liste und zählen zusammen in ${esc(ta?.name)}. Das lässt sich nicht rückgängig machen.</p>
  <div class="spacer"></div>
  <div class="actions">
    <button class="btn big primary" data-a="fSpeichern">„${esc(f.name.trim())}“ als zweite Übung ${f.neu ? "anlegen" : "zuordnen"}</button>
    <button class="btn big secondary" data-a="rueckfrageZurueck">Zurück</button>
  </div>`;
}

function formRest() {
  const f = st.form;
  return f.art === "uebung" ? uebungFormRest(f) : taFormRest(f);
}

function vFormular() {
  const f = st.form;
  if (f.rueckfrage) return vRueckfrage(f);
  const titel = f.art === "uebung" ? (f.neu ? "Neue Übung" : "Übung bearbeiten") : (f.neu ? "Neue Trainingsart" : "Trainingsart bearbeiten");
  const platzhalter = f.art === "uebung" ? "z. B. Kreuzheben" : "z. B. Schwimmen";
  return `
  <header class="bar"><button class="link" data-a="fAbbrechen">Abbrechen</button><h2>${titel}</h2><span></span></header>
  <label class="feld"><span class="lbl">Name</span>
    <input class="textin" id="f-name" data-b="name" ${f.neu ? "" : "data-markieren"} value="${esc(f.name)}" placeholder="${platzhalter}" autocomplete="off" autocapitalize="words"></label>
  <div id="form-rest" class="form-rest">${formRest()}</div>`;
}

// Öffnen und Speichern der Formulare
function oeffneUebung(id) {
  const neu = !id;
  const u = neu ? null : st.bestand.uebungen.find((x) => x.id === id);
  st.form = neu
    ? { art: "uebung", neu: true, id: null, name: "", trainingsart_id: stamm.voreingestellteTrainingsart(st.bestand), messgroessen: [], je_seite: false, rueckfrage: null }
    : { art: "uebung", neu: false, id, name: u.name, trainingsart_id: u.trainingsart_id, messgroessen: [...u.messgroessen], je_seite: !!u.je_seite, rueckfrage: null };
  st.ansicht = "formular";
}

function oeffneTrainingsart(id, zurueck = null) {
  const neu = !id;
  const ta = neu ? null : st.bestand.trainingsarten.find((t) => t.id === id);
  const versteckt = neu ? null : stamm.versteckteUebung(ta, st.bestand.uebungen);
  st.form = neu
    ? { art: "trainingsart", neu: true, id: null, name: "", eigenstaendig: false, messgroessen: ["distanz_m", "dauer_s"], auf_startseite: false, zurueck }
    : { art: "trainingsart", neu: false, id, name: ta.name, eigenstaendig: !!versteckt, messgroessen: versteckt ? [...versteckt.messgroessen] : [], auf_startseite: !!ta.auf_startseite, zurueck: null };
  st.ansicht = "formular";
}

function schliesseFormular(reiter) {
  st.form = null;
  st.ansicht = "verwalten";
  if (reiter) st.reiter = reiter;
}

/** Schreibt die Liste in einem Paket. Wartet nicht auf den Server, damit offline nichts hängt. */
function schreibe(liste) {
  sp.schreibeZusammen(st.nutzer.uid, liste).catch((e) => melde("Nicht gespeichert: " + sp.fehlerText(e), { dauer: 8000 }));
}
const zeitUndId = () => ({ zeit: sp.jetzt(), neueId: sp.neueId });

function speichereUebung() {
  const f = st.form;
  if (!darfSchreiben()) return melde("In diesem Konto speichert die App nichts.");
  const alt = f.neu ? null : st.bestand.uebungen.find((u) => u.id === f.id);
  const zielWechsel = f.neu || alt.trainingsart_id !== f.trainingsart_id;
  const bisherige = f.trainingsart_id !== "eigen" && zielWechsel ? stamm.zweiteUebungFuer(f.trainingsart_id, st.bestand, f.id) : null;
  if (bisherige && !f.rueckfrage) {
    f.rueckfrage = { bisherige, nameBisherige: bisherige.name };
    return;
  }
  const eingabe = { name: f.name, trainingsart_id: f.trainingsart_id, messgroessen: f.messgroessen, je_seite: f.trainingsart_id === "eigen" ? false : f.je_seite,
    zweiteUebung: f.rueckfrage ? { nameBisherige: f.rueckfrage.nameBisherige } : null };
  let plan;
  try {
    plan = f.neu ? stamm.planeNeueUebung(eingabe, st.bestand, zeitUndId()) : stamm.planeUebungAendern(f.id, eingabe, st.bestand, zeitUndId());
  } catch (e) {
    return melde(e.message, { dauer: 6000 });
  }
  schreibe(plan.schreiben);
  const name = plan.uebung.name;
  if (plan.trainingsart) {
    schliesseFormular("trainingsarten");
    melde(`„${name}“ als eigenständige Trainingsart angelegt.`);
  } else {
    schliesseFormular("uebungen");
    melde(f.rueckfrage ? `„${name}“ ist die zweite Übung von ${taName(f.trainingsart_id)}.` : `„${name}“ ${f.neu ? "angelegt" : "gespeichert"}.`);
  }
}

function loescheMit(plane, reiter) {
  const f = st.form;
  if (!darfSchreiben()) return melde("In diesem Konto speichert die App nichts.");
  let plan;
  try { plan = plane(f.id, st.bestand, zeitUndId()); } catch (e) { f.loeschFrage = false; return melde(e.message, { dauer: 6000 }); }
  schreibe(plan.schreiben);
  schliesseFormular(reiter);
  melde(`„${(plan.uebung || plan.trainingsart).name}“ gelöscht.`);
}

function speichereTrainingsart() {
  const f = st.form;
  if (!darfSchreiben()) return melde("In diesem Konto speichert die App nichts.");
  const eingabe = { name: f.name, eigenstaendig: f.eigenstaendig, messgroessen: f.eigenstaendig ? f.messgroessen : undefined, auf_startseite: f.auf_startseite };
  let plan;
  try {
    plan = f.neu ? stamm.planeNeueTrainingsart(eingabe, st.bestand, zeitUndId()) : stamm.planeTrainingsartAendern(f.id, eingabe, st.bestand, zeitUndId());
  } catch (e) {
    return melde(e.message, { dauer: 6000 });
  }
  schreibe(plan.schreiben);
  melde(`„${plan.trainingsart.name}“ ${f.neu ? "angelegt" : "gespeichert"}.`);
  if (f.zurueck) { // aus dem Übungsformular gekommen: dorthin zurück, neue Trainingsart gewählt
    st.form = { ...f.zurueck, trainingsart_id: plan.trainingsart.id };
    return;
  }
  schliesseFormular("trainingsarten");
}

const tagKurz = (t) => (t ? t.split("-").reverse().join(".") : "–");

function vergleichsTabelle(bestandJetzt, bestandDanach) {
  const jetzt = zaehle(bestandJetzt), danach = zaehle(bestandDanach);
  const namen = { eintraege: "Einträge", uebungen: "Übungen", trainingsarten: "Trainingsarten", vorlagen: "Vorlagen" };
  const zeile = (name, a, b) => `<tr><td>${name}</td><td>${esc(a)}</td><td class="${a !== b ? "anders" : ""}">${esc(b)}</td></tr>`;
  return `<table class="vergleich"><thead><tr><th></th><th>Jetzt</th><th>Danach</th></tr></thead><tbody>
    ${zeile("Neuester Eintrag", tagKurz(neuesterTag(bestandJetzt)), tagKurz(neuesterTag(bestandDanach)))}
    ${["eintraege", "uebungen", "trainingsarten", "vorlagen"].map((k) => zeile(namen[k], jetzt[k], danach[k])).join("")}
  </tbody></table>`;
}

function vWiederherstellen() {
  const wh = st.wh;
  const kopf = `<header class="bar"><button class="link" data-a="whAbbrechen">Abbrechen</button><h2>Wiederherstellen</h2><span></span></header>`;
  const ohneNetz = navigator.onLine ? "" : `<div class="hinweis"><b>Kein Internet</b><span>Wiederherstellen braucht Netz.</span></div>`;

  if (wh.phase === "quelle") {
    const kopien = wh.kopien === null ? `<p class="small">Kopien werden geladen …</p>`
      : wh.kopien === "fehler" ? `<div class="hinweis"><b>Kopien nicht geladen</b>
          <span>${navigator.onLine ? "" : "Kopien sind nur mit Internet sichtbar. "}Fehler: ${esc(wh.kopienFehler)}</span>
          <button class="btn secondary" data-a="whKopienLaden">Erneut laden</button></div>`
      : wh.kopien.length === 0 ? `<p class="small">Noch keine automatische Kopie vorhanden.</p>`
      : `<div class="zeilen">${wh.kopien.map((k) => `<button class="zeile" data-a="whKopie" data-id="${esc(k.id)}">
          <span class="stack"><b>${esc(zeitpunktKurz(k.erstellt_am))}</b>
          <span class="sub">${esc(k.anlass || "Kopie")} · ${k.anzahl?.eintraege ?? "?"} Einträge · Schemaversion ${k.schema_version}</span></span>
          <span class="go">Diese wählen</span></button>`).join("")}</div>`;
    return `${kopf}
    <p class="small">Wiederherstellen ersetzt den gesamten Bestand durch den Stand aus einer Datei oder einer automatischen Kopie. Vorher siehst du eine Vorschau.</p>
    ${ohneNetz}
    <label class="btn big secondary" for="wh-datei">Aus Datei wählen</label>
    <input id="wh-datei" type="file" accept=".json,application/json" hidden>
    <section class="sec"><div class="eyebrow">Automatische Kopien</div>${kopien}</section>
    <div class="spacer"></div>`;
  }

  if (wh.phase === "vorschau") {
    const q = wh.quelle;
    const lage = vergleicheVersion(q.schemaVersion);
    const zuNeu = lage === "zu_neu";
    const fremd = q.konto && q.konto !== st.nutzer.email;
    return `${kopf}
    <section class="sec"><div class="eyebrow">Quelle</div><div class="karte"><dl class="angaben">
      <dt>Art</dt><dd>${esc(q.art)}</dd>
      <dt>Stand vom</dt><dd>${esc(zeitpunktKurz(q.zeitpunkt))}</dd>
      <dt>Konto</dt><dd>${esc(q.konto || "unbekannt")}</dd>
      <dt>Schemaversion</dt><dd>${q.schemaVersion}${lage === "umstellen" ? ` (wird auf ${SCHEMA_VERSION} angehoben)` : ""}</dd>
    </dl></div></section>
    <section class="sec"><div class="eyebrow">Vorschau</div>${vergleichsTabelle(st.bestand, q.bestand)}</section>
    ${fremd ? `<div class="hinweis"><b>Anderes Konto</b><span>Die Sicherung stammt aus ${esc(q.konto)}. Ihre Daten kommen in dieses Konto (${esc(st.nutzer.email)}).</span></div>` : ""}
    ${zuNeu ? `<div class="hinweis"><b>Zu neu</b><span>Diese Sicherung stammt von einer neueren Fassung der App (Schemaversion ${q.schemaVersion}). Erst die App aktualisieren.</span></div>`
      : `<p class="small">Ersetzt den gesamten Bestand, auch in der Cloud. Vorher legt die App automatisch eine Kopie des jetzigen Stands an („vor Wiederherstellen“). Damit lässt sich ein Fehlgriff rückgängig machen.</p>`}
    ${ohneNetz}
    <div class="spacer"></div>
    <div class="actions">
      ${zuNeu ? "" : `<button class="btn big danger" data-a="whLos" ${navigator.onLine && darfSchreiben() ? "" : "disabled"}>Bestand ersetzen</button>`}
      <button class="btn big secondary" data-a="whZurueck">Andere Quelle wählen</button>
    </div>`;
  }

  if (wh.phase === "laeuft") {
    return `${kopf.replace('data-a="whAbbrechen"', 'disabled')}
    <div class="hinweis"><b>Wird wiederhergestellt …</b><span>Erst Kopie des jetzigen Stands, dann Ersetzen. Bitte die App offen lassen.</span></div>
    <div class="spacer"></div>`;
  }

  // phase "fehler"
  return `${kopf}
  <div class="hinweis" role="alert"><b>Nicht abgeschlossen</b><span>${esc(wh.fehler)}</span>
    <span>Ein erneuter Versuch führt zum selben Ergebnis, es entsteht nichts doppelt.</span></div>
  <div class="spacer"></div>
  <div class="actions"><button class="btn big primary" data-a="whLos">Erneut versuchen</button></div>`;
}

function zeichne() {
  const app = $("app");
  if (st.nutzer === undefined) { app.innerHTML = `<p class="small">Lädt …</p>`; return; }
  if (st.nutzer === null) {
    if (!$("anmeldeformular")) {
      app.innerHTML = vAnmeldung();
      $("anmeldeformular").onsubmit = beiAnmelden;
    }
    return;
  }
  const ansichten = { heute: vHeute, verwalten: vVerwalten, wiederherstellen: vWiederherstellen, formular: vFormular };
  app.innerHTML = ansichten[st.ansicht]();
  const datei = $("wh-datei");
  if (datei) datei.onchange = beiDateiGewaehlt;
}

/** Erneuert im offenen Formular nur den Teil unter dem Namensfeld. Gibt false zurück, wenn das nicht geht. */
function zeichneFormRest() {
  const rest = $("form-rest");
  if (st.ansicht !== "formular" || !st.form || st.form.rueckfrage || !rest) return false;
  rest.innerHTML = formRest();
  return true;
}

/**
 * Neu zeichnen aus Anlässen, die nicht vom Antippen kommen (Spiegelung, Netz, Rückkehr in die App).
 * In einem offenen Formular bleiben die Eingabefelder stehen, damit die Tastatur nicht zugeht.
 */
function zeichneHintergrund() {
  if (st.ansicht === "formular") { zeichneFormRest(); return; }
  zeichne();
}

// ---------- Aktionen ----------
async function beiAnmelden(ev) {
  ev.preventDefault();
  const knopf = ev.target.querySelector("button");
  knopf.disabled = true;
  try {
    await sp.anmelden($("a-mail").value.trim(), $("a-pass").value);
  } catch (e) {
    melde(sp.fehlerText(e));
    knopf.disabled = false;
  }
}

function exportiere() {
  const d = new Date();
  const daten = baueSicherung({ konto: st.nutzer.email, schemaVersion: SCHEMA_VERSION, bestand: st.bestand, zeitpunkt: d.toISOString() });
  const url = URL.createObjectURL(new Blob([JSON.stringify(daten, null, 2)], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = exportDateiname(d);
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  const n = daten.eintraege.length;
  melde(`${n} ${n === 1 ? "Eintrag" : "Einträge"} exportiert.`);
}

async function ladeKopien() {
  if (!st.wh) return;
  st.wh.kopien = null;
  st.wh.kopienFehler = "";
  zeichne();
  try {
    st.wh.kopien = await sp.listeKopien(st.nutzer.uid);
  } catch (e) {
    st.wh.kopien = "fehler";
    st.wh.kopienFehler = sp.fehlerText(e);
  }
  zeichne();
}

async function beiDateiGewaehlt(ev) {
  const datei = ev.target.files && ev.target.files[0];
  if (!datei) return;
  try {
    const q = liesSicherung(await datei.text());
    st.wh.quelle = { ...q, art: "Datei " + datei.name };
    st.wh.phase = "vorschau";
  } catch (e) {
    melde(e.message, { dauer: 6000 });
  }
  zeichne();
}

async function waehleKopie(id) {
  const kopf = st.wh.kopien.find((k) => k.id === id);
  try {
    const q = liesSicherung(await sp.leseKopie(st.nutzer.uid, kopf));
    st.wh.quelle = { ...q, art: "Automatische Kopie (" + (kopf.anlass || "ohne Anlass") + ")" };
    st.wh.phase = "vorschau";
  } catch (e) {
    melde("Kopie nicht lesbar: " + sp.fehlerText(e), { dauer: 6000 });
  }
  zeichne();
}

async function stelleWiederHer() {
  const wh = st.wh, uid = st.nutzer.uid;
  if (!darfSchreiben()) return melde("In diesem Konto speichert die App nichts.");
  wh.phase = "laeuft";
  zeichne();
  try {
    if (!navigator.onLine) throw new Error("Kein Internet. Wiederherstellen braucht Netz.");
    const neu = hebeAn(wh.quelle.bestand, wh.quelle.schemaVersion);
    const aktuell = await sp.leseBestandVomServer(uid);
    if (!wh.kopieAngelegt) {
      await sp.legeKopieAn(uid, { konto: st.nutzer.email, schemaVersion: SCHEMA_VERSION, bestand: aktuell, anlass: "vor Wiederherstellen" });
      wh.kopieAngelegt = true; // bei „Erneut versuchen“ keine zweite Kopie vom halb ersetzten Stand
    }
    await sp.fuehreAus(uid, planeErsetzen(aktuell, neu));
    const z = zaehle(neu);
    st.wh = null;
    st.ansicht = "verwalten";
    zeichne();
    melde(`Wiederhergestellt: ${z.eintraege} ${z.eintraege === 1 ? "Eintrag" : "Einträge"}, ${z.uebungen} ${z.uebungen === 1 ? "Übung" : "Übungen"}.`, { dauer: 6000 });
  } catch (e) {
    wh.phase = "fehler";
    wh.fehler = sp.fehlerText(e);
    zeichne();
  }
}

const aktionen = {
  heute: () => { st.ansicht = "heute"; st.abmeldenFragen = false; },
  verwalten: () => { st.ansicht = "verwalten"; },
  schemaErneut: () => { pruefeSchema(); },
  export: exportiere,
  abmeldenFrage: () => { st.abmeldenFragen = true; },
  abmeldenNein: () => { st.abmeldenFragen = false; },
  abmeldenJa: async () => {
    if (offenInsgesamt()) { st.abmeldenFragen = false; return melde("Erst abmelden, wenn alles gesichert ist."); }
    await sp.abmelden();
    melde("Abgemeldet.");
  },
  whStart: () => { st.wh = { phase: "quelle", kopien: null, quelle: null, kopieAngelegt: false }; st.ansicht = "wiederherstellen"; ladeKopien(); },
  whAbbrechen: () => { st.wh = null; st.ansicht = "verwalten"; },
  whZurueck: () => { st.wh.phase = "quelle"; st.wh.quelle = null; },
  whKopie: (el) => { waehleKopie(el.dataset.id); },
  whKopienLaden: () => { ladeKopien(); },
  whLos: () => { stelleWiederHer(); },
  reiter: (el) => { st.reiter = el.dataset.v; st.abmeldenFragen = false; },
  uebungNeu: () => oeffneUebung(null),
  uebungBearbeiten: (el) => oeffneUebung(el.dataset.id),
  taNeu: () => oeffneTrainingsart(null),
  taBearbeiten: (el) => oeffneTrainingsart(el.dataset.id),
  fAbbrechen: () => {
    if (st.form.zurueck) { st.form = st.form.zurueck; return; }
    schliesseFormular();
  },
  loeschFrage: () => { st.form.loeschFrage = true; },
  loeschNein: () => { st.form.loeschFrage = false; },
  fLoeschen: () => loescheMit(stamm.planeUebungLoeschen, "uebungen"),
  taLoeschen: () => loescheMit(stamm.planeTrainingsartLoeschen, "trainingsarten"),
  fMg: (el) => { umschalten(st.form.messgroessen, el.dataset.v); },
  fJeSeite: () => { st.form.je_seite = !st.form.je_seite; },
  fSpeichern: speichereUebung,
  rueckfrageZurueck: () => { st.form.rueckfrage = null; },
  taEigen: () => { st.form.eigenstaendig = !st.form.eigenstaendig; },
  taMg: (el) => { umschalten(st.form.messgroessen, el.dataset.v); },
  taStart: () => { st.form.auf_startseite = !st.form.auf_startseite; },
  taSpeichern: speichereTrainingsart,
};

/** Nimmt einen Wert in die Liste auf oder heraus (Messgrößen-Knöpfe). */
function umschalten(liste, wert) {
  const i = liste.indexOf(wert);
  if (i >= 0) liste.splice(i, 1); else liste.push(wert);
}

document.addEventListener("click", (ev) => {
  const el = ev.target.closest("[data-a]");
  if (!el || el.disabled) return;
  const f = aktionen[el.dataset.a];
  if (!f) return;
  const formVorher = st.form, rueckfrageVorher = st.form?.rueckfrage;
  const r = f(el);
  if (r instanceof Promise) return;
  // Knöpfe im selben Formular: nur den unteren Teil erneuern, das Namensfeld (und die Tastatur) bleibt.
  if (st.form && st.form === formVorher && st.form.rueckfrage === rueckfrageVorher && zeichneFormRest()) return;
  zeichne();
  if (st.form !== formVorher || st.form?.rueckfrage !== rueckfrageVorher) window.scrollTo(0, 0);
});

// Eingaben in Formularfeldern: Wert merken, abhängige Teile erneuern, das Feld selbst nicht neu zeichnen.
document.addEventListener("input", (ev) => {
  const el = ev.target.closest("[data-b]");
  if (!el || !st.form) return;
  if (el.dataset.b === "name") {
    st.form.name = el.value;
    // „Eigenständig: Name“ verschwindet, wenn es den Namen als Trainingsart schon gibt.
    if (st.form.trainingsart_id === "eigen" && !eigenAngebot(st.form)) st.form.trainingsart_id = stamm.voreingestellteTrainingsart(st.bestand);
    zeichneFormRest();
  }
  if (el.dataset.b === "nameBisherige") st.form.rueckfrage.nameBisherige = el.value;
});

// Auswahlliste Trainingsart im Übungsformular.
document.addEventListener("change", (ev) => {
  const el = ev.target;
  if (!st.form || el.dataset?.b !== "trainingsart") return;
  if (el.value === "__neu") { oeffneTrainingsart(null, st.form); zeichne(); window.scrollTo(0, 0); return; }
  st.form.trainingsart_id = el.value;
  zeichneFormRest();
});

// Vorbefüllte Felder beim Antippen ganz markieren, damit die erste Eingabe den alten Wert ersetzt (Datenmodell, Abschnitt 5).
document.addEventListener("focusin", (ev) => {
  const el = ev.target;
  if (!el.matches || !el.matches("input[data-markieren]")) return;
  setTimeout(() => { try { el.setSelectionRange(0, el.value.length); } catch (_) { el.select(); } }, 0);
});

// ---------- Start ----------
sp.beobachteKonto((u) => {
  if (beendeSpiegelung) { beendeSpiegelung(); beendeSpiegelung = null; }
  st.nutzer = u || null;
  st.bestand = leererBestand();
  st.spiegel = {};
  st.geladen = new Set();
  st.ansicht = "heute";
  st.reiter = "uebungen";
  st.form = null;
  st.wh = null;
  st.abmeldenFragen = false;
  if (u) {
    starteSpiegelung();
    pruefeSchema();
  }
  zeichne();
});

window.addEventListener("online", () => {
  if (st.nutzer && ["wartet_netz", "fehler"].includes(st.schema.status)) pruefeSchema();
  zeichneHintergrund();
});
window.addEventListener("offline", () => zeichneHintergrund());
document.addEventListener("visibilitychange", () => { if (!document.hidden && st.nutzer) zeichneHintergrund(); });

// Dauerhaften Speicher anfordern (Datenmodell, Abschnitt 13).
if (navigator.storage && navigator.storage.persist) {
  navigator.storage.persisted()
    .then((p) => p || navigator.storage.persist())
    .then((p) => { st.dauerhaft = p && sp.zwischenspeicherDauerhaft; zeichneHintergrund(); })
    .catch(() => {});
}

// Service Worker: hält die App offline bereit. Kommt eine neue Fassung, Hinweis zum Neuladen.
if ("serviceWorker" in navigator) {
  const hatteSteuerung = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register("sw.js").catch(() => {});
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (hatteSteuerung) melde("Neue Fassung geladen.", { knopf: "Jetzt neu laden", aktion: () => location.reload(), dauer: 0 });
  });
}
