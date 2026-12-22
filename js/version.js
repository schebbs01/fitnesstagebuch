// Fassung der App. Muss mit VERSION in sw.js übereinstimmen (ein automatischer Test prüft das).
// Bei jeder Veröffentlichung erhöhen, sonst lädt das iPhone die neue Fassung nicht.
export const APP_VERSION = "0.18.0";

// Etappe A und Etappe B bis Teilschritt 2 liefen nur im Testkonto. Seit Fassung 0.8.0 (20.12.2026, Micha nach der
// Abnahme von Teilschritt 2) speichert die App in jedem angemeldeten Konto. Ein Wert hier sperrt wieder alle anderen.
export const NUR_KONTO = null;

/** Das Testkonto. Die Startseite zeigt „Testkonto“, damit es nicht mit dem echten Konto verwechselt wird. */
export const TESTKONTO = "test2@fitness.test";

/** Darf in diesem Konto geschrieben werden? */
export const kontoErlaubt = (email) => NUR_KONTO === null || email === NUR_KONTO;
