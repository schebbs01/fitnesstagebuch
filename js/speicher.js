// Anbindung an Firebase: Anmeldung, Spiegelung, Kopien, Ersetzen des Bestands.
// Technik wie in Technik-Test 2: Firebase über CDN, dauerhafter Firestore-Zwischenspeicher als lokaler Speicher.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, onAuthStateChanged,
  signInWithEmailAndPassword, signOut,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  initializeFirestore, persistentLocalCache, persistentSingleTabManager, memoryLocalCache,
  collection, doc, getDoc, getDocFromCache, getDocFromServer, getDocs, getDocsFromServer, setDoc, deleteDoc,
  onSnapshot, writeBatch,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { SAMMLUNGEN, teileAuf, setzeZusammen, ueberzaehligeKopien, baueSicherung } from "./sicherung.js";
import { istBeendet } from "./neustart.js";

const firebaseConfig = {
  apiKey: "AIzaSyAOddpiBMgBASuJPnbcnY4YuVA2kR_44AM",
  authDomain: "fitness-tagebuch-6976d.firebaseapp.com",
  projectId: "fitness-tagebuch-6976d",
  storageBucket: "fitness-tagebuch-6976d.firebasestorage.app",
  messagingSenderId: "537122208546",
  appId: "1:537122208546:web:f86d5874e31375e719837b",
};

const app = initializeApp(firebaseConfig);
const auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] });
export let zwischenspeicherDauerhaft = true;
let db;
try {
  db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentSingleTabManager() }) });
} catch (_) {
  zwischenspeicherDauerhaft = false;
  db = initializeFirestore(app, { localCache: memoryLocalCache() });
}

const BATCH_GROESSE = 400; // Firestore erlaubt 500 Schreibvorgänge je Paket

export const jetzt = () => new Date().toISOString();
export const neueId = () => crypto.randomUUID();

const sammlung = (uid, name) => collection(db, "users", uid, name);
const metaDoc = (uid) => doc(db, "users", uid, "meta", "zustand");

export function fehlerText(e) {
  const c = (e && e.code) || "";
  if (c.includes("invalid-credential") || c.includes("wrong-password") || c.includes("user-not-found") || c.includes("invalid-email"))
    return "E-Mail oder Passwort falsch.";
  if (c.includes("network-request-failed") || c.includes("unavailable")) return "Kein Internet.";
  if (c.includes("too-many-requests")) return "Zu viele Versuche. Bitte später erneut.";
  if (c.includes("permission-denied")) return "Zugriff verweigert.";
  return (e && e.message) || String(e);
}

/**
 * Ist der Firestore-Zugang noch da? Firebase legt ihn auf dem iPhone beim Ereignis „pagehide“ still
 * (siehe js/neustart.js). Danach wirft jede Abfrage sofort einen Fehler, das prüft diese Abfrage
 * aus dem Zwischenspeicher, ohne Netz und ohne Lesekontingent.
 */
export function zugangIntakt() {
  try {
    getDocFromCache(doc(db, "zugang", "pruefung")).catch(() => { /* fehlt im Zwischenspeicher: egal */ });
    return true;
  } catch (e) {
    if (istBeendet(e)) return false;
    throw e;
  }
}

// ---------- Anmeldung ----------
export const beobachteKonto = (cb) => onAuthStateChanged(auth, cb);
export const anmelden = (mail, pass) => signInWithEmailAndPassword(auth, mail, pass);
export const abmelden = () => signOut(auth);

// ---------- Spiegelung ----------
/**
 * Hört auf alle Sammlungen des Bestands. Ruft `meldung` bei jeder Änderung mit
 * { sammlung, docs, offeneIds, offen, vomServer } auf. `offen` heißt: Firestore hat noch
 * nicht alles an den Server geliefert (auch Löschungen, die in `offeneIds` nicht auftauchen).
 */
export function beobachteBestand(uid, meldung, fehler) {
  const abmelder = SAMMLUNGEN.map((name) =>
    onSnapshot(sammlung(uid, name), { includeMetadataChanges: true }, (snap) => {
      meldung({
        sammlung: name,
        docs: snap.docs.map((d) => d.data()),
        offeneIds: snap.docs.filter((d) => d.metadata.hasPendingWrites).map((d) => d.id),
        offen: snap.metadata.hasPendingWrites,
        vomServer: !snap.metadata.fromCache,
      });
    }, (e) => fehler && fehler(e)),
  );
  return () => abmelder.forEach((f) => f());
}

/** Schreibt ein Dokument. Wartet nicht auf den Server: offline liegt es sofort lokal und wird nachgeliefert. */
export function speichere(uid, name, daten) {
  return setDoc(doc(sammlung(uid, name), daten.id), daten);
}
/**
 * Schreibt mehrere Dokumente in einem Paket: entweder alle oder keins (z. B. Trainingsart und versteckte Übung).
 * `schreiben`: [{ sammlung, daten }]. Liegt sofort lokal vor; das Versprechen erfüllt sich erst, wenn der Server
 * bestätigt hat. Deshalb nicht darauf warten, bevor die Oberfläche weitergeht.
 */
export function schreibeZusammen(uid, schreiben) {
  const b = writeBatch(db);
  for (const s of schreiben) {
    if (s.loeschen) b.delete(doc(sammlung(uid, s.sammlung), s.id)); // { sammlung, id, loeschen: true }
    else b.set(doc(sammlung(uid, s.sammlung), s.daten.id), s.daten);
  }
  return b.commit();
}
export function loesche(uid, name, id) {
  return deleteDoc(doc(sammlung(uid, name), id));
}

// ---------- Schemaversion ----------
/** Liest die Schemaversion. Mit Netz vom Server, sonst aus dem Zwischenspeicher. */
export async function leseSchema(uid) {
  if (navigator.onLine) {
    try {
      const s = await getDocFromServer(metaDoc(uid));
      return { version: s.exists() ? s.data().schema_version : null, vomServer: true };
    } catch (e) { if (istBeendet(e)) throw e; /* sonst weiter mit dem Zwischenspeicher */ }
  }
  try {
    const s = await getDoc(metaDoc(uid));
    return { version: s.exists() ? s.data().schema_version : null, vomServer: !s.metadata.fromCache };
  } catch (e) {
    if (istBeendet(e)) throw e;
    return { version: null, vomServer: false };
  }
}
export function setzeSchema(uid, version) {
  return setDoc(metaDoc(uid), { schema_version: version, geaendert_am: jetzt() }, { merge: true });
}

/** Liest den ganzen Bestand vom Server. Wirft ohne Netz einen Fehler. */
export async function leseBestandVomServer(uid) {
  const bestand = {};
  for (const name of SAMMLUNGEN) {
    const snap = await getDocsFromServer(sammlung(uid, name));
    bestand[name] = snap.docs.map((d) => d.data());
  }
  return bestand;
}

// ---------- Automatische Kopien ----------
const kopienSammlung = (uid) => sammlung(uid, "sicherungen");
const teileSammlung = (uid, id) => collection(db, "users", uid, "sicherungen", id, "teile");

async function schreibePakete(aufgaben) {
  for (let i = 0; i < aufgaben.length; i += BATCH_GROESSE) {
    const b = writeBatch(db);
    aufgaben.slice(i, i + BATCH_GROESSE).forEach((f) => f(b));
    await b.commit();
  }
}

/**
 * Legt eine Vollkopie an: erst die Teile, zuletzt den Kopf. Ein Kopf existiert also nur bei vollständiger Kopie.
 * Danach werden ältere Kopien über die erlaubte Zahl hinaus gelöscht.
 */
export async function legeKopieAn(uid, { konto, schemaVersion, bestand, anlass }) {
  const id = neueId(), zeitpunkt = jetzt();
  const text = JSON.stringify(baueSicherung({ konto, schemaVersion, bestand, zeitpunkt, anlass }));
  const teile = teileAuf(text);
  for (let nr = 0; nr < teile.length; nr++) {
    await setDoc(doc(teileSammlung(uid, id), String(nr)), { nr, text: teile[nr] });
  }
  const anzahl = Object.fromEntries(SAMMLUNGEN.map((s) => [s, bestand[s].length]));
  await setDoc(doc(kopienSammlung(uid), id), { id, erstellt_am: zeitpunkt, schema_version: schemaVersion, teile: teile.length, anlass, anzahl });
  await raeumeKopienAuf(uid);
  return id;
}

/**
 * Liest die Köpfe der Kopien vom Server. Zwei Versuche, weil die Verbindung direkt nach dem Öffnen
 * der App vom Home-Bildschirm oft noch nicht steht. Danach der Zwischenspeicher, sonst der erste Fehler.
 */
export async function listeKopien(uid) {
  let ersterFehler = null, snap = null;
  for (let versuch = 0; versuch < 2 && !snap; versuch++) {
    try { snap = await getDocsFromServer(kopienSammlung(uid)); }
    catch (e) { ersterFehler = ersterFehler || e; await new Promise((r) => setTimeout(r, 1500)); }
  }
  if (!snap) {
    try { snap = await getDocs(kopienSammlung(uid)); } catch (_) { throw ersterFehler; }
  }
  return snap.docs.map((d) => d.data()).sort((a, b) => b.erstellt_am.localeCompare(a.erstellt_am));
}

export async function leseKopie(uid, kopf) {
  const snap = await getDocsFromServer(teileSammlung(uid, kopf.id));
  return setzeZusammen(snap.docs.map((d) => d.data()), kopf.teile);
}

async function loescheKopie(uid, id) {
  const teile = await getDocsFromServer(teileSammlung(uid, id));
  await deleteDoc(doc(kopienSammlung(uid), id)); // Kopf zuerst: eine halb gelöschte Kopie erscheint nicht mehr in der Liste
  await schreibePakete(teile.docs.map((d) => (b) => b.delete(d.ref)));
}

async function raeumeKopienAuf(uid) {
  const koepfe = (await getDocsFromServer(kopienSammlung(uid))).docs.map((d) => d.data());
  for (const id of ueberzaehligeKopien(koepfe)) await loescheKopie(uid, id);
}

// ---------- Bestand ersetzen (Wiederherstellen, Umstellung) ----------
/** Führt einen Plan aus `planeErsetzen` aus: zuerst alles schreiben, dann Überzähliges löschen. */
export async function fuehreAus(uid, plan) {
  const schreiben = [], loeschen = [];
  for (const name of SAMMLUNGEN) {
    for (const d of plan[name].schreiben) schreiben.push((b) => b.set(doc(sammlung(uid, name), d.id), d));
    for (const id of plan[name].loeschen) loeschen.push((b) => b.delete(doc(sammlung(uid, name), id)));
  }
  await schreibePakete(schreiben);
  await schreibePakete(loeschen);
}
