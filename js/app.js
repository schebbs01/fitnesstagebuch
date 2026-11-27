// Oberfläche des Fitness-Tagebuchs. Etappe A, Teilschritt 1: Anmeldung, Spiegelung, Sicherung.
import * as sp from "./speicher.js";
import { SCHEMA_VERSION, vergleicheVersion, hebeAn } from "./schema.js";
import { SAMMLUNGEN, leererBestand, baueSicherung, exportDateiname, liesSicherung, zaehle, planeErsetzen, neuesterTag } from "./sicherung.js";
import { sicherungsStand, datumLang, zeitpunktKurz } from "./anzeige.js";
import { APP_VERSION, NUR_KONTO, kontoErlaubt } from "./version.js";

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
  ansicht: "heute",           // heute | verwalten | wiederherstellen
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
    zeichne();
  }, (e) => melde("Spiegelung: " + sp.fehlerText(e)));
}

// ---------- Schemaversion prüfen und umstellen (Datenmodell, Abschnitt 13) ----------
function setzeSchemaStatus(status, text = "") { st.schema = { status, text }; zeichne(); }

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
    case "falsches_konto": return box("Falsches Konto", `Angemeldet ist ${st.nutzer.email}. Diese Fassung der App ist nur zum Ausprobieren im Testkonto ${NUR_KONTO} da und speichert in keinem anderen Konto etwas. Bitte unter „Verwalten“ abmelden und mit dem Testkonto anmelden.`);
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
  <header class="bar"><button class="link" data-a="heute">‹ Zurück</button><h2>Verwalten</h2><span></span></header>
  ${kontoErlaubt(st.nutzer.email) ? "" : schemaHinweis()}
  <section class="sec"><div class="eyebrow">Sicherung</div>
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
  const ansichten = { heute: vHeute, verwalten: vVerwalten, wiederherstellen: vWiederherstellen };
  app.innerHTML = ansichten[st.ansicht]();
  const datei = $("wh-datei");
  if (datei) datei.onchange = beiDateiGewaehlt;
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
};

document.addEventListener("click", (ev) => {
  const el = ev.target.closest("[data-a]");
  if (!el || el.disabled) return;
  const f = aktionen[el.dataset.a];
  if (!f) return;
  const r = f(el);
  if (!(r instanceof Promise)) zeichne();
});

// ---------- Start ----------
sp.beobachteKonto((u) => {
  if (beendeSpiegelung) { beendeSpiegelung(); beendeSpiegelung = null; }
  st.nutzer = u || null;
  st.bestand = leererBestand();
  st.spiegel = {};
  st.geladen = new Set();
  st.ansicht = "heute";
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
  zeichne();
});
window.addEventListener("offline", () => zeichne());
document.addEventListener("visibilitychange", () => { if (!document.hidden && st.nutzer) zeichne(); });

// Dauerhaften Speicher anfordern (Datenmodell, Abschnitt 13).
if (navigator.storage && navigator.storage.persist) {
  navigator.storage.persisted()
    .then((p) => p || navigator.storage.persist())
    .then((p) => { st.dauerhaft = p && sp.zwischenspeicherDauerhaft; zeichne(); })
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
