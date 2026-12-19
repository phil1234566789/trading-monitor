# Unberührte M5-OBs der vorigen Session als OB1

Branch `claude/elastic-hugle-vortags-ob`, Basis `origin/main` 76646a5b.

Freigabe: 2026-12-18 Mainchat — Plan 03024c05, mit Auflagen:
1. DOB-Indikator bekommt die neue Regel. Das ist die Auslegung des Mainchats, keine ausdrückliche Zustimmung von Philip; der Mainchat sagt es ihm.
2. Altes DOB-Setup und Watcher ohne ältere OB1. Ändert die Marktschluss-Korrektur dort Forex-Stände mit Alarm, vor dem Push beziffern.
3. Messung je neuem Trade mit Alter von OB1 in Handelstagen, a gegen b getrennt. Push erst nach Freigabe der Zahlen durch den Mainchat.
4. Mustertrade verliert seinen Platz oder Spec-Test wird rot: melden, nicht anpassen.
5. Widerspruch zu R2/R4 bleibt unangetastet und gemeldet.

Nachtrag 2026-12-18 Mainchat:
- „Mehrere Lücken sind ein Marktschluss“ nur für Forex: ok.
- Vier Testfälle dürfen umgestellt werden, weil sie das alte Verhalten prüfen: `dobVerlauf.test.js` (2, Vergleich mit denselben älteren OBs, dazu die drei neuen DOBs
  namentlich und „kein bisheriges Paar ändert sich“), `orderBlockReactionTerminal.test.js` (2, nur Versionskennung v11 → v12). Jeder weitere rote Test: melden.

Nachtrag 2026-12-18, Umsetzer (Bugfix, gemeldet): Der Rückblick von zwei Tagen kannte montags den Freitagsschluss nicht, unberührte Freitags-OBs fielen
deshalb in Lauf, Setup 3.0 und M5-Analyse weg. `dobGridInputAt` bestimmt jetzt den Session-Beginn (bis vier Tage zurück) und liefert Kerzen ab dort.
Grenze: Im Chart-Ausschnitt lädt die M5-Analyse M1 nur zwei Tage vor dem Ausschnitt, dessen erster Montag kann ältere OB1 noch verpassen.

Nachtrag 2026-12-18, Umsetzer (Befunde aus dem Review von 33245584, behoben):
- Der Vorlauf vor dem Session-Beginn zählt in Kerzen, nicht in Uhrzeit. Sonst fehlte montags die Freitagskerze, wenn die Session am Sonntagabend
  beginnt. Gegenprobe Fenster gegen sieben volle Tage, jeder Handelstag 2026: GBPUSD und EURUSD je 247 Tage ohne Abweichung; XAUUSD 245 Tage, kein Paar
  fehlt, 4 Paare zeigt nur das Fenster (das vom 26.03. gibt es so schon auf `main`).
- Beginnt ein Lauf erst in der Lücke, entscheidet der Laufbeginn über den Marktschluss, wie auf `main`.
- „Entry finden“ nimmt die älteren OB1 der Session des Entrys (`sessionAt`), nicht die der Session am Tagesende.
- Der Chart-Debugger bewertet OB1 in der Einzelansicht wie im Paar.
- Bleibt: Schließt Gold an einem US-Feiertag vor 16:45/17:00 New York (2026: 16.02., 25.05.), erkennt die Regel keinen Marktschluss. Unverändert zu `main`.
- Browser-Test: GBPUSD Short 19.10.2026 15:14 im Chart sichtbar, anpinnbar, im TSC auswählbar (Speichern nicht geprüft). Test-Pin gelöscht.

## Wortlaut → Verständnis → Ergänzung

| Wortlaut | Verständnis (wird gebaut) | Ergänzung (meine Annahme) |
|---|---|---|
| Frage „Am 16.11. galt ‚keine M5-OBs vom Vortag‘. Dürfen sie jetzt doch OB1 sein?“ Philip, 18.12.2026: „Nur unberührte“ | Ein M5-OB aus einer früheren Session darf OB1 sein, wenn ihn vom Erkennen bis zum Beginn der laufenden Session keine Kerze berührt hat. Seine erste Berührung in der laufenden Session ist der Retest, der den DOB trägt. | „Berührt“ = `measureReactionContact` = `touch` (2 % Toleranz), dieselbe Regel wie beim Retest. Vor der Session auf M5 geprüft, weil der Chart dort keine M1 hat. Abweichung M1 gegen M5: Gold 207 von 19143, GBP 40 von 7347, EUR 38 von 9665. |
| „Für OB2 und das Entry-Fenster 22–02 Uhr hat er nichts geändert“ (Mainchat) | OB2 kommt weiter aus der laufenden Session. Entry-Fenster und Entry-Suche unverändert. | Ein älterer OB bekommt keine Entry-Routen, er ist nie OB2. |
| „Ein in der laufenden Session entstandener OB1 verhält sich wie heute“ (Mainchat) | `bridgeClosures: false` bleibt. Reaktion, OB1-Hold und Retest-Tag rechnen wie heute in der laufenden Session. | Ein älterer OB1 mit späterer Reaktion kann einen heutigen OB1 im Paar ablösen („die späteste OB1-Reaktion zählt“, bestehende Regel). Solche Fälle stehen in der Messung. |
| „Der dünne Forex-Handel am Sonntagabend darf keinen OB verfallen lassen“ (Mainchat) | Mehrere Lücken im selben Schließfenster sind ein Marktschluss: der erste. Spätere Lücken desselben Fensters lassen keinen OB verfallen. | Schließfenster = die vorhandenen Grenzen in `goldWeekendGap.js` (Forex Fr 16:50 bis So 18:00 und Mo–Do 16:50–18:00 NY; Gold Fr 16:45 bis So 18:01 und Mo–Do 17:00–18:01 NY). Keine neue Zahl. Wirkt auch auf OB2 aus diesen Minuten. **Beim Bau eingegrenzt: nur Forex.** Gold handelt im Fenster nicht; eine verirrte Minute (05.11.2026, 23:02) hätte sonst die Pause danach überbrückt (`dobTradeSetup.test.js` wurde rot). |
| Frage „Darf ein unberührter M5-OB nur vom Vortag stammen oder beliebig alt sein?“ Philip, 19.12.2026 (über den Mainchat): „M5 vortag“ | Nur OBs, die ab Beginn der vorigen und vor Beginn der laufenden Session erkannt wurden (Marktschluss zu Marktschluss), montags also vom Freitag. | Gilt für M5-OBs als OB1, 1H- und 4H-OBs bleiben. Nach einem Feiertag mit kurzem Handel ist dieser Tag die vorige Session. |
| „‚1H intern‘ nicht anfassen“ (Mainchat) | Der Spec-Fall 19.10. prüft nur das DOB-Paar. | – |

### Wo gilt die Regel?

Zwei Aussagen von Philip stehen gegeneinander:
- „den alten DOB Indikator so lassen wie er ist, gell“ (Plan vom 17.12.2026, dort ging es um den Trend-Filter des Menüpunkts DOBs)
- „mit der Bemerkung, dass der DOB Indikator die OBs nicht findet“ (18.12.2026, zum GBP Short 19.10.2026)

| Ort | heute | Vorschlag | Warum |
|---|---|---|---|
| Trade-Setup 3.0, LQ-Sweep + DOB | `dobVerlauf` | neue Regel | Auftrag |
| Trade-Setup 3.0, HTF-OB | `tradeSetup3Suche` | neue Regel | gleicher Begriff DOB |
| Menüpunkt DOBs der M5 Analyse | `dobStandImTrend` | neue Regel | liest dasselbe Ereignis |
| **DOB-Indikator** | `dobStand`, gleicher `dobVerlauf` | **neue Regel** (Auflage 1) | Seine jüngere Aussage bemängelt genau ihn. Unverändert lassen hieße, jeden Stand zweimal zu rechnen und zwei DOB-Begriffe im Chart zu haben. |
| **Altes DOB-Setup und DOB-Watcher** | `checkDobTradeSetup` auf eigener Eingabe | **unverändert bei älteren OB1** | Alte Läufe sind deprecated; der Watcher verschickt Alarme, deren Sperren auf diesen Läufen beruhen. |

Die Regel steht nur einmal in der Lib. Das alte Setup reicht keine älteren OBs herein und rechnet deshalb wie heute. Die Marktschluss-Korrektur
dagegen trifft jeden Aufrufer, weil sie den Begriff selbst betrifft: im alten Setup ändern sich dadurch Forex-Stände am Schließfenster. Ich beziffere das.

## Wiederverwendet

- `dobM5OrderBlocks` (`dob/doubleOrderBlocks.js`): M5-OBs mit Erkennungszeit
- `measureReactionContact`, `reactionBreaksOrderBlock` (`dob/orderBlockReaction.js`): Berührung und Bruch
- `pairGates`, `latestPartners`, `firstRetestHoldHistory` (`dob/doubleOrderBlocks.js`): alle Paar-Regeln unverändert
- `dobLiveWindowInput`, `dobLiveWindowStart`, `dobGridInputAt` (`dob/dobLiveWindow.js`): Session-Beginn `liveFrom`
- `goldM1ClosureCovered`, `forexM1ClosureCovered`, `m1GapCovered` (`dob/goldWeekendGap.js`): Schließfenster

## Neu gebaut

1. `src/chartTechnik/dob/untouchedOlderOrderBlocks.js`: einmal je Gesamtreihe alle M5-OBs mit Zeit der ersten Berührung; `zu(liveFrom)` liefert die
   davor erkannten, bis dahin unberührten. Gibt es nicht: die Erkennung sah bisher nur die laufende Session.
2. `detectDoubleOrderBlocks({ …, olderOrderBlocks })`: zusätzliche OBs nur in der Rolle OB1. Die Reaktion startet am Session-Beginn und wird nur
   strukturell bewertet. Ohne Entry-Routen, denn die brauchen M1 seit der OB-Entstehung und werfen sonst `internalFvgHistoryMissing` (im Probelauf gesehen).
   Versionskennung wird erhöht.
3. `goldWeekendGap.js`: Ob zwei Lücken im selben Schließfenster liegen. Genutzt von `walkM1`, OB1-Hold, `dobLiveWindowStart` und den Session-Stücken
   in `tradeSetup3.js`, damit alle denselben Marktschluss meinen. Kausal: die erste Lücke eines Fensters ist der Schluss.
4. Die älteren OBs reichen herein: `dobVerlauf` und `tradeSetup3Suche` (`sessionEntries`, `pruefe`-Stand).
5. Nachrechnen eines Trades: `doubleOrderBlockData.js` → Worker (DOB Setup Checklist, Entry finden) und `chartDebuggerCases.js`. Sonst meldet die Checklist
   „DOB-Paar am Entry nicht gefunden“ für jeden neuen Trade.

Nicht gebaut: Schalter, neue Tabelle, neuer Lauf in der DB.

## Handbuch-Regeln

- `dob-setup.md` › Begriffe, OB1-Hold: unverändert.
- `dob-setup.md` › Begriffe: neuer Punkt hinter OB1-Hold: „**OB1 aus der vorigen Session**“, unberührt bis zum Retest, OB2 immer aus der laufenden Session. Philip, 18.12.2026: „Nur unberührte“;
  19.12.2026: „M5 vortag“.
- handbuch-check: Die Altregel vom 16.11. („keine M5-OBs vom Vortag“) steht nicht im Handbuch, nur in Commit 170c0162 und in Code-Kommentaren. Im Handbuch gibt es
  also nichts zu ersetzen, dafür werden die Kommentare in `doubleOrderBlocks.js`, `dobLiveWindow.js` und `orderBlockReaction.js` auf den neuen Stand gebracht.
- R2 und R4 (OB1 bildet sich nach der LS-Berührung, ist normalerweise der TS1.1-OB) passen nicht zu einem OB1 vom Vortag. Der Code prüft sie im Setup 3.0 nicht.
  Widerspruch bleibt gemeldet, wird hier nicht angefasst.

## Abnahme

Tests vor dem Code, Kerzen als Fixture aus dem FXCM-Archiv:
- **Positiv:** GBPUSD Short 19.10.2026, Stand 15:15: Paar OB1 16.10. 17:45 (1,33389–1,33421), OB2 19.10. 14:10, Retest OB1 13:21, Entry 15:14.
- **Negativ 1:** ein Vortags-OB, der vor Session-Beginn berührt wurde, bildet kein Paar (echter Fall, beim Bau gesucht).
- **Negativ 2:** ein unberührter Vortags-OB wird nie OB2.
- **Negativ 3:** ohne `olderOrderBlocks` sind die Paare dieselben wie vorher (altes Setup).
- **Marktschluss:** GBPUSD So 18.10.2026, 23:38 / 23:42 / 23:48 ist ein Schluss. Gold mit echter Tagespause bleibt ein Schluss.
- Fortschreiben (`dobVorher`) liefert dasselbe wie ein Neuaufbau, auch mit älteren OB1.
- Lib-Dokumentation: neue `dob/`-Fälle mit 20 positiven und 10 negativen Beispielen, auswählbar auf `#/lib-dokumentation`.
- Bestehende Spec-Tests bleiben unangetastet. Wird einer rot, melden statt anpassen.
- Browser: GBPUSD Replay 19.10. 15:15 zeigt das Paar; anpinnen und im TSC auswählen geht.
- Jahreslauf trocken gegen v12/v7: WR und Max-DD zuerst, neue und weggefallene Trades namentlich, Mustertrades einzeln.

## Laufzeit

- Das Live-Fenster bleibt so lang wie heute. Dazu kommen nur die älteren OBs, höchstens 164 (Gold), 107 (GBP) und 162 (EUR) zugleich offen.
- Einmal je Reihe: 12 900 OBs samt erster Berührung in 0,7 bis 0,9 s (Gold 0,95 s), gemessen über 2026. Die Form eines OB steht mit der Erkennung fest (46 700 Vergleiche Gold/GBP, 0 Abweichungen), darum genügt der eine Durchlauf.
- Grenze: höchstens 20 % mehr Zeit je Stand und höchstens 1 s mehr beim Laden des Charts; gemessen vor dem Push. Drüber: melden.
- Jahreslauf trocken je Instrument: Erwartung 30 bis 60 min, höchstens zwei gleichzeitig.

## Nachtrag 2 (19.12.2026, zweiter Review)

- **Gold-Marktschluss:** Eine Lücke, die eine ganze Tagespause (17–18 Uhr New York) enthält, ist ein Marktschluss, auch wenn der Feed erst 18:02 oder 18:04
  anläuft oder der Markt am US-Feiertag früher schloss. Damit sind die bisher gemeldeten Feiertage (16.02., 25.05. u. a.) erledigt. Nur `isMarketClose`;
  die OB-Reaktion fragt ihn vor der Lückenprüfung. `m1GapCovered` bleibt, ein Trade über einen verkürzten Feiertag endet weiter als lückenhaft.
- **Nur die vorige Session** (Philip, 19.12.2026): `dobPreviousSessionStart` (`dob/dobLiveWindow.js`) begrenzt die Liste in `untouchedOlderOrderBlocks.js`. Damit ist die Tiefe in Lauf, Chart,
  Checklist und „Entry finden“ gleich; längere Historie lädt keiner. Reichen die M1 nicht bis zum Beginn der vorigen Session, gibt es keine älteren OBs
  (Chart: höchstens Montag und Dienstag am linken Rand des DOB-Ausschnitts).
- **Forex ohne fehlende Minute um 17:00 New York:** Dort erkennt `isMarketClose` keinen Schluss, die Session läuft über zwei Handelstage. Für ältere OB1 zählt der Wechsel trotzdem
  (`nextTradingDayChange`, dieselbe Uhr wie die Marktschluss-Fenster): Der erste Retest muss vor ihm liegen. Die laufende Session, OB2 und das alte DOB-Setup bleiben, wie sie sind.
- **„Entry finden“:** Das Label nennt bei OB1 vom Vortag das Datum; ohne Entry-Zeit zählt der Schluss der Evidence-Kerze, sonst läge die erste Kerze der Session in der Pause.
- **Rand des Session-Beginns:** Berührung in derselben M5-Kerze vor dem Beginn zählt (M1 entscheidet); ein genau zum Beginn erkannter OB gehört zur laufenden Session.
- **Auch bisherige Paare ändern sich:** Forex, weil dünne Minuten nach dem Anlauf kein Schluss mehr sind; Gold montags, weil die Freitagskerzen jetzt im Raster sind
  (02.02.: drei Paare mit OB1 00:30 fallen weg, den OB gibt es mit Freitagskerzen nicht).
- **Keine Messung mehr** (Philip, 18.12.2026): Der Jahreslauf aus „Abnahme“ und „Laufzeit“ entfällt. Alarmwirkung altes Setup: nur Größenordnung.
- **Bleibt so:** Steht am Trade nur ein OB1 vom Vortag und keine Entry-Zeit, sucht „Entry finden“ am Tag dieses OB1; den DOB-Tag kann es nicht wissen.
