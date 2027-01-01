# Durchsicht-Protokoll Fitness-Tagebuch

Angelegt: 21.10.2026. Ziel: alle Bereiche der App einzeln durchgehen, den Bestand zusammenfassen, ihn mit der Erfahrung aus dem Training abgleichen und entscheiden, was bleibt, sich ändert und in Version 0 kommt. Ein Chat pro Bereich.

**Abgeschlossen am 26.11.2026.** Ergebnis ist das Datenmodell v0.6 (Fassung für Version 0), im Repository als `docs/datenmodell.md`. Es ist ab jetzt die Vorgabe für den Bau. Dieses Protokoll bleibt als Begründung der Entscheidungen. Entscheidungen, die während des Baus fallen, kommen unten in den Abschnitt „Bau“.

## Spielregeln

- **Ablauf jedes Chats:** 1. Bestand (was steht in Datenmodell und Skizzen) → 2. Prüfung (passt das zur Erfahrung, was fehlt, was ist zu viel) → 3. Entscheidung (bleibt, ändert sich, Version 0 oder später) → 4. Festhalten in diesem Protokoll.
- **Jeder Chat schreibt sein Ergebnis hier hinein,** bevor er endet. Neue Chats kennen die vorigen nicht, das Protokoll ist das Gedächtnis.
- **Das Datenmodell wird erst in Bereich 8 überarbeitet,** einmal als Fassung für Version 0. Keine Zwischenfassungen nach jedem Chat.
- Neue Ideen, die nicht zum aktuellen Bereich gehören, kommen unten unter „Parkplatz“.
- **Nachträgliches Korrigieren ist für Ausnahmen da, kein regelmäßiger Umweg** (festgehalten in Bereich 4). Die App soll Workarounds abschaffen, nicht neue einführen. Vorschläge nach dem Muster „läuft schon, danach korrigieren“ sind keine Lösung für den Normalfall.
- **Wege in der Oberfläche sind beschriftet** (festgehalten in Bereich 6). Kein bloßes „›“, kein unbeschriftetes Antippen einer Karte, kein langes Drücken.

## Einstieg in einen neuen Chat

Zuerst die beiden Projektordner freigeben (OneDrive `01_Projekte\App Fitnesstagebuch` und Vault `01_Projekte\App_Fitness_Tagebuch`). Dann:

> Durchsicht Fitness-Tagebuch, Bereich [Nr. und Name]. Lies `claude/Durchsicht-Protokoll.md` und `claude/Projektstatus.md`, dazu im Vault das Datenmodell v0.5 und im Projektordner die Bildschirmskizzen (Version 4). Arbeite nach den Spielregeln im Protokoll.

*Seit Bereich 8 nicht mehr nötig. Für den Bau gilt der Einstieg im Projektstatus.*

## Reihenfolge und Stand

| Nr. | Bereich | Inhalt | Stand |
|---|---|---|---|
| 1 | Grundbegriffe | Aktivität, Übung, Messgrößen, je Seite, Aufwärmsatz | erledigt (21.10.2026) |
| 2 | Training erfassen | Workout starten, Blöcke, Formate, Abhaken, Stoppuhr, Abschluss | erledigt (07.11.2026) |
| 3 | Einzelerfassung | Schnelleintrag, Grease the Groove (neu) | erledigt (07.11.2026), ergänzt 26.11.2026 |
| 4 | Vorlagen | Workout anlegen, Meine Workouts, Start aus dem Verlauf | erledigt (07.11.2026) |
| 5 | Verwaltung | Übungen, Aktivitäten, gespeicherte Workouts | erledigt (07.11.2026) |
| 6 | Startseite und Auswertung | Wochenüberblick, letzte Einträge, Summentabelle | erledigt (07.11.2026) |
| 7 | Datensicherung | Export, Import, Löschen, Anforderungen aus dem Technik-Test | erledigt (26.11.2026) |
| 8 | Abschluss | Datenmodell für Version 0, Umfang, Bau-Etappen, Fahrplan, Projektstatus neu ordnen | erledigt (26.11.2026) |

## Ausgangslage (vor Bereich 1)

- Technik-Test vollständig bestanden, inklusive Stoppuhr (läuft bei Sperre und geschlossener App weiter) und Offline-Betrieb (21.10.2026).
- Bildschirmskizze Version 4 im Training benutzt: Die grundsätzliche Bedienung passt. Gefehlt hat nur Grease the Groove.
- Vorschlag aus dem Planungschat, in Bereich 8 zu entscheiden: Version 0 in vier Etappen bauen (A Grundgerüst, Export/Import, Übungen, Schnelleintrag · B Training erfassen · C Vorlagen · D Startseite, Auswertung, Verwaltung) und schon nach Etappe B echt nutzen.

## Ergebnisse je Bereich

### 1 Grundbegriffe

Durchgesehen am 21.10.2026 (Datenmodell v0.5, Abschnitte 5–7 und 10, Skizze Version 4 einschließlich Code).

**Entschieden:**

- **Freie Messgrößen nicht in Version 0.** Es gibt derzeit keine Übung, die sich mit Wiederholungen, Gewicht, Dauer und Distanz nicht erfassen lässt. Nach Version 0 grundsätzlich prüfen, ob sie überhaupt noch eingebaut werden (Parkplatz).
- **Distanz:** Speichern weiter in Metern. Anzeige unter 1 km in m, ab 1 km in km mit bis zu zwei Nachkommastellen. Grund: Die Skizze rundet auf eine Nachkommastelle (250 m → „0,3 km“), Strecken unter 1 km kommen vor.
- **Reihenfolge der Messgrößen** überall gleich, wie in der Workout-Zeile der Skizze: Gewicht, Wiederholungen, Distanz, Dauer. Die Skizze nutzt im Schnelleintrag noch eine andere Reihenfolge.
- **je Seite nur an der Übung**, nicht pro Eintrag änderbar (abweichend von v0.5, Abschnitt 10). Wer eine Übung einseitig und beidseitig macht, legt zwei Übungen an: „Kettlebell Swing“ (20 Swings = 20 Wdh) und „Einarmiger Swing“ (je Seite, 10 je Seite = 20 in der Summe). Der Wert wird trotzdem in die Übung im Block kopiert, damit eine spätere Änderung an der Übung keine alten Summen verschiebt. Ungleiche Seiten (v0.5, offener Punkt 7) bleiben für später. *Ergänzt in Bereich 5: Beim Ändern fragt die App, ob die bisherigen Einträge mitgeändert werden.*
- **Aufwärmsatz:** Der Knopf „+ Aufwärmsatz“ unter jeder Übung entfällt. Stattdessen lässt sich ein gemachter Satz als Aufwärmsatz markieren, auch nachträglich im Verlauf. Derzeit werden keine Aufwärmsätze gemacht, das kann sich ändern. Die Rechenregel bleibt (zählt nicht in Summen, Höchstgewicht und Bestwerten). Wo das Markieren sitzt, klärt Bereich 2.
- **Eine Aktivität je Übung bleibt.** Mehrfachzuordnung (z. B. Krafttraining und Kettlebell) wird nicht eingebaut, weil sich die Summen je Aktivität sonst überschneiden und jede Übung beim Anlegen mehr Tipps kostet. „Kettlebell“ wird später ein **Schlagwort**. Schlagworte sind nicht in Version 0 nötig: Weil alle Einträge per ID auf die Übung verweisen, wirkt ein später vergebenes Schlagwort rückwirkend auf alle alten Einträge.
- **Faustregel für Aktivitäten** (ins Datenmodell aufnehmen): Eine eigene Aktivität lohnt sich, wenn ihre Zahlen nicht in eine andere Summe gehören. Beispiel: Sprünge beim Seilspringen sollen nicht in die Wiederholungen von Krafttraining zählen.
- **`tempo_mindestdistanz_m` nicht in Version 0**, weil es nur für Bestwerte gebraucht wird (Version 1).

**Für Bereich 2 vorgemerkt:**

- Format Klassisch muss **jede** Übung zulassen, auch reine Dauer-Übungen (Plank 3 × 45 s, Seitstütz 3 × 30 s je Seite). Die Skizze lässt in Klassisch nur Übungen mit Wiederholungen oder Gewicht zu.
- Aufwärmsatz markieren: Vorschlag ist ein kleines Menü an der Satzzeile („Als Aufwärmsatz markieren“, „Löschen“). Kein langes Drücken, weil das in iPhone-Web-Apps schlecht auffindbar ist und mit der Textauswahl kollidiert.

**Für Bereich 8 vorgemerkt (Datenmodell für Version 0):**

- **Begriff „Aktivität“:** Vorschlag „Trainingsart“ prüfen und festlegen. Gründe: Die Skizze muss „Aktivität“ erklären, und bei Garmin heißt jede einzelne Aufzeichnung „Aktivität“ (Verwechslung beim späteren Import). „Sportart“ passt schlecht zu „Aufwärmen“. Bis dahin heißt es weiter „Aktivität“. *Entschieden in Bereich 8: „Trainingsart“.*
- Eigenständige Aktivität über das Feld `eigenstaendig` erkennen, wie in v0.5. Die Skizze erkennt es über den gleichen Namen, und das funktioniert nach einem Umbenennen nicht mehr.
- Aus der Fassung für Version 0 streichen bzw. als „später“ kennzeichnen: freie Messgrößen, `tempo_mindestdistanz_m`, `je_seite` pro Eintrag änderbar.

### 2 Training erfassen

Durchgesehen am 29.10. und 07.11.2026 (Datenmodell v0.5, Abschnitte 1, 3, 8–10, 16–17, Skizze Version 4 einschließlich Code für laufendes Workout und Abschluss).

**Entschieden (alles Version 0):**

- **Klassisch lässt jede Übung zu,** auch reine Dauer-Übungen. Das Planblatt zeigt nur die Messgrößen der Übung. Dauer überall einheitlich als m:ss (die Skizze sagt im Planblatt „Sekunden“, in der Zeile „Min“).
- **Menü „…“ an jeder Satzzeile** mit „Als Aufwärmsatz markieren/aufheben“ und „Löschen“. Gleich beim Anlegen, im laufenden Workout und beim nachträglichen Bearbeiten. Behebt nebenbei eine Lücke der Skizze: Im laufenden Workout ließ sich keine Zeile löschen.
- **Gespeicherte Workouts lassen sich bearbeiten.** Die Skizze kann ein fertiges Workout nicht mehr öffnen. Das widerspricht dem Grundsatz „jeder zählende Wert ist korrigierbar“ und der Entscheidung aus Bereich 1 (Aufwärmsatz nachträglich markieren). Ein gespeichertes Workout öffnet sich in derselben Ansicht wie das laufende, nur ohne Stoppuhr. Werte, Haken, Satzmenü, Dauer, Tag, Name und Notiz sind änderbar, dazu Löschen des ganzen Workouts. Von wo man es öffnet, klärt Bereich 6. *Geklärt in Bereich 6: aus der Verlaufsliste und aus „Zuletzt“ auf der Startseite.*
- **Drei Formate bleiben:** Einmal, Klassisch, Frei. Frei ist laut Modell der dauerhafte Notausgang, kein Platzhalter. EMOM, AMRAP usw. kommen in Version 1 dazu, Frei bleibt danach für alles, was in kein Format passt. **Jeder Block bekommt eine optionale Notiz** (`notiz` steht im Modell schon an jedem Block), nicht nur Frei.
- **Blockdauer aus den Uhrzeiten der Haken.** Jeder Durchgang speichert beim Abhaken die Uhrzeit (`abgehakt_am`, neu). Blockdauer = letzter Haken im Block minus letzter Haken im vorherigen Block, beim ersten Block minus Workout-Start. Ruhezeiten zwischen den Sätzen zählen zum Block, der Umbau zum nächsten Block nicht. Liegen die Haken eines Blocks innerhalb weniger Sekunden (gesammeltes Abhaken, Nachtragen), zeigt die App keine Blockdauer an. Von Hand überschreibbar (`dauer_quelle` = `eingegeben`). Grund für Version 0: Uhrzeiten lassen sich später nicht nachholen. Ersetzt die reine Handeingabe aus v0.5 für Klassisch und Frei. Bei Einmal bleibt die Dauer aus dem Durchgang. *Ergänzt in Bereich 8: Die Blockdauer wird beim Abschluss berechnet und gespeichert, beim Bearbeiten nicht neu berechnet. „Gesammelt“ heißt: mindestens zwei Haken, alle innerhalb von 10 Sekunden (Vorschlag, in Etappe B prüfen).*
- **„Alle abhaken“ bleibt** (je Block und im Abschluss), bisher nicht genutzt, aber für größere Workouts und das Nachtragen nötig. Abhaken je Satz hat sich im Training bewährt. Die Warnung im Abschluss nennt die offenen Übungen („Kniebeuge: 1 Satz offen“) statt nur einer Zahl, damit „Alle abhaken“ eine bewusste Wahl ist. Kein automatisches Abhaken beim Ändern eines Werts, weil Gewichte oft vorher angepasst werden.
- **Rückfrage „Vergessen zu stoppen“** nach 3 Stunden (Pause nach 1 Stunde) wie in v0.5. Nötig, weil die Stoppuhr auch bei geschlossener App weiterläuft. Start, Ende und Pausen einzeln korrigieren kommt nicht in Version 0, Dauer und Tag im Abschluss reichen.
- **Ablauf am Block: `nacheinander` oder `im_wechsel`** (neues Feld `ablauf`, Voreinstellung `nacheinander`, Schalter im Block). Im Wechsel zeigt die App die Zeilen nach Runden (Runde 1: Push-up, Row; Runde 2: Push-up, Row). „+ Satz“ fügt dann eine ganze Runde hinzu. Ungleiche Satzzahlen bleiben möglich. Gespeichert wird weiter je Übung, an der Statistik ändert sich nichts. Die Bezeichnung „Supersatz“/„Komplex“ bleibt freier Text, die App leitet daraus nichts ab. Grund: Im Training hat gestört, bei Supersätzen und Komplexen zwischen den Übungen zu springen. Ändert die Entscheidung vom 11.10.2026 („das speichert die App nicht“). Die damalige Ablehnung galt der automatischen Markierung „im Wechsel“, nicht der Wahl am Block.
- **Frei wird mit den Werten vom letzten Mal vorbefüllt,** wie Klassisch. In der Skizze ist die erste Zeile leer.
- **Notiz am Workout** (im Modell vorhanden, in der Skizze nicht), optional im Abschluss und beim Bearbeiten.

**Für Bereich 6 vorgemerkt:**

- Verlaufsliste, aus der sich gespeicherte Workouts zum Bearbeiten öffnen lassen. Die Startseite zeigt bisher nur die letzten drei Einträge. *Erledigt in Bereich 6.*

**Für Bereich 8 vorgemerkt (Datenmodell für Version 0):**

- Neu: `abgehakt_am` am Durchgang, `ablauf` am Block.
- Blockdauer: Quelle `berechnet` für Klassisch und Frei aus den Haken, Regel wie oben.
- Abschnitt 3 und Einleitung: „Mehrere Übungen in einem Block … das speichert die App nicht“ ersetzen.
- Bearbeiten gespeicherter Workouts in Abschnitt 8 und Umfang (Abschnitt 16) aufnehmen.

### 3 Einzelerfassung

Durchgesehen am 07.11.2026 (Datenmodell v0.5, Abschnitte 8, 10, 12, 16; Skizze Version 4 einschließlich Code für den Schnelleintrag).

**Entschieden (alles Version 0):**

- **Schnelleintrag vorbefüllt.** Vorausgewählt ist die zuletzt benutzte Übung (nicht die meistgenutzte), die Felder tragen die Werte vom letzten Mal dieser Übung. Ein wiederholter Eintrag braucht damit 2 Tipps (Schnelleintrag, Speichern) statt 5–6. Gleiches Prinzip wie bei Frei (Bereich 2). Gegen eine falsche Übung hilft die Meldung nach dem Speichern, die den Namen nennt und „Rückgängig“ bietet.
- **Reihenfolge der Messgrößen** im Schnelleintrag wie im Workout: Gewicht, Wiederholungen, Distanz, Dauer (aus Bereich 1).
- **Grease the Groove als Tageszähler.** Bisheriges Muster: eine Übung pro Tag, etwa alle 30 Minuten ein Satz, meist mit geplanter Wiederholungszahl, die aber variieren kann.
  - **Start:** Schalter im Schnelleintrag („über den Tag sammeln“), nur für heute. Die Satzgröße kommt vom letzten Mal und ist änderbar. Ob der Schalter im Schnelleintrag der richtige Ort ist oder ein eigener Knopf auf der Startseite besser wäre, zeigt das Ausprobieren in Version 0.
  - **Startseite:** Solange der Tag läuft, zeigt sie eine Karte, z. B. „Push-ups heute: 3 Sätze · 30 Wdh“, mit einem großen Knopf, der die Wiederholungszahl des letzten Satzes trägt (nach 12 Wdh also „+12“). Beim ersten Satz des Tages steht dort die Zahl aus dem Start. Ein Tipp ergibt einen Satz, gespeichert mit Uhrzeit. Die Meldung „Satz 4 gespeichert · Rückgängig“ fängt Fehltipps ab.
  - **Abweichende Zahl:** Ein zweiter Knopf daneben („andere Zahl“) öffnet direkt die Zifferntastatur, die letzte Zahl ist vorausgefüllt. Ab dann zeigt der große Knopf die neue Zahl.
  - **Korrigieren:** Ein Tipp auf die Karte öffnet den Eintrag in der Bearbeiten-Ansicht aus Bereich 2 (Sätze ändern, löschen). *Geändert in Bereich 8: beschrifteter Link „Sätze bearbeiten“ auf der Karte statt Antippen der Karte (Regel aus Bereich 6, so umgesetzt in Skizze v5).*
  - **Ende:** automatisch um Mitternacht. Im Verlauf steht eine Zeile, z. B. „Grease the Groove · Push-ups · 8 Sätze · 80 Wdh“.
  - **Eine Übung gleichzeitig** in Version 0, weil bisher nur eine pro Tag gemacht wird.
  - **Speicherung:** Ein Eintrag pro Tag, jeder Satz ist ein abgehakter Durchgang darin. Keine Dauer, damit der Tag nicht in die Trainingszeit eingeht. Die Wiederholungen zählen normal in Übung und Aktivität.
- **Normale Schnelleinträge werden nicht zusammengeführt,** auch nicht bei derselben Übung am selben Tag. Zusammengeführt wird nur bei Grease the Groove. Zwei Läufe an einem Tag sind selten, sie bleiben zwei Einträge.
- **Kein Tagesziel** wie in GtG Counter. Passt nicht zu „Tagebuch, kein Trainingsplaner“.

**Ergänzt am 26.11.2026 (aufgefallen beim Benutzen der Skizze, Schnelleintrag Laufen, Notiz im Vault `Technik Test\Notizen Tech Check 2.md`):**

- **Vorbefüllte Werte werden durch die erste Eingabe ersetzt,** ohne dass der alte Wert vorher von Hand gelöscht werden muss. Gilt für alle vorbefüllten Felder: Schnelleintrag, „andere Zahl“ bei Grease the Groove, Frei (Bereich 2) und Start aus Vorlagen (Bereich 4). Umsetzung: Beim Antippen wird der ganze Inhalt des Felds markiert. Verworfen: den letzten Wert nur grau als Platzhalter zeigen, weil der Platzhalter seit Bereich 4 „beim letzten Mal nicht gemacht“ bedeutet und ein Speichern ohne Eingabe dann keinen Wert hätte. In Etappe A am iPhone prüfen, weil das automatische Markieren in iPhone-Web-Apps nicht immer zuverlässig greift.

**Für Bereich 6 vorgemerkt:**

- Schnelleinträge müssen sich wie gespeicherte Workouts aus dem Verlauf öffnen, bearbeiten und löschen lassen (Grundsatz aus Bereich 2). Bisher gibt es nur „Rückgängig“ direkt nach dem Speichern. *Erledigt in Bereich 6: öffnet das Schnelleintrag-Formular mit „Löschen“.*
- Grease-the-Groove-Karte auf der Startseite einplanen. Ein Grease-the-Groove-Tag zählt in der Wochenzahl „Einträge“ als ein Eintrag. *Erledigt in Bereich 6.*

**Für Bereich 8 vorgemerkt (Datenmodell für Version 0):**

- Feld `schnelleintrag` (ja/nein) am Workout ersetzen durch eine Art des Eintrags: `workout`, `schnelleintrag`, `gtg`.
- Abschnitt 8 „Wege zu einem Workout“ um Grease the Groove ergänzen. Der Schnelleintrag hat weiterhin genau einen Durchgang, Grease the Groove hat mehrere (je mit `abgehakt_am`).
- Der Knopf leitet seine Zahl aus dem letzten Durchgang ab, eine eigene Vorgabe wird nicht gespeichert.
- Abschnitt 14 um ein Beispiel Grease the Groove ergänzen.

### 4 Vorlagen

Durchgesehen am 07.11.2026 (Datenmodell v0.5, Abschnitte 8, 9, 10, 11, 15; Skizze Version 4 einschließlich Code für „Workout starten“, „Workout anlegen“ und Verwalten → Workouts).

**Gefunden in der Skizze (zwei Fehler, beide über „Anpassen“):**

- „Anpassen“ aus einer Vorlage, dann „Starten“: Die Vorlage wird mit dem heutigen Stand überschrieben (z. B. ohne die heute abgewählten Swings). Die Ansicht bietet dort außerdem „Workout löschen“, und das löscht die Vorlage.
- „Anpassen“ aus dem Verlauf, dann „Starten“: Es entsteht eine zweite Vorlage mit gleichem Namen, weil der Name mitkommt, der Verweis auf die Vorlage aber nicht.

**Entschieden (alles Version 0):**

- **„Anpassen“ bleibt, die Stoppuhr startet erst mit „Starten“.** Anpassen ändert nur das heutige Workout, nie die Vorlage. Keine Speicherfunktion im Anpassen. „Workout löschen“ wird dort zu „Abbrechen“. Damit sind beide Fehler behoben. Die Idee, Anpassen zu streichen und im laufenden Workout zu ändern, ist verworfen (siehe Spielregel zu Workarounds).
- **Eine Vorlage entsteht nur auf ausdrückliche Wahl.** Ein Name allein speichert nichts. In der Skizze erzeugte ein Name beim Anlegen eine Vorlage, ein Name im Abschluss nicht. Das entfällt. **Name ist optional,** auch für Vorlagen (abweichend von v0.5, dort Pflicht). Ohne Namen zeigt „Meine Workouts“ die Blöcke, wie der Verlauf.
- **Wege zu einer Vorlage:**
  - „Für später speichern“ beim Anlegen. „Starten“ beim Anlegen speichert keine Vorlage.
  - **Frage nach dem Abschluss: „Als Vorlage speichern?“** Gefragt wird nur, wenn das Workout **spontan** war (nicht aus einer Vorlage, dazu zählt auch ein Start aus dem Verlauf ohne Vorlage) **oder der Aufbau von der Vorlage abweicht**. Sonst nicht, damit ein unverändertes „Kettlebell A“ keinen Extra-Tipp kostet. Bei „Ja“ erkennt die App, ob das Workout aus einer Vorlage stammt, und bietet dann „Vorlage aktualisieren“ oder „Neue Vorlage anlegen“, sonst direkt eine neue Vorlage. Nicht bei Schnelleintrag und Grease the Groove.
  - **Was als Abweichung zählt:** Block, Übung oder Satz hinzugefügt oder gelöscht, Format oder Ablauf geändert. Nicht als Abweichung zählen: geänderte Werte (die kommen ohnehin vom letzten Mal), beim Start abgewählte Blöcke (Wahl für den einen Tag) und nicht abgehakte Sätze.
  - **Gespeichert wird der Aufbau, wie er im Workout geplant war,** also mit den nicht abgehakten Zeilen. Sonst würde aus 3 × 10 nach einem schwachen Tag eine Vorlage mit 2 Sätzen.
  - Kein „Als Vorlage speichern“ in der Bearbeiten-Ansicht eines fertigen Workouts, weil dort die nicht abgehakten Zeilen schon verworfen sind. Vergessen ist kein Problem: Der Start aus dem Verlauf bleibt ein vollwertiger Weg.
  - Vorlage direkt bearbeiten und löschen: in der Verwaltung (Bereich 5).
- **Werte beim Start aus einer Vorlage kommen vom letzten Durchlauf dieser Vorlage.** Die Vorlage legt den Aufbau fest (Blöcke, Übungen, Satzzahl), jede Zeile trägt den Wert vom letzten Mal. Gleiches Prinzip wie Schnelleintrag und Frei (Bereiche 2 und 3). *Ergänzt in Bereich 5: Wurde die Vorlage nach dem letzten Durchlauf in der Verwaltung geändert, gelten einmal die Werte aus der Vorlage.*
  - **Beim letzten Mal nicht gemachte Sätze** bleiben als leere Zeile stehen, gekennzeichnet mit einem **kurzen Zeichen statt Text**, der Wert aus der Vorlage steht grau als Platzhalter darin. Ein Tipp auf den Haken übernimmt den Platzhalter. Beispiel: Vorlage 3 × 10 Get-ups, gemacht 10 und 8 → nächster Start zeigt 10, 8 und eine gekennzeichnete leere Zeile mit Platzhalter 10. So ist sichtbar: 3 geplant, 2 gemacht. **Keine 0 als Wert,** weil ein Gewohnheits-Tipp sonst einen Satz mit 0 Wiederholungen speichert.
  - **Noch nie gemacht:** Werte aus der Vorlage.
  - **Beim letzten Start abgewählte Blöcke:** Werte aus dem letzten Durchlauf, in dem der Block dabei war.
- **„Meine Workouts“ nach „zuletzt gemacht“ sortiert.** Noch nie gemachte Vorlagen stehen oben, weil eine neu angelegte meist für das nächste Training gedacht ist.
- **Start aus dem Verlauf** bleibt wie in der Skizze: letzte 7 Tage, „Ältere anzeigen“ auf 30 Tage. Schnelleinträge und Grease-the-Groove-Tage erscheinen dort nicht. Stammt das Workout aus einer Vorlage, wird deren Verweis übernommen.

**Beim Ausprobieren in Version 0 prüfen:**

- Passt die Regel für die Frage nach dem Abschluss, oder fehlt die Frage in Fällen, in denen sie gebraucht wird?

**Für Bereich 5 vorgemerkt:**

- In der Verwaltung ist der einzige Ort, an dem eine Vorlage direkt geändert wird. Die Ansicht dort braucht kein „Starten“ und kein „Anpassen“, aber „Löschen“ (mit der Regel aus v0.5, Abschnitt 15: intern nur archiviert, wenn Workouts darauf verweisen). *Erledigt in Bereich 5.*

**Für Bereich 8 vorgemerkt (Datenmodell für Version 0):**

- **Vorgabe als Liste geplanter Zeilen** je Übung im Block (je Zeile Werte je Messgröße, ggf. Aufwärmsatz), statt eines einzelnen Wertesatzes plus `saetze` im Rahmen. v0.5 kann „6, 6, 5“ aus dem Verlauf oder vier Frei-Zeilen nicht abbilden. Die Skizze arbeitet schon so.
- Vorlagen tragen auch `ablauf` und die Blocknotiz (Bereich 2).
- **Verweis vom Block auf seinen Vorlagen-Block** (z. B. `vorlage_block_id`), damit die Werte-Regel „letzter Durchlauf, in dem der Block dabei war“ und der Vergleich auf Abweichung funktionieren.
- Abschnitt 11 „Entstehung“ neu fassen: Name optional, Vorlage nur auf Wahl, Frage nach dem Abschluss mit Regel. Den Weg „Anlegen mit Namen und direkt Starten erzeugt nebenbei eine Vorlage“ streichen (auch in Abschnitt 8).
- Abschnitt 11 „Starten“: Werte-Regel vom letzten Durchlauf aufnehmen, Anpassen ändert nie die Vorlage.
- Abschnitt 8 „Aus dem Verlauf starten“: Schnelleinträge und Grease the Groove ausgenommen.
- Abschnitt 14, Beispiel 1 „Kettlebell A“ an die neuen Regeln anpassen.

### 5 Verwaltung

Durchgesehen am 07.11.2026 (Datenmodell v0.5, Abschnitte 6, 7, 11, 15; Skizze Version 4 einschließlich Code für Verwalten, Übungs- und Aktivitätsformular).

**Gefunden in der Skizze:**

- **Werte einer Vorlage ändern wirkt nicht.** Seit Bereich 4 kommen die Werte beim Start vom letzten Durchlauf. Die Verwaltung zeigt die Werte aus der Vorlage (z. B. 16 kg), der Start bringt die vom letzten Mal (18 kg). Eine Änderung auf 20 kg in der Verwaltung wäre wirkungslos.
- **Vorlage löschen** in der Verwaltung löscht sofort, ohne die Archivregel. Die Ansicht bietet außerdem „Starten“ und „Für später speichern“.
- **Übungen lassen sich nicht löschen,** nur archivieren. Eine Übung mit Tippfehler bliebe für immer im Bestand.
- **Archivierte Übung mit gleichem Namen:** Der Namensvorschlag beim Anlegen übergeht exakt gleiche Namen, so entsteht eine doppelte Übung. In „Übung wählen“ erscheint weder ein Treffer noch „neu anlegen“ (Sackgasse).
- **Eigenständige Aktivitäten:** Die versteckte Übung (z. B. „Laufen“) steht im Reiter Übungen und lässt sich dort umbenennen, danach gilt die Aktivität nicht mehr als eigenständig. Die Messgrößen von Laufen sind nur dort änderbar, im Aktivitätsformular nicht.
- **Aktivitäten** lassen sich weder löschen noch archivieren.
- Im Übungsformular fehlt der Hinweis, dass Umbenennen und Wechsel der Aktivität auch alte Einträge betreffen. Im Aktivitätsformular steht er.

**Entschieden (alles Version 0):**

- **Vorlagen sind in der Verwaltung vollständig änderbar,** Aufbau und Werte. Die Verwaltung zeigt die Werte, mit denen der nächste Start tatsächlich beginnt (also die vom letzten Durchlauf, sonst die aus der Vorlage). Wer dort ändert und speichert, legt den Stand für den nächsten Start fest. Regel beim Start: Wurde die Vorlage nach ihrem letzten Durchlauf in der Verwaltung gespeichert, gelten die Werte aus der Vorlage, sonst die vom letzten Durchlauf. Danach gilt wieder „Werte vom letzten Durchlauf“. Ergänzt die Werte-Regel aus Bereich 4. Verworfen: nur den Aufbau änderbar machen (die Verwaltung ist zum Ändern da).
- **Vorlagen-Ansicht in der Verwaltung:** „Speichern“ und „Abbrechen“, kein „Starten“, kein „Für später speichern“, kein „Anpassen“. „Löschen“ mit Rückfrage, intern nur archiviert, wenn Workouts auf die Vorlage verweisen. Die Liste ist sortiert wie „Meine Workouts“ (zuletzt gemacht, noch nie gemachte oben).
- **Übung löschen:** ein Knopf „Löschen“ mit derselben Regel wie bei Vorlagen. Ohne Einträge und ohne Verwendung in einer Vorlage wird die Übung wirklich gelöscht, sonst archiviert. Die Meldung sagt, was passiert ist. Archivierte Übungen haben „Wieder einblenden“ und stehen am Ende ihrer Gruppe. In Vorlagen bleibt eine archivierte Übung erhalten, sie fehlt nur in den Auswahllisten.
- **je Seite ändern mit Rückfrage:** Hat die Übung schon Einträge, fragt die App „Nur für neue Einträge“ oder „Auch für die bisherigen N Einträge“. So lässt sich ein beim Anlegen vergessenes „je Seite“ korrigieren, ohne die Entscheidung aus Bereich 1 (Wert wird in den Eintrag kopiert) aufzugeben.
- **Eigenständige Aktivitäten:** Die versteckte Übung erscheint nicht im Reiter Übungen. Das Formular einer eigenständigen Aktivität zeigt Name und Messgrößen.
- **Aktivität löschen** nur, wenn sie keine Übungen hat. Sonst Hinweis „Erst Übungen verschieben oder löschen“. **Kein eigenes Archivieren:** Eine Aktivität verschwindet aus der Auswahl, sobald alle ihre Übungen archiviert sind. Eine eigenständige Aktivität folgt der Regel ihrer Übung (mit Einträgen archiviert, sonst gelöscht).
- **Archivierte Übungen beim Neuanlegen und Suchen:** Bei gleichem oder ähnlichem Namen zeigt die App „Push-up ist archiviert · wieder einblenden“, statt eine zweite Übung anzulegen.
- **Hinweis im Übungsformular:** „Umbenennen und Wechsel der Aktivität wirken auch auf alte Einträge.“
- Übungen zusammenführen und Schlagworte bleiben aufgeschoben.

**Für Bereich 6 vorgemerkt:**

- Archivierte Übungen und ausgeblendete Aktivitäten zählen in Summentabelle und Wochenüberblick weiter mit. Festlegen, ob und wie sie dort erkennbar sind. *Erledigt in Bereich 6.*

**Für Bereich 8 vorgemerkt (Datenmodell für Version 0):**

- **Eigenes Datum für Änderungen aus der Verwaltung** an der Vorlage (z. B. `werte_geaendert_am`), nicht das allgemeine `geaendert_am`. Grund: „Vorlage aktualisieren“ nach einem Workout (Bereich 4) ändert die Vorlage auch, dort sollen aber weiter die Werte vom letzten Durchlauf gelten. Werte-Regel in Abschnitt 11 entsprechend ergänzen.
- Abschnitt 6: Feld `archiviert` an der Aktivität streichen, Löschregel (nur ohne Übungen) und Ausblenden über die Übungen aufnehmen.
- Abschnitt 7: `je_seite` ändern mit Rückfrage „nur neue / auch bisherige Einträge“ statt „betrifft nur künftige Einträge“.
- Abschnitt 15: Übung ohne Einträge und ohne Vorlage wird echt gelöscht. Eine Übung in einer Vorlage wird archiviert.

### 6 Startseite und Auswertung

Durchgesehen am 07.11.2026 (Datenmodell v0.5, Abschnitte 6, 12, 16; Skizze Version 4 einschließlich Code für Startseite und Wochenzahlen).

**Gefunden in der Skizze:**

- **Summentabelle fehlt ganz.** Kein Bildschirm, kein Weg dorthin, obwohl sie im Umfang von Version 0 steht.
- **Kachel „Std. trainiert“ unter einer Stunde falsch:** Aus 45:12 wird „45 Std.“, weil der Code bei m:ss die Sekunden abschneidet.
- **Kachel „km gelaufen“ hängt an einer festen Aktivitäts-ID.** In der echten App legt der Nutzer Aktivitäten selbst an. Alle Distanzen zusammenzählen geht nicht, weil dann Schwimmen oder kurze Tragestrecken mitzählen.
- **„Zuletzt“ nicht antippbar, keine Verlaufsliste.**
- „Letzte Sicherung: vor 3 Tagen“ ist fest eingetragen (Bereich 7).

**Gefunden im Datenmodell:**

- **Höchstgewicht je Aktivität ist bedeutungslos** (Get-up und Kniebeuge in einer Zahl). Höchstgewicht nur je Übung.
- **Zwei Dauern verwechselbar:** Trainingsdauer (Workout-Dauer, Frage 1) und Dauer im Satz (Plank, Lauf). Sie brauchen in der Auswertung getrennte Bezeichnungen.

**Entschieden (alles Version 0):**

- **Wochenüberblick:** drei Kacheln, Woche Montag bis Sonntag.
  - *Einträge:* Workout, Schnelleintrag und Grease-the-Groove-Tag zählen je 1.
  - *Trainingsdauer:* unter 1 Stunde „45 Min“, ab 1 Stunde „1:30 Std.“.
  - *Distanz:* **Schalter an der Aktivität „Kilometer auf der Startseite zeigen“**, gesetzt bei genau einer Aktivität (hier Laufen). Die Kachel trägt deren Namen. Anzeige nach der Regel aus Bereich 1 (unter 1 km in m).
  - Archivierte Übungen zählen mit, ohne Kennzeichnung.
- **Weg zur Auswertung:** beschrifteter Knopf **„Auswertung“** auf der Startseite. Kein bloßes „›“ und kein unbeschriftetes Antippen einer Karte.
- **Verlauf:** „Zuletzt“ zeigt weiter drei Einträge, dazu ein beschrifteter Weg zur ganzen Liste. Die Liste läuft nach Datum, gegliedert nach Monaten, ohne Filter und Suche. Jede Zeile ist antippbar, auch die drei auf der Startseite.
  - Workout und Grease-the-Groove-Tag öffnen die Bearbeiten-Ansicht aus Bereich 2.
  - **Schnelleintrag öffnet das Schnelleintrag-Formular,** vorbefüllt mit dem gespeicherten Eintrag, mit „Löschen“. Grund: In der Workout-Ansicht stünden bei einem Lauf zwei Dauerfelder (Workout und Satz).
- **Auswertung (Summentabelle):**
  - Umschalter **Monat / Jahr** mit Wechsel ‹ November 2026 › bzw. ‹ 2026 ›. Das Jahr kommt gleich in Version 0.
  - Kopfzeile: „Trainiert: 14:30 Std. · 18 Einträge“ (Summe der Workout-Dauern, Zahl der Einträge).
  - Je Aktivität eine Summenzeile, darunter eingerückt ihre Übungen.
  - Spalten nur für Messgrößen, die die Übung hat: Wiederholungen, Distanz, Dauer im Satz (eigene Bezeichnung, nicht „Dauer“), Höchstgewicht **nur je Übung**. Bei Distanz und Dauer zusätzlich Tempo aus den Summen.
  - Archivierte Übungen zählen mit und stehen grau mit „archiviert“, damit die Aktivitätssumme zu den sichtbaren Zeilen passt.
  - Grund für Version 0 trotz kurzer Laufzeit: Nur hier ist sichtbar, ob die Rechenregeln (je Seite, Aufwärmsatz, nicht abgehakt) der eigenen Erwartung entsprechen.
- **Grease-the-Groove-Karte** direkt unter „Heute“, vor dem Wochenüberblick. Sie kann neben der Karte eines laufenden Workouts stehen.

**Für Bereich 7 vorgemerkt:**

- Platz für die Sicherungsanzeige auf der Startseite (bisher fest „vor 3 Tagen“). *Erledigt in Bereich 7: Zeile mit dem Stand der Spiegelung.*

**Für Bereich 8 vorgemerkt (Datenmodell für Version 0):**

- Neues Feld an der Aktivität, z. B. `auf_startseite` (ja/nein, höchstens eine Aktivität). Ersetzt „Laufkilometer“ im Wochenüberblick (Abschnitt 12).
- Abschnitt 6: Höchstgewicht aus den Summen je Aktivität streichen, nur je Übung.
- Abschnitt 12: Dauer im Satz in der Auswertung eigen bezeichnen, getrennt von der Trainingsdauer. „Summe je Zeitraum“ in Version 0: Monat und Jahr.
- Abschnitt 16: Startseite mit Knopf „Auswertung“, Verlaufsliste mit Bearbeiten, Summentabelle mit Monat und Jahr.
- Verlauf sortiert nach `datum`, nicht nach `erstellt_am` (Tag ist beim Abschluss änderbar).

### 7 Datensicherung

Durchgesehen am 07./08.11. und 26.11.2026 (Datenmodell v0.5, Abschnitte 3, 13, 15, 16; Skizze Version 4; Code und Testexporte von Technik-Test 1 und 2; Anleitung, Ergebnistabelle und kopierte Stati von Technik-Test 2).

**Bestand:**

- Datenmodell: JSON-Export mit allen Daten, `schema_version`, `exportiert_am`, Import ohne Datenverlust auch aus älteren Schemaversionen, Erinnerung nach 7 Tagen, CSV/Markdown nur zum Lesen (Version 1).
- Skizze: nur der feste Satz „Letzte Sicherung: vor 3 Tagen“, kein Bildschirm und kein Weg für Export oder Import.
- Technik-Test: Export über „Herunterladen“, dann von Hand nach OneDrive. Import ergänzt nur Einträge mit neuer ID.

**Gefunden bei der Prüfung:**

- **Grundproblem:** Die Sicherung hängt an einer Gewohnheit (wöchentlich 4–6 Tipps bis OneDrive), die die App weder erzwingen noch prüfen kann. Ob die Datei wirklich in OneDrive gelandet ist, erfährt sie nicht. Im Ernstfall ist alles seit dem letzten Export verloren. Das widerspricht der Spielregel, Workarounds abzuschaffen.
- Die Import-Regel des Technik-Tests („nur neue IDs ergänzen“) taugt nicht für die echte App, in der sich fast alles ändern und löschen lässt: Gelöschtes käme zurück, Änderungen einer neueren Datei würden übersprungen.
- Weitere Punkte für die Feinregeln: Erinnerung nur sinnvoll, wenn seither etwas Neues erfasst wurde; Schema ändert sich während der Bau-Etappen (Dateien älterer Versionen anheben, neuere ablehnen); Import muss ganz oder gar nicht wirken; Testdaten aus Etappe A müssen vor echter Nutzung weg; laufendes Workout und Grease-the-Groove-Tag gehören in die Sicherung.

**Geprüfte Alternativen:**

- Datei automatisch nach OneDrive hochladen: verworfen. Microsoft begrenzt die Anmeldung für Web-Apps auf etwa 24 Stunden, also fast tägliches Neuanmelden.
- Supabase und Appwrite: verworfen. Kostenlose Projekte werden nach etwa 7 Tagen geringer Aktivität pausiert (passt nicht zu Urlaub oder Trainingspause), und die Offline-Spiegelung müsste selbst gebaut werden.
- Eigener Server (NAS, Webspace mit PocketBase oder CouchDB): verworfen, Wartung von Updates, HTTPS und Erreichbarkeit.
- Dexie Cloud: passt vom Prinzip (lokal mit Cloud-Kopie) gut, aber kleiner Anbieter, Serverstandort nicht angegeben, ab dem 4. Nutzer kostenpflichtig. War Rückfallebene für den Fall, dass der Test mit Firebase scheitert. **Nicht mehr nötig** seit Technik-Test 2.

**Entschieden (bestätigt durch Technik-Test 2 am 26.11.2026):**

- **Neues Fundament: lokal speichern, automatisch in Firebase spiegeln** (Google, Firestore, Standort Frankfurt europe-west3, kostenloser Spark-Tarif). Die App arbeitet weiter offline auf dem iPhone und schickt jede Änderung selbst an die Datenbank, ohne Netz später. Weil nur ein Gerät schreibt, entfällt das Zusammenführen. Wiederherstellen heißt: anmelden. Ersetzt „Daten lokal, Sicherung als Datei nach OneDrive“. Cloud-Speicherung der Trainingsdaten ist ausdrücklich in Ordnung.
- **Anmeldung in der App mit E-Mail und Passwort,** weil Google-Anmeldung und Anmeldelink per E-Mail in einer installierten iPhone-Web-App aus der App herausführen. Das App-Konto ist unabhängig vom Google-Konto, mit dem das Firebase-Projekt verwaltet wird.
- **Verwaltung des Firebase-Projekts über das bestehende Google-Konto,** mit Bestätigung in zwei Schritten. Ein eigenes Projektkonto lässt sich später als Inhaber eintragen, falls die App für andere geöffnet wird oder zur Coaching-Tätigkeit gehört.
- **JSON-Export bleibt als Notausgang** (Anbieterwechsel, Archiv in OneDrive), ohne regelmäßige Pflicht.
- **Daten von Anfang an je Konto getrennt,** mit Zugriffsregeln „nur eigene Daten“. Hält die Tür für andere Nutzer offen, ohne dass sie jetzt gebaut wird. Für eine Öffnung wären zusätzlich nötig: Registrierung, Passwort vergessen, Konto löschen, ein erster Start ohne vorhandene Daten, Impressum, Datenschutzerklärung, Auftragsverarbeitung, Klärung, ob Trainingsdaten als Gesundheitsdaten gelten (rechtlich prüfen lassen).

**Technik-Test 2 (08.11.–26.11.2026): bestanden.** Test-App und Anleitung in `02_App/technik-test-2`, Anleitung mit ausgefüllter Ergebnistabelle und kopierte Stati im Vault unter `Technik Test`. Alle Fragen mit „ja“, ohne Abweichungen:

- Anmeldung hält an Tag 8 (16.11.) und am letzten Testtag (26.11., 18 Tage nach Tag 1) ohne neue Anmeldung.
- Spiegelung online in Sekunden. Offline erfasst, geändert und gelöscht, nach Schließen der App und Netzrückkehr korrekt nachgeliefert.
- Offline-Start mit Anmeldung, Stoppuhr bei Sperre und geschlossener App.
- Lesen und Schreiben am PC, Zugriffsschutz gesperrt, Testkonto sieht keine fremden Daten.
- Wiederherstellen nach Neuinstallation nur durch Anmelden: alle 8 Einträge zurück, nichts doppelt.
- JSON-Export als Notausgang funktioniert (`03_Exporte\Testexporte\ft-test2-2026-11-26-1755.json`, nach Datum sortiert).
- „Speicher dauerhaft“ durchgehend „ja“.

**Erkenntnisse aus Technik-Test 2 für die Feinregeln:**

- „Letzte Anmeldung mit Passwort“ (Firebase) gilt für das Konto, nicht für das Gerät. Der Wert sprang am 08.11. von 12:06 auf 12:12, vermutlich durch die Anmeldung am PC. Taugt nicht als Nachweis, dass ein bestimmtes Gerät angemeldet blieb. Falls die App so etwas anzeigen soll, muss sie es lokal speichern.
- Stoppuhr-Schritt verkürzt durchgeführt (42 Sekunden statt etwa 2 Minuten, Vorgabe übersehen). Unkritisch, weil das Weiterlaufen bei Sperre und geschlossener App in Test 1 belegt ist.

**Gefunden im Abschluss (26.11.2026):**

- **Kein eigener lokaler Speicher.** In Technik-Test 2 ist der Zwischenspeicher von Firestore selbst der lokale Speicher. Offline Gelöschtes liefert Firestore selbst nach (in Test 2 belegt). Eine Löschmarkierung (`geloescht_am`) ist nicht nötig.
- **Spiegelung ist keine Sicherung.** Die Spiegelung überträgt Fehler genauso zuverlässig wie Einträge. Löscht ein Programmfehler oder eine fehlerhafte Schemaänderung Daten, sind sie Sekunden später auch in Frankfurt weg. Eine eingebaute Sicherung hat Firebase im kostenlosen Tarif nach bisherigem Stand nicht. Besonders riskant während der Bau-Etappen, in denen sich das Schema mehrmals ändert.
- **Lesekontingent hängt am Zuschnitt der Daten.** Frei sind 50.000 Lesevorgänge pro Tag. War die App länger als 30 Minuten ohne Verbindung, zählt Firebase beim Öffnen jedes Dokument neu. Ist jeder Satz ein eigenes Dokument, wäre die Grenze nach etwa zwei Jahren bei mehrmaligem Öffnen am Tag erreicht. Folge wäre kein Geld (kein Zahlungsmittel hinterlegt), aber eine Spiegelung, die bis zum nächsten Morgen stillsteht.
- **Abmelden mit offenen Änderungen:** Nicht gesicherte Änderungen bleiben in einer Warteschlange, die erst bei erneuter Anmeldung desselben Kontos weiterläuft.
- **„Ganz oder gar nicht“ beim Import** lässt sich in Firestore ab 500 Schreibvorgängen nicht streng garantieren.

**Entschieden im Abschluss (26.11.2026, alles Version 0):**

- **Automatische Kopie vor jeder Schemaänderung.** Bevor die App ihre Daten auf ein neues Schema umstellt, legt sie eine Vollkopie in Firebase ab, in einem eigenen Bereich unter dem Konto (z. B. `sicherungen`), wegen der Größengrenze je Dokument in Teilen. Vorschlag zum Bau: Die letzten drei Kopien bleiben. Schützt gegen Fehler beim Bauen, ohne Handgriff. Verworfen: JSON-Export von Hand vor jeder Bau-Etappe (wieder eine Gewohnheit) und Risiko ohne Schutz tragen.
- **JSON-Export nach Belieben, ohne Erinnerung.** Notausgang für Anbieterwechsel und Archiv in OneDrive. Export über „Herunterladen“, Einträge nach Datum sortiert. Laufendes Workout und Grease-the-Groove-Tag sind normale Einträge und damit enthalten.
- **Anzeige auf der Startseite:** unauffällige Zeile „Alles gesichert“. Bei offenen Änderungen z. B. „3 Einträge noch nicht gesichert · kein Netz“. Deutlicher Hinweis erst, wenn Änderungen länger als 24 Stunden offen sind oder die Anmeldung fehlt. Kein Export-Datum auf der Startseite. Ersetzt den Platzhalter „Letzte Sicherung: vor 3 Tagen“.
- **Reiter „Sicherung“ in der Verwaltung:** angemeldet als, Abmelden, Stand der Spiegelung, „JSON herunterladen“, „Wiederherstellen“.
- **Wiederherstellen schon in Etappe A,** weil ein Export, dessen Rückweg nie geprüft wurde, keine verlässliche Sicherung ist. Quelle: eine JSON-Datei oder eine der automatischen Kopien, beide über denselben Weg.
  - Ersetzt den gesamten Bestand, kein Zusammenführen.
  - Vorher eine Vorschau: Datum der Datei, Schemaversion, Zahl der Workouts, Übungen und Vorlagen im Vergleich zum aktuellen Stand.
  - Nur mit Netz. Ältere Schemaversionen werden angehoben, neuere abgelehnt.
  - Statt strengem „ganz oder gar nicht“: Der Vorgang ist wiederholbar und führt bei Wiederholung zum selben Ergebnis. Bricht er ab, meldet die App das und bietet „Erneut versuchen“.
  - Zurück kommen alle Trainingsdaten und Einstellungen, keine Gerätestatistik.
- **Abmelden nur, wenn alles gesichert ist.** Sonst Hinweis, dass noch Änderungen offen sind.
- **Dauerhafter Speicher:** beim Start weiter anfordern. Wichtig nur noch für nicht gesicherte Änderungen. Warnung nur, wenn er fehlt und gleichzeitig etwas ungesichert ist. Keine Aufforderung zum Export mehr.
- **Kein „Alle Daten löschen“ in Version 0.** Ein solcher Knopf würde durch die Spiegelung auch in der Cloud löschen. Stattdessen Etappe A im vorhandenen Testkonto (`test2@fitness.test`) ausprobieren, echte Nutzung im echten Konto. Die Trennung je Konto erledigt das ohne Löschen.
- **Firebase-Projekt:** dasselbe Projekt weiterverwenden. Anmeldung, Regeln und Domain sind eingerichtet, die Regeln gelten für jede Struktur unter dem eigenen Konto. Die 8 Testeinträge (`eintraege`) im echten Konto zu Beginn von Etappe A in der Konsole löschen. Die Test-App „T2“ danach vom Home-Bildschirm löschen, das Repository `fitnesstagebuch-test-2` bleibt als Nachweis.
- **Liste „Anforderungen an Version 0 aus dem Technik-Test“** im Projektstatus neu bewertet: Erinnerung, Anzeige „zuletzt Export“ und Aufforderung zum Export entfallen. Neu: Abmelden-Schutz, Kopie vor Schemaänderung, ein Workout als ein Dokument.

**Für Bereich 8 vorgemerkt (Datenmodell für Version 0):**

- Abschnitt 3 „Offline-first, nur für den Eigengebrauch“ und Abschnitt 15 auf das neue Fundament umschreiben (lokal + Spiegelung in Firebase, Kopie vor Schemaänderung, JSON-Export als Notausgang, Wiederherstellen mit den Regeln oben). Teilen-Menü und Erinnerung nach 7 Tagen streichen.
- Daten je Konto getrennt ablegen. Löschen kommt über Firestore in der Spiegelung an (Technik-Test 2), keine Löschmarkierung `geloescht_am`. Die Bemerkung dazu in Abschnitt 15 streichen.
- **Ein Workout als ein Dokument:** Workout, Schnelleintrag und Grease-the-Groove-Tag jeweils samt Blöcken, Übungen im Block und Durchgängen in einem Firestore-Dokument. Übungen, Aktivitäten und Vorlagen je ein eigenes Dokument. Grund: Lesekontingent (siehe oben). Größengrenze je Dokument (1 MB) ist für ein Workout kein Problem.
- Bau-Etappe A um Anmeldung, Spiegelung, Sicherungsanzeige, Reiter „Sicherung“ mit Export und Wiederherstellen sowie die Kopie vor Schemaänderung erweitern.
- Garmin-Felder (`quelle`, `externe_id`, `zusatzdaten`) nicht in die Fassung für Version 0 übernehmen (siehe Parkplatz, 26.11.2026). Ein späterer Import bekommt seine Felder über eine neue Schemaversion.

### 8 Abschluss

Durchgesehen am 26.11.2026 (alle Vormerkungen aus Bereich 1 bis 7, Datenmodell v0.5, Skizze Version 5 einschließlich Code für Grease the Groove, Zugriffsregeln und JSON-Export aus Technik-Test 2). Version 5 statt Version 4, weil v5 die Bereiche 1 bis 6 schon umsetzt.

**Ergebnis:** Datenmodell **v0.6, Fassung für Version 0**, im Vault unter `Datenmodell/datenmodell-fitness-tagebuch-v0.6.md`. Es setzt alle Vormerkungen aus Bereich 1 bis 7 um und ist ab jetzt die Vorgabe für den Bau. v0.5 bleibt unverändert.

**Gefunden bei der Prüfung** (Lücken, die die Vormerkungen nicht schließen):

- Blockdauer: Ein beim Bearbeiten Tage später gesetzter Haken hätte eine Blockdauer von Tagen ergeben.
- Laufendes Workout: Seit Bereich 7 ein normaler Eintrag in Firebase, aber ohne Status und ohne gespeicherte offene Zeilen. Nach einem Absturz wäre der Plan weg.
- Datum als Zeitstempel: Wochen- und Monatsgrenzen hängen an der Zeitzone, „gestern“ hat keine Uhrzeit.
- Die Schemaversion hatte keinen Ort in der Cloud. Ohne ihn weiß die App nicht, wann sie umstellen und die Kopie anlegen muss.
- Eine eigenständige Trainingsart, die eine zweite Übung bekommt (Laufen und Intervalllauf), stand in v0.5, hatte aber keine Oberfläche.
- Widerspruch bei der Grease-the-Groove-Karte zwischen Bereich 3 (Antippen der Karte) und Skizze v5 (Link „Sätze bearbeiten“).
- Beim Vergleich auf Abweichung (Bereich 4) lassen sich beim Start abgewählte und im Training gelöschte Blöcke nicht unterscheiden.
- Etappenplan: Wer nach Etappe B echt nutzt, müsste bis Etappe C jedes Workout von Hand aufbauen.

**Entschieden (alles Version 0):**

- **Begriff „Trainingsart“** statt „Aktivität“, auch in den Feldnamen (`trainingsart_id`). Jetzt ohne Kosten, später nur mit Umstellung der Daten.
- **Blockdauer** wird beim Abschluss berechnet und gespeichert, beim Bearbeiten nicht neu berechnet. Von Hand überschreibbar. „Gesammeltes Abhaken“ heißt: mindestens zwei Haken im Block, alle innerhalb von 10 Sekunden (Vorschlag, in Etappe B prüfen). Grund für „mindestens zwei“: Ein Block mit einem Satz hätte sonst nie eine Dauer.
- **Laufendes Workout:** `status` = `laufend` oder `fertig`, höchstens ein laufendes Workout. Eine offene Zeile ist ein Durchgang ohne `abgehakt_am`, beim Abschluss verworfen. Das Feld `vorgabe` entfällt, Plan gibt es nur in Vorlagen und offenen Zeilen. Platzhalter und Kennzeichen „letztes Mal nicht gemacht“ nur an offenen Zeilen.
- **Datum als Kalendertag** (`2026-11-26`). Im Verlauf innerhalb eines Tages nach Startzeit, sonst nach Erfassungszeit.
- **`meta/zustand`** je Konto mit `schema_version`. Umstellung nur mit Netz, neuere Version in der Cloud → App schreibt nicht und bittet um Update.
- **Nur auf dem Gerät, nicht gespiegelt:** der Entwurf vor „Starten“ (Anlegen, Anpassen) und der Start von Grease the Groove bis zum ersten Satz, wie in Skizze v5. Ein Grease-the-Groove-Eintrag entsteht mit dem ersten Satz.
- **Eigenständige Trainingsart mit zweiter Übung in Version 0.** Micha läuft regelmäßig Intervalle. Eine eigene Trainingsart dafür wäre ein Workaround mit falsch aufgeteilten Kilometern. Beim ersten Anlegen fragt die App nach und bietet ein Namensfeld für die bisherige Übung (z. B. „Dauerlauf“). Danach `eigenstaendig` = nein, kein Weg zurück, kein neues Feld. Ein Intervalllauf wird mit Gesamtdistanz und Gesamtzeit als Schnelleintrag erfasst. Verworfen: auf den Parkplatz schieben.
- **Grease-the-Groove-Karte:** Der beschriftete Link „Sätze bearbeiten“ aus Skizze v5 gilt. Bereich 3 ist angepasst.
- **Vorlagen:** `je_seite` wird nicht in der Vorlage gespeichert, sondern beim Start aus der Übung kopiert. Übungen werden dem letzten Durchlauf über `uebung_id` zugeordnet, bei doppelter Übung im Block über die Position. Neues Feld `abgewaehlt` am Eintrag für die beim Start abgewählten Blöcke. Nach „Neue Vorlage anlegen“ verweist das Workout auf die neue Vorlage und zählt als ihr erster Durchlauf.
- **Keine Skizze Version 6.** Datenmodell v0.6 und dieses Protokoll sind die Vorgabe. Was v5 fehlt (Rückfrage „Vergessen zu stoppen“, Sicherungsanzeige, Reiter „Sicherung“, zweite Übung einer eigenständigen Trainingsart), steht in den Bau-Etappen.
- **Bau-Etappen**, jede am iPhone abgenommen:
  - **A Fundament und Einzelerfassung** im Testkonto: Anmeldung, Spiegelung, Schemaversion mit Kopie, Sicherungszeile, Reiter „Sicherung“ mit Export und Wiederherstellen, Trainingsarten und Übungen, Schnelleintrag, Grease the Groove, einfache Startseite, Verlaufsliste mit Bearbeiten und Löschen. Verlaufsliste und Grease the Groove sind gegenüber dem Planungschat vorgezogen, weil Schnelleinträge korrigierbar sein müssen und Grease the Groove zur Einzelerfassung gehört.
  - **B Training erfassen**, dazu **Start aus dem Verlauf** (vorgezogen aus C). Danach echte Nutzung im echten Konto.
  - **C Vorlagen.**
  - **D Auswertung und Verwaltung.**
  - Rechenregeln ab A als automatische Tests.
- **Fahrplan:** Reihenfolge und Abnahme je Etappe, keine Termine.
- **Projektstatus neu geordnet:** kurzer Stand, Fahrplan, Entschieden nach Themen, offene Fragen, aufgeschoben, Nachweise der Technik-Tests am Ende.

## Bau

*Entscheidungen während des Baus, die vom Datenmodell abweichen oder es ergänzen. Je Eintrag: Datum, Etappe, was und warum. Das Datenmodell wird jeweils mitgeändert.*

### 27.11.2026, Etappe A: Zuschnitt

- **Bearbeiten-Ansicht schon in A.** Grease the Groove („Sätze bearbeiten“) und das Bearbeiten aus dem Verlauf nutzen laut Datenmodell dieselbe Ansicht wie das laufende Workout, das erst in B kommt. Entscheidung: In A entsteht der Kern dieser Ansicht (Block mit Satzzeilen, Werte, Haken, Satzmenü mit Aufwärmsatz und Löschen, „+ Satz“). B ergänzt Stoppuhr, Formate und Abschluss. Grund: keine Wegwerf-Ansicht, die in B ersetzt werden müsste.
- **Übungen und Trainingsarten in A anlegen und ändern.** Zusätzlich zum Anlegen: Umbenennen und Messgrößen ergänzen. Grund: Ein Tippfehler im Namen soll nicht bis Etappe D stehen bleiben. Löschen, Archivieren und „je Seite“ nachträglich ändern bleiben in D.
- **Etappe A in vier Teilschritten,** jeder am iPhone kurz anschaubar: 1 Anmeldung, Spiegelung, Sicherung; 2 Trainingsarten und Übungen; 3 Schnelleintrag und Grease the Groove; 4 Startseite und Verlauf.
- **Festgelegt aus den offenen Punkten:** drei automatische Kopien vor Schemaänderungen (Vorschlag übernommen). Schalter für Grease the Groove zunächst im Schnelleintrag, wie im Datenmodell; das Benutzen zeigt, ob er dort richtig ist.
- **Technik:** App im Wurzelordner des Repositorys, Rechenregeln in eigenen Modulen, damit Node sie ohne Build-Schritt testen kann. Jede veröffentlichte Fassung bekommt eine neue Versionsnummer, die der Service Worker als Name seines Zwischenspeichers nutzt. Sonst käme ein Update nie auf dem iPhone an, weil Technik-Test 2 die eigenen Dateien immer aus dem Zwischenspeicher lädt.
- **Kopie vor dem Wiederherstellen** (ergänzt das Datenmodell): Wiederherstellen ersetzt den ganzen Bestand, auch in der Cloud. Ein Fehlgriff (falsche Datei, alte Kopie) würde alle neueren Einträge überschreiben. Deshalb legt die App vorher eine Kopie „vor Wiederherstellen“ an, die zu den drei aufbewahrten zählt. Bei „Erneut versuchen“ entsteht keine zweite Kopie vom halb ersetzten Stand.
- **Schemaänderung am iPhone prüfen:** Am Ende von Etappe A erscheint eine Fassung mit Schemaversion 2 und einer kleinen, harmlosen Umstellung. So wird der echte Weg über Firebase geprüft, nicht nur die automatischen Tests.
- **Schutz für Etappe A: Schreiben nur im Testkonto.** Beim ersten Ausprobieren war versehentlich das echte Konto angemeldet. Claude hat ohne Prüfung 5 Testdokumente hineingeschrieben und sie mit Michas Freigabe wieder gelöscht (vorher war das Konto leer, überschrieben wurde nichts; `meta/zustand` mit Schemaversion 1 bleibt). Seitdem speichert die App in Etappe A in keinem anderen Konto als `test2@fitness.test` etwas und zeigt „Falsches Konto“ an (`NUR_KONTO` in `js/version.js`, zu Beginn von Etappe B auf `null` setzen).
- **Altdaten:** Firestore ist vor dem Start leer (27.11.2026, von Micha in der Konsole geprüft). Die Konten `test2@fitness.test` und das echte Konto bestehen weiter.

### 28.11.2026, Etappe A, Teilschritt 2: Trainingsarten und Übungen

- **Mehr Ändern schon in A** (Micha, 28.11.2026). Zusätzlich zu Umbenennen und Messgrößen ergänzen: eine Übung einer anderen Trainingsart zuordnen, Messgrößen abwählen (blendet nur aus) und „je Seite“ ändern, solange die Übung keine Einträge hat. Grund wie beim Zuschnitt: Ein Fehlgriff beim Anlegen soll nicht bis Etappe D stehen bleiben. Ohne Einträge muss nichts umgerechnet werden. Mit Einträgen bleibt „je Seite“ gesperrt, die Rückfrage „nur neue / auch bisherige“ kommt in D. Löschen und Archivieren bleiben in D.
- **Voreingestellte Trainingsart** beim Anlegen: die der zuletzt angelegten *sichtbaren* Übung. Sonst stünde nach dem Anlegen von „Laufen“ Laufen vorne, und die nächste Übung löste ungewollt die Rückfrage zur zweiten Übung aus.
- **Zuordnen zu einer eigenständigen Trainingsart** (beim Anlegen oder Verschieben) stellt dieselbe Rückfrage wie die zweite Übung, mit Namensfeld für die bisherige Übung.
- **Schalter „Distanz auf der Startseite“** wird schon in A gespeichert, die Kachel erscheint erst mit dem Wochenüberblick (D). Die App sagt das im Formular.
- **Technik:** Zusammengehörige Dokumente (Trainingsart und versteckte Übung, Wechsel zur zweiten Übung, Startseiten-Schalter) werden in einem Paket geschrieben, damit in der Cloud nie ein halber Stand steht. Kein Wechsel der Schemaversion: Alle Felder des Datenmodells (`archiviert`, `je_seite`, `auf_startseite`) werden von Anfang an geschrieben.

### 28.11.2026, Etappe A, Teilschritt 2: nach dem ersten Blick am iPhone

- **Löschen ohne Verweise vorgezogen** (Micha). Übungen ohne Einträge und Vorlagen und Trainingsarten ohne Übungen lassen sich schon in A löschen, mit Rückfrage. Eine eigenständige Trainingsart wird samt versteckter Übung gelöscht, wenn diese unbenutzt ist. Mit Verweisen erklärt die App, warum es nicht geht; Archivieren bleibt in D. Grund: Ohne Löschen bliebe eine versehentlich angelegte Übung bis D in allen Listen, ab Etappe B auch im echten Konto.
- **Trainingsart als Auswahlliste statt Knöpfen** (Micha). Mit vielen Trainingsarten werden die Knöpfe unübersichtlich. Die Auswahlliste enthält auch „Eigenständig: Name“ und „Neue Trainingsart anlegen …“. Weicht von Skizze v5 ab.
- **Keine voreingestellte Messgröße** beim Anlegen einer Übung (Micha). Vorher war „Wiederholungen“ gewählt.
- **Ergänzung zur voreingestellten Trainingsart** (versteckte Übungen zählen nicht) von Micha bestätigt.
- **Hinweistexte als ganze Sätze** (Micha, 0.2.2): Sie sagen, warum etwas nicht geht und was stattdessen hilft. Texte, die auf Etappe D verweisen (je Seite, Archivieren, Kachel), werden in D durch die echte Funktion ersetzt.

### 28.11.2026, Etappe A, Teilschritt 3: Schnelleintrag und Grease the Groove

- **Werte vom letzten Mal im Schnelleintrag** (Micha): vom letzten Schnelleintrag dieser Übung, sonst vom letzten Satz überhaupt. Die Satzgröße für Grease the Groove entsprechend vom letzten Grease-the-Groove-Tag. Grund: Wer tagsüber Push-ups in 10er-Sätzen sammelt und abends 50 per Schnelleintrag einträgt, soll abends nicht die 10 überschreiben müssen. Im Datenmodell, Abschnitt 8, ergänzt.
- **Kern der Bearbeiten-Ansicht schon in Teilschritt 3** (Micha): Satzzeilen mit Haken, Satzmenü „…“ (Aufwärmsatz, Löschen), „+ Satz“, Tag löschen. Erst für den Grease-the-Groove-Tag („Sätze bearbeiten“), Teilschritt 4 nutzt sie für den Verlauf. Grund: Ohne sie ließe sich ein Fehltipp nur sofort über „Rückgängig“ korrigieren, und ein toter Link widerspräche der Regel „Wege sind beschriftet“.
- **Zahlenfelder direkt unter „Was?“, Speichern-Knopf rückt über die Tastatur** (Micha). Weicht von Skizze v5 ab (dort erst „Wann?“, dann die Felder). Grund: Am iPhone deckt die Zifferntastatur die untere Hälfte ab. Ein Knopf ganz unten läge darunter, jede geänderte Zahl kostete einen Tipp mehr. Ob der Knopf am iPhone sauber mitrückt, wird bei der Abnahme geprüft.
- **Festgelegt ohne Rückfrage, von Micha nach dem Test bestätigt:** Ein neuer Grease-the-Groove-Start ersetzt einen Start ohne Satz. Ein Grease-the-Groove-Tag zählt als „zuletzt im Schnelleintrag benutzt“. Notiz des Schnelleintrags im Feld `notiz` des Eintrags (Datenmodell, Abschnitt 8). Kein Tag in der Zukunft. Ein Satz, der beim Bearbeiten eines älteren Tages abgehakt wird, bekommt die jetzige Uhrzeit an jenem Tag, damit er nicht auf heute fällt. „Tag löschen“ entfernt auch den Start auf dem Gerät, die Karte verschwindet. „Rückgängig“ beim ersten Satz löscht den Eintrag, der Start bleibt, die Karte zeigt wieder die Satzgröße.
- **Technik:** Was die App schreibt, steht sofort im Bestand der App, nicht erst nach der Rückmeldung der Spiegelung. Sonst gingen beim schnellen Tippen auf „+“ Sätze verloren oder es entstünden zwei Einträge für einen Tag. Kein Wechsel der Schemaversion, alle Felder stehen im Datenmodell.

### 28.11.2026, Etappe A, Teilschritt 3: nach dem Test am iPhone (Fassung 0.3.1)

- **Speichern-Knopf direkt unter den Zahlenfeldern** (Micha). Das Mitrücken über der Tastatur klappte am iPhone nicht verlässlich: Im Schnelleintrag lag der Knopf knapp hinter der Leiste, die das iPhone über der Zifferntastatur einblendet, beim Bearbeiten schwebte er mitten im Bild. Jetzt steht Speichern im Schnelleintrag unter den Feldern (und dem Tempo) und ist auch bei offener Tastatur sichtbar. „Werte vom letzten Mal“, „Wann?“, der Schalter für Grease the Groove und die Notiz folgen darunter. In der Bearbeiten-Ansicht bleibt Speichern fest unten, ohne Mitrücken.
- **Grease the Groove bleibt bei einer Übung pro Tag** (Micha, nach dem Test: Squat ließ sich neben Push-up nicht starten, so gewollt). Mehrere Übungen gleichzeitig bleiben im Parkplatz.
- **Am iPhone bestätigt:** vorbefüllte Zahlenfelder werden beim Antippen ganz markiert; Schnelleintrag in 2 Tipps; schnelle Tipps auf „+“; offline erfasst kommt an; Karte verschwindet nach „Tag löschen“.

### 28.11.2026, Etappe A, Teilschritt 4: Startseite und Verlauf

- **Tag, Dauer, Name und Notiz eines Workouts erst in Etappe B** (Micha). Laut Abschnitt 15 gehört „Bearbeiten fertiger Workouts“ zu B, und im Testkonto kann vor B kein Workout entstehen; prüfen könnte das niemand. Der Verlauf öffnet ein Workout trotzdem schon in der Bearbeiten-Ansicht (Sätze, Haken, Löschen).
- **Tag und Notiz eines Grease-the-Groove-Tags schon in A** (Micha), wie im Datenmodell. Regeln: kein Tag in der Zukunft, nicht auf einen Tag mit schon einem Grease-the-Groove-Tag (ein Eintrag je Tag), die Uhrzeiten der Haken wandern mit (wie beim Abschluss). Wandert der heutige Tag weg, verschwindet die Karte; der Start auf dem Gerät verfällt. Anwendungsfall: Sätze nach Mitternacht, die noch zum Vortag gehören.
- **Festgelegt ohne Rückfrage, von Micha nach dem Test bestätigt (28.11.2026):** Verlauf und „Zuletzt“ neueste zuerst, auch innerhalb eines Tages; „Zuletzt“ sind die ersten drei des Verlaufs, ein laufender Grease-the-Groove-Tag steht dort auch. Jede Zeile trägt „Bearbeiten“, darunter Tag („Heute“, „Gestern“, „Do, 26.11.“) und Notiz. Löschen mit Rückfrage (Abschnitt 13), kein „Rückgängig“. Ein geänderter Schnelleintrag bleibt dasselbe Dokument, `erstellt_am` und `abgehakt_am` bleiben (sonst würde er zum „zuletzt benutzten“ und verschöbe die Vorbefüllung). Beim Wechsel der Übung im geöffneten Schnelleintrag bleiben die getippten Werte stehen. Schnelleintrag und Bearbeiten kehren dorthin zurück, woher sie geöffnet wurden (Startseite oder Verlauf, dort an dieselbe Stelle).
- **Leere Testdokumente aus Teilschritt 1** (Schnelleintrag ohne Block) stehen im Verlauf als „Schnelleintrag ohne Übung“ und lassen sich dort löschen.
- **Am iPhone abgenommen (28.11.2026, Micha):** alle neun Punkte der Prüfliste in Ordnung.
- **Technik:** Reihenfolge, Monate und Zeilentexte in `js/verlauf.js`, Ändern des Schnelleintrags und Tageswechsel in `js/eintrag.js`, beides mit Tests. Kein Wechsel der Schemaversion.

### 28.11.2026, Etappe A, Abschluss: Schemaversion 2

- **Umstellung 1 → 2: fehlende Felder ergänzen** (Micha, 28.11.2026). Jedes Dokument bekommt die Felder, die das Datenmodell vorschreibt, falls sie fehlen, mit dem Standardwert: Trainingsart `eigenstaendig` und `auf_startseite` = nein; Übung `archiviert` und `je_seite` = nein; Vorlage `archiviert` = nein; Block `ablauf` = `nacheinander`; Übung im Block `je_seite` aus der Übung; Durchgang `werte` leer und `aufwaermsatz` = nein; fehlende Listen `bloecke`, `uebungen` und `durchgaenge` leer; fehlt `erstellt_am` oder `geaendert_am`, gilt das andere. Vorhandene Werte bleiben unangetastet, auch `geaendert_am`. Grund: Eine echte Lücke gab es nicht (alle Dokumente im Testkonto vollständig geprüft), aber eine leere Umstellung hätte keinen Nutzen. So läuft der echte Weg über Firebase (Kopie, Umstellen, Version setzen), und ältere Dateien beim Wiederherstellen werden gleich mit vervollständigt. Kein Eingriff ins Datenmodell, keine neuen Felder.
- **Abgewogen:** „Nur Version anheben“ (gleich gut prüfbar, ohne Nutzen) und „neues Feld“ (Eingriff ins Datenmodell, kein Feld nötig).
- **Erst am PC, dann am iPhone** (Micha). Claude hat die Umstellung im Browser mit dem Testkonto geprüft (Kopie „vor Umstellung auf Schemaversion 2“ mit 10 Einträgen, `schema_version` = 2, alle Dokumente gleich wie vorher, drei Kopien) und danach `schema_version` im Testkonto wieder auf 1 gesetzt, damit das iPhone die Umstellung selbst durchläuft. Die Daten hatten da schon die Form von Version 2; die Umstellung ändert sie nicht noch einmal.
- **Regeln für die Umstellung, ohne Rückfrage festgelegt:** mehrfach anwendbar mit gleichem Ergebnis (wichtig bei „Erneut versuchen“); verträgt einen leeren Bestand (das echte Konto steht auf Version 1 ohne Daten und stellt zu Beginn von Etappe B um); Vorlagen nur im Kopf, ihre Zeilen sind anders gebaut als Einträge. Bei „Erneut versuchen“ nach einem Abbruch legt die App in derselben Sitzung keine zweite Kopie an (wie beim Wiederherstellen).
- **Technik:** `ergaenzeFehlendeFelder` in `js/schema.js`, `SCHEMA_VERSION` = 2, mit Tests (Anheben, nichts geändert bei vollständigen Daten, leerer Bestand, Wiederherstellen aus Datei oder Kopie mit Version 1 wird angehoben, Version 3 abgelehnt). Fassung 0.5.0.
- **Abnahme am iPhone (28.11.2026, Micha):** Umstellung am iPhone mit Meldung und Kopie „vor Umstellung auf Schemaversion 2“, genau drei Kopien, Daten unverändert; Schnelleintrag in 2 Tipps; Markieren vorbefüllter Felder; offline erfasst kommt an; Export in OneDrive (`Testexporte`). Wiederherstellen aus der Datei: Die Dateiauswahl zeigt zuerst „Auf meinem iPhone“, OneDrive liegt unter „Orte“. Der erste Versuch brach ab mit „The client has already been terminated“, ohne etwas zu schreiben (keine Kopie, Bestand unverändert). Nach Neustart der App klappte es: Vorschau gleich, Bestand ersetzt (12 Einträge), Kopie „vor Wiederherstellen“, drei Kopien. **Etappe A damit abgenommen.**
- **Bekannter Fehler, vor der echten Nutzung in Etappe B zu beheben:** Liegt die App im Hintergrund (hier die Dateiauswahl), kann iOS die Verbindung zum Speicher auf dem Gerät kappen. Firebase legt dann seinen Datenbankzugang still, und die App kann bis zum Neustart weder lesen noch schreiben; „Erneut versuchen“ hilft dann nicht. Vermutlich ein bekanntes Verhalten von WebKit (Fehler 202705, 197050), am iPhone nicht nachgewiesen. In Etappe B wichtig, weil man während eines Workouts andere Apps öffnet. Vorschlag (nicht gebaut): Die App erkennt den Zustand, startet sich selbst neu und behält beim Wiederherstellen die gewählte Datei; Meldung auf Deutsch.
- **Offene Fragen zu Etappe A entschieden (Micha):** Das Warten auf Netz bei einer Umstellung stört nicht. Der Schalter für Grease the Groove bleibt im Schnelleintrag.

### 20.12.2026, Etappe B, erster Schritt: Datenbankzugang nach der Rückkehr aus dem Hintergrund (Fassung 0.5.1)

- **Ursache im Quellcode von Firebase 10.12.2 gefunden und im Browser nachgestellt.** Nicht iOS kappt die Verbindung, sondern Firestore legt sich selbst still: Es hört auf das Ereignis „pagehide“ (Seite wird verlassen oder in den Hintergrund gelegt) und schaltet dabei in Browsern, deren Kennung „Safari“ (ohne „Chrome“) und „Mobile/15…“ enthält, seinen Zugang dauerhaft ab. Das trifft jedes iPhone, auch Firefox auf dem iPhone (die Kennung endet dort auf „Mobile/15E148 Safari/…“). Danach wirft jede Abfrage sofort „The client has already been terminated.“, angefangene Vorgänge bleiben hängen. Im Browser mit iPhone-Kennung und künstlichem „pagehide“ genau diese Meldung erzeugt. Ob die App vom Home-Bildschirm „Safari“ in der Kennung trägt, ist am iPhone nicht nachgewiesen; der Zähler (unten) zeigt es. Die zweite Stelle, an der Firestore sich selbst beendet (Speicher auf dem Gerät gelöscht), kommt in der App nicht vor.
- **Lösung: die App startet sich selbst neu** (Micha, 20.12.2026). Sie prüft bei jeder Rückkehr in den Vordergrund und bei jedem solchen Fehler, ob der Zugang noch da ist. Wenn nicht, legt sie alles beiseite, was nur im Speicher der Seite liegt (Ansicht, offene Formulare, Schnelleintrag, Bearbeiten, Wiederherstellen samt gewählter Datei und Vorschau, Merker „Kopie schon angelegt“), lädt sich neu und macht dort weiter. Schreibvorgänge, die nicht ankamen, holt sie nach dem Start nach. Meldung: „Die Verbindung zum Speicher war unterbrochen, die App wurde neu gestartet. Es ist nichts verloren.“
- **Abgewogen:** Nur den Firebase-Teil im Hintergrund neu aufbauen (kein Neuladen) wäre unauffälliger, aber angefangene Vorgänge bleiben im alten Zugang für immer hängen und es ist am iPhone nicht vorab nachweisbar. Das Ereignis „pagehide“ vor Firebase zu verstecken wäre ein Umweg und hebelt dessen eigenen Schutz aus. Neuere Firebase-Fassung nicht geprüft (Abweichung von Technik-Test 2).
- **Zähler im Reiter „Sicherung“** (Micha): „Neustarts wegen Speicherverbindung: Anzahl, zuletzt …“, nur auf dem Gerät. Zeigt am iPhone, ob der Fehler auftritt und abgefangen wird.
- **Regeln, ohne Rückfrage festgelegt:** Zwei automatische Neustarts innerhalb von 20 Sekunden gibt es nicht; dann Meldung „Bitte die App ganz schließen und neu öffnen“ statt Endlosschleife. Der beiseitegelegte Zustand gilt 10 Minuten und nur für dasselbe Konto. Ein Wiederherstellen, das mitten im Ersetzen unterbrochen wurde, steht danach auf „Nicht abgeschlossen“ mit „Erneut versuchen“, ohne zweite Kopie; es läuft nicht von selbst weiter. Ist die gewählte Datei zu groß zum Beiseitelegen, sagt die Meldung, dass sie neu gewählt werden muss. Vor dem Neustart wartet die App kurz, damit eine gerade gewählte Datei erst eingelesen ist.
- **Im Browser geprüft (Testkonto):** Zugang nach „pagehide“ mit iPhone-Kennung tot, Rückkehr startet neu, getippter Wert im Schnelleintrag bleibt; Speichern bei totem Zugang wird nach dem Neustart nachgeholt und kommt beim Server an; Vorschau aus Datei überlebt den Neustart; „Bestand ersetzen“ bei totem Zugang führt über den Neustart zu „Erneut versuchen“, das dann klappt; Sperre gegen Endlosschleife greift; normale Rückkehr startet nicht neu. Nach dem Neustart dauert das Sichern einige Sekunden länger.
- **Test am iPhone (20.12.2026, Micha):** Prüfliste in Ordnung bis auf einen offenen Punkt: App mehrere Stunden im Hintergrund, danach direkt speichern (Rückmeldung folgt).
- **Technik:** Regeln in `js/neustart.js` mit Tests, Prüfung des Zugangs in `js/speicher.js` (`zugangIntakt`, Abfrage aus dem Zwischenspeicher ohne Lesekontingent). Kein Wechsel der Schemaversion.

### 20.12.2026, Etappe B: Zuschnitt

- **Drei Teilschritte** (Micha, 20.12.2026), jeder einzeln am iPhone geprüft: **1** Workout spontan starten und erfassen (Stoppuhr mit Pause und Weiter, Blöcke in den Formaten `einmal`, `klassisch`, `frei`, Übung wählen mit Werten vom letzten Mal, Haken mit Uhrzeit, Satzmenü, „+ Satz“/„+ Durchgang“, „Alle abhaken“, Ablauf „Im Wechsel“, Blocknotiz, Karte „Workout läuft“ auf der Startseite). **2** Abschluss (Dauer, Tag, Name, Notiz, Warnung bei offenen Sätzen mit „Alle abhaken“, Blockdauer, Verwerfen, „Vergessen zu stoppen“). **3** Fertige Workouts bearbeiten und Start aus dem Verlauf.
- **„Workout anlegen“ und „Meine Workouts“ bleiben in Etappe C.** Der Bildschirm „Workout starten“ zeigt in B nur „Leeres Workout spontan starten“ und ab Teilschritt 3 die letzten Workouts.
- **Wechsel ins echte Konto nach Teilschritt 2** (Micha, 20.12.2026): Dann lässt sich ein Workout komplett erfassen und abschließen. Teilschritt 3 und das Abnahme-Training laufen schon mit echten Daten.

### 20.12.2026, Etappe B, Teilschritt 1: Workout spontan starten und erfassen (Fassung 0.6.0)

- **„Workout verwerfen“ vorläufig in der laufenden Ansicht** (Micha, 20.12.2026). „Fertig“ und der Abschluss kommen erst in Teilschritt 2. Ohne einen Weg zum Verwerfen bliebe ein Test-Workout für immer laufend, und kein zweites ließe sich starten. Mit Rückfrage, löscht das ganze Workout. Wandert in Teilschritt 2 in den Abschluss, wie im Datenmodell. Kein toter Knopf „Fertig“ bis dahin; ein Satz unter der Ansicht sagt, dass er mit der nächsten Fassung kommt.
- **„Workout starten“ öffnet den Startbildschirm** (Micha). Dort in B nur „Leeres Workout spontan starten“, oben statt an derselben Stelle wie der Knopf auf der Startseite, damit ein doppelter Tipp keine Stoppuhr startet. Ab Teilschritt 3 kommen die letzten Workouts dazu.
- **Werte vom letzten Mal im Workout** (Micha): aus dem letzten Workout mit dieser Übung (auch früher im selben Workout), sonst nur der letzte Satz überhaupt. Wie beim Schnelleintrag: 10er-Sätze aus Grease the Groove überschreiben nicht die 3 × 20 vom Training. Im Datenmodell, Abschnitt 9, ergänzt.
- **Plan ohne Vorwert: 3 Sätze, Felder leer** (Micha). Keine erfundenen Werte wie in der Skizze (3 × 10, 16 kg).
- **Festgelegt ohne Rückfrage:**
  - Formatwahl, Übung wählen und Plan sind Schritte in der laufenden Ansicht mit „Abbrechen“, keine Fenster, die von unten hereinschieben (Skizze). Die App hat keine solchen Fenster, und Eingabefelder darin hatten am iPhone schon in 0.3.1 Ärger mit der Tastatur gemacht. „Übernehmen“ steht direkt unter den Zahlenfeldern. Sätze im Plan mit − und +, Werte als Felder wie im Schnelleintrag (ein Wert für alle Sätze, Abweichungen danach in der Zeile).
  - Satzmenü „…“ öffnet sich wie in der Bearbeiten-Ansicht unter der Zeile, nicht als Fenster. Block löschen über den beschrifteten Knopf „Block löschen“ statt „×“.
  - Haken nur mit Wert; „Alle abhaken“ lässt Zeilen ohne Wert offen und meldet sie. Haken mit der echten Uhrzeit (nicht auf den Starttag verschoben wie beim Nachtragen), sonst stimmt nach Mitternacht die Blockdauer nicht.
  - Satz löschen: Hat die Übung danach keine Zeile mehr, entfällt sie, ebenso ein leerer Block (wie Skizze).
  - Getippte Werte, Blockname und Blocknotiz werden gebündelt geschrieben: nach gut einer Sekunde Tipppause, beim Verlassen des Felds, vor jedem Knopf und wenn die App in den Hintergrund geht. Alles andere (Haken, + Satz, Pause …) sofort. Immer das ganze Workout als ein Dokument.
  - Blockname („Name (optional)“, Feld `bezeichnung`) bei Klassisch und Frei, wie in der Skizze. Keine Blockdauer in Teilschritt 1 (wird beim Abschluss berechnet).
  - Während ein Workout läuft, zeigt die Startseite die Karte „Workout läuft“ mit Uhr und „Fortsetzen“ statt „Workout starten“. Schnelleintrag geht weiter.
- **Blockname in eigener Zeile** unter dem Kopf mit Format, „Alle abhaken“ und „Block löschen“. In der Skizze steht er im Kopf; dort blieb am iPhone-Format kaum Platz zum Lesen.
- **Neustart sammelt gleichzeitige Fehlschläge:** Gehen ein getippter Wert und der Haken im selben Augenblick verloren, holt die App nach dem Neustart beide nach (vorher nur den ersten).
- **Im Browser geprüft (Testkonto, 20.12.2026):** Start über den Startbildschirm, Uhr läuft, Pause und Weiter; Klassisch mit Plan (Werte vom letzten Schnelleintrag, 4 Sätze), getippter Wert kommt gebündelt an, Haken mit Uhrzeit, Aufwärmsatz, „+ Satz“ nimmt die letzte echte Zeile, „+ Übung“, „Im Wechsel“ mit Runden und „+ Runde“, Blockname und Notiz; Einmal mit „Zeit seit Start übernehmen“; Frei mit neu angelegter Übung; Haken ohne Wert abgewiesen, „Alle abhaken“ meldet die offene Zeile; Satz löschen, Block löschen mit Rückfrage; Neuladen mitten im Workout (alles da, pausierte Uhr steht); Neustart nach Verlust des Datenbankzugangs mit halb getipptem Wert und Haken sowie mit offenem Plan-Fenster (alles da, kommt beim Server an); Karte „Workout läuft“ auf der Startseite, laufendes Workout nicht in „Zuletzt“; Verwerfen mit Rückfrage. Im Testkonto bleibt die dabei angelegte Übung „Burpee Test“.
- **Technik:** Regeln in `js/workout.js` mit Tests (Stoppuhr mit Pausen, Werte vom letzten Mal, Plan, Runden-Reihenfolge, Haken und „Alle abhaken“, Zeile und Block löschen, keine leeren Felder im Dokument). Ein Test prüft, dass jede Datei aus `js/` im Service Worker steht. Die Ansicht merkt sich beim Neustart nach Verlust des Datenbankzugangs Schritt und getippte Werte. Kein Wechsel der Schemaversion, alle Felder stehen im Datenmodell.

### 20.12.2026, Etappe B, Teilschritt 1: „Workout anlegen“ vorgezogen (Fassung 0.6.1)

- **Was:** „Workout anlegen“ aus Etappe C kommt schon in Teilschritt 1, wie im Datenmodell (Abschnitt 5): Blöcke vorher eintragen, der Entwurf liegt nur auf dem Gerät (je Konto), Stoppuhr erst mit „Starten“. Ohne „Für später speichern“, das bleibt mit den Vorlagen in Etappe C. „Leeres Workout spontan starten“ bleibt daneben.
- **Warum:** Micha nach dem ersten Test am iPhone: Beim spontanen Start läuft die Uhr, während er das Workout zusammenstellt. Diese Verwaltungsminuten zählten sonst als Trainingszeit, und sie im Abschluss zu korrigieren wäre ein regelmäßiger Umweg.
- **Selbst festgelegt:**
  - Startbildschirm: „Workout anlegen“ oben, „Leeres Workout spontan starten“ darunter. Gibt es einen Entwurf, heißt der Knopf „Angelegtes Workout öffnen“, und die Startseite zeigt die Karte „Workout angelegt · Öffnen“ statt „Workout starten“.
  - Im Entwurf gibt es keine Uhr, kein Abhaken, kein „Alle abhaken“ und kein „Zeit seit Start übernehmen“. Sonst ist alles wie im laufenden Workout.
  - „Starten“ geht erst mit mindestens einem Block. Danach ist der Entwurf weg, alle Zeilen sind offen.
  - „Angelegtes Workout verwerfen“ mit Rückfrage.
- **Ebenfalls behoben:** Bricht eine Feldbeschriftung um (z. B. „Wiederholungen je Seite“ neben „Gewicht“), standen die Eingabefelder versetzt. Jetzt stehen sie unten bündig, im Plan-Fenster, im Schnelleintrag und in den Satzzeilen.
- **Im Browser geprüft (Testkonto):** anlegen, Klassisch und Einmal eintragen, Wert ändern, Neuladen (Entwurf bleibt), Karte auf der Startseite, Starten (Uhr ab 0:00, Werte übernommen, Abhaken da), Verwerfen des Entwurfs; Plan-Fenster im iPhone-Format mit zwei Feldern.

### 20.12.2026, Etappe B, Teilschritt 2: Abschluss (Fassung 0.7.0)

- **„Vergessen zu stoppen“ als Frage mit Vorschlag** (Micha): Startseite und laufende Ansicht zeigen „Vergessen zu stoppen? … Beendet um 10:05 (letzter Haken)?“ mit „So beenden“ und „Läuft noch“. „Läuft noch“ merkt sich das Gerät, die Frage kommt nach weiteren 3 Stunden wieder.
- **Nichts abgehakt: speichern mit Dauer** (Micha). Workout ohne Blöcke, zählt nur mit der Trainingsdauer, die App sagt es vorher.
- **„Weiter trainieren“: Zeit seit „Fertig“ als Pause** (Micha). Die Uhr läuft dort weiter, wo sie stand.
- **Festgelegt ohne Rückfrage:**
  - „Fertig“ steht wie in der Skizze neben „Pause“. Es speichert das Ende sofort (Datenmodell), die Uhr steht. Der Abschluss erscheint, solange das Ende gesetzt und nicht gespeichert ist, auch nach Schließen der App; die Startseite zeigt dann „Workout beendet, noch nicht gespeichert · Abschließen“.
  - „Workout verwerfen“ ist aus der laufenden Ansicht in den Abschluss gewandert, wie im Datenmodell, mit „Endgültig verwerfen“ und „Behalten“.
  - Tag vorgewählt ist der Tag des Starts. Ein anderer Tag verschiebt Start, Ende, Pausen und Haken um ganze Kalendertage mit gleicher Uhrzeit. Kein Tag in der Zukunft.
  - Dauer vorbefüllt mit der Stoppuhr, Eingabe nur mit Ziffern wie bei der Dauer im Satz. Eine geänderte Dauer gilt als eingegeben (`dauer_quelle` = `eingegeben`), eine unveränderte als Stoppuhr.
  - Blockdauer: Pausen im Zeitraum werden abgezogen. Haken gegen die Reihenfolge der Blöcke ergeben keine Blockdauer statt einer negativen. „Alle abhaken“ im Abschluss nimmt die Uhrzeit des Endes.
  - Nach dem Speichern zurück zur Startseite mit „Workout gespeichert · 45:00“. Kein „Rückgängig“; korrigiert wird in der Bearbeiten-Ansicht (Teilschritt 3 erweitert sie für Workouts).
- **Im Browser geprüft (Testkonto):** Fertig, Weiter trainieren (Uhr steht und läuft weiter), Hinweis „Nicht abgehakt“ mit „Alle abhaken“ (Zeile ohne Wert bleibt offen), Dauer 45:00 eingetippt, Tag Gestern, Name und Notiz, Speichern (Verlauf zeigt „Testtraining · 1 Übung · 45:00 · Gestern“, Haken-Uhrzeiten am Vortag); „Vergessen zu stoppen“ mit vorgestellter Uhr (Frage erst nach 3 Stunden, „So beenden“ beim letzten Haken, „Läuft noch“ verschiebt die Frage); Neustart nach Verlust des Datenbankzugangs im Abschluss (Name und Dauer bleiben); Verwerfen mit Rückfrage. Der Service Worker ließ sich im Browserfenster weder lokal noch bei der Online-Fassung 0.6.1 anmelden („unknown error when fetching the script“); das liegt am Browserfenster, am iPhone läuft 0.6.1.
- **Nach der Prüfung am iPhone (Micha, 20.12.2026), Fassung 0.7.1:** „Weiter trainieren“ stand als Link oben in der Kopfzeile und war kaum zu finden. Jetzt ist es ein Knopf im Hinweis „Nicht abgehakt“ unter „Alle abhaken“; ohne offene Sätze steht er an derselben Stelle allein.
- **Wechsel ins echte Konto, Fassung 0.8.0** (Micha, 20.12.2026, nach der Abnahme von 0.7.0): `NUR_KONTO` ist `null`, die App speichert in jedem angemeldeten Konto. Im Testkonto zeigt die Startseite weiter „Testkonto“ (`TESTKONTO` in `js/version.js`), damit die beiden Konten nicht verwechselt werden. Beim ersten Öffnen im echten Konto hebt die App dessen Schemaversion 1 auf 2 an und legt vorher selbst eine Kopie an (Abschnitt 13). Claude hat das echte Konto im Browser nicht geöffnet und nichts hineingeschrieben.

### 21.12.2026, Etappe B, Teilschritt 3: Bearbeiten fertiger Workouts und Start aus dem Verlauf (Fassung 0.9.0)

- **Bearbeiten mit „Speichern“** (Micha). Wie bei Grease the Groove: ändern, dann „Speichern“, „Abbrechen“ verwirft alles. Schützt ein fertiges Workout vor versehentlichen Tipps.
- **Start aus dem Verlauf wie in der Skizze** (Micha): Workout antippen, Blöcke mit Häkchen abwählbar, dann „Starten“ (Uhr läuft sofort) oder „Anpassen“ (öffnet „Workout anlegen“ mit dem Aufbau).
- **Beim Bearbeiten auch Blöcke hinzufügen** (Micha). Im Datenmodell, Abschnitt 8, ergänzt.
- **Festgelegt ohne Rückfrage:**
  - Bearbeiten nutzt dieselbe Ansicht wie das laufende Workout, ohne Uhr, mit Haken. Darunter Trainingsdauer, Tag, Name, Notiz, „Workout löschen“ mit Rückfrage. Offene Sätze werden beim Speichern verworfen; die Ansicht nennt sie vorher.
  - Je Block ein Feld „Blockdauer“ mit Herkunft („aus den Haken“, „von Hand“, „keine“). Eine Änderung gilt als eingegeben, ein geleertes Feld entfernt die Blockdauer. Neu berechnet wird sie beim Bearbeiten nie (Datenmodell).
  - Eine unveränderte Trainingsdauer behält ihre Herkunft (Stoppuhr), eine geänderte gilt als eingegeben.
  - Start aus dem Verlauf: Liste „Wie ein früheres Workout“ unter den beiden Start-Knöpfen. Die Werte von damals werden offene Zeilen, Aufwärmsätze bleiben markiert, Blockdauern fallen weg, `je_seite` kommt aus der Übung. Ohne gewählten Block verschwinden „Anpassen“ und „Starten“.
  - „Anpassen“ bei schon angelegtem Workout fragt „Ersetzen“ oder „Behalten“.
  - Ist ein Workout angelegt, zeigt die Startseite neben dessen Karte weiter „Workout starten“. Vorher ersetzte die Karte den Knopf, dann war der Start aus dem Verlauf nicht erreichbar.
  - Kein Suchfeld wie in der Skizze: Bei 7 bzw. 30 Tagen ist die Liste kurz. Kommt mit „Meine Workouts“ in Etappe C, falls nötig.
- **Beschriftung nach der Prüfung am iPhone (Micha, 21.12.2026), Fassung 0.9.1:** „Leeres Workout spontan starten“ heißt „Leeres Workout starten“, die Liste „Wie ein früheres Workout“ heißt „Workout wiederholen“ (Micha, 0.9.2). Kürzer und eindeutiger.
- **Im Browser geprüft (Testkonto):** Bearbeiten öffnen und abbrechen; Liste 7 und 30 Tage; Workout wählen, Block ab- und wieder anwählen; „Starten“ (Werte von damals offen, Uhr ab 0:00); abschließen; Bearbeiten mit geändertem Wert, „+ Satz“ mit Haken, neuem Block, Blockdauer von Hand, Dauer, Tag Gestern, Speichern und erneut geöffnet (alles da); „Anpassen“ mit Rückfrage „Ersetzen“; Neustart mitten im Bearbeiten (Kopie und Name bleiben); Workout löschen mit Rückfrage.

### 21.12.2026, Etappe C vor der Abnahme von Etappe B

- **Etappe C beginnt, bevor Etappe B mit einem echten Training abgenommen ist** (Micha). Grund: etwa eine Woche kein Training möglich. Die Teile von B sind einzeln am iPhone geprüft; offen ist nur, was sich erst im echten Training zeigt (Blockdauern, lange Sperre). Die Abnahme wird nachgeholt, Fehler daraus haben Vorrang vor Etappe C. Ausnahme von der Spielregel „Eine Etappe nach der anderen“.

### 21.12.2026, Etappe C: Zuschnitt und offene Fragen

- **Drei Teilschritte** (Micha), jeder einzeln am iPhone geprüft: **1** Vorlage anlegen und daraus starten („Speichern“ in „Workout anlegen“, Liste „Meine Workouts“ auf „Workout starten“, Blöcke abwählen, „Anpassen“, Werte zunächst aus der Vorlage, „Vorlage löschen“). **2** Werte vom letzten Durchlauf mit gekennzeichneten leeren Zeilen. **3** Frage nach dem Abschluss. Grund für die Reihenfolge: Käme „Speichern“ vor der Liste, verschwände ein geplantes Workout im echten Konto in einer Vorlage, die sich nirgends öffnen lässt.
- **Knopf „Speichern“ statt „Für später speichern“** (Micha). Kürzer; daneben steht „Starten“, der Unterschied ist klar.
- **Vorlage löschen vorgezogen aus D** (Micha), mit der Archivregel: Verweisen Einträge auf die Vorlage, wird sie archiviert, sonst gelöscht. Ändern bleibt in D. Grund wie beim Löschen von Übungen in Etappe A: Eine versehentlich gespeicherte Vorlage stünde sonst bis D im echten Konto.
- **Frage nach dem Abschluss als eigener Bildschirm nach „Speichern“** (Micha, wie in der Skizze). Die Antwort „Nein“ braucht es, weil die App von sich aus fragt und das Workout dann schon gespeichert ist.
- **„Workout wiederholen“ wiederholt den Tag, so wie er war** (Micha, Variante A). Stammt das Workout aus einer Vorlage, bleibt die Verbindung: Die Werte zählen als Durchlauf der Vorlage. Lücke im Datenmodell, die Claude gefunden hat: Ein fertiges Workout hat nur die gemachten Sätze. Ohne Sonderregel hätte die Wiederholung als „Satz gelöscht“ gegolten, und „Vorlage aktualisieren“ hätte 3 × 10 auf 2 Sätze verkleinert. Deshalb zählt bei einer Wiederholung aus dem Verlauf nur Hinzugefügtes oder ein geändertes Format bzw. ein geänderter Ablauf als Abweichung, und angeboten wird nur „Neue Vorlage anlegen“. Verworfen: Variante B (Wiederholung zählt als spontan), weil dann die Frage nach jeder Wiederholung käme und die Werte nicht in die Vorlage einflössen.
- **Tagesform** (Frage von Micha): „Anpassen“ ändert nur das heutige Workout. Für weniger Sätze als geplant ist der bessere Weg, sie offen zu lassen: Das ist keine Abweichung, es kommt keine Frage, und beim nächsten Mal steht der Satz gekennzeichnet da.
- **Festgelegt ohne Rückfrage, Micha nicht widersprochen:** Ein Workout aus einer Vorlage trägt deren Namen, eine neue Vorlage den Namen des Workouts. „Speichern“ nur in einem frisch angelegten Workout, nicht nach „Anpassen“. Haken und „Alle abhaken“ übernehmen den Platzhalter.
- **Keine neue Schemaversion:** Alle Felder (`vorlagen`, `abgewaehlt`, `vorlage_block_id`, `platzhalter`, `zuletzt_offen`, `werte_geaendert_am`) stehen schon im Datenmodell.

### 21.12.2026, Etappe C, Teilschritt 1: Vorlage anlegen und daraus starten (Fassung 0.10.0)

- **Festgelegt ohne Rückfrage:**
  - „Meine Workouts“ steht auf „Workout starten“ zwischen „Leeres Workout starten“ und „Workout wiederholen“ und funktioniert wie diese Liste: wählen, Blöcke mit Häkchen abwählen, dann „Anpassen“ oder „Starten“. Ohne Namen zeigt eine Vorlage ihre Übungen als Titel. Kein Suchfeld (wie in B).
  - „Anpassen“ öffnet „Workout anpassen“ mit dem Hinweis, dass die Vorlage bleibt, wie sie ist. Gilt auch für „Anpassen“ aus dem Verlauf (dann ohne Vorlagenhinweis). Das Gerät merkt sich am Entwurf `angepasst`, damit dort kein „Speichern“ erscheint.
  - „Speichern“ übernimmt vorher getippte Werte, legt die Vorlage an, löscht den Entwurf und kehrt zu „Workout starten“ zurück („… unter ‚Meine Workouts‘ gespeichert“).
  - Vorlage löschen im neuen Reiter „Vorlagen“ der Verwaltung, jede Zeile mit „Löschen“ und Rückfrage. Die Rückfrage nennt die Zahl der Workouts aus der Vorlage. Auch ein laufendes Workout zählt als Verweis. Archivierte Vorlagen erscheinen nirgends; „Wieder einblenden“ kommt bei Bedarf in D.
  - „Zuletzt gemacht“ zählt nur fertige Workouts aus der Vorlage. Noch nie gemachte stehen oben, die neueste zuerst.
- **Im Browser geprüft (Testkonto):** Workout anlegen mit Name, zwei Blöcken und frisch getipptem Wert, „Speichern“ (Wert kommt mit); Vorlage wählen, Block abwählen, „Anpassen“ (kein „Speichern“), „Starten“ (Eintrag mit `vorlage_id`, `vorlage_block_id`, `abgewaehlt`, Name, 3 offene Zeilen); Abschluss mit vorbefülltem Namen; Sortierung (noch nie gemacht oben, dann „zuletzt Heute“); „Anpassen“ aus dem Verlauf ohne „Speichern“; Löschen einer Vorlage mit Workout (archiviert) und ohne (gelöscht); vier Reiter bei 375 Pixel Breite.

### 21.12.2026, Etappe C, Teilschritt 1: nach der Prüfung am iPhone (Fassung 0.10.1)

- **„Meine Workouts“ als eigener Knopf** (Micha): Die Liste auf „Workout starten“ war zu wenig erkennbar. Jetzt steht der Knopf „Meine Workouts (Zahl)“ zwischen „Workout anlegen“ und „Leeres Workout starten“ und öffnet einen eigenen Bildschirm mit der Liste, dort wählen, Blöcke abwählen, „Anpassen“ oder „Starten“. Nach „Speichern“ in „Workout anlegen“ landet man dort.
- **Rückfragen scrollen ins Bild** (Micha): „Workout verwerfen?“ im Abschluss erschien unterhalb des sichtbaren Bereichs, die Knöpfe waren erst nach Scrollen erreichbar. Jede neu erscheinende Rückfrage bzw. jeder Hinweis nach einem Tipp wird jetzt ganz ins Bild geholt, mit Abstand zu den Knöpfen am unteren Rand. Gilt für alle Rückfragen der App.
- **Workouts ohne Übungen fehlen bei „Workout wiederholen“:** Micha konnte sein Test-Workout dort nicht starten. Es war ohne Haken gespeichert, also nur mit Dauer und ohne Blöcke; es gab nichts zu wiederholen. Solche Workouts erscheinen dort nicht mehr.
- Die Erklärtexte unter Knöpfen und Aktionen sind bleibend, nicht nur für den Bau. Sie klingen nach Spickzettel. Eigene Runde vorgemerkt (Parkplatz).
- **Abstand zum Home-Balken, Fassung 0.10.2** (Micha): „Workout verwerfen“ stand im Abschluss am unteren Rand, wo das iPhone seinen Home-Balken zeigt. Ansichten ohne feste Knopfleiste unten bekommen dort jetzt Abstand (28 Pixel plus die Höhe des Home-Balkens).

### 22.12.2026, Etappe C, Teilschritt 2: Werte vom letzten Durchlauf (Fassung 0.11.0)

- **Zuordnung der Reihe nach** (Lücke im Datenmodell, ohne Rückfrage festgelegt): Ein fertiges Workout enthält nur die gemachten Sätze. Wer Satz 2 von 3 auslässt, sieht beim nächsten Start die dritte Zeile leer. Aufwärmsätze werden getrennt zugeordnet, sonst rutschte nach einem ausgelassenen Aufwärmsatz ein Arbeitssatz an dessen Stelle. Verworfen: an jedem Satz die Zeile der Vorlage mitspeichern (neues Feld für einen seltenen Fall).
- **Zeichen „○“** neben der Satznummer für „beim letzten Mal nicht gemacht“, wie in der Skizze, dazu ein gestrichelter Rahmen und der Vorschlag blass im leeren Feld. Vorschlag, von Micha am iPhone zu bestätigen.
- **Haken mit teilweise getippten Werten:** Getipptes geht vor, die übrigen Felder kommen aus dem Vorschlag (nur Wiederholungen getippt, Gewicht bleibt der blasse Wert). „+ Satz“ nach einer leeren Zeile trägt deren Vorschlag als Wert.
- **„Meine Workouts“ zeigt beim Wählen die Werte, mit denen der Start beginnt,** „○“ für einen leeren Satz, z. B. „10 Wdh, 8 Wdh, ○“.

### 22.12.2026, Etappe C, Teilschritt 3: Frage nach dem Abschluss (Fassung 0.12.0)

- **Festgelegt ohne Rückfrage:**
  - Der Bildschirm nennt die Abweichungen („Squat: 4 statt 3 Sätze“), damit die Wahl zwischen „Vorlage aktualisieren“ und „Neue Vorlage anlegen“ ohne Nachdenken geht. Antwort „Nein“ ohne Zusatz.
  - Name der neuen Vorlage auf demselben Bildschirm änderbar. Ohne das stünden nach „Neue Vorlage anlegen“ zwei Vorlagen mit gleichem Namen in „Meine Workouts“; ist der Name vergeben, schlägt die App ihn mit Zahl vor.
  - Eine Wiederholung aus dem Verlauf erkennt die App daran, dass `abgewaehlt` am Eintrag fehlt. Kein neues Feld.
  - Die Frage bleibt stehen, bis sie beantwortet ist, auch nach einem Neustart der App. Sonst ginge der geplante Aufbau verloren, denn der Eintrag enthält nur die gemachten Sätze.
  - Einen Satz als Aufwärmsatz zu markieren zählt nicht als Abweichung (steht nicht in der Liste des Datenmodells).
- **Fehler behoben (schon vor 0.12.0 da):** Stand die App auf „Workout starten“, während auf einem anderen Gerät ein Workout begann, brach das Zeichnen der Seite einmal ab.
- **Im Browser geprüft (Testkonto):** Satz ergänzt (Frage, Neuladen, „Vorlage aktualisieren“, nächster Start mit 4 Zeilen); unverändert mit offenen Sätzen (keine Frage); „Workout wiederholen“ kürzer (keine Frage) und länger (nur „Neue Vorlage anlegen“); spontan mit eigenem Namen („Als Vorlage speichern“). „Neue Vorlage anlegen“ aus einer Vorlage und abgewählte Blöcke beim Aktualisieren nur durch automatische Tests.

### 22.12.2026, Etappe D: Zuschnitt

- **Beginn vor der Abnahme von Etappe B** (Micha): Er kann weiter nicht trainieren. Etappe D ändert am Erfassen kaum etwas, und Summen lassen sich mit Testdaten nachrechnen. Risiko: Fällt beim echten Training etwas am Erfassen auf, wird es danach geändert; Fehler daraus haben Vorrang.
- **Drei Teilschritte** (Micha): **1** Auswertung (Wochenüberblick, Summentabelle Monat und Jahr), zuerst, weil sie nur liest. **2** Vorlagen in der Verwaltung ändern und neu anlegen. **3** Archivieren und „je Seite“ nachträglich ändern, zuletzt, weil es als Einziges gespeicherte Einträge verändert; davor legt die App eine Kopie an.
- **„Übungszeit“** (Micha) für die Dauer im Satz (Plank, Lauf), im Unterschied zur „Trainingsdauer“.
- **Erklärtexte und Vorschau der Workouts nach Etappe D** (Micha): Dann stehen alle Bildschirme, und sie werden nur einmal überarbeitet.

### 22.12.2026, Etappe D, Teilschritt 1: Auswertung (Fassung 0.13.0)

- **Festgelegt ohne Rückfrage:**
  - Tempo nur aus Durchgängen mit Distanz und Dauer; abgewählte Messgrößen auch nicht in der Summenzeile (Datenmodell, Abschnitt 12).
  - Blättern nicht über den Monat von heute hinaus und zurück nur bis zum ersten Eintrag. Die Knöpfe tragen den Namen des Ziels („‹ November“).
  - Trainingsarten und Übungen nach Namen sortiert, archivierte Übungen zuletzt. Übungen ohne gezählten Satz im Zeitraum fehlen.
  - Die Distanzkachel zeigt „0 km“, wenn es in der Woche noch keine Distanz gibt. Ohne Trainingsart mit „Distanz auf der Startseite“ entfällt sie.
- **Im Browser geprüft (Testkonto):** Startseite und Auswertung bei 375 Pixel Breite, Monat, Jahr, Blättern; Jahressummen aller Übungen mit einer getrennten Rechnung aus den Rohdaten verglichen, alle gleich. Archivierte Übung und Plank nur durch automatische Tests, dazu gibt es im Testkonto keine Daten.

### 22.12.2026, Etappe D, Teilschritt 2: Vorlagen in der Verwaltung (Fassung 0.14.0)

- **Festgelegt ohne Rückfrage:**
  - „Vorlage bearbeiten“ zeigt die Werte des nächsten Starts und nicht die alten der Vorlage. Sonst stünden dort Werte, die Micha seit Wochen nicht mehr nimmt, und Speichern würde ihn darauf zurücksetzen.
  - Nur umbenennen lässt den letzten Durchlauf gelten, samt den Kennzeichen „○“.
  - „Löschen“ ist aus der Liste in die Ansicht „Vorlage bearbeiten“ gewandert, wie bei Übungen und Trainingsarten.
- **Im Browser geprüft (Testkonto, 375 Pixel):** nichts geändert, nur umbenannt, Wert geändert, abgebrochen, neu angelegt, gestartet (neue Werte kommen), Vorlage bearbeitet, während ein Workout läuft (bleibt unberührt), Löschen mit Rückfrage. Archivieren statt Löschen, Block löschen und Block ergänzen in einer bestehenden Vorlage nur durch automatische Tests.

### 22.12.2026, Etappe D, Teilschritt 3: Archivieren und „je Seite“ nachträglich ändern (Fassung 0.15.0)

- **„Noch nie gemacht“ entfernt** (Micha): Steht bei den anderen Vorlagen „zuletzt …“, erklärt sich das Fehlen von selbst.
- **Festgelegt ohne Rückfrage:**
  - Die Frage zu „je Seite“ steht im Formular direkt unter dem Schalter, ohne Vorauswahl. „Speichern“ geht erst nach der Wahl.
  - „Auch bisherige“ nur mit Netz, weil die Kopie vorher vollständig in der Cloud liegen muss. „Abbrechen“ während der Kopie ändert nichts. Die Kopie zählt zu den drei aufbewahrten.
  - Eine archivierte Übung lässt sich nicht bearbeiten, erst „Wieder einblenden“. Aus einer Suche heraus ist sie danach gleich gewählt.
  - Ein alter Eintrag zeigt beim Bearbeiten sein eigenes „je Seite“, auch wenn die Übung inzwischen anders steht.
- **Im Browser geprüft (Testkonto):** „je Seite“ bei Squat für 17 Einträge geändert und zurück, dabei den ganzen Bestand Feld für Feld verglichen (nur „je Seite“ und Änderungszeit anders, Summe 240 → 480 → 240); „nur neue“; Abbrechen während der Kopie; ohne Netz; Archivieren und Einblenden aus Verwaltung, Schnelleintrag, Workout und beim Anlegen; eigenständige Trainingsart.

### 22.12.2026, neuer Plan bis zum Jahreswechsel

- **Erst alle Funktionen, dann die Optik** (Micha): Er hat Urlaub und möchte im neuen Jahr mit der fertigen App starten. Termine sind Richtwerte. Vorteil: Jeder Bildschirm wird nur einmal gestaltet. Risiko: Das Erfassen ist noch nicht im echten Training erprobt, deshalb bleiben ein bis zwei echte Trainings vor dem Abschluss Pflicht.
- **Vorgezogen aus Version 1:** Formate EMOM, AMRAP, For Time, Intervall, Pyramide; Bestwerte; Verlauf je Übung; einmalige Übernahme der Läufe aus Garmin. **Nicht vorgezogen:** Vergleiche, Dauer nach Format, CSV-Export. Sie brauchen Daten aus mehreren Monaten oder haben mit der Sicherung schon einen Ersatz.

### 22.12.2026, Formate EMOM, AMRAP, For Time, Intervall, Pyramide (Fassung 0.16.0)

- **Runden gesammelt eintragen** (Micha): Ein EMOM mit 10 Runden und 2 Übungen hätte sonst 20 Haken. Einzelne Runden lassen sich danach korrigieren. Nur die Pyramide wird Stufe für Stufe abgehakt.
- **Abweichung vom Anhang des Datenmodells, ohne Rückfrage festgelegt:** kein `ergebnis_block` und kein `schema` bei der Pyramide. Beides steht schon in den Durchgängen und könnte ihnen nach einer Korrektur widersprechen. Kein Zeitlimit bei For Time, bis es gebraucht wird.
- **Intervall ohne Wiederholungen erlaubt:** Im Zirkel zählt kaum jemand mit. Die Runde zählt, die Wiederholungen fehlen in der Summe.
- **Intervall mit „je Seite“:** 40 s Arbeit heißt 20 s je Seite, sonst zählte die Übungszeit doppelt.
- **EMOM im Wechsel** (gerade Minute A, ungerade Minute B): als halb so viele Runden „alle 2:00“ mit beiden Übungen eintragen.
- **Behoben:** Gleiche Sätze wurden nach dem Speichern nicht mehr zu „5 × …“ zusammengefasst, weil Firestore die Reihenfolge der Felder ändert.

### 22.12.2026, Korrekturen nach Michas iPhone-Prüfung von 0.16.0 (Fassung 0.16.1)

- Alle Formate funktionieren.
- **„Zurück“ beim Anlegen eines Blocks:** führt einen Schritt zurück, getippte Werte bleiben. „Abbrechen“ steht daneben.
- **Pyramide:** Anzahl der Stufen und ein Feld je Stufe statt einer Textzeile mit Kommas.
- **Angefangene Runde:** Im leeren Feld steht „–“ statt einer blassen 0, die wie ein eingetragener Wert aussah. Eingetragene Werte zählen in den Summen mit.
- **Weniger Wiederholungen in einer früheren Runde:** über „Einzelne Runden ändern“, kein eigener Weg beim Eintragen.

### 22.12.2026, Bestwerte und Verlauf je Übung (Fassung 0.17.0)

- **Einzelne Sätze statt Tagessummen** (Micha): Bei Grease the Groove zählt der beste Satz des Tages, die Summe nur in der Statistik. Kein Schalter „in einem Satz“ im Schnelleintrag, vorgeschlagen und verworfen: Tagessummen laufen über Grease the Groove. Ein Schnelleintrag gilt deshalb als ein Satz.
- **Festgelegt ohne Rückfrage:**
  - Mindestdistanz für das Tempo fest 1 km, kein neues Feld an der Übung. Damit bleibt es bei Schemaversion 3.
  - Längste Dauer beim Laufen wird gezeigt, aber nicht gemeldet.
  - Vergleich von Strecke und Tempo so genau wie die Anzeige, sonst hieße es „5,01 km (bisher 5,01 km)“.
- **Im Browser geprüft (Testkonto, 375 Pixel):** Seite für Übungen mit Gewicht, Wiederholungen, Dauer und für einen Lauf, archivierte Übung; Öffnen, Abbrechen und Löschen aus dem Verlauf der Übung führen dorthin zurück; Meldung bei Grease the Groove, Schnelleintrag und Workout; Rückgängig. Testeinträge danach entfernt.
- **Garmin:** Der neue Export enthält 90 Läufe und wirkt vollständig. Dieser Export schreibt Zahlen mit Komma, der vorige mit Punkt; die Übernahme muss beides lesen. Einige Einträge sind kürzer als 1 km.

### 22.12.2026, Läufe aus Garmin (Fassung 0.18.0)

- **0.17.0 am iPhone geprüft (Micha): funktioniert.** Der Verlauf je Übung gefällt noch nicht, siehe Parkplatz „Auswertung mit Balken“.
- **Läufe unter 1 km bleiben weg** (Micha): 5 von 90, übrig bleiben 85.
- **Über die Datei, nicht über die Garmin-Schnittstelle:** Für eine einmalige Übernahme braucht es keinen Schlüssel, und Micha übernimmt selbst ins echte Konto.
- **Abweichung vom Anhang des Datenmodells, ohne Rückfrage festgelegt:** keine Felder `quelle`, `externe_id`, `zusatzdaten`. Die ID aus dem Startzeitpunkt leistet dasselbe, die Datenstruktur bleibt unverändert.
- **Im Browser geprüft (Testkonto, 60 erfundene Läufe):** Vorschau, einzelne Läufe zu- und abwählen, Übernahme mit Kopie, zweiter Durchgang ohne neue Läufe, falsche Datei, Vorauswahl im Schnelleintrag unverändert, danach alles über „Wiederherstellen“ zurückgenommen.

### 22.12.2026, Rückmeldung zum Import (Fassung 0.18.1)

- **„Daten importieren“ statt „Läufe aus Garmin übernehmen“** (Micha). Der Knopf bleibt so gültig, falls später weitere Quellen dazukommen.
- **„Neue Übung anlegen“ direkt beim Import** (Micha), danach ist sie gewählt. Die Trainingsart ist nicht vorbelegt, weil die zuletzt benutzte für Läufe meist falsch wäre.

### 22.12.2026, Diagramme je Übung (Fassung 0.19.0)

- **Balken über die Zeit statt Liste aller Sätze** (Micha, Vorbild Apple Health). Die Liste steht hinter „Alle Einträge ansehen“ und zeigt je Eintrag nur die Summe.
- **Für jede Messgröße der Übung ein eigenes Diagramm** (Micha). Tempo kommt bei Distanz und Dauer dazu, vorgeschlagen und bestätigt.
- **Zeiträume laufen bis heute** statt nach Kalender, damit am Monatsanfang nicht alles leer ist (Micha hat das bestätigt).
- **Ohne Rückfrage festgelegt:** Balken beginnen bei null; Linien nicht, sonst wäre ein Schritt von 55 auf 60 kg kaum zu sehen.

### 31.12.2026, Zeiten im Training (Fassung 0.20.0)

Anlass: Michas echtes Training vom 30.12.2026 und die Notizen dazu.

- **Falsche Blockdauern:** Der Lauf in Block 1 war erst am Ende abgehakt. Block 1 bekam dadurch das ganze Training, Block 2 nichts. Neue Regel im Datenmodell, Abschnitt 9: Nachgeholte Haken zählen nicht, ein einzelner Satz mit Dauer bringt seine Dauer selbst mit.
- **Nachtrag 0.20.1 (Micha am iPhone):** War die Dauer des nachgeholten Laufs länger als die Zeit davor, blieb der nächste Block leer. Jetzt zählt dann die Zeit vom ersten bis zum letzten Haken.
- **Gespeicherte Workouts bleiben, wie sie sind.** Falsche Blockdauern lassen sich unter „Bearbeiten“ von Hand ändern.
- **„Zeit übernehmen“** zählt ab dem letzten Haken statt ab dem Start des Workouts (Micha).
- **Pausenzeit** läuft sichtbar mit und steht am Ende neben der Trainingsdauer (Micha).
- **Uhrzeit am Haken** wird nicht mehr angezeigt, nur noch gespeichert (Micha: verwirrend).
- **Meldung bei einem Bestwert** bleibt: nicht beim ersten Training mit einer Übung, weil der Vergleich fehlt.

**Geplant danach (Micha, 31.12.2026):** Schritt 2 Erklärtexte, Schritt 3 Optik und Orientierung (zuerst Skizzen), Schritt 4 Grease the Groove beenden und mit mehreren Übungen am Tag. Der Tag lässt sich künftig nur noch unter „Bearbeiten“ ändern, nicht mehr im Abschluss (Schritt 2).

### 31.12.2026, Erklärtexte (Fassung 0.21.0)

Anlass: Michas Anmerkungen an Screenshots. Maßstab: Stehen bleibt nur, was an der Stelle wirklich hilft oder vor Datenverlust warnt.

- **Gestrichen (Micha):** Hinweise zum Zifferntippen, „Werte vom letzten Mal“ und „als neue Übung“ im Schnelleintrag, Texte unter „Workout anlegen“ und „Leeres Workout starten“, „Noch kein Block“, „Noch nie gemacht“, „Jeder Tipp wird gespeichert“, „Weiter oben ist schneller“, „Ohne Aufwärmsätze“, Zusätze in der Auswahl der Trainingsart.
- **Umformuliert (Micha):** „Einseitige Übung“ statt „Je Seite“ als Schalter, „Nur ausgewählte starten“, „Tag ändern“, Hinweise zum Umbenennen und Löschen, Einleitung der Trainingsarten.
- **Tag im Abschluss entfällt (Micha):** Es gilt der Starttag, geändert wird er unter „Bearbeiten“. Bekannte Folge: Nachtragen braucht zwei Schritte.
- **Offene Sätze im Abschluss:** „Diese Übungen sind noch nicht vollständig abgehakt“, darunter „Was offen bleibt, wird nicht gespeichert.“ „Vollständig“, weil auch Übungen mit einzelnen offenen Sätzen dort stehen.
- **Ohne Rückfrage nach demselben Maßstab:** Ziffernhinweis bei den Vorgaben von EMOM, AMRAP und Intervall; „Noch kein Block“ auch im laufenden Workout und in der Vorlage; „als neue Übung“ auch bei der Übungswahl im Workout; „Die Werte sind übernommen“; „beide Seiten zusammen“ unter den Diagrammen; „Die Stoppuhr läuft erst ab ‚Starten‘“ beim Anpassen; „auf der Startseite“ bei allen Trainingsarten in der Liste; doppelter Hinweis auf Sätze ohne Haken beim Bearbeiten; „Sätze ändern, löschen oder nachtragen“ und „Tag ändern“ bei Grease the Groove; kürzerer Text bei „Eigenständig“; Hinweis zum Umbenennen einer Übung angeglichen.
- **Bewusst geblieben:** Hinweise zu Löschen, Wiederherstellen, Import, Abmelden und zum Abwählen von Messgrößen, Texte in leeren Listen, die Beschreibungen der Formate.
- **Rückmeldung (Micha, 31.12.2026):** sieht erstmal gut aus. **Für Schritt 3 vorgemerkt:** „Vorlagen“ heißt in der App künftig „Workouts“, überall gleich (Reiter in Verwalten, „Neue Vorlage“, „Vorlage bearbeiten“, „Als Vorlage speichern?“, Meldungen).

### 31.12.2026, Optik und Orientierung (Fassung 0.22.0)

Grundlage: Bildschirmskizzen v6 (`01_Design\Bildschirmskizzen\bildschirmskizzen-v6.html`), von Micha mit den Vorschlägen freigegeben („Ja, so bauen“).

- **Entschieden (Micha):** Leiste unten; Schnelleintrag mit vier gleich großen Feldern (Variante A); „Workout“ für den gespeicherten Aufbau, „Training“ für das Gemachte; dritte Kachel wahlweise mit Distanz, Dauer oder Einträgen.
- **Kachelwert, Schemaversion 4:** neues Feld `startseite_wert` an der Trainingsart, ergänzt mit `distanz_m`, damit sich an bestehenden Kacheln nichts ändert. „Einträge“ zählt Einträge mit mindestens einem gezählten Satz der Trainingsart. „Dauer“ ist die Zeit in den Sätzen, nicht die Trainingsdauer.
- **Startseite:** „Verwalten“, „Auswertung“ und „Ganzer Verlauf“ entfallen als Knöpfe, sie stehen in der Leiste. Die Leiste fehlt im Training und in Formularen, damit niemand versehentlich hinausspringt.
- **Knöpfe und Kopfzeile:** Kleine Aktionen haben einen Rahmen. Die Kopfzeile mit „Abbrechen“ bleibt beim Scrollen stehen.
- **Training erfassen:** Haken als Zeichen (Umriss offen, gefüllt erledigt), Überschriften einmal über den Sätzen, „+ Satz“, „+ Übung“ und „+ Notiz“ in einer Zeile. Im Wechsel stehen Name und Wert nebeneinander; bei zwei Werten steht der Name darüber, weil sonst „12,35 km“ nicht ins Feld passt. Ab drei Werten bekommen die Felder eine eigene Zeile.
- **Meine Workouts:** unter dem Namen nur die Zahl der Übungen, beim gewählten je Übung eine Zeile, gleiches Gewicht nur einmal („12 kg · 10, 8, ○ Wdh je Seite“).
- **Verwalten:** Suche, Auswahl nach Trainingsart, eigenes Archiv. Von der Trainingsart führt „Ansehen“ zu ihren Übungen.
- **Auswertung:** Diagramm der Trainingsdauer, Trainingsarten auf- und zuklappbar.
- **Abweichungen von der Skizze:** Je Übung steht in der Auswertung „Ansehen“ statt „Verlauf“, weil „Verlauf“ schon in der Leiste steht. „Noch nie gemacht“ fehlt weiter, das hatte Micha für 0.21.0 gestrichen.
- **Bezeichnungen nur in der Oberfläche geändert.** Gespeicherte Daten, Feldnamen und dieses Protokoll behalten „Vorlage“ und „Workout“.

### 31.12.2026, Grease the Groove beenden und mehrere Übungen (Fassung 0.23.0)

- **0.22.0 am iPhone geprüft (Micha): passt alles.**
- **Entschieden (Micha):** alle Übungen untereinander auf einer Karte, damit ein Satz immer einen Tipp kostet; ein Knopf „Für heute beenden“ für alle Übungen; weiter ein Eintrag je Tag.
- **Schemaversion 5** ohne Änderung an vorhandenen Daten: Eine ältere Fassung kennt nur eine Übung und würde die weiteren beim nächsten Satz überschreiben.
- **Ohne Rückfrage festgelegt:** „Für heute beenden“ ohne Rückfrage, dafür mit „Rückgängig“. Nach dem Beenden sammelt ein neuer Start im selben Eintrag weiter. Seine Satzgröße geht dem letzten Satz vor. Der Start einer Übung hat „Rückgängig“, falls es die falsche war. Werden unter „Sätze bearbeiten“ alle Sätze einer Übung gelöscht, verschwindet sie von der Karte. Bei mehreren Übungen steht im Verlauf nur die Zahl der Sätze, weil eine Summe über verschiedene Übungen nichts aussagt.

### 31.12.2026, Etappe B abgenommen, Schalter umbenannt (Fassung 0.23.1)

- **0.23.0 am iPhone geprüft (Micha): passt alles. Etappe B ist abgenommen (Micha).**
- **Schalter im Schnelleintrag (Micha):** Er heißt „Grease the Groove“, darunter „Einzelne Sätze über den Tag verteilt“. „Über den Tag sammeln“ entfällt. Damit heißen Schalter, Knopf und Karte gleich. Die Hinweise bei schon laufendem oder beendetem Tag bleiben.

### 01.01.2027, Design E: Plan und Entscheidungen (noch nicht eingebaut)

Grundlage: `01_Design\Uebergabe-Design-E` mit `ANLEITUNG.md`. Geändert wird nur das Aussehen, Ausnahmen nennt die Anleitung. Gebaut wird auf dem Zweig `design-e`, jeder fertige Schritt wird am iPhone geprüft.

- **Entscheidungen aus der Anleitung (Micha):** Leiste unten nur mit Symbolen; „+ …“ statt „Andere Zahl“; „Übersicht“ statt „Heute“ als Name der Startseite; „GtG beenden“; „Bearbeiten“ statt „Sätze bearbeiten“; kleinere, leisere Knöpfe mit größerer Tippfläche; kein Zusatztext beim „○“; Sicherungszeile auf der Übersicht nur, wenn etwas offen ist; „Start 16:45 Uhr“; Felder werden nicht breiter, nur weil kein Gewicht erfasst wird; Wochenleiste auf der Übersicht.
- **Regel „Wege sind beschriftet“, neuer Wortlaut (Micha):** „Wege in der Oberfläche sind beschriftet. Kein bloßes ‚›‘, kein unbeschriftetes Antippen einer Karte, kein langes Drücken. Ausgenommen sind nur die Leiste unten (Symbole) und der Knopf ‚+ …‘ bei Grease the Groove. Beide tragen für Vorlesehilfen einen Namen.“ `CLAUDE.md` und Datenmodell ziehen mit Schritt 2 nach.
- **Ergänzend entschieden (Micha):**
  - Die Entwürfe 08 bis 11 und 13 gelten.
  - Die Seite einer Übung bekommt die Leiste unten. Sie ist kein Formular.
  - Listen zeigen oben den Namen, darunter Tag („29. Dez.“) und Werte. Die Notiz bleibt sichtbar. Trainings ohne Namen zeigen weiter ihre Übungen.
  - Bei „○“ bleibt der blasse Wert vom letzten Mal, weil der Haken ihn übernimmt. Der Entwurf zeigt nur „m:ss“.
  - Im Wechsel steht die Einheit in der Zeile, wenn sie nicht zur Überschrift der Runde passt (z. B. km unter „Wdh“).
  - Die Schrift Figtree liegt in der App statt bei Google, damit sie offline sofort stimmt.
- **Bleibt wie bisher:** Der Kopf bleibt beim Scrollen stehen (31.12.2026). „Meine Workouts“ behält die feste Reihenfolge. Was im Entwurf fehlt, bleibt erhalten.
- **Zu beobachten:** Der offene Haken wird rund und ähnelt dem „○“. Haken und „•••“ liegen eng beieinander.
- **Schritt 1, Testseite `statusleiste-test/`:** drei Varianten für Uhrzeit und Akku am oberen Rand, jede mit eigenem Symbol. A wie die App heute, B und C mit dem Wert `default`. Veröffentlicht ohne neue Fassung, weil sich an der App nichts ändert. Wird nach dem Test gelöscht.
- **Ergebnis am iPhone (Micha, 01.01.2027, hell und dunkel):** Mit `default` (B und C) reicht der Kopf bis an den oberen Rand, Uhrzeit und Akku sind im hellen Modus dunkel und im dunklen weiß. Die Farbangabe macht keinen sichtbaren Unterschied. Mit `black-translucent` und dunkelgrünem Streifen (A) legt das iPhone einen verwaschenen Streifen über den Kopf und macht den Titel unscharf. **Die App bekommt `default`.** Offen ist, ob ein vorhandenes Symbol den neuen Wert übernimmt. Dafür ist A nachträglich auf `default` umgestellt (Stand 2).
- **Ein vorhandenes Symbol behält die alte Einstellung (Micha, 01.01.2027):** A zeigt `default` als Wert, das iPhone stellt aber weiter wie bei `black-translucent` dar (Abstand oben 62 px, bei B und C 0 px). Für die neue Einstellung muss das App-Symbol einmal gelöscht und neu abgelegt werden. Auch ohne den eigenen Streifen (A, Stand 3) bleibt der Schleier (Micha, 01.01.2027). Die Testseiten sind gelöscht.

### 01.01.2027, Design E, Schritt 2: Grundlage (Fassung 0.24.0, veröffentlicht am 01.01.2027)

- **Umgestellt:** Farben und Werte aus `variablen.css`, Schrift Figtree, Kopf, Karten, Knöpfe, Felder, Haken, Umschalter, Auswahlknöpfe mit Häkchen, Leiste mit Symbolen. „Heute“ als Name der Startseite heißt „Übersicht“. Aufbau und Abläufe der einzelnen Bildschirme folgen in Schritt 3.
- **Lime nur als Fläche:** Auf Weiß wäre es als Schrift oder Rand nicht zu lesen. Wo die alte Akzentfarbe Schrift war, steht jetzt Grau, Schwarz oder Dunkelgrün.
- **Kopf:** „Abbrechen“ und „‹ Zurück“ rechts. Gibt es beide, steht „‹ Zurück“ in der Zeile darunter. Die Reiter in „Verwalten“, „Auswertung“ und auf der Seite einer Übung stehen schon jetzt im Kopf, weil sie auf dem hellen Hintergrund nicht zu erkennen wären. Der eigene Streifen am oberen Rand entfällt.
- **Schrift in der App:** `schrift/figtree.woff2` (20 KB, Lizenz SIL Open Font License, liegt daneben). Der Verweis auf Google Fonts und der eigene Zwischenspeicher dafür entfallen. Ein Test prüft, dass der Service Worker jede Datei aus `styles.css` vorhält und keine fehlende Datei nennt, denn daran würde das ganze Update scheitern.
- **Symbol neu anlegen:** Micha legt erst das neue Symbol an, meldet sich dort an und vergleicht die Daten. Erst danach löscht er das alte. So geht nichts verloren, falls die Anmeldung hakt.

### 01.01.2027, Design E, Schritt 3, Runde Training (Fassung 0.25.0, veröffentlicht am 01.01.2027)

- **0.24.0 am iPhone geprüft (Micha): passt alles.** Das App-Symbol ist neu angelegt. Ganz zum Schluss von Design E wird das App-Symbol selbst an das neue Aussehen angepasst (Micha).
- **Umgebaut nach den Entwürfen 12 bis 14:** Uhrleiste mit „‹ Übersicht“ links, Uhr in der Mitte, „Start 16:45 Uhr“; Satzzeilen mit „Satz 1“, festen Feldbreiten und Einheiten einmal über den Spalten; leise Aktionen mit Symbol; Ergebnis mit grünem Haken; „Training beenden“ mit der Dauer groß im Kopf, „Training verwerfen“ klein neben „Speichern“.
- **Gilt auch ohne eigenen Entwurf:** „Training bearbeiten“, „Workout anlegen“ und „Grease the Groove“ bearbeiten nutzen dieselben Zeilen und sehen deshalb schon gleich aus.
- **Ohne Rückfrage festgelegt:**
  - Im Wechsel richtet sich die Überschrift der Runde nach den Zeilen, zu denen sie am häufigsten passt, mit automatischem Test. Passt eine Zeile nicht, steht die Einheit am Feld. Bei Zeiten steht keine, der Doppelpunkt zeigt es schon.
  - Hat ein Block einen Namen, steht er groß und das Format klein darüber.
  - Die Rundenzahl im Ergebnis ist grau, solange sie nur vorbefüllt ist, und wird beim Tippen dunkel.
  - Bei „Training beenden“ klebt nur die Titelzeile, die große Dauer scrollt mit.
  - In der Pause steht die Pausenzeit anstelle der Startzeit, danach darunter.

- **0.25.0 am iPhone geprüft (Micha, 01.01.2027): passt alles,** bis auf den Schleier am oberen Rand bei „Training beenden“. Vermutete Ursache: Das iPhone färbt den oberen Streifen nur nach einem klebenden Kopf, dieser scrollte als einziger mit. In **Fassung 0.25.1** klebt die Titelzeile auch dort. **Für alle weiteren Bildschirme gilt: Der Kopf klebt immer.**

### 01.01.2027, Design E, Schritt 3, Runde Training vorbereiten (Fassung 0.26.0, veröffentlicht am 01.01.2027)

- **0.25.1 am iPhone geprüft (Micha): Der Schleier bei „Training beenden“ ist weg.**
- **Umgebaut nach den Entwürfen 04 bis 11:** „Workout starten“, „Meine Workouts“ (auch leer), „Neuer Block“, „Übung wählen“, Sätze und Werte, Vorgaben. Auswahlzeilen stehen in einer Karte, die Beschriftung steht im Feld, „Zuletzt …“ im Kopf. Abläufe, Rechenregeln und Daten sind unverändert.
- **Wie freigegeben:** Das gewählte Workout klappt an seinem Platz auf, die Reihenfolge bleibt. Bei „Training wiederholen“ steht oben der Name (ohne Namen die Übungen), darunter Tag, Zahl der Übungen und Dauer.
- **Datum als „Di, 29. Dez.“,** mit Jahr, wenn es nicht das aktuelle ist. Gilt überall, wo bisher „Di, 29.12.“ stand, also auch in Übersicht, Verlauf und bei den Bestwerten.
- **Ohne Rückfrage festgelegt:**
  - Monate kurz: Jan., Feb., März, Apr., Mai, Juni, Juli, Aug., Sept., Okt., Nov., Dez.
  - „Wählen“ mit Pfeil führt weiter, „Wählen“ mit Kreis wählt auf demselben Bildschirm aus.
  - Viele verschiedene Sätze vom letzten Mal stehen unter dem Kopf statt darin, sonst würde der klebende Kopf zu hoch. Dort steht auch „Letzter Satz, noch kein Training mit dieser Übung.“
  - Gibt es keine Werte vom letzten Mal, steht im Kopf „Neuer Block · Klassisch“, beim Ändern von Vorgaben „Vorgaben ändern“.
  - Vorbefüllte Zahlen sind grau und werden beim Tippen dunkel. Leere Felder haben einen Rand statt einer Fläche. Beides wie in den Satzzeilen, auch bei den Stufen der Pyramide.
  - Ein einzelnes Feld bleibt halb so breit wie die Karte. Beim Intervall stehen Arbeit und Pause nebeneinander, Runden darüber.
  - Die Schreibweise der Werte bleibt „3 × 24 kg · 15 Wdh“. Der Entwurf zeigt „3 × 24 kg × 15“, das sind Beispiele.
- **Geprüft** im Browser mit dem Testkonto, hell und dunkel, dabei ein Testtraining gestartet, gespeichert und wieder gelöscht. Den leeren Zustand von „Meine Workouts“ nur nachgestellt, weil im Testkonto Workouts gespeichert sind.
- **0.26.0 am iPhone geprüft (Micha, 01.01.2027): passt alles.**

### 01.01.2027, Design E, Schritt 3, Runde Übersicht und Eintragen (Fassung 0.27.0, veröffentlicht am 01.01.2027)

- **Umgebaut nach den Entwürfen 01 bis 03 und 15 bis 17:** Übersicht (auch mit laufendem Training und ohne Einträge), Schnelleintrag, „Grease the Groove“ bearbeiten. Abläufe, Rechenregeln und Daten sind unverändert.
- **Wie freigegeben:** Wochenleiste (mit automatischem Test); „+ …“, „GtG beenden“ und „Bearbeiten“ auf der Karte; Hinweis zur Sicherung nur, wenn etwas offen ist; in Listen oben der Name, darunter Tag und Werte, dann die Notiz. Trainings ohne Namen zeigen ihre Übungen. Die Listen gelten auch im Verlauf, sein Aussehen folgt mit der nächsten Runde.
- **Ohne Rückfrage festgelegt:**
  - Die große Dauer beim laufenden Training scrollt mit, die Titelzeile klebt (wie bei „Training beenden“). In der Pause steht die Pausenzeit neben der Startzeit, nach „Fertig“ heißt der Knopf „Abschließen“.
  - „Vergessen zu stoppen?“ steht oben unter der Dauer statt unten bei den Knöpfen. Wie bisher führt erst die Antwort weiter.
  - Das angelegte Workout bleibt als grüne Leiste über den Knöpfen, damit „Öffnen“ ohne Scrollen zu erreichen ist.
  - Im Schnelleintrag bleibt „Speichern“ direkt unter den Zahlen (28.11.2026). Beim Bearbeiten steht „Löschen“ links daneben, die Rückfrage darunter.
  - Titel gekürzt, damit sie in eine Zeile passen: „Weitere Übung“ (vorher „Übung dazunehmen“), „Eintrag bearbeiten“ (vorher „Schnelleintrag bearbeiten“).
  - Ein Feld, in dem gerade getippt wird, ist weiß mit kräftigem Rahmen. Gilt auch bei Vorgaben und Ergebnis, nicht in den Satzzeilen.
- **Geprüft** im Browser mit dem Testkonto: Grease the Groove mit drei Übungen, Schnelleintrag anlegen, ändern, löschen, Training laufend, pausiert, beendet und angelegt. Ohne Netz erscheint der Hinweis und verschwindet danach. Nur nachgestellt: die leere Übersicht, der graue Hinweis mit Wolke und der Ablauf von 24 Stunden. Alle Testdaten wieder gelöscht.
- **Nur am iPhone zu klären:** ob „Speichern“ über der echten Zifferntastatur ganz zu sehen ist. Im Browser gemessen sitzt er bei gleichen Übungen nicht tiefer als in 0.26.0, wo er zu sehen war.
- **0.27.0 am iPhone geprüft (Micha, 01.01.2027): passt alles.**

### 01.01.2027, Design E, Schritt 3, Runde Nachsehen und pflegen (Fassung 0.28.0, veröffentlicht am 01.01.2027)

- **Umgebaut nach den Entwürfen 18 bis 22:** Verlauf (eine Karte je Monat mit Zahl der Einträge), Auswertung und Seite einer Übung (erstes Diagramm groß im grünen Kopf), Übungsliste unter „Verwalten“, Formular für Übungen. Rechenregeln und Daten sind unverändert.
- **Ohne Rückfrage festgelegt:**
  - Der grüne Kopf mit Diagramm scrollt mit, nur die Titelzeile klebt (wie auf der Übersicht).
  - Was im Entwurf fehlt, bleibt: Balken antippen, Bestwerte, „Alle Einträge ansehen“, „archiviert“, Notiz im Verlauf.
  - „Übung löschen“ steht links neben „Speichern“. Die Rückfrage erscheint darüber und wird ins Bild geholt.
  - Das Formular für Trainingsarten sieht gleich aus, weil es denselben Rahmen nutzt. Die Reiter „Trainingsarten“, „Workouts“ und „Sicherung“ folgen mit Schritt 4.
  - Die Auswahl „Alle Trainingsarten“ hat 16 statt 14 px Schrift, sonst vergrößert das iPhone beim Antippen die Seite. Dafür ist sie etwas breiter als das Suchfeld.
  - Ohne Trainingsdauer steht „In diesem Zeitraum keine Trainingsdauer erfasst.“, weil daneben trotzdem Einträge stehen können (z. B. Grease the Groove).
  - Schalter tragen eingeschaltet ein Häkchen, auch im Schnelleintrag.
- **Test angepasst:** Der Auswahlpfeil steckt als Bild direkt im Stil („data:“). Der Test, ob der Service Worker alle Dateien vorhält, übergeht solche Bilder, echte Dateien prüft er weiter.
- **Geprüft** im Browser mit dem Testkonto, hell und dunkel: alle vier Zeiträume, Balken antippen, Sprung zurück an dieselbe Stelle, Namen tippen mit Hinweis auf ähnliche Übungen, „Einseitige Übung“ mit Frage nach bisherigen Einträgen, „Zweite Übung“, Archiv. Beim Prüfen wurde nichts gespeichert oder gelöscht. Nur nachgestellt: leerer Verlauf und sehr lange Zahlen im Kopf.
- **0.28.0 am iPhone geprüft (Micha, 01.01.2027): passt alles.**

### 01.01.2027, Design E, Schritt 4, Bildschirme ohne Entwurf (Fassung 0.29.0, veröffentlicht am 01.01.2027)

- **Umgebaut mit den Bausteinen der bisherigen Runden:** Anmeldung, „Verwalten“ (Trainingsarten, Workouts, Sicherung), Wiederherstellen, Daten importieren, „Workout anlegen“, „Workout anpassen“, „Workout bearbeiten“, „Training bearbeiten“, „Als Workout speichern?“. Daten und Abläufe unverändert, kein Tipp mehr.
- **Ohne Rückfrage festgelegt:**
  - Löschen und Verwerfen stehen überall klein links neben dem Hauptknopf, wie schon bei „Training beenden“ und den Übungen. Die Rückfrage erscheint darüber und wird ins Bild geholt.
  - „Angelegtes/Angepasstes Workout verwerfen“ heißt sichtbar nur „Verwerfen“, weil daneben „Speichern“ und „Starten“ stehen. Vorlesehilfen bekommen den langen Namen, die Rückfrage nennt ihn ganz. Im Datenmodell (Abschnitt 11) stand dafür noch „Abbrechen“, die App sagt schon seit 0.10.0 „verwerfen“. Micha vorgelegt, ohne Einwand angeglichen (01.01.2027).
  - „Als Workout speichern?“: Die Abweichungen und „Workout aktualisieren“ stehen zusammen in einer Karte, das neue Workout mit Namen in der zweiten.
  - Bei den automatischen Kopien steht „Wählen“ mit Pfeil statt „Diese wählen“, weil es zum nächsten Bildschirm führt.
  - „Alle Läufe ansehen“ steht in der Vorschau-Karte.
- **Geprüft** im Browser mit dem Testkonto, hell und dunkel. Dabei auch die übrigen Zustände aus der Anleitung: pausiertes, angelegtes und beendetes Training auf der Übersicht, EMOM, AMRAP, Intervall, For Time, Pyramide, Frei, „Zeit übernehmen“, Schnelleintrag mit Schalter „Grease the Groove“. Sie waren mit den früheren Runden schon umgestellt. Nur nachgestellt: „Als Workout speichern?“ und der Reiter „Workouts“ ohne Workouts. Wiederherstellen und Importieren nur bis zur Vorschau, es wurde nichts ausgeführt. Der Service Worker ließ sich im eingebauten Browser nicht anmelden, auch nicht für die veröffentlichte Fassung 0.28.0. Den Start ohne Netz prüft deshalb Micha am iPhone.
- **0.29.0 am iPhone geprüft (Micha, 01.01.2027):** passt, bis auf zwei Punkte. **Behoben in 0.29.1:**
  - Das Datumsfeld unter „Anderer Tag“ ragte rechts über die Karte. Das iPhone rechnet bei seinem eigenen Datumsfeld den Innenabstand zur Breite dazu. Das Feld hat jetzt das Aussehen der App, überall wo es vorkommt (Training, Schnelleintrag, Grease the Groove).
  - „Speichern“ ist beim Anlegen eines Workouts nur so breit wie nötig, „Starten“ bekommt den Platz.
- **0.29.1 am iPhone geprüft (Micha, 01.01.2027):** Das Datumsfeld passt. **Geändert in 0.29.2:** Die drei Knöpfe bei „Workout anlegen“ sind gleich breit (Micha). Damit es überall gleich aussieht, gilt das für alle Zeilen mit „Löschen“ oder „Verwerfen“ neben dem grünen Knopf.
- **0.29.2 am iPhone geprüft (Micha, 01.01.2027): passt alles.**
- **App-Symbol, Fassung 0.30.0 (Micha, 01.01.2027):** Figur im Liegestütz statt „FT“ auf Blau.
  - Haken, Kettlebell und Kalender verworfen: Es soll etwas Sportliches sein, aber allgemeiner als ein Gerät. Liegestütz statt Laufen oder Langhantel, weil er ohne Gerät auskommt.
  - Dunkelgrün auf hellem Grün, weil das auf hellem und dunklem Hintergrund auffällt.
  - Selbst gezeichnet. Haltung und Proportionen richten sich nach einem Bild von Micha, das wahrscheinlich einer Bildagentur gehört. Deshalb ist es keine Kopie.
  - Die Zeichnung liegt in `docs/referenz/app-symbol/app-symbol.svg`. Daraus sind die drei Bilddateien erzeugt, ohne runde Ecken, denn die schneidet das iPhone selbst.
- **0.30.0 am iPhone (Micha, 01.01.2027): Das neue Symbol steht im Teilen-Menü, beim Ablegen auf dem Home-Bildschirm aber nicht.** Vermutete Ursache: Die Bilder hießen wie vorher, und der Zwischenspeicher im Browser liefert beim ersten Öffnen noch die alte Seite. Sicher nachweisen lässt sich das nur am iPhone. **Geändert in 0.30.1:**
  - Die Bilder heißen jetzt `symbol-180.png`, `symbol-192.png` und `symbol-512.png` und haben keine Durchsichtigkeit mehr. **Bei jedem neuen Symbol neue Dateinamen vergeben.**
  - Die alten Dateien bleiben vorerst mit dem neuen Bild liegen, damit eine noch zwischengespeicherte alte Seite sie findet.
  - Die Anmeldeseite zeigt unten die Fassung. So ist vor dem Ablegen zu sehen, ob die neue Seite geladen ist.
- **0.30.1 am iPhone (Micha, 01.01.2027): Fassung stimmt, beim Ablegen aus Firefox erscheint trotzdem nur ein „F“ auf Schwarz.** Die Vermutung mit den Dateinamen war damit nicht die Ursache. Passend dazu gibt es Fehlerberichte zu Firefox auf dem iPhone ([35900](https://github.com/mozilla-mobile/firefox-ios/issues/35900), [33663](https://github.com/mozilla-mobile/firefox-ios/issues/33663)): Firefox übergeht beim Ablegen das Symbol der Seite und setzt den Anfangsbuchstaben ein, Safari zeigt es richtig. **Folge:** Die App zum Ablegen in Safari öffnen. An der App ist nichts zu ändern. **Über Safari abgelegt stimmt das Symbol (Micha, 01.01.2027).** Zeigt Safari „404“, ergänzt es vermutlich die Adresse der gelöschten Testseite: volle Adresse kopieren und einsetzen.

## Parkplatz

- *Erledigt mit 0.19.0:* **Auswertung mit Balken** (22.12.2026, Micha): Der Verlauf je Übung als Liste ist unübersichtlich, die einzelnen Sätze sind nicht wichtig. Vorbild Apple Health: Balken über die Zeit, Zeitraum umschaltbar (Woche, Monat, 6 Monate, Jahr), oben eine große Zahl. Offen: was bei Übungen mit Gewicht gezeigt wird.

- **Angefangene Runde einfacher** (22.12.2026, Micha: später): Wer angefangene Runden ohnehin nachträglich bearbeiten kann, braucht kein eigenes Feld beim Ergebniseintrag. Beim Umbau beachten: „Einzelne Runden ändern“ muss dann auch eine angefangene Runde anlegen können.

- *Erledigt mit 0.22.0:* **„Abhaken“ als Haken** statt als Wort (22.12.2026, Micha): für die Optik-Runde.
- **Puls aus Garmin zu den Einträgen holen** (22.12.2026, Micha: später). Garmin bietet seit Herbst 2026 doch eine Schnittstelle für Privatanwender ([Personal API](https://developer.garmin.com/gc-developer-program/personal/personal-api/)), nur lesend, Schlüssel höchstens ein Jahr gültig. Michas Wunsch: Schlüssel in der App eingeben, die App holt und ergänzt den Puls. Hindernis: Garmin lehnt Anfragen von fremden Webseiten ab (Test ohne Schlüssel am 22.12.2026, Antwort 403), die App bräuchte deshalb einen kleinen Vermittlungsdienst. Übungen und Gewichte kommen nie aus Garmin.

*Ideen, die während der Durchsicht auftauchen und zu keinem aktuellen Bereich gehören.*

- *Erledigt mit 0.22.0:* **Auswahlfrage bei „Je Seite“ schöner gestalten** (22.12.2026, Micha, in der Runde zu Optik und Layout): „Für welche Einträge gilt das?“ sieht nicht gut aus. Am iPhone stehen die zwei Knöpfe verschieden breit untereinander, und „Speichern“ verdeckt die letzte Zeile des Hinweises.
- *Erledigt mit 0.22.0:* **„Abbrechen“ in der Kopfzeile besser erkennbar machen** (22.12.2026, Micha, in der Runde zu Optik und Layout): Es ist manchmal schwer zu erkennen, und beim Scrollen verschwindet die Kopfzeile ganz.
- **Timer in der App** (22.12.2026, Micha): Bildschirm anlassen und piepen, solange die App offen ist. Nach den Formaten am iPhone ausprobieren (Ton neben Musik und bei Stummschaltung). Native App verworfen: kostenlos nur 7 Tage gültig, kein Mac, Oberfläche neu.
- **Freie Messgrößen** (aus Bereich 1): nach Version 0 prüfen, ob sie überhaupt noch eingebaut werden. Bisher fehlt kein Anwendungsfall.
- *Erledigt mit 0.17.0:* **Neue Bestwerte anzeigen** (aus Bereich 1, für Version 1): Wird ein Bestwert erreicht (meiste Wiederholungen, weiteste Distanz, höchstes Gewicht usw.), soll das je Übung bzw. Aktivität sichtbar werden.
- **Schlagworte** (aus Bereich 1): erster Anwendungsfall „Kettlebell“ für Kettlebell-Übungen innerhalb von Krafttraining. Später einbauen, wirkt rückwirkend.
- *Erledigt mit 0.22.0:* **Runde zu Optik und Layout nach Etappe B** (28.11.2026, Micha): eigener Durchgang, wenn ein paar Wochen echte Trainings erfasst sind. Bis dahin gilt das Aussehen der Skizze v5. Beobachtungen hier sammeln. Ausnahme: Was die Eingabe schneller oder langsamer macht, wird beim Bau des jeweiligen Bildschirms besprochen. Dazu gehören die beiden folgenden Punkte.
- *Erledigt mit 0.22.0:* **Optik** (aus Bereich 2, in der Runde zu Optik und Layout): Der Haken an der Satzzeile wirkt ausgegraut, als wäre er gesperrt. Funktioniert, muss aber klar als antippbar erkennbar sein.
- **Optik** (aus Bereich 4): Zeichen für „beim letzten Mal nicht gemacht“ an einer Satzzeile festlegen. Kurz, kein Text. Darf nicht mit dem Haken oder einer gesperrten Zeile verwechselbar sein.
- *Erledigt mit 0.23.0:* **Grease the Groove mit mehreren Übungen gleichzeitig** (aus Bereich 3): erst, wenn es vorkommt.
- **Aktivität samt Übungen ausblenden** (aus Bereich 5): erst, wenn das Einzeln-Archivieren der Übungen nervt.
- **Verlauf filtern und durchsuchen** (aus Bereich 6): nach Übung oder Aktivität, erst wenn die Liste lang wird.
- **App für andere Nutzer öffnen** (aus Bereich 7): technisch durch Konten und getrennte Daten vorbereitet. Nötig wären Registrierung, Passwort vergessen, Konto löschen, erster Start ohne Daten sowie Impressum, Datenschutzerklärung, Auftragsverarbeitung und rechtliche Klärung zu Gesundheitsdaten. Dann ein eigenes Google-Konto als Projektinhaber.
- **Michas Frau nutzt die App mit** (01.01.2027, Micha: Interesse, frühestens nach ein paar Wochen eigener Nutzung): Sie hat ein Android-Handy. Kleiner als eine Öffnung für alle: Konto von Hand in der Firebase-Konsole anlegen, die Zugriffsregeln trennen die Daten schon. Zu tun: auf Android prüfen (bisher nur iPhone), erster Start ohne Daten, App-Symbol für Android, auf Wunsch Übungsliste ohne Trainings übernehmen. Vorher in der Firebase-Konsole prüfen, ob sich Fremde selbst registrieren können.
- **Auswertung am PC** (aus Bereich 7): Mit der Spiegelung in Firebase grundsätzlich möglich, erst nach Version 0.
- **Puls und andere Uhrwerte aus Garmin ergänzen** (26.11.2026): geparkt. Einziger Nutzen wäre Vollständigkeit, keine geplante Auswertung verwendet den Puls, und Garmin behält die Daten ohnehin. Das Nachtragen je Einheit wäre ein Pflichthandgriff (Export, Import, Zuordnen), wie ihn die App abschaffen soll. *(Überholt am 22.12.2026, siehe oben:)* Eine direkte Garmin-Schnittstelle gibt es für private Projekte nicht (geprüft 14.10.2026), nur Import über Dateien. Wieder anschauen, wenn der Puls in der App konkret fehlt. Dann ist die Zuordnung über die Uhrzeiten der Einträge auch rückwirkend und automatisch möglich.
- *Erledigt mit 0.18.0:* **Einmalige Übernahme der Läufe aus Garmin:** vorgezogen, frischer Export mit 90 Läufen liegt seit 22.12.2026 vor (siehe „Bau“, Fassung 0.17.0).
- *Erledigt mit 0.22.0:* **Vorschau unter „Meine Workouts“ und „Workout wiederholen“** (22.12.2026, Micha, in der Runde zu Optik und Layout): Alle Sätze einer Übung in einer Textzeile („12 kg · 10 Wdh je Seite, 12 kg · 8 Wdh je Seite, ○“) sind schon bei einer Übung unübersichtlich, bei mehreren reicht das nicht. Andere Darstellung finden, z. B. je Übung eine eigene Zeile mit Name und Satzzahl, gleiches Gewicht nur einmal genannt.
- *Erledigt mit 0.21.0:* **Runde zu Erklärtexten** (21.12.2026, Micha): Unter vielen Knöpfen und Aktionen stehen Sätze, die eher erklären, warum etwas gebaut wurde („Die Stoppuhr läuft erst ab ‚Starten‘ …“). Durchgehen, welche Erklärung an welcher Stelle wirklich hilft, den Rest kürzen oder streichen. Zusammen mit der Runde zu Optik und Layout oder spätestens vor dem Ende von Version 0.
