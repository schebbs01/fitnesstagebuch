// Oberfläche des Fitness-Tagebuchs. Etappe A: Anmeldung, Spiegelung, Sicherung (Teilschritt 1),
// Trainingsarten und Übungen (Teilschritt 2), Schnelleintrag und Grease the Groove (Teilschritt 3),
// Startseite mit „Zuletzt“ und Verlaufsliste mit Bearbeiten und Löschen (Teilschritt 4).
// Etappe B, Teilschritt 1: Workout spontan starten und erfassen (laufende Ansicht, Regeln in js/workout.js).
import * as sp from "./speicher.js";
import { SCHEMA_VERSION, vergleicheVersion, hebeAn } from "./schema.js";
import { SAMMLUNGEN, leererBestand, baueSicherung, exportDateiname, liesSicherung, zaehle, planeErsetzen, neuesterTag } from "./sicherung.js";
import { sicherungsStand, datumLang, zeitpunktKurz, kalendertag } from "./anzeige.js";
import { APP_VERSION, NUR_KONTO, TESTKONTO, kontoErlaubt } from "./version.js";
import * as stamm from "./stamm.js";
import * as ein from "./eintrag.js";
import * as verlauf from "./verlauf.js";
import * as neu from "./neustart.js";
import * as wo from "./workout.js";
import * as vl from "./vorlage.js";
import * as fo from "./format.js";
import * as aw from "./auswertung.js";
import * as bw from "./bestwerte.js";
import * as ga from "./garmin.js";
import * as di from "./diagramm.js";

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
  ansicht: "heute",           // heute | verwalten | wiederherstellen | formular | schnell | bearbeiten | verlauf | auswertung | uebung | garmin | start | workout
  herkunft: "heute",          // wohin Schnelleintrag und Bearbeiten zurückkehren: heute | verlauf | uebung
  verlaufY: 0,                // Scrollstand der Verlaufsliste, damit man nach dem Bearbeiten an derselben Stelle landet
  ue: null,                   // Seite einer Übung: { id, y (Scrollstand), auswY (Scrollstand der Auswertung) }
  reiter: "uebungen",         // Verwalten: uebungen | trainingsarten | vorlagen | sicherung
  uf: { suche: "", ta: "", archiv: false }, // Übungsliste: Suche, Trainingsart, Archiv aufgeklappt
  form: null,                 // offenes Formular für Übung oder Trainingsart (siehe „Formulare“)
  dauerhaft: true,
  abmeldenFragen: false,
  wh: null,                   // Wiederherstellen: { phase, kopien, quelle, fehler, kopieAngelegt }
  gi: null,                   // Läufe aus Garmin: { phase, name, gelesen, uebung_id, trotzdem, fehler, kopieAngelegt }
  schnell: null,              // offener Schnelleintrag (siehe „Schnelleintrag“)
  bearb: null,                // Bearbeiten-Ansicht: { entwurf, felder, menue, loeschFrage }
  gtgAndere: null,            // Feld für eine andere Zahl auf der Karte („+ …“): { uebung_id, wert }
  start: null,                // Bildschirm „Workout starten“: gewähltes Workout aus dem Verlauf, abgewählte Blöcke
  workout: null,              // laufende Ansicht, nur Bedienzustand (siehe „Laufendes Workout“); das Workout selbst steht im Bestand
  fokus: null,                // Feld, das nach dem nächsten Zeichnen den Fokus bekommt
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

// ---------- Neustart nach Verlust des Datenbankzugangs (siehe js/neustart.js) ----------
const NEUSTART_ZUSTAND = "ft-neustart-zustand"; // sessionStorage: überlebt das Neuladen, nicht das Schließen der App
const NEUSTART_ZEIT = "ft-neustart-zeit";
const ss = {
  get(k) { try { return sessionStorage.getItem(k); } catch (_) { return null; } },
  set(k, v) { sessionStorage.setItem(k, v); }, // wirft bei vollem Speicher, das fängt starteNeu ab
  weg(k) { try { sessionStorage.removeItem(k); } catch (_) { /* egal */ } },
};
// Beim Start einmal lesen und gleich entfernen, damit ein späteres Neuladen von Hand ihn nicht noch einmal anwendet.
let wiederaufnahme = ss.get(NEUSTART_ZUSTAND);
ss.weg(NEUSTART_ZUSTAND);
let neustartLaeuft = false;
let dateiLesen = null; // läuft gerade das Einlesen einer gewählten Datei? Dann damit erst fertig werden.

/** Was den Neustart überleben muss: alles, was nur im Speicher der Seite liegt und nicht in Firestore. */
function zustandZumMerken(nachholen) {
  return {
    ansicht: st.ansicht, herkunft: st.herkunft, verlaufY: st.ansicht === "verlauf" ? window.scrollY : st.verlaufY, reiter: st.reiter, uf: st.uf,
    form: st.form, wh: st.wh, schnell: st.schnell, bearb: st.bearb, gtgAndere: st.gtgAndere, workout: st.workout, start: st.start, ausw: st.ausw, ue: st.ue, gi: st.gi,
    kopieVorUmstellung, nachholen,
  };
}

/**
 * Der Zugang ist weg: Zustand beiseitelegen und die Seite neu laden. `nachholen`: Schreibvorgänge,
 * die schon im Bestand der App stehen, aber nicht bei Firestore ankamen. Sie werden nach dem Start wiederholt.
 */
let nachholenGesammelt = []; // alle fehlgeschlagenen Schreibvorgänge bis zum Neuladen, in ihrer Reihenfolge
async function starteNeu(nachholen = []) {
  nachholenGesammelt.push(...nachholen);
  if (neustartLaeuft) return;
  neustartLaeuft = true;
  // Einen Augenblick warten: Schlägt im selben Moment noch ein Schreibvorgang fehl (getippter Wert und Haken),
  // kommt er so auch in die Liste zum Nachholen.
  await new Promise((r) => setTimeout(r, 0));
  if (dateiLesen) await dateiLesen.catch(() => {});
  if (!neu.darfNeuStarten(ss.get(NEUSTART_ZEIT), Date.now())) {
    neustartLaeuft = false;
    melde(neu.NEUSTART_GESPERRT_MELDUNG, { dauer: 0 });
    return;
  }
  const uid = st.nutzer?.uid;
  if (uid) {
    const zustand = zustandZumMerken(nachholenGesammelt);
    try {
      ss.set(NEUSTART_ZUSTAND, neu.packeZustand({ uid, zeitMs: Date.now(), zustand }));
    } catch (_) {
      // Zu groß (meist die gewählte Datei): ohne Datei merken, sie muss neu gewählt werden.
      const ohneDatei = { ...zustand, wh: zustand.wh && { ...zustand.wh, quelle: null, dateiFehlt: true } };
      try { ss.set(NEUSTART_ZUSTAND, neu.packeZustand({ uid, zeitMs: Date.now(), zustand: ohneDatei })); } catch (_) { /* ohne Zustand weiter */ }
    }
  }
  try { ss.set(NEUSTART_ZEIT, String(Date.now())); } catch (_) { /* dann ohne Sperre */ }
  let zaehler = null;
  try { zaehler = JSON.parse(ls.get("neustarts") || "null"); } catch (_) { zaehler = null; }
  ls.set("neustarts", JSON.stringify(neu.zaehleNeustart(zaehler, new Date().toISOString())));
  location.reload();
}

/** Ist `e` der Fehler eines stillgelegten Zugangs, startet die App neu und gibt true zurück. */
function beiBeendet(e, nachholen) {
  if (!neu.istBeendet(e)) return false;
  starteNeu(nachholen);
  return true;
}

/** Nach der Rückkehr in die App: Zugang prüfen, bei Bedarf neu starten. Kurz warten, damit eine gewählte Datei erst eingelesen wird. */
function pruefeZugang() {
  if (!st.nutzer || neustartLaeuft) return;
  setTimeout(() => { if (!sp.zugangIntakt()) starteNeu(); }, 300);
}

/** Nach dem Neustart: den beiseitegelegten Zustand für dieses Konto wieder einsetzen. */
let nachzuholen = [];
function setzeZustandFort(u) {
  const z = neu.entpackeZustand(wiederaufnahme, { uid: u.uid, jetztMs: Date.now() });
  wiederaufnahme = null;
  if (!z) return;
  for (const k of ["ansicht", "herkunft", "verlaufY", "reiter", "uf", "form", "wh", "schnell", "bearb", "gtgAndere", "workout", "start", "ausw", "ue", "gi"]) if (z[k] !== undefined) st[k] = z[k];
  if (z.kopieVorUmstellung) kopieVorUmstellung = z.kopieVorUmstellung;
  nachzuholen = z.nachholen;
  const dateiFehlt = !!st.wh?.dateiFehlt;
  if (st.wh) delete st.wh.dateiFehlt;
  // Neustart mitten in der Übernahme: „Erneut versuchen“ anbieten statt „Wird übernommen …“ stehen zu lassen.
  if (st.gi?.phase === "laeuft") st.gi = { ...st.gi, phase: "fehler", fehler: "Die App wurde unterbrochen." };
  if (st.wh?.phase === "quelle") ladeKopien();
  melde(neu.neustartMeldung({ dateiFehlt }), { dauer: 7000 });
  if (st.ansicht === "verlauf") requestAnimationFrame(() => window.scrollTo(0, st.verlaufY || 0));
}

/** Schreibvorgänge, die vor dem Neustart nicht ankamen, sobald Schreiben erlaubt ist. */
function holeNach() {
  if (!nachzuholen.length || !darfSchreiben()) return;
  const listen = nachzuholen;
  nachzuholen = [];
  for (const liste of listen) schreibe(liste);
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
  }, (e) => { if (!beiBeendet(e)) melde("Spiegelung: " + sp.fehlerText(e)); });
}

// ---------- Schemaversion prüfen und umstellen (Datenmodell, Abschnitt 13) ----------
function setzeSchemaStatus(status, text = "") {
  st.schema = { status, text };
  if (status === "ok") holeNach();
  zeichneHintergrund();
}

/** Merkt sich, für welches Konto und welche Ausgangsversion die Kopie vor der Umstellung schon angelegt ist. */
let kopieVorUmstellung = null;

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
    // Bei „Erneut versuchen“ nach einem Abbruch keine zweite Kopie vom womöglich halb umgestellten Stand.
    const kopieSchluessel = `${uid}:${version}`;
    if (kopieVorUmstellung !== kopieSchluessel) {
      await sp.legeKopieAn(uid, {
        konto: st.nutzer.email, schemaVersion: version, bestand,
        anlass: `vor Umstellung auf Schemaversion ${SCHEMA_VERSION}`,
      });
      kopieVorUmstellung = kopieSchluessel;
    }
    const neu = hebeAn(bestand, version);
    await sp.fuehreAus(uid, planeErsetzen(bestand, neu));
    await sp.setzeSchema(uid, SCHEMA_VERSION);
    setzeSchemaStatus("ok");
    melde(`Daten auf Schemaversion ${SCHEMA_VERSION} umgestellt. Vorher wurde eine Kopie angelegt.`, { dauer: 6000 });
  } catch (e) {
    if (beiBeendet(e)) return;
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
/**
 * Kopf einer Ansicht: Titel links, „Abbrechen“ oder „‹ Zurück“ rechts. Gibt es beide, steht „‹ Zurück“ in der Zeile darunter.
 * `knopf` und `zurueck`: [Aktion, Beschriftung, weitere Attribute]. `unter`: fertiges HTML für die zweite Zeile, z. B. Reiter.
 */
function seitenKopf(titel, { knopf = null, zurueck = null, unter = "", rechts = "", gross = false } = {}) {
  const k = (x) => (x ? `<button class="link" data-a="${x[0]}" ${x[2] || ""}>${x[1]}</button>` : "");
  return `<header class="bar${gross ? " gross" : ""}"><div class="oben"><h1>${titel}</h1>${rechts}${k(knopf)}</div>${unter || zurueck ? `<div class="unter">${unter || "<span></span>"}${k(zurueck)}</div>` : ""}</header>`;
}

function vAnmeldung() {
  return `
  ${seitenKopf("Anmelden", { rechts: "<p>Fitness-Tagebuch</p>" })}
  <form class="form" id="anmeldeformular">
    <section class="karte"><label class="feld"><span class="lbl">E-Mail</span>
      <input class="textin" id="a-mail" type="email" autocomplete="username" inputmode="email" required></label>
    <label class="feld"><span class="lbl">Passwort</span>
      <input class="textin" id="a-pass" type="password" autocomplete="current-password" required></label></section>
    <button class="btn big primary" type="submit">Anmelden</button>
    <p class="small einzug">Die Anmeldung braucht einmal Internet. Danach bleibt die App angemeldet, auch offline.</p>
  </form>
  <p class="fuss">Fassung ${esc(APP_VERSION)}</p>
  <div class="spacer"></div>`;
}

/** Hinweis zur Sicherung auf der Übersicht, nur wenn etwas offen ist. Der volle Stand steht unter „Verwalten“, „Sicherung“. */
function sicherungsHinweis() {
  const s = aktuellerStand();
  return s.stufe === "ok" ? "" : `<p class="backup ${s.stufe}">${s.stufe === "warnung" ? SYM.achtung : SYM.wolke}<span>${esc(s.text)}</span></p>`;
}

function vHeute() {
  const konto = NUR_KONTO ? (kontoErlaubt(st.nutzer.email) ? "Testkonto" : "falsches Konto") : st.nutzer.email === TESTKONTO ? "Testkonto" : "";
  const hinweis = schemaHinweis(), gtg = gtgKarte();
  const lw = st.geladen.has("eintraege") ? laufendes() : null;
  // Liegt die Karte „Grease the Groove“ ganz oben, ragt sie ein Stück in den grünen Kopf.
  return `
  ${seitenKopf("Übersicht", { gross: true, rechts: `<p>${esc(datumLang(new Date()))}${konto ? `<br>${konto}` : ""}</p>` })}
  ${lw ? vHeuteUhr(lw) : gtg && !hinweis ? `<div class="kopfrest tief"></div>` : ""}
  ${hinweis}
  ${lw && !wo.istBeendet(lw) ? vVergessen(lw) : ""}
  ${gtg}
  ${vWoche()}
  <section class="block-liste zuletzt"><div class="lkopf"><h2>Zuletzt</h2></div>
    ${vZuletzt()}
    ${sicherungsHinweis()}</section>
  <div class="spacer"></div>
  <p class="fuss">Fassung ${esc(APP_VERSION)} · Schemaversion ${SCHEMA_VERSION}</p>
  <div class="actions">${heuteKnoepfe()}</div>`;
}

/** Läuft ein Training, steht seine Dauer groß im grünen Kopf der Übersicht. Dieser Teil scrollt mit, die Titelzeile bleibt stehen. */
function vHeuteUhr(lw) {
  const beendet = wo.istBeendet(lw), pause = !beendet && wo.istPausiert(lw);
  return `<div class="kopfrest uhrgross"><span>${beendet ? "Training beendet, noch nicht gespeichert" : pause ? "Training pausiert" : "Training läuft"}</span>
    <b${beendet ? "" : " data-uhr"}>${esc(ein.dauerText(wo.laufzeitSek(lw)))}</b>
    <span>Start ${esc(uhrzeit(lw.startzeit))} Uhr${pause ? ` · Pause <span data-pause>${esc(ein.dauerText(wo.pauseLaeuftSek(lw)))}</span>` : ""}</span></div>`;
}

/** Knöpfe unten auf der Übersicht: links „Schnelleintrag“, rechts der nächste Schritt mit dem Workout. */
function heuteKnoepfe() {
  const bereit = darfSchreiben() && st.geladen.has("uebungen") && st.geladen.has("eintraege");
  const schnell = `<button class="btn big secondary" data-a="schnellOeffnen" ${bereit ? "" : "disabled"}>Schnelleintrag</button>`;
  const lw = st.geladen.has("eintraege") ? laufendes() : null;
  if (lw) {
    // „Vergessen zu stoppen?“ hat eigene Knöpfe, erst die Antwort führt weiter.
    if (!wo.istBeendet(lw) && vergessen(lw)) return schnell;
    return `<div class="row2">${schnell}<button class="btn big primary" data-a="workoutFortsetzen">${wo.istBeendet(lw) ? "Abschließen" : "Fortsetzen"}</button></div>`;
  }
  const ew = st.nutzer ? entwurf() : null;
  if (ew) {
    const z = ew.bloecke.length;
    return `<button class="laeuft" data-a="wAnlegen" ${bereit ? "" : "disabled"}><span class="stack"><span class="eyebrow">Workout angelegt</span>
      <b>${z} ${z === 1 ? "Block" : "Blöcke"}</b></span><span class="btn primary">Öffnen</span></button>
      <div class="row2">${schnell}<button class="btn big secondary" data-a="workoutStartseite" ${bereit ? "" : "disabled"}>Workout starten</button></div>`;
  }
  return `<div class="row2">${schnell}<button class="btn big primary" data-a="workoutStartseite" ${bereit ? "" : "disabled"}>Workout starten</button></div>`;
}

/** Feste Leiste unten: die vier Bereiche der App. Nicht im Training und nicht in Formularen. */
const BEREICHE = [["heute", "Übersicht"], ["verlauf", "Verlauf"], ["auswertung", "Auswertung"], ["verwalten", "Verwalten"]];
const BEREICH_SYMBOL = {
  heute: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7.5 3.5v3M16.5 3.5v3M3.5 9.5h17M8.5 14.5l2.5 2.5 4.5-5"/><rect x="3.5" y="5" width="17" height="15.5" rx="3"/></svg>`,
  verlauf: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 12a8.5 8.5 0 1 0 2.7-6.2L3.5 8.3"/><path d="M3.5 3.8v4.5H8M12 7.5V12l3.2 2"/></svg>`,
  auswertung: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 20v-7M12 20V4M19 20v-10"/></svg>`,
  verwalten: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.7"/><circle cx="8" cy="17" r="2.7"/></svg>`,
};
const HEUTE_AKTIV = `<svg viewBox="0 0 24 24" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7.5 3.5v3M16.5 3.5v3" stroke="currentColor" stroke-width="2.2"/><rect x="3.5" y="5" width="17" height="15.5" rx="3" fill="currentColor"/><path d="M8.5 13l2.5 2.5 4.5-5" stroke="var(--leiste-an)" stroke-width="2"/></svg>`;
const vLeiste = () => `<nav class="leiste" aria-label="Bereiche">${BEREICHE.map(([a, name]) => `<button data-a="${a}" ${st.ansicht === a ? `aria-current="page"` : ""} aria-label="${name}">${st.ansicht === a && a === "heute" ? HEUTE_AKTIV : BEREICH_SYMBOL[a]}</button>`).join("")}</nav>`;

// ---------- „Zuletzt“ und Verlaufsliste (Datenmodell, Abschnitt 12) ----------
// Jede Zeile trägt den beschrifteten Weg „Bearbeiten“. Schnelleintrag öffnet sein Formular,
// Grease the Groove und Workout die Bearbeiten-Ansicht.

const nameVon = (id) => anzeigeName(uebungMit(id));

/** Kopfzeile in einer Karte mit Zeilen: links die Überschrift, rechts ein leiser Text. */
const listenKopf = (titel, rechts = "") => `<div class="lkopf"><h2>${titel}</h2>${rechts ? `<span class="lbl">${rechts}</span>` : ""}</div>`;
/** Rechts in einer Zeile: aufklappen, zuklappen, bearbeiten, ansehen. */
const geht = { bearbeiten: () => `<span class="go">${SYM.stift}Bearbeiten</span>`, ansehen: () => `<span class="go">Ansehen${SYM.rechts}</span>`, klappe: (auf, zeigen, weg) => `<span class="go">${auf ? SYM.zu + weg : SYM.auf + zeigen}</span>` };

function verlaufZeile(e) {
  const tag = verlauf.tagText(e.datum, heute(), gestern());
  const { titel, werte } = verlauf.zeilenTeile(e, nameVon);
  return `<button class="zeile" data-a="eintragOeffnen" data-id="${esc(e.id)}">
    <span class="stack"><b>${esc(titel)}</b><span class="sub">${esc([tag, werte].filter(Boolean).join(" · "))}</span>${e.notiz ? `<span class="sub">${esc(e.notiz)}</span>` : ""}</span>
    <span class="go">${SYM.stift}Bearbeiten</span></button>`;
}

function vZuletzt() {
  if (!st.geladen.has("eintraege") || !st.geladen.has("uebungen")) return `<p class="small">Lädt …</p>`;
  const liste = verlauf.zuletzt(st.bestand.eintraege);
  if (!liste.length) return `<div class="nochleer">${KALENDER}<b>Noch keine Einträge.</b><span class="lbl">Starte ein Workout oder trage eine einzelne Übung als Schnelleintrag ein.</span></div>`;
  return liste.map(verlaufZeile).join("");
}

// ---------- Wochenüberblick und Auswertung (Datenmodell, Abschnitt 12; Etappe D, Teilschritt 1) ----------
const summenGeladen = () => ["eintraege", "uebungen", "trainingsarten"].every((s) => st.geladen.has(s));
/** Distanz als Zahl und Einheit; ohne Distanz „0 km“ statt „0 m“. */
const distanzTeile = (m) => (m ? ein.distanzText(m) : "0 km").split(" ");

/** Zahl und Einheit der dritten Kachel, je nach gewähltem Wert. */
function kachelTeile(k) {
  if (k.art === "eintraege") return [String(k.wert), k.wert === 1 ? "Eintrag" : "Einträge"];
  if (k.art === "dauer_s") { const t = aw.trainingsdauerTeile(k.wert); return [t.zahl, t.einheit]; }
  return distanzTeile(k.wert);
}

function vWoche() {
  const w = summenGeladen() ? aw.wochenueberblick(st.bestand, heute()) : null, { von, bis } = aw.wocheVon(heute());
  // Solange noch geladen wird, stehen die Tage schon da, nur ohne Punkte. So springt nichts.
  const tage = aw.wochentage(w ? st.bestand.eintraege : [], heute()).map((t) =>
    `<div class="${[t.trainiert && "da", t.heute && "jetzt"].filter(Boolean).join(" ")}"><small>${t.name}</small>${t.tag}<i></i>${t.trainiert ? `<span class="vh">trainiert</span>` : ""}</div>`).join("");
  const kachel = (zahl, einheit, name) => `<div><b>${esc(zahl)}${einheit ? `<small>${esc(einheit)}</small>` : ""}</b><span>${esc(name)}</span></div>`;
  let kacheln = `<p class="small">Lädt …</p>`;
  if (w) {
    const t = aw.trainingsdauerTeile(w.dauer_s);
    kacheln = kachel(String(w.anzahl), "", w.anzahl === 1 ? "Eintrag" : "Einträge") + kachel(t.zahl, t.einheit, "Trainingsdauer") +
      (w.kachel ? kachel(...kachelTeile(w.kachel), w.kachel.name) : "");
  }
  return `<section class="karte wochenkarte"><div class="kartenkopf"><h2>Diese Woche</h2><span class="lbl">${esc(verlauf.spanneKurz(von, bis))}</span></div>
    <div class="tage" role="group" aria-label="Trainingstage dieser Woche">${tage}</div>
    <div class="woche">${kacheln}</div></section>`;
}

/** Summen einer Zeile, nur was die Übung erfasst: Wdh, Distanz, Übungszeit, Tempo, Höchstgewicht. */
function summenText(s) {
  const tempo = ein.tempoText(s.tempo_dauer_s, s.tempo_distanz_m);
  return [
    s.wiederholungen && `${ein.zahlText(s.wiederholungen)} Wdh`,
    s.distanz_m && ein.distanzText(s.distanz_m),
    s.dauer_s && ein.dauerText(s.dauer_s) + (s.distanz_m ? "" : " Übungszeit"),
    tempo && `${tempo} min/km`,
    s.hoechstgewicht && `höchstens ${ein.zahlText(s.hoechstgewicht)} kg`,
  ].filter(Boolean).join(" · ") || "–";
}

function vAuswertung() {
  const kopf = seitenKopf("Auswertung", { rechts: `<div class="tabs kurz"><button data-a="auswArt" data-v="monat" aria-pressed="${st.ausw.art === "monat"}">Monat</button><button data-a="auswArt" data-v="jahr" aria-pressed="${st.ausw.art === "jahr"}">Jahr</button></div>` });
  if (!summenGeladen()) return `${kopf}<p class="small">Lädt …</p><div class="spacer"></div>`;
  const z = st.ausw, bl = aw.blaettern(z.art, z.monat, heute(), st.bestand.eintraege);
  const t = aw.summentabelle(st.bestand, bl.zeitraum), td = di.trainingsdauerDiagramm(st.bestand.eintraege, bl.zeitraum);
  const zeile = (name, s, klasse, archiviert, id) => `<button class="zeile ${klasse}" data-a="uebungOeffnen" data-id="${esc(id)}" aria-label="Bestwerte und Verlauf: ${esc(name)}"><span class="stack"><b>${esc(name)}${archiviert ? " <small>archiviert</small>" : ""}</b><span class="sub">${esc(summenText(s))}</span></span>${geht.ansehen()}</button>`;
  const gruppe = (g) => {
    if (g.einzeln) return zeile(g.name, g.summe, "kopf", g.archiviert, g.uebung_id);
    const auf = (z.auf || []).includes(g.id);
    return `<button class="zeile kopf" data-a="auswGruppe" data-id="${esc(g.id)}" aria-expanded="${auf}"><span class="stack"><b>${esc(g.name)}</b><span class="sub">${esc(summenText(g.summe))}</span></span>${geht.klappe(auf, "Übungen zeigen", "Übungen ausblenden")}</button>
      ${auf ? `<div class="gruppe">${g.uebungen.map((u) => zeile(u.name, u, "", u.archiviert, u.id)).join("")}</div>` : ""}`;
  };
  const nav = (r, text) => `<button data-a="auswBlaettern" data-v="${esc(r.ziel || "")}" ${r.ziel ? "" : "disabled"}>${text}</button>`;
  const blaettern = `<div class="blaettern">${nav(bl.zurueck, `‹ ${esc(bl.zurueck.text)}`)}<b>${esc(bl.titel)}</b>${nav(bl.weiter, `${esc(bl.weiter.text)} ›`)}</div>`;
  return `${kopf}
  ${diagramm(td.diagramm, td.spalten, { wahl: z.wahl ?? null, aktion: "auswWahl", gesamtText: mehrzahl(t.anzahl, "Eintrag", "Einträge"), oben: blaettern, leerText: "In diesem Zeitraum keine Trainingsdauer erfasst." })}
  ${t.gruppen.map((g) => `<section class="block-liste summen">${gruppe(g)}</section>`).join("")
    || `<p class="leer">In diesem Zeitraum gibt es keine Sätze.</p>`}
  <div class="spacer"></div>`;
}

/** Seite einer Übung: je Messgröße ein Diagramm, darunter die Bestwerte (Datenmodell, Abschnitt 12). */
function vUebung() {
  const u = uebungMit(st.ue.id);
  const kopf = seitenKopf(esc(anzeigeName(u)), { knopf: ["uebungZurueck", "‹ Zurück"] });
  if (!summenGeladen()) return `${kopf}<p class="small">Lädt …</p>`;
  if (!u) return `${kopf}<p class="small">Diese Übung gibt es nicht mehr.</p>`;
  const es = st.bestand.eintraege, tag = (d) => verlauf.tagText(d, heute(), gestern());
  if (st.ue.alle) return kopf + uebungEintraege(u, tag);
  const best = bw.bestwerte(u, es).map((b) => {
    const t = bw.bestwertText(b);
    return `<div class="bestw"><span class="nm">${esc(t.name)}</span><b>${esc(t.wert)}</b><span class="sub">${esc([t.zusatz, tag(b.datum)].filter(Boolean).join(" · "))}</span></div>`;
  }).join("");
  const art = (st.ue.art ||= di.anfangsZeitraum(u, es, heute())), n = st.ue.zurueck || 0;
  const spalten = di.abschnitte(art, heute(), n), tage = di.tageMit(u, es);
  const frueher = !!tage && tage.erster < spalten[0].von;
  const blaettern = `<div class="blaettern spanne"><button data-a="ueBlaettern" data-v="1" ${frueher ? "" : "disabled"}>‹ Früher</button><b>${esc(di.spanneText(spalten[0].von, spalten.at(-1).bis))}</b><button data-a="ueBlaettern" data-v="-1" ${n ? "" : "disabled"}>Später ›</button></div>`;
  return `${seitenKopf(esc(anzeigeName(u)), { knopf: ["uebungZurueck", "‹ Zurück"], unter: `<div class="tabs">${di.ZEITRAEUME.map(([v, name]) => `<button data-a="ueZeitraum" data-v="${v}" aria-pressed="${v === art}">${name}</button>`).join("")}</div>` })}
  ${di.diagramme(u, es, spalten).map((x, i) => diagramm(x, spalten, { wahl: st.ue.wahl, aktion: "ueWahl", oben: i ? "" : blaettern })).join("")}
  <p class="small einzug">Antippen zeigt die Werte für ${{ halbjahr: "diese Woche", jahr: "diesen Monat" }[art] || "diesen Tag"}.</p>
  ${best ? `<section class="block-liste">${listenKopf("Bestwerte")}${best}</section>` : ""}
  ${tage ? `<button class="btn big secondary" data-a="ueAlle">Alle Einträge ansehen</button>` : ""}
  <div class="spacer"></div>`;
}

/** Alle Einträge mit der Übung, neueste zuerst, je Eintrag nur die Summe. */
function uebungEintraege(u, tag) {
  const zeilen = bw.verlaufJeUebung(u, st.bestand.eintraege).map((z) => {
    const wo_ = z.eintrag.art === "gtg" ? "Grease the Groove" : z.eintrag.art === "workout" ? z.eintrag.name || "Training" : "";
    const sub = [tag(z.eintrag.datum), wo_, z.saetze > 1 ? `${z.saetze} Sätze` : "", z.tempo ? `${z.tempo} min/km` : ""].filter(Boolean).join(" · ");
    return `<button class="zeile" data-a="eintragOeffnen" data-id="${esc(z.eintrag.id)}"><span class="stack"><b>${esc(z.text)}</b><span class="sub">${esc(sub)}</span>${z.bestwert ? `<span class="marke">Bestwert</span>` : ""}</span>${geht.bearbeiten()}</button>`;
  }).join("");
  return `<section class="block-liste">${listenKopf("Alle Einträge")}${zeilen || `<p class="small">Noch keine Sätze.</p>`}</section>
  <div class="spacer"></div>`;
}

/** „8:26 Std.“ in Zahl und kleine Einheit teilen. */
function zahlMitEinheit(text) {
  const i = text.indexOf(" ");
  return i < 0 ? esc(text) : `${esc(text.slice(0, i))}<small>${esc(text.slice(i + 1))}</small>`;
}

/**
 * Ein Diagramm. Die Spalten darüber sind Knöpfe: Der angetippte Abschnitt steht in allen Diagrammen oben als Zahl.
 * Mit `oben` (der Zeile zum Blättern) steht es groß im grünen Kopf, sonst in einer Karte.
 */
function diagramm(x, spalten, { wahl = null, aktion, gesamtText, oben = "", leerText = "In diesem Zeitraum nichts erfasst." }) {
  const zahl = wahl == null ? x.gesamt : x.werte[wahl];
  const B = 300, H = oben ? 120 : 92, breit = B / spalten.length, a = x.achse;
  const mitte = (i) => (i + 0.5) * breit;
  const y = (v) => { const t = (v - a.min) / (a.max - a.min); return 6 + (H - 6) * (x.umgekehrt ? t : 1 - t); };
  const rahmen = (inhalt) => (oben ? `<section class="kopfrest dia">${oben}${inhalt}</section>` : `<section class="karte dia">${inhalt}</section>`);
  const kopf = `<div class="dkopf"><span class="nm">${esc(x.name)}</span><b>${zahl == null ? "–" : zahlMitEinheit(x.text(zahl))}</b><span class="sub">${wahl == null ? esc(gesamtText || (x.groesse === "tempo" ? "Durchschnitt im Zeitraum" : "im ganzen Zeitraum")) : esc(spalten[wahl].titel)}</span></div>`;
  if (!a) return rahmen(`${kopf}<p class="small">${leerText}</p>`);
  const blass = (i) => (wahl != null && wahl !== i ? ` class="blass"` : "");
  const balken = (v, i) => {
    const b = Math.min(24, breit * 0.72), h = Math.max(2, H - y(v)), r = Math.min(4, b / 2, h), l = mitte(i) - b / 2;
    return `<path${blass(i)} d="M${l} ${H}v${r - h}q0 ${-r} ${r} ${-r}h${b - 2 * r}q${r} 0 ${r} ${r}v${h - r}z"/>`;
  };
  const punkte = x.werte.map((v, i) => [v, i]).filter(([v]) => v != null);
  const inhalt = x.form === "balken" ? punkte.map(([v, i]) => balken(v, i)).join("")
    : `<polyline points="${punkte.map(([v, i]) => `${mitte(i)},${y(v)}`).join(" ")}"/>${punkte.map(([v, i]) => `<circle${blass(i)} cx="${mitte(i)}" cy="${y(v)}" r="4"/>`).join("")}`;
  return rahmen(`${kopf}
    <div class="plot" style="aspect-ratio:${B}/${H + 2}"><svg viewBox="0 0 ${B} ${H + 2}" aria-hidden="true">${a.marken.map((m) => `<line x1="0" x2="${B}" y1="${y(m.wert)}" y2="${y(m.wert)}"/>`).join("")}${inhalt}</svg>
      <div class="spalten">${spalten.map((s, i) => `<button data-a="${aktion}" data-v="${i}" aria-pressed="${wahl === i}" aria-label="${esc(`${s.titel}: ${x.werte[i] == null ? "nichts erfasst" : x.text(x.werte[i])}`)}"></button>`).join("")}</div>
      <div class="ymarken" aria-hidden="true">${a.marken.map((m) => `<span style="top:${(y(m.wert) / (H + 2)) * 100}%">${esc(m.text)}</span>`).join("")}</div>
      <div class="xmarken" aria-hidden="true">${spalten.map((s, i) => (s.achse ? `<span style="left:${(mitte(i) / B) * 100}%">${esc(s.achse)}</span>` : "")).join("")}</div></div>`);
}

function vVerlauf() {
  const geladen = st.geladen.has("eintraege") && st.geladen.has("uebungen");
  const gruppen = geladen ? verlauf.nachMonaten(st.bestand.eintraege) : [];
  const inhalt = !geladen ? `<p class="small">Lädt …</p>`
    : !gruppen.length ? `<section class="karte nochleer">${KALENDER}<b>Noch keine Einträge.</b></section>`
    : gruppen.map((g) => `<section class="block-liste">${listenKopf(esc(g.titel), mehrzahl(g.eintraege.length, "Eintrag", "Einträge"))}${g.eintraege.map(verlaufZeile).join("")}</section>`).join("");
  return `
  ${seitenKopf("Verlauf")}
  ${inhalt}
  <div class="spacer"></div>`;
}

/** Eintrag aus „Zuletzt“ oder dem Verlauf öffnen. */
function oeffneEintrag(id) {
  const e = st.bestand.eintraege.find((x) => x.id === id);
  if (!e) return melde("Den Eintrag gibt es nicht mehr.");
  st.herkunft = ["verlauf", "uebung"].includes(st.ansicht) ? st.ansicht : "heute";
  if (st.herkunft === "uebung") st.ue.y = window.scrollY;
  if (st.herkunft === "verlauf") st.verlaufY = window.scrollY;
  st.gtgAndere = null;
  if (e.art === "schnelleintrag") oeffneSchnelleintrag(e);
  else if (e.art === "workout" && e.status === "fertig") oeffneKorrektur(e);
  else oeffneBearbeiten(e);
}

/** Zurück dorthin, woher Schnelleintrag oder Bearbeiten geöffnet wurden. */
function zurueck() {
  st.ansicht = st.herkunft || "heute";
  st.herkunft = "heute";
}

// ---------- Gemeinsames für Einträge ----------
const heute = () => kalendertag(new Date());
const gestern = () => { const d = new Date(); d.setDate(d.getDate() - 1); return kalendertag(d); };
const uebungMit = (id) => st.bestand.uebungen.find((u) => u.id === id) || null;
/** Übungen, die man auswählen kann: nicht archiviert, mit vorhandener Trainingsart. Versteckte Übungen (Laufen) gehören dazu. */
const waehlbareUebungen = () => st.bestand.uebungen.filter((u) => !u.archiviert && st.bestand.trainingsarten.some((t) => t.id === u.trainingsart_id));
/** Archivierte Übungen, die zur Suche passen: „Wieder einblenden“ statt eine zweite anzulegen (Abschnitt 7). */
function archivTreffer(q) {
  const n = stamm.vergleichsName(q);
  if (!n) return [];
  const archiv = st.bestand.uebungen.filter((u) => u.archiviert && st.bestand.trainingsarten.some((t) => t.id === u.trainingsart_id));
  const nah = stamm.aehnlicheNamen(q, archiv.map((u) => ({ id: u.id, name: anzeigeName(u) }))).map((x) => x.id);
  return archiv.filter((u) => nah.includes(u.id) || stamm.vergleichsName(anzeigeName(u)).includes(n)).slice(0, 3);
}
const archivZeile = (u) => `<div class="zeile archiv"><span class="stack"><b>${esc(anzeigeName(u))}</b><span class="sub">archiviert</span></span>
  <button class="link" data-a="einblenden" data-id="${esc(u.id)}" ${darfSchreiben() ? "" : "disabled"}>Wieder einblenden</button></div>`;
/** Name einer Übung; die versteckte Übung einer eigenständigen Trainingsart heißt wie diese. */
function anzeigeName(u) {
  if (!u) return "unbekannte Übung";
  return stamm.istVersteckt(u, st.bestand) ? taName(u.trainingsart_id) : u.name;
}
const EINGABE = {
  gewicht_kg: { feld: "gewicht_kg", modus: "decimal", einheit: "kg", platzhalter: "0" },
  wiederholungen: { feld: "wiederholungen", modus: "numeric", einheit: "", platzhalter: "0" },
  distanz_m: { feld: "distanz_km", modus: "decimal", einheit: "km", platzhalter: "0" },
  dauer_s: { feld: "dauer_ziffern", modus: "numeric", einheit: "", platzhalter: "m:ss" },
};
/** Wert eines Eingabefelds, wie er angezeigt wird (Dauer als Uhr). */
const feldWert = (k, felder) => (k === "dauer_s" ? ein.ziffernAnzeige(felder.dauer_ziffern) : felder[EINGABE[k].feld] || "");

// ---------- Grease the Groove: Karte auf der Startseite ----------
// Der Start wird nur auf dem Gerät gemerkt (Datenmodell, Abschnitt 8), je Konto getrennt.
const gtgSchluessel = () => "gtg-start-" + st.nutzer.uid;
const merkeGtgStarts = (starts) => ls.set(gtgSchluessel(), starts.length ? JSON.stringify(starts) : null);
/** Grease the Groove heute: Eintrag, Starts auf dem Gerät und die Übungen auf der Karte. */
function gtgLage() {
  let gemerkt = null;
  try { gemerkt = JSON.parse(ls.get(gtgSchluessel()) || "null"); } catch (_) { gemerkt = null; }
  const e = ein.gtgEintragAm(st.bestand.eintraege, heute()), starts = ein.gtgStarts(gemerkt, heute(), st.bestand.uebungen);
  return { e, starts, zeilen: ein.gtgZeilen(e, starts, (id) => anzeigeName(uebungMit(id))) };
}
const gtgLaeuftMit = (uebungId) => gtgLage().zeilen.some((z) => z.uebung_id === uebungId);

function gtgKarte() {
  if (!st.geladen.has("eintraege") || !st.geladen.has("uebungen")) return "";
  const g = gtgLage(), aus = darfSchreiben() ? "" : "disabled";
  if (!g.zeilen.length) return "";
  const zeile = ({ uebung_id: id, start }) => {
    const u = uebungMit(id), k = ein.gtgKnopf(g.e, start, id), kid = `data-id="${esc(id)}"`, name = esc(anzeigeName(u));
    const kg = k?.gewicht_kg != null ? `<small>${esc(ein.zahlText(k.gewicht_kg))} kg</small>` : "";
    const offen = st.gtgAndere?.uebung_id === id;
    const knoepfe = offen ? "" : `<button class="gplus andere" data-a="gtgAndere" ${kid} aria-label="${name}: andere Zahl eintragen" ${aus}>+ …</button>
      ${k ? `<button class="gplus" data-a="gtgPlus" ${kid} aria-label="${name}: Satz mit ${k.wiederholungen} Wiederholungen speichern" ${aus}>+${k.wiederholungen}${kg}</button>` : ""}`;
    const feld = offen ? `<div class="gandere"><label class="feld"><span class="lbl">Wiederholungen${(ein.gtgUebung(g.e, id) || u)?.je_seite ? " je Seite" : ""}</span>
        <input class="textin zahl" id="gtg-zahl" data-b="gtgZahl" data-markieren inputmode="numeric" pattern="[0-9]*" autocomplete="off" value="${esc(st.gtgAndere.wert)}"></label>
        <div class="row2"><button class="btn big secondary" data-a="gtgZahlAbbrechen">Abbrechen</button><button class="btn big primary" data-a="gtgZahlSpeichern">Satz speichern</button></div></div>` : "";
    return `<div class="gzeile"><div class="gsum"><b>${name}</b><span>${esc(ein.gtgZusammenfassung(g.e, id))}</span></div>${knoepfe}${feld}</div>`;
  };
  return `<section class="karte gtg" aria-label="Grease the Groove">
    <div class="kartenkopf"><h2>Grease the Groove</h2>${g.e ? leise("gtgBearbeiten", "", "stift", "Bearbeiten", { vorlesen: "Grease the Groove bearbeiten" }) : ""}</div>
    ${g.zeilen.map(zeile).join("")}
    <div class="wbfuss">${leise("gtgUebungDazu", "", "plus", "Übung", { vorlesen: "Übung hinzufügen", mehr: aus })}${leise("gtgBeenden", "", "haken", "GtG beenden", { vorlesen: "Grease the Groove für heute beenden", mehr: aus })}</div>
  </section>`;
}

function gtgSatz(uebungId, wiederholungen, gewicht_kg) {
  if (!darfSchreiben()) return melde("In diesem Konto speichert die App nichts.");
  // „Heute“ erst beim Tippen bestimmen: Eine Karte von gestern darf nach Mitternacht nichts mehr anhängen.
  if (!gtgLaeuftMit(uebungId)) { st.gtgAndere = null; zeichne(); return melde(GTG_ZU_ENDE); }
  const u = uebungMit(uebungId);
  let plan;
  try {
    plan = ein.planeGtgSatz({ uebung: u, tag: heute(), wiederholungen, gewicht_kg }, st.bestand.eintraege, zeitUndId());
  } catch (e) { return melde(e.message, { dauer: 6000 }); }
  const best = bestwertMeldung(plan.eintrag), satz = `${anzeigeName(u)}: Satz ${plan.nummer}`;
  // Den Start behalten, solange er für „Rückgängig“ gebraucht wird: Fällt der erste Satz weg, bleibt die Übung auf der Karte.
  const g = gtgLage();
  if (!g.starts.some((s) => s.uebung_id === uebungId)) merkeGtgStarts(ein.gtgMitStart(g.starts, { uebung_id: uebungId, datum: heute(), satzgroesse: wiederholungen, gewicht_kg }));
  schreibe(plan.schreiben);
  st.gtgAndere = null;
  zeichne();
  melde(`${satz} gespeichert · ${wiederholungen} Wdh${best}`, { dauer: best ? 10000 : 6000, knopf: "Rückgängig", aktion: () => {
    if (!darfSchreiben()) return;
    schreibe(ein.planeGtgSatzRueckgaengig(plan.eintrag.id, plan.durchgang.id, st.bestand.eintraege, { zeit: sp.jetzt() }).schreiben);
    zeichne();
    melde(`${satz} entfernt.`);
  } });
}
/** Was der Plus-Knopf einer Übung heute trägt, null, wenn sie nicht (mehr) auf der Karte steht. */
const gtgKnopfFuer = (id) => { const g = gtgLage(), z = g.zeilen.find((x) => x.uebung_id === id); return z ? ein.gtgKnopf(g.e, z.start, id) : null; };
const GTG_ZU_ENDE = "Grease the Groove läuft nicht mehr. Starte es über „Schnelleintrag“ neu.";

/** „GtG beenden“: Karte weg, Sätze bleiben. Gestartete Übungen ohne Satz entfallen. */
function gtgBeenden() {
  if (!darfSchreiben()) return melde("In diesem Konto speichert die App nichts.");
  const { e, starts } = gtgLage(), id = e?.id;
  if (e) schreibe(ein.planeGtgBeenden(e, { zeit: sp.jetzt() }).schreiben);
  merkeGtgStarts([]);
  st.gtgAndere = null;
  zeichne();
  melde(e ? "Grease the Groove für heute beendet. Deine Sätze sind gespeichert." : "Grease the Groove beendet, ohne Satz.", { dauer: 8000, knopf: "Rückgängig", aktion: () => {
    const jetzt = id && st.bestand.eintraege.find((x) => x.id === id);
    if (jetzt?.gtg_beendet_am) schreibe(ein.planeGtgWeiter(jetzt, { zeit: sp.jetzt() }).schreiben);
    merkeGtgStarts(starts);
    zeichne();
    melde("Grease the Groove läuft weiter.");
  } });
}

/** Zusatz zur Meldung nach dem Speichern, wenn der Eintrag einen Bestwert bringt. Vor `schreibe` aufrufen. */
function bestwertMeldung(eintrag) {
  const t = bw.meldungText(bw.neueBestwerte(eintrag, st.bestand.eintraege, st.bestand.uebungen), nameVon);
  return t ? `. ${t}` : "";
}

// ---------- Schnelleintrag (Datenmodell, Abschnitt 8) ----------
// Felder: Übung, Werte (als Text, wie getippt), Tag, Notiz, Schalter „Grease the Groove“.
// Eingabefelder werden beim Tippen nicht neu gezeichnet; abhängige Teile (Tempo, Speichern) einzeln erneuert.

function felderFuer(uebungId, art) {
  return ein.felderAusWerten(uebungId ? ein.letzteWerte(uebungId, st.bestand.eintraege, art) || {} : {});
}

/**
 * Öffnet den Schnelleintrag. Ohne Eintrag: neu, vorbefüllt mit der zuletzt benutzten Übung.
 * Mit Eintrag (aus dem Verlauf): dasselbe Formular, vorbefüllt mit dem gespeicherten Eintrag, dazu „Löschen“.
 */
function oeffneSchnelleintrag(eintrag = null) {
  if (eintrag) {
    const x = eintrag.bloecke?.[0]?.uebungen?.[0];
    const tag = eintrag.datum === heute() ? "heute" : eintrag.datum === gestern() ? "gestern" : "anders";
    st.schnell = { uebung_id: x?.uebung_id || null, zuletzt: null, felder: ein.felderAusWerten(x?.durchgaenge?.[0]?.werte || {}), getippt: true,
      tag, datum: eintrag.datum, notiz: eintrag.notiz || "", notizOffen: !!eintrag.notiz, gtg: false, suche: "",
      bearbeitet: eintrag.id, loeschFrage: false };
  } else {
    const gueltig = new Set(waehlbareUebungen().map((u) => u.id));
    const id = ein.zuletztImSchnelleintrag(st.bestand.eintraege, gueltig);
    st.schnell = { uebung_id: id, zuletzt: id, felder: felderFuer(id, "schnelleintrag"), getippt: false,
      tag: "heute", datum: "", notiz: "", notizOffen: false, gtg: false, suche: "", bearbeitet: null, loeschFrage: false };
    st.herkunft = "heute";
  }
  st.ansicht = "schnell";
}

/** „+ Übung“ auf der Karte: derselbe Bildschirm, nur für Grease the Groove. Vorgewählt ist die zuletzt gesammelte, die noch fehlt. */
function oeffneGtgUebung() {
  oeffneSchnelleintrag();
  const passt = new Set(gtgWaehlbar().map((u) => u.id));
  const id = ein.zuletztImSchnelleintrag(st.bestand.eintraege.filter((e) => e.art === "gtg"), passt) || ein.zuletztBenutzt(st.bestand.eintraege).find((x) => passt.has(x)) || null;
  Object.assign(st.schnell, { nurGtg: true, gtg: true, uebung_id: id, zuletzt: id, felder: felderFuer(id, "gtg") });
}
/** Übungen, die sich heute noch dazunehmen lassen. */
const gtgWaehlbar = () => waehlbareUebungen().filter((u) => u.messgroessen.includes("wiederholungen") && !gtgLaeuftMit(u.id));

function waehleSchnellUebung(id) {
  const s = st.schnell;
  s.uebung_id = id;
  s.suche = "";
  if (!s.nurGtg && !(uebungMit(id)?.messgroessen || []).includes("wiederholungen")) s.gtg = false;
  // Beim Bearbeiten bleiben die getippten Werte stehen, soweit die neue Übung die Messgröße hat.
  if (!s.bearbeitet) s.felder = felderFuer(id, s.gtg ? "gtg" : "schnelleintrag");
  if (!s.bearbeitet) { s.getippt = false; s.eigene = {}; }
}

/** Messgrößen, die im Schnelleintrag als Feld erscheinen. Grease the Groove: nur Satzgröße und Gewicht. */
function schnellMessgroessen(s, u) {
  const m = stamm.ordneMessgroessen(u?.messgroessen);
  return s.gtg ? m.filter((k) => k === "wiederholungen" || k === "gewicht_kg") : m;
}

/** Prüft den Schnelleintrag. @returns {{ ok, werte, fehler, datum }} */
function pruefeSchnell() {
  const s = st.schnell, u = uebungMit(s.uebung_id);
  if (!u) return { ok: false, fehler: "" };
  const { werte, fehler } = ein.werteAusFeldern(schnellMessgroessen(s, u), s.felder);
  if (fehler) return { ok: false, fehler };
  if (s.gtg && !u?.messgroessen.includes("wiederholungen")) return { ok: false, fehler: "Grease the Groove geht nur mit Übungen, die Wiederholungen erfassen." };
  if (s.gtg && gtgLaeuftMit(u.id)) return { ok: false, fehler: `${anzeigeName(u)} sammelst du heute schon.` };
  if (s.gtg) return werte.wiederholungen > 0 ? { ok: true, werte } : { ok: false, fehler: "" };
  const datum = s.tag === "heute" ? heute() : s.tag === "gestern" ? gestern() : s.datum;
  if (!datum) return { ok: false, fehler: "" };
  if (datum > heute()) return { ok: false, fehler: "Der Tag liegt in der Zukunft." };
  return { ok: ein.hatWert(werte), werte, datum, fehler: "" };
}

function schnellTreffer() {
  const s = st.schnell;
  const q = s.suche.trim();
  if (!q) return "";
  const n = stamm.vergleichsName(q);
  const alle = s.nurGtg ? gtgWaehlbar() : waehlbareUebungen();
  const enthalten = alle.filter((u) => stamm.vergleichsName(anzeigeName(u)).includes(n));
  const aehnlich = stamm.aehnlicheNamen(q, alle.map((u) => ({ id: u.id, name: anzeigeName(u) })));
  const ids = [...new Set([...enthalten.map((u) => u.id), ...aehnlich.map((x) => x.id)])].slice(0, 6);
  const archiv = archivTreffer(q);
  // Nicht wählbar, aber vorhanden (läuft schon oder ohne Wiederholungen): sagen statt noch einmal anlegen lassen.
  const vorhanden = s.nurGtg && waehlbareUebungen().find((u) => stamm.vergleichsName(anzeigeName(u)) === n && !alle.includes(u));
  if (vorhanden) return `<p class="small">${esc(anzeigeName(vorhanden))} ${gtgLaeuftMit(vorhanden.id) ? "sammelst du heute schon." : "erfasst keine Wiederholungen."}</p>`;
  const gleich = [...alle, ...archiv].some((u) => stamm.vergleichsName(anzeigeName(u)) === n);
  return ids.map((id) => {
    const u = uebungMit(id);
    const sub = stamm.istVersteckt(u, st.bestand) ? "eigenständige Trainingsart" : taName(u.trainingsart_id);
    return `<button class="zeile" data-a="qWahl" data-id="${esc(id)}"><span class="stack"><b>${esc(anzeigeName(u))}</b><span class="sub">${esc(sub)}</span></span>${gewaehltText(id === s.uebung_id)}</button>`;
  }).join("") + archiv.map(archivZeile).join("") + (gleich ? "" : `<button class="zeile neu" data-a="qNeu"><span class="stack"><b>„${esc(q)}“ neu anlegen</b></span><span class="go">${SYM.plus}Anlegen</span></button>`);
}

function vSchnell() {
  const s = st.schnell, u = uebungMit(s.uebung_id);
  const alle = s.nurGtg ? gtgWaehlbar() : waehlbareUebungen();
  // Feste Reihenfolge, damit kein Knopf unter dem Finger wegrutscht: zuletzt benutzt, dann nach letzter Verwendung,
  // dann nach Name. Eine über die Suche gewählte Übung kommt als letzter Knopf dazu.
  const reihe = [s.zuletzt, ...ein.zuletztBenutzt(st.bestand.eintraege), ...[...alle].sort((a, b) => anzeigeName(a).localeCompare(anzeigeName(b), "de-DE")).map((x) => x.id)];
  const knoepfe = [...new Set(reihe)].filter((id) => id && alle.some((x) => x.id === id)).slice(0, 4);
  if (s.uebung_id && !knoepfe.includes(s.uebung_id)) knoepfe.splice(3, 1, s.uebung_id);
  const kacheln = knoepfe.map((id) => `<button class="kachel" data-a="qWahl" data-id="${esc(id)}" aria-pressed="${id === s.uebung_id}">${id === s.uebung_id ? HAKEN : ""}<span>${esc(anzeigeName(uebungMit(id)))}</span></button>`).join("");
  const mg = schnellMessgroessen(s, u);
  // Ein gespeicherter Eintrag behält sein eigenes „je Seite“, auch wenn die Übung inzwischen anders steht.
  const gespeichert = s.bearbeitet && st.bestand.eintraege.find((e) => e.id === s.bearbeitet)?.bloecke?.[0]?.uebungen?.[0];
  const jeSeite = !!(gespeichert && gespeichert.uebung_id === s.uebung_id ? gespeichert : u)?.je_seite;
  const name = (k) => k === "wiederholungen" ? (s.gtg ? "Satzgröße" : "Wiederholungen") + (jeSeite ? " je Seite" : "")
    : k === "dauer_s" ? "Dauer" + (jeSeite ? " je Seite" : "") : stamm.MESSGROESSE_NAME[k];
  const feld = (k) => { const e = EINGABE[k]; return `<label class="grossfeld${s.bearbeitet || s.eigene?.[k] ? " da" : ""}"><span class="lbl">${esc(name(k))}</span><span class="in">
      <input id="q-${k}" data-b="qWert" data-k="${k}" data-markieren inputmode="${e.modus}" ${e.modus === "numeric" ? 'pattern="[0-9]*"' : ""} autocomplete="off" placeholder="${e.platzhalter}" value="${esc(feldWert(k, s.felder))}">${e.einheit ? `<em>${e.einheit}</em>` : ""}</span></label>`; };
  const gtgMoeglich = u && !s.nurGtg && u.messgroessen.includes("wiederholungen") && !s.bearbeitet;
  const lage = gtgLage(), laeuft = !!u && gtgLaeuftMit(u.id);
  const andere = lage.zeilen.map((z) => anzeigeName(uebungMit(z.uebung_id))).join(", ");
  const gtgText = laeuft ? "Diese Übung sammelst du heute schon, siehe Übersicht."
    : lage.e?.gtg_beendet_am ? "Heute schon beendet. Mit dem Start sammelst du weiter."
    : andere ? `Kommt auf der Übersicht zu ${andere} dazu.`
    : "Einzelne Sätze über den Tag verteilt";
  const p = pruefeSchnell(), loeschbar = s.bearbeitet && !s.loeschFrage;
  // Speichern steht direkt unter den Zahlenfeldern und bleibt so auch bei offener Zifferntastatur sichtbar
  // (Micha, 28.11.2026: das Mitrücken über der Tastatur lag am iPhone hinter der Leiste der Tastatur).
  return `
  ${seitenKopf(s.nurGtg ? "Weitere Übung" : s.bearbeitet ? "Eintrag bearbeiten" : "Schnelleintrag", { knopf: ["schnellAbbrechen", "Abbrechen"] })}
  <section class="karte uebungswahl">
    ${kacheln ? `<div class="kacheln" role="group" aria-label="Übung">${kacheln}</div>` : `<p class="small">Noch keine Übung. Tippe den Namen unten ein, dann lässt sie sich anlegen.</p>`}
    <label class="suchfeld">${SYM.lupe}<input id="q-suche" data-b="qSuche" aria-label="Andere suchen oder neu anlegen" placeholder="Andere suchen oder neu anlegen" autocomplete="off" autocapitalize="words" value="${esc(s.suche)}"></label>
    <div class="treffer" id="q-treffer">${schnellTreffer()}</div></section>
  ${u ? `<section class="karte vorgaben schnellwerte"><div class="grossfelder">${mg.map(feld).join("")}</div>
    ${mg.includes("distanz_m") && mg.includes("dauer_s") ? `<p class="tempo" id="q-tempo">${tempoHtml()}</p>` : ""}
    <p class="fehler" id="q-fehler">${esc(p.fehler || "")}</p>
    <div class="speicherzeile">${loeschbar ? leise("qLoeschFrage", "", "weg", "Löschen", { warn: true, vorlesen: "Schnelleintrag löschen", mehr: darfSchreiben() ? "" : "disabled" }) : ""}
      <button class="btn big primary" id="q-speichern" data-a="schnellSpeichern" ${p.ok && darfSchreiben() ? "" : "disabled"}>${s.nurGtg ? "Dazunehmen" : s.gtg ? "Grease the Groove starten" : "Speichern"}</button></div></section>` : loeschbar ? leise("qLoeschFrage", "", "weg", "Schnelleintrag löschen", { warn: true, mehr: darfSchreiben() ? "" : "disabled" }) : ""}
  ${s.bearbeitet && s.loeschFrage ? `<div class="hinweis frage"><span>Diesen Schnelleintrag wirklich löschen? Das lässt sich nicht rückgängig machen.</span>
    <div class="zeilen"><button class="btn danger" data-a="qLoeschen">Löschen</button><button class="btn secondary" data-a="qLoeschNein">Behalten</button></div></div>` : ""}
  ${u && (!s.gtg || gtgMoeglich) ? `<section class="karte wann">${s.gtg ? "" : `<div class="feld"><span class="lbl">Wann?</span>${tagWahl("qTag", s.tag)}
      ${s.tag === "anders" ? `<input class="textin" type="date" id="q-datum" data-b="qDatum" max="${heute()}" value="${esc(s.datum)}">` : ""}</div>
      ${s.notizOffen || s.notiz ? `<label class="feld"><span class="lbl">Notiz</span><textarea class="textin notiz" id="q-notiz" data-b="qNotiz" rows="2">${esc(s.notiz)}</textarea></label>`
        : plusLink("qNotiz", "", "Notiz")}`}
    ${gtgMoeglich ? schalter("qGtg", s.gtg, "Grease the Groove", gtgText, laeuft && !s.gtg) : ""}</section>` : ""}
  <div class="spacer"></div>`;
}

function tempoHtml() {
  const { werte } = ein.werteAusFeldern(["distanz_m", "dauer_s"], st.schnell.felder);
  const t = ein.tempoText(werte.dauer_s, werte.distanz_m);
  return `<span>Tempo</span><span><b>${t ? `${esc(t)}</b> min/km` : "–</b>"}</span>`;
}

/** Erneuert beim Tippen nur Tempo, Fehlertext und den Speichern-Knopf. */
function aktualisiereSchnell() {
  const p = pruefeSchnell();
  const t = $("q-tempo"); if (t) t.innerHTML = tempoHtml();
  const f = $("q-fehler"); if (f) f.textContent = p.fehler || "";
  const k = $("q-speichern"); if (k) k.disabled = !(p.ok && darfSchreiben());
}

function speichereSchnell() {
  const s = st.schnell, u = uebungMit(s.uebung_id);
  if (!darfSchreiben()) return melde("In diesem Konto speichert die App nichts.");
  const p = pruefeSchnell();
  if (!p.ok) return melde(p.fehler || "Bitte mindestens einen Wert eingeben.");
  if (s.gtg) {
    const g = gtgLage(), zeit = sp.jetzt();
    const start = { uebung_id: u.id, datum: heute(), satzgroesse: p.werte.wiederholungen, gewicht_kg: p.werte.gewicht_kg ?? null, zeit };
    merkeGtgStarts(ein.gtgMitStart(g.starts, start));
    if (g.e?.gtg_beendet_am) schreibe(ein.planeGtgWeiter(g.e, { zeit }).schreiben);
    st.schnell = null;
    zurueck();
    return melde(`Grease the Groove mit ${anzeigeName(u)}. Ein Tipp auf „+${start.satzgroesse}“ speichert einen Satz.`, { dauer: 6000, knopf: "Rückgängig", aktion: () => {
      const jetzt = gtgLage();
      if (ein.gtgUebung(jetzt.e, start.uebung_id)?.durchgaenge.some((d) => d.abgehakt_am > zeit)) return melde("Es gibt schon einen Satz. Ändern geht über „Bearbeiten“ auf der Karte.");
      merkeGtgStarts(g.starts);
      if (g.e?.gtg_beendet_am && jetzt.e && !jetzt.e.gtg_beendet_am) schreibe(ein.planeGtgBeenden(jetzt.e, { zeit: sp.jetzt() }).schreiben);
      zeichne();
      melde(`${anzeigeName(u)} wieder entfernt.`);
    } });
  }
  if (s.bearbeitet) return speichereSchnellGeaendert(u, p);
  let plan;
  try {
    plan = ein.planeSchnelleintrag({ uebung: u, werte: p.werte, datum: p.datum, notiz: s.notiz }, zeitUndId());
  } catch (e) { return melde(e.message, { dauer: 6000 }); }
  const best = bestwertMeldung(plan.eintrag);
  schreibe(plan.schreiben);
  st.schnell = null;
  zurueck();
  const id = plan.eintrag.id;
  melde(`${anzeigeName(u)} gespeichert: ${ein.werteText(p.werte, u.je_seite)}${best}`, { dauer: best ? 10000 : 8000, knopf: "Rückgängig", aktion: () => {
    if (!darfSchreiben()) return;
    schreibe([{ sammlung: "eintraege", id, loeschen: true }]);
    zeichne();
    melde("Schnelleintrag entfernt.");
  } });
}

/** Gespeicherten Schnelleintrag ändern (aus dem Verlauf geöffnet). Dasselbe Dokument, kein „Rückgängig“. */
function speichereSchnellGeaendert(u, p) {
  const s = st.schnell;
  const alt = st.bestand.eintraege.find((e) => e.id === s.bearbeitet);
  if (!alt) { st.schnell = null; zurueck(); return melde("Den Eintrag gibt es nicht mehr."); }
  let plan;
  try {
    plan = ein.planeSchnelleintragAendern(alt, { uebung: u, werte: p.werte, datum: p.datum, notiz: s.notiz }, { zeit: sp.jetzt() });
  } catch (e) { return melde(e.message, { dauer: 6000 }); }
  schreibe(plan.schreiben);
  st.schnell = null;
  zurueck();
  melde(`${anzeigeName(u)} gespeichert: ${ein.werteText(p.werte, plan.eintrag.bloecke[0].uebungen[0].je_seite)}`);
}

function loescheSchnell() {
  if (!darfSchreiben()) return melde("In diesem Konto speichert die App nichts.");
  schreibe([{ sammlung: "eintraege", id: st.schnell.bearbeitet, loeschen: true }]);
  st.schnell = null;
  zurueck();
  melde("Schnelleintrag gelöscht.");
}

// ---------- Bearbeiten-Ansicht (Datenmodell, Abschnitt 8; Kern für Teilschritt 4 und Etappe B) ----------
// Arbeitet auf einer Kopie des Eintrags. Werte stehen als Text je Durchgang in `felder`, bis gespeichert wird.

function oeffneBearbeiten(eintrag) {
  const entwurf = structuredClone(eintrag);
  const felder = {};
  for (const b of entwurf.bloecke) for (const x of b.uebungen) for (const d of x.durchgaenge) felder[d.id] = ein.felderAusWerten(d.werte);
  // Tag und Notiz (bei Grease the Groove; Workouts bekommen Tag, Dauer, Name und Notiz in Etappe B).
  const tagWahl = entwurf.datum === heute() ? "heute" : entwurf.datum === gestern() ? "gestern" : "anders";
  st.bearb = { entwurf, felder, menue: null, loeschFrage: false, tagWahl, datum: entwurf.datum, notizOffen: !!entwurf.notiz };
  st.ansicht = "bearbeiten";
}

/** Messgrößen einer Zeile. Grease the Groove: nur Wiederholungen und Gewicht. */
function bearbMessgroessen(x) {
  const m = stamm.ordneMessgroessen(uebungMit(x.uebung_id)?.messgroessen || Object.keys(x.durchgaenge[0]?.werte || {}));
  return st.bearb.entwurf.art === "gtg" ? m.filter((k) => k === "wiederholungen" || k === "gewicht_kg") : m;
}

function findeZeile(id) {
  for (const b of st.bearb.entwurf.bloecke) for (const x of b.uebungen) {
    const i = x.durchgaenge.findIndex((d) => d.id === id);
    if (i >= 0) return { x, d: x.durchgaenge[i], i };
  }
  return null;
}

/** Gewählter Tag in der Bearbeiten-Ansicht. */
const bearbDatum = (b) => (b.tagWahl === "heute" ? heute() : b.tagWahl === "gestern" ? gestern() : b.datum);

/** Prüft die Zeilen und baut den Eintrag zum Speichern. @returns {{ entwurf, fehler }} */
function pruefeBearbeiten() {
  const b = st.bearb;
  let entwurf = structuredClone(b.entwurf);
  if (entwurf.art === "gtg") {
    const datum = bearbDatum(b);
    const fehler = ein.gtgTagFehler(entwurf.id, datum, st.bestand.eintraege, heute());
    if (fehler) return { entwurf, fehler };
    entwurf = ein.tagWechseln(entwurf, datum); // Uhrzeiten der Haken wandern mit
    const notiz = String(entwurf.notiz || "").trim();
    if (notiz) entwurf.notiz = notiz; else delete entwurf.notiz;
  }
  for (const bl of entwurf.bloecke) for (const x of bl.uebungen) {
    const mg = bearbMessgroessen(x);
    let nr = 0;
    for (const d of x.durchgaenge) {
      if (!d.aufwaermsatz) nr++;
      const { werte, fehler } = ein.werteAusFeldern(mg, b.felder[d.id] || {});
      const behalten = Object.fromEntries(Object.entries(d.werte || {}).filter(([k]) => !mg.includes(k)));
      d.werte = { ...behalten, ...werte };
      if (!d.abgehakt_am) continue;
      const wer = `${anzeigeName(uebungMit(x.uebung_id))}, ${d.aufwaermsatz ? "Aufwärmsatz" : "Satz " + nr}`;
      if (fehler) return { entwurf, fehler: `${wer}: ${fehler}` };
      if (!ein.hatWert(d.werte)) return { entwurf, fehler: `${wer}: Bitte einen Wert eingeben oder den Satz löschen.` };
    }
  }
  const uebrig = entwurf.bloecke.some((bl) => bl.uebungen.some((x) => x.durchgaenge.some((d) => d.abgehakt_am)));
  if (!uebrig) return { entwurf, fehler: "Kein abgehakter Satz übrig. Zum Entfernen unten „Tag löschen“ nehmen." };
  return { entwurf, fehler: "" };
}

const uhrzeit = (iso) => new Date(iso).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });

const HAKEN = `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>`;
const sym = (pfad, staerke = 2) => `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="${staerke}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${pfad}</svg>`;
const SYM = {
  plus: sym('<path d="M12 5v14M5 12h14"/>', 2.2),
  haken: sym('<path d="M5 12.8l4.6 4.6L19.2 7.2"/>', 2.4),
  weg: sym('<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l.8 12.5h9.4L17.5 7"/>'),
  stift: sym('<path d="M4.5 19.5l1-4.5L16 4.5l3.5 3.5L9 18.5z"/>'),
  auf: sym('<path d="M5 9l7 7 7-7"/>', 2.2),
  zu: sym('<path d="M5 15l7-7 7 7"/>', 2.2),
  warm: sym('<path d="M12 3.5c.5 3.5 5.5 5.5 5.5 10.5a5.5 5.5 0 0 1-11 0c0-2.5 1.5-4 2.5-5 .3 1.8 1 2.5 1.8 3C11.5 9.5 10.5 6.5 12 3.5z"/>'),
  minus: sym('<path d="M5 12h14"/>', 2.2),
  rechts: sym('<path d="M9 5l7 7-7 7"/>', 2.2),
  wolke: sym('<path d="M7 18.5h10a4 4 0 0 0 .6-7.9A6 6 0 0 0 6.2 9.8 4.4 4.4 0 0 0 7 18.5z"/>'),
  achtung: sym('<path d="M12 4L21 19.5H3zM12 10v4.5M12 17v.1"/>'),
  kreis: sym('<circle cx="12" cy="12" r="8"/>'),
  lupe: sym('<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/>'),
  menue: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/></svg>`,
};
/** Leise Aktion mit Symbol. „+ Satz“ heißt für Vorlesehilfen „Satz hinzufügen“. */
const leise = (aktion, id, symbol, text, { warn = false, vorlesen = "", mehr = "" } = {}) =>
  `<button class="link${warn ? " warn" : ""}" data-a="${aktion}"${id ? ` data-id="${esc(id)}"` : ""}${vorlesen ? ` aria-label="${vorlesen}"` : ""} ${mehr}>${SYM[symbol]}${text}</button>`;
const plusLink = (aktion, id, text) => leise(aktion, id, "plus", text, { vorlesen: `${text} hinzufügen` });

/** Rechts in einer Auswahlzeile: „Wählen“ mit Pfeil führt weiter, „○ Wählen“ und „✓ Gewählt“ bleiben auf dem Bildschirm. */
const GEHT_WEITER = `<span class="go">Wählen${SYM.rechts}</span>`;
const gewaehltText = (an) => `<span class="go">${an ? `${SYM.haken}Gewählt` : `${SYM.kreis}Wählen`}</span>`;

const SPALTE = { gewicht_kg: "kg", wiederholungen: "Wdh", distanz_m: "km", dauer_s: "Zeit" };
const spaltenText = (mg) => mg.map((k) => `<span class="${k}">${SPALTE[k]}</span>`).join("");
/** Zeile über den Sätzen: links Übung oder Runde, rechts einmal die Einheiten. Ab drei Werten stehen sie in einer eigenen Zeile. */
const satzKopf = (titel, mg, { ohneHaken = false, runde = false } = {}) => `<div class="satzkopf${ohneHaken ? " plan" : ""}${runde ? " jerunde" : ""}"><b>${titel}</b>${mg.length > 2 ? "" : spaltenText(mg)}</div>${
  mg.length > 2 ? `<div class="satzkopf viele" aria-hidden="true">${spaltenText(mg)}</div>` : ""}`;
const jeSeiteText = (x) => (x.je_seite ? "<small>je Seite</small>" : "");

/**
 * Eine Satzzeile mit Werten, Haken und Satzmenü „…“. Gemeinsam für Bearbeiten (Aktionen „b…“) und das laufende
 * Workout (Aktionen „w…“). `felder`: getippte Werte je Zeile; fehlt eine Zeile dort, zeigt sie ihre gespeicherten Werte.
 */
function vSatzZeile(d, nr, mg, { felder, menue, p, name = "", satz = "Satz", einheiten = false, ohneHaken = false, ohneAufw = false, loeschen = "Satz löschen" }) {
  const f = felder[d.id] || ein.felderAusWerten(d.werte);
  const offen = !d.abgehakt_am;
  // Beim letzten Durchlauf der Vorlage nicht gemacht: leeres Feld, Wert der Vorlage grau, Zeichen „○“ (Abschnitt 10).
  const zuletztOffen = offen && !!d.zuletzt_offen;
  const grau = offen && d.platzhalter ? ein.felderAusWerten(d.platzhalter) : null;
  // `einheiten`: Die Überschrift der Runde passt nicht zu dieser Zeile, deshalb steht die Einheit am Feld (die Dauer erkennt man am Doppelpunkt).
  const eingabe = (k) => { const e = EINGABE[k]; return `<label class="satzfeld ${k}"><span class="in">
      <input aria-label="${esc(stamm.MESSGROESSE_NAME[k])}" data-b="${p}Wert" data-id="${esc(d.id)}" data-k="${k}" data-markieren inputmode="${e.modus}" ${e.modus === "numeric" ? 'pattern="[0-9]*"' : ""} autocomplete="off" placeholder="${esc((grau && feldWert(k, grau)) || e.platzhalter)}" value="${esc(feldWert(k, f))}"></span>${einheiten && k !== "dauer_s" ? `<em>${SPALTE[k]}</em>` : ""}</label>`; };
  const menueHtml = menue === d.id
    ? `<div class="satzmenue">${ohneAufw ? "" : leise(`${p}Aufw`, d.id, "warm", d.aufwaermsatz ? "Kein Aufwärmsatz" : "Aufwärmsatz")}
        ${leise(`${p}SatzLoeschen`, d.id, "weg", loeschen)}</div>` : "";
  const zeichen = zuletztOffen ? `<span class="zeichen" role="img" aria-label="Beim letzten Mal nicht gemacht" title="Beim letzten Mal nicht gemacht">○</span>` : "";
  const wer = name ? `${name}${zeichen}${d.aufwaermsatz ? "<small>Aufw.</small>" : ""}` : `${d.aufwaermsatz ? "Aufw." : `${satz} ${nr}`}${zeichen}`;
  return `<div class="satz${mg.length > 2 ? " viele" : ""}${offen ? " offen" : ""}${zuletztOffen ? " zuletztoffen" : ""}">
    <span class="nr${name ? " name" : ""}">${wer}</span>
    <div class="satzfelder">${mg.map(eingabe).join("")}</div>
    ${ohneHaken ? "" : `<button class="haken" data-a="${p}Haken" data-id="${esc(d.id)}" aria-pressed="${!offen}" aria-label="Abhaken">${HAKEN}</button>`}
    <button class="mehr" data-a="${p}Menue" data-id="${esc(d.id)}" aria-label="Satzmenü" aria-expanded="${menue === d.id}">${SYM.menue}</button>
  </div>${menueHtml}`;
}

function vBearbeiten() {
  const b = st.bearb, e = b.entwurf;
  const gtg = e.art === "gtg";
  const tagText = datumLang(new Date(e.datum + "T12:00"));
  const tagNotiz = gtg ? `<section class="karte wann"><div class="feld"><span class="lbl">Tag ändern</span>${tagWahl("bTag", b.tagWahl)}
      ${b.tagWahl === "anders" ? `<input class="textin" type="date" id="b-datum" data-b="bDatum" max="${heute()}" value="${esc(b.datum)}">` : ""}</div>
    ${b.notizOffen || e.notiz ? `<label class="feld"><span class="lbl">Notiz</span><textarea class="textin notiz" id="b-notiz" data-b="bNotiz" rows="2">${esc(e.notiz || "")}</textarea></label>`
      : plusLink("bNotizAuf", "", "Notiz")}</section>` : "";
  const bloecke = e.bloecke.map((bl) => bl.uebungen.map((x) => {
    const u = uebungMit(x.uebung_id);
    const mg = bearbMessgroessen(x);
    let nr = 0;
    return `<article class="karte block einzeln">${satzKopf(esc(anzeigeName(u)) + jeSeiteText(x), x.durchgaenge.length ? mg : [])}${x.durchgaenge.map((d) => vSatzZeile(d, d.aufwaermsatz ? 0 : ++nr, mg, { felder: b.felder, menue: b.menue, p: "b" })).join("")}
      <div class="wbfuss">${plusLink("bPlusSatz", x.id, "Satz")}</div></article>`;
  }).join("")).join("");
  const p = pruefeBearbeiten();
  const frage = b.loeschFrage
    ? `<div class="hinweis frage"><span>${gtg ? "Diesen Grease-the-Groove-Tag" : "Diesen Eintrag"} wirklich löschen? Das lässt sich nicht rückgängig machen.</span>
        <div class="zeilen"><button class="btn danger" data-a="bLoeschen">Löschen</button><button class="btn secondary" data-a="bLoeschNein">Behalten</button></div></div>` : "";
  const heuteText = gtg && e.datum === heute() ? (e.gtg_beendet_am ? ". Für heute beendet." : ". Der Tag endet automatisch um Mitternacht.") : "";
  return `
  ${seitenKopf(gtg ? "Grease the Groove" : "Eintrag bearbeiten", { knopf: ["bAbbrechen", "Abbrechen"], unter: `<span>${esc(tagText + heuteText)}</span>` })}
  ${bloecke}
  <p class="small" id="b-offen">${esc(ein.offeneZeilenText(e))}</p>
  ${tagNotiz}
  <p class="fehler" id="b-fehler">${esc(p.fehler)}</p>
  ${frage}
  <div class="spacer"></div>
  <div class="actions quer">${b.loeschFrage ? "" : leise("bLoeschFrage", "", "weg", gtg ? "Tag löschen" : "Eintrag löschen", { warn: true, mehr: darfSchreiben() ? "" : "disabled" })}
    <button class="btn big primary" id="b-speichern" data-a="bSpeichern" ${!p.fehler && darfSchreiben() ? "" : "disabled"}>Speichern</button></div>`;
}

function aktualisiereBearbeiten() {
  const p = pruefeBearbeiten();
  const f = $("b-fehler"); if (f) f.textContent = p.fehler;
  const k = $("b-speichern"); if (k) k.disabled = !!p.fehler || !darfSchreiben();
}

function speichereBearbeiten() {
  if (!darfSchreiben()) return melde("In diesem Konto speichert die App nichts.");
  const p = pruefeBearbeiten();
  if (p.fehler) return melde(p.fehler, { dauer: 6000 });
  let plan;
  try { plan = ein.planeEintragSpeichern(p.entwurf, { zeit: sp.jetzt() }); } catch (e) { return melde(e.message, { dauer: 6000 }); }
  schreibe(plan.schreiben);
  // Wandert ein Grease-the-Groove-Tag von heute weg oder auf heute, gilt der Start auf dem Gerät nicht mehr.
  const vorher = st.bearb.entwurf.datum, nachher = plan.eintrag.datum;
  if (plan.eintrag.art === "gtg" && vorher !== nachher && (vorher === heute() || nachher === heute())) merkeGtgStarts([]);
  else if (plan.eintrag.art === "gtg" && nachher === heute()) { // Übung ganz herausgenommen: auch ihr Start entfällt
    const weg = st.bearb.entwurf.bloecke[0].uebungen.map((x) => x.uebung_id).filter((id) => !ein.gtgUebung(plan.eintrag, id));
    merkeGtgStarts(gtgLage().starts.filter((s) => !weg.includes(s.uebung_id)));
  }
  st.bearb = null;
  zurueck();
  melde(vorher !== nachher ? `Gespeichert, jetzt am ${tagKurz(nachher)}.` : "Gespeichert.");
}

function loescheBearbeitet() {
  if (!darfSchreiben()) return melde("In diesem Konto speichert die App nichts.");
  const e = st.bearb.entwurf;
  schreibe([{ sammlung: "eintraege", id: e.id, loeschen: true }]);
  if (e.art === "gtg" && e.datum === heute()) merkeGtgStarts([]); // Tag gelöscht: Karte verschwindet
  st.bearb = null;
  zurueck();
  melde(e.art === "gtg" ? "Grease-the-Groove-Tag gelöscht." : "Eintrag gelöscht.");
}

// ---------- Laufendes Workout (Datenmodell, Abschnitte 8 bis 10; Etappe B, Teilschritt 1) ----------
// Das Workout ist ein Eintrag mit `status` laufend im Bestand. Jede Änderung wird sofort als ganzes Dokument
// geschrieben, damit Stoppuhr und Stand Sperre, Hintergrund und Schließen überstehen. Getippte Werte und Texte
// liegen kurz in `st.workout.felder` bzw. `texte` und werden gebündelt übernommen (nach einer Tipppause, beim
// Verlassen des Felds, vor jedem Knopf und wenn die App in den Hintergrund geht).
// `st.workout`: { schritt, felder, texte, menue, frage, notizOffen, y, springe }
//   schritt: null | { art: "format" } | { art: "wahl", format, ziel, suche } | { art: "plan", format, ziel, uebung_id, saetze, felder }
//            | { art: "rahmen", format, ziel, felder }; `wahl` trägt bei Runden die Vorgaben als `rahmen` weiter
//   erg: { blockId: { volle, zeit, teil: { uebungImBlockId: felder } } } getipptes Ergebnis; einzeln: [blockId] Runden aufgeklappt

const laufendes = () => wo.laufendesWorkout(st.bestand.eintraege);

// „Workout anlegen“: Der Entwurf liegt nur auf dem Gerät (Datenmodell, Abschnitt 5), je Konto, bis „Starten“ daraus
// einen Eintrag macht. Er übersteht Neuladen und Neustart der App.
const entwurfSchluessel = () => st.nutzer?.uid ? "entwurf-" + st.nutzer.uid : null;
function entwurf() {
  const k = entwurfSchluessel();
  if (!k) return null;
  try { return JSON.parse(ls.get(k) || "null"); } catch (_) { return null; }
}
function merkeEntwurf(e) { const k = entwurfSchluessel(); if (k) ls.set(k, e ? JSON.stringify(e) : null); }
const imEntwurf = () => !!st.workout?.entwurf;
// Fertiges Workout bearbeiten (Teilschritt 3): Die Ansicht arbeitet auf einer Kopie, gespeichert wird erst mit „Speichern“.
const imKorrektur = () => !!st.workout?.korr;
// Vorlage in der Verwaltung ändern oder neu anlegen (Etappe D, Teilschritt 2): ebenfalls eine Kopie bis „Speichern“.
const inVorlage = () => !!st.workout?.vorl;
/** Was die Workout-Ansicht gerade bearbeitet: die Kopie eines fertigen Workouts oder einer Vorlage, den Entwurf oder das laufende Workout. */
const aktuelles = () => (imKorrektur() ? st.workout.korr.kopie : inVorlage() ? st.workout.vorl.kopie : imEntwurf() ? entwurf() : laufendes());
/** Uhrzeit für einen Haken: im laufenden Workout jetzt, beim Bearbeiten die Uhrzeit von jetzt am Tag des Workouts. */
const hakenZeitJetzt = () => (imKorrektur() ? ein.hakenZeit(aktuelles().datum) : sp.jetzt());
const neuerWorkoutZustand = () => ({ schritt: null, felder: {}, texte: {}, menue: null, frage: null, notizOffen: [], y: 0, springe: null });
const wMg = (x) => wo.messgroessenVon(uebungMit(x.uebung_id), x);
const UEBERNAHME_MS = 1200;
let uebernahmeTimer = null;

function schreibeWorkout(e) {
  if (imKorrektur()) { st.workout.korr.kopie = e; return; }
  if (inVorlage()) { st.workout.vorl.kopie = e; return; }
  if (imEntwurf()) return merkeEntwurf(e);
  schreibe([{ sammlung: "eintraege", daten: { ...e, geaendert_am: sp.jetzt() } }]);
}

/** Wendet eine Regel aus workout.js auf das laufende Workout an und schreibt es. Fehler kommen als Meldung. */
function aendereWorkout(f) {
  if (!darfSchreiben()) { melde("In diesem Konto speichert die App nichts."); return null; }
  const e = aktuelles();
  if (!e) { melde(imEntwurf() ? "Das angelegte Workout gibt es nicht mehr." : "Es läuft kein Training mehr."); return null; }
  let neu;
  try { neu = f(e); } catch (err) { melde(err.message, { dauer: 5000 }); return null; }
  schreibeWorkout(neu);
  return neu;
}

const hatGetipptes = () => !!st.workout && (Object.keys(st.workout.felder).length > 0 || Object.keys(st.workout.texte).length > 0);
function planeUebernahme() {
  clearTimeout(uebernahmeTimer);
  uebernahmeTimer = setTimeout(uebernehmeGetipptes, UEBERNAHME_MS);
}

/** Fehler in den getippten Werten einer Zeile, sonst null. */
function zeilenFehler(zeileId) {
  const f = st.workout?.felder[zeileId], e = aktuelles();
  const z = f && e && wo.findeZeile(e, zeileId);
  return z ? ein.werteAusFeldern(wMg(z.x), f).fehler : null;
}

/** Getippte Werte und Texte ins Workout übernehmen (ein Schreibvorgang). Ungültige Eingaben bleiben stehen. */
function uebernehmeGetipptes() {
  clearTimeout(uebernahmeTimer);
  if (!hatGetipptes() || !darfSchreiben()) return;
  const w = st.workout, e = aktuelles();
  if (!e) return;
  let neu = e;
  const aenderungen = {};
  for (const [id, f] of Object.entries(w.felder)) {
    const z = wo.findeZeile(neu, id);
    if (!z) { delete w.felder[id]; continue; }
    const { werte, fehler } = ein.werteAusFeldern(wMg(z.x), f);
    if (fehler) continue;
    aenderungen[id] = werte;
    delete w.felder[id];
  }
  if (Object.keys(aenderungen).length) neu = wo.werteSetzen(neu, aenderungen, wMg);
  for (const [k, text] of Object.entries(w.texte)) {
    const [feld, blockId] = k.split(":");
    if (neu.bloecke.some((b) => b.id === blockId)) neu = wo.blockText(neu, blockId, feld, text);
    delete w.texte[k];
  }
  if (neu !== e) schreibeWorkout(neu);
}

function vStart() {
  const bereit = darfSchreiben() && st.geladen.has("eintraege") && st.geladen.has("uebungen");
  return `
  ${seitenKopf("Workout starten", { knopf: ["heute", "Abbrechen"] })}
  ${schemaHinweis()}
  <div class="startwege">${vStartAnlegen(bereit)}
    <div class="row2"><button class="btn big secondary" data-a="meineOeffnen" ${st.geladen.has("vorlagen") ? "" : "disabled"}>Meine Workouts${meineAnzahl() ? ` (${meineAnzahl()})` : ""}</button>
      <button class="btn big secondary" data-a="workoutStarten" ${bereit ? "" : "disabled"}>Leeres Workout starten</button></div></div>
  ${st.geladen.has("eintraege") ? vStartVerlauf(bereit) : ""}
  <div class="spacer"></div>
  ${st.geladen.has("eintraege") ? vStartAktionen(bereit) : ""}`;
}

function vStartAnlegen(bereit) {
  const ew = entwurf();
  if (!ew) return `<button class="btn big primary" data-a="wAnlegen" ${bereit ? "" : "disabled"}>Workout anlegen</button>`;
  const n = ew.bloecke.length;
  return `<button class="btn big primary" data-a="wAnlegen" ${bereit ? "" : "disabled"}>Angelegtes Workout öffnen</button>
  <p class="small einzug">${n ? `${n} ${n === 1 ? "Block" : "Blöcke"} eingetragen, noch nicht gestartet.` : "Noch kein Block eingetragen."}</p>`;
}

function vWorkout() {
  if (!st.geladen.has("eintraege") || !st.geladen.has("uebungen")) return `<p class="small">Lädt …</p>`;
  const e = aktuelles();
  if (!e) return `<p class="small">Lädt …</p>`;
  const s = st.workout.schritt;
  if (s?.art === "format") return vWFormat();
  if (s?.art === "rahmen") return vWRahmen();
  if (s?.art === "wahl") return vWWahl();
  if (s?.art === "plan") return vWPlan();
  if (imKorrektur()) return vWKorrektur(e);
  if (inVorlage()) return vWVorlage(e);
  if (imEntwurf()) return vWEntwurf(e);
  if (wo.istBeendet(e)) return vWAbschluss(e);
  const p = wo.istPausiert(e);
  return `
  <div class="uhrleiste${p ? " pause" : ""}">
    <button class="link" data-a="wUebersicht">‹ Übersicht</button>
    <div class="uhr"><span class="t" data-uhr>${esc(ein.dauerText(wo.laufzeitSek(e)))}</span>
      ${p ? `<small>Pause <b data-pause>${esc(ein.dauerText(wo.pauseLaeuftSek(e)))}</b></small>`
        : `<small>Start ${esc(uhrzeit(e.startzeit))} Uhr</small>${wo.pausenSek(e) ? `<small>Pause ${esc(ein.dauerText(wo.pausenSek(e)))}</small>` : ""}`}</div>
    ${p ? `<button class="link haupt" data-a="wWeiter">Weiter</button>` : `<button class="link" data-a="wPause">Pause</button>`}
    <button class="link${p ? "" : " haupt"}" data-a="wFertig" ${darfSchreiben() ? "" : "disabled"}>Fertig</button>
  </div>
  ${schemaHinweis()}
  ${vVergessen(e)}
  ${e.bloecke.length ? e.bloecke.map((b) => vWBlock(e, b)).join("") : ""}
  <div class="spacer"></div>
  <div class="actions"><button class="btn big primary" data-a="wBlockNeu" ${darfSchreiben() ? "" : "disabled"}>Block hinzufügen</button></div>`;
}

// ---------- „Vergessen zu stoppen“ und Abschluss (Etappe B, Teilschritt 2) ----------

// „Läuft noch“ wird nur auf dem Gerät gemerkt, je Workout; danach zählen die Grenzen ab dort neu.
const laeuftNochSchluessel = (e) => "laeuft-noch-" + e.id;
const vergessen = (e) => wo.vergessenZuStoppen(e, Date.now(), ls.get(laeuftNochSchluessel(e)));

/** Frage „Vergessen zu stoppen?“ (Micha: Frage mit Vorschlag), sonst "". */
function vVergessen(e) {
  const v = vergessen(e);
  if (!v) return "";
  const seit = v.grund === "pause" ? `Pause seit ${esc(uhrzeit(wo.pauseSeit(e)))}` : `Training läuft seit ${esc(uhrzeit(e.startzeit))}`;
  const wann = (t) => (kalendertag(new Date(t)) === heute() ? "" : `${esc(verlauf.tagText(kalendertag(new Date(t)), heute(), gestern()))}, `) + esc(uhrzeit(t));
  const frage = v.vorschlag
    ? `Beendet um ${wann(v.vorschlag)}${wo.letzterHaken(e) === v.vorschlag ? " (letzter Haken)" : " (Beginn der Pause)"}?`
    : "Noch kein Satz abgehakt. Beenden und die Dauer im Abschluss eintragen?";
  return `<div class="hinweis vergessen"><span><b>Vergessen zu stoppen?</b> ${seit}. ${frage}</span>
    <div class="zeilen"><button class="btn primary" data-a="wSoBeenden">${v.vorschlag ? "So beenden" : "Beenden"}</button>
    <button class="btn secondary" data-a="wLaeuftNoch">Läuft noch</button></div></div>`;
}

/** Zustand des Abschlusses, beim ersten Anzeigen aus dem Workout gefüllt. */
function abschlussZustand(e) {
  const w = st.workout;
  if (!w.abschluss) {
    w.abschluss = { dauer_ziffern: null, name: e.name || "", notiz: e.notiz || "", frage: null };
  }
  return w.abschluss;
}

/** Pausenzeit neben der Trainingsdauer; ohne Pause nichts. In der Trainingsdauer ist sie nicht enthalten. */
const vPausenzeit = (e) => { const s = wo.pausenSek(e); return s ? `<div class="pausenzeit"><span class="lbl">Pause</span><b>${esc(ein.dauerText(s))}</b></div>` : ""; };

function vWAbschluss(e) {
  const a = abschlussZustand(e);
  const uhr = wo.laufzeitSek(e);
  const ziffern = a.dauer_ziffern ?? ein.ziffernAusDauer(uhr);
  const offen = wo.offeneUebungen(e);
  const nichts = !wo.hatHaken(e);
  const abhakbar = offen.some((o) => !["amrap", "for_time"].includes(o.block?.format)); // dort fehlt das Ergebnis
  // „Weiter trainieren“ steht beim Hinweis auf offene Sätze, dort wird es gebraucht (Micha, 0.7.0 am iPhone).
  const weiterKnopf = `<button class="btn secondary" data-a="wWeiterTrainieren">Weiter trainieren</button>`;
  const knoepfe = `<div class="zeilen">${abhakbar ? `<button class="btn secondary" data-a="wAbAlle">Alle abhaken</button>` : ""}${weiterKnopf}</div>`;
  const warnung = nichts
    ? `<div class="hinweis offenes"><b>Nichts abgehakt</b><span>Gespeichert wird nur die Dauer, ohne Übungen.</span>${knoepfe}</div>`
    : offen.length ? `<div class="hinweis offenes"><b>Diese Übungen sind noch nicht vollständig abgehakt:</b>
        <ul>${offen.map((o) => (o.block ? `<li>${esc(blockTitel(o.block))}<span>Ergebnis fehlt</span></li>` : `<li>${esc(anzeigeName(uebungMit(o.uebung_id)))}<span>${o.offen} ${o.offen === 1 ? "Satz" : "Sätze"} offen</span></li>`)).join("")}</ul>
        <span>Was offen bleibt, wird nicht gespeichert.</span>${knoepfe}</div>` : weiterKnopf;
  const fragt = a.frage === "verwerfen";
  const frage = fragt
    ? `<div class="hinweis"><span>Training verwerfen? Alle Blöcke und Sätze dieses Trainings gehen verloren. Das lässt sich nicht rückgängig machen.</span>
        <div class="zeilen"><button class="btn danger" data-a="wVerwerfen">Endgültig verwerfen</button><button class="btn secondary" data-a="wAbFrageNein">Behalten</button></div></div>` : "";
  return `
  <header class="bar ende"><div class="oben"><h1>Training beenden</h1></div></header>
    <div class="dauer"><label><span>Trainingsdauer</span>
      <input id="ab-dauer" data-b="wAbDauer" data-markieren inputmode="numeric" pattern="[0-9]*" autocomplete="off" value="${esc(ein.ziffernAnzeige(ziffern))}"></label>${vPausenzeit(e)}</div>
  ${schemaHinweis()}
  ${warnung}
  <div class="karte angabe"><input class="textin" id="ab-name" data-b="wAbName" placeholder="Name (optional)" aria-label="Name (optional)" autocomplete="off" autocapitalize="sentences" value="${esc(a.name)}">
  <textarea class="textin notiz" id="ab-notiz" data-b="wAbNotiz" rows="2" placeholder="Notiz zum Training (optional)" aria-label="Notiz zum Training (optional)">${esc(a.notiz)}</textarea></div>
  ${frage}
  <div class="spacer"></div>
  <div class="actions quer">${fragt ? "" : leise("wAbVerwerfenFrage", "", "weg", "Training verwerfen", { warn: true })}
    <button class="btn big primary" data-a="wAbSpeichern" ${darfSchreiben() ? "" : "disabled"}>Speichern</button></div>`;
}

function speichereAbschluss() {
  if (!darfSchreiben()) return melde("In diesem Konto speichert die App nichts.");
  const e = laufendes();
  if (!e || !wo.istBeendet(e)) return;
  const a = abschlussZustand(e);
  let dauer_s = null;
  if (a.dauer_ziffern != null) {
    dauer_s = ein.dauerAusZiffern(a.dauer_ziffern);
    if (dauer_s == null || Number.isNaN(dauer_s)) return melde("Bitte die Dauer prüfen, z. B. 4500 für 45:00.");
  }
  let plan;
  // Der Tag bleibt der, an dem das Workout begonnen hat; ändern lässt er sich nur unter „Bearbeiten“ (Micha, 31.12.2026).
  try { plan = wo.planeAbschluss(e, { dauer_s, datum: e.datum, name: a.name, notiz: a.notiz }, { zeit: sp.jetzt() }); }
  catch (err) { return melde(err.message, { dauer: 5000 }); }
  // Vor dem Verwerfen der offenen Sätze merken: Eine Vorlage bekommt den geplanten Aufbau (Datenmodell, Abschnitt 11).
  const frage = vl.vorlagenFrage(e, st.bestand.vorlagen);
  const best = bestwertMeldung(plan.eintrag);
  schreibe(plan.schreiben);
  merkeVFrage(frage ? { eintrag_id: e.id, bloecke: e.bloecke, name: vl.freierName(plan.eintrag.name || frage.vorlage?.name, st.bestand.vorlagen),
    ...(e.vorlage_id ? { vorlage_id: e.vorlage_id } : {}), ...(Array.isArray(e.abgewaehlt) ? { abgewaehlt: e.abgewaehlt } : {}) } : null);
  ls.set(laeuftNochSchluessel(e), null);
  st.workout = null;
  st.ansicht = "heute"; // steht die Frage an, zeigt `zeichne` sie statt der Startseite
  window.scrollTo(0, 0);
  melde(`Training gespeichert · ${ein.dauerText(plan.eintrag.dauer_s)}${best}`, { dauer: best ? 10000 : 3500 });
}

// ---------- Frage „Als Vorlage speichern?“ (Etappe C, Teilschritt 3) ----------
// Das Workout ist schon gespeichert. Der geplante Aufbau liegt bis zur Antwort nur auf dem Gerät und übersteht so
// einen Neustart der App. Die Frage erscheint, sobald die Startseite an der Reihe wäre.
const vFrageSchluessel = () => (st.nutzer?.uid ? "vorlagenfrage-" + st.nutzer.uid : null);
function vFrage() {
  const k = vFrageSchluessel();
  if (!k) return null;
  try { return JSON.parse(ls.get(k) || "null"); } catch (_) { return null; }
}
function merkeVFrage(f) { const k = vFrageSchluessel(); if (k) ls.set(k, f ? JSON.stringify(f) : null); }

/** Die anstehende Frage mit ihrem Workout, sonst null (nichts offen, Workout gelöscht, Daten noch nicht geladen). */
function offeneVFrage() {
  const f = vFrage();
  if (!f || !darfSchreiben() || !st.geladen.has("eintraege") || !st.geladen.has("vorlagen") || !st.geladen.has("uebungen")) return null;
  const eintrag = st.bestand.eintraege.find((e) => e.id === f.eintrag_id && e.status === "fertig");
  const frage = eintrag && vl.vorlagenFrage(f, st.bestand.vorlagen);
  return frage ? { f, eintrag, frage } : null;
}

/** Eine Abweichung als kurzer Text: „Squat: 4 statt 3 Sätze“. */
function abweichungText(a) {
  const u = a.uebung_id ? anzeigeName(uebungMit(a.uebung_id)) : "";
  const block = a.block ? a.block.bezeichnung || [...new Set(a.block.uebungen.map((x) => anzeigeName(uebungMit(x.uebung_id))))].join(", ") : "";
  return {
    zeilen: `${u}: ${a.ist} statt ${a.soll} ${a.soll === 1 ? "Satz" : "Sätze"}`,
    uebung_neu: `${u}: neu dabei`, uebung_weg: `${u}: entfernt`,
    block_neu: `Neuer Block: ${block}`, block_weg: `Block entfernt: ${block}`,
    format: `${block}: anderes Format`,
    rahmen: a.vorher ? `${block}: ${fo.rahmenText(a.block)} statt ${fo.rahmenText(a.vorher)}` : "",
    ablauf: `${block}: jetzt ${a.block?.ablauf === "im_wechsel" ? "im Wechsel" : "nacheinander"}`,
  }[a.art];
}

function vVorlagenFrage() {
  const { f, frage } = offeneVFrage();
  const t = frage.vorlage, titel = t ? esc(vorlageTitel(t)) : "";
  return `
  ${seitenKopf("Als Workout speichern?")}
  ${t ? `<section class="karte"><span>Anders als in „${titel}“:</span><ul class="abw">${frage.abweichungen.map((a) => `<li>${esc(abweichungText(a))}</li>`).join("")}</ul>
    ${frage.aktualisieren ? `<button class="btn big primary" data-a="vfAktualisieren">Workout aktualisieren</button>` : ""}</section>` : ""}
  <section class="karte vfneu"><label class="lbl" for="vf-name">Name des ${t ? "neuen " : ""}Workouts</label>
    <input class="textin" id="vf-name" data-b="vfName" data-markieren placeholder="Name (optional)" autocomplete="off" autocapitalize="sentences" value="${esc(f.name || "")}">
    <button class="btn big ${frage.aktualisieren ? "secondary" : "primary"}" data-a="vfNeu">${t ? "Neues Workout anlegen" : "Als Workout speichern"}</button></section>
  <p class="small einzug">Gespeichert wird der ganze Aufbau, auch nicht abgehakte Sätze.</p>
  <button class="btn big secondary" data-a="vfNein">Nein</button>
  <div class="spacer"></div>`;
}

/** Antwort auf die Frage: `planen` liefert Vorlage und Workout, beide werden zusammen geschrieben. */
function beantworteVFrage(planen, text) {
  if (!darfSchreiben()) return melde("In diesem Konto speichert die App nichts.");
  const o = offeneVFrage();
  if (!o) { st.ansicht = "heute"; return; }
  let plan;
  try { plan = planen(o); } catch (e) { return melde(e.message, { dauer: 5000 }); }
  schreibe(plan.schreiben);
  merkeVFrage(null);
  st.ansicht = "heute";
  window.scrollTo(0, 0);
  melde(text(vorlageTitel(plan.vorlage)));
}

// ---------- Fertiges Workout bearbeiten (Etappe B, Teilschritt 3) ----------

function oeffneKorrektur(e) {
  const tag = e.datum === heute() ? "heute" : e.datum === gestern() ? "gestern" : "anders";
  st.workout = { ...neuerWorkoutZustand(),
    korr: { id: e.id, kopie: structuredClone(e), dauer_ziffern: null, blockdauer: {}, tag, datum: e.datum, name: e.name || "", notiz: e.notiz || "", frage: null } };
  st.ansicht = "workout";
  window.scrollTo(0, 0);
}

/** Name eines Blocks in Hinweisen: eigener Name, sonst das Format. */
const blockTitel = (b) => b.bezeichnung || wo.FORMAT_NAME[b.format];

/** Blockdauer beim Bearbeiten: wird nicht neu berechnet, lässt sich aber von Hand setzen (Datenmodell, Abschnitt 9). */
function vBlockdauer(b) {
  const k = st.workout.korr;
  const z = k.blockdauer[b.id] ?? ein.ziffernAusDauer(b.dauer_s);
  const quelle = b.id in k.blockdauer ? "von Hand" : b.dauer_s == null ? "keine" : b.dauer_quelle === "eingegeben" ? "von Hand" : fo.istRundenFormat(b.format) ? "aus den Vorgaben" : wo.bekannteDauer(b) === b.dauer_s ? "wie eingetragen" : "aus den Haken";
  return `<label class="blockdauer"><span class="lbl">Blockdauer <small>(${quelle})</small></span>
    <input data-b="wKBlockdauer" data-id="${esc(b.id)}" inputmode="numeric" pattern="[0-9]*" autocomplete="off" placeholder="–" value="${esc(ein.ziffernAnzeige(z))}"></label>`;
}

function vWKorrektur(e) {
  const k = st.workout.korr;
  const original = st.bestand.eintraege.find((x) => x.id === k.id);
  const ziffern = k.dauer_ziffern ?? ein.ziffernAusDauer(e.dauer_s);
  const offen = wo.offeneUebungen(e);
  const loeschen = k.frage === "loeschen"
    ? `<div class="hinweis frage"><span>Dieses Training wirklich löschen? Alle Blöcke und Sätze gehen verloren. Das lässt sich nicht rückgängig machen.</span>
        <div class="zeilen"><button class="btn danger" data-a="wKLoeschen">Endgültig löschen</button><button class="btn secondary" data-a="wKFrageNein">Behalten</button></div></div>` : "";
  return `
  ${seitenKopf("Training bearbeiten", { knopf: ["wKAbbrechen", "Abbrechen"] })}
  ${schemaHinweis()}
  ${original ? "" : `<div class="hinweis"><span>Dieses Training gibt es nicht mehr (auf einem anderen Gerät gelöscht?). Speichern legt es wieder an.</span></div>`}
  <p class="small einzug">Änderungen gelten erst mit „Speichern“.</p>
  ${e.bloecke.length ? e.bloecke.map((b) => vWBlock(e, b)).join("") : `<p class="leer">Keine Blöcke. Das Training zählt nur mit seiner Trainingsdauer.</p>`}
  <button class="btn big secondary" data-a="wBlockNeu" ${darfSchreiben() ? "" : "disabled"}>Block hinzufügen</button>
  ${offen.length ? `<p class="small einzug">Noch nicht abgehakt, wird nicht gespeichert: ${offen.map((o) => (o.block ? `${esc(blockTitel(o.block))} (Ergebnis fehlt)` : `${esc(anzeigeName(uebungMit(o.uebung_id)))} (${o.offen})`)).join(", ")}.</p>` : ""}
  <section class="karte vorgaben"><div class="dauerzeile"><label class="grossfeld da"><span class="lbl">Trainingsdauer</span><span class="in">
    <input id="k-dauer" data-b="wKDauer" data-markieren inputmode="numeric" pattern="[0-9]*" autocomplete="off" placeholder="–" value="${esc(ein.ziffernAnzeige(ziffern))}"></span></label>${vPausenzeit(e)}</div>
  <div class="feld"><span class="lbl">Tag ändern</span>${tagWahl("wKTag", k.tag)}
    ${k.tag === "anders" ? `<input class="textin" type="date" id="k-datum" data-b="wKDatum" max="${heute()}" value="${esc(k.datum)}">` : ""}</div></section>
  <section class="karte angabe"><input class="textin" id="k-name" data-b="wKName" placeholder="Name (optional)" aria-label="Name (optional)" autocomplete="off" autocapitalize="sentences" value="${esc(k.name)}">
  <textarea class="textin notiz" id="k-notiz" data-b="wKNotiz" rows="2" placeholder="Notiz zum Training (optional)" aria-label="Notiz zum Training (optional)">${esc(k.notiz)}</textarea></section>
  <div class="spacer"></div>
  ${loeschen}
  <div class="actions quer">${k.frage === "loeschen" ? "" : leise("wKLoeschFrage", "", "weg", "Training löschen", { warn: true, mehr: darfSchreiben() ? "" : "disabled" })}<button class="btn big primary" data-a="wKSpeichern" ${darfSchreiben() ? "" : "disabled"}>Speichern</button></div>`;
}

const korrDatum = (k) => (k.tag === "heute" ? heute() : k.tag === "gestern" ? gestern() : k.datum);

function speichereKorrektur() {
  if (!darfSchreiben()) return melde("In diesem Konto speichert die App nichts.");
  const k = st.workout.korr;
  const original = st.bestand.eintraege.find((x) => x.id === k.id) || k.kopie;
  const sek = (z, wer) => {
    const s = ein.dauerAusZiffern(z);
    if (Number.isNaN(s)) throw new Error(`${wer}: bitte prüfen, z. B. 4500 für 45:00.`);
    return s;
  };
  let plan;
  try {
    const dauer_s = k.dauer_ziffern == null ? undefined : sek(k.dauer_ziffern, "Trainingsdauer");
    const blockdauer = Object.fromEntries(Object.entries(k.blockdauer).map(([id, z]) => [id, sek(z, "Blockdauer")]));
    plan = wo.planeBearbeitet(original, k.kopie, { dauer_s, datum: korrDatum(k), name: k.name, notiz: k.notiz, blockdauer }, { zeit: sp.jetzt(), heute: heute() });
  } catch (err) { return melde(err.message, { dauer: 6000 }); }
  schreibe(plan.schreiben);
  st.workout = null;
  zurueck();
  melde(plan.eintrag.datum !== original.datum ? `Gespeichert, jetzt am ${tagKurz(plan.eintrag.datum)}.` : "Gespeichert.");
}

// ---------- Vorlage in der Verwaltung (Etappe D, Teilschritt 2) ----------

/** `id` null: neue Vorlage. Gezeigt werden die Werte, mit denen der nächste Start beginnt. */
function oeffneVorlage(id) {
  const v = id ? st.bestand.vorlagen.find((x) => x.id === id) : null;
  if (id && !v) return melde("Das Workout gibt es nicht mehr.");
  const kopie = v ? vl.vorlageOeffnen(v, sp.neueId, uebungMit, st.bestand.eintraege) : { bloecke: [] };
  st.workout = { ...neuerWorkoutZustand(), vorl: { alt: v, vorher: structuredClone(kopie.bloecke), kopie, name: v?.name || "", frage: null } };
  st.ansicht = "workout";
  window.scrollTo(0, 0);
}

function vWVorlage(e) {
  const k = st.workout.vorl, v = k.alt;
  const n = v ? vl.anzahlEintraegeAus(v.id, st.bestand.eintraege) : 0;
  const loeschen = !v ? "" : k.frage === "loeschen"
    ? `<div class="hinweis frage"><span>„${esc(vorlageTitel(v))}“ löschen? ${n
      ? `${n} ${n === 1 ? "Training stammt" : "Trainings stammen"} aus diesem Workout. Es verschwindet aus „Meine Workouts“, gespeicherte Trainings bleiben unverändert.`
      : "Es verschwindet aus „Meine Workouts“."}</span>
        <div class="zeilen"><button class="btn danger" data-a="wVLoeschen">Löschen</button><button class="btn secondary" data-a="wVFrageNein">Behalten</button></div></div>` : "";
  return `
  ${seitenKopf(v ? "Workout bearbeiten" : "Neues Workout", { knopf: ["wVAbbrechen", "Abbrechen"] })}
  ${schemaHinweis()}
  <section class="karte"><input class="textin" id="v-name" data-b="wVName" placeholder="Name (optional)" aria-label="Name (optional)" autocomplete="off" autocapitalize="sentences" value="${esc(k.name)}"></section>
  ${v ? `<p class="small einzug">Mit diesen Werten beginnt der nächste Start.</p>` : ""}
  ${e.bloecke.length ? e.bloecke.map((b) => vWBlock(e, b)).join("") : ""}
  <button class="btn big secondary" data-a="wBlockNeu" ${darfSchreiben() ? "" : "disabled"}>Block hinzufügen</button>
  <div class="spacer"></div>
  ${loeschen}
  <div class="actions quer">${!v || k.frage === "loeschen" ? "" : leise("wVLoeschFrage", "", "weg", "Workout löschen", { warn: true, mehr: darfSchreiben() ? "" : "disabled" })}<button class="btn big primary" data-a="wVSpeichern" ${darfSchreiben() && e.bloecke.length ? "" : "disabled"}>Speichern</button></div>`;
}

function schliesseVorlage() {
  clearTimeout(uebernahmeTimer);
  st.workout = null;
  st.reiter = "vorlagen";
  st.ansicht = "verwalten";
  window.scrollTo(0, 0);
}

function speichereVorlage() {
  if (!darfSchreiben()) return melde("In diesem Konto speichert die App nichts.");
  uebernehmeGetipptes();
  const fehler = Object.keys(st.workout.felder).map(zeilenFehler).find(Boolean);
  if (fehler) return melde(fehler);
  const k = st.workout.vorl;
  let plan;
  try { plan = vl.planeVorlageBearbeitet(k.alt, k.vorher, k.kopie, k.name, zeitUndId()); } catch (e) { return melde(e.message); }
  if (plan.schreiben.length) schreibe(plan.schreiben);
  schliesseVorlage();
  melde(plan.schreiben.length ? `„${vorlageTitel(plan.vorlage)}“ gespeichert.` : "Nichts geändert.");
}

function loescheVorlage() {
  if (!darfSchreiben()) return melde("In diesem Konto speichert die App nichts.");
  const v = st.workout.vorl.alt;
  const plan = vl.planeVorlageLoeschen(st.bestand.vorlagen.find((x) => x.id === v.id) || v, st.bestand.eintraege, { zeit: sp.jetzt() });
  schreibe(plan.schreiben);
  if (st.start?.art === "vorlage" && st.start.id === v.id) st.start.id = null;
  schliesseVorlage();
  melde(plan.archiviert ? `„${vorlageTitel(v)}“ archiviert: Trainings stammen daraus, deshalb bleibt es im Hintergrund erhalten.` : `„${vorlageTitel(v)}“ gelöscht.`, { dauer: 5000 });
}

// ---------- Start aus dem Verlauf (Etappe B, Teilschritt 3) ----------

const neuerStart = () => ({ id: null, art: null, ab: [], tage: 7, frage: null });

/** Titel einer Vorlage: ihr Name, sonst ihre Übungen (wie im Verlauf). */
function vorlageTitel(v) {
  if (v?.name) return v.name;
  return [...new Set((v?.bloecke || []).flatMap((b) => b.uebungen.map((x) => anzeigeName(uebungMit(x.uebung_id)))))].join(", ") || "Workout ohne Namen";
}
/** „5 Übungen“: Zahl der verschiedenen Übungen in einem Aufbau. */
const uebungsZahl = (v) => mehrzahl(new Set(v.bloecke.flatMap((b) => b.uebungen.map((x) => x.uebung_id))).size, "Übung", "Übungen");
/** Zeile unter dem Namen eines gespeicherten Workouts: „5 Übungen · zuletzt heute“. */
const vorlageUntertitel = (v, zuletzt) => [uebungsZahl(v), zuletzt && "zuletzt " + tagKlein(zuletzt.datum)].filter(Boolean).join(" · ");
/** Tag mitten im Satz: „zuletzt heute“. */
const tagKlein = (datum) => verlauf.tagText(datum, heute(), gestern()).replace("Heute", "heute").replace("Gestern", "gestern");
/** Blöcke einer Vorlage mit den Werten, mit denen der Start tatsächlich beginnt; `id` bleibt die des Vorlagen-Blocks. */
const vorlageBloecke = (v) => vl.aufbauAusVorlage(v, v.bloecke.map((b) => b.id), sp.neueId, uebungMit, st.bestand.eintraege).bloecke
  .map((b) => ({ ...b, id: b.vorlage_block_id }));

/** Blöcke zum Abwählen, wenn ein Workout oder eine Vorlage gewählt ist. */
function vStartBloecke(bloecke) {
  const s = st.start;
  return `<div class="sblocks">${bloecke.map((b) => `<button class="sblock" data-a="sBlock" data-id="${esc(b.id)}" aria-pressed="${!s.ab.includes(b.id)}">
    <span class="box" aria-hidden="true">${HAKEN}</span><span class="inh"><b>${esc([blockTitel(b), fo.rahmenText(b)].filter(Boolean).join(" · "))}</b>
    ${fo.eineRunde(b).uebungen.map((x) => `<span class="ue"><span>${esc(anzeigeName(uebungMit(x.uebung_id)))}</span><span>${esc(uebungKurz(x))}</span></span>`).join("")}</span></button>`).join("")}
    <p class="small">Nur ausgewählte starten</p></div>`;
}

const meineAnzahl = () => st.bestand.vorlagen.filter((v) => !v.archiviert).length;

/**
 * Bildschirm „Meine Workouts“ (Abschnitt 11), eigener Knopf auf „Workout starten“ (Micha, 21.12.2026):
 * noch nie gemachte oben, dann nach „zuletzt gemacht“; wählen, Blöcke abwählen, „Anpassen“ oder „Starten“.
 */
function vMeine() {
  const bereit = darfSchreiben() && st.geladen.has("eintraege") && st.geladen.has("uebungen");
  return `
  ${seitenKopf("Meine Workouts", { knopf: ["meineZurueck", "‹ Zurück"] })}
  ${schemaHinweis()}
  ${st.geladen.has("eintraege") && st.geladen.has("uebungen") ? vMeineListe() : `<p class="small">Lädt …</p>`}
  <div class="spacer"></div>
  ${st.geladen.has("eintraege") ? vStartAktionen(bereit) : ""}`;
}

const KALENDER = `<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5h16M7.5 3.5v3M16.5 3.5v3M5.5 5h13A1.5 1.5 0 0 1 20 6.5v12a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5v-12A1.5 1.5 0 0 1 5.5 5z"/><path d="M9 14.5l2.2 2.2L15.5 12.5"/></svg>`;
const BLATT = `<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="4" width="14" height="16.5" rx="2.5"/><path d="M9 9h6M9 13h6M9 17h3"/></svg>`;

function vMeineListe() {
  const s = st.start?.art === "vorlage" ? st.start : (st.start = { ...neuerStart(), art: "vorlage" });
  if (!st.geladen.has("vorlagen")) return "";
  const liste = vl.vorlagenSortiert(st.bestand.vorlagen, st.bestand.eintraege);
  const zeilen = liste.map(({ vorlage: v, zuletzt }) => {
    const an = s.art === "vorlage" && s.id === v.id;
    return `<button class="zeile swahl" data-a="sWahl" data-art="vorlage" data-id="${esc(v.id)}" aria-pressed="${an}"><span class="stack"><b>${esc(vorlageTitel(v))}</b><span class="sub">${esc(vorlageUntertitel(v, zuletzt))}</span></span>
      ${gewaehltText(an)}</button>${an ? vStartBloecke(vorlageBloecke(v)) : ""}`;
  }).join("");
  if (!zeilen) return `<div class="karte nochleer">${BLATT}<b>Noch keine gespeicherten Workouts.</b><span class="lbl">„Workout anlegen“ und dann „Speichern“ legt eins hier ab.</span></div>`;
  return `<div class="block-liste">${zeilen}</div>`;
}

/** Kurzer Text zu den Sätzen einer Übung im Block: „3 × 20 Wdh“; „○“ steht für einen beim letzten Mal nicht gemachten Satz. */
function uebungKurz(x) {
  const ws = x.durchgaenge.filter((d) => !d.aufwaermsatz).map((d) => (d.zuletzt_offen ? { zuletzt_offen: true } : d.werte));
  return ws.some((w) => w.zuletzt_offen || ein.hatWert(w)) ? wo.satzUebersicht(ws, (w) => ein.werteText(w, x.je_seite)) : "";
}

function vStartVerlauf(bereit) {
  const s = st.start || (st.start = neuerStart());
  const liste = wo.workoutsZumStart(st.bestand.eintraege, heute(), s.tage);
  const zeilen = liste.map((e) => {
    const an = s.art !== "vorlage" && s.id === e.id;
    const namen = [...new Set(e.bloecke.flatMap((b) => b.uebungen.map((x) => anzeigeName(uebungMit(x.uebung_id)))))].join(", ") || "ohne Übungen";
    const titel = e.name || namen; // ohne Namen sagen die Übungen, welches Training es war
    const sub = [verlauf.tagText(e.datum, heute(), gestern()), uebungsZahl(e), e.dauer_s != null ? ein.dauerText(e.dauer_s) : null].filter(Boolean).join(" · ");
    const detail = an ? vStartBloecke(e.bloecke) : "";
    return `<button class="zeile swahl" data-a="sWahl" data-art="verlauf" data-id="${esc(e.id)}" aria-pressed="${an}"><span class="stack"><b>${esc(titel)}</b><span class="sub">${esc(sub)}</span></span>
      ${gewaehltText(an)}</button>${detail}`;
  }).join("");
  return `<section class="block-liste"><div class="lkopf"><h2>Training wiederholen</h2><span class="lbl">${s.tage === 7 ? "letzte 7 Tage" : "letzte 30 Tage"}</span></div>
    ${zeilen || `<p class="small">Kein Training in diesem Zeitraum.</p>`}
    ${s.tage === 7 ? `<div class="lfuss">${leise("sAelter", "", "auf", "Ältere anzeigen")}</div>` : ""}</section>`;
}

function startGewaehlt() {
  const s = st.start;
  const e = s?.id && (s.art === "vorlage" ? st.bestand.vorlagen.find((x) => x.id === s.id && !x.archiviert) : st.bestand.eintraege.find((x) => x.id === s.id));
  if (!e) return null;
  const ids = e.bloecke.map((b) => b.id).filter((id) => !s.ab.includes(id));
  return ids.length ? { e, ids } : null;
}

function vStartAktionen(bereit) {
  const g = startGewaehlt();
  if (!g) return "";
  const s = st.start;
  if (s.frage === "ersetzen") return `<div class="hinweis"><span>Es gibt schon ein angelegtes Workout, das noch nicht gestartet ist. Durch den gewählten Aufbau ersetzen?</span>
    <div class="zeilen"><button class="btn danger" data-a="sErsetzen">Ersetzen</button><button class="btn secondary" data-a="sFrageNein">Behalten</button></div></div>`;
  return `<div class="actions"><div class="row2"><button class="btn big secondary" data-a="sAnpassen" ${bereit ? "" : "disabled"}>Anpassen</button>
    <button class="btn big primary" data-a="sStarten" ${bereit ? "" : "disabled"}>Starten</button></div></div>`;
}

function aufbauGewaehlt() {
  const g = startGewaehlt();
  if (!g) return null;
  return st.start.art === "vorlage" ? vl.aufbauAusVorlage(g.e, g.ids, sp.neueId, uebungMit, st.bestand.eintraege) : wo.aufbauAusWorkout(g.e, g.ids, sp.neueId, uebungMit);
}

/** „Starten“ aus „Meine Workouts“ oder dem Verlauf: Stoppuhr läuft sofort, alle Zeilen sind offen. */
function starteAusVerlauf() {
  if (!darfSchreiben()) return melde("In diesem Konto speichert die App nichts.");
  const a = aufbauGewaehlt();
  if (!a) return melde("Bitte mindestens einen Block wählen.");
  let plan;
  try { plan = wo.planeWorkoutStart({ datum: heute(), ...a }, st.bestand.eintraege, zeitUndId()); } catch (e) { return melde(e.message); }
  schreibe(plan.schreiben);
  st.start = null;
  st.workout = neuerWorkoutZustand();
  st.ansicht = "workout";
  window.scrollTo(0, 0);
  melde("Training gestartet.");
}

/** „Anpassen“: der Aufbau wird zum angelegten Workout, die Stoppuhr startet erst mit „Starten“. */
function passeAusVerlaufAn(ersetzen = false) {
  if (!darfSchreiben()) return melde("In diesem Konto speichert die App nichts.");
  if (laufendes()) return melde("Es läuft schon ein Training.");
  const a = aufbauGewaehlt();
  if (!a) return melde("Bitte mindestens einen Block wählen.");
  const ew = entwurf();
  if (ew && ew.bloecke.length && !ersetzen) { st.start.frage = "ersetzen"; return; }
  merkeEntwurf({ ...a, angepasst: true }); // gilt nur für heute, kein „Speichern“ als Vorlage
  st.start = null;
  st.workout = { ...neuerWorkoutZustand(), entwurf: true };
  st.ansicht = "workout";
  window.scrollTo(0, 0);
}

/** „Workout anlegen“: dieselben Blöcke wie im laufenden Workout, aber ohne Uhr und ohne Abhaken. */
function vWEntwurf(e) {
  // Nach „Anpassen“ (aus einer Vorlage oder dem Verlauf) gilt alles nur für heute: kein „Speichern“ als Vorlage (Abschnitt 11).
  const angepasst = !!(e.angepasst || e.vorlage_id);
  const vorlage = e.vorlage_id && st.bestand.vorlagen.find((v) => v.id === e.vorlage_id);
  const verwerfen = st.workout.frage === "verwerfen"
    ? `<div class="hinweis frage"><span>${angepasst ? "Angepasstes" : "Angelegtes"} Workout verwerfen? Die eingetragenen Blöcke gehen verloren.</span>
        <div class="zeilen"><button class="btn danger" data-a="wEntwurfVerwerfen">Verwerfen</button><button class="btn secondary" data-a="wFrageNein">Behalten</button></div></div>` : "";
  const verwerfenLink = st.workout.frage === "verwerfen" ? "" : leise("wVerwerfenFrage", "", "weg", "Verwerfen", { warn: true, vorlesen: `${angepasst ? "Angepasstes" : "Angelegtes"} Workout verwerfen` });
  const bereit = darfSchreiben() && e.bloecke.length > 0;
  const starten = `<button class="btn big primary" data-a="wEntwurfStarten" ${bereit ? "" : "disabled"}>Starten</button>`;
  return `
  ${seitenKopf(angepasst ? "Workout anpassen" : "Workout anlegen", { knopf: ["wUebersicht", "‹ Übersicht"] })}
  ${schemaHinweis()}
  ${angepasst
    ? `<p class="small einzug">Änderungen gelten nur für heute.${vorlage ? ` Das Workout „${esc(vorlageTitel(vorlage))}“ bleibt, wie es ist.` : ""}</p>`
    : `<section class="karte"><input class="textin" id="w-ename" data-b="wEName" placeholder="Name (optional)" aria-label="Name (optional)" autocomplete="off" autocapitalize="sentences" value="${esc(e.name || "")}"></section>`}
  ${e.bloecke.length ? e.bloecke.map((b) => vWBlock(e, b)).join("") : ""}
  <button class="btn big secondary" data-a="wBlockNeu" ${darfSchreiben() ? "" : "disabled"}>Block hinzufügen</button>
  <div class="spacer"></div>
  ${verwerfen}
  <div class="actions quer">${verwerfenLink}${angepasst ? "" : `<button class="btn big secondary" data-a="wEntwurfSpeichern" ${bereit ? "" : "disabled"}>Speichern</button>`}${starten}</div>`;
}

/** Getipptes Ergebnis eines Blocks mit Runden, beim ersten Anzeigen vorbefüllt: feste Rundenzahl oder das eingetragene Ergebnis. */
function ergebnisFelder(b) {
  const alle = (st.workout.erg ||= {});
  if (!alle[b.id]) {
    const e = fo.ergebnisVon(b);
    alle[b.id] = { volle: e ? String(e.volle) : fo.hatFesteRunden(b.format) ? String(b.rahmen.runden) : "", zeit: e ? ein.ziffernAusDauer(e.dauer_s) : "",
      teil: Object.fromEntries(Object.entries(e?.teil || {}).map(([id, w]) => [id, ein.felderAusWerten(w)])), offen: !!e };
  }
  return alle[b.id];
}

function vErgebnisFormular(b) {
  const f = ergebnisFelder(b), id = esc(b.id), schon = fo.hatErgebnis(b);
  const teilOffen = b.format === "amrap" || f.teilOffen || Object.keys(f.teil).length > 0;
  // Grau, solange nur vorbefüllt; dunkel, sobald getippt oder schon eingetragen.
  const zahl = (art, name, wert, platz) => `<label class="grossfeld${schon || f.getippt?.[art] ? " da" : ""}"><span class="lbl">${name}</span><span class="in">
      <input data-b="wErg" data-id="${id}" data-k="${art}" data-markieren inputmode="numeric" pattern="[0-9]*" autocomplete="off" placeholder="${platz}" value="${esc(wert)}"></span></label>`;
  const teile = b.uebungen.map((x) => {
    const k = fo.teilMass(wMg(x));
    if (!k) return "";
    const e = EINGABE[k];
    return `<label class="teilfeld"><span>${esc(anzeigeName(uebungMit(x.uebung_id)))}</span><span class="in"><input data-b="wErgTeil" data-id="${id}" data-x="${esc(x.id)}" data-k="${k}" data-markieren
      inputmode="${e.modus}" autocomplete="off" placeholder="–" value="${esc(feldWert(k, f.teil[x.id] || ein.felderAusWerten({})))}"><em>${esc(e.einheit || (k === "wiederholungen" ? "Wdh" : ""))}</em></span></label>`;
  }).join("");
  return `<div class="ergebnis"><div class="grossfelder">${zahl("volle", b.format === "amrap" ? "Volle Runden" : "Geschaffte Runden", f.volle, "0")}
      ${b.format === "for_time" ? zahl("zeit", "Deine Zeit", ein.ziffernAnzeige(f.zeit), "m:ss") : ""}
      ${teilOffen ? "" : leise("wErgTeilAuf", b.id, "plus", "Angefangene Runde")}</div>
    ${teilOffen ? `<div class="teile"><span class="lbl">Angefangene Runde</span>${teile}</div>` : ""}
    <button class="btn secondary" data-a="wErgOk" data-id="${id}">Ergebnis eintragen</button>
    ${schon ? `<div class="wbfuss ohne"><button class="link" data-a="wErgZu" data-id="${id}">Abbrechen</button><button class="link warn" data-a="wErgWeg" data-id="${id}">Ergebnis zurücknehmen</button></div>` : ""}</div>`;
}

/** Inhalt eines Blocks mit Runden: Vorgaben, je Übung eine Zeile „je Runde“, darunter das Ergebnis. */
function vRundenInhalt(b, plan, ctx, name) {
  const w = st.workout, id = esc(b.id);
  const kopf = `<div class="rahmen"><b>${esc(fo.rahmenText(b))}</b>${leise("wRahmenAuf", b.id, "stift", "Vorgaben ändern")}</div>`;
  if (!plan && fo.hatErgebnis(b)) {
    if (w.erg?.[b.id]?.offen) return kopf + vErgebnisFormular(b);
    const einzeln = (w.einzeln || []).includes(b.id);
    const teil = fo.ergebnisVon(b).teil;
    const zeilen = b.uebungen.map((x) => {
      const voll = x.durchgaenge.filter((d) => d.abgehakt_am && !d.teilrunde).map((d) => d.werte);
      const texte = [voll.some(ein.hatWert) ? wo.letztesMalText({ saetze: voll }, (v) => ein.werteText(v, x.je_seite)) : "", teil[x.id] ? `angefangen: ${ein.werteText(teil[x.id], x.je_seite)}` : ""].filter(Boolean);
      return `<li>${esc([anzeigeName(uebungMit(x.uebung_id)), texte.join(" + ")].filter(Boolean).join(" "))}</li>`;
    }).join("");
    return `${kopf}<div class="ergfertig"><i>${SYM.haken}</i><div><b>${esc(fo.ergebnisText(b))}</b><ul>${zeilen}</ul></div></div>
      <div class="wbfuss">${leise("wErgAuf", b.id, "stift", "Ergebnis ändern")}
      ${leise("wEinzeln", b.id, einzeln ? "zu" : "auf", einzeln ? "Einzelne Runden ausblenden" : "Einzelne Runden ändern")}</div>
      ${einzeln ? vRunden(wo.runden(b), (r) => `Runde ${r.nr}`, { ...ctx, ohneAufw: true, loeschen: "Aus dieser Runde löschen" }, name) : ""}`;
  }
  const zeilen = fo.eineRunde(b).uebungen.flatMap((x) => x.durchgaenge.map((d) => ({ x, d })));
  return `${kopf}${vRunden([{ zeilen }], () => "Je Runde", { ...ctx, ohneHaken: true, ohneAufw: true, loeschen: "Übung löschen" }, name)}${plan ? "" : vErgebnisFormular(b)}`;
}

/** Runden mit Überschrift und einer Zeile je Übung. Die Einheiten stehen einmal darüber; passt eine Zeile nicht dazu, am Feld. */
function vRunden(liste, titel, ctx, name) {
  return liste.map((r) => {
    const spalten = wo.rundenSpalten(r.zeilen.map((z) => wMg(z.x)));
    return `<div class="runde">${satzKopf(titel(r), spalten, { ohneHaken: ctx.ohneHaken, runde: true })}
      ${r.zeilen.map((z) => { const mg = wMg(z.x); return vSatzZeile(z.d, z.satzNr ?? "", mg, { ...ctx, name: name(z.x), einheiten: !wo.passtZuSpalten(mg, spalten) }); }).join("")}</div>`;
  }).join("");
}

/** „Ergebnis eintragen“: getippte Runden, Zeit und angefangene Runde prüfen und in Durchgänge umsetzen. */
function trageErgebnisEin(id) {
  const b = blockVon(id), f = b && ergebnisFelder(b);
  if (!b) return;
  for (const x of b.uebungen) for (const d of x.durchgaenge) { const fehler = zeilenFehler(d.id); if (fehler) return melde(fehler); }
  const dauer_s = b.format === "for_time" ? ein.dauerAusZiffern(f.zeit) : null;
  if (Number.isNaN(dauer_s)) return melde("Die Zeit ist nicht gültig, z. B. 1230 für 12:30.");
  const teil = {};
  for (const x of b.uebungen) if (f.teil[x.id]) {
    const { werte, fehler } = ein.werteAusFeldern([fo.teilMass(wMg(x))], f.teil[x.id]);
    if (fehler) return melde(fehler);
    if (ein.hatWert(werte)) teil[x.id] = werte;
  }
  // AMRAP: leeres Feld heißt 0 volle Runden, wenn eine angefangene Runde eingetragen ist.
  const volle = f.volle === "" ? 0 : Number(f.volle);
  if (aendereWorkout((e) => wo.ergebnisEintragen(e, id, { volle, teil, dauer_s }, { zeit: hakenZeitJetzt(), neueId: sp.neueId }))) delete st.workout.erg[id];
}

function vWBlock(e, b) {
  const w = st.workout;
  const plan = imEntwurf() || inVorlage();
  const einmal = b.format === "einmal", mitRunden = fo.istRundenFormat(b.format), pyramide = b.format === "pyramide";
  const wechsel = b.ablauf === "im_wechsel" && b.uebungen.length > 1;
  const ctx = { felder: w.felder, menue: w.menue, p: "w", ohneHaken: plan };
  const textWert = (feld) => w.texte[`${feld}:${b.id}`] ?? b[feld] ?? "";
  const kopf = `<div class="wbkopf"><span class="tag">${esc(wo.FORMAT_NAME[b.format])}</span><span class="fuell"></span>
    ${!einmal && !mitRunden && !plan && wo.hatOffeneZeilen(b) ? leise("wAlle", b.id, "haken", "Alle abhaken") : ""}
    ${leise("wBlockFrage", b.id, "weg", "Block löschen")}</div>
    ${einmal ? "" : `<input class="bez" data-b="wText" data-k="bezeichnung:${esc(b.id)}" placeholder="Name des Blocks (optional)" aria-label="Name des Blocks" autocomplete="off" value="${esc(textWert("bezeichnung"))}">`}`;
  const frage = w.frage === "block:" + b.id
    ? `<div class="hinweis"><span>Block löschen? Seine Sätze gehen verloren.</span>
        <div class="zeilen"><button class="btn danger" data-a="wBlockLoeschen" data-id="${esc(b.id)}">Löschen</button><button class="btn secondary" data-a="wFrageNein">Behalten</button></div></div>` : "";
  const ablauf = !einmal && !mitRunden && b.uebungen.length > 1
    ? `<div class="seg voll" role="group" aria-label="Ablauf">
        <button data-a="wAblauf" data-id="${esc(b.id)}" data-v="nacheinander" aria-pressed="${!wechsel}">Nacheinander</button>
        <button data-a="wAblauf" data-id="${esc(b.id)}" data-v="im_wechsel" aria-pressed="${wechsel}">Im Wechsel</button></div>` : "";
  const name = (x) => esc(anzeigeName(uebungMit(x.uebung_id))) + jeSeiteText(x);
  let inhalt, plus = ""; // „+ Satz“ steht bei nur einer Übung mit „+ Übung“ und „+ Notiz“ in einer Zeile
  if (mitRunden) inhalt = vRundenInhalt(b, plan, ctx, name);
  else if (wechsel) {
    inhalt = vRunden(wo.runden(b), (r) => `${pyramide ? "Stufe" : "Runde"} ${r.nr}`, ctx, name);
    plus = plusLink("wPlusRunde", b.id, pyramide ? "Stufe" : "Runde");
  } else {
    inhalt = b.uebungen.map((x) => {
      const mg = wMg(x);
      let nr = 0;
      const d0 = x.durchgaenge[0];
      const zeit = einmal && !plan && !imKorrektur() && mg.includes("dauer_s") && d0 && !d0.abgehakt_am
        ? `<button class="link" data-a="wZeitStart" data-id="${esc(b.id)}">Zeit übernehmen (<span data-blockzeit>${esc(ein.dauerText(wo.blockzeitSek(e)))}</span>)</button>` : "";
      const satz = b.format === "frei" ? "Durchgang" : pyramide ? "Stufe" : "Satz";
      const plusSatz = einmal ? "" : plusLink("wPlusSatz", x.id, satz);
      if (b.uebungen.length === 1) plus = plusSatz;
      return `<div class="wuebung">${satzKopf(name(x), d0 ? mg : [], { ohneHaken: plan })}${x.durchgaenge.map((d) => vSatzZeile(d, d.aufwaermsatz ? 0 : ++nr, mg, { ...ctx, satz })).join("")}
        ${zeit || b.uebungen.length > 1 ? `<div class="wbfuss">${zeit}${b.uebungen.length === 1 ? "" : plusSatz}</div>` : ""}</div>`;
    }).join("");
  }
  const notizOffen = w.notizOffen.includes(b.id) || textWert("notiz");
  const aktionen = [plus, einmal || (mitRunden && fo.hatErgebnis(b)) ? "" : plusLink("wUebungNeu", b.id, "Übung"), notizOffen ? "" : plusLink("wNotizAuf", b.id, "Notiz")].join("");
  const fuss = `${aktionen ? `<div class="wbfuss">${aktionen}</div>` : ""}
    ${notizOffen ? `<textarea class="textin notiz" id="notiz-${esc(b.id)}" data-b="wText" data-k="notiz:${esc(b.id)}" rows="2" placeholder="${b.format === "frei" ? "Ablauf notieren, z. B. 3 Runden auf Zeit" : "Notiz zum Block"}">${esc(textWert("notiz"))}</textarea>` : ""}`;
  return `<article class="karte block wblock" id="blk-${esc(b.id)}">${kopf}${frage}${ablauf}${inhalt}${fuss}${imKorrektur() && !(mitRunden && (b.format === "for_time" || !fo.hatErgebnis(b))) ? vBlockdauer(b) : ""}</article>`;
}

/** Kopfzeile eines Schritts: „Zurück“ zum vorigen Schritt (Eingaben bleiben), „Abbrechen“ verlässt das Anlegen. */
const schrittKopf = (titel, unter = "") => seitenKopf(titel, {
  knopf: ["wSchrittZu", "Abbrechen"], unter: unter && `<span>${unter}</span>`, zurueck: st.workout.schritt.zurueck ? ["wSchrittZurueck", "‹ Zurück"] : null });

function vWFormat() {
  const opt = (f, text) => `<button class="zeile option" data-a="wFormat" data-v="${f}"><span class="stack"><b>${wo.FORMAT_NAME[f]}</b><span class="sub">${text}</span></span>${GEHT_WEITER}</button>`;
  return `
  ${schrittKopf("Neuer Block")}
  <div class="block-liste">
    ${opt("klassisch", "Sätze, auch auf Zeit. Mehrere Übungen nacheinander oder im Wechsel.")}
    ${opt("einmal", "Ein Wert, z. B. Warm up oder Lauf.")}
    ${opt("emom", "Jede Minute (oder alle 2, 3 …) eine neue Runde.")}
    ${opt("amrap", "So viele Runden wie möglich in fester Zeit.")}
    ${opt("for_time", "Feste Runden, so schnell wie möglich.")}
    ${opt("intervall", "Arbeit und Pause nach der Uhr, z. B. Tabata oder Zirkel.")}
    ${opt("pyramide", "Andere Wiederholungen je Stufe, z. B. 1, 2, 3, 2, 1.")}
    ${opt("frei", "Alles andere.")}
  </div>
  <div class="spacer"></div>`;
}

const RAHMEN_ZEIT = (k) => k !== "runden";
const rahmenFelder = (format, r) => Object.fromEntries(fo.RAHMEN_FELDER[format].map((k) => [k, RAHMEN_ZEIT(k) ? ein.ziffernAusDauer(r[k]) : String(r[k] ?? "")]));

/** Ist das Feld schon getippt? Dann dunkel statt grau, auch nach erneutem Zeichnen. Gemerkt im Schritt. */
const daKlasse = (s, k) => (s.getippt?.[k] ? " da" : "");
function merkeGetippt(el, k) {
  (st.workout.schritt.getippt ||= {})[k] = true;
  el.closest("label")?.classList.add("da");
}

/** Vorgaben eines Blocks mit Runden: für einen neuen Block vor der Übung, sonst zum Ändern. */
function vWRahmen() {
  const s = st.workout.schritt;
  const feld = (k) => `<label class="grossfeld${s.ziel ? " da" : daKlasse(s, k)}"><span class="lbl">${fo.RAHMEN_NAME[k]}</span><span class="in">
      <input data-b="wRahmen" data-k="${k}" data-markieren inputmode="numeric" pattern="[0-9]*" autocomplete="off" placeholder="${RAHMEN_ZEIT(k) ? "m:ss" : "0"}" value="${esc(RAHMEN_ZEIT(k) ? ein.ziffernAnzeige(s.felder[k]) : s.felder[k])}"></span></label>`;
  return `
  ${schrittKopf(esc(wo.FORMAT_NAME[s.format]), s.ziel ? "Vorgaben ändern" : "Neuer Block")}
  <div class="karte vorgaben"><div class="grossfelder ${s.format}">${fo.RAHMEN_FELDER[s.format].map(feld).join("")}</div>
    <button class="btn big primary" data-a="wRahmenOk">${s.ziel ? "Übernehmen" : "Weiter zur Übung"}</button></div>
  <div class="spacer"></div>`;
}

function speichereRahmen() {
  const w = st.workout, s = w.schritt;
  let rahmen;
  try {
    rahmen = fo.pruefeRahmen(s.format, Object.fromEntries(Object.entries(s.felder).map(([k, t]) => {
      const v = RAHMEN_ZEIT(k) ? ein.dauerAusZiffern(t) : ein.liesZahl(t);
      if (Number.isNaN(v)) throw new Error(`${fo.RAHMEN_NAME[k]}: bitte prüfen.`);
      return [k, v];
    })));
  } catch (e) { return melde(e.message, { dauer: 5000 }); }
  if (!s.ziel) { w.schritt = { art: "wahl", format: s.format, ziel: null, suche: "", rahmen, zurueck: s }; st.fokus = "w-suche"; return; }
  if (!aendereWorkout((e) => wo.rahmenSetzen(e, s.ziel, rahmen))) return;
  if (w.erg) delete w.erg[s.ziel]; // Rundenzahl neu vorbefüllen
  w.schritt = null;
}

/** Trefferliste beim Wählen einer Übung: ohne Suche nach letzter Verwendung, mit Suche nach Name und Ähnlichkeit. */
function wTreffer() {
  const s = st.workout.schritt;
  const alle = waehlbareUebungen();
  const q = s.suche.trim();
  let ids;
  if (q) {
    const n = stamm.vergleichsName(q);
    const enthalten = alle.filter((u) => stamm.vergleichsName(anzeigeName(u)).includes(n));
    const aehnlich = stamm.aehnlicheNamen(q, alle.map((u) => ({ id: u.id, name: anzeigeName(u) })));
    ids = [...new Set([...enthalten.map((u) => u.id), ...aehnlich.map((x) => x.id)])].slice(0, 8);
  } else {
    const reihe = [...ein.zuletztBenutzt(st.bestand.eintraege), ...[...alle].sort((a, b) => anzeigeName(a).localeCompare(anzeigeName(b), "de-DE")).map((u) => u.id)];
    ids = [...new Set(reihe)].filter((id) => alle.some((u) => u.id === id));
  }
  const archiv = archivTreffer(q);
  const gleich = q && [...alle, ...archiv].some((u) => stamm.vergleichsName(anzeigeName(u)) === stamm.vergleichsName(q));
  const zeilen = ids.map((id) => {
    const u = uebungMit(id);
    const art = stamm.istVersteckt(u, st.bestand) ? "eigenständige Trainingsart" : taName(u.trainingsart_id);
    return `<button class="zeile" data-a="wWahl" data-id="${esc(id)}"><span class="stack"><b>${esc(anzeigeName(u))}</b>
      <span class="sub">${esc(art)} · ${esc(stamm.messgroessenText(u.messgroessen))}${u.je_seite ? " ·&nbsp;je&nbsp;Seite" : ""}</span></span>${GEHT_WEITER}</button>`;
  }).join("");
  const neuZeile = q && !gleich ? `<button class="zeile neu" data-a="wNeu"><span class="stack"><b>„${esc(q)}“ neu anlegen</b></span><span class="go">${SYM.plus}Anlegen</span></button>` : "";
  return zeilen + archiv.map(archivZeile).join("") + neuZeile + (!zeilen && !q ? `<p class="small">Noch keine Übung. Tippe den Namen oben ein, dann lässt sie sich anlegen.</p>` : "");
}

const schrittOrt = (s) => `${s.ziel ? "Weitere Übung im Block" : "Neuer Block"} · ${esc(wo.FORMAT_NAME[s.format])}`;

function vWWahl() {
  const s = st.workout.schritt;
  return `
  ${schrittKopf("Übung wählen", schrittOrt(s))}
  <label class="suchfeld">${SYM.lupe}<input id="w-suche" data-b="wSuche" aria-label="Suchen oder neu anlegen" placeholder="Suchen oder neu anlegen" autocomplete="off" autocapitalize="words" value="${esc(s.suche)}"></label>
  <div class="block-liste" id="w-treffer">${wTreffer()}</div>
  <div class="spacer"></div>`;
}

function vWPlan() {
  const s = st.workout.schritt, u = uebungMit(s.uebung_id), pyramide = s.format === "pyramide";
  const mg = wo.messgroessenVon(u).filter((k) => !pyramide || k !== "wiederholungen");
  const l = wo.werteVomLetztenMal(u, st.bestand.eintraege);
  // Kurze Werte stehen im Kopf. Viele verschiedene Sätze würden ihn zu hoch machen, sie stehen darunter.
  const werte = l ? wo.letztesMalText(l, (w) => ein.werteText(w, u.je_seite)) : "", kurz = werte.length <= 45;
  const ort = l ? `Zuletzt ${esc(tagKlein(l.datum))}${kurz ? `: ${esc(werte)}` : ""}` : schrittOrt(s);
  const dazu = [kurz ? "" : werte, l && !l.ausWorkout ? "Letzter Satz, noch kein Training mit dieser Übung." : ""].filter(Boolean);
  const name = (k) => (k === "wiederholungen" || k === "dauer_s") && u.je_seite ? `${stamm.MESSGROESSE_NAME[k]} je Seite` : stamm.MESSGROESSE_NAME[k];
  const feld = (k) => { const e = EINGABE[k]; return `<label class="grossfeld${daKlasse(s, k)}"><span class="lbl">${esc(name(k))}</span><span class="in">
      <input data-b="wPlan" data-k="${k}" data-markieren inputmode="${e.modus}" ${e.modus === "numeric" ? 'pattern="[0-9]*"' : ""} autocomplete="off" placeholder="${e.platzhalter}" value="${esc(feldWert(k, s.felder))}">${e.einheit ? `<em>${e.einheit}</em>` : ""}</span></label>`; };
  return `
  ${schrittKopf(esc(anzeigeName(u)), ort)}
  ${dazu.map((t) => `<p class="small einzug">${esc(t)}</p>`).join("")}
  <div class="karte vorgaben">${pyramide ? `<div class="stepper"><span class="lbl">Stufen</span><span class="ctl">
    <button data-a="wStufenZahl" data-v="-1" aria-label="Eine Stufe weniger" ${s.stufen.length <= 1 ? "disabled" : ""}>${SYM.minus}</button>
    <b>${s.stufen.length}</b>
    <button data-a="wStufenZahl" data-v="1" aria-label="Eine Stufe mehr" ${s.stufen.length >= fo.MAX_STUFEN ? "disabled" : ""}>${SYM.plus}</button></span></div>
  <div class="feld"><span class="lbl">Wiederholungen je Stufe${u.je_seite ? " und Seite" : ""}</span>
    <div class="stufen">${s.stufen.map((t, i) => `<label class="${daKlasse(s, "stufe" + i).trim()}"><span>${i + 1}</span><input data-b="wStufen" data-i="${i}" data-markieren inputmode="numeric" pattern="[0-9]*" autocomplete="off" aria-label="Stufe ${i + 1}" placeholder=" " value="${esc(t)}"></label>`).join("")}</div></div>` : `<div class="stepper"><span class="lbl">Sätze</span><span class="ctl">
    <button data-a="wPlanSaetze" data-v="-1" aria-label="Ein Satz weniger" ${s.saetze <= 1 ? "disabled" : ""}>${SYM.minus}</button>
    <b>${s.saetze}</b>
    <button data-a="wPlanSaetze" data-v="1" aria-label="Ein Satz mehr" ${s.saetze >= 30 ? "disabled" : ""}>${SYM.plus}</button></span></div>`}
  ${mg.length ? `<div class="grossfelder">${mg.map(feld).join("")}</div>` : ""}
  <button class="btn big primary" data-a="wPlanOk">Übernehmen</button></div>
  ${pyramide ? "" : `<p class="small einzug">Gilt für alle Sätze in diesem Workout. Einzelne Sätze kannst du danach anpassen.</p>`}
  <div class="spacer"></div>`;
}

/** Übung gewählt: bei Klassisch erst das Plan-Fenster, sonst gleich als Block bzw. Übung im Block, vorbefüllt. */
function waehleWorkoutUebung(id) {
  const w = st.workout, s = w.schritt, u = uebungMit(id);
  if (!s || !u) return;
  if (s.plan?.uebung_id === id) { w.schritt = s.plan; return; } // nach „Zurück“: Eingaben behalten
  if (s.format === "klassisch") {
    const v = wo.planVorschlag(u, st.bestand.eintraege);
    w.schritt = { art: "plan", format: s.format, ziel: s.ziel, uebung_id: id, saetze: v.saetze, felder: ein.felderAusWerten(v.werte), zurueck: s };
    return;
  }
  if (s.format === "pyramide") {
    if (!u.messgroessen.includes("wiederholungen")) return melde("Eine Pyramide braucht eine Übung mit Wiederholungen.");
    const werte = wo.werteVomLetztenMal(u, st.bestand.eintraege)?.saetze.at(-1) || {};
    const stufen = s.ziel ? wo.stufenImBlock(aktuelles(), s.ziel) : fo.letzteStufen(id, st.bestand.eintraege);
    w.schritt = { art: "plan", format: s.format, ziel: s.ziel, uebung_id: id, stufen: stufen.length ? stufen.map(String) : ["", "", "", "", ""], felder: ein.felderAusWerten(werte), zurueck: s };
    return;
  }
  const rahmen = s.rahmen || (s.ziel ? blockVon(s.ziel)?.rahmen : null);
  fuegeUebungEin(u, wo.zeilenFuerFormat(s.format, u, st.bestand.eintraege, rahmen));
}

function fuegeUebungEin(u, zeilen) {
  const w = st.workout, s = w.schritt;
  const neu = aendereWorkout((e) => (s.ziel
    ? wo.uebungHinzufuegen(e, s.ziel, { uebung: u, zeilen }, sp.neueId)
    : wo.blockHinzufuegen(e, { format: s.format, uebung: u, zeilen, rahmen: s.rahmen }, sp.neueId)));
  if (!neu) return;
  w.schritt = null;
  w.springe = s.ziel || neu.bloecke[neu.bloecke.length - 1].id;
}

function speicherePlan() {
  const s = st.workout.schritt, u = uebungMit(s.uebung_id);
  const { werte, fehler } = ein.werteAusFeldern(wo.messgroessenVon(u), s.felder);
  if (fehler) return melde(fehler);
  if (s.format === "pyramide") {
    let zeilen;
    try { zeilen = wo.zeilenFuerPyramide(u, fo.pruefeStufen(s.stufen), werte); } catch (e) { return melde(e.message, { dauer: 5000 }); }
    return fuegeUebungEin(u, zeilen);
  }
  fuegeUebungEin(u, wo.zeilenFuerFormat("klassisch", u, st.bestand.eintraege, { saetze: s.saetze, werte }));
}

function starteWorkout() {
  if (!darfSchreiben()) return melde("In diesem Konto speichert die App nichts.");
  if (!laufendes()) {
    let plan;
    try { plan = wo.planeWorkoutStart({ datum: heute() }, st.bestand.eintraege, zeitUndId()); } catch (e) { return melde(e.message); }
    schreibe(plan.schreiben);
  }
  st.workout = neuerWorkoutZustand();
  st.ansicht = "workout";
}

const blockVon = (id) => aktuelles()?.bloecke.find((b) => b.id === id) || null;

function oeffneEntwurf() {
  if (!darfSchreiben()) return melde("In diesem Konto speichert die App nichts.");
  if (laufendes()) return melde("Es läuft schon ein Training.");
  if (!entwurf()) merkeEntwurf(wo.neuerEntwurf());
  st.workout = { ...neuerWorkoutZustand(), entwurf: true };
  st.ansicht = "workout";
}

/** „Starten“ nach „Workout anlegen“: aus dem Entwurf wird ein laufender Eintrag, die Stoppuhr beginnt jetzt. */
function starteEntwurf() {
  if (!darfSchreiben()) return melde("In diesem Konto speichert die App nichts.");
  const ew = entwurf();
  if (!ew?.bloecke.length) return melde("Erst einen Block hinzufügen.");
  let plan;
  try { plan = wo.planeWorkoutStart({ datum: heute(), bloecke: ew.bloecke, vorlage_id: ew.vorlage_id, abgewaehlt: ew.abgewaehlt, name: ew.name }, st.bestand.eintraege, zeitUndId()); } catch (e) { return melde(e.message); }
  schreibe(plan.schreiben);
  merkeEntwurf(null);
  st.workout = neuerWorkoutZustand();
  st.ansicht = "workout";
  window.scrollTo(0, 0);
  melde("Training gestartet.");
}

/** „Speichern“ in „Workout anlegen“: Der Entwurf wird eine Vorlage unter „Meine Workouts“ (Abschnitt 11). */
function speichereEntwurf() {
  if (!darfSchreiben()) return melde("In diesem Konto speichert die App nichts.");
  uebernehmeGetipptes();
  const ew = entwurf();
  if (!ew?.bloecke.length) return melde("Erst einen Block hinzufügen.");
  if (ew.angepasst || ew.vorlage_id) return melde("Ein angepasstes Workout gilt nur für heute.");
  let plan;
  try { plan = vl.planeVorlageAusEntwurf(ew, zeitUndId()); } catch (e) { return melde(e.message); }
  schreibe(plan.schreiben);
  merkeEntwurf(null);
  st.workout = null;
  st.start = { ...neuerStart(), art: "vorlage" };
  st.ansicht = "meine";
  window.scrollTo(0, 0);
  melde(`„${vorlageTitel(plan.vorlage)}“ unter „Meine Workouts“ gespeichert.`);
}

const workoutAktionen = {
  workoutStartseite: () => { if (laufendes()) { if (!st.workout || imEntwurf() || imKorrektur() || inVorlage()) st.workout = neuerWorkoutZustand(); st.ansicht = "workout"; } else { st.start = neuerStart(); st.ansicht = "start"; } },
  sWahl: (el) => { const s = st.start, art = el.dataset.art || "verlauf"; if (s.id === el.dataset.id && (s.art || "verlauf") === art) { s.id = null; } else { s.id = el.dataset.id; s.art = art; s.ab = []; } s.frage = null; },
  sBlock: (el) => { const s = st.start; s.ab = s.ab.includes(el.dataset.id) ? s.ab.filter((x) => x !== el.dataset.id) : [...s.ab, el.dataset.id]; },
  sAelter: () => { st.start.tage = 30; },
  sStarten: starteAusVerlauf,
  meineOeffnen: () => { st.start = { ...neuerStart(), art: "vorlage" }; st.ansicht = "meine"; },
  meineZurueck: () => { st.start = neuerStart(); st.ansicht = "start"; },
  sAnpassen: () => passeAusVerlaufAn(false),
  sErsetzen: () => passeAusVerlaufAn(true),
  sFrageNein: () => { st.start.frage = null; },
  wVAbbrechen: schliesseVorlage,
  wVSpeichern: speichereVorlage,
  wVLoeschFrage: () => { st.workout.vorl.frage = "loeschen"; },
  wVFrageNein: () => { st.workout.vorl.frage = null; },
  wVLoeschen: loescheVorlage,
  wKAbbrechen: () => { clearTimeout(uebernahmeTimer); st.workout = null; zurueck(); },
  wKTag: (el) => { const k = st.workout.korr; k.tag = el.dataset.v; if (k.tag === "anders" && !k.datum) k.datum = heute(); },
  wKSpeichern: speichereKorrektur,
  wKLoeschFrage: () => { st.workout.korr.frage = "loeschen"; },
  wKFrageNein: () => { st.workout.korr.frage = null; },
  wKLoeschen: () => {
    if (!darfSchreiben()) return melde("In diesem Konto speichert die App nichts.");
    schreibe([{ sammlung: "eintraege", id: st.workout.korr.id, loeschen: true }]);
    st.workout = null;
    zurueck();
    melde("Training gelöscht.");
  },
  workoutStarten: starteWorkout,
  wAnlegen: oeffneEntwurf,
  wEntwurfStarten: starteEntwurf,
  wEntwurfSpeichern: speichereEntwurf,
  wEntwurfVerwerfen: () => { clearTimeout(uebernahmeTimer); const a = entwurf()?.angepasst; merkeEntwurf(null); st.workout = null; st.ansicht = "start"; melde(a ? "Angepasstes Workout verworfen." : "Angelegtes Workout verworfen."); },
  workoutFortsetzen: () => { if (!st.workout || imEntwurf() || imKorrektur() || inVorlage()) st.workout = neuerWorkoutZustand(); st.ansicht = "workout"; },
  wUebersicht: () => { st.workout.menue = null; st.workout.frage = null; st.ansicht = "heute"; },
  wPause: () => { aendereWorkout((e) => wo.pausieren(e, sp.jetzt())); },
  wWeiter: () => { aendereWorkout((e) => wo.weiter(e, sp.jetzt())); },
  wBlockNeu: () => { st.workout.y = window.scrollY; st.workout.frage = null; st.workout.schritt = { art: "format" }; },
  wFormat: (el) => {
    const format = el.dataset.v;
    if (fo.istRundenFormat(format)) { st.workout.schritt = { art: "rahmen", format, ziel: null, felder: rahmenFelder(format, fo.rahmenVorschlag(format, st.bestand.eintraege)), zurueck: { art: "format" } }; return; }
    st.workout.schritt = { art: "wahl", format, ziel: null, suche: "", zurueck: { art: "format" } }; st.fokus = "w-suche";
  },
  wRahmenAuf: (el) => {
    const b = blockVon(el.dataset.id);
    if (!b) return;
    st.workout.y = window.scrollY;
    st.workout.schritt = { art: "rahmen", format: b.format, ziel: b.id, felder: rahmenFelder(b.format, b.rahmen) };
  },
  wRahmenOk: speichereRahmen,
  wErgOk: (el) => trageErgebnisEin(el.dataset.id),
  wErgTeilAuf: (el) => { ergebnisFelder(blockVon(el.dataset.id)).teilOffen = true; },
  wErgAuf: (el) => { const b = blockVon(el.dataset.id); if (b) { delete st.workout.erg?.[b.id]; ergebnisFelder(b).offen = true; } },
  wErgZu: (el) => { delete st.workout.erg?.[el.dataset.id]; },
  wErgWeg: (el) => { aendereWorkout((e) => wo.ergebnisZuruecknehmen(e, el.dataset.id)); delete st.workout.erg?.[el.dataset.id]; },
  wEinzeln: (el) => { const w = st.workout, l = w.einzeln || []; w.einzeln = l.includes(el.dataset.id) ? l.filter((x) => x !== el.dataset.id) : [...l, el.dataset.id]; },
  wUebungNeu: (el) => {
    const b = blockVon(el.dataset.id);
    if (!b) return;
    st.workout.y = window.scrollY;
    st.workout.schritt = { art: "wahl", format: b.format, ziel: b.id, suche: "" };
    st.fokus = "w-suche";
  },
  wSchrittZu: () => { st.workout.schritt = null; },
  wSchrittZurueck: () => { const s = st.workout.schritt; st.workout.schritt = s.zurueck; if (s.art === "plan") s.zurueck.plan = s; }, // Plan merken, falls dieselbe Übung wieder gewählt wird
  wStufenZahl: (el) => {
    const s = st.workout.schritt, n = s.stufen.length + Number(el.dataset.v);
    if (n >= 1 && n <= fo.MAX_STUFEN) s.stufen = Array.from({ length: n }, (_, i) => s.stufen[i] ?? "");
  },
  wWahl: (el) => waehleWorkoutUebung(el.dataset.id),
  wNeu: () => {
    const name = st.workout.schritt.suche.trim();
    oeffneUebung(null);
    st.form.name = name;
    st.form.zumWorkout = true;
  },
  wPlanSaetze: (el) => { const s = st.workout.schritt; s.saetze = Math.max(1, Math.min(30, s.saetze + Number(el.dataset.v))); },
  wPlanOk: speicherePlan,
  wHaken: (el) => {
    const fehler = zeilenFehler(el.dataset.id);
    if (fehler) return melde(fehler);
    aendereWorkout((e) => wo.hakenUmschalten(e, el.dataset.id, hakenZeitJetzt())); // echte Uhrzeit, auch nach Mitternacht
  },
  wMenue: (el) => { st.workout.menue = st.workout.menue === el.dataset.id ? null : el.dataset.id; },
  wAufw: (el) => { aendereWorkout((e) => wo.aufwaermsatzUmschalten(e, el.dataset.id)); st.workout.menue = null; },
  wSatzLoeschen: (el) => { delete st.workout.felder[el.dataset.id]; aendereWorkout((e) => wo.zeileLoeschen(e, el.dataset.id)); st.workout.menue = null; },
  wPlusSatz: (el) => { aendereWorkout((e) => wo.zeileHinzufuegen(e, el.dataset.id, sp.neueId)); },
  wPlusRunde: (el) => { aendereWorkout((e) => wo.rundeHinzufuegen(e, el.dataset.id, sp.neueId)); },
  wAblauf: (el) => { aendereWorkout((e) => wo.ablaufSetzen(e, el.dataset.id, el.dataset.v)); },
  wAlle: (el) => {
    let r = null;
    aendereWorkout((e) => (r = wo.alleAbhaken(e, el.dataset.id, hakenZeitJetzt())).eintrag);
    if (r?.ohneWert) melde(`${r.ohneWert} ${r.ohneWert === 1 ? "Satz ohne Wert bleibt" : "Sätze ohne Wert bleiben"} offen.`, { dauer: 5000 });
  },
  wZeitStart: (el) => {
    const b = blockVon(el.dataset.id);
    if (b) delete st.workout.felder[b.uebungen[0]?.durchgaenge[0]?.id];
    aendereWorkout((e) => wo.blockzeitUebernehmen(e, el.dataset.id));
  },
  wNotizAuf: (el) => { st.workout.notizOffen.push(el.dataset.id); st.fokus = "notiz-" + el.dataset.id; },
  wBlockFrage: (el) => { st.workout.frage = "block:" + el.dataset.id; },
  wBlockLoeschen: (el) => { aendereWorkout((e) => wo.blockLoeschen(e, el.dataset.id)); st.workout.frage = null; },
  wFrageNein: () => { st.workout.frage = null; },
  wVerwerfenFrage: () => { st.workout.frage = "verwerfen"; },
  wFertig: () => { const neu = aendereWorkout((e) => wo.beenden(e, sp.jetzt())); if (neu) { st.workout.abschluss = null; st.workout.menue = null; window.scrollTo(0, 0); } },
  wWeiterTrainieren: () => { aendereWorkout((e) => wo.weiterTrainieren(e, sp.jetzt())); st.workout.abschluss = null; },
  wSoBeenden: () => {
    const e = laufendes();
    const v = e && vergessen(e);
    if (!e) return;
    if (!st.workout || imEntwurf()) st.workout = neuerWorkoutZustand();
    aendereWorkout((x) => wo.beenden(x, v?.vorschlag || sp.jetzt()));
    st.workout.abschluss = null;
    st.ansicht = "workout";
    window.scrollTo(0, 0);
  },
  wLaeuftNoch: () => { const e = laufendes(); if (e) ls.set(laeuftNochSchluessel(e), sp.jetzt()); },
  wAbAlle: () => {
    let r = null;
    aendereWorkout((e) => (r = wo.alleAbhakenImAbschluss(e, sp.neueId)).eintrag);
    if (r?.ohneErgebnis) melde("Bei AMRAP und For Time fehlt noch dein Ergebnis. Tippe auf „Weiter trainieren“ und trage es im Block ein.", { dauer: 7000 });
    else if (r?.ohneWert) melde(`${r.ohneWert} ${r.ohneWert === 1 ? "Satz ohne Wert bleibt" : "Sätze ohne Wert bleiben"} offen.`, { dauer: 5000 });
  },
  wAbVerwerfenFrage: () => { st.workout.abschluss.frage = "verwerfen"; },
  wAbFrageNein: () => { st.workout.abschluss.frage = null; },
  wAbSpeichern: speichereAbschluss,
  vfAktualisieren: () => beantworteVFrage(({ f, eintrag, frage }) => vl.planeVorlageAktualisieren(frage.vorlage, f, eintrag, zeitUndId()), (n) => `Workout „${n}“ aktualisiert.`),
  vfNeu: () => beantworteVFrage(({ f, eintrag }) => vl.planeNeueVorlage(f, eintrag, f.name, zeitUndId()), (n) => `„${n}“ unter „Meine Workouts“ gespeichert.`),
  vfNein: () => { merkeVFrage(null); st.ansicht = "heute"; window.scrollTo(0, 0); },
  wVerwerfen: () => {
    if (!darfSchreiben()) return melde("In diesem Konto speichert die App nichts.");
    const e = laufendes();
    if (e) { schreibe([{ sammlung: "eintraege", id: e.id, loeschen: true }]); ls.set(laeuftNochSchluessel(e), null); }
    clearTimeout(uebernahmeTimer);
    st.workout = null;
    st.ansicht = "heute";
    melde("Training verworfen.");
  },
};

// Laufende Uhr: nur die Zahlen erneuern, nie die ganze Ansicht (sonst ginge beim Tippen die Tastatur zu).
setInterval(() => {
  if (!st.nutzer || !document.querySelector("[data-uhr], [data-pause], [data-blockzeit]")) return;
  const e = laufendes();
  if (!e) return;
  for (const [wahl, sek] of [["[data-uhr]", wo.laufzeitSek], ["[data-pause]", wo.pauseLaeuftSek], ["[data-blockzeit]", wo.blockzeitSek]]) {
    const t = ein.dauerText(sek(e));
    document.querySelectorAll(wahl).forEach((el) => { if (el.textContent !== t) el.textContent = t; });
  }
}, 1000);

function vVerwalten() {
  const reiter = (k, l) => `<button data-a="reiter" data-v="${k}" aria-pressed="${st.reiter === k}">${l}</button>`;
  const inhalt = { uebungen: vReiterUebungen, trainingsarten: vReiterTrainingsarten, vorlagen: vReiterVorlagen, sicherung: vReiterSicherung }[st.reiter]();
  return `
  ${seitenKopf("Verwalten", { unter: `<div class="tabs">${reiter("uebungen", "Übungen")}${reiter("trainingsarten", "Trainingsarten")}${reiter("vorlagen", "Workouts")}${reiter("sicherung", "Sicherung")}</div>` })}
  ${schemaHinweis()}
  ${inhalt}`;
}

const taName = (id) => st.bestand.trainingsarten.find((t) => t.id === id)?.name || "ohne Trainingsart";

/** Übungsliste nach Suche und Trainingsart, archivierte darunter im Archiv. Wird beim Tippen allein erneuert. */
function uebungsListe() {
  const f = st.uf, q = stamm.vergleichsName(f.suche);
  const passt = (u) => (!f.ta || u.trainingsart_id === f.ta) && (!q || stamm.vergleichsName(u.name).includes(q));
  const alle = stamm.sichtbareUebungen(st.bestand).filter((u) => st.bestand.trainingsarten.some((t) => t.id === u.trainingsart_id));
  const treffer = alle.filter(passt).sort(stamm.nachName);
  const gruppen = [...st.bestand.trainingsarten].sort(stamm.nachName).map((ta) => {
    const xs = treffer.filter((u) => u.trainingsart_id === ta.id && !u.archiviert);
    return xs.length ? `<section class="block-liste">${listenKopf(esc(ta.name))}${xs.map((u) => `<button class="zeile" data-a="uebungBearbeiten" data-id="${esc(u.id)}">
      <span class="stack"><b>${esc(u.name)}</b><span class="sub">${esc(stamm.messgroessenText(u.messgroessen))}${u.je_seite ? " · je Seite" : ""}</span></span>
      ${geht.bearbeiten()}</button>`).join("")}</section>` : "";
  }).join("");
  const archiv = treffer.filter((u) => u.archiviert), auf = f.archiv || !!q;
  return (gruppen || (archiv.length ? "" : `<p class="leer">${alle.length ? "Keine passende Übung." : "Noch keine Übungen."}</p>`))
    + (archiv.length ? `<div class="block-liste"><button class="zeile" data-a="uArchiv" aria-expanded="${auf}" ${q ? "disabled" : ""}><span class="stack"><b>Archiv</b><span class="sub">${mehrzahl(archiv.length, "Übung", "Übungen")}</span></span>
      ${q ? "" : geht.klappe(auf, "Ansehen", "Ausblenden")}</button>${auf ? archiv.map(archivZeile).join("") : ""}</div>` : "");
}

function vReiterUebungen() {
  const geladen = st.geladen.has("uebungen") && st.geladen.has("trainingsarten");
  const mitUebungen = [...st.bestand.trainingsarten].filter((t) => stamm.sichtbareUebungen(st.bestand).some((u) => u.trainingsart_id === t.id)).sort(stamm.nachName);
  if (st.uf.ta && !mitUebungen.some((t) => t.id === st.uf.ta)) st.uf.ta = "";
  return `
  ${geladen && mitUebungen.length ? `<div class="filter"><label class="suchfeld">${SYM.lupe}<input id="u-suche" type="search" data-b="uSuche" placeholder="Übung suchen" aria-label="Übung suchen" autocomplete="off" value="${esc(st.uf.suche)}"></label>
    <select class="textin auswahl" data-b="uFilter" aria-label="Trainingsart"><option value="">Alle Trainingsarten</option>${mitUebungen.map((t) => `<option value="${esc(t.id)}" ${st.uf.ta === t.id ? "selected" : ""}>${esc(t.name)}</option>`).join("")}</select></div>` : ""}
  <div class="uliste" id="u-liste">${geladen ? uebungsListe() : `<p class="small">Lädt …</p>`}</div>
  <div class="spacer"></div>
  <div class="actions"><button class="btn big primary" data-a="uebungNeu" ${darfSchreiben() ? "" : "disabled"}>Neue Übung</button></div>`;
}

/** Reiter „Vorlagen“: sortiert wie „Meine Workouts“, jede Zeile öffnet „Vorlage bearbeiten“ (dort auch Löschen). */
function vReiterVorlagen() {
  const geladen = ["vorlagen", "eintraege", "uebungen"].every((x) => st.geladen.has(x));
  const zeilen = !geladen ? "" : vl.vorlagenSortiert(st.bestand.vorlagen, st.bestand.eintraege).map(({ vorlage: v, zuletzt }) => {
    return `<button class="zeile" data-a="vorlageBearbeiten" data-id="${esc(v.id)}">
      <span class="stack"><b>${esc(vorlageTitel(v))}</b><span class="sub">${esc(vorlageUntertitel(v, zuletzt))}</span></span>
      ${geht.bearbeiten()}</button>`;
  }).join("");
  return `
  ${!geladen ? `<p class="small">Lädt …</p>` : zeilen ? `<section class="block-liste">${zeilen}</section>` : `<section class="karte nochleer">${BLATT}<b>Noch keine Workouts.</b></section>`}
  <div class="spacer"></div>
  <div class="actions"><button class="btn big primary" data-a="vorlageNeu" ${geladen && darfSchreiben() ? "" : "disabled"}>Neues Workout</button></div>`;
}

function vReiterTrainingsarten() {
  const zeilen = [...st.bestand.trainingsarten].sort(stamm.nachName).map((ta) => {
    const versteckt = stamm.versteckteUebung(ta, st.bestand.uebungen);
    const n = st.bestand.uebungen.filter((u) => u.trainingsart_id === ta.id).length;
    if (versteckt?.archiviert) return archivZeile(versteckt);
    const sub = versteckt ? "eigenständig" : `${n} ${n === 1 ? "Übung" : "Übungen"}${stamm.istAusgeblendet(ta.id, st.bestand.uebungen) ? ", archiviert" : ""}`;
    return `<button class="zeile" data-a="taBearbeiten" data-id="${esc(ta.id)}">
      <span class="stack"><b>${esc(ta.name)}</b><span class="sub">${esc(sub)}</span></span>
      ${geht.bearbeiten()}</button>`;
  }).join("");
  return `
  ${!st.geladen.has("trainingsarten") ? `<p class="small">Lädt …</p>` : zeilen ? `<section class="block-liste">${zeilen}</section>` : `<p class="leer">Noch keine Trainingsarten.</p>`}
  <p class="small einzug">Sportart oder Kategorie, eigenständig oder mit einzelnen Übungen</p>
  <div class="spacer"></div>
  <div class="actions"><button class="btn big primary" data-a="taNeu" ${darfSchreiben() ? "" : "disabled"}>Neue Trainingsart</button></div>`;
}

/** Zähler auf diesem Gerät: wie oft sich die App nach Verlust des Datenbankzugangs selbst neu gestartet hat. */
function neustartZeile() {
  let z = null;
  try { z = JSON.parse(ls.get("neustarts") || "null"); } catch (_) { z = null; }
  return z && z.anzahl ? `${z.anzahl}, zuletzt ${zeitpunktKurz(z.zuletzt)}` : "keine";
}

function vReiterSicherung() {
  const s = aktuellerStand();
  const offen = offenInsgesamt();
  const alleGeladen = SAMMLUNGEN.every((x) => st.geladen.has(x));
  const abmelden = offen
    ? `<p class="small einzug">Abmelden geht erst, wenn alles gesichert ist.</p>`
    : st.abmeldenFragen
      ? `<div class="hinweis frage"><span>Wirklich abmelden? Auf diesem Gerät bleiben die Daten, in der Cloud ändert sich nichts.</span>
          <div class="zeilen"><button class="btn danger" data-a="abmeldenJa">Abmelden</button><button class="btn secondary" data-a="abmeldenNein">Angemeldet bleiben</button></div></div>`
      : `<button class="link warn" data-a="abmeldenFrage">Abmelden</button>`;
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
        <dt>Neustarts wegen Speicherverbindung</dt><dd>${esc(neustartZeile())}</dd>
      </dl>
    </div>
      <button class="btn big secondary" data-a="export" ${alleGeladen ? "" : "disabled"}>JSON herunterladen</button>
      <button class="btn big secondary" data-a="whStart" ${kontoErlaubt(st.nutzer.email) ? "" : "disabled"}>Wiederherstellen</button>
      <button class="btn big secondary" data-a="giStart" ${alleGeladen && darfSchreiben() ? "" : "disabled"}>Daten importieren</button>
    ${abmelden}
  </section>
  <div class="spacer"></div>`;
}

// ---------- Formulare: Übung und Trainingsart ----------
// Das Namensfeld wird nie neu gezeichnet, solange das Formular offen ist (sonst schließt sich am iPhone
// die Tastatur mitten im Tippen). Alles Übrige steht in #form-oben (gleiche Karte) und #form-rest und wird bei Bedarf allein erneuert.

const chip = (aktion, wert, gedrueckt, text, extra = "") =>
  `<button class="chip" data-a="${aktion}" data-v="${esc(wert)}" aria-pressed="${!!gedrueckt}" ${extra}>${gedrueckt ? HAKEN : ""}${text}</button>`;
const schalter = (aktion, an, titel, erklaerung, gesperrt = false) =>
  `<button class="toggle" data-a="${aktion}" aria-pressed="${!!an}" ${gesperrt ? "disabled" : ""}><span>${esc(titel)}<small>${esc(erklaerung)}</small></span><span class="sw">${SYM.haken}</span></button>`;
/** Eine Antwort zu einer Frage, mit Punkt wie in einer Auswahlliste. */
const wahlzeile = (aktion, wert, an, text) => `<button class="wahl" data-a="${aktion}" data-v="${wert}" aria-pressed="${an}"><span class="pkt" aria-hidden="true"></span>${text}</button>`;
/** Tag wählen: drei gleich breite Knöpfe. */
const tagWahl = (aktion, tag) => `<div class="seg voll">${[["heute", "Heute"], ["gestern", "Gestern"], ["anders", "Anderer Tag"]].map(([v, l]) => `<button data-a="${aktion}" data-v="${v}" aria-pressed="${tag === v}">${l}</button>`).join("")}</div>`;
const messgroessenChips = (aktion, liste) =>
  `<div class="chips">${stamm.MESSGROESSEN.map((k) => chip(aktion, k, liste.includes(k), stamm.MESSGROESSE_NAME[k])).join("")}</div>`;

/** Darf „Eigenständig: Name“ angeboten werden? Nur beim Anlegen und wenn es noch keine Trainingsart mit dem Namen gibt. */
function eigenAngebot(f) {
  const n = f.name.trim();
  return f.neu && !!n && !st.bestand.trainingsarten.some((t) => stamm.vergleichsName(t.name) === stamm.vergleichsName(n));
}

function aehnlichHinweis(f) {
  if (!f.name.trim()) return "";
  const uebung = f.art === "uebung";
  const versteckt = (t) => stamm.versteckteUebung(t, st.bestand.uebungen);
  const gleich = stamm.aehnlicheNamen(f.name, uebung ? st.bestand.uebungen : st.bestand.trainingsarten, f.id);
  const archiv = gleich.map((x) => (uebung ? x : versteckt(x))).filter((u) => u?.archiviert);
  const da = gleich.filter((x) => !(uebung ? x : versteckt(x))?.archiviert);
  const text = !uebung ? (da.length ? da.map((t) => `„${esc(t.name)}“`).join(", ") + " gibt es schon" : "")
    : da.map((u) => stamm.istVersteckt(u, st.bestand)
      ? `„${esc(u.name)}“ gibt es schon als eigenständige Trainingsart`
      : `„${esc(u.name)}“ gibt es schon (${esc(taName(u.trainingsart_id))})`).join(", ");
  return (text ? `<p class="aehnlich">Ähnlich: ${text}.</p>` : "") + archiv.map(archivZeile).join("");
}

/** Oberer Teil des Übungsformulars, in der Karte mit dem Namen: Hinweis auf ähnliche Namen und die Trainingsart. */
function uebungFormOben(f) {
  const tas = st.bestand.trainingsarten
    .filter((t) => t.id === f.trainingsart_id || !stamm.istAusgeblendet(t.id, st.bestand.uebungen)).sort(stamm.nachName);
  // Auswahlliste statt Knöpfen: bleibt auch mit vielen Trainingsarten übersichtlich (am iPhone als Auswahlrad).
  const option = (wert, text) => `<option value="${esc(wert)}" ${f.trainingsart_id === wert ? "selected" : ""}>${esc(text)}</option>`;
  const taAuswahl = `<select class="textin auswahl" id="f-ta" data-b="trainingsart">
      ${f.trainingsart_id ? "" : `<option value="" selected disabled>Bitte wählen</option>`}
      ${tas.map((t) => option(t.id, t.name)).join("")}
      ${eigenAngebot(f) ? option("eigen", `Eigenständig: „${f.name.trim()}“ als eigene Trainingsart`) : ""}
      <option value="__neu">Neue Trainingsart anlegen …</option>
    </select>`;
  return `${aehnlichHinweis(f)}
    <label class="feld" for="f-ta"><span class="lbl">Gehört zu Trainingsart</span>${taAuswahl}</label>
    ${f.trainingsart_id === "eigen" ? `<p class="small">„${esc(f.name.trim())}“ wird eine eigene Trainingsart ohne einzelne Übungen.</p>` : ""}`;
}

function uebungFormRest(f) {
  const betroffen = jeSeiteBetroffen(f);
  const laeuft = jeSeiteLaeuft === f;
  const fertig = f.name.trim() && f.messgroessen.length && f.trainingsart_id && (!betroffen || f.bisherige != null) && !laeuft;
  return `
    ${messgroessenKarte("fMg", f)}
    ${f.trainingsart_id === "eigen" ? "" : `<section class="karte">${schalter("fJeSeite", f.je_seite, "Einseitige Übung", "Gezählt wird für beide Seiten", laeuft)}
    ${betroffen ? `<div class="feld"><span class="lbl">Für welche Einträge gilt das?</span>
      ${wahlzeile("fBisherige", "nein", f.bisherige === false, "Nur für neue Einträge")}${wahlzeile("fBisherige", "ja", f.bisherige === true, `Auch für ${betroffen === 1 ? "den bisherigen Eintrag" : `die bisherigen ${betroffen} Einträge`}`)}
      ${f.bisherige ? `<p class="small" id="f-folge">Die bisherigen Wiederholungen und Zeiten zählen dann ${f.je_seite ? "doppelt" : "nur noch einfach"}. Vorher legt die App eine Kopie aller Daten an. Dafür braucht sie Internet.</p>` : ""}</div>` : ""}</section>`}
    ${f.neu ? "" : `<p class="small einzug">Umbenennen und Wechsel der Trainingsart wirken sich auf alle bisherigen und zukünftigen Einträge aus.</p>`}
    <div class="spacer"></div>
    ${f.neu ? "" : loeschBereich(f, null, "fLoeschen", f.id)}
    <div class="actions quer">${f.neu ? "" : loeschLink(f, "Übung", null)}<button class="btn big primary" data-a="fSpeichern" ${fertig && darfSchreiben() ? "" : "disabled"}>${laeuft ? "Kopie wird angelegt …" : f.neu ? "Anlegen" : "Speichern"}</button></div>`;
}

/** Zahl der Einträge, für die „Einseitige Übung“ eine Rückfrage braucht; 0: keine nötig. */
function jeSeiteBetroffen(f) {
  const alt = f.neu ? null : uebungMit(f.id);
  if (!alt || !!alt.je_seite === !!f.je_seite) return 0;
  return stamm.eintraegeMitAnderemJeSeite(f.id, f.je_seite, st.bestand.eintraege).length;
}
let jeSeiteLaeuft = null; // Formular, für das gerade die Kopie entsteht. Nicht im Zustand, damit ein Neustart es nicht sperrt.

/** Was erfasst wird, als Karte mit Auswahlknöpfen. */
const messgroessenKarte = (aktion, f) => `<section class="karte"><div class="feld"><span class="lbl">Was wird erfasst?</span>${messgroessenChips(aktion, f.messgroessen)}
      ${f.neu ? "" : `<p class="small">Abwählen blendet nur aus. Gespeicherte Werte bleiben erhalten.</p>`}</div></section>`;

/** „Übung löschen“ links neben „Speichern“. Fehlt, solange die Rückfrage offen ist oder Löschen nicht geht. */
const loeschLink = (f, was, hindernis) => (hindernis || f.loeschFrage ? "" : leise("loeschFrage", "", "weg", `${was} löschen`, { warn: true, mehr: darfSchreiben() ? "" : "disabled" }));

/** Rückfrage vor dem Löschen. Steckt die Übung irgendwo drin, wird sie archiviert. Geht es nicht, steht dort warum. */
function loeschBereich(f, hindernis, aktion, uebungId) {
  if (hindernis) return `<p class="small einzug">${esc(hindernis)}</p>`;
  if (!f.loeschFrage) return "";
  const drin = uebungId && stamm.verwendungText(uebungId, st.bestand);
  const name = (f.art === "uebung" ? uebungMit(f.id)?.name : taName(f.id)) || f.name.trim();
  if (drin) return `<div class="hinweis frage"><span>„${esc(name)}“ steckt in ${drin} und wird deshalb archiviert: Sie verschwindet aus den Auswahllisten, alles Gespeicherte bleibt. Du kannst sie jederzeit wieder einblenden.</span>
    <div class="zeilen"><button class="btn danger" data-a="${aktion}">Archivieren</button><button class="btn secondary" data-a="loeschNein">Behalten</button></div></div>`;
  return `<div class="hinweis frage"><span>„${esc(name)}“ wirklich löschen? Sie wird nicht verwendet und verschwindet ganz.</span>
    <div class="zeilen"><button class="btn danger" data-a="${aktion}">Löschen</button><button class="btn secondary" data-a="loeschNein">Behalten</button></div></div>`;
}

/** Kachelwerte, die im Formular zur Wahl stehen, nach dem Stand der gewählten Messgrößen. */
function kachelWerte(f) {
  if (!f.eigenstaendig) return f.neu ? [] : stamm.startseiteWerte(f.id, st.bestand.uebungen);
  return stamm.startseiteWerte("x", [{ trainingsart_id: "x", messgroessen: f.messgroessen }]);
}
/** Gewählter Kachelwert. Nichts gewählt oder nicht mehr möglich: der erste mögliche. */
const kachelWert = (f) => { const w = kachelWerte(f); return w.includes(f.startseite_wert) ? f.startseite_wert : w[0]; };

function taFormRest(f) {
  const versteckt = f.neu ? null : stamm.versteckteUebung(st.bestand.trainingsarten.find((t) => t.id === f.id), st.bestand.uebungen);
  const eigen = f.neu ? f.eigenstaendig : !!versteckt;
  const uebungen = f.neu || eigen ? [] : st.bestand.uebungen.filter((u) => u.trainingsart_id === f.id).sort(stamm.nachName);
  const werte = kachelWerte(f), wert = kachelWert(f);
  const andere = st.bestand.trainingsarten.find((t) => t.auf_startseite && t.id !== f.id);
  const fertig = f.name.trim() && (!eigen || f.messgroessen.length);
  const hindernis = f.neu ? null : stamm.loeschHindernisTrainingsart(f.id, st.bestand);
  return `
    ${f.neu && !f.zurueck ? `<section class="karte">${schalter("taEigen", f.eigenstaendig, "Eigenständig, ohne einzelne Übungen", "wie Laufen oder Schwimmen")}</section>` : ""}
    ${!f.neu && eigen ? `<p class="small einzug">Eigenständig, ohne einzelne Übungen.</p>` : ""}
    ${uebungen.length ? `<button class="zeile" data-a="taUebungen"><span class="stack"><b>${mehrzahl(uebungen.length, "Übung", "Übungen")}</b><span class="sub">${esc(uebungen.map((u) => u.name + (u.archiviert ? " (archiviert)" : "")).join(", "))}</span></span>${geht.ansehen()}</button>` : ""}
    ${eigen ? messgroessenKarte("taMg", f) : ""}
    ${werte.length ? `<section class="karte">${schalter("taStart", f.auf_startseite, "Auf der Übersicht zeigen",
      andere ? `Geht bei genau einer Trainingsart. „${andere.name}“ verliert den Schalter.` : "Geht bei genau einer Trainingsart.")}
    ${f.auf_startseite ? `<div class="feld"><span class="lbl">Welcher Wert?</span><div class="chips">${werte.map((k) => chip("taWert", k, k === wert, stamm.STARTSEITE_NAME[k])).join("")}</div></div>` : ""}</section>` : ""}
    ${f.neu ? "" : `<p class="small einzug">Umbenennen wirkt sich auf alle bisherigen und zukünftigen Einträge aus.</p>`}
    <div class="spacer"></div>
    ${f.neu ? "" : loeschBereich(f, hindernis, "taLoeschen", versteckt?.id)}
    <div class="actions quer">${f.neu ? "" : loeschLink(f, "Trainingsart", hindernis)}<button class="btn big primary" data-a="taSpeichern" ${fertig && darfSchreiben() ? "" : "disabled"}>${f.neu ? "Anlegen" : "Speichern"}</button></div>`;
}

function vRueckfrage(f) {
  const r = f.rueckfrage;
  const ta = st.bestand.trainingsarten.find((t) => t.id === f.trainingsart_id);
  return `
  ${seitenKopf("Zweite Übung", { knopf: ["rueckfrageZurueck", "Zurück"] })}
  <section class="karte"><span>${esc(ta?.name)} bekommt eine zweite Übung. Deine bisherigen Einträge stehen dann unter der Übung „${esc(r.bisherige.name)}“.</span>
  <label class="feld"><span class="lbl">Bisherige Übung heißt künftig</span>
    <input class="textin" id="f-bisherige" data-b="nameBisherige" data-markieren value="${esc(r.nameBisherige)}" autocomplete="off"></label></section>
  <p class="small einzug">Zum Beispiel „Dauerlauf“. Danach stehen beide Übungen einzeln in der Liste und zählen zusammen in ${esc(ta?.name)}. Das lässt sich nicht rückgängig machen.</p>
  <div class="spacer"></div>
  <div class="actions">
    <button class="btn big primary" data-a="fSpeichern">„${esc(f.name.trim())}“ als zweite Übung ${f.neu ? "anlegen" : "zuordnen"}</button>
    <button class="btn big secondary" data-a="rueckfrageZurueck">Zurück</button>
  </div>`;
}

/** Veränderlicher Teil der Karte mit dem Namen. */
const formOben = () => (st.form.art === "uebung" ? uebungFormOben(st.form) : aehnlichHinweis(st.form));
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
  ${seitenKopf(titel, { knopf: ["fAbbrechen", "Abbrechen"] })}
  <section class="karte"><label class="feld"><span class="lbl">Name</span>
    <input class="textin" id="f-name" data-b="name" ${f.neu ? "" : "data-markieren"} value="${esc(f.name)}" placeholder="${platzhalter}" autocomplete="off" autocapitalize="words"></label>
    <div id="form-oben" class="form-oben">${formOben()}</div></section>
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
    ? { art: "trainingsart", neu: true, id: null, name: "", eigenstaendig: false, messgroessen: ["distanz_m", "dauer_s"], auf_startseite: false, startseite_wert: null, zurueck }
    : { art: "trainingsart", neu: false, id, name: ta.name, eigenstaendig: !!versteckt, messgroessen: versteckt ? [...versteckt.messgroessen] : [], auf_startseite: !!ta.auf_startseite, startseite_wert: ta.startseite_wert || null, zurueck: null };
  st.ansicht = "formular";
}

function schliesseFormular(reiter) {
  st.form = null;
  st.ansicht = "verwalten";
  if (reiter) st.reiter = reiter;
}

/**
 * Schreibt die Liste in einem Paket. Wartet nicht auf den Server, damit offline nichts hängt.
 * Der Bestand in der App wird sofort mitgeändert: Schnelle Tipps hintereinander (Grease the Groove)
 * bauen so immer auf dem letzten Stand auf, auch bevor die Spiegelung ihn zurückmeldet.
 */
function schreibe(liste) {
  for (const s of liste) {
    const alt = st.bestand[s.sammlung];
    const id = s.loeschen ? s.id : s.daten.id;
    st.bestand[s.sammlung] = s.loeschen ? alt.filter((d) => d.id !== id) : [...alt.filter((d) => d.id !== id), s.daten];
  }
  // Ist der Zugang weg, wirft Firestore sofort. Dann steht die Änderung schon im Bestand der App und wird nach dem Neustart wiederholt.
  let p;
  try { p = sp.schreibeZusammen(st.nutzer.uid, liste); } catch (e) { p = Promise.reject(e); }
  p.catch((e) => { if (!beiBeendet(e, [liste])) melde("Nicht gespeichert: " + sp.fehlerText(e), { dauer: 8000 }); });
}
const zeitUndId = () => ({ zeit: sp.jetzt(), neueId: sp.neueId });

/** Ein angelegtes, noch nicht gestartetes Workout wird ein neuer Eintrag: Es bekommt den neuen Wert immer. */
function jeSeiteImEntwurf(u) {
  const e = entwurf();
  if (e) merkeEntwurf(stamm.mitJeSeite(e, u.id, u.je_seite));
}

/** „Je Seite“ auch für bisherige Einträge: erst die Vollkopie, dann Übung und Einträge in einem Paket. */
async function speichereJeSeite(f, eingabe) {
  if (jeSeiteLaeuft) return;
  const uid = st.nutzer.uid;
  const nochOffen = () => st.nutzer?.uid === uid && st.form === f; // „Abbrechen“ während der Kopie: nichts ändern
  jeSeiteLaeuft = f;
  zeichne();
  try {
    if (!navigator.onLine) throw new Error("Kein Internet. Für die Kopie vorher braucht die App Netz.");
    const bestand = await sp.leseBestandVomServer(uid);
    if (!nochOffen()) return;
    await sp.legeKopieAn(uid, { konto: st.nutzer.email, schemaVersion: SCHEMA_VERSION, bestand, anlass: "vor Ändern von „je Seite“" });
    if (!nochOffen()) return;
    const plan = stamm.planeUebungAendern(f.id, eingabe, st.bestand, zeitUndId());
    schreibe(plan.schreiben);
    jeSeiteImEntwurf(plan.uebung);
    const n = plan.schreiben.filter((s) => s.sammlung === "eintraege").length;
    schliesseFormular("uebungen");
    melde(`„${plan.uebung.name}“ gespeichert, ${n} ${n === 1 ? "Eintrag" : "Einträge"} mitgeändert.`, { dauer: 6000 });
  } catch (e) {
    if (beiBeendet(e)) return;
    if (nochOffen()) melde("Nichts geändert: " + sp.fehlerText(e), { dauer: 8000 });
  } finally {
    jeSeiteLaeuft = null;
    zeichne();
  }
}

/** „Wieder einblenden“. Aus einer Auswahl oder dem Anlegen heraus ist die Übung danach gleich gewählt. */
function blendeEin(id) {
  if (!darfSchreiben()) return melde("In diesem Konto speichert die App nichts.");
  let plan;
  try { plan = stamm.planeEinblenden(id, st.bestand, zeitUndId()); } catch (e) { return melde(e.message); }
  const name = anzeigeName(plan.uebung);
  schreibe(plan.schreiben);
  const f = st.ansicht === "formular" ? st.form : null;
  if (f?.zurueck) st.form = f.zurueck;
  else if (f?.neu) {
    if (f.zumImport) {
      const passt = waehleImportUebung(id);
      return melde(`„${name}“ ist wieder eingeblendet.${passt ? "" : " " + PASST_NICHT}`, passt ? undefined : { dauer: 7000 });
    }
    if (f.zumWorkout || f.zumSchnelleintrag) { st.form = null; st.ansicht = f.zumWorkout ? "workout" : "schnell"; }
    else schliesseFormular();
  }
  if (st.ansicht === "workout") waehleWorkoutUebung(id);
  else if (st.ansicht === "schnell") waehleSchnellUebung(id);
  melde(`„${name}“ ist wieder eingeblendet.`);
}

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
    bisherige: f.bisherige ?? null, zweiteUebung: f.rueckfrage ? { nameBisherige: f.rueckfrage.nameBisherige } : null };
  if (f.bisherige && jeSeiteBetroffen(f)) return speichereJeSeite(f, eingabe);
  let plan;
  try {
    plan = f.neu ? stamm.planeNeueUebung(eingabe, st.bestand, zeitUndId()) : stamm.planeUebungAendern(f.id, eingabe, st.bestand, zeitUndId());
  } catch (e) {
    return melde(e.message, { dauer: 6000 });
  }
  schreibe(plan.schreiben);
  jeSeiteImEntwurf(plan.uebung);
  const name = plan.uebung.name;
  if (f.zumWorkout) { // aus „Übung wählen“ im Workout gekommen: dorthin zurück, neue Übung gewählt
    st.form = null;
    st.ansicht = "workout";
    waehleWorkoutUebung(plan.uebung.id);
    return melde(`„${name}“ angelegt.`);
  }
  if (f.zumImport) { // aus dem Import gekommen: dorthin zurück, neue Übung gewählt
    const passt = waehleImportUebung(plan.uebung.id);
    return melde(`„${name}“ angelegt.${passt ? "" : " " + PASST_NICHT}`, passt ? undefined : { dauer: 7000 });
  }
  if (f.zumSchnelleintrag) { // aus dem Schnelleintrag gekommen: dorthin zurück, neue Übung gewählt
    st.form = null;
    st.ansicht = "schnell";
    waehleSchnellUebung(plan.uebung.id);
    return melde(`„${name}“ angelegt.`);
  }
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
  melde(`„${(plan.uebung || plan.trainingsart).name}“ ${plan.archiviert ? "archiviert. Gespeicherte Einträge bleiben." : "gelöscht."}`);
}

function speichereTrainingsart() {
  const f = st.form;
  if (!darfSchreiben()) return melde("In diesem Konto speichert die App nichts.");
  const eingabe = { name: f.name, eigenstaendig: f.eigenstaendig, messgroessen: f.eigenstaendig ? f.messgroessen : undefined, auf_startseite: f.auf_startseite, startseite_wert: f.auf_startseite ? kachelWert(f) : undefined };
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
  const namen = { eintraege: "Einträge", uebungen: "Übungen", trainingsarten: "Trainingsarten", vorlagen: "Workouts" };
  const zeile = (name, a, b) => `<tr><td>${name}</td><td>${esc(a)}</td><td class="${a !== b ? "anders" : ""}">${esc(b)}</td></tr>`;
  return `<table class="vergleich"><thead><tr><th></th><th>Jetzt</th><th>Danach</th></tr></thead><tbody>
    ${zeile("Neuester Eintrag", tagKurz(neuesterTag(bestandJetzt)), tagKurz(neuesterTag(bestandDanach)))}
    ${["eintraege", "uebungen", "trainingsarten", "vorlagen"].map((k) => zeile(namen[k], jetzt[k], danach[k])).join("")}
  </tbody></table>`;
}

function vWiederherstellen() {
  const wh = st.wh;
  const kopf = seitenKopf("Wiederherstellen", { knopf: ["whAbbrechen", "Abbrechen"] });
  const ohneNetz = navigator.onLine ? "" : `<div class="hinweis"><b>Kein Internet</b><span>Wiederherstellen braucht Netz.</span></div>`;

  if (wh.phase === "quelle") {
    const kopien = wh.kopien === null ? `<p class="small">Kopien werden geladen …</p>`
      : wh.kopien === "fehler" ? `<div class="hinweis"><b>Kopien nicht geladen</b>
          <span>${navigator.onLine ? "" : "Kopien sind nur mit Internet sichtbar. "}Fehler: ${esc(wh.kopienFehler)}</span>
          <button class="btn secondary" data-a="whKopienLaden">Erneut laden</button></div>`
      : wh.kopien.length === 0 ? `<p class="small">Noch keine automatische Kopie vorhanden.</p>`
      : `${wh.kopien.map((k) => `<button class="zeile" data-a="whKopie" data-id="${esc(k.id)}">
          <span class="stack"><b>${esc(zeitpunktKurz(k.erstellt_am))}</b>
          <span class="sub">${esc(k.anlass || "Kopie")} · ${k.anzahl?.eintraege ?? "?"} Einträge · Schemaversion ${k.schema_version}</span></span>
          ${GEHT_WEITER}</button>`).join("")}`;
    return `${kopf}
    <p class="small einzug">Wiederherstellen ersetzt den gesamten Bestand durch den Stand aus einer Datei oder einer automatischen Kopie. Vorher siehst du eine Vorschau.</p>
    ${ohneNetz}
    <label class="btn big secondary" for="wh-datei">Aus Datei wählen</label>
    <input id="wh-datei" type="file" accept=".json,application/json" hidden>
    <section class="block-liste">${listenKopf("Automatische Kopien")}${kopien}</section>
    <div class="spacer"></div>`;
  }

  if (wh.phase === "vorschau") {
    const q = wh.quelle;
    const lage = vergleicheVersion(q.schemaVersion);
    const zuNeu = lage === "zu_neu";
    const fremd = q.konto && q.konto !== st.nutzer.email;
    return `${kopf}
    <section class="karte"><div class="eyebrow">Quelle</div><dl class="angaben">
      <dt>Art</dt><dd>${esc(q.art)}</dd>
      <dt>Stand vom</dt><dd>${esc(zeitpunktKurz(q.zeitpunkt))}</dd>
      <dt>Konto</dt><dd>${esc(q.konto || "unbekannt")}</dd>
      <dt>Schemaversion</dt><dd>${q.schemaVersion}${lage === "umstellen" ? ` (wird auf ${SCHEMA_VERSION} angehoben)` : ""}</dd>
    </dl></section>
    <section class="karte"><div class="eyebrow">Vorschau</div>${vergleichsTabelle(st.bestand, q.bestand)}</section>
    ${fremd ? `<div class="hinweis"><b>Anderes Konto</b><span>Die Sicherung stammt aus ${esc(q.konto)}. Ihre Daten kommen in dieses Konto (${esc(st.nutzer.email)}).</span></div>` : ""}
    ${zuNeu ? `<div class="hinweis"><b>Zu neu</b><span>Diese Sicherung stammt von einer neueren Fassung der App (Schemaversion ${q.schemaVersion}). Erst die App aktualisieren.</span></div>`
      : `<p class="small einzug">Ersetzt den gesamten Bestand, auch in der Cloud. Vorher legt die App automatisch eine Kopie des jetzigen Stands an („vor Wiederherstellen“). Damit lässt sich ein Fehlgriff rückgängig machen.</p>`}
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

// ---------- Läufe aus Garmin übernehmen (Datenmodell, Abschnitt 13) ----------

const laufText = (l) => ein.werteText({ distanz_m: l.distanz_m, dauer_s: l.dauer_s });
const mehrzahl = (n, eins, viele) => `${n} ${n === 1 ? eins : viele}`;

function vGarmin() {
  const gi = st.gi;
  const kopf = seitenKopf("Daten importieren", { knopf: ["giAbbrechen", "Abbrechen", `${gi.phase === "laeuft" ? "disabled" : ""}`] });
  const ohneNetz = navigator.onLine ? "" : `<div class="hinweis"><b>Kein Internet</b><span>Die Übernahme braucht Netz.</span></div>`;
  if (gi.phase === "laeuft") return `${kopf}<div class="hinweis"><b>Wird übernommen …</b><span>Erst eine Kopie des jetzigen Stands, dann die Läufe. Bitte die App offen lassen.</span></div>`;
  if (gi.phase === "fehler") return `${kopf}
    <div class="hinweis" role="alert"><b>Nicht abgeschlossen</b><span>${esc(gi.fehler)}</span><span>Du kannst es gefahrlos noch einmal versuchen, kein Lauf entsteht doppelt.</span></div>
    <div class="actions"><button class="btn big primary" data-a="giLos">Erneut versuchen</button></div>`;
  const ziele = ga.zielUebungen(st.bestand);
  const datei = (text, art) => `<label class="btn big ${art}" for="gi-datei">${text}</label><input id="gi-datei" type="file" accept=".csv,text/csv,text/plain,application/vnd.ms-excel" hidden>`;
  if (gi.phase === "datei") return `${kopf}
    <p class="small einzug">Bisher möglich: Läufe aus Garmin Connect, als CSV-Export. Nach der Auswahl siehst du eine Vorschau.</p>${datei("Datei wählen", "primary")}`;

  const { gelesen } = gi, u = ziele.find((x) => x.id === gi.uebung_id);
  const lage = u ? ga.lageDerLaeufe(gelesen.laeufe, u, st.bestand) : [];
  const da = lage.filter((l) => l.lage === "da").length, selbst = lage.filter((l) => l.lage === "selbst");
  const plan = lage.filter((l) => l.lage === "neu" || gi.trotzdem.includes(l.id));
  const km = ein.distanzText(plan.reduce((s, l) => s + l.distanz_m, 0)) || "0 km";
  const zeile = (name, n) => (n ? `<dt>${name}</dt><dd>${n}</dd>` : "");
  return `${kopf}
  <section class="karte"><div class="feld"><span class="lbl">Eintragen unter</span><div class="chips">${ziele.map((x) => chip("giUebung", x.id, x.id === gi.uebung_id, esc(anzeigeName(x)))).join("")}</div>
    </div>${leise("giNeu", "", "plus", "Neue Übung anlegen", { mehr: darfSchreiben() ? "" : "disabled" })}</section>
  ${u ? `<section class="karte"><div class="eyebrow">Vorschau</div><dl class="angaben">
    <dt>Werden übernommen</dt><dd><b>${mehrzahl(plan.length, "Lauf", "Läufe")}</b></dd>
    ${plan.length ? `<dt>Strecke</dt><dd>${esc(km)}</dd><dt>Zeitraum</dt><dd>${esc(tagKurz(plan.at(-1).datum))} bis ${esc(tagKurz(plan[0].datum))}</dd>` : ""}
    ${zeile("Schon übernommen", da)}${zeile("Kürzer als 1 km, bleiben weg", gelesen.zuKurz)}${zeile("Keine Läufe, bleiben weg", gelesen.andere)}${zeile("Nicht lesbar", gelesen.unlesbar)}
  </dl>${plan.length ? `<details class="alle"><summary>Alle Läufe ansehen</summary><ul>${plan.map((l) => `<li><span>${esc(tagKurz(l.datum))}</span><span>${esc(laufText(l))}</span></li>`).join("")}</ul></details>` : ""}</section>
  ${selbst.length ? `<section class="block-liste">${listenKopf("An diesen Tagen steht schon ein eigener Eintrag")}${selbst.map((l) => { const an = gi.trotzdem.includes(l.id); return `<button class="zeile" data-a="giTrotzdem" data-id="${esc(l.id)}">
    <span class="stack"><b>${esc(laufText(l))}</b><span class="sub">${esc(tagKurz(l.datum))} · ${an ? "wird übernommen" : "bleibt weg"}</span></span><span class="go">${an ? "Weglassen" : "Trotzdem übernehmen"}</span></button>`; }).join("")}</section>` : ""}
  ${plan.length ? `<p class="small einzug">Vorher legt die App eine Kopie an. Sie steht danach unter „Wiederherstellen“.</p>` : ""}` : `<p class="small einzug">Wähle, unter welcher Übung die Läufe stehen sollen.</p>`}
  ${ohneNetz}
  <div class="spacer"></div>
  <div class="actions">${plan.length ? `<button class="btn big primary" data-a="giLos" ${navigator.onLine && darfSchreiben() ? "" : "disabled"}>${mehrzahl(plan.length, "Lauf", "Läufe")} übernehmen</button>` : ""}${datei("Andere Datei wählen", "secondary")}</div>`;
}

async function beiGarminDatei(ev) {
  const datei = ev.target.files && ev.target.files[0];
  if (!datei) return;
  try {
    dateiLesen = datei.text();
    const gelesen = ga.liesGarmin(await dateiLesen);
    if (!st.gi) return; // inzwischen abgebrochen
    const ziele = ga.zielUebungen(st.bestand);
    // Vorauswahl nur, wenn sie eindeutig ist. Sonst wählt Micha.
    const laufen = ziele.filter((x) => stamm.vergleichsName(anzeigeName(x)) === "laufen");
    const vor = laufen.length === 1 ? laufen[0] : ziele.length === 1 ? ziele[0] : null;
    st.gi = { ...st.gi, phase: "vorschau", gelesen, uebung_id: st.gi.uebung_id || vor?.id || null, trotzdem: [] };
  } catch (e) {
    melde(e.message, { dauer: 7000 });
  } finally {
    dateiLesen = null;
  }
  zeichne();
}

/** Aus „Neue Übung anlegen“ zurück zur Vorschau, die Übung ist gewählt. Ohne Distanz und Dauer kann sie keinen Lauf aufnehmen. */
function waehleImportUebung(id) {
  st.form = null;
  st.ansicht = "garmin";
  const passt = ga.zielUebungen(st.bestand).some((x) => x.id === id);
  if (passt) { st.gi.uebung_id = id; st.gi.trotzdem = []; }
  return passt;
}
const PASST_NICHT = "Für Läufe braucht sie Distanz und Dauer und darf keine einseitige Übung sein.";

/** Kopie anlegen, dann die Läufe schreiben. Geplant wird nach dem Stand auf dem Server, damit nichts doppelt entsteht. */
async function uebernehmeLaeufe() {
  const gi = st.gi, uid = st.nutzer.uid, konto = st.nutzer.email;
  if (!darfSchreiben()) return melde("In diesem Konto speichert die App nichts.");
  gi.phase = "laeuft";
  zeichne();
  try {
    if (!navigator.onLine) throw new Error("Kein Internet. Die Übernahme braucht Netz.");
    if (offenInsgesamt()) throw new Error("Es gibt noch ungesicherte Änderungen. Bitte kurz warten und noch einmal versuchen.");
    const bestand = await sp.leseBestandVomServer(uid);
    const u = ga.zielUebungen(bestand).find((x) => x.id === gi.uebung_id);
    if (!u) throw new Error("Die gewählte Übung gibt es nicht mehr.");
    const neue = ga.planeUebernahme(gi.gelesen.laeufe, u, bestand, gi.trotzdem, zeitUndId());
    if (neue.length) {
      if (!gi.kopieAngelegt) {
        await sp.legeKopieAn(uid, { konto, schemaVersion: SCHEMA_VERSION, bestand, anlass: "vor Übernahme aus Garmin" });
        gi.kopieAngelegt = true; // bei „Erneut versuchen“ keine zweite Kopie
      }
      await sp.fuehreAus(uid, Object.fromEntries(SAMMLUNGEN.map((s) => [s, { schreiben: s === "eintraege" ? neue : [], loeschen: [] }])));
    }
    st.gi = null;
    st.ansicht = "verlauf";
    st.verlaufY = 0;
    zeichne();
    window.scrollTo(0, 0);
    melde(neue.length ? `${mehrzahl(neue.length, "Lauf", "Läufe")} übernommen.` : "Alle Läufe waren schon übernommen.", { dauer: 6000 });
  } catch (e) {
    if (beiBeendet(e)) return;
    gi.phase = "fehler";
    gi.fehler = sp.fehlerText(e);
    zeichne();
  }
}

function zeichne() {
  const app = $("app");
  if (st.nutzer === undefined) { app.innerHTML = `<p class="small">Lädt …</p>`; return; }
  if (st.nutzer === null) {
    if (!$("anmeldeformular")) {
      document.body.classList.remove("mitleiste");
      app.innerHTML = vAnmeldung();
      $("anmeldeformular").onsubmit = beiAnmelden;
    }
    return;
  }
  if (st.ansicht === "schnell" && !st.schnell) st.ansicht = "heute";
  if (st.ansicht === "bearbeiten" && !st.bearb) st.ansicht = "heute";
  if (st.ansicht === "garmin" && !st.gi) st.ansicht = "heute";
  if (st.ansicht === "uebung" && !st.ue) st.ansicht = "auswertung";
  if (st.ansicht === "auswertung" && !st.ausw) st.ansicht = "heute";
  if (st.ansicht === "workout" && !st.workout) st.workout = neuerWorkoutZustand();
  // Das laufende Workout ist weg (verworfen, oder auf einem anderen Weg gelöscht): zurück zur Startseite.
  if (st.ansicht === "workout" && imEntwurf() && !entwurf()) { st.ansicht = "start"; st.workout = null; }
  if (st.ansicht === "workout" && !imEntwurf() && !imKorrektur() && !inVorlage() && st.geladen.has("eintraege") && !laufendes()) { st.ansicht = "heute"; st.workout = null; }
  // Läuft schon ein Workout (z. B. auf einem anderen Gerät gestartet), wird hier nichts mehr angelegt.
  if (st.ansicht === "workout" && imEntwurf() && st.geladen.has("eintraege") && laufendes()) st.workout = neuerWorkoutZustand();
  if ((st.ansicht === "start" || st.ansicht === "meine") && st.geladen.has("eintraege") && laufendes()) { st.ansicht = "workout"; st.workout ||= neuerWorkoutZustand(); }
  // Nach dem Abschluss steht noch eine Antwort aus: „Als Vorlage speichern?“ kommt vor der Startseite.
  if (st.ansicht === "heute" && offeneVFrage()) st.ansicht = "vorlagenfrage";
  if (st.ansicht === "vorlagenfrage" && !offeneVFrage()) st.ansicht = "heute";
  const ansichten = { heute: vHeute, vorlagenfrage: vVorlagenFrage, verwalten: vVerwalten, wiederherstellen: vWiederherstellen, formular: vFormular, schnell: vSchnell, bearbeiten: vBearbeiten, verlauf: vVerlauf, auswertung: vAuswertung, uebung: vUebung, garmin: vGarmin, start: vStart, meine: vMeine, workout: vWorkout };
  const mitLeiste = BEREICHE.some(([a]) => a === st.ansicht);
  app.innerHTML = ansichten[st.ansicht]() + (mitLeiste ? vLeiste() : "");
  document.body.classList.toggle("mitleiste", mitLeiste);
  const datei = $("wh-datei");
  if (datei) datei.onchange = beiDateiGewaehlt;
  const garminDatei = $("gi-datei");
  if (garminDatei) garminDatei.onchange = beiGarminDatei;
  if (st.fokus) { const el = $(st.fokus); st.fokus = null; if (el) el.focus(); }
}

/** Erneuert im offenen Formular nur die Teile unter dem Namensfeld. Gibt false zurück, wenn das nicht geht. */
function zeichneFormRest() {
  const rest = $("form-rest");
  if (st.ansicht !== "formular" || !st.form || st.form.rueckfrage || !rest) return false;
  $("form-oben").innerHTML = formOben();
  rest.innerHTML = formRest();
  return true;
}

/**
 * Neu zeichnen aus Anlässen, die nicht vom Antippen kommen (Spiegelung, Netz, Rückkehr in die App).
 * In einem offenen Formular bleiben die Eingabefelder stehen, damit die Tastatur nicht zugeht.
 */
function zeichneHintergrund() {
  if (st.ansicht === "formular") { zeichneFormRest(); return; }
  // Wird gerade in ein Feld getippt (Schnelleintrag, Bearbeiten, „+ …“), bleibt alles stehen.
  // Die Werte liegen ohnehin im Zustand; beim nächsten Antippen eines Knopfs wird neu gezeichnet.
  const fokus = document.activeElement;
  if (fokus && fokus !== document.body && $("app").contains(fokus) && fokus.matches("input, textarea, select")) return;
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
    if (beiBeendet(e)) return;
    st.wh.kopien = "fehler";
    st.wh.kopienFehler = sp.fehlerText(e);
  }
  zeichne();
}

async function beiDateiGewaehlt(ev) {
  const datei = ev.target.files && ev.target.files[0];
  if (!datei) return;
  try {
    dateiLesen = datei.text();
    const q = liesSicherung(await dateiLesen);
    st.wh.quelle = { ...q, art: "Datei " + datei.name };
    st.wh.phase = "vorschau";
  } catch (e) {
    melde(e.message, { dauer: 6000 });
  } finally {
    dateiLesen = null;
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
    if (beiBeendet(e)) return;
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
    if (beiBeendet(e)) return;
    wh.phase = "fehler";
    wh.fehler = sp.fehlerText(e);
    zeichne();
  }
}

const aktionen = {
  ...workoutAktionen,
  heute: () => { st.ansicht = "heute"; st.abmeldenFragen = false; },
  verwalten: () => { st.ansicht = "verwalten"; st.uf = { suche: "", ta: "", archiv: false }; },
  auswertung: () => { st.ausw = { art: "monat", monat: heute().slice(0, 7), auf: st.ausw?.auf || [], wahl: null }; st.ansicht = "auswertung"; window.scrollTo(0, 0); },
  uebungOeffnen: (el) => { st.ue = { id: el.dataset.id, y: 0, auswY: window.scrollY }; st.ansicht = "uebung"; },
  uebungZurueck: () => {
    if (!st.ue.alle) { st.ansicht = "auswertung"; return; }
    st.ue.alle = false;
    zeichne();
    window.scrollTo(0, st.ue.obenY || 0);
    return true;
  },
  ueAlle: () => { st.ue.obenY = window.scrollY; st.ue.alle = true; zeichne(); window.scrollTo(0, 0); return true; },
  ueZeitraum: (el) => { Object.assign(st.ue, { art: el.dataset.v, zurueck: 0, wahl: null }); },
  ueBlaettern: (el) => { Object.assign(st.ue, { zurueck: Math.max(0, (st.ue.zurueck || 0) + Number(el.dataset.v)), wahl: null }); },
  ueWahl: (el) => { const i = Number(el.dataset.v); st.ue.wahl = st.ue.wahl === i ? null : i; },
  auswArt: (el) => { st.ausw.art = el.dataset.v; st.ausw.wahl = null; },
  auswBlaettern: (el) => { if (el.dataset.v) { st.ausw.monat = el.dataset.v; st.ausw.wahl = null; } },
  auswWahl: (el) => { const i = Number(el.dataset.v); st.ausw.wahl = st.ausw.wahl === i ? null : i; },
  auswGruppe: (el) => { const l = st.ausw.auf || [], id = el.dataset.id; st.ausw.auf = l.includes(id) ? l.filter((x) => x !== id) : [...l, id]; },
  schemaErneut: () => { pruefeSchema(); },
  export: exportiere,
  abmeldenFrage: () => { st.abmeldenFragen = true; },
  abmeldenNein: () => { st.abmeldenFragen = false; },
  abmeldenJa: async () => {
    if (offenInsgesamt()) { st.abmeldenFragen = false; return melde("Erst abmelden, wenn alles gesichert ist."); }
    await sp.abmelden();
    melde("Abgemeldet.");
  },
  giStart: () => { st.gi = { phase: "datei", gelesen: null, uebung_id: null, trotzdem: [], fehler: "", kopieAngelegt: false }; st.ansicht = "garmin"; },
  giAbbrechen: () => { st.gi = null; st.ansicht = "verwalten"; },
  giUebung: (el) => { st.gi.uebung_id = el.dataset.v; st.gi.trotzdem = []; },
  giNeu: () => { // Distanz und Dauer sind vorgewählt. Die Trainingsart nicht: Die zuletzt benutzte wäre hier meist falsch.
    oeffneUebung(null);
    Object.assign(st.form, { trainingsart_id: null, messgroessen: ["distanz_m", "dauer_s"], zumImport: true });
  },
  giTrotzdem: (el) => { const l = st.gi.trotzdem, id = el.dataset.id; st.gi.trotzdem = l.includes(id) ? l.filter((x) => x !== id) : [...l, id]; },
  giLos: () => { uebernehmeLaeufe(); return true; },
  whStart: () => { st.wh = { phase: "quelle", kopien: null, quelle: null, kopieAngelegt: false }; st.ansicht = "wiederherstellen"; ladeKopien(); },
  whAbbrechen: () => { st.wh = null; st.ansicht = "verwalten"; },
  whZurueck: () => { st.wh.phase = "quelle"; st.wh.quelle = null; },
  whKopie: (el) => { waehleKopie(el.dataset.id); },
  whKopienLaden: () => { ladeKopien(); },
  whLos: () => { stelleWiederHer(); },
  reiter: (el) => { st.reiter = el.dataset.v; st.abmeldenFragen = false; },
  vorlageNeu: () => oeffneVorlage(null),
  vorlageBearbeiten: (el) => oeffneVorlage(el.dataset.id),
  uArchiv: () => { st.uf.archiv = !st.uf.archiv; },
  uebungNeu: () => oeffneUebung(null),
  uebungBearbeiten: (el) => oeffneUebung(el.dataset.id),
  taNeu: () => oeffneTrainingsart(null),
  taBearbeiten: (el) => oeffneTrainingsart(el.dataset.id),
  fAbbrechen: () => {
    if (st.form.zurueck) { st.form = st.form.zurueck; return; }
    if (st.form.zumSchnelleintrag) { st.form = null; st.ansicht = "schnell"; return; }
    if (st.form.zumWorkout) { st.form = null; st.ansicht = "workout"; return; }
    if (st.form.zumImport) { st.form = null; st.ansicht = "garmin"; return; }
    schliesseFormular();
  },
  // Schnelleintrag
  schnellOeffnen: () => oeffneSchnelleintrag(),
  schnellAbbrechen: () => { st.schnell = null; zurueck(); },
  qLoeschFrage: () => { st.schnell.loeschFrage = true; },
  qLoeschNein: () => { st.schnell.loeschFrage = false; },
  qLoeschen: loescheSchnell,
  qWahl: (el) => waehleSchnellUebung(el.dataset.v || el.dataset.id),
  qNeu: () => {
    const name = st.schnell.suche.trim();
    oeffneUebung(null);
    st.form.name = name;
    st.form.zumSchnelleintrag = true;
  },
  qTag: (el) => { st.schnell.tag = el.dataset.v; if (el.dataset.v === "anders" && !st.schnell.datum) st.schnell.datum = gestern(); },
  qGtg: () => {
    const s = st.schnell;
    s.gtg = !s.gtg;
    if (!s.getippt) { s.felder = felderFuer(s.uebung_id, s.gtg ? "gtg" : "schnelleintrag"); s.eigene = {}; }
  },
  qNotiz: () => { st.schnell.notizOffen = true; st.fokus = "q-notiz"; },
  schnellSpeichern: speichereSchnell,
  // Grease the Groove
  gtgPlus: (el) => {
    const k = gtgKnopfFuer(el.dataset.id);
    if (!k) return melde(GTG_ZU_ENDE);
    gtgSatz(el.dataset.id, k.wiederholungen, k.gewicht_kg);
    return true; // gtgSatz hat schon gezeichnet
  },
  gtgAndere: (el) => {
    st.gtgAndere = { uebung_id: el.dataset.id, wert: String(gtgKnopfFuer(el.dataset.id)?.wiederholungen ?? "") };
    st.fokus = "gtg-zahl";
  },
  gtgZahlAbbrechen: () => { st.gtgAndere = null; },
  gtgZahlSpeichern: () => {
    const n = ein.liesZahl(st.gtgAndere.wert), id = st.gtgAndere.uebung_id;
    if (!(Number.isInteger(n) && n > 0)) { melde("Bitte eine ganze Zahl über 0 eingeben."); return true; }
    gtgSatz(id, n, gtgKnopfFuer(id)?.gewicht_kg ?? null);
    return true;
  },
  gtgUebungDazu: () => { st.gtgAndere = null; oeffneGtgUebung(); },
  gtgBeenden: () => { gtgBeenden(); return true; },
  gtgBearbeiten: () => {
    const e = ein.gtgEintragAm(st.bestand.eintraege, heute());
    if (!e) return melde("Heute ist noch kein Satz gespeichert.");
    st.gtgAndere = null;
    st.herkunft = "heute";
    oeffneBearbeiten(e);
  },
  // Bearbeiten
  bAbbrechen: () => { st.bearb = null; zurueck(); },
  bTag: (el) => { st.bearb.tagWahl = el.dataset.v; },
  bNotizAuf: () => { st.bearb.notizOffen = true; st.fokus = "b-notiz"; },
  // Verlauf
  verlauf: () => { st.ansicht = "verlauf"; st.verlaufY = 0; },
  eintragOeffnen: (el) => oeffneEintrag(el.dataset.id),
  bHaken: (el) => {
    const z = findeZeile(el.dataset.id);
    if (z) z.d.abgehakt_am = z.d.abgehakt_am ? null : ein.hakenZeit(st.bearb.entwurf.datum);
  },
  bMenue: (el) => { st.bearb.menue = st.bearb.menue === el.dataset.id ? null : el.dataset.id; },
  bAufw: (el) => { const z = findeZeile(el.dataset.id); if (z) z.d.aufwaermsatz = !z.d.aufwaermsatz; st.bearb.menue = null; },
  bSatzLoeschen: (el) => {
    const z = findeZeile(el.dataset.id);
    if (z) { z.x.durchgaenge.splice(z.i, 1); delete st.bearb.felder[el.dataset.id]; }
    st.bearb.menue = null;
  },
  bPlusSatz: (el) => {
    // Neue Zeile, offen, vorbefüllt mit den Werten der letzten Zeile dieser Übung (Datenmodell, Abschnitt 9).
    for (const bl of st.bearb.entwurf.bloecke) for (const x of bl.uebungen) {
      if (x.id !== el.dataset.id) continue;
      const vorher = x.durchgaenge[x.durchgaenge.length - 1];
      const d = { id: sp.neueId(), werte: {}, aufwaermsatz: false, abgehakt_am: null };
      x.durchgaenge.push(d);
      st.bearb.felder[d.id] = vorher ? { ...st.bearb.felder[vorher.id] } : ein.felderAusWerten({});
    }
  },
  bLoeschFrage: () => { st.bearb.loeschFrage = true; },
  bLoeschNein: () => { st.bearb.loeschFrage = false; },
  bLoeschen: loescheBearbeitet,
  bSpeichern: speichereBearbeiten,
  loeschFrage: () => { st.form.loeschFrage = true; },
  loeschNein: () => { st.form.loeschFrage = false; },
  fLoeschen: () => loescheMit(stamm.planeUebungLoeschen, "uebungen"),
  taLoeschen: () => loescheMit(stamm.planeTrainingsartLoeschen, "trainingsarten"),
  fMg: (el) => { umschalten(st.form.messgroessen, el.dataset.v); },
  fJeSeite: () => { st.form.je_seite = !st.form.je_seite; st.form.bisherige = null; },
  fBisherige: (el) => { st.form.bisherige = el.dataset.v === "ja"; },
  einblenden: (el) => blendeEin(el.dataset.id),
  fSpeichern: speichereUebung,
  rueckfrageZurueck: () => { st.form.rueckfrage = null; },
  taEigen: () => { st.form.eigenstaendig = !st.form.eigenstaendig; },
  taMg: (el) => { umschalten(st.form.messgroessen, el.dataset.v); },
  taStart: () => { st.form.auf_startseite = !st.form.auf_startseite; },
  taUebungen: () => { // zur Übungsliste dieser Trainingsart
    const f = st.form, ta = st.bestand.trainingsarten.find((t) => t.id === f.id);
    if (f.name.trim() !== ta?.name || f.auf_startseite !== !!ta.auf_startseite || (f.auf_startseite && kachelWert(f) !== (ta.startseite_wert || "distanz_m")))
      return melde("Bitte zuerst speichern oder abbrechen, sonst geht deine Änderung verloren.", { dauer: 5000 });
    st.uf = { suche: "", ta: f.id, archiv: false };
    schliesseFormular("uebungen");
  },
  taWert: (el) => { st.form.startseite_wert = el.dataset.v; },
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
  // Getippte Werte im Workout zuerst übernehmen, damit jeder Knopf (Haken, + Satz …) auf dem getippten Stand arbeitet.
  uebernehmeGetipptes();
  const formVorher = st.form, rueckfrageVorher = st.form?.rueckfrage, ansichtVorher = st.ansicht, schrittVorher = st.workout?.schritt;
  const hinweiseVorher = new Set([...document.querySelectorAll(".hinweis")].map((x) => x.textContent));
  const endeVorher = !!document.querySelector(".bar.ende");
  const r = f(el);
  if (r instanceof Promise || r === true) return;
  // Knöpfe im selben Formular: nur den unteren Teil erneuern, das Namensfeld (und die Tastatur) bleibt.
  if (st.form && st.form === formVorher && st.form.rueckfrage === rueckfrageVorher && zeichneFormRest()) {
    if (el.dataset.a === "loeschFrage") document.querySelector(".hinweis.frage")?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    if (el.dataset.a === "fBisherige") $("f-folge")?.scrollIntoView({ block: "nearest", behavior: "smooth" }); // nicht hinter „Speichern“
    return;
  }
  zeichne();
  const springe = st.ansicht === "workout" && st.workout?.springe;
  // Zurück in die Verlaufsliste: an dieselbe Stelle wie vorher. Sonst beim Wechsel der Ansicht nach oben.
  if (st.ansicht === "verlauf" && ansichtVorher !== "verlauf") window.scrollTo(0, st.verlaufY || 0);
  else if (st.ansicht === "uebung" && ansichtVorher !== "uebung") window.scrollTo(0, st.ue.y || 0);
  else if (st.ansicht === "auswertung" && ansichtVorher === "uebung") window.scrollTo(0, st.ue.auswY || 0);
  else if (!endeVorher && document.querySelector(".bar.ende")) window.scrollTo(0, 0); // „Training beenden“: die Dauer oben zuerst
  else if (springe) { st.workout.springe = null; document.getElementById("blk-" + springe)?.scrollIntoView({ block: "center" }); }
  else if (st.ansicht === "workout" && ansichtVorher === "workout" && schrittVorher && !st.workout?.schritt) window.scrollTo(0, st.workout?.y || 0);
  else if (st.form !== formVorher || st.form?.rueckfrage !== rueckfrageVorher || st.ansicht !== ansichtVorher || st.workout?.schritt !== schrittVorher) window.scrollTo(0, 0);
  else {
    // Eine neue Rückfrage (z. B. „Workout verwerfen?“) ganz ins Bild holen, samt ihren Knöpfen (Micha, 21.12.2026).
    const neu = [...document.querySelectorAll(".hinweis")].find((x) => !hinweiseVorher.has(x.textContent));
    if (neu) neu.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }
});

// Eingaben in Formularfeldern: Wert merken, abhängige Teile erneuern, das Feld selbst nicht neu zeichnen.
document.addEventListener("input", (ev) => {
  const el = ev.target.closest("[data-b]");
  if (!el) return;
  const b = el.dataset.b;
  if (st.schnell && st.ansicht === "schnell" && b.startsWith("q")) {
    const s = st.schnell;
    if (b === "qWert") {
      const k = el.dataset.k;
      if (k === "dauer_s") { s.felder.dauer_ziffern = ein.nurZiffern(el.value); el.value = ein.ziffernAnzeige(s.felder.dauer_ziffern); }
      else s.felder[EINGABE[k].feld] = el.value;
      s.getippt = true;
      (s.eigene ||= {})[k] = true; // vorbefüllt ist grau, getippt dunkel
      el.closest("label")?.classList.add("da");
    }
    if (b === "qSuche") { s.suche = el.value; $("q-treffer").innerHTML = schnellTreffer(); }
    if (b === "qDatum") s.datum = el.value;
    if (b === "qNotiz") s.notiz = el.value;
    aktualisiereSchnell();
    return;
  }
  if (b === "uSuche") { st.uf.suche = el.value; $("u-liste").innerHTML = uebungsListe(); return; }
  if (b === "vfName") { const f = vFrage(); if (f) merkeVFrage({ ...f, name: el.value }); return; }
  if (st.bearb && b === "bWert") {
    const f = st.bearb.felder[el.dataset.id] ||= ein.felderAusWerten({});
    const k = el.dataset.k;
    if (k === "dauer_s") { f.dauer_ziffern = ein.nurZiffern(el.value); el.value = ein.ziffernAnzeige(f.dauer_ziffern); }
    else f[EINGABE[k].feld] = el.value;
    aktualisiereBearbeiten();
    return;
  }
  if (st.workout && st.ansicht === "workout") {
    const w = st.workout;
    if (b === "wWert") {
      const id = el.dataset.id, k = el.dataset.k;
      if (!w.felder[id]) { const e = aktuelles(), z = e && wo.findeZeile(e, id); w.felder[id] = ein.felderAusWerten(z?.d.werte || {}); }
      const f = w.felder[id];
      if (k === "dauer_s") { f.dauer_ziffern = ein.nurZiffern(el.value); el.value = ein.ziffernAnzeige(f.dauer_ziffern); }
      else f[EINGABE[k].feld] = el.value;
      planeUebernahme();
      return;
    }
    if (b === "wRahmen" && w.schritt?.felder) {
      const k = el.dataset.k, z = ein.nurZiffern(el.value);
      w.schritt.felder[k] = z;
      merkeGetippt(el, k);
      el.value = RAHMEN_ZEIT(k) ? ein.ziffernAnzeige(z) : z;
      return;
    }
    if (b === "wStufen" && w.schritt) { el.value = w.schritt.stufen[el.dataset.i] = ein.nurZiffern(el.value); merkeGetippt(el, "stufe" + el.dataset.i); return; }
    if (b === "wErg") {
      const f = w.erg?.[el.dataset.id], z = ein.nurZiffern(el.value);
      if (!f) return;
      f[el.dataset.k] = z;
      (f.getippt ||= {})[el.dataset.k] = true;
      el.closest(".grossfeld")?.classList.add("da");
      el.value = el.dataset.k === "zeit" ? ein.ziffernAnzeige(z) : z;
      return;
    }
    if (b === "wErgTeil") {
      const f = w.erg?.[el.dataset.id], k = el.dataset.k;
      if (!f) return;
      const t = (f.teil[el.dataset.x] ||= ein.felderAusWerten({}));
      if (k === "dauer_s") { t.dauer_ziffern = ein.nurZiffern(el.value); el.value = ein.ziffernAnzeige(t.dauer_ziffern); }
      else t[EINGABE[k].feld] = el.value;
      return;
    }
    if (b === "wText") { w.texte[el.dataset.k] = el.value; planeUebernahme(); return; }
    if (b === "wEName" && imEntwurf()) { const ew = entwurf(); if (ew) merkeEntwurf({ ...ew, name: el.value }); return; }
    if (w.vorl && b === "wVName") { w.vorl.name = el.value; return; }
    if (w.korr && b === "wKDauer") { const z = ein.nurZiffern(el.value); w.korr.dauer_ziffern = z; el.value = ein.ziffernAnzeige(z); return; }
    if (w.korr && b === "wKBlockdauer") { const z = ein.nurZiffern(el.value); w.korr.blockdauer[el.dataset.id] = z; el.value = ein.ziffernAnzeige(z); return; }
    if (w.korr && b === "wKDatum") { w.korr.datum = el.value; return; }
    if (w.korr && b === "wKName") { w.korr.name = el.value; return; }
    if (w.korr && b === "wKNotiz") { w.korr.notiz = el.value; return; }
    if (w.abschluss && b === "wAbDauer") { const z = ein.nurZiffern(el.value).slice(0, 6); w.abschluss.dauer_ziffern = z; el.value = ein.ziffernAnzeige(z); return; }
    if (w.abschluss && b === "wAbName") { w.abschluss.name = el.value; return; }
    if (w.abschluss && b === "wAbNotiz") { w.abschluss.notiz = el.value; return; }
    if (b === "wSuche" && w.schritt) { w.schritt.suche = el.value; $("w-treffer").innerHTML = wTreffer(); return; }
    if (b === "wPlan" && w.schritt?.felder) {
      const k = el.dataset.k, f = w.schritt.felder;
      merkeGetippt(el, k);
      if (k === "dauer_s") { f.dauer_ziffern = ein.nurZiffern(el.value); el.value = ein.ziffernAnzeige(f.dauer_ziffern); }
      else f[EINGABE[k].feld] = el.value;
      return;
    }
  }
  if (st.bearb && b === "bDatum") { st.bearb.datum = el.value; aktualisiereBearbeiten(); return; }
  if (st.bearb && b === "bNotiz") { st.bearb.entwurf.notiz = el.value; return; }
  if (st.gtgAndere && b === "gtgZahl") { st.gtgAndere.wert = el.value; return; }
  if (!st.form) return;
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
  if (el.dataset?.b === "uFilter") { st.uf.ta = el.value; $("u-liste").innerHTML = uebungsListe(); return; }
  if (!st.form || el.dataset?.b !== "trainingsart") return;
  if (el.value === "__neu") { oeffneTrainingsart(null, st.form); zeichne(); window.scrollTo(0, 0); return; }
  st.form.trainingsart_id = el.value;
  zeichneFormRest();
});

// Verlässt man ein Feld im Workout, gleich übernehmen (gebündelt: ein Schreibvorgang je Feld statt je Taste).
document.addEventListener("focusout", (ev) => {
  const b = ev.target?.dataset?.b;
  if (b === "wWert" || b === "wText") uebernehmeGetipptes();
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
  st.herkunft = "heute";
  st.verlaufY = 0;
  st.reiter = "uebungen";
  st.form = null;
  st.gi = null;
  st.wh = null;
  st.schnell = null;
  st.bearb = null;
  st.gtgAndere = null;
  st.workout = null;
  st.abmeldenFragen = false;
  if (u) {
    if (wiederaufnahme) setzeZustandFort(u);
    try { starteSpiegelung(); } catch (e) { if (!beiBeendet(e)) throw e; }
    pruefeSchema();
  } else {
    wiederaufnahme = null;
  }
  zeichne();
});

window.addEventListener("online", () => {
  if (st.nutzer && ["wartet_netz", "fehler"].includes(st.schema.status)) pruefeSchema();
  zeichneHintergrund();
});
window.addEventListener("offline", () => zeichneHintergrund());
document.addEventListener("visibilitychange", () => {
  // In den Hintergrund: Getipptes sofort sichern, bevor Firestore seinen Zugang stilllegt (siehe js/neustart.js).
  if (document.hidden && st.nutzer) { uebernehmeGetipptes(); return; }
  if (document.hidden || !st.nutzer) return;
  pruefeZugang();
  zeichneHintergrund();
});
window.addEventListener("pageshow", () => pruefeZugang());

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
