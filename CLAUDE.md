# Fitness-Tagebuch – Arbeitsanweisung für Claude Code

Private Web-App für das iPhone, mit der Micha Training erfasst: Workouts, Schnelleinträge, Grease the Groove. Daten lokal und automatisch in Firebase gespiegelt. Gebaut wird Version 0 in vier Etappen.

## Zuerst lesen

1. `docs/projektstatus.md`: wo wir stehen, Fahrplan, nächster Schritt.
2. `docs/datenmodell.md`: **die Vorgabe für den Bau.** Was die App speichert und nach welchen Regeln sie rechnet.
3. `docs/durchsicht-protokoll.md`: warum etwas so entschieden wurde. Nur lesen, wenn eine Begründung gebraucht wird.

Die Bedienung zeigt die Bildschirmskizze Version 5 (OneDrive `01_Projekte\App Fitnesstagebuch\01_Design\Bildschirmskizzen\bildschirmskizzen-v5.html`, nur lesbar, wenn Micha den Ordner freigibt). **Wo Skizze und Datenmodell voneinander abweichen, gilt das Datenmodell.**

## Mit wem du arbeitest

- Micha ist kein Entwickler. Er baut die App per Vibe-Coding und will dabei verstehen, was passiert. Erkläre in Alltagssprache, ohne Fachbegriffe, oder erkläre sie kurz.
- **Frag nach, bevor du bei Unklarheiten anfängst.** Lieber eine Frage zu viel als eine falsche Annahme im Code.
- **Sei kritischer Sparringspartner.** Sprich Risiken, Widersprüche und bessere Wege von dir aus an. Nicht automatisch zustimmen.
- Antworte auf Deutsch.

## Spielregeln

- **Das Datenmodell ist verbindlich.** Willst du davon abweichen oder fehlt etwas, frag Micha. Nach seiner Entscheidung: Änderung in `docs/datenmodell.md` eintragen und in `docs/durchsicht-protokoll.md` unter „Bau“ begründen (Datum, Etappe, was, warum).
- **Keine Workarounds.** Die App soll Umwege abschaffen. „Läuft schon, danach korrigieren“ ist keine Lösung für den Normalfall.
- **Wege in der Oberfläche sind beschriftet.** Kein bloßes „›“, kein unbeschriftetes Antippen einer Karte, kein langes Drücken. Ausgenommen sind nur die Leiste unten (Symbole) und der Knopf „+ …“ bei Grease the Groove. Beide tragen für Vorlesehilfen einen Namen.
- **Eingeben muss schneller gehen als Schreiben auf Papier.** Vorbefüllen mit den Werten vom letzten Mal ist die Regel.
- **Eine Etappe nach der anderen** (A, B, C, D, siehe Projektstatus). Nichts aus späteren Etappen vorziehen, ohne zu fragen.
- **Jede Etappe wird am iPhone abgenommen.** Micha probiert sie aus, erst dann beginnt die nächste. Sag ihm am Ende einer Etappe genau, was er prüfen soll.
- **Rechenregeln als automatische Tests** (Summen, Aufwärmsatz, je Seite, nicht abgehakt, Blockdauer, Werte vom letzten Durchlauf). Tests laufen vor jedem Commit.

## Daten und Firebase

- Firebase-Projekt „Fitness Tagebuch“, Firestore in Frankfurt, kostenloser Spark-Tarif. Alles liegt unter `users/{uid}/`, Zugriffsregel siehe `docs/referenz/technik-test-2/firestore.rules`.
- **Etappe A läuft im Testkonto** `test2@fitness.test`. Erst ab Etappe B das echte Konto.
- **Niemals Daten im echten Konto löschen oder überschreiben,** auch nicht zum Testen. Kein „Alle Daten löschen“ bauen.
- **Vor jeder Schemaänderung** legt die App selbst eine Vollkopie an (Datenmodell, Abschnitt 13). Ändert sich das Schema, `schema_version` erhöhen und die Umstellung bauen. Nie Daten ohne Kopie umbauen.
- Ein Eintrag (Workout, Schnelleintrag, Grease-the-Groove-Tag) ist **ein** Firestore-Dokument, wegen des Lesekontingents.

## Technik

- **Ausgangspunkt ist Technik-Test 2** (`docs/referenz/technik-test-2/`): Web-App ohne Build-Schritt, Firebase über CDN, dauerhafter Firestore-Zwischenspeicher, Service Worker, Installation auf dem Home-Bildschirm. Diese Technik ist am iPhone getestet (Anmeldung hält über Wochen, offline erfasst kommt an, Stoppuhr läuft bei Sperre). Abweichungen davon, z. B. ein Framework oder ein Build-Werkzeug, nur nach Rücksprache.
- Die Firebase-Konfiguration aus Technik-Test 2 übernehmen.
- Node.js nur für die automatischen Tests, nicht für die App selbst.
- Veröffentlichung über GitHub Pages, wie bei Technik-Test 2.

## Git und GitHub

- Repository `schebbs01/fitnesstagebuch` auf GitHub.
- **Commit** nach jedem abgeschlossenen Schritt mit verständlicher Nachricht auf Deutsch.
- **Push nach eigenem Ermessen** (Micha, 28.11.2026), ohne einzelne Freigabe. Ein Push veröffentlicht die App über GitHub Pages auf seinem iPhone. Deshalb nur mit grünen Tests, im Browser geprüft und mit erhöhter Fassung (`APP_VERSION` und `VERSION`), und danach sagen, welche Fassung online ist.
- Nichts mit Passwörtern oder Zugangsdaten ins Repository. Die Firebase-Konfiguration ist öffentlich und darf rein.

## Dokumente pflegen

- `docs/projektstatus.md` nach jedem größeren Schritt aktualisieren: Stand der Etappe, offene Fragen, nächster Schritt.
- Neue Ideen, die nicht zur aktuellen Etappe gehören, kommen in `docs/durchsicht-protokoll.md` unter „Parkplatz“, nicht in den Code.
