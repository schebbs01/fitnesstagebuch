// Oberfläche des Fitness-Tagebuchs. Etappe A: Anmeldung, Spiegelung, Sicherung (Teilschritt 1),
// Trainingsarten und Übungen (Teilschritt 2), Schnelleintrag und Grease the Groove (Teilschritt 3),
// Startseite mit „Zuletzt“ und Verlaufsliste mit Bearbeiten und Löschen (Teilschritt 4).
import * as sp from "./speicher.js";
import { SCHEMA_VERSION, vergleicheVersion, hebeAn } from "./schema.js";
import { SAMMLUNGEN, leererBestand, baueSicherung, exportDateiname, liesSicherung, zaehle, planeErsetzen, neuesterTag } from "./sicherung.js";
import { sicherungsStand, datumLang, zeitpunktKurz, kalendertag } from "./anzeige.js";
import { APP_VERSION, NUR_KONTO, kontoErlaubt } from "./version.js";
import * as stamm from "./stamm.js";
import * as ein from "./eintrag.js";
import * as verlauf from "./verlauf.js";
import * as neu from "./neustart.js";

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
  ansicht: "heute",           // heute | verwalten | wiederherstellen | formular | schnell | bearbeiten | verlauf
  herkunft: "heute",          // wohin Schnelleintrag und Bearbeiten zurückkehren: heute | verlauf
  verlaufY: 0,                // Scrollstand der Verlaufsliste, damit man nach dem Bearbeiten an derselben Stelle landet
  reiter: "uebungen",         // Verwalten: uebungen | trainingsarten | sicherung
  form: null,                 // offenes Formular für Übung oder Trainingsart (siehe „Formulare“)
  dauerhaft: true,
  abmeldenFragen: false,
  wh: null,                   // Wiederherstellen: { phase, kopien, quelle, fehler, kopieAngelegt }
  schnell: null,              // offener Schnelleintrag (siehe „Schnelleintrag“)
  bearb: null,                // Bearbeiten-Ansicht: { entwurf, felder, menue, loeschFrage }
  gtgAndere: null,            // Feld „Andere Zahl“ auf der Karte: { wert }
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
    ansicht: st.ansicht, herkunft: st.herkunft, verlaufY: st.ansicht === "verlauf" ? window.scrollY : st.verlaufY, reiter: st.reiter,
    form: st.form, wh: st.wh, schnell: st.schnell, bearb: st.bearb, gtgAndere: st.gtgAndere,
    kopieVorUmstellung, nachholen,
  };
}

/**
 * Der Zugang ist weg: Zustand beiseitelegen und die Seite neu laden. `nachholen`: Schreibvorgänge,
 * die schon im Bestand der App stehen, aber nicht bei Firestore ankamen. Sie werden nach dem Start wiederholt.
 */
async function starteNeu(nachholen = []) {
  if (neustartLaeuft) return;
  neustartLaeuft = true;
  if (dateiLesen) await dateiLesen.catch(() => {});
  if (!neu.darfNeuStarten(ss.get(NEUSTART_ZEIT), Date.now())) {
    neustartLaeuft = false;
    melde(neu.NEUSTART_GESPERRT_MELDUNG, { dauer: 0 });
    return;
  }
  const uid = st.nutzer?.uid;
  if (uid) {
    const zustand = zustandZumMerken(nachholen);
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
  for (const k of ["ansicht", "herkunft", "verlaufY", "reiter", "form", "wh", "schnell", "bearb", "gtgAndere"]) if (z[k] !== undefined) st[k] = z[k];
  if (z.kopieVorUmstellung) kopieVorUmstellung = z.kopieVorUmstellung;
  nachzuholen = z.nachholen;
  const dateiFehlt = !!st.wh?.dateiFehlt;
  if (st.wh) delete st.wh.dateiFehlt;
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
  return `
  <header class="hrow"><div><div class="eyebrow">${esc(datumLang(new Date()))}${NUR_KONTO ? ` · ${kontoErlaubt(st.nutzer.email) ? "Testkonto" : "falsches Konto"}` : ""}</div><h1>Heute</h1></div>
    <button class="ghost" data-a="verwalten">Verwalten</button></header>
  ${schemaHinweis()}
  ${gtgKarte()}
  <section class="sec"><div class="eyebrow">Zuletzt</div>
    ${vZuletzt()}
    ${sicherungsZeile()}</section>
  <div class="spacer"></div>
  <p class="fuss">Fassung ${esc(APP_VERSION)} · Schemaversion ${SCHEMA_VERSION}</p>
  <div class="actions"><button class="btn big primary" data-a="schnellOeffnen" ${darfSchreiben() && st.geladen.has("uebungen") && st.geladen.has("eintraege") ? "" : "disabled"}>Schnelleintrag</button></div>`;
}

// ---------- „Zuletzt“ und Verlaufsliste (Datenmodell, Abschnitt 12) ----------
// Jede Zeile trägt den beschrifteten Weg „Bearbeiten“. Schnelleintrag öffnet sein Formular,
// Grease the Groove und Workout die Bearbeiten-Ansicht.

const nameVon = (id) => anzeigeName(uebungMit(id));

function verlaufZeile(e) {
  const tag = verlauf.tagText(e.datum, heute(), gestern());
  const sub = e.notiz ? `${tag} · ${e.notiz}` : tag;
  return `<button class="zeile" data-a="eintragOeffnen" data-id="${esc(e.id)}">
    <span class="stack"><b>${esc(verlauf.zeilenText(e, nameVon))}</b><span class="sub">${esc(sub)}</span></span>
    <span class="go">Bearbeiten</span></button>`;
}

function vZuletzt() {
  if (!st.geladen.has("eintraege") || !st.geladen.has("uebungen")) return `<p class="small">Lädt …</p>`;
  const liste = verlauf.zuletzt(st.bestand.eintraege);
  if (!liste.length) return `<p class="small">Noch keine Einträge.</p>`;
  return `<div class="zeilen">${liste.map(verlaufZeile).join("")}</div>
    <button class="link" style="align-self:flex-start" data-a="verlauf">Ganzer Verlauf</button>`;
}

function vVerlauf() {
  const geladen = st.geladen.has("eintraege") && st.geladen.has("uebungen");
  const gruppen = geladen ? verlauf.nachMonaten(st.bestand.eintraege) : [];
  const inhalt = !geladen ? `<p class="small">Lädt …</p>`
    : !gruppen.length ? `<p class="small">Noch keine Einträge.</p>`
    : gruppen.map((g) => `<div class="ghead">${esc(g.titel)}</div>${g.eintraege.map(verlaufZeile).join("")}`).join("");
  return `
  <header class="bar"><button class="link" data-a="heute">‹ Zurück</button><h2>Verlauf</h2><span></span></header>
  <div class="zeilen">${inhalt}</div>
  <div class="spacer"></div>`;
}

/** Eintrag aus „Zuletzt“ oder dem Verlauf öffnen. */
function oeffneEintrag(id) {
  const e = st.bestand.eintraege.find((x) => x.id === id);
  if (!e) return melde("Den Eintrag gibt es nicht mehr.");
  st.herkunft = st.ansicht === "verlauf" ? "verlauf" : "heute";
  if (st.herkunft === "verlauf") st.verlaufY = window.scrollY;
  st.gtgAndere = null;
  if (e.art === "schnelleintrag") oeffneSchnelleintrag(e);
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
function gtgStartHeute() {
  let s = null;
  try { s = JSON.parse(ls.get(gtgSchluessel()) || "null"); } catch (_) { s = null; }
  return ein.gtgStartGueltig(s, heute(), st.bestand.uebungen) ? s : null;
}
/** Der laufende Grease-the-Groove-Tag: Eintrag von heute und/oder Start auf dem Gerät. */
function gtgLage() {
  const e = ein.gtgEintragAm(st.bestand.eintraege, heute());
  const start = gtgStartHeute();
  const uebungId = ein.gtgUebung(e)?.uebung_id || start?.uebung_id;
  if (!uebungId) return null;
  return { e, start: start && start.uebung_id === uebungId ? start : null, uebung: uebungMit(uebungId) };
}

function gtgKarte() {
  if (!st.geladen.has("eintraege") || !st.geladen.has("uebungen")) return "";
  const g = gtgLage();
  if (!g) return "";
  const k = ein.gtgKnopf(g.e, g.start);
  const kg = k?.gewicht_kg != null ? ` <small>${esc(ein.zahlText(k.gewicht_kg))} kg</small>` : "";
  const unten = st.gtgAndere
    ? `<div class="gandere"><label class="feld"><span class="lbl">Wiederholungen${g.uebung?.je_seite ? " je Seite" : ""}</span>
        <input class="textin zahl" id="gtg-zahl" data-b="gtgZahl" data-markieren inputmode="numeric" pattern="[0-9]*" autocomplete="off" value="${esc(st.gtgAndere.wert)}"></label>
        <div class="gbtns"><button class="btn big primary" data-a="gtgZahlSpeichern">Satz speichern</button><button class="btn big secondary" data-a="gtgZahlAbbrechen">Abbrechen</button></div></div>`
    : `<div class="gbtns">${k ? `<button class="btn big primary gplus" data-a="gtgPlus" aria-label="Satz mit ${k.wiederholungen} Wiederholungen speichern" ${darfSchreiben() ? "" : "disabled"}>+${k.wiederholungen}${kg}</button>` : ""}
        <button class="btn big secondary" data-a="gtgAndere" ${darfSchreiben() ? "" : "disabled"}>Andere Zahl</button></div>`;
  return `<section class="karte gtg" aria-label="Grease the Groove">
    <div class="gtop"><span class="eyebrow">Grease the Groove</span>${g.e ? `<button class="link" data-a="gtgBearbeiten">Sätze bearbeiten</button>` : ""}</div>
    <div class="gsum"><b>${esc(anzeigeName(g.uebung))} heute</b><span>${esc(ein.gtgZusammenfassung(g.e))}</span></div>
    ${unten}
  </section>`;
}

function gtgSatz(wiederholungen, gewicht_kg) {
  if (!darfSchreiben()) return melde("In diesem Konto speichert die App nichts.");
  // „Heute“ erst beim Tippen bestimmen: Eine Karte von gestern darf nach Mitternacht nichts mehr anhängen.
  const tag = heute();
  const g = gtgLage();
  if (!g) { st.gtgAndere = null; zeichne(); return melde("Grease the Groove ist um Mitternacht zu Ende."); }
  let plan;
  try {
    plan = ein.planeGtgSatz({ uebung: g.uebung, tag, wiederholungen, gewicht_kg }, st.bestand.eintraege, zeitUndId());
  } catch (e) { return melde(e.message, { dauer: 6000 }); }
  schreibe(plan.schreiben);
  st.gtgAndere = null;
  zeichne();
  melde(`Satz ${plan.nummer} gespeichert · ${wiederholungen} Wdh`, { dauer: 6000, knopf: "Rückgängig", aktion: () => {
    if (!darfSchreiben()) return;
    schreibe(ein.planeGtgSatzRueckgaengig(plan.eintrag.id, plan.durchgang.id, st.bestand.eintraege, { zeit: sp.jetzt() }).schreiben);
    zeichne();
    melde(`Satz ${plan.nummer} entfernt.`);
  } });
}

// ---------- Schnelleintrag (Datenmodell, Abschnitt 8) ----------
// Felder: Übung, Werte (als Text, wie getippt), Tag, Notiz, Schalter „Über den Tag sammeln“.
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

function waehleSchnellUebung(id) {
  const s = st.schnell;
  s.uebung_id = id;
  s.suche = "";
  if (!(uebungMit(id)?.messgroessen || []).includes("wiederholungen")) s.gtg = false;
  // Beim Bearbeiten bleiben die getippten Werte stehen, soweit die neue Übung die Messgröße hat.
  if (!s.bearbeitet) s.felder = felderFuer(id, s.gtg ? "gtg" : "schnelleintrag");
  if (!s.bearbeitet) s.getippt = false;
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
  const alle = waehlbareUebungen();
  const enthalten = alle.filter((u) => stamm.vergleichsName(anzeigeName(u)).includes(n));
  const aehnlich = stamm.aehnlicheNamen(q, alle.map((u) => ({ id: u.id, name: anzeigeName(u) })));
  const ids = [...new Set([...enthalten.map((u) => u.id), ...aehnlich.map((x) => x.id)])].slice(0, 6);
  const gleich = alle.some((u) => stamm.vergleichsName(anzeigeName(u)) === n);
  return ids.map((id) => {
    const u = uebungMit(id);
    const sub = stamm.istVersteckt(u, st.bestand) ? "eigenständige Trainingsart" : taName(u.trainingsart_id);
    return `<button class="zeile" data-a="qWahl" data-id="${esc(id)}"><span class="stack"><b>${esc(anzeigeName(u))}</b><span class="sub">${esc(sub)}</span></span><span class="go">Wählen</span></button>`;
  }).join("") + (gleich ? "" : `<button class="zeile neu" data-a="qNeu"><span class="stack"><b>„${esc(q)}“ neu anlegen</b><span class="sub">als neue Übung</span></span><span class="go">Anlegen</span></button>`);
}

function vSchnell() {
  const s = st.schnell, u = uebungMit(s.uebung_id);
  const alle = waehlbareUebungen();
  // Feste Reihenfolge, damit kein Knopf unter dem Finger wegrutscht: zuletzt benutzt, dann nach letzter Verwendung,
  // dann nach Name. Eine über die Suche gewählte Übung kommt als letzter Knopf dazu.
  const reihe = [s.zuletzt, ...ein.zuletztBenutzt(st.bestand.eintraege), ...[...alle].sort((a, b) => anzeigeName(a).localeCompare(anzeigeName(b), "de-DE")).map((x) => x.id)];
  const knoepfe = [...new Set(reihe)].filter((id) => id && alle.some((x) => x.id === id)).slice(0, 5);
  if (s.uebung_id && !knoepfe.includes(s.uebung_id)) knoepfe.splice(4, 1, s.uebung_id);
  const chips = knoepfe.map((id) => chip("qWahl", id, id === s.uebung_id, esc(anzeigeName(uebungMit(id))) + (id === s.zuletzt ? " <small>zuletzt</small>" : ""), `data-id="${esc(id)}"`)).join("");
  const tagChip = (v, l) => chip("qTag", v, s.tag === v, l);
  const mg = schnellMessgroessen(s, u);
  const name = (k) => k === "wiederholungen" ? (s.gtg ? "Satzgröße" : "Wiederholungen") + (u?.je_seite ? " je Seite" : "")
    : k === "dauer_s" ? "Dauer" + (u?.je_seite ? " je Seite" : "") : stamm.MESSGROESSE_NAME[k];
  const feld = (k) => { const e = EINGABE[k]; return `<label class="grossfeld"><span class="lbl">${esc(name(k))}</span><span class="in">
      <input id="q-${k}" data-b="qWert" data-k="${k}" data-markieren inputmode="${e.modus}" ${e.modus === "numeric" ? 'pattern="[0-9]*"' : ""} autocomplete="off" placeholder="${e.platzhalter}" value="${esc(feldWert(k, s.felder))}">${e.einheit ? `<em>${e.einheit}</em>` : ""}</span></label>`; };
  const letzte = u && !s.bearbeitet ? ein.letzteWerte(u.id, st.bestand.eintraege, s.gtg ? "gtg" : "schnelleintrag") : null;
  const gtgMoeglich = u && u.messgroessen.includes("wiederholungen") && !s.bearbeitet;
  const gtgHeute = ein.gtgEintragAm(st.bestand.eintraege, heute());
  const gtgStart = gtgStartHeute();
  const gtgGesperrt = !!gtgHeute;
  const gtgText = gtgHeute ? `Heute läuft schon Grease the Groove mit ${anzeigeName(uebungMit(ein.gtgUebung(gtgHeute).uebung_id))}. Es geht eine Übung gleichzeitig.`
    : gtgStart ? `Ersetzt den heutigen Start mit ${anzeigeName(uebungMit(gtgStart.uebung_id))}, dort ist noch kein Satz gespeichert.`
    : "Grease the Groove, nur für heute. Danach speichert ein Tipp auf der Startseite einen Satz.";
  const p = pruefeSchnell();
  // Speichern steht direkt unter den Zahlenfeldern und bleibt so auch bei offener Zifferntastatur sichtbar
  // (Micha, 28.11.2026: das Mitrücken über der Tastatur lag am iPhone hinter der Leiste der Tastatur).
  return `
  <header class="bar"><button class="link" data-a="schnellAbbrechen">Abbrechen</button><h2>${s.bearbeitet ? "Schnelleintrag bearbeiten" : "Schnelleintrag"}</h2><span></span></header>
  <div class="feld"><span class="lbl">Was?</span>
    ${chips ? `<div class="chips">${chips}</div>` : `<p class="small">Noch keine Übung. Tippe den Namen unten ein, dann lässt sie sich anlegen.</p>`}
    <input class="textin" id="q-suche" data-b="qSuche" placeholder="Andere suchen oder neu anlegen" autocomplete="off" autocapitalize="words" value="${esc(s.suche)}">
    <div class="zeilen" id="q-treffer">${schnellTreffer()}</div></div>
  ${u ? `<div class="grossfelder">${mg.map(feld).join("")}</div>
    ${mg.includes("distanz_m") && mg.includes("dauer_s") ? `<p class="tempo" id="q-tempo">${tempoHtml()}</p>` : ""}
    <p class="fehler" id="q-fehler">${esc(p.fehler || "")}</p>
    <button class="btn big primary" id="q-speichern" data-a="schnellSpeichern" ${p.ok && darfSchreiben() ? "" : "disabled"}>${s.gtg ? "Grease the Groove starten" : "Speichern"}</button>
    ${letzte ? `<p class="small">Werte vom letzten Mal: ${esc(ein.werteText(letzte, u.je_seite))}</p>` : ""}
    ${mg.includes("dauer_s") ? `<p class="small">Bei der Dauer nur Ziffern tippen: 3610 wird 36:10.</p>` : ""}
    ${gtgMoeglich ? schalter("qGtg", s.gtg, "Über den Tag sammeln", gtgText, gtgGesperrt) : ""}
    ${s.gtg ? "" : `<div class="feld"><span class="lbl">Wann?</span><div class="chips">${tagChip("heute", "Heute")}${tagChip("gestern", "Gestern")}${tagChip("anders", "Anderer Tag")}</div>
      ${s.tag === "anders" ? `<input class="textin" type="date" id="q-datum" data-b="qDatum" max="${heute()}" value="${esc(s.datum)}">` : ""}</div>
      ${s.notizOffen || s.notiz ? `<label class="feld"><span class="lbl">Notiz</span><textarea class="textin notiz" id="q-notiz" data-b="qNotiz" rows="2">${esc(s.notiz)}</textarea></label>`
        : `<button class="link" style="align-self:flex-start" data-a="qNotiz">+ Notiz</button>`}`}` : ""}
  ${s.bearbeitet ? (s.loeschFrage
    ? `<div class="hinweis"><span>Diesen Schnelleintrag wirklich löschen? Das lässt sich nicht rückgängig machen.</span>
        <div class="zeilen"><button class="btn danger" data-a="qLoeschen">Löschen</button><button class="btn secondary" data-a="qLoeschNein">Behalten</button></div></div>`
    : `<button class="link warn" style="align-self:flex-start" data-a="qLoeschFrage" ${darfSchreiben() ? "" : "disabled"}>Schnelleintrag löschen</button>`) : ""}
  <div class="spacer"></div>`;
}

function tempoHtml() {
  const { werte } = ein.werteAusFeldern(["distanz_m", "dauer_s"], st.schnell.felder);
  const t = ein.tempoText(werte.dauer_s, werte.distanz_m);
  return `<span class="lbl">Tempo</span> <b>${t ? `${esc(t)}</b> min/km` : "–</b>"}`;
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
    if (ein.gtgEintragAm(st.bestand.eintraege, heute())) return melde("Heute läuft schon Grease the Groove.");
    const start = { uebung_id: u.id, datum: heute(), satzgroesse: p.werte.wiederholungen, gewicht_kg: p.werte.gewicht_kg ?? null };
    ls.set(gtgSchluessel(), JSON.stringify(start));
    st.schnell = null;
    zurueck();
    return melde(`Grease the Groove mit ${anzeigeName(u)}. Ein Tipp auf „+${start.satzgroesse}“ speichert einen Satz.`, { dauer: 6000 });
  }
  if (s.bearbeitet) return speichereSchnellGeaendert(u, p);
  let plan;
  try {
    plan = ein.planeSchnelleintrag({ uebung: u, werte: p.werte, datum: p.datum, notiz: s.notiz }, zeitUndId());
  } catch (e) { return melde(e.message, { dauer: 6000 }); }
  schreibe(plan.schreiben);
  st.schnell = null;
  zurueck();
  const id = plan.eintrag.id;
  melde(`${anzeigeName(u)} gespeichert: ${ein.werteText(p.werte, u.je_seite)}`, { dauer: 8000, knopf: "Rückgängig", aktion: () => {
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
  if (!uebrig) return { entwurf, fehler: "Kein abgehakter Satz übrig. Zum Entfernen unten „Löschen“ nehmen." };
  return { entwurf, fehler: "" };
}

const uhrzeit = (iso) => new Date(iso).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });

function vSatzZeile(x, d, nr, mg) {
  const b = st.bearb;
  const felder = b.felder[d.id] || {};
  const offen = !d.abgehakt_am;
  const eingabe = (k) => { const e = EINGABE[k]; return `<label class="satzfeld"><span class="lbl">${esc(stamm.MESSGROESSE_NAME[k])}</span><span class="in">
      <input data-b="bWert" data-id="${esc(d.id)}" data-k="${k}" data-markieren inputmode="${e.modus}" ${e.modus === "numeric" ? 'pattern="[0-9]*"' : ""} autocomplete="off" placeholder="${e.platzhalter}" value="${esc(feldWert(k, felder))}">${e.einheit ? `<em>${e.einheit}</em>` : ""}</span></label>`; };
  const menue = b.menue === d.id
    ? `<div class="satzmenue"><button class="btn secondary" data-a="bAufw" data-id="${esc(d.id)}">${d.aufwaermsatz ? "Markierung Aufwärmsatz aufheben" : "Als Aufwärmsatz markieren"}</button>
        <button class="btn danger" data-a="bSatzLoeschen" data-id="${esc(d.id)}">Satz löschen</button></div>` : "";
  return `<div class="satz${offen ? " offen" : ""}">
    <span class="nr">${d.aufwaermsatz ? "Aufw." : nr}</span>
    <div class="satzfelder">${mg.map(eingabe).join("")}</div>
    <button class="haken" data-a="bHaken" data-id="${esc(d.id)}" aria-pressed="${!offen}">${offen ? "Abhaken" : `✓ ${esc(uhrzeit(d.abgehakt_am))}`}</button>
    <button class="mehr" data-a="bMenue" data-id="${esc(d.id)}" aria-label="Satzmenü" aria-expanded="${b.menue === d.id}">…</button>
  </div>${menue}`;
}

function vBearbeiten() {
  const b = st.bearb, e = b.entwurf;
  const gtg = e.art === "gtg";
  const tagText = datumLang(new Date(e.datum + "T12:00"));
  const tagChip = (v, l) => chip("bTag", v, b.tagWahl === v, l);
  const tagNotiz = gtg ? `<div class="feld"><span class="lbl">Tag</span><div class="chips">${tagChip("heute", "Heute")}${tagChip("gestern", "Gestern")}${tagChip("anders", "Anderer Tag")}</div>
      ${b.tagWahl === "anders" ? `<input class="textin" type="date" id="b-datum" data-b="bDatum" max="${heute()}" value="${esc(b.datum)}">` : ""}</div>
    ${b.notizOffen || e.notiz ? `<label class="feld"><span class="lbl">Notiz</span><textarea class="textin notiz" id="b-notiz" data-b="bNotiz" rows="2">${esc(e.notiz || "")}</textarea></label>`
      : `<button class="link" style="align-self:flex-start" data-a="bNotizAuf">+ Notiz</button>`}` : "";
  const bloecke = e.bloecke.map((bl) => `<article class="karte block">${bl.uebungen.map((x) => {
    const u = uebungMit(x.uebung_id);
    const mg = bearbMessgroessen(x);
    let nr = 0;
    return `<div class="bkopf"><b>${esc(anzeigeName(u))}</b>${x.je_seite ? `<span class="pill">je Seite</span>` : ""}</div>
      ${x.durchgaenge.map((d) => vSatzZeile(x, d, d.aufwaermsatz ? 0 : ++nr, mg)).join("")}
      <button class="link" style="align-self:flex-start" data-a="bPlusSatz" data-id="${esc(x.id)}">+ Satz</button>`;
  }).join("")}</article>`).join("");
  const p = pruefeBearbeiten();
  const loeschen = b.loeschFrage
    ? `<div class="hinweis"><span>${gtg ? "Diesen Grease-the-Groove-Tag" : "Diesen Eintrag"} wirklich löschen? Das lässt sich nicht rückgängig machen.</span>
        <div class="zeilen"><button class="btn danger" data-a="bLoeschen">Löschen</button><button class="btn secondary" data-a="bLoeschNein">Behalten</button></div></div>`
    : `<button class="link warn" style="align-self:flex-start" data-a="bLoeschFrage" ${darfSchreiben() ? "" : "disabled"}>${gtg ? "Tag löschen" : "Eintrag löschen"}</button>`;
  return `
  <header class="bar"><button class="link" data-a="bAbbrechen">Abbrechen</button><h2>${gtg ? "Grease the Groove" : "Eintrag bearbeiten"}</h2><span></span></header>
  <p class="small">${esc(tagText)}. Sätze ändern, löschen oder nachtragen.${gtg && e.datum === heute() ? " Der Tag endet automatisch um Mitternacht." : ""}</p>
  ${bloecke}
  <p class="small" id="b-offen">${esc(ein.offeneZeilenText(e))}</p>
  ${tagNotiz}
  <p class="fehler" id="b-fehler">${esc(p.fehler)}</p>
  ${loeschen}
  <div class="spacer"></div>
  <div class="actions"><button class="btn big primary" id="b-speichern" data-a="bSpeichern" ${!p.fehler && darfSchreiben() ? "" : "disabled"}>Speichern</button></div>`;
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
  if (plan.eintrag.art === "gtg" && vorher !== nachher && (vorher === heute() || nachher === heute())) ls.set(gtgSchluessel(), null);
  st.bearb = null;
  zurueck();
  melde(vorher !== nachher ? `Gespeichert, jetzt am ${tagKurz(nachher)}.` : "Gespeichert.");
}

function loescheBearbeitet() {
  if (!darfSchreiben()) return melde("In diesem Konto speichert die App nichts.");
  const e = st.bearb.entwurf;
  schreibe([{ sammlung: "eintraege", id: e.id, loeschen: true }]);
  if (e.art === "gtg" && e.datum === heute()) ls.set(gtgSchluessel(), null); // Tag gelöscht: Karte verschwindet
  st.bearb = null;
  zurueck();
  melde(e.art === "gtg" ? "Grease-the-Groove-Tag gelöscht." : "Eintrag gelöscht.");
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
        <dt>Neustarts wegen Speicherverbindung</dt><dd>${esc(neustartZeile())}</dd>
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
  if (st.ansicht === "schnell" && !st.schnell) st.ansicht = "heute";
  if (st.ansicht === "bearbeiten" && !st.bearb) st.ansicht = "heute";
  const ansichten = { heute: vHeute, verwalten: vVerwalten, wiederherstellen: vWiederherstellen, formular: vFormular, schnell: vSchnell, bearbeiten: vBearbeiten, verlauf: vVerlauf };
  app.innerHTML = ansichten[st.ansicht]();
  const datei = $("wh-datei");
  if (datei) datei.onchange = beiDateiGewaehlt;
  if (st.fokus) { const el = $(st.fokus); st.fokus = null; if (el) el.focus(); }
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
  // Wird gerade in ein Feld getippt (Schnelleintrag, Bearbeiten, „Andere Zahl“), bleibt alles stehen.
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
    if (st.form.zumSchnelleintrag) { st.form = null; st.ansicht = "schnell"; return; }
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
    if (!s.getippt) s.felder = felderFuer(s.uebung_id, s.gtg ? "gtg" : "schnelleintrag");
  },
  qNotiz: () => { st.schnell.notizOffen = true; st.fokus = "q-notiz"; },
  schnellSpeichern: speichereSchnell,
  // Grease the Groove
  gtgPlus: () => {
    const g = gtgLage();
    const k = g && ein.gtgKnopf(g.e, g.start);
    if (!k) return melde("Grease the Groove ist um Mitternacht zu Ende.");
    gtgSatz(k.wiederholungen, k.gewicht_kg);
    return true; // gtgSatz hat schon gezeichnet
  },
  gtgAndere: () => {
    const g = gtgLage();
    const k = g && ein.gtgKnopf(g.e, g.start);
    st.gtgAndere = { wert: k ? String(k.wiederholungen) : "" };
    st.fokus = "gtg-zahl";
  },
  gtgZahlAbbrechen: () => { st.gtgAndere = null; },
  gtgZahlSpeichern: () => {
    const n = ein.liesZahl(st.gtgAndere.wert);
    if (!(Number.isInteger(n) && n > 0)) { melde("Bitte eine ganze Zahl über 0 eingeben."); return true; }
    const g = gtgLage();
    gtgSatz(n, g ? ein.gtgKnopf(g.e, g.start)?.gewicht_kg ?? null : null);
    return true;
  },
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
  const formVorher = st.form, rueckfrageVorher = st.form?.rueckfrage, ansichtVorher = st.ansicht;
  const r = f(el);
  if (r instanceof Promise || r === true) return;
  // Knöpfe im selben Formular: nur den unteren Teil erneuern, das Namensfeld (und die Tastatur) bleibt.
  if (st.form && st.form === formVorher && st.form.rueckfrage === rueckfrageVorher && zeichneFormRest()) return;
  zeichne();
  // Zurück in die Verlaufsliste: an dieselbe Stelle wie vorher. Sonst beim Wechsel der Ansicht nach oben.
  if (st.ansicht === "verlauf" && ansichtVorher !== "verlauf") window.scrollTo(0, st.verlaufY || 0);
  else if (st.form !== formVorher || st.form?.rueckfrage !== rueckfrageVorher || st.ansicht !== ansichtVorher) window.scrollTo(0, 0);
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
    }
    if (b === "qSuche") { s.suche = el.value; $("q-treffer").innerHTML = schnellTreffer(); }
    if (b === "qDatum") s.datum = el.value;
    if (b === "qNotiz") s.notiz = el.value;
    aktualisiereSchnell();
    return;
  }
  if (st.bearb && b === "bWert") {
    const f = st.bearb.felder[el.dataset.id] ||= ein.felderAusWerten({});
    const k = el.dataset.k;
    if (k === "dauer_s") { f.dauer_ziffern = ein.nurZiffern(el.value); el.value = ein.ziffernAnzeige(f.dauer_ziffern); }
    else f[EINGABE[k].feld] = el.value;
    aktualisiereBearbeiten();
    return;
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
  st.herkunft = "heute";
  st.verlaufY = 0;
  st.reiter = "uebungen";
  st.form = null;
  st.wh = null;
  st.schnell = null;
  st.bearb = null;
  st.gtgAndere = null;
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
