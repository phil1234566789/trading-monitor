# Plan · HL und LH auf 1H und M5 erst ab 0,382 Rücklauf

Branch `claude/hl-ab-0382-78b0e8`, Basis `origin/main` (afc02292). Zeiten Berlin. Regeln für den Aufwärtsfall, abwärts gespiegelt.

**Stand 19.12.2026: Freigabe offen. Bis dahin ist kein Code geändert.** Alle Zahlen stammen aus Wegwerf-Kopien außerhalb des Repos.

## Das Wichtigste zuerst

1. **Teil 1 kann gebaut werden:** die HL-Funktion in der Lib und das Ende der Korrektur. Gold 16.11. stimmt danach (HL 10:50 und 15:20, kein HL um 12:45, Korrektur bis 16:55). Alle acht geschützten Mustertrades bleiben, kein Test wird rot.
2. **Teil 2, das Protected Low/High, hält die Stoppregel an.** Philip will die Regel auch dort. In allen gerechneten Fassungen fallen aber dieselben drei geschützten Mustertrades weg, und zwei Protected Lows, die Philip als „100% korrekt“ abgenommen hat, wären keine mehr. Das muss Philip entscheiden, ich baue es nicht passend.
3. Mit Teil 1 allein ist Philips Satz „Überall auf 1H/M5“ **nicht** ganz umgesetzt. Der Task bleibt dann offen.

## Wortlaut → Verständnis → Ergänzung

| Philip, wörtlich | Was gebaut wird | Was ich ergänze |
|---|---|---|
| „was aber auch richtig ist: ohne das 0,382 ist es auf keinen fall ein HL“ (19.12.2026) | Ein Tief ist nur ein HL, wenn der Rücklauf mindestens 0,382 des letzten Anstiegs erreicht. Gleichstand zählt. Ist das jüngste Tief zu flach, gilt das jüngste davor, das es schafft. | Letzter Anstieg = vom vorigen HL bis zum höchsten Hoch davor. Ein Tief wird zum HL, sobald ein **Schluss** über dem Hoch davor liegt. Mit Docht statt Schluss würden am 16.11. auch 08:20 und 11:30 HLs, das passt nicht zu Philips Zeichnung. |
| „Überall auf 1H/M5“ (19.12.2026), auch Protected Low/High | **Teil 1:** Eine Korrektur endet erst, wenn ein Schluss ihr letztes gültiges HL bricht. **Teil 2:** Protected Low/High. Nicht gebaut, siehe Frage 1. | Hat die Korrektur kein gültiges HL, endet sie am Gegen-Pivot. Das ist die Regel von heute für einen Schenkel ohne inneres Tief. |
| „sowas sollte den short 16.11. 13:30 sperren, weil wir noch keinen bruch der internen bullischen M5 Struktur haben (HL 16.11. 10:50 noch nicht gebrochen)“ (19.12.2026) | Die Lib liefert zu jedem Zeitpunkt das gültige HL und wann es gebrochen wurde. | Die Sperre selbst baut die Session für den Struktur-Check mit dieser Funktion. Dieser Branch ändert keinen Entry. |
| Auf 4H gilt die 0,382-Regel schon, gemessen am ganzen Trend (01.12.2026) | 4H bleibt gleich. | 4H benutzt künftig dieselbe Konstante, die Rechnung bleibt. |

## Fünf Fassungen gerechnet

Testlauf: 96 betroffene Testdateien, 1299 Tests. Heute ist davon keiner rot.

| Fassung | Rote Tests | Geschützte Mustertrades | Gold 16.11. |
|---|---|---|---|
| **Teil 1: HL-Funktion und Ende der Korrektur (Empfehlung)** | 0 | 8 von 8 bleiben | stimmt |
| Teil 1 und Protected, nur `bos` und `protectedNachtragen` | 61 | 3 von 8 fallen | stimmt |
| Teil 1 und Protected überall außer `ch.rueck` | 85 | 4 von 8 fallen | stimmt |
| Protected überall, auch `ch.rueck`, ohne das Ende der Korrektur | 77 | 3 von 8 fallen | ändert sich nicht |
| Dazu der interne Zickzack | 157 | 6 von 8 fallen | stimmt |

**Diese drei fallen in jeder Fassung mit Protected weg:**

| Trade | Ursache |
|---|---|
| [GBP Short 12.05.2026, 17:01](https://phil1234566789.github.io/trading-monitor/#/?instrument=GBPUSD&bar=5m&replay=1778598060) | 1H dreht am 01.05. am Tief 08:00 (1,35864). Rücklauf nur 21 %, damit kein Protected Low. |
| [GBP Short 03.08.2026, 09:03](https://phil1234566789.github.io/trading-monitor/#/?instrument=GBPUSD&bar=5m&replay=1785740580) | 1H dreht am 03.08. 04:00 am Tief 31.07. 22:00 (1,34714). Rücklauf nur 24 %. 1H bliebe aufwärts. |
| [Gold Short 05.02.2026, 20:06](https://phil1234566789.github.io/trading-monitor/#/?instrument=XAUUSD&bar=5m&replay=1770318360) | 1H dreht am 29.01. nicht mehr und steht beim Entry noch aufwärts. Welches Pivot den Ausschlag gibt, ist nicht geklärt: 28.01. 16:00 hat 49 %. |

Zusätzlich fallen:
- Protected überall außer `ch.rueck`: [Gold Short 14.12.2026, 15:50](https://phil1234566789.github.io/trading-monitor/#/?instrument=XAUUSD&bar=5m&replay=1797259800).
- Interner Zickzack: [Gold Short 29.04.2026, 13:05](https://phil1234566789.github.io/trading-monitor/#/?instrument=XAUUSD&bar=5m&replay=1777460700), [Gold Short 14.05.2026, 16:24](https://phil1234566789.github.io/trading-monitor/#/?instrument=XAUUSD&bar=5m&replay=1778768640) und [Gold Short 12.11.2026, 06:08](https://phil1234566789.github.io/trading-monitor/#/?instrument=XAUUSD&bar=5m&replay=1794460080).

**Widerspruch zu Philips Abnahme EUR M5 19.11.** („Das ist 100% korrekt“, `test/structure2Abnahme1911.test.js`, [Chart](https://phil1234566789.github.io/trading-monitor/#/?instrument=EURUSD&bar=5m&replay=1795091100)):

| Abgenommenes Protected Low | Rücklauf | Nach der neuen Regel |
|---|---|---|
| 08:40 (1,09718) | 34 % ab 18.11. 13:45, 26 % ab 19.11. 04:45 | kein HL |
| 09:40 (1,09829) | 34 % ab 08:40 | kein HL |
| 10:55 (1,09910) | 53 % ab 09:40 | HL |

## Die alte LTF-Regel im Code, Stelle für Stelle

| Stelle | Heute | Plan |
|---|---|---|
| `level.js` `abschluss`, `setzeGegen` | letztes Tief in der Korrektur, egal wie flach | **Teil 1:** letztes gültiges HL aus der Lib-Funktion, nur 1H und M5 |
| `level.js` `bos`, `addPivot` (Gegen-Pivot erst nach dem BOS bekannt) | letztes Gegen-Pivot vor dem BOS | Teil 2, wartet auf Frage 1 |
| `level.js` `protectedNachtragen`, `schenkelWende`, Bestätigung nach CHoCH | letztes Gegen-Pivot vor jedem BOS | Teil 2, wartet auf Frage 1 |
| `level.js` `choch` (`ch.rueck`) | jedes Rücklauf-Pivot | unverändert. Laut Vorabmessung kippt die Schwelle dort M5 am 14.05. und den Mustertrade Gold Short 14.05. 16:24. Siehe Frage 2. |
| `internerZickzack.js` | dreht bei jedem Gegen-BOS | **unverändert** |

**Interner Zickzack nicht ändern.** Mit der Schwelle fallen sechs von acht Mustertrades. Außerdem steht im Handbuch: „Die innere Struktur dreht bei jedem Gegen-BOS.“ Für die Sperre am 16.11. reicht die HL-Funktion.

## Beginn der Struktur

- Die Funktion bekommt ihren Startpunkt übergeben. Beim Ende der Korrektur ist das ihr Beginn, also das Trend-Extrem.
- Der Struktur-Check nimmt den Start des laufenden Schenkels oder der Korrektur innerhalb von `levels.M5.wurzel`. Es gibt keinen Rückfall auf die erste geladene Kerze.
- Geprüft an GBP 19.10.2026, 14:50, mit drei Kerzenfenstern (alles, ab 01.09., ab 01.10.): überall dieselbe Wurzel (16.10. 16:30), derselbe Trendbeginn (16.10. 22:05) und dieselben HLs und LHs.
- **Hinweis für den Struktur-Check:** Welcher der beiden Startpunkte gilt, ändert das Ergebnis trotzdem. Ab der Wurzel gibt es dort kein HL, ab dem Trendbeginn sind es 18.10. 23:30 und 19.10. 12:20.

## Wiederverwendet

- `firstAfter` und `findFractals` (`structure2/pivots.js`)
- `LQ_TARGET_MIN_FIB` (`structure2/h4Targets.js`) und das Literal `0.382` in `chochLevel` (`structure2/level.js`): werden eine gemeinsame Konstante
- Korrektur-Verwaltung und `retro` in `level.js` bleiben, nur die Wahl des Tiefs wird ersetzt
- `levels.M5.wurzel` aus `chain.js`

## Neu gebaut

- `src/chartTechnik/structure2/ruecklauf.js`, exportiert über `src/chartTechnik/index.ts`:
  - `RUECKLAUF_MIN_FIB = 0.382`, der einzige Wert
  - `reichtRuecklauf(start, extrem, preis)`, Gleichstand zählt
  - `hlKette(pivots, candles, { d, anker, bis })`: alle gültigen HLs der Reihe nach
  - `gueltigesHl(level, { d, anker, asOf })`: das gültige HL, ab wann es gilt und wann ein Schluss es gebrochen hat. Liest nur Pivots und Kerzen, die `asOf` bekannt waren.
- Warum neu: Die Regel gibt es bisher nur in `chochLevel`, dort am ganzen Trend gemessen. Das passt auf 4H, nicht auf den letzten Anstieg.
- Nicht gebaut: kein Schalter, kein neues Chart-Objekt, keine HL-Beschriftung im Chart.

## Handbuch-Regeln

- `marktstruktur.md` › Konsolidierung vs. Korrektur, „Wo eine Korrektur beginnt und endet“: „das letzte Tief innerhalb der Korrektur“ wird auf 1H und M5 durch das letzte gültige HL ersetzt. Dort steht auch die Definition mit 0,382.
- `marktstruktur.md` › Protected High / Protected Low, „HTF vs. LTF“: Der Satz „Auf 1H und M5 ist es das letzte Gegen-Pivot vor dem BOS“ bleibt, bis Frage 1 entschieden ist. Sonst widersprechen sich Handbuch und Code.
- `marktstruktur.md` › CHoCH, Schritt 4: bleibt, bis Frage 2 entschieden ist.
- `dob-setup.md` › Korrektur bestätigt: unverändert.

## Abnahme

Die Spec-Tests entstehen vor dem Code, mit Philips Zitat.

1. **Positiv, Gold M5 16.11.2026:** HLs 10:50 (43 %) und 15:20 (62 %). Die Korrektur läuft bis 16:55, dann wieder abwärts.
2. **Negativ, derselbe Tag:** 12:45 (15 %) ist kein HL. Der Schluss 13:05 darunter beendet die Korrektur nicht.
3. **Kausal:** 15:20 gilt erst nach dem Schluss über dem Hoch davor, bis dahin gilt 10:50. Der Bruch ist erst mit dem Schluss der Kerze 16:55 bekannt, also um 17:00.
4. Genau 0,382 zählt, knapp darunter nicht.
5. 1H-Fall aus echten Kerzen und jeder Fall gespiegelt.
6. GBP 19.10.2026 mit zwei Kerzenfenstern: gleiches Ergebnis.
7. 4H: Die bestehenden Tests bleiben grün, dazu ein Fall, in dem 1H und 4H bei demselben flachen Tief verschieden entscheiden.
8. Lib-Fälle in `src/chartTechnik/ruecklauf.cases.js`: 20 positive, 10 negative.
9. Die acht geschützten Mustertrades bleiben.

**Umgestellte Tests: in Teil 1 keiner.** Weil ohne die Schwelle auch keiner rot würde, sind die Fälle 1 und 2 Pflicht.

**Live im Chart zu sehen:** Auf M5 läuft die Korrektur am 16.11. bis 16:55 statt bis 13:05. HL-Beschriftungen zeigt der Chart nicht, die HLs 10:50 und 15:20 weise ich über die Lib-Fälle nach.

## Fragen

1. **Für Philip: Gilt 0,382 auch für das Protected Low/High auf 1H und M5?** „Überall“ spricht dafür. Dagegen stehen seine Abnahme vom 19.11. und drei geschützte Mustertrades. Möglich sind:
   - **a)** Protected bleibt, wie es ist. HL und Protected Low sind auf 1H und M5 dann zwei verschiedene Dinge.
   - **b)** 0,382 gilt auch dort. Dann gibt Philip die drei Mustertrades auf und nimmt EUR 19.11. neu ab.

   Meine Empfehlung: Teil 1 jetzt ausliefern und Philip die drei Trades und EUR 19.11. zeigen. Bis dahin gilt a).
2. **Für Philip, später: Braucht auch der Rücklauf nach einem CHoCH (`ch.rueck`) 0,382?** Dann fällt Gold Short 14.05.2026, 16:24 weg.
3. **Für den Mainchat:** Geht Teil 1 allein live, und bleibt der Task danach für Teil 2 offen?

## Laufzeit

Betroffene Tests etwa 5 Minuten, Mustertrades etwa 5 Minuten. Keine Messung vor dem Push. Danach nur die betroffenen Tage: erwartet unter 15 Minuten.
