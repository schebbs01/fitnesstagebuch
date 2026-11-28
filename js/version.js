// Fassung der App. Muss mit VERSION in sw.js übereinstimmen (ein automatischer Test prüft das).
// Bei jeder Veröffentlichung erhöhen, sonst lädt das iPhone die neue Fassung nicht.
export const APP_VERSION = "0.2.2";

// Etappe A läuft nur im Testkonto (CLAUDE.md). In jedem anderen Konto speichert die App nichts.
// Zu Beginn von Etappe B auf null setzen.
export const NUR_KONTO = "test2@fitness.test";

/** Darf in diesem Konto geschrieben werden? */
export const kontoErlaubt = (email) => NUR_KONTO === null || email === NUR_KONTO;
