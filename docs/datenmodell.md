# Datenmodell Fitness-Tagebuch v0.6 – Fassung für Version 0

Stand: 26.11.2026. Grundlage für den Bau von Version 0. Beschreibt, was die App speichert und nach welchen Regeln sie rechnet, nicht wie sie aussieht.

**Quellen:** Datenmodell v0.5 (im Vault) und die Durchsicht der Bereiche 1 bis 8 in `docs/durchsicht-protokoll.md`. Die Bedienung zeigt die Bildschirmskizze Version 5 (OneDrive, `01_Projekte\App Fitnesstagebuch\01_Design\Bildschirmskizzen\bildschirmskizzen-v5.html`).

**Gültige Fassung:** diese Datei im Repository. Änderungen während des Baus werden hier eingetragen und in `docs/durchsicht-protokoll.md` unter „Bau“ begründet. Wo Skizze und dieses Modell voneinander abweichen, gilt dieses Modell.

**Änderungen gegenüber v0.5:**

- **Begriff:** „Aktivität“ heißt jetzt **Trainingsart** (Bereich 8), auch in den Feldnamen. Grund: Bei Garmin heißt jede einzelne Aufzeichnung „Aktivität“.
- **Fundament:** Die Daten liegen lokal und werden automatisch in Firebase gespiegelt, je Konto getrennt. Vor jeder Schemaänderung entsteht eine Vollkopie. Der JSON-Export bleibt als Notausgang. Ersetzt „Daten lokal, Sicherung als Datei nach OneDrive“ (Bereich 7).
- **Eintrag statt Workout als Oberbegriff:** Workout, Schnelleintrag und Grease the Groove sind drei Arten eines Eintrags (`art`), jeweils ein Dokument mit allem, was dazugehört.
- **Laufendes Workout** ist ein normaler Eintrag mit `status` = `laufend`. Offene Zeilen werden mitgespeichert.
- **Abhaken mit Uhrzeit** (`abgehakt_am`). Daraus berechnet die App die Blockdauer bei Klassisch und Frei.
- **Ablauf am Block:** `nacheinander` oder `im_wechsel`.
- **Bezeichnungen in der App** (31.12.2026): Der gespeicherte Aufbau heißt dort „Workout“, das laufende oder gemachte „Training“. In diesem Dokument und in den Feldnamen heißt der Aufbau weiter „Vorlage“ und das Gemachte „Workout“ (`art: "workout"`). Aus „Als Vorlage speichern?“ wird in der App also „Als Workout speichern?“.
- **Vorlagen:** Name optional, Entstehung nur auf ausdrückliche Wahl, Aufbau als Liste geplanter Zeilen, Werte beim Start vom letzten Durchlauf.
- **Gestrichen für Version 0:** freie Messgrößen, `tempo_mindestdistanz_m`, `je_seite` pro Eintrag änderbar, `rahmen`, `ergebnis_block`, `runde`, `vorgabe`, `zusatzdaten`, `quelle`, `externe_id`, `archiviert` an der Trainingsart, `vorlage_id` am Block, Feld `schnelleintrag`. Was davon später kommt, steht im Anhang (Abschnitt 17).

## 1. Grundprinzip

**Die Statistik hängt an Durchgängen, nicht an Formaten.** Jede Übung in jedem Block hat eine Liste von Durchgängen mit Werten (Gewicht, Wiederholungen, Distanz, Dauer). Das Format beschreibt nur, wie sie zustande kamen.

- Jedes Training lässt sich erfassen, auch eines, das die App nicht kennt. Im Zweifel als Block `frei`.
- Es gibt **eine** Summenregel für alle Formate (Abschnitt 12).
- **Ein Durchgang zählt nur, wenn er abgehakt ist.** Offene Zeilen sind Plan und zählen nie.
- **Was beim Speichern feststeht, wird kopiert.** `je_seite` landet in der Übung im Block. Eine spätere Änderung an der Übung verschiebt keine alten Summen, außer du entscheidest es ausdrücklich (Abschnitt 7).
- **Jeder Wert, der zählt, ist von Hand korrigierbar.** Berechnete Werte sind Vorschläge, keine Sperren.
- **Nachträgliches Korrigieren ist für Ausnahmen da,** kein regelmäßiger Umweg. Der Normalfall muss ohne Korrektur richtig werden.

## 2. Statistikfragen

1. **Wie viel habe ich trainiert?** Trainingsdauer je Zeitraum.
2. **Wie viel bin ich gelaufen?** Kilometer, Dauer, Tempo (Trainingsart Laufen).
3. **Wie viele Wiederholungen?** Je Übung und je Trainingsart.
4. **Was sind meine Bestwerte?** Je Übung (Abschnitt 12).
5. **Mache ich Fortschritte?** Version 1. Die eigentliche Frage. Sie setzt voraus, dass über Monate regelmäßig erfasst wird. Deshalb bleibt schnelles Eintragen der Maßstab für alles.

Version 0 beantwortet die Fragen 1 bis 3 (Abschnitt 12). Nicht gefragt und deshalb nicht geplant: Volumen (Wdh × Gewicht), Diagramme.

## 3. Entscheidungen

- **Tagebuch, kein Trainingsplaner.** Die App hält fest, was passiert ist. Vorlagen sind Vorgaben zum Abhaken. Kein Tagesziel.
- **Alles frei anlegbar.** Trainingsarten und Übungen kommen vom Nutzer, nicht aus einer Bibliothek.
- **Das Format gehört zum Block, nicht zur Übung.**
- **Eingeben muss schneller gehen als Schreiben auf Papier.** Vorbefüllen mit den Werten vom letzten Mal ist deshalb überall die Regel.
- **Wege in der Oberfläche sind beschriftet.** Kein bloßes „›“, kein unbeschriftetes Antippen einer Karte, kein langes Drücken. Ausgenommen sind nur die Leiste unten (Symbole) und der Knopf „+ …“ bei Grease the Groove. Beide tragen für Vorlesehilfen einen Namen.
- **Stoppuhr ja, Intervall-Timer nein.** Start, Pause und Fertig speichern nur Zeitpunkte und funktionieren deshalb bei gesperrtem Bildschirm und geschlossener App.
- **Lokal speichern, automatisch in Firebase spiegeln** (Firestore, Standort Frankfurt, kostenloser Spark-Tarif). Die App arbeitet offline und liefert Änderungen nach, sobald Netz da ist. Nur ein Gerät schreibt, ein Zusammenführen ist nicht nötig. Wiederherstellen heißt anmelden.
- **Spiegelung ist keine Sicherung.** Sie überträgt Fehler genauso wie Einträge. Deshalb gibt es die Kopie vor jeder Schemaänderung (Abschnitt 13).
- **Anmeldung mit E-Mail und Passwort.** Daten von Anfang an je Konto getrennt, Zugriff nur auf eigene Daten.
- **Kein manuelles Zuordnen von Importdaten** (für einen späteren Import).

## 4. Ablage und Bausteine

Alle Daten eines Kontos liegen in Firestore unter `users/{uid}/`. Die Zugriffsregel aus Technik-Test 2 gilt unverändert: Jedes Konto liest und schreibt nur unter seiner eigenen ID.

```
users/{uid}/
  meta/zustand          Schemaversion
  trainingsarten/{id}   je Trainingsart ein Dokument
  uebungen/{id}         je Übung ein Dokument
  vorlagen/{id}         je Vorlage ein Dokument, samt Blöcken und Zeilen
  eintraege/{id}        je Eintrag ein Dokument (Workout, Schnelleintrag, Grease the Groove),
                        samt Blöcken, Übungen im Block und Durchgängen
  sicherungen/{id}      automatische Kopien vor Schemaänderungen
```

Aufbau eines Eintrags:

```
Eintrag (art: workout | schnelleintrag | gtg)
  └─ Block          (Format, Ablauf, Dauer, Notiz)
       └─ Übung im Block   (verweist auf eine Übung, je_seite kopiert)
            └─ Durchgang   (Werte je Messgröße, abgehakt_am; das, was zählt)
```

**Ein Eintrag ist ein Dokument.** Grund: Firebase zählt beim Öffnen nach mehr als 30 Minuten ohne Verbindung jedes Dokument als Lesevorgang. Kostenlos sind 50.000 pro Tag. Mit einem Dokument je Satz wäre die Grenze nach etwa zwei Jahren erreicht, mit einem je Eintrag nicht absehbar. Die Größengrenze je Dokument (1 MB) ist für einen Eintrag kein Problem.

**Kein eigener lokaler Speicher.** Der dauerhafte Zwischenspeicher von Firestore (`persistentLocalCache`) ist der lokale Speicher. Offline Gelöschtes liefert Firestore selbst nach, eine Löschmarkierung ist nicht nötig (Technik-Test 2).

**Nur auf dem Gerät, nicht gespiegelt:** der Entwurf eines Workouts vor dem Starten (Anlegen, Anpassen) und der Start von Grease the Groove bis zum ersten Satz (Abschnitt 8). Beides ist noch kein Eintrag.

**Gemeinsame Felder aller Dokumente:** `id` (UUID), `erstellt_am`, `geaendert_am` (Zeitpunkte als ISO 8601 in UTC). Verschachtelte Teile (Block, Übung im Block, Durchgang, Zeile einer Vorlage) haben nur eine `id`. Die Felder werden in den Tabellen nicht wiederholt.

**Kalendertag statt Zeitpunkt:** Das Feld `datum` speichert den Tag als Text (`2026-11-26`) in Ortszeit. Wochen-, Monats- und Jahresgrenzen hängen daran. Ein Eintrag für „gestern“ hat ohnehin keine Uhrzeit.

## 5. Messgrößen (fest im Code)

| Schlüssel | Bedeutung | Speichereinheit | Anzeige |
|---|---|---|---|
| `gewicht_kg` | Gewicht | Kilogramm | kg |
| `wiederholungen` | Wiederholungen | Anzahl | Wdh |
| `distanz_m` | Distanz | Meter | unter 1 km in m, ab 1 km in km mit bis zu zwei Nachkommastellen |
| `dauer_s` | Dauer | Sekunden | m:ss, ab einer Stunde h:mm:ss |

- **Reihenfolge überall gleich:** Gewicht, Wiederholungen, Distanz, Dauer. In der Workout-Zeile, im Schnelleintrag, in der Auswertung.
- **Eingabe der Dauer** nur mit Ziffern (3610 wird 36:10). Eingabe der Distanz in km, gespeichert in Metern.
- **Gewicht** wird so gespeichert, wie es eingegeben wird (16 für eine 16-kg-Kettlebell, auch bei zwei Geräten).
- **Vorbefüllte Felder** werden beim Antippen ganz markiert, damit die erste Eingabe den alten Wert ersetzt. Am iPhone in Etappe A prüfen.

## 6. Trainingsart

| Feld | Bedeutung |
|---|---|
| `name` | z. B. „Krafttraining“, „Laufen“, „Aufwärmen“ |
| `eigenstaendig` | ja/nein: steht für sich, ohne sichtbare einzelne Übungen |
| `auf_startseite` | ja/nein: sie erscheint als dritte Kachel im Wochenüberblick. Höchstens eine Trainingsart. Wird es bei einer gesetzt, entfällt es bei der bisherigen. |
| `startseite_wert` | was die Kachel zeigt: `distanz_m`, `dauer_s` (Summe der Dauer im Satz) oder `eintraege` (Einträge mit mindestens einem gezählten Satz dieser Trainingsart). Standard `distanz_m`. Seit Schemaversion 4. Zur Wahl stehen Distanz und Dauer nur, wenn eine ihrer Übungen sie erfasst, Einträge ab der ersten Übung. Fällt der gewählte Wert weg, entfällt `auf_startseite`. |

**Faustregel:** Eine eigene Trainingsart lohnt sich, wenn ihre Zahlen nicht in eine andere Summe gehören. Beispiel: Sprünge beim Seilspringen sollen nicht in die Wiederholungen von Krafttraining zählen.

Regeln:

- **Eigenständige Trainingsart** (Laufen, Schwimmen, Seilspringen): Sie hat intern genau eine Übung, beim Anlegen mit demselben Namen. Die Oberfläche blendet diese Übung aus und zeigt nur die Trainingsart. Erkannt wird sie über `eigenstaendig` = ja und ihre einzige Übung, nicht über den gleichen Namen. Umbenennen der Trainingsart benennt die versteckte Übung mit um.
- **Das Formular einer eigenständigen Trainingsart** zeigt Name, Messgrößen (gespeichert an der versteckten Übung) und den Schalter für die Startseite. Die versteckte Übung erscheint nicht in der Übungsliste der Verwaltung.
- **Zweite Übung für eine eigenständige Trainingsart** (z. B. Laufen und Intervalllauf): Beim Anlegen einer Übung steht die eigenständige Trainingsart normal zur Wahl. Beim ersten Mal fragt die App: „Laufen bekommt eine zweite Übung. Deine bisherigen Läufe stehen dann unter der Übung ‚Laufen‘.“ Ein Namensfeld erlaubt, die bisherige Übung dabei umzubenennen (z. B. „Dauerlauf“). Danach ist `eigenstaendig` = nein, die bisherige Übung wird sichtbar, beide zählen in die Summe der Trainingsart und in die km-Kachel. **Kein Weg zurück:** Wird die zweite Übung später gelöscht, bleibt `eigenstaendig` = nein.
- **Summen je Trainingsart** gibt es für Wiederholungen, Distanz und Dauer im Satz. **Kein Höchstgewicht je Trainingsart,** weil verschiedene Übungen in einer Zahl nichts bedeuten.
- **Umbenennen und Verschieben wirken rückwirkend,** weil alle Einträge per ID verweisen. Die Trainingsart ist eine Sicht auf die Daten, kein Teil des Trainings.
- **Löschen** nur, wenn die Trainingsart keine Übungen hat. Sonst Hinweis „Zum Löschen zuerst alle Übungen verschieben oder löschen, auch archivierte.“ Eine eigenständige Trainingsart folgt der Regel ihrer Übung: ohne Einträge und ohne Vorlage beide gelöscht, sonst die Übung archiviert.
- **Kein eigenes Archivieren.** Eine Trainingsart verschwindet aus den Auswahllisten, sobald alle ihre Übungen archiviert sind. In der Auswertung zählt sie weiter. Ihre Kachel auf der Startseite entfällt so lange (ergänzt 22.12.2026).

## 7. Übung

| Feld | Bedeutung |
|---|---|
| `name` | z. B. „Push-up“, „Kettlebell Swing“, „Warm up“ |
| `trainingsart_id` | Pflicht, genau eine Trainingsart |
| `messgroessen` | Liste der Schlüssel aus Abschnitt 5, mindestens einer, in der festen Reihenfolge |
| `je_seite` | ja/nein: Wiederholungen und Dauer stehen pro Seite |
| `archiviert` | ja/nein: ausgeblendet, Daten bleiben |

Regeln:

- **Anlegen geht überall,** wo man eine Übung braucht: Schnelleintrag, Block, Vorlage, Verwaltung.
- **Trainingsart beim Anlegen:** Voreingestellt ist die Trainingsart der zuletzt angelegten Übung (versteckte Übungen eigenständiger Trainingsarten zählen dabei nicht, ergänzt 28.11.2026). Zur Wahl steht außerdem „eigenständig“: Dann entsteht eine neue Trainingsart mit dem Namen der Übung.
- **Namensvorschläge beim Anlegen und Suchen:** Bei ähnlichen Namen zeigt die App die vorhandene Übung („Push-up existiert schon“). Ist sie archiviert: „Push-up ist archiviert · wieder einblenden“, statt eine zweite anzulegen.
- **Eine Trainingsart je Übung.** Keine Mehrfachzuordnung. Querschnitte wie „Kettlebell“ später über Schlagworte.
- **Einseitig und beidseitig sind zwei Übungen:** „Kettlebell Swing“ (20 Swings = 20 Wdh) und „Einarmiger Swing“ (je Seite, 10 je Seite = 20 in der Summe).
- **Messgrößen hinzufügen** ist erlaubt, alte Einträge haben dort keinen Wert. **Entfernen** blendet nur aus, gespeicherte Werte bleiben.
- **`je_seite` ändern:** Der Schalter heißt „Einseitige Übung“ (31.12.2026), an den Werten steht weiter „je Seite“. Hat die Übung Einträge, fragt die App „Nur für neue Einträge“ oder „Auch für die bisherigen N Einträge“. Bei „auch bisherige“ ändert sie `je_seite` in allen Übungen im Block, die auf diese Übung verweisen. Vorher legt sie eine Vollkopie an (Anlass „vor Ändern von ‚je Seite‘“), das braucht Netz; ohne Kopie ändert sie nichts. N zählt die Einträge mit dem alten Wert; gibt es keine, entfällt die Frage. Ein angelegtes, noch nicht gestartetes Workout bekommt immer den neuen Wert (ergänzt 22.12.2026).
- **Hinweis im Formular:** „Umbenennen und Wechsel der Trainingsart wirken sich auf alle bisherigen und zukünftigen Einträge aus.“
- **Löschen:** ein Knopf „Löschen“ mit Rückfrage. Ohne Einträge und ohne Verwendung in einer Vorlage (auch einer archivierten) wird die Übung wirklich gelöscht, sonst archiviert. Die Meldung sagt, was passiert ist.
- **Archivierte Übungen** stehen in der Verwaltung unter der Übungsliste in einem eigenen Archiv mit „Wieder einblenden“ (31.12.2026). Die Suche findet auch sie. Sie fehlen in allen Auswahllisten, bleiben aber in Vorlagen erhalten und zählen in der Auswertung (grau mit „archiviert“).

## 8. Eintrag

| Feld | Bedeutung |
|---|---|
| `art` | `workout`, `schnelleintrag` oder `gtg` (Grease the Groove) |
| `gtg_beendet_am` | nur bei `gtg`, optional: Zeitpunkt von „GtG beenden“. Fehlt es, läuft der Tag bis Mitternacht. Seit Schemaversion 5. |
| `status` | `laufend` oder `fertig`. Nur ein Workout kann `laufend` sein, höchstens eins gleichzeitig. |
| `datum` | Kalendertag (Abschnitt 4), beim Abschluss und beim Bearbeiten änderbar |
| `startzeit` | Zeitpunkt „Starten“ (nur Workout) |
| `endzeit` | Zeitpunkt „Fertig“ (nur Workout) |
| `pausen` | Liste von Unterbrechungen, je `beginn` und `ende` (nur Workout) |
| `dauer_s` | Trainingsdauer, **der Wert, der zählt** (siehe unten) |
| `dauer_quelle` | `stoppuhr`, `eingegeben` oder `bloecke` |
| `name` | optional |
| `notiz` | optional |
| `vorlage_id` | optional, Verweis auf die Vorlage, aus der das Workout stammt |
| `abgewaehlt` | Liste von Vorlagen-Block-IDs, die beim Start aus der Vorlage abgewählt wurden (nur für die Frage nach dem Abschluss, Abschnitt 11) |
| `bloecke` | geordnete Liste (Abschnitt 9) |

### Wege zu einem Eintrag

| Weg | Was passiert | Stoppuhr |
|---|---|---|
| **Spontan starten** | leeres Workout, Blöcke kommen während des Trainings dazu | läuft sofort |
| **Workout anlegen** | Blöcke vorher eintragen, dann „Starten“ oder „Für später speichern“ (wird eine Vorlage, Abschnitt 11; der Knopf heißt „Speichern“, Micha 21.12.2026) | erst mit „Starten“ |
| **Aus „Meine Workouts“ starten** | Aufbau aus der Vorlage, Werte vom letzten Durchlauf, Blöcke abwählbar, vorher „Anpassen“ möglich | erst mit „Starten“ |
| **Aus dem Verlauf starten** | ein Workout der letzten 7 Tage („Ältere anzeigen“: 30 Tage) als Ausgangspunkt, so wie es war: die Werte von damals werden zu offenen Zeilen. Schnelleinträge und Grease-the-Groove-Tage erscheinen dort nicht. Stammt es aus einer Vorlage, werden `vorlage_id` und `vorlage_block_id` übernommen; es zählt als Durchlauf der Vorlage (Regel für die Frage nach dem Abschluss in Abschnitt 11). | erst mit „Starten“ |
| **Schnelleintrag** | eine Übung mit Werten, ohne Stoppuhr | keine |
| **Grease the Groove** | Tageszähler für eine Übung, ein Tipp je Satz | keine |

**Angelegt heißt noch nicht trainiert.** Bis „Starten“ ist ein Workout ein Entwurf auf dem Gerät. Erst „Starten“ erzeugt einen Eintrag mit `status` = `laufend` und startet die Stoppuhr.

### Schnelleintrag

- **Vorbefüllt:** Vorausgewählt ist die zuletzt im Schnelleintrag benutzte Übung, die Felder tragen ihre Werte vom letzten Mal. Ein wiederholter Eintrag braucht 2 Tipps (Schnelleintrag, Speichern). **Werte vom letzten Mal** heißt hier: vom letzten Schnelleintrag dieser Übung; gab es noch keinen, vom letzten Satz dieser Übung überhaupt (Workout oder Grease the Groove), ohne Aufwärmsätze (ergänzt 28.11.2026). So füllt ein Grease-the-Groove-Satz mit 10 nicht den abendlichen Schnelleintrag mit 50.
- Gespeichert als Eintrag mit `art` = `schnelleintrag`, `status` = `fertig`, einem Block `einmal`, einer Übung und einem abgehakten Durchgang. `abgehakt_am` ist der Zeitpunkt des Speicherns.
- `datum`: heute, gestern oder ein gewählter Tag. Keine Start- und Endzeit.
- `dauer_s` = Dauer im Durchgang, falls die Übung Dauer erfasst, `dauer_quelle` = `bloecke`. Sonst leer.
- Die Meldung nach dem Speichern nennt die Übung und bietet „Rückgängig“.
- **Normale Schnelleinträge werden nie zusammengeführt,** auch nicht bei derselben Übung am selben Tag.
- **Öffnen aus dem Verlauf:** Das Schnelleintrag-Formular, vorbefüllt mit dem gespeicherten Eintrag, mit „Löschen“ (mit Rückfrage). Übung, Werte, Tag und Notiz sind änderbar; es bleibt dasselbe Dokument, `erstellt_am` und `abgehakt_am` bleiben (ergänzt 28.11.2026). Eine gespeicherte, aber abgewählte Dauer bleibt `dauer_s` des Eintrags. Ohne Schalter „Grease the Groove“ und ohne „Rückgängig“.

### Grease the Groove

- **Start:** Schalter „Grease the Groove“ im Schnelleintrag, nur bei Übungen mit Wiederholungen, nur für heute. Satzgröße (und ggf. Gewicht) kommen vom letzten Mal und sind änderbar: vom letzten Satz eines Grease-the-Groove-Tags dieser Übung, sonst vom letzten Satz überhaupt (ergänzt 28.11.2026). Der Start wird **nur auf dem Gerät** gemerkt (je Übung: Tag, Satzgröße, Gewicht, Uhrzeit). Ein Eintrag entsteht erst mit dem ersten Satz.
- **Gespeichert:** ein Eintrag je Tag mit `art` = `gtg`, `status` = `fertig`, einem Block `klassisch` mit einer oder mehreren Übungen (31.12.2026). Jeder Satz ist ein abgehakter Durchgang mit `abgehakt_am`. **Kein `dauer_s`,** damit der Tag nicht in die Trainingsdauer eingeht.
- **Startseite:** Solange der Tag läuft, zeigt sie eine Karte („Push-ups heute: 3 Sätze · 30 Wdh“) mit einem großen Knopf, der die Wiederholungen des letzten Satzes trägt („+12“), beim ersten Satz die Satzgröße aus dem Start. Daneben „+ …“ (andere Zahl): öffnet die Zifferntastatur mit der letzten Zahl, danach zeigt der große Knopf die neue Zahl. Die Meldung „Satz 4 gespeichert · Rückgängig“ fängt Fehltipps ab. Der beschriftete Link „Bearbeiten“ öffnet die Bearbeiten-Ansicht.
- **Keine eigene Vorgabe:** Der Knopf leitet seine Zahl aus dem letzten Durchgang ab.
- **Ende:** um Mitternacht, ohne Schreibvorgang, oder vorher mit **„GtG beenden“** (31.12.2026). Das beendet alle Übungen: Die Karte verschwindet, die Sätze bleiben, gestartete Übungen ohne Satz entfallen. Ein neuer Start am selben Tag sammelt im selben Eintrag weiter, dann stehen auch die bisherigen Übungen wieder auf der Karte. Ein Grease-the-Groove-Tag läuft, solange `art` = `gtg`, `datum` = heute und `gtg_beendet_am` leer ist. Danach steht im Verlauf „Grease the Groove“, darunter „Push-ups · 8 Sätze · 80 Wdh“.
- **Mehrere Übungen gleichzeitig** (Micha, 31.12.2026; vorher eine). Alle stehen untereinander auf derselben Karte, immer nach Namen sortiert (damit keine Zeile unter dem Finger springt), jede mit eigenem Plus-Knopf und „+ …“. Dazu kommt eine Übung über „+ Übung“ auf der Karte oder über den Schalter im Schnelleintrag. Eine Übung, die schon läuft, lässt sich nicht noch einmal starten. Im Verlauf steht eine Zeile: „Grease the Groove“, darunter bei zwei Übungen „Push-ups, Squats · 5 Sätze“, ab drei „3 Übungen · 9 Sätze“.
- Die Wiederholungen zählen normal in Übung und Trainingsart. Im Wochenüberblick zählt der Tag als ein Eintrag.

### Stoppuhr (Workout)

- **Starten** speichert `startzeit`. Die laufende Zeit ist nur eine Anzeige.
- **Pausenzeit** (31.12.2026): läuft während der Pause sichtbar mit. Danach steht die Summe in der Uhrleiste und neben der Trainingsdauer im Abschluss und beim Bearbeiten.
- **„Zeit übernehmen“** bei Einmal mit Dauer (31.12.2026): Zeit seit dem letzten Haken im Workout, sonst seit dem Start, ohne Pausen.
- **Pause** für Unterbrechungen, die nicht zum Training gehören. **Weiter** beendet sie. Ruhezeiten zwischen Sätzen sind keine Pause.
- **Fertig** speichert `endzeit` und öffnet den Abschluss. Eine laufende Pause endet automatisch.
- `dauer_s` = Ende − Start − Summe der Pausen, `dauer_quelle` = `stoppuhr`.
- **Vergessen zu stoppen:** Ist ein Workout länger als 3 Stunden offen oder eine Pause länger als 1 Stunde, fragt die App beim nächsten Öffnen nach dem Ende und schlägt die Uhrzeit des letzten Hakens vor. Umsetzung (Micha, 20.12.2026): Frage auf der Startseite und in der laufenden Ansicht mit „So beenden“ (Ende beim letzten Haken, öffnet den Abschluss) und „Läuft noch“ (nur auf dem Gerät gemerkt; die Frage kommt nach weiteren 3 Stunden bzw. 1 Stunde Pause wieder). Ohne Haken: Beginn der laufenden Pause, sonst „Beenden“ mit Dauer im Abschluss.
- **„Weiter trainieren“** aus dem Abschluss nimmt das Ende zurück; die Zeit seit „Fertig“ zählt als Pause (Micha, 20.12.2026).

### Abschluss (Workout)

Änderbar: **Dauer** (direkt gesetzt, `dauer_quelle` = `eingegeben`), **Name**, **Notiz**.

**Der Tag steht fest** (geändert 31.12.2026, Micha): Es gilt der Tag, an dem das Workout gestartet wurde. Ändern lässt er sich erst danach unter „Bearbeiten“. Ein nachgetragenes Training braucht deshalb zwei Schritte: speichern, dann den Tag ändern.

Außerdem:

- **Offene Zeilen** werden beim Speichern verworfen. Vorher nennt die App die offenen Übungen („Kniebeuge: 1 Satz offen“), sagt, dass Offenes nicht gespeichert wird, und bietet „Alle abhaken“. Übungen und Blöcke ohne Durchgänge entfallen.
- **Blockdauer** wird jetzt berechnet und gespeichert (Abschnitt 9).
- **Frage „Als Vorlage speichern?“** nach der Regel in Abschnitt 11, bevor die offenen Zeilen verworfen werden.
- **Verwerfen:** Das ganze Workout wird nach Rückfrage gelöscht.
- **Nichts abgehakt** (ergänzt 20.12.2026, Micha): Speichern geht trotzdem. Es entsteht ein Workout ohne Blöcke, das nur mit seiner Trainingsdauer zählt. Die App sagt das vorher.
- **„Alle abhaken“ im Abschluss** setzt als Uhrzeit das Ende des Workouts, damit die Zeit im Abschluss nicht zur Blockdauer zählt.
- Danach `status` = `fertig`.

### Bearbeiten (Workout und Grease the Groove)

- Ein fertiges Workout oder ein Grease-the-Groove-Tag öffnet sich aus der Verlaufsliste und aus „Zuletzt“ in derselben Ansicht wie das laufende Workout, ohne Stoppuhr.
- Änderbar: Werte, Haken, Satzmenü „…“ (Aufwärmsatz, Löschen), Zeilen, Übungen und **Blöcke** hinzufügen (Blöcke ergänzt 21.12.2026, Micha: z. B. der vergessene Lauf am Ende), Blocknotiz, Dauer, Tag, Name, Notiz. Dazu „Löschen“ für den ganzen Eintrag.
- **Gespeichert wird erst mit „Speichern“**, „Abbrechen“ verwirft alle Änderungen (Micha, 21.12.2026). Ein nachgetragener Haken bekommt die Uhrzeit von jetzt am Tag des Workouts.
- Es gilt dieselbe Zählregel: Zeilen ohne Haken werden beim Speichern verworfen.
- **Anderer Tag beim Workout** („Tag ändern“: heute, gestern, anderer Tag, nicht in die Zukunft): Start, Ende, Pausen und `abgehakt_am` wandern auf den neuen Tag, mit gleicher Uhrzeit.
- **Tag eines Grease-the-Groove-Tags** (ergänzt 28.11.2026): nicht in die Zukunft und nicht auf einen Tag, an dem schon ein Grease-the-Groove-Tag steht (ein Eintrag je Tag). Die `abgehakt_am` wandern wie beim Workout auf den neuen Tag, mit gleicher Uhrzeit. Wandert der Tag von heute weg oder auf heute, verfällt der Start auf dem Gerät.
- **Die Blockdauer wird beim Bearbeiten nicht neu berechnet.** Sonst ergäbe ein Tage später gesetzter Haken eine Blockdauer von Tagen. Von Hand überschreiben geht.
- Kein „Als Vorlage speichern“ in dieser Ansicht.
- Start, Ende und Pausen einzeln korrigieren kommt nicht in Version 0.

## 9. Block und Formate

| Feld | Bedeutung |
|---|---|
| `position` | Reihenfolge im Eintrag |
| `format` | `einmal`, `klassisch`, `frei`, `emom`, `intervall`, `amrap`, `for_time` oder `pyramide` |
| `rahmen` | nur bei Formaten mit Runden: die Vorgaben (siehe „Formate mit Runden“) |
| `bezeichnung` | optional, frei („Komplex“, „Supersatz“, „Finisher“). Die App leitet daraus nichts ab. |
| `ablauf` | `nacheinander` (Voreinstellung) oder `im_wechsel` |
| `notiz` | optional, an jedem Block |
| `vorlage_block_id` | optional, Verweis auf den Block der Vorlage, aus dem dieser Block stammt |
| `uebungen` | geordnete Liste (Abschnitt 10) |
| `dauer_s` | Blockdauer |
| `dauer_quelle` | `berechnet` oder `eingegeben` |

### Formate in Version 0

| Format | Wofür | Durchgänge |
|---|---|---|
| `einmal` | Lauf, Warm up, ein einzelner Satz | 1 Durchgang, eine Übung |
| `klassisch` | Sätze, auch Supersatz und Komplex; **jede Übung**, auch reine Dauer-Übungen (Plank 3 × 45 s) | 1 je Satz, „+ Satz“ |
| `frei` | alles, was in kein Format passt; **dauerhafter Notausgang**, auch nach Version 1 | beliebig viele je Übung, „+ Durchgang“ |

- Jede Zeile zeigt nur die Messgrößen ihrer Übung.
- **Vorbefüllt:** Neue Zeilen in Klassisch und Frei tragen die Werte vom letzten Mal dieser Übung. **Werte vom letzten Mal** heißt im Workout (ergänzt 20.12.2026): aus dem letzten Workout mit dieser Übung, auch früher im selben Workout, alle gemachten Sätze ohne Aufwärmsätze; maßgeblich ist der zuletzt abgehakte Satz. Gab es noch kein Workout mit der Übung, nur die Werte vom letzten Satz überhaupt (Schnelleintrag, Grease the Groove). Einmal: eine Zeile mit den Werten des letzten Satzes. Frei: alle Sätze vom letzten Workout als offene Zeilen. Klassisch: Plan mit Zahl der Sätze und den Werten des letzten Satzes; ohne Workout 3 Sätze, ohne jeden Satz leere Felder (keine erfundenen Werte). `je_seite` kommt immer aus der Übung.
- **„+ Satz“ / „+ Durchgang“** übernimmt die Werte der letzten Zeile dieser Übung ohne Aufwärmsatz (ergänzt 20.12.2026).
- **Ablauf `im_wechsel`:** Die App zeigt die Zeilen nach Runden (Runde 1: Push-up, Row; Runde 2: Push-up, Row). „+ Satz“ fügt eine ganze Runde hinzu. Ungleiche Satzzahlen bleiben möglich. Die Runde ergibt sich aus der Stelle in der Liste, sie wird nicht gespeichert. Gespeichert wird weiter je Übung, an der Statistik ändert sich nichts.
- **„Alle abhaken“** je Block und im Abschluss.

### Formate mit Runden (ergänzt 22.12.2026, Schemaversion 3)

| Format | `rahmen` | Ergebnis |
|---|---|---|
| `emom` (auch alle 2, 3 … Minuten) | `runden`, `intervall_s` | geschaffte Runden |
| `intervall` (Tabata, Zirkel) | `runden`, `arbeit_s`, `pause_s` | geschaffte Runden |
| `amrap` | `zeitlimit_s` | volle Runden, dazu die angefangene |
| `for_time` | `runden` | Zeit und geschaffte Runden |

- **Gesammelt eintragen:** Solange kein Ergebnis steht, hat jede Übung genau eine offene Zeile, die Vorgabe je Runde. „Ergebnis eintragen“ legt je geschaffter Runde und Übung einen Durchgang an (`runde` = Nummer), für die angefangene Runde einen mit `teilrunde` = ja und der `vorgabe`. Alle Haken bekommen die Uhrzeit des Eintragens. Die Summen brauchen deshalb keine Sonderregel.
- Das Ergebnis selbst wird nicht gespeichert, es ergibt sich aus den Durchgängen.
- **„Ergebnis ändern“** behält Korrekturen einzelner Runden. **„Einzelne Runden ändern“** zeigt jede Runde mit ihren Werten. „Ergebnis zurücknehmen“ führt zur Vorgabe zurück.
- **Angefangene Runde** zählt in dem Maß der Übung: Wiederholungen, sonst Distanz, sonst Dauer.
- **Intervall ohne Wert:** Eine Runde zählt auch ohne Wiederholungen, die Arbeitszeit steht in `rahmen`. Erfasst die Übung Dauer, ist sie mit der Arbeitszeit vorbefüllt, bei „je Seite“ mit der Hälfte.
- **Vorgaben vorbefüllt** wie beim letzten Block desselben Formats. Sonst 10 Runden je 1:00 (EMOM), 8 × 0:20/0:10 (Intervall), 10:00 (AMRAP), 3 Runden (For Time).
- **Werte je Runde** aus dem letzten Block desselben Formats mit der Übung, sonst vom letzten Satz. Umgekehrt gelten Runden und Pyramiden nicht als „Sätze vom letzten Mal“, sonst schlüge Klassisch nach einem EMOM 10 Sätze vor.
- **„Alle abhaken“ im Abschluss** trägt bei EMOM und Intervall alle Runden ein. Bei AMRAP und For Time fehlt dann noch das Ergebnis.
- **Vorlage:** speichert `rahmen` und die Vorgabe je Runde. Andere Vorgaben gelten als geänderter Aufbau, weniger geschaffte Runden nicht.

**`pyramide`:** gewöhnliche Sätze, deren Wiederholungen je Stufe vorher festgelegt werden (Anzahl der Stufen, dann ein Feld je Stufe), Ablauf anfangs `im_wechsel`, jede Stufe einzeln abhaken. Kein `rahmen`: Die Stufen stehen in den Zeilen.

### Blockdauer

| Format | Blockdauer | Quelle |
|---|---|---|
| `einmal` | Dauer im Durchgang, falls die Übung Dauer erfasst | `berechnet` |
| `klassisch`, `frei`, `pyramide` | aus den Uhrzeiten der Haken, beim Abschluss berechnet | `berechnet` |
| `emom` | begonnene Runden × `intervall_s` | `berechnet` |
| `intervall` | begonnene Runden × Übungen × (Arbeit + Pause), ohne die letzte Pause | `berechnet` |
| `amrap` | `zeitlimit_s` | `berechnet` |
| `for_time` | eingetragene Zeit | `eingegeben` |

**Regel für Klassisch und Frei** (geändert 31.12.2026): Blockdauer = letzter Haken im Block − letzter Haken eines anderen Blocks davor, sonst − `startzeit`. Ruhezeiten zwischen den Sätzen zählen zum Block, ebenso der Umbau nach dem vorherigen Block. Pausen (Stoppuhr) in diesem Zeitraum werden abgezogen.

- **Ein einziger Satz mit Dauer** (z. B. ein Lauf): Es gilt die eingetragene Dauer, wie bei `einmal`.
- **Nachgeholte Haken zählen nicht.** Nachgeholt ist ein einzelner oder gesammelt gesetzter Haken, der erst kam, als ein späterer Block schon begonnen war, ebenso die Haken aus „Alle abhaken“ im Abschluss, außer sie schließen den letzten Block ab. Folge: Fehlt in einem Block nur der Haken des letzten Satzes, endet der Block einen Satz zu früh und der nächste beginnt entsprechend früher.
- **Der Block danach** beginnt dann beim Haken davor (oder beim Start) plus der bekannten Dauer des nachgeholten Blocks. Ist diese nicht bekannt oder passt sie nicht in die Zeit davor (z. B. Lauf vor dem „Starten“ gemacht), zählt die Zeit vom ersten bis zum letzten Haken des Blocks.
- **Blöcke in anderer Reihenfolge gemacht:** Es zählt die Reihenfolge der Haken, nicht die der Blöcke. Wurde zwischen Blöcken hin und her gewechselt, bleibt die Dauer dieser Blöcke leer.

**Keine Blockdauer bei gesammeltem Abhaken:** Hat ein Block mindestens zwei Haken und liegen alle innerhalb von 10 Sekunden (Nachtragen, „Alle abhaken“), bleibt die Blockdauer leer. Der Wert von 10 Sekunden ist ein Vorschlag und wird in Etappe B geprüft.

Jede Blockdauer ist von Hand überschreibbar, dann `dauer_quelle` = `eingegeben`. In Version 0 wird die Blockdauer nur angezeigt. Die Aufteilung der Trainingsdauer nach Format kommt mit Version 1.

## 10. Übung im Block und Durchgang

### Übung im Block

| Feld | Bedeutung |
|---|---|
| `position` | Reihenfolge im Block |
| `uebung_id` | Verweis auf die Übung |
| `je_seite` | beim Anlegen **aus der Übung kopiert**, nur über die Übung änderbar (Abschnitt 7) |
| `durchgaenge` | geordnete Liste |

### Durchgang

| Feld | Bedeutung |
|---|---|
| `werte` | Werte je Messgröße, z. B. `{ "gewicht_kg": 16, "wiederholungen": 15 }` |
| `aufwaermsatz` | ja/nein |
| `runde` | nur bei Formaten mit Runden: Nummer der Runde |
| `teilrunde` | nur bei Formaten mit Runden: ja, wenn die Runde nur angefangen wurde; dann steht in `vorgabe`, was geplant war |
| `abgehakt_am` | Zeitpunkt des Hakens. **Leer heißt offen:** Die Zeile ist Plan und zählt nicht. |
| `platzhalter` | nur an offenen Zeilen: Werte, die grau angezeigt werden und mit dem Haken übernommen werden |
| `zuletzt_offen` | nur an offenen Zeilen: ja, wenn dieser Satz beim letzten Durchlauf der Vorlage nicht gemacht wurde (Kennzeichen an der Zeile) |

- **Ein Durchgang entsteht durch Abhaken.** Werte eintragen allein reicht nicht. Ein Tipp auf den Haken bestätigt die vorbefüllten Werte. Kein automatisches Abhaken beim Ändern eines Werts. `abgehakt_am` im laufenden Workout ist immer die echte Uhrzeit.
- **Zeile ohne Wert** lässt sich nicht abhaken (Hinweis „Erst einen Wert eintragen“). „Alle abhaken“ lässt solche Zeilen offen und meldet, wie viele (ergänzt 20.12.2026).
- **Offene Zeilen gibt es nur in laufenden Workouts** und während des Bearbeitens. In einem fertigen Eintrag hat jeder Durchgang ein `abgehakt_am`.
- **Keine 0 als Wert** für nicht gemachte Sätze. Eine offene Zeile mit Platzhalter ist leer. Ein Tipp auf den Haken übernimmt den Platzhalter.
- **Satzmenü „…“** an jeder Zeile: „Als Aufwärmsatz markieren/aufheben“ und „Löschen“. Beim Anlegen, im laufenden Workout und beim Bearbeiten.
- **Aufwärmsätze zählen nicht** in Summen, Höchstgewicht und Bestwerten. Ein separates Warm-up als eigene Übung zählt normal.
- **`je_seite`:** Wiederholungen und Dauer stehen pro Seite. Die Summen zählen beide Seiten (× 2), die Anzeige zeigt „10 je Seite“ bzw. „0:30 je Seite“. Gewicht und Distanz sind nicht betroffen.

## 11. Vorlagen („Meine Workouts“)

| Feld | Bedeutung |
|---|---|
| `name` | optional. Ohne Namen zeigt „Meine Workouts“ die Blöcke, wie der Verlauf. |
| `bloecke` | geordnete Liste, je Block: `id`, `position`, `format`, `bezeichnung`, `ablauf`, `notiz`, `uebungen` |
| … je Übung | `position`, `uebung_id`, `zeilen` |
| … je Zeile | `werte`, `aufwaermsatz` |
| `archiviert` | ja/nein |
| `werte_geaendert_am` | Zeitpunkt der letzten Änderung **in der Verwaltung**. Nicht das allgemeine `geaendert_am`. |

Die Vorlage legt den **Aufbau** fest (Blöcke, Übungen, Zeilen). `je_seite` wird nicht gespeichert, sondern beim Start aus der Übung kopiert. So wirkt eine Korrektur an der Übung sofort.

### Entstehung

Eine Vorlage entsteht **nur auf ausdrückliche Wahl.** Ein Name allein speichert nichts.

- **„Für später speichern“** beim Anlegen, in der App beschriftet mit **„Speichern“** (Micha, 21.12.2026). „Starten“ beim Anlegen speichert keine Vorlage. Den Knopf gibt es nur in einem frisch angelegten Workout, nicht nach „Anpassen“ (aus einer Vorlage oder aus dem Verlauf). Der Name aus „Workout anlegen“ wird der Name der Vorlage.
- **Frage nach dem Abschluss: „Als Vorlage speichern?“** Gefragt wird nur, wenn das Workout spontan war (nicht aus einer Vorlage, dazu zählt auch ein Start aus dem Verlauf ohne Vorlage) **oder** der Aufbau von der Vorlage abweicht. Nicht bei Schnelleintrag und Grease the Groove.
  - Die Frage erscheint als eigener Bildschirm nach „Speichern“ im Abschluss, wie in der Skizze (Micha, 21.12.2026). Antworten: „Vorlage aktualisieren“ und „Neue Vorlage anlegen“ bei einem Workout aus einer Vorlage, sonst „Als Vorlage speichern“; dazu immer „Nein“.
  - **Start aus dem Verlauf eines Workouts aus einer Vorlage** (Micha, 21.12.2026): Es wird so wiederholt, wie es war, und bleibt mit der Vorlage verbunden. Weniger Blöcke, Übungen oder Zeilen als in der Vorlage zählen dann **nicht** als Abweichung, nur Hinzugefügtes und geändertes Format oder geänderter Ablauf. Gefragt wird dann nur „Neue Vorlage anlegen“ oder „Nein“, kein „Vorlage aktualisieren“: Sonst würde die Vorlage durch die Wiederholung eines kurzen Tages kleiner. Die Vorlage selbst ändert ein Start aus „Meine Workouts“.
  - **Gespeichert wird der Aufbau, wie er geplant war,** also mit den offenen Zeilen. Abgehakte Zeilen bringen ihre Werte mit, offene ihre Werte bzw. Platzhalter. Sonst würde aus 3 × 10 nach einem schwachen Tag eine Vorlage mit 2 Sätzen.
  - „Vorlage aktualisieren“ setzt `werte_geaendert_am` **nicht**. Blöcke mit `vorlage_block_id` behalten ihre ID, neue Blöcke bekommen eine neue.
  - Beim Start abgewählte Blöcke bleiben beim Aktualisieren in der Vorlage, an ihrer Stelle; der Name der Vorlage bleibt (ergänzt 22.12.2026).
  - Ist die Vorlage inzwischen gelöscht (archiviert), gibt es bei einer Abweichung nur „Neue Vorlage anlegen“ (ergänzt 22.12.2026).
  - Der Name der neuen Vorlage ist auf dem Bildschirm änderbar, vorbefüllt mit dem Namen des Workouts, bei schon vergebenem Namen mit Zahl („Kraft 2“). Bis zur Antwort liegt der geplante Aufbau nur auf dem Gerät; die Frage übersteht einen Neustart der App (ergänzt 22.12.2026).
  - Nach „Neue Vorlage anlegen“ verweist das Workout auf die neue Vorlage (`vorlage_id`, `vorlage_block_id`). So zählt es als ihr erster Durchlauf.
- **In der Verwaltung:** neu anlegen, ändern, löschen. Löschen kommt schon in Etappe C (Micha, 21.12.2026), Ändern in Etappe D.

**Was als Abweichung zählt:** Block, Übung oder Zeile hinzugefügt oder gelöscht, Format oder Ablauf geändert. Verglichen wird über `vorlage_block_id`. Nicht als Abweichung zählen: geänderte Werte, beim Start abgewählte Blöcke (`abgewaehlt` am Eintrag) und nicht abgehakte Zeilen.

### Starten

- Blöcke lassen sich vor dem Start abwählen. Das Workout trägt den Namen der Vorlage, im Abschluss änderbar. **„Anpassen“** ändert nur das heutige Workout, nie die Vorlage. Dort gibt es keine Speicherfunktion, „Workout löschen“ heißt dort „Abbrechen“. Die Stoppuhr startet erst mit „Starten“.
- Das Workout merkt sich `vorlage_id`, jeder Block seine `vorlage_block_id`, der Eintrag die abgewählten Blöcke in `abgewaehlt`.
- **Tagesform:** Wer heute weniger Sätze schafft, lässt sie einfach offen. Offene Zeilen zählen nicht und sind keine Abweichung; beim nächsten Start stehen sie als gekennzeichnete leere Zeile da. Eine Zeile beim Anpassen zu löschen ist dagegen eine Abweichung, dann kommt die Frage.

**Werte beim Start**, je Block der Vorlage:

1. Den letzten fertigen Eintrag suchen, in dem dieser Block vorkam (`vorlage_block_id`). Beim letzten Start abgewählte Blöcke nehmen so automatisch ihren letzten echten Durchlauf.
2. Gibt es keinen, oder wurde die Vorlage danach in der Verwaltung geändert (`werte_geaendert_am` liegt nach der `endzeit` dieses Eintrags): **Werte aus der Vorlage.**
3. Sonst **Werte vom letzten Durchlauf.** Die Übungen werden über `uebung_id` zugeordnet, steht dieselbe Übung zweimal im Block, über die Position. Zeile für Zeile:
   - wurde beim letzten Mal gemacht → offene Zeile mit diesen Werten;
   - wurde beim letzten Mal nicht gemacht → leere offene Zeile mit `platzhalter` aus der Vorlage und `zuletzt_offen` = ja. Ein Tipp auf den Haken übernimmt den Platzhalter, „Alle abhaken“ ebenso (21.12.2026).
   - Die Zahl der Zeilen bestimmt immer die Vorlage.
   - Zugeordnet wird der Reihe nach, Aufwärmsätze und übrige Sätze getrennt (ergänzt 22.12.2026). Ein fertiger Eintrag enthält nur die gemachten Sätze. Welcher Satz ausgelassen wurde, steht dort nicht; leer sind deshalb immer die letzten Zeilen.
   - Der Haken übernimmt je Messgröße den getippten Wert, sonst den Platzhalter. Danach entfallen `platzhalter` und `zuletzt_offen`.

Beispiel: Vorlage 3 × 10 Get-ups, gemacht 10 und 8 → der nächste Start zeigt 10, 8 und eine gekennzeichnete leere Zeile mit Platzhalter 10.

### „Meine Workouts“ und Verwaltung

- **Sortierung:** noch nie gemachte Vorlagen oben, danach nach „zuletzt gemacht“. Gleiche Sortierung in der Verwaltung.
- **Ansicht in der Verwaltung:** Aufbau und Werte vollständig änderbar. Sie zeigt die Werte, mit denen der nächste Start tatsächlich beginnt. „Speichern“ setzt `werte_geaendert_am`. Knöpfe: „Speichern“, „Abbrechen“, „Löschen“. Kein „Starten“, kein „Anpassen“, kein „Für später speichern“.
- **Ändern in der Verwaltung** (ergänzt 22.12.2026): „Vorlage bearbeiten“ zeigt alle Blöcke mit den Werten, mit denen der nächste Start beginnt. Gespeichert wird erst mit „Speichern“. Geänderte Blöcke oder Werte setzen `werte_geaendert_am`, dann beginnt der nächste Start für **alle** Blöcke mit den gezeigten Werten. Nur ein neuer Name setzt es nicht. Bekannte Blöcke behalten ihre ID. Ohne Block lässt sich nichts speichern.
- **Neu anlegen in der Verwaltung:** „Neue Vorlage“, gleiche Ansicht, leer.
- **Löschen** mit Rückfrage. Verweisen Einträge auf die Vorlage, wird sie nur archiviert, sonst wirklich gelöscht.
- **Änderungen wirken nur nach vorn.** Alte Einträge behalten, was sie damals hatten.

## 12. Auswertung

Summen werden bei der Anzeige berechnet und nie gespeichert. Gezählt werden nur Einträge mit `status` = `fertig`.

### Die eine Summenregel

Leistung je Übung = Summe der Werte über alle Durchgänge **ohne Aufwärmsätze**. Wiederholungen und Dauer werden bei `je_seite` der Übung im Block mit 2 multipliziert.

Leistung je Trainingsart = Summe über alle ihre Übungen, auch archivierte.

**Höchstgewicht** = größtes `gewicht_kg` in einem Durchgang ohne Aufwärmsätze, **nur je Übung.**

### Zwei Dauern, nie zusammengezählt

| Dauer | Woher | Bezeichnung in der Oberfläche |
|---|---|---|
| Trainingsdauer | `dauer_s` am Eintrag | „Trainingsdauer“ |
| Dauer im Satz | `werte.dauer_s` im Durchgang (Lauf, Plank) | „Übungszeit“ (Micha, 22.12.2026) |

Die Blockdauer dient in Version 0 nur der Anzeige.

### Übersicht (Startseite)

In der App heißt die Startseite „Übersicht“ (Micha, 01.01.2027). In diesem Dokument und in den Feldnamen (`auf_startseite`, `startseite_wert`) bleibt „Startseite“.

- **Grease-the-Groove-Karte** ganz oben, falls ein Tag läuft. Läuft gleichzeitig ein Workout, steht dessen Dauer darüber im Kopf.
- **Wochenleiste** (Design E, 01.01.2027): Montag bis Sonntag der laufenden Woche. Ein Tag ist markiert, wenn es an ihm mindestens einen Eintrag mit `status` = `fertig` gibt, mehrere Einträge ergeben einen Punkt. Ein laufendes Workout zählt erst nach dem Speichern. Nur Anzeige, nicht antippbar. Wird berechnet, nicht gespeichert.
- **Wochenüberblick** (Montag bis Sonntag, nach `datum`), drei Kacheln:
  - *Einträge:* Workout, Schnelleintrag und Grease-the-Groove-Tag zählen je 1.
  - *Trainingsdauer:* Summe `dauer_s`, unter 1 Stunde „45 Min“, ab 1 Stunde „1:30 Std.“.
  - *Distanz, Dauer oder Einträge* der Trainingsart mit `auf_startseite`, je nach `startseite_wert`. Die Kachel trägt deren Namen. Ohne eine solche Trainingsart entfällt die Kachel.
  - Archivierte Übungen zählen mit, ohne Kennzeichnung.
- **„Zuletzt“:** drei Einträge, jede Zeile antippbar mit beschriftetem Weg, dazu ein beschrifteter Weg zur ganzen Verlaufsliste.
- **Leiste unten** (31.12.2026): Übersicht, Verlauf, Auswertung, Verwalten, nur als Symbole mit Namen für Vorlesehilfen (01.01.2027). Sie steht nur in diesen vier Bereichen, nicht im Training und nicht in Formularen.
- **Sicherungszeile** (Abschnitt 13).

### Verlaufsliste

Nach `datum` sortiert, gegliedert nach Monaten, innerhalb eines Tages nach `startzeit`, sonst nach `erstellt_am`, jeweils **neueste zuerst** (festgelegt 28.11.2026). „Zuletzt“ auf der Startseite sind die ersten drei dieser Liste. Ohne Filter und Suche. Neben dem Monat steht die Zahl seiner Einträge (Design E, 01.01.2027). Jede Zeile zeigt oben den Namen, darunter Tag und Werte, darunter die Notiz. Ein Workout ohne Namen zeigt oben seine Übungen. Jede Zeile antippbar: Workout und Grease-the-Groove-Tag öffnen die Bearbeiten-Ansicht, ein Schnelleintrag das Schnelleintrag-Formular.

### Summentabelle

- Umschalter **Monat / Jahr**, Wechsel mit ‹ November 2026 › bzw. ‹ 2026 ›.
- Oben ein Diagramm der **Trainingsdauer** (31.12.2026, statt „Trainiert: …“): im Monat ein Balken je Tag, im Jahr einer je Monat, dazu Summe und Zahl der Einträge. Summe von `dauer_s` aller fertigen Einträge.
- Die Übungen je Trainingsart sind zugeklappt und lassen sich mit „Übungen zeigen“ öffnen (31.12.2026).
- Je Trainingsart eine Summenzeile (Wiederholungen, Distanz, Dauer im Satz), darunter eingerückt ihre Übungen. Eine eigenständige Trainingsart steht als eine Zeile.
- Spalten nur für Messgrößen, die die Übung hat. Höchstgewicht nur je Übung. Bei Distanz und Dauer zusätzlich **Tempo** (min/km) aus den Summen. Bei Intervallläufen enthält es die Trabpausen.
- Das Tempo rechnet nur mit Durchgängen, die Distanz **und** Dauer haben (ergänzt 22.12.2026). Ein Lauf ohne Zeit machte es sonst zu schnell.
- Abgewählte Messgrößen einer Übung zählen auch in der Summenzeile der Trainingsart nicht mit, damit die sichtbaren Zeilen die Summe ergeben (ergänzt 22.12.2026).
- Archivierte Übungen stehen grau mit „archiviert“, damit die Summe der Trainingsart zu den sichtbaren Zeilen passt.

### Bestwerte und Verlauf je Übung (ergänzt 22.12.2026, vorgezogen aus Version 1)

- **Weg:** In der Summentabelle trägt jede Übung „Ansehen“ (31.12.2026), eine eigenständige Trainingsart an ihrer Zeile. Oben stehen die Diagramme, darunter die Bestwerte, dann „Alle Einträge ansehen“ (neueste zuerst, je Eintrag nur die Summe, mit „Bearbeiten“).
- **Je Messgröße der Übung ein Diagramm** (Micha), dazu Tempo, wenn Distanz und Dauer erfasst werden. Wiederholungen, Distanz und Dauer als Balken mit der Summe je Abschnitt, Gewicht (Höchstgewicht) und Tempo als Linie über die Abschnitte, in denen trainiert wurde. Nie zwei Maßstäbe in einem Diagramm. Beim Tempo ist oben schneller.
- **Zeiträume:** Woche (7 Tage), Monat (31 Tage), 6 Monate (26 Wochen, ein Balken je Woche Montag bis Sonntag), Jahr (12 Kalendermonate). Der letzte endet heute, „Früher“ und „Später“ blättern um ganze Zeiträume. Geöffnet wird der Monat; liegt darin nichts, der kürzeste längere mit Werten.
- **Die große Zahl** gilt für den ganzen Zeitraum: Summe, Höchstgewicht oder Tempo über alle Strecken. Antippen eines Abschnitts zeigt dessen Wert in allen Diagrammen. Gerechnet wird mit der einen Summenregel.
- **Bestwerte** mit Datum, nur für die Messgrößen der Übung: Höchstgewicht, meiste Wiederholungen je Gewicht (ohne Messgröße Gewicht: meiste Wiederholungen), weiteste Strecke, schnellstes Tempo ab 1 km (fest im Code), längste Dauer. Sie werden berechnet und nie gespeichert.
- **Ein Bestwert gehört zu einem einzelnen Satz, nie zu einer Tagessumme** (Micha). Grease the Groove mit 10 × 10 und 1 × 25: 125 in der Statistik, 25 als Bestwert. Ein Schnelleintrag gilt als ein Satz.
- **Nicht gezählt:** Aufwärmsätze, angefangene Runden, laufende Workouts. Bei Gleichstand gilt der erste Tag.
- **`je_seite`:** gezeigt wird der eingetragene Wert, verglichen wird über beide Seiten. Das ist nur wichtig, wenn `je_seite` nachträglich „nur für neue Einträge“ geändert wurde.
- **Meldung „Neuer Bestwert“** beim Speichern von Workout, Schnelleintrag und Grease-the-Groove-Satz, mit dem bisherigen Wert, höchstens drei und „N weitere“. Keine Meldung beim ersten Eintrag einer Übung, beim ersten Mal mit einem Gewicht (außer es ist ein neues Höchstgewicht), bei Gleichstand und beim nachträglichen Bearbeiten. Bei Übungen mit Distanz wird die längste Dauer nicht gemeldet, sonst wäre langsameres Laufen ein Bestwert.

## 13. Sicherung, Export, Wiederherstellen, Löschen

### Schemaversion und Kopie vor Schemaänderung

- `meta/zustand` trägt `schema_version`. Die App kennt ihre eigene Schemaversion.
- **Ältere Version in der Cloud:** Die App legt zuerst eine Vollkopie unter `sicherungen` ab (wegen der Größengrenze je Dokument in Teilen, mit `erstellt_am`, `schema_version` und Zahl der Teile), stellt dann alle Dokumente um und setzt zuletzt `schema_version`. Die Umstellung braucht Netz. Ohne Netz meldet die App, dass sie auf Netz wartet.
- **Neuere Version in der Cloud:** Die App schreibt nichts und bittet um ein Update.
- Es bleiben die letzten drei Kopien (festgelegt 27.11.2026, Etappe A).
- **Schemaversionen:** 1 seit dem Start (Etappe A). 2 seit 28.11.2026 (Fassung 0.5.0): Die Umstellung ergänzt fehlende Pflichtfelder mit ihrem Standardwert (`eigenstaendig`, `auf_startseite`, `archiviert`, `je_seite`, `ablauf`, `aufwaermsatz`, `werte`, leere Listen `bloecke`, `uebungen`, `durchgaenge`, gegenseitig `erstellt_am` und `geaendert_am`) und ändert keine vorhandenen Werte. Keine neuen Felder. 3 seit 22.12.2026 (Fassung 0.16.0): neue Formate mit `rahmen`, `runde`, `teilrunde`, `vorgabe`. Vorhandene Daten bleiben unverändert; die neue Nummer hält ältere App-Fassungen davon ab, Blöcke zu bearbeiten, die sie nicht kennen. 4 seit 31.12.2026 (Fassung 0.22.0): `startseite_wert` an der Trainingsart, ergänzt mit `distanz_m`. Sonst ändert sich nichts. 5 seit 31.12.2026 (Fassung 0.23.0): mehrere Übungen in einem Grease-the-Groove-Tag und `gtg_beendet_am`. Vorhandene Daten bleiben unverändert; eine ältere App-Fassung würde beim nächsten Satz die weiteren Übungen des Tages verwerfen, das verhindert die neue Nummer.

### Anzeige und Verwaltung

- **Startseite:** nur ein Hinweis, wenn etwas offen ist (Design E, 01.01.2027); „Alles gesichert“ steht im Reiter „Sicherung“. Bei offenen Änderungen z. B. „3 Einträge noch nicht gesichert · kein Netz“. Deutlicher Hinweis erst, wenn Änderungen länger als 24 Stunden offen sind oder die Anmeldung fehlt. Kein Export-Datum.
- **Reiter „Sicherung“ in der Verwaltung:** angemeldet als, Abmelden, Stand der Spiegelung, „JSON herunterladen“, „Wiederherstellen“.
- **Abmelden** nur, wenn alles gesichert ist. Sonst Hinweis auf offene Änderungen.
- **Dauerhafter Speicher** wird beim Start angefordert. Warnung nur, wenn er fehlt und gleichzeitig etwas ungesichert ist.

### JSON-Export

Notausgang für Anbieterwechsel und Archiv in OneDrive, nach Belieben, ohne Erinnerung. Über „Herunterladen“, nicht über das Teilen-Menü. Inhalt: `schema_version`, `exportiert_am`, `konto`, `trainingsarten`, `uebungen`, `vorlagen`, `eintraege` (nach `datum` sortiert, einschließlich laufendem Workout und Grease-the-Groove-Tag). Die automatischen Kopien sind nicht enthalten.

### Wiederherstellen

- Quelle: eine JSON-Datei oder eine der automatischen Kopien, beide über denselben Weg. Schon in Etappe A.
- **Ersetzt den gesamten Bestand,** kein Zusammenführen.
- **Vorher automatische Kopie** des jetzigen Stands mit Anlass „vor Wiederherstellen“ (ergänzt 27.11.2026). Sie zählt zu den drei aufbewahrten Kopien und macht einen Fehlgriff rückgängig.
- Vorher eine Vorschau: Datum, Schemaversion, Zahl der Einträge, Übungen und Vorlagen im Vergleich zum aktuellen Stand.
- Nur mit Netz. Ältere Schemaversionen werden angehoben, neuere abgelehnt.
- Wiederholbar mit gleichem Ergebnis. Bricht der Vorgang ab, meldet die App das und bietet „Erneut versuchen“.
- Zurück kommen alle Trainingsdaten und Einstellungen, keine Gerätestatistik.

### Daten importieren: Läufe aus Garmin (ergänzt 22.12.2026)

- **Weg:** Verwaltung, Reiter „Sicherung“, „Daten importieren“. Die Zielübung lässt sich dort auch neu anlegen (Distanz und Dauer vorgewählt). Quelle ist der CSV-Export aus Garmin Connect (deutsch, Zahlen mit Komma oder Punkt). Nur mit Netz.
- **Nur Läufe ab 1 km** (Micha), mit Tag, Distanz und Dauer (Spalte „Zeit“). Kein Puls, kein Titel. Kürzere Läufe, andere Aktivitäten und unlesbare Zeilen zählt die Vorschau auf.
- **Ergebnis:** je Lauf ein gewöhnlicher Schnelleintrag unter der gewählten Übung (mit Distanz und Dauer, nicht je Seite), danach normal änderbar.
- **Wiederholbar:** Die ID entsteht aus dem Startzeitpunkt (`garmin-JJJJMMTT-HHMMSS`). Vorhandene Läufe werden übersprungen, nie überschrieben. Ein gelöschter Lauf gilt bei erneuter Übernahme wieder als neu.
- **Tage mit eigenem Eintrag** derselben Trainingsart bleiben weg, einzeln umschaltbar.
- **Vorher Vollkopie** mit Anlass „vor Übernahme aus Garmin“. Sie zählt zu den drei aufbewahrten Kopien.
- `erstellt_am` und `abgehakt_am` tragen das Ende des Laufs, nur `geaendert_am` den Zeitpunkt der Übernahme. Sonst stünden alte Läufe als „zuletzt“ im Schnelleintrag.
- **Kein neues Feld, Schemaversion bleibt 3.** Die ID zeigt die Herkunft und den Startzeitpunkt, das reicht auch für ein späteres Zuordnen des Pulses.

### Löschen

- **Einträge** (und ihre Blöcke, Übungen im Block, Durchgänge) werden mit Rückfrage endgültig gelöscht.
- **Übungen und Vorlagen:** ohne Verweise wirklich gelöscht, sonst archiviert (Abschnitte 7 und 11).
- **Trainingsarten:** nur ohne Übungen (Abschnitt 6).
- **Kein „Alle Daten löschen“** in Version 0. Er würde über die Spiegelung auch in der Cloud löschen. Etappe A läuft im Testkonto, die Trennung je Konto ersetzt das Löschen.

## 14. Gegenprobe

### An den Statistikfragen (Version 0)

| Frage | Woraus | Abgedeckt |
|---|---|---|
| 1 Trainingsdauer | `dauer_s` am Eintrag, Wochenüberblick, Kopfzeile der Summentabelle | ja |
| 2 Laufen | Durchgänge mit Distanz und Dauer, Trainingsart Laufen, km-Kachel, Tempo | ja |
| 3 Wiederholungen | Summenregel je Übung und Trainingsart | ja |

### Beispiel 1: Vorlage „Kettlebell A“

Am Vorabend angelegt und mit „Für später speichern“ gesichert: Warm up (`einmal`, 10:00), Turkish Get-up (`klassisch`, 3 Zeilen à 3 Wdh, 16 kg; Übung `je_seite`), Swings (`frei`, 4 Zeilen à 20 Wdh mit 24 kg, Blocknotiz „10 Minuten, Satzgröße nach Gefühl“).

Erster Start: noch nie gemacht, also Werte aus der Vorlage. Warm up abgehakt, drei Get-up-Sätze abgehakt, beim letzten Swing-Satz 15 eingetragen und abgehakt. Abschluss: Aufbau unverändert, keine Frage nach der Vorlage.

Statistik: Turkish Get-up 3 × 3 × 2 = 18 Wdh, Höchstgewicht 16 kg. Swings 75 Wdh. Beides in Krafttraining. Warm up zählt 10:00 Dauer im Satz in Aufwärmen.

Zweiter Start: Get-ups 3 Zeilen mit 3 Wdh und 16 kg, Swings 20, 20, 20, 15 vom letzten Durchlauf. Diesmal nur zwei Get-up-Sätze → beim dritten Start steht dort eine leere, gekennzeichnete Zeile mit Platzhalter 3.

### Beispiel 2: Gemischtes Workout

Spontan gestartet: Laufen (`einmal`, 5 km in 30:00), Push-ups und Rows (`klassisch`, Ablauf `im_wechsel`, je 3 Sätze), Seilspringen (`frei`, 3 × 2:00).

Statistik: 5 km in Laufen, Push-ups und Rows in Krafttraining, 6:00 Dauer im Satz in Seilspringen. Ein Workout, drei Trainingsarten. Abschluss fragt „Als Vorlage speichern?“, weil spontan.

### Beispiel 3: Schnelleintrag

Abends 50 Push-ups: Schnelleintrag (Push-up und 50 vom letzten Mal vorbefüllt) → Speichern. 2 Tipps.

Morgens gelaufen, nachmittags nachgetragen: Schnelleintrag → Laufen → 6,2 km, 36:10 → Speichern. Tempo 5:50 min/km wird angezeigt, nicht gespeichert. Trainingsdauer 36:10 (`dauer_quelle` = `bloecke`).

### Beispiel 4: Grease the Groove

Morgens Schnelleintrag → Push-up → Schalter „Grease the Groove“, Satzgröße 10 → „Grease the Groove starten“. Die Karte erscheint, noch kein Eintrag. Um 8:10 Tipp auf „+10“ → Eintrag entsteht mit einem Durchgang. Um 9:15 „+ …“ → 12. Ab dann zeigt der Knopf „+12“. Bis zum Abend 8 Sätze, 86 Wdh. Um Mitternacht endet der Tag. Im Verlauf: „Grease the Groove · Push-ups · 8 Sätze · 86 Wdh“. Keine Trainingsdauer, im Wochenüberblick ein Eintrag.

### Beispiel 5: Laufen bekommt eine zweite Übung

Laufen ist eigenständig, alle Läufe hängen an der versteckten Übung „Laufen“. Neue Übung „Intervalllauf“, Trainingsart Laufen → Rückfrage, bisherige Übung wird in „Dauerlauf“ umbenannt. Danach im Schnelleintrag „Dauerlauf“ und „Intervalllauf“. Ein Intervalllauf wird mit Gesamtdistanz und Gesamtzeit erfasst. Die km-Kachel „Laufen“ und die Summe der Trainingsart zählen beide.

### Beispiel 6: Training ohne App nachtragen

Abends: „Workout starten“ → aus dem Verlauf → „Starten“ → Werte anpassen → „Fertig“ → „Alle abhaken“ → Dauer auf 45:00 setzen → Speichern. War das Training an einem anderen Tag: im Verlauf öffnen → „Tag ändern“ → Speichern. `dauer_quelle` = `eingegeben`. Keine Blockdauer, weil gesammelt abgehakt.

### Einseitige Übung, Aufwärmsätze, nicht abgehakt

- Turkish Get-up, 3 × 5 je Seite mit 16 kg: 30 Wdh, Höchstgewicht 16 kg.
- Kniebeuge 1 × 5 mit 20 kg (als Aufwärmsatz markiert), 3 × 5 mit 60 kg: 15 Wdh, Höchstgewicht 60 kg.
- Kniebeuge 3 × 5 geplant, zwei Sätze abgehakt: Warnung „Kniebeuge: 1 Satz offen“, gespeichert 10 Wdh.

## 15. Umfang Version 0

- Anmeldung, Spiegelung, Schemaversion mit Kopie vor Schemaänderung, Sicherungsanzeige, Reiter „Sicherung“ mit JSON-Export und Wiederherstellen.
- Trainingsarten und Übungen anlegen, mit Namensvorschlägen, eigenständigen Trainingsarten und dem Wechsel zu mehreren Übungen.
- Schnelleintrag vorbefüllt, Grease the Groove mit Karte auf der Startseite.
- Workout spontan, angelegt, aus Vorlage oder aus dem Verlauf starten. Stoppuhr mit Pause und „Vergessen zu stoppen“. Formate `einmal`, `klassisch`, `frei`, Ablauf, Satzmenü, Abhaken mit Uhrzeit, „Alle abhaken“, Blockdauer aus den Haken. Abschluss mit Dauer, Tag, Name, Notiz, Verwerfen.
- Fertige Einträge bearbeiten und löschen.
- Vorlagen: „Für später speichern“, Frage nach dem Abschluss, Werte vom letzten Durchlauf, „Meine Workouts“.
- Startseite mit Wochenüberblick, „Zuletzt“, Verlaufsliste, Auswertung (Summentabelle Monat und Jahr).
- Verwaltung von Übungen, Trainingsarten und Vorlagen mit den Löschregeln.
- Rechenregeln (Aufwärmsatz, je Seite, nicht abgehakt, Summen) als automatische Tests.

### Bau-Etappen

Jede Etappe ist am iPhone ausprobierbar und wird dort abgenommen, bevor die nächste beginnt.

| Etappe | Inhalt | Abnahme am iPhone |
|---|---|---|
| **A Fundament und Einzelerfassung** | Anmeldung, Spiegelung, `meta` und Kopie vor Schemaänderung, Sicherungszeile, Reiter „Sicherung“ mit Export und Wiederherstellen; Trainingsarten und Übungen anlegen, umbenennen, einer anderen Trainingsart zuordnen, Messgrößen ergänzen und abwählen, „je Seite“ ändern solange die Übung keine Einträge hat, Übungen und Trainingsarten ohne Verweise löschen (inkl. zweite Übung einer eigenständigen Trainingsart); Kern der Bearbeiten-Ansicht (Satzzeilen, Haken, Satzmenü); Schnelleintrag; Grease the Groove; einfache Startseite mit „Zuletzt“; Verlaufsliste mit Bearbeiten und Löschen. Läuft im **Testkonto**. | Schnelleintrag in 2 Tipps; vorbefüllte Felder werden beim Antippen markiert; offline erfasst kommt an; Export und Wiederherstellen ergeben denselben Bestand; eine Schemaänderung legt eine Kopie an. |
| **B Training erfassen** | „Workout anlegen“ ohne „Für später speichern“ (vorgezogen, Micha 20.12.2026), laufendes Workout, Stoppuhr, „Vergessen zu stoppen“, drei Formate, Ablauf, Satzmenü, Abhaken mit Uhrzeit, „Alle abhaken“, Blockdauer, Abschluss, Bearbeiten fertiger Workouts, **Start aus dem Verlauf**. Danach **echte Nutzung im echten Konto.** | Ein echtes Training komplett erfasst; Stoppuhr übersteht Sperre und Schließen; Schwelle für gesammeltes Abhaken passt. |
| **C Vorlagen** | „Für später speichern“, „Meine Workouts“, Anpassen, Werte vom letzten Durchlauf mit Kennzeichnung, Frage nach dem Abschluss, Vorlage löschen (vorgezogen aus D). | Zwei Durchläufe derselben Vorlage; Frage erscheint nur bei spontanem oder geändertem Workout. |
| **D Auswertung und Verwaltung** | Wochenüberblick, Summentabelle Monat/Jahr, vollständige Verwaltung (Übungen, Trainingsarten, Vorlagen) mit Lösch- und Archivregeln, je Seite nachträglich ändern. | Summen stimmen mit eigener Erwartung überein (je Seite, Aufwärmsatz, archiviert). |

**Zu Beginn von Etappe A:** die 8 Testeinträge im echten Konto in der Firebase-Konsole löschen (Micha). **Zu Beginn von Etappe B:** Wechsel ins echte Konto.

## 16. Offene Punkte für den Bau

1. **Zahl der automatischen Kopien:** drei (festgelegt 27.11.2026).
2. **Umstellung ohne Netz:** Die App wartet auf Netz. Stört nicht (Micha, 28.11.2026, Abnahme Etappe A).
3. **Schwelle für gesammeltes Abhaken:** Vorschlag 10 Sekunden, in Etappe B prüfen.
4. **Bezeichnung „Dauer im Satz“** in der Auswertung: „Übungszeit“ (Micha, 22.12.2026).
5. **Frage nach dem Abschluss:** Passt die Regel, oder fehlt die Frage in Fällen, in denen sie gebraucht wird? Beim Benutzen von Etappe C prüfen.
6. **„Alle abhaken“:** Reicht es, damit das Nachtragen nicht nervt?
7. **Ort des Schalters für Grease the Groove:** bleibt im Schnelleintrag (Micha, 28.11.2026, Abnahme Etappe A).
8. **Grenzwerte der Stoppuhr** (3 Stunden, 1 Stunde) sind geschätzt.
9. **Markieren vorbefüllter Felder** greift in iPhone-Web-Apps nicht immer zuverlässig. In Etappe A prüfen.

## 17. Anhang: später

Nicht in Version 0. Steht hier, damit der Bau die Tür nicht zumacht. Neue Felder kommen jeweils über eine neue Schemaversion.

### Weitere Formate

EMOM, AMRAP, For Time, Intervall und Pyramide sind seit 22.12.2026 eingebaut (Abschnitt 9). Offen: Zeitlimit bei For Time, Timer mit Ton.

### Auswertung (Version 1)

- Bestwerte und Verlauf je Übung sind seit 22.12.2026 eingebaut (Abschnitt 12). Offen: Mindestdistanz für das Tempo je Übung (`tempo_mindestdistanz_m`), falls 1 km nicht passt.
- **Vergleich gleicher Workouts** (über `vorlage_id` und `vorlage_block_id`), **Zeitraumvergleich.**
- **Aufteilung der Trainingsdauer nach Format** mit „übriger Zeit“ = Trainingsdauer − Summe der Blockdauern.
- CSV/Markdown-Export nur zum Lesen.

### Weiteres

- **Freie Messgrößen:** nach Version 0 prüfen, ob überhaupt nötig.
- **Schlagworte** (erster Fall „Kettlebell“), wirken rückwirkend über die Übungs-ID.
- **Ungleiche Seiten** (`links`/`rechts` im Durchgang).
- **Garmin:** Übernahme der Läufe ist eingebaut (Abschnitt 13). Puls und andere Uhrwerte geparkt.
- **Block-Vorlagen, Übungen zusammenführen, Verlauf filtern, Start/Ende/Pausen einzeln korrigieren, Auswertung am PC, Öffnung für andere Nutzer.** Einzelheiten im Projektstatus unter „Aufgeschoben“.
