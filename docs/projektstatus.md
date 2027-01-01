# Projektstatus Fitness-Tagebuch

Stand: 01.01.2027. Wird bei jedem größeren Schritt aktualisiert.

## Kurzstand

- **Planung abgeschlossen.** Die Durchsicht aller acht Bereiche ist erledigt (Protokoll in `claude/Durchsicht-Protokoll.md`). Ergebnis ist das **Datenmodell v0.6, Fassung für Version 0** (`docs/datenmodell.md`). Es ist die Vorgabe für den Bau.
- **Technik geklärt:** Web-App auf dem iPhone, Daten lokal und automatisch in Firebase gespiegelt. Beide Technik-Tests bestanden.
- **Bau im Code-Bereich der Claude-App** (26.11.2026 entschieden). Repository außerhalb von OneDrive, gesichert auf GitHub, und gültige Quelle für Datenmodell, Projektstatus und Protokoll.
- **Einrichtung erledigt (27.11.2026):** Git und Node.js installiert, Repository `schebbs01/fitnesstagebuch` angelegt (öffentlich, wegen GitHub Pages) und erster Stand hochgeladen. Commits mit der GitHub-Ersatzadresse, damit die private E-Mail nicht öffentlich wird. GitHub Pages wird eingeschaltet, sobald die erste App-Seite existiert.
- **Etappe A läuft (seit 27.11.2026)** in vier Teilschritten: 1 Anmeldung, Spiegelung, Sicherung; 2 Trainingsarten und Übungen; 3 Schnelleintrag und Grease the Groove; 4 Startseite und Verlauf. **Teilschritt 1 gebaut und lokal mit dem Testkonto geprüft** (Anmeldung, Schemaversion, Sicherungszeile offline/online, Export, Wiederherstellen aus Datei und Kopie, drei Kopien bleiben).
- **Veröffentlicht (27.11.2026):** GitHub Pages ist eingeschaltet, Adresse `https://schebbs01.github.io/fitnesstagebuch/`, Fassung 0.1.1.
- **Teilschritt 1 am iPhone angesehen (27.11.2026, Micha):** Anmeldung, Speicher dauerhaft „ja“, Offline-Anzeige (Flugmodus mit WLAN aus), Wiederherstellen aus Kopie, Hinweis „Falsches Konto“. Export: Die Datei wird heruntergeladen, das iPhone zeigt danach seine Vorschau, gespeichert wird über „Mehr …“ in OneDrive, wie in Technik-Test 1. Die App kann das nicht steuern. In der App vom Home-Bildschirm kamen die Kopien einmal direkt nach dem Öffnen nicht, seit 0.1.1 zwei Versuche und Fehlertext. Update von 0.1.0 auf 0.1.1 kam am iPhone an.
- **Teilschritt 2 gebaut und lokal mit dem Testkonto geprüft (28.11.2026):** Verwalten mit den Reitern Übungen, Trainingsarten, Sicherung. Anlegen und Ändern von Übungen und Trainingsarten, Namensvorschläge, eigenständige Trainingsart (auch aus dem Übungsformular), zweite Übung mit Rückfrage und Umbenennen, Verschieben, Messgrößen ergänzen und abwählen, „je Seite“ ohne Einträge änderbar, Schalter „Distanz auf der Startseite“ (Kachel erst in D), Markieren vorbefüllter Felder. Anlegen offline lokal nicht geprüft (am iPhone im Flugmodus prüfen). Fassung 0.2.0, veröffentlicht am 28.11.2026. Am iPhone angesehen (Micha): Offline angelegt kommt an (Sicherung nach etwa 1 Minute), zweite Übung funktioniert, Tastatur bleibt beim Tippen offen und schließt erst beim Antippen eines Knopfs (gewollt), vorbefüllter Name wird beim Antippen ganz markiert. Danach in 0.2.1: Trainingsart als Auswahlliste, keine voreingestellte Messgröße, Löschen ohne Verweise.
- **Teilschritt 2 am iPhone abgenommen (28.11.2026, Micha).** Danach Hinweistexte als ganze Sätze, Fassung 0.2.2 veröffentlicht.
- **Teilschritt 3 gebaut und lokal mit dem Testkonto geprüft (28.11.2026), Fassung 0.3.0, veröffentlicht am 28.11.2026:** Schnelleintrag mit Knopf auf der Startseite, vorbefüllt mit der zuletzt benutzten Übung und ihren Werten (2 Tipps), Übung wählen, suchen und neu anlegen, Heute/Gestern/Anderer Tag, Notiz, Tempo bei Distanz und Dauer, Dauer nur mit Ziffern, „Rückgängig“. Grease the Groove: Start über „Über den Tag sammeln“, Karte auf der Startseite mit „+Zahl“, „Andere Zahl“, „Rückgängig“ und „Sätze bearbeiten“. Kern der Bearbeiten-Ansicht (Satzzeilen, Haken, Satzmenü mit Aufwärmsatz und Löschen, „+ Satz“, Tag löschen). Entscheidungen von Micha: Werte vom letzten Schnelleintrag, Bearbeiten-Ansicht schon jetzt, Zahlenfelder oben und Speichern-Knopf über der Tastatur (Protokoll, Bau, 28.11.2026). Am iPhone zu prüfen: Knopf über der Tastatur, Markieren der Zahlenfelder, offline.
- **Teilschritt 3 am iPhone getestet (28.11.2026, Micha):** Prüfliste bis auf den Speichern-Knopf in Ordnung, Zahlenfelder werden markiert. Knopf in 0.3.1 direkt unter die Zahlenfelder gesetzt (Protokoll, Bau).
- **Teilschritt 3 am iPhone abgenommen (28.11.2026, Micha),** Fassung 0.3.1: Speichern-Knopf bei offener Tastatur erreichbar. Die vier von Claude festgelegten Regeln (Protokoll, Bau, Teilschritt 3) bestätigt.
- **Teilschritt 4 gebaut und lokal mit dem Testkonto geprüft (28.11.2026), Fassung 0.4.0, veröffentlicht am 28.11.2026:** „Zuletzt“ auf der Startseite mit drei Einträgen und „Ganzer Verlauf“, Verlaufsliste nach Monaten (neueste zuerst), jede Zeile mit „Bearbeiten“. Schnelleintrag öffnet sein Formular vorbefüllt, mit „Schnelleintrag löschen“; Grease-the-Groove-Tage (auch ältere) öffnen die Bearbeiten-Ansicht, jetzt mit Tag und Notiz. Entscheidungen von Micha: Workout-Felder (Tag, Dauer, Name, Notiz) erst in B; Tag eines Grease-the-Groove-Tags änderbar mit Regeln (Protokoll, Bau, Teilschritt 4). Am iPhone zu prüfen.
- **Teilschritt 4 am iPhone abgenommen (28.11.2026, Micha),** Fassung 0.4.0: alle neun Punkte der Prüfliste in Ordnung (Zuletzt, Verlauf nach Monaten, Rücksprung an dieselbe Stelle, Datumsauswahl, Löschen mit Rückfrage, Grease-the-Groove-Tag verschieben samt Meldung bei belegtem Tag, Schnelleintrag in 2 Tipps). Die von Claude festgelegten Regeln (Protokoll, Bau, Teilschritt 4) bestätigt.
- **Schemaversion 2 gebaut und lokal mit dem Testkonto geprüft (28.11.2026), Fassung 0.5.0, veröffentlicht am 28.11.2026:** Die Umstellung ergänzt fehlende Pflichtfelder mit ihrem Standardwert und ändert nichts Vorhandenes (Entscheidung Micha, Protokoll, Bau, „Abschluss: Schemaversion 2“). Im Browser: Kopie „vor Umstellung auf Schemaversion 2“ entstanden, `schema_version` = 2, alle Dokumente unverändert, drei Kopien. Danach `schema_version` im Testkonto wieder auf 1 gesetzt, damit das iPhone die Umstellung selbst durchläuft.
- **Etappe A am iPhone abgenommen (28.11.2026, Micha),** Fassung 0.5.0: Umstellung auf Schemaversion 2 am iPhone mit Kopie, Schnelleintrag in 2 Tipps, Markieren vorbefüllter Felder, offline erfasst kommt an, Export und Wiederherstellen ergeben denselben Bestand. Offene Fragen entschieden: Warten auf Netz stört nicht, Grease-the-Groove-Schalter bleibt im Schnelleintrag. Beim ersten Wiederherstellen aus Datei brach die App ab („The client has already been terminated“), nach Neustart ging es (Protokoll, Bau, „Abschluss: Schemaversion 2“).
- **Etappe B, erster Schritt gebaut und im Browser mit dem Testkonto geprüft (20.12.2026), Fassung 0.5.1:** Ursache des Abbruchs gefunden: Firebase legt auf dem iPhone seinen Datenbankzugang selbst still, sobald die App in den Hintergrund geht. Die App merkt das jetzt, startet sich selbst neu und macht mit allem weiter, was offen war (Formulare, gewählte Datei samt Vorschau, nicht angekommene Änderungen). Zähler im Reiter „Sicherung“. Begründung im Protokoll (Bau, 20.12.2026). Am iPhone zu prüfen, noch im Testkonto.
- **Fassung 0.5.1 am iPhone getestet (20.12.2026, Micha):** Prüfliste in Ordnung (Fassung und Zähler sichtbar, Wiederherstellen aus Datei über OneDrive mehrfach, Eingabe im Schnelleintrag übersteht den Wechsel in andere Apps, offline gespeichert kommt an, keine Meldung „App ganz schließen“). Noch offen: App mehrere Stunden im Hintergrund, danach direkt einen Schnelleintrag speichern; Micha meldet später.
- **Zuschnitt Etappe B (20.12.2026, Micha):** drei Teilschritte: 1 Workout spontan starten und erfassen, 2 Abschluss, 3 Bearbeiten fertiger Workouts und Start aus dem Verlauf. Wechsel ins echte Konto nach Teilschritt 2 (Protokoll, Bau, „Etappe B: Zuschnitt“).
- **Etappe B, Teilschritt 1 gebaut und im Browser mit dem Testkonto geprüft (20.12.2026), Fassung 0.6.0:** „Workout starten“ öffnet den Startbildschirm mit „Leeres Workout spontan starten“, Stoppuhr mit Pause und Weiter, Karte „Workout läuft · Fortsetzen“ auf der Startseite. Blöcke Einmal, Klassisch (mit Plan: Sätze und Werte vom letzten Mal) und Frei, Übung wählen oder neu anlegen, Haken mit Uhrzeit, Satzmenü, „+ Satz“/„+ Durchgang“, „+ Übung“, Ablauf „Im Wechsel“ mit Runden, „Alle abhaken“, Blockname und Notiz, Block löschen, „Zeit seit Start übernehmen“. Jede Änderung landet sofort im laufenden Eintrag, getippte Werte gebündelt. Vorläufig „Workout verwerfen“ statt Abschluss. Entscheidungen von Micha und Regeln im Protokoll (Bau, Teilschritt 1). Am iPhone zu prüfen.
- **0.6.0 am iPhone geprüft (Micha, 20.12.2026): alles funktioniert.** Zwei Rückmeldungen umgesetzt in **Fassung 0.6.1:** „Workout anlegen“ aus Etappe C vorgezogen (Blöcke vorher eintragen, Stoppuhr erst mit „Starten“, ohne „Für später speichern“), Eingabefelder bei umbrechender Beschriftung bündig.
- **0.6.1 am iPhone geprüft (Micha, 20.12.2026): passt.**
- **Etappe B, Teilschritt 2 gebaut und im Browser mit dem Testkonto geprüft (20.12.2026), Fassung 0.7.0:** „Fertig“ neben „Pause“, Abschluss „Workout beenden“ mit Dauer, Tag, Hinweis auf offene Sätze mit „Alle abhaken“, Name, Notiz, Speichern und Verwerfen; „Weiter trainieren“ (Zeit dazwischen als Pause); Blockdauer beim Speichern; „Vergessen zu stoppen“ als Frage mit Vorschlag. Entscheidungen im Protokoll (Bau, Teilschritt 2).
- **0.7.0 am iPhone geprüft (Micha, 20.12.2026): passt.** In 0.7.1 steht „Weiter trainieren“ als Knopf beim Hinweis auf offene Sätze statt oben in der Kopfzeile.
- **Wechsel ins echte Konto (20.12.2026, Micha), Fassung 0.8.0:** Die App speichert in jedem angemeldeten Konto, im Testkonto steht oben „Testkonto“. Ab jetzt laufen Teilschritt 3 und das Abnahme-Training mit echten Daten. Claude schreibt weiter nur ins Testkonto.
- **Micha ist am iPhone im echten Konto angemeldet (20.12.2026).**
- **Etappe B, Teilschritt 3 gebaut und im Browser mit dem Testkonto geprüft (21.12.2026), Fassung 0.9.0:** Fertige Workouts bearbeiten (gleiche Ansicht wie beim Trainieren, mit Speichern, Blöcke hinzufügen, Blockdauer, Dauer, Tag, Name, Notiz, Löschen) und Start aus dem Verlauf (letzte 7/30 Tage, Blöcke abwählbar, Starten oder Anpassen). Entscheidungen im Protokoll (Bau, Teilschritt 3).
- **0.9.0 am iPhone geprüft (Micha, 21.12.2026): passt.** In 0.9.1 kürzere Beschriftung auf „Workout starten“: „Leeres Workout starten“, „Workout wiederholen“ (0.9.2).
- **Etappe C beginnt vor der Abnahme von Etappe B (Micha, 21.12.2026):** Micha kann etwa eine Woche nicht trainieren. Die Abnahme von B mit einem echten Training (ein Training komplett erfasst, Stoppuhr übersteht Sperre und Schließen, Schwelle für gesammeltes Abhaken passt) wird nachgeholt. Fehler daraus haben Vorrang vor Etappe C.
- **Zuschnitt Etappe C (21.12.2026, Micha):** drei Teilschritte: 1 Vorlage anlegen und daraus starten, mit „Vorlage löschen“ (vorgezogen aus D); 2 Werte vom letzten Durchlauf mit gekennzeichneten leeren Zeilen; 3 Frage nach dem Abschluss. Knopf „Speichern“ statt „Für später speichern“. „Workout wiederholen“ wiederholt den Tag, wie er war, und bleibt mit der Vorlage verbunden (Variante A). Begründungen im Protokoll (Bau, „Etappe C: Zuschnitt“).
- **Etappe C, Teilschritt 1 gebaut und im Browser mit dem Testkonto geprüft (21.12.2026), Fassung 0.10.0:** „Workout anlegen“ mit Name und „Speichern“; Liste „Meine Workouts“ auf „Workout starten“ (noch nie gemachte oben, dann nach „zuletzt gemacht“), Blöcke abwählbar, „Anpassen“ (Ansicht „Workout anpassen“ ohne „Speichern“) und „Starten“; Werte vorerst aus der Vorlage; Workout trägt den Namen der Vorlage; Reiter „Vorlagen“ in der Verwaltung mit „Löschen“ (archiviert, wenn Workouts daraus stammen). Am iPhone zu prüfen.
- **0.10.0 am iPhone geprüft (Micha, 21.12.2026):** Rest in Ordnung. Umgesetzt in **Fassung 0.10.1:** eigener Knopf „Meine Workouts“ mit eigenem Bildschirm (zwischen „Workout anlegen“ und „Leeres Workout starten“), Rückfragen scrollen ganz ins Bild, Workouts ohne Übungen fehlen bei „Workout wiederholen“. Erklärtexte bekommen eine eigene Runde (Aufgeschoben).
- **0.10.1 am iPhone geprüft (Micha, 21.12.2026): passt.** In 0.10.2 Abstand unter „Workout verwerfen“ zum Home-Balken.
- **Etappe C, Teilschritt 2 gebaut und im Browser mit dem Testkonto geprüft (22.12.2026), Fassung 0.11.0:** Start aus „Meine Workouts“ mit den Werten vom letzten Durchlauf je Block. Beim letzten Mal nicht gemachte Sätze stehen als leere Zeile mit „○“ und blassem Vorschlag da; der Haken und „Alle abhaken“ übernehmen ihn (Protokoll, Bau, Teilschritt 2). Am iPhone zu prüfen, auch das Zeichen „○“.
- **0.11.0 am iPhone geprüft (Micha, 22.12.2026, im Testkonto):** Rückfrage zu Punkt 6 der Prüfliste („10, ○, ○“ statt drei Werten). Kein Fehler: Es war nur ein Satz abgehakt, die Prüfliste sagte nicht, dass auch Satz 1 und 2 abzuhaken sind. Die Vorschau ist unübersichtlich, auf dem Parkplatz für die Runde zu Optik und Layout.
- **Etappe C, Teilschritt 3 gebaut und im Browser mit dem Testkonto geprüft (22.12.2026), Fassung 0.12.0:** Nach dem Speichern fragt die App bei spontanem oder geändertem Workout „Als Vorlage speichern?“ (Protokoll, Bau, Teilschritt 3). Damit ist Etappe C vollständig gebaut.
- **0.12.0 am iPhone geprüft (Micha, 22.12.2026, im Testkonto): Prüfliste passt.** Rückfrage zu Punkt 3 war ein Missverständnis der Prüfliste, der Bildschirm ist richtig. Etappe C ist damit am iPhone geprüft.
- **Etappe D beginnt vor der Abnahme von Etappe B (Micha, 22.12.2026):** Micha kann weiter nicht trainieren. Die Abnahme von B wird nachgeholt, Fehler daraus haben Vorrang. Zuschnitt in drei Teilschritten: 1 Auswertung, 2 Vorlagen in der Verwaltung ändern und anlegen, 3 Archivieren und „je Seite“ nachträglich ändern (Protokoll, Bau, „Etappe D: Zuschnitt“).
- **Etappe D, Teilschritt 1 gebaut und im Browser mit dem Testkonto geprüft (22.12.2026), Fassung 0.13.0:** Wochenüberblick auf der Startseite und „Auswertung“ mit Summen je Monat und Jahr (Protokoll, Bau, Teilschritt 1). Am iPhone geprüft (Micha, 22.12.2026).
- **Etappe D, Teilschritt 2 gebaut und im Browser mit dem Testkonto geprüft (22.12.2026), Fassung 0.14.0:** Vorlagen in der Verwaltung ändern, umbenennen, neu anlegen. Am iPhone geprüft (Micha, 22.12.2026).
- **Etappe D, Teilschritt 3 gebaut und im Browser mit dem Testkonto geprüft (22.12.2026), Fassung 0.15.0:** Übungen und eigenständige Trainingsarten archivieren und wieder einblenden, „je Seite“ nachträglich ändern. Damit ist Etappe D fertig gebaut. Am iPhone geprüft (Micha, 22.12.2026).
- **Formate EMOM, AMRAP, For Time, Intervall, Pyramide gebaut und im Browser mit dem Testkonto geprüft (22.12.2026), Fassung 0.16.0,** Schemaversion 3 (Protokoll, Bau). Micha hat sie am iPhone im Testkonto geprüft, alle funktionieren.
- **Fassung 0.16.1 (22.12.2026):** „Zurück“ beim Anlegen eines Blocks, Pyramide mit einem Feld je Stufe. Am iPhone zu prüfen.
- **Bestwerte, Meldung bei neuen Bestwerten und Verlauf je Übung gebaut und im Browser mit dem Testkonto geprüft (22.12.2026), Fassung 0.17.0** (Datenmodell, Abschnitt 12; Protokoll, Bau). Am iPhone zu prüfen.
- **0.17.0 am iPhone geprüft (Micha, 22.12.2026): funktioniert,** der Verlauf je Übung soll übersichtlicher werden.
- **Läufe aus Garmin übernehmen gebaut und im Browser mit dem Testkonto geprüft (22.12.2026), Fassung 0.18.0** (Datenmodell, Abschnitt 13; Protokoll, Bau). Seit 0.18.1 heißt der Knopf „Daten importieren“, und die Übung lässt sich dort neu anlegen (Rückmeldung von Micha). Am iPhone zu prüfen, dann übernimmt Micha die 85 Läufe selbst ins echte Konto.
- **Diagramme je Übung gebaut und im Browser mit dem Testkonto geprüft (22.12.2026), Fassung 0.19.0** (Datenmodell, Abschnitt 12; Protokoll, Bau). Am iPhone zu prüfen.
- **0.19.0 und „Daten importieren“ am iPhone geprüft, Garmin-Läufe übernommen (Micha, 26.12.2026).**
- **Erstes echtes Training erfasst (Micha, 30.12.2026):** alle Punkte unter „Muss klappen (Abnahme Etappe B)“ abgehakt, die Abnahme bestätigt Micha noch. Notizen in der Checkliste im Vault, Anmerkungen zu Optik und Erklärtexten als Screenshots im Projektordner (`01_Design\Screenshots`).
- **Zeiten im Training überarbeitet und im Browser mit dem Testkonto geprüft (31.12.2026), Fassung 0.20.0:** Blockdauer verkraftet spät gesetzte Haken, „Zeit übernehmen“ ab Blockbeginn, Pausenzeit sichtbar, Haken ohne Uhrzeit (Protokoll, Bau). Fehler aus Michas Prüfung am iPhone (zweiter Block ohne Dauer) mit 0.20.1 behoben, erneut zu prüfen.
- **Erklärtexte gestrichen und gekürzt, im Browser mit dem Testkonto geprüft (31.12.2026), Fassung 0.21.0** (Protokoll, Bau). Der Tag eines Workouts lässt sich nur noch unter „Bearbeiten“ ändern (Datenmodell, Abschnitt 8). Am iPhone zu prüfen.
- **0.21.0 von Micha angesehen (31.12.2026):** sieht erstmal gut aus.
- **Optik und Orientierung gebaut und im Browser mit dem Testkonto geprüft (31.12.2026), Fassung 0.22.0,** Schemaversion 4 (Datenmodell, Abschnitte 6, 12, 13; Protokoll, Bau). Am iPhone zu prüfen.
- **0.22.0 am iPhone geprüft (Micha, 31.12.2026): passt.**
- **Grease the Groove mit mehreren Übungen und „Für heute beenden“ gebaut und im Browser mit dem Testkonto geprüft (31.12.2026), Fassung 0.23.0,** Schemaversion 5 (Datenmodell, Abschnitt 8; Protokoll, Bau). Am iPhone zu prüfen. Damit sind alle vier Schritte vom 31.12.2026 gebaut.
- **0.23.0 am iPhone geprüft (Micha, 31.12.2026): passt. Etappe B abgenommen (Micha, 31.12.2026).** In 0.23.1 heißt der Schalter im Schnelleintrag „Grease the Groove“ statt „Über den Tag sammeln“ (Protokoll, Bau).
- **Design E entschieden (Micha, 01.01.2027):** Das neue Aussehen liegt in `01_Design\Uebergabe-Design-E`, Plan und Entscheidungen stehen im Protokoll (Bau, 01.01.2027). **Schritt 2, die Grundlage, ist gebaut (Fassung 0.24.0),** im Browser mit dem Testkonto hell und dunkel geprüft und am 01.01.2027 veröffentlicht.
- **0.24.0 am iPhone geprüft (Micha, 01.01.2027): passt alles,** das App-Symbol ist neu angelegt.
- **Design E, Schritt 3, Runde Training gebaut und veröffentlicht (01.01.2027), Fassung 0.25.0:** laufendes Training, Blöcke nach Uhr und „Training beenden“, im Browser mit dem Testkonto geprüft. Begründungen im Protokoll (Bau, 01.01.2027).
- **0.25.0 und 0.25.1 am iPhone geprüft (Micha, 01.01.2027): passt,** der Schleier bei „Training beenden“ ist weg.
- **Design E, Schritt 3, Runde Training vorbereiten gebaut und veröffentlicht (01.01.2027), Fassung 0.26.0:** „Workout starten“, „Meine Workouts“, „Neuer Block“, „Übung wählen“, Sätze und Werte, Vorgaben, dazu das Datum als „Di, 29. Dez.“. Im Browser mit dem Testkonto hell und dunkel geprüft. Begründungen im Protokoll (Bau, 01.01.2027).
- **0.26.0 am iPhone geprüft (Micha, 01.01.2027): passt alles.**
- **Design E, Schritt 3, Runde Übersicht und Eintragen gebaut und veröffentlicht (01.01.2027), Fassung 0.27.0:** Übersicht mit Wochenleiste, Karte „Grease the Groove“, großer Dauer beim laufenden Training und Sicherungshinweis nur bei Bedarf; Schnelleintrag und „Grease the Groove“ bearbeiten in Karten. Im Browser mit dem Testkonto geprüft. Begründungen im Protokoll (Bau, 01.01.2027).
- **0.27.0 am iPhone geprüft (Micha, 01.01.2027): passt alles.**
- **Design E, Schritt 3, Runde Nachsehen und pflegen gebaut und veröffentlicht (01.01.2027), Fassung 0.28.0:** Verlauf, Auswertung, Seite einer Übung, Übungsliste unter „Verwalten“ und die Formulare für Übung und Trainingsart. Im Browser mit dem Testkonto geprüft. Begründungen im Protokoll (Bau, 01.01.2027). Damit sind alle 22 Entwürfe eingebaut.
- **0.28.0 am iPhone geprüft (Micha, 01.01.2027): passt alles.**
- **Design E, Schritt 4 gebaut und veröffentlicht (01.01.2027), Fassung 0.29.0:** Bildschirme ohne eigenen Entwurf: Anmeldung, die Reiter „Trainingsarten“, „Workouts“ und „Sicherung“, Wiederherstellen, Daten importieren, „Workout anlegen“, „Workout anpassen“, „Workout bearbeiten“, „Training bearbeiten“ und „Als Workout speichern?“. Begründungen im Protokoll (Bau, 01.01.2027).
- **0.29.0 am iPhone geprüft (Micha, 01.01.2027):** passt, bis auf zwei Kleinigkeiten. Behoben in 0.29.1: Das Datumsfeld ragte rechts über die Karte, „Speichern“ beim Anlegen eines Workouts ist schmaler.
- **0.29.1 am iPhone geprüft (Micha, 01.01.2027):** Datumsfeld passt. Die Knöpfe unten sollen gleich breit sein, umgesetzt in 0.29.2.
- **0.29.2 am iPhone geprüft (Micha, 01.01.2027): passt alles.** Schritt 4 ist damit abgenommen.
- **App-Symbol neu (01.01.2027), Fassung 0.30.0:** Figur im Liegestütz, dunkelgrün auf hellem Grün (Micha). Damit ist Design E fertig gebaut. Begründungen im Protokoll (Bau, 01.01.2027).
- **0.30.0 am iPhone:** neues Symbol im Teilen-Menü, beim Ablegen aber nicht. In 0.30.1 heißen die Bilder anders, die Anmeldeseite zeigt die Fassung (01.01.2027).
- **0.30.1 am iPhone:** Aus Firefox abgelegt erscheint nur ein „F“, das ist ein bekannter Fehler in Firefox (Protokoll, Bau, 01.01.2027).
- **Über Safari abgelegt stimmt das Symbol (Micha, 01.01.2027). Design E ist abgeschlossen.**
- **Etappen C und D abgenommen, Version 0 ist fertig (Micha, 01.01.2027), Fassung 0.30.1.**
- **Nächster Schritt:** Micha trainiert einige Wochen im echten Konto und sammelt, was hakt. Keine neuen Funktionen bis dahin, Fehler haben Vorrang. Danach prüfen: Grenzwerte der Stoppuhr, Frage „Als Workout speichern?“, was wirklich fehlt.

## Einstieg

**Bau (Code-Bereich der Claude-App):** Neue Sitzung, „Dieser Computer“, Ordner `C:\Users\micha\Code\fitnesstagebuch`. Claude Code liest `CLAUDE.md` von selbst. Erster Satz z. B.: „Etappe A, weiter beim nächsten offenen Schritt im Projektstatus.“

**Planung und Abnahme (Chat-Projekt „Fitness Tagebuch“ auf claude.ai):** Der Chat liest die Dokumente aus dem GitHub-Repository.

## Wo liegt was

| Was | Ort |
|---|---|
| **Repository (gültige Fassung)** | `C:\Users\micha\Code\fitnesstagebuch`, gesichert auf GitHub. Enthält App-Code, Tests und `docs/` mit Datenmodell, Projektstatus und Durchsicht-Protokoll. Diese drei Dokumente werden nur hier gepflegt. |
| Projektordner (Design, Exporte, Technik-Tests) | `OneDrive\01_Projekte\App Fitnesstagebuch`. Der App-Code von Version 0 liegt nicht mehr in `02_App`, sondern im Repository (außerhalb von OneDrive, wegen Git und Synchronisation). |
| Datenmodell | `docs/datenmodell.md` im Repository. Im Vault bleibt der Stand v0.6 vom 26.11.2026 als Archiv, ältere Fassungen v0.2 bis v0.5 daneben. |
| Bildschirmskizzen | `…\App Fitnesstagebuch\01_Design\Bildschirmskizzen\bildschirmskizzen-v5.html` (aktuell, Stand nach Bereich 1–6; `bildschirmskizzen.html` ist Version 4, `-v1` die erste Fassung) |
| Skizze zum Durchklicken am Handy | Artifact „Fitness-Tagebuch Skizzen v5“ in claude.ai (Version 4 weiter als Artifact „Fitness-Tagebuch Skizzen“) |
| App-Code | `…\App Fitnesstagebuch\02_App` (`technik-test` und `technik-test-2` bleiben unverändert, Version 0 kommt als eigener Unterordner) |
| Exporte | `…\App Fitnesstagebuch\03_Exporte` (Testdaten in `Testexporte`) |
| Notizen zu den Technik-Tests | Vault `…\App_Fitness_Tagebuch\Technik Test` (Anleitung 2 mit Ergebnistabelle, kopierte Stati, Notizen) |
| Durchsicht der Bereiche | `docs/durchsicht-protokoll.md` (Begründung aller Entscheidungen) |
| Cloud-Datenbank | Firebase-Projekt „Fitness Tagebuch“, verwaltet über Michas bestehendes Google-Konto, Firestore Standort Frankfurt (europe-west3). Enthält derzeit nur Testdaten aus Technik-Test 2 und das Testkonto `test2@fitness.test`. Wird für Version 0 weiterverwendet. |
| Referenzcode | `docs/referenz/technik-test-2` (Kopie von Technik-Test 2: Anmeldung, Spiegelung, Service Worker, Zugriffsregeln) |
| Repositorys | GitHub `schebbs01/fitnesstagebuch` (Version 0, öffentlich, angelegt am 27.11.2026) und `schebbs01/fitnesstagebuch-test-2` (Nachweis, bleibt), Adresse `https://schebbs01.github.io/fitnesstagebuch-test-2/`. Neue Repositorys müssen in der Claude-App auf GitHub einzeln freigegeben werden, sofern dort nicht „All repositories“ gewählt ist. |

Hinweis: OneDrive-Dateien, die nur in der Cloud liegen, kann Claude nicht lesen („Immer auf diesem Gerät behalten“).

## Fahrplan

Version 0 in vier Etappen. Jede ist am iPhone ausprobierbar und wird dort abgenommen, bevor die nächste beginnt. Keine Termine. Einzelheiten und Abnahmepunkte im Datenmodell, Abschnitt 15.

| Etappe | Inhalt | Konto | Stand |
|---|---|---|---|
| **A Fundament und Einzelerfassung** | Anmeldung, Spiegelung, Schemaversion mit Kopie vor Schemaänderung, Sicherungszeile, Reiter „Sicherung“ mit Export und Wiederherstellen; Trainingsarten und Übungen (inkl. zweite Übung einer eigenständigen Trainingsart); Schnelleintrag; Grease the Groove; einfache Startseite; Verlaufsliste mit Bearbeiten und Löschen | Testkonto | abgenommen (28.11.2026, Fassung 0.5.0) |
| **B Training erfassen** | zuerst: App nach Verlust des Datenbankzugangs im Hintergrund wieder lauffähig (gebaut, 0.5.1); laufendes Workout, Stoppuhr, „Vergessen zu stoppen“, Formate, Ablauf, Satzmenü, Abhaken mit Uhrzeit, Blockdauer, Abschluss, Bearbeiten, Start aus dem Verlauf | danach **echte Nutzung** im echten Konto | abgenommen (31.12.2026, Fassung 0.23.0) |
| **C Vorlagen** | „Für später speichern“ (Workout anlegen schon in B, 0.6.1), „Meine Workouts“, Anpassen, Werte vom letzten Durchlauf, Frage nach dem Abschluss, Vorlage löschen (aus D vorgezogen) | echtes Konto | abgenommen (01.01.2027), am iPhone im Testkonto geprüft (22.12.2026, Fassung 0.12.0) |
| **D Auswertung und Verwaltung** | Wochenüberblick, Summentabelle Monat/Jahr, vollständige Verwaltung mit Lösch- und Archivregeln | echtes Konto | abgenommen (01.01.2027), am iPhone im Testkonto geprüft (22.12.2026, Fassung 0.15.0) |

Rechenregeln (Aufwärmsatz, je Seite, nicht abgehakt, Summen) laufen ab Etappe A als automatische Tests mit.

**Handgriffe von Micha:**

- Vor Etappe A: Git für Windows und Node.js (LTS) installieren. Erledigt.
- Zu Beginn von Etappe A: die 8 Testeinträge (`eintraege`) im echten Konto in der Firebase-Konsole löschen. Danach die Test-App „T2“ vom Home-Bildschirm löschen. Erledigt (27.11.2026). Die Konten in Authentication bleiben bestehen: Testkonto für Etappe A, echtes Konto ab Etappe B.
- Wechsel ins echte Konto: erledigt mit Fassung 0.8.0 (20.12.2026), `NUR_KONTO` in `js/version.js` ist `null`.
- Nach Version 0, falls die Lauf-Historie übernommen wird: frischen Export aus Garmin ziehen.

## Plan bis zum Jahreswechsel

Entschieden mit Micha am 22.12.2026. Ziel: im neuen Jahr mit der fertigen App starten. **Die Daten sind Richtwerte, keine harte Deadline.** „Einige Wochen normal benutzen“ vor der Optik entfällt.

| Richtwert | Inhalt |
|---|---|
| bis 26.12. | Formate EMOM, AMRAP, For Time, Intervall, Pyramide (aus Version 1 vorgezogen) |
| 27. und 28.12. | Bestwerte mit Hinweis auf neue Bestwerte, Verlauf je Übung, Übernahme der Läufe aus Garmin |
| sobald Micha trainieren kann | ein bis zwei echte Trainings im echten Konto (Abnahme Etappe B), Fehler daraus haben Vorrang |
| 29. und 30.12. | Optik und Layout, Erklärtexte, Vorschau; ab hier keine neue Funktion mehr |
| 31.12. | Puffer |

Später: Vergleich von Zeiträumen und gleichen Workouts, Aufteilung der Dauer nach Format, CSV-Export zum Lesen.

## Anforderungen an Version 0 aus den Technik-Tests

Sind im Datenmodell enthalten. Hier als Prüfliste für den Bau.

- Beim Start dauerhaften Speicher anfordern. Warnen nur, wenn er fehlt und gleichzeitig Änderungen noch nicht gesichert sind.
- Export-Knopf öffnet direkt den Speichern-Dialog („Herunterladen“), nicht das Teilen-Menü.
- Exportdatei nach Datum sortiert schreiben.
- Wiederherstellen bringt alle Trainingsdaten und Einstellungen zurück, keine Gerätestatistik.
- Abmelden nur, wenn alles gesichert ist.
- Vor jeder Schemaänderung automatisch eine Vollkopie in Firebase ablegen.
- Ein Eintrag samt Blöcken und Sätzen als ein Firestore-Dokument, wegen des Lesekontingents.
- Vorbefüllte Felder beim Antippen ganz markieren, damit die erste Eingabe sie ersetzt. In Etappe A am iPhone prüfen.
- „Letzte Anmeldung mit Passwort“ aus Firebase gilt für das Konto, nicht für das Gerät. Taugt nicht als Gerätenachweis.

## Entschieden

Begründungen im Durchsicht-Protokoll, Regeln im Datenmodell.

### Plattform und Daten

- Web-App statt nativer App (kein Mac), Start auf dem iPhone. Installation auf den Home-Bildschirm über Safari: Firefox setzt dabei statt des Symbols nur den Anfangsbuchstaben ein (01.01.2027, Protokoll, Bau).
- Daten lokal und automatisch in Firebase gespiegelt (Firestore, Standort Frankfurt). Cloud-Speicherung der Trainingsdaten ist in Ordnung. Ersetzt „Daten lokal, Sicherung als Datei nach OneDrive“ (Bereich 7).
- Anmeldung in der App mit E-Mail und Passwort. Firebase-Projekt über das bestehende Google-Konto mit Bestätigung in zwei Schritten. Daten je Konto getrennt, damit eine spätere Öffnung für andere ohne Umbau möglich bleibt.
- Spiegelung ist keine Sicherung: automatische Vollkopie vor jeder Schemaänderung. JSON-Export nach Belieben über „Herunterladen“, ohne Erinnerung. Wiederherstellen aus Datei oder Kopie ab Etappe A, ersetzt den Bestand nach Vorschau.
- Startseite zeigt den Stand der Spiegelung, Reiter „Sicherung“ in der Verwaltung. Kein „Alle Daten löschen“ in Version 0, Etappe A läuft im Testkonto.
- Ein Eintrag (Workout, Schnelleintrag, Grease-the-Groove-Tag) ist ein Dokument. Schemaversion in `meta/zustand`. Datum als Kalendertag. Entwurf vor dem Starten nur auf dem Gerät (Bereich 8).
- Garmin-Import nicht in Version 0, Läufe werden manuell eingetragen. Puls und andere Uhrwerte geparkt.

### Grundbegriffe

- **„Trainingsart“** statt „Aktivität“ (Bereich 8). Eine Trainingsart je Übung, Querschnitte wie „Kettlebell“ später über Schlagworte.
- Eigenständige Trainingsarten (Laufen) mit versteckter Übung. Sie können in Version 0 eine zweite Übung bekommen (Intervalllauf), mit Rückfrage und Namensfeld, ohne Weg zurück (Bereich 8).
- Messgrößen Gewicht, Wiederholungen, Distanz, Dauer, überall in dieser Reihenfolge. Freie Messgrößen nicht in Version 0.
- je Seite nur an der Übung. Einseitige und beidseitige Ausführung sind zwei Übungen. Beim Ändern fragt die App, ob auch die bisherigen Einträge mitgeändert werden.
- Aufwärmsatz wird an einem gemachten Satz markiert, im Menü „…“ der Satzzeile, auch nachträglich.

### Erfassen

- Durchgang zählt nur, wenn abgehakt, gespeichert mit Uhrzeit. Offene Zeilen sind Plan und werden beim Abschluss verworfen.
- Formate in Version 0: `einmal`, `klassisch` (jede Übung, auch Dauer), `frei` (dauerhafter Notausgang). Ablauf am Block `nacheinander` oder `im_wechsel`. Notiz an jedem Block und am Workout.
- Blockdauer aus den Uhrzeiten der Haken, beim Abschluss berechnet und gespeichert, von Hand korrigierbar, keine bei gesammeltem Abhaken.
- „Alle abhaken“ je Block und im Abschluss. Warnung nennt die offenen Übungen. Rückfrage „Vergessen zu stoppen“ nach 3 Stunden bzw. 1 Stunde Pause.
- Fertige Einträge lassen sich bearbeiten und löschen.
- Schnelleintrag mit letzter Übung und letzten Werten vorbefüllt (2 Tipps). Vorbefüllte Werte werden durch die erste Eingabe ersetzt, in allen vorbefüllten Feldern. Normale Schnelleinträge werden nie zusammengeführt.
- Grease the Groove als Tageszähler: Start im Schnelleintrag, Karte mit +-Knopf und Link „Sätze bearbeiten“ auf der Startseite, ein Eintrag pro Tag, Ende um Mitternacht oder mit „Für heute beenden“, mehrere Übungen möglich, kein Tagesziel.
- „Workout anlegen“ ist für bevorstehende Workouts. Ganze Trainings nachtragen geht über Starten und Korrektur von Tag und Dauer beim Abschluss.
- Nachträgliches Korrigieren ist für Ausnahmen da, kein regelmäßiger Umweg.

### Vorlagen

- Vorlage nur auf ausdrückliche Wahl, Name optional. Wege: „Für später speichern“ beim Anlegen oder Frage nach dem Abschluss („Vorlage aktualisieren“ / „Neue Vorlage anlegen“), nur bei spontanem Workout oder geändertem Aufbau.
- „Anpassen“ vor dem Start ändert nur das heutige Workout, nie die Vorlage. Die Stoppuhr startet erst mit „Starten“.
- Start: Aufbau aus der Vorlage, Werte vom letzten Durchlauf. Damals nicht gemachte Sätze als leere, gekennzeichnete Zeile mit Platzhalter, keine 0. Nach einer Änderung in der Verwaltung gelten einmal deren Werte.
- „Meine Workouts“ nach „zuletzt gemacht“ sortiert, noch nie gemachte oben. Start aus dem Verlauf: letzte 7 Tage, erweiterbar auf 30, ohne Schnelleinträge und Grease the Groove.

### Verwaltung

- Vorlagen in der Verwaltung vollständig änderbar, mit „Speichern“, „Abbrechen“ und „Löschen“, ohne „Starten“.
- Übungen und Vorlagen: ohne Verweise wirklich gelöscht, sonst archiviert. Trainingsarten nur löschbar ohne Übungen, kein eigenes Archivieren.
- Archivierte Übungen werden beim Anlegen und Suchen angeboten („wieder einblenden“) statt doppelt angelegt.

### Startseite und Auswertung

- Startseite: Grease-the-Groove-Karte oben, Wochenüberblick (Montag bis Sonntag) mit Einträgen, Trainingsdauer und Kilometern der Trainingsart mit „auf der Startseite“, „Zuletzt“ mit drei Einträgen und Weg zum Verlauf, Knopf „Auswertung“, Sicherungszeile.
- Verlaufsliste nach Datum und Monaten, jede Zeile antippbar.
- Auswertung: Summentabelle je Trainingsart und Übung, Monat und Jahr, mit Trainingsdauer und Zahl der Einträge. Höchstgewicht nur je Übung, Dauer im Satz getrennt von der Trainingsdauer bezeichnet, archivierte Übungen grau mitgezählt.

### Oberfläche

- Wege sind beschriftet: kein bloßes „›“, kein unbeschriftetes Antippen, kein langes Drücken. Ausgenommen sind die Leiste unten und der Knopf „+ …“ bei Grease the Groove.
- Eingeben muss schneller gehen als Schreiben auf Papier.
- Keine Skizze Version 6. Für den Bau gelten Datenmodell und Skizze v5, bei Abweichung das Datenmodell.
- Bau im Code-Bereich der Claude-App. Repository außerhalb von OneDrive, gesichert auf GitHub. Die Dokumente im Repository sind die gültige Fassung (26.11.2026).

## Offene Fragen

Werden beim Bau oder beim Benutzen geklärt (Datenmodell, Abschnitt 16).

- Zahl der automatischen Kopien vor Schemaänderungen: drei (festgelegt 27.11.2026).
- Stört es, dass die App für eine Schemaumstellung auf Netz wartet? Nein (28.11.2026).
- Greift das Markieren vorbefüllter Felder am iPhone zuverlässig? Ja, Namensfelder und Zahlenfelder (28.11.2026).
- Schalter für Grease the Groove im Schnelleintrag oder eigener Knopf auf der Startseite? Bleibt im Schnelleintrag (28.11.2026).
- Schwelle für gesammeltes Abhaken (Vorschlag 10 Sekunden)? Etappe B.
- Reicht „Alle abhaken“, damit das Nachtragen nicht nervt? Stand 07.11.: bisher nicht gebraucht.
- Passt die Regel, wann nach dem Abschluss nach einer Vorlage gefragt wird? Etappe C.
- Bezeichnung für „Dauer im Satz“ in der Auswertung? „Übungszeit“ (Micha, 22.12.2026).
- Grenzwerte der Stoppuhr (3 Stunden, 1 Stunde) nach den ersten Wochen prüfen.

## Aufgeschoben

| Thema | Wann wieder anschauen |
|---|---|
| Formate EMOM, AMRAP, For Time, Intervall, Pyramide | vorgezogen, siehe „Plan bis zum Jahreswechsel“ |
| Bestwerte (mit Hinweis auf neue), Verlauf je Übung | gebaut (22.12.2026, Fassung 0.17.0) |
| Zeitraumvergleich, Vergleich gleicher Workouts, Aufteilung der Dauer nach Format | wenn Daten aus mehreren Monaten da sind; wirkt rückwirkend |
| Freie Messgrößen | nach Version 0 prüfen, ob überhaupt nötig |
| Schlagworte (z. B. „alle Kettlebell-Übungen“) | wenn die Auswertung danach fragt; wirkt rückwirkend |
| Ungleiche Seiten (links/rechts getrennt) | wenn es vorkommt |
| Block-Vorlagen (einzelnen Komplex in beliebiges Workout einfügen) | nach Version 0, falls vermisst |
| Option „nur einmal“ für Vorlagen | wenn „Meine Workouts“ zu lang wird; durch „Vorlage nur auf Wahl“ weniger dringend |
| Übungen zusammenführen | wenn Doppelte auftauchen |
| Trainingsart samt Übungen ausblenden | wenn das Einzeln-Archivieren der Übungen nervt |
| Verlauf filtern und durchsuchen | wenn die Liste lang wird |
| Grease the Groove mit mehreren Übungen gleichzeitig | gebaut (31.12.2026, Fassung 0.23.0) |
| Start, Ende und Pausen einzeln korrigieren | nach Version 0, falls Dauer und Tag nicht reichen |
| App für andere Nutzer öffnen | technisch vorbereitet; erst bei konkretem Bedarf, mit Rechtsklärung |
| „Alle Daten löschen“ / Konto löschen | erst bei Öffnung für andere Nutzer |
| Auswertung am PC | nach Version 0; durch die Spiegelung möglich |
| Einmalige Übernahme der Läufe aus Garmin | gebaut (22.12.2026, Fassung 0.18.0); Export liegt nie im Repository (öffentlich) |
| Puls und andere Uhrwerte aus Garmin | geparkt; erst wenn der Puls in der App konkret fehlt. Später über die Uhrzeiten der Einträge auch rückwirkend zuordenbar |
| CSV/Markdown-Export zum Lesen | Version 1 |
| Intervall-Timer mit Ton und Ansage der nächsten Übung | später |
| Runde zu Erklärtexten: welche Hinweise unter Knöpfen und Aktionen wirklich helfen, Rest kürzen oder streichen (Micha, 21.12.2026) | erledigt (31.12.2026, Fassung 0.21.0) |
| Runde zu Optik und Layout, darin Optik des Hakens (wirkt ausgegraut) und Zeichen für „letztes Mal nicht gemacht“ | nach Etappe B, wenn ein paar Wochen echte Trainings erfasst sind |
| Diagramme, Volumen (Wdh × Gewicht), HealthKit | nicht geplant |

## Nachweise

### Technik-Test 1 (10.10.–21.10.2026): bestanden

- Installation aus Firefox auf den Home-Bildschirm funktioniert. Die Statusanzeige meldet „Safari“, weil installierte Web-Apps auf dem iPhone immer mit der Safari-Engine laufen.
- Daten überleben 11 Tage ohne Öffnen: alle 5 Einträge da, kein Warnhinweis.
- Neuinstallation mit Import: alle 5 Einträge identisch zurück, nichts doppelt.
- Nach der Neuinstallation war „Speicher dauerhaft“ zunächst „nein“, erst nach manuellem Anfordern „ja“. In der ersten Test-App nach knapp vier Wochen weiter „ja“ (08.11.2026), danach gelöscht.
- Export: OneDrive erscheint im Teilen-Menü nicht. Funktionierender Weg: „Herunterladen“, dann in OneDrive speichern. Testexporte vom 10.10. und 21.10. in `03_Exporte\Testexporte`.
- Der Import übernahm nur die Einträge, nicht die Zusatzangaben. Einträge standen nach ID sortiert, nicht nach Zeit. Der Zeitpunkt „letzter Export“ wurde beim Auslösen gesetzt, nicht beim Sichern.
- Stoppuhr läuft weiter bei gesperrtem Bildschirm, bei geschlossener App und bei beidem zusammen.
- Offline (Flugmodus): App startet normal, Erfassen und Stoppuhr funktionieren.

### Skizze im Training (21.10.2026)

Bildschirmskizze Version 4 im Training benutzt. Die grundsätzliche Bedienung passt. Gefehlt hat nur Grease the Groove. Skizze Version 5 (08.11.2026) setzt die Bereiche 1 bis 6 um, am iPhone noch nicht ausprobiert.

### Technik-Test 2 (08.11.–26.11.2026): bestanden

Anleitung mit Ergebnistabelle im Vault (`Technik Test\ANLEITUNG 2.md`), kopierte Stati von Tag 8 und Tag 15 daneben. Alle Fragen mit „ja“, ohne Abweichungen.

- Anmeldung hält an Tag 8 (16.11.) und am letzten Testtag (26.11., nach 18 Tagen) ohne neue Anmeldung.
- Spiegelung online in Sekunden. Offline erfasst, geändert und gelöscht, nach Schließen der App und Netzrückkehr korrekt nachgeliefert.
- Offline-Start mit Anmeldung, Stoppuhr bei Sperre und geschlossener App (Schritt verkürzt mit 42 Sekunden statt etwa 2 Minuten, unkritisch wegen Test 1).
- Lesen und Schreiben am PC, Zugriffsschutz gesperrt, Testkonto sieht keine fremden Daten.
- Wiederherstellen nach Neuinstallation nur durch Anmelden: alle 8 Einträge zurück, nichts doppelt.
- JSON-Export funktioniert (`03_Exporte\Testexporte\ft-test2-2026-11-26-1755.json`, nach Datum sortiert).
- „Speicher dauerhaft“ durchgehend „ja“.
- „Letzte Anmeldung mit Passwort“ sprang am 08.11. von 12:06 auf 12:12, vermutlich durch die Anmeldung am PC. Gilt für das Konto, nicht für das Gerät.

### Durchsicht (21.10.–26.11.2026)

Acht Bereiche, je ein Chat, Ergebnisse in `claude/Durchsicht-Protokoll.md`: 1 Grundbegriffe, 2 Training erfassen, 3 Einzelerfassung, 4 Vorlagen, 5 Verwaltung, 6 Startseite und Auswertung, 7 Datensicherung, 8 Abschluss.
