# Gold M5: kleine FVG zählt nur mit starker OB-Kerze

Freigabe: 2026-12-18 Mainchat „DOB TRades“ (per Nachricht: 5 %, Körper ≥ 1 × ATR)

Alle Zahlen auf Stand a76748d8, Gold 2026 bis 18.12., Zeiten Berlin. „OB-Kerze“ = FVG-Candle C2, nach der der OB im Chart benannt ist. Ersetzt den Plan „4,5 % für jeden OB“.

## Wortlaut → Verständnis → Ergänzung

| Philip | Gebaut wird | Ergänzt vom Agenten |
|---|---|---|
| „Eine kleine FVG zählt nur, wenn die OB-Kerze einen Körper von mindestens einer Durchschnittskerze hat. Große FVGs zählen immer“ (Regeltext des Mainchats) → „ich traue da deiner messung, weil ich mit dem auge ja sowas nicht messe sondern fühle“ | FVG unter 5 % der M5-ATR(14) und Körper der OB-Kerze unter 1 × ATR: kein OB. Sonst bleibt alles wie heute | 5 % und 1,0 stammen aus der Messung. ATR nach Wilder, Stand vor der OB-Kerze. Körper in OB-Richtung, Grenze selbst zählt als bestanden |
| OB 12.05. 08:00: „die ist zwar klein aber fachlich gut … die candles mit dem neuen beispiel zeigen: Bewegung“; zu kleine: „Candles einfach nur ‚gammeln‘“ | Körper entscheidet bei kleinen FVGs | Die dritte Kerze, die er ebenfalls nennt, wird nicht eigens geprüft |
| „bitte in der lib festhalten, damit ich das in der dokumentation in der ui mir anschauen kann“ | 20 positive und 10 negative Fälle in der Lib-Dokumentation | Auswahl unten |
| Gold Short 12.11. 14:09: „nicht schlimm so toll ist der nicht“ | Der Trade fällt weg, gedeckt | Er hat das Flag selbst entfernt |

Nur Gold M5. M1, GBP, EUR und die übrigen Zeitebenen bleiben.

## Wiederverwendet

- `wilderAtrValues` (`src/chartTechnik/atr.js`), einzige ATR-Quelle.
- `fvgRelevant`, `advanceOrderBlocks` (`src/chartTechnik/orderBlockDetection.js`).
- `instrumentConfig('XAUUSD').minFvg['5m']`, `obMinimum` (`src/instrumentConfig.js`): die eine Stelle für den Wert, heute `0`.
- `orderBlockDetection.cases.js` und die Seite `#/lib-dokumentation`.

**Nicht dasselbe: `candleBodyBeatsCounterWick`** (Handbuch „Stärke-Regel (Gültigkeit)“). Sie vergleicht den Körper mit dem Docht der Gegenseite und wirkt heute nur in `isEngulfing`, nicht bei der OB-Erkennung. Sie ersetzt die neue Regel nicht: OB 14.12. 15:15 hat Körper 4,67 $ gegen Docht 2,14 $ und bestünde, obwohl Philip ihn als zu klein einstuft. Sie bleibt unverändert. Dass die Handbuch-Regel bei der Erkennung nicht wirkt, ist ein Befund, kein Teil dieses Plans.

## Neu gebaut

1. Goldwert `0` → `{ atrAnteil: 0.05, koerperAtr: 1 }`. Wer `obMinimum` durchreicht, zieht ohne Änderung mit: Chart, DOB, beide Setups, dob-watcher, poi-watcher, Struktur 2.0, LS-Reaktion, Setup 1, Targets.
2. Eine Lib-Funktion `minFvgAnKerze` in `orderBlockDetection.js`: gibt die Mindestlücke an einer OB-Kerze zurück. Zahl bleibt Zahl; beim Goldwert 0, wenn der Körper reicht, sonst 5 % der ATR. Neu, weil jede Schwelle bisher eine feste Zahl war.
3. Drei Stellen vergleichen selbst und rufen sie auf: `advanceOrderBlocks`, `breakRetest.js`, `antiConfluenceCounterZones.js`. Letztere rechnet auf gefilterten Kerzen; die ATR kommt dort aus der ungefilterten Reihe.
4. `dataExport.ts` ruft `detectOrderBlocks` ohne `obMinimum` auf und bekommt ihn, sonst zeigt das MCP andere OBs als der Chart.
5. `GoldPreview.vue`/`goldPreviewConfig.js` und `lsReactionDebugger.js` geben den Wert als Zahl aus, künftig als Text.

Grenzen: In den ersten 14 Kerzen gibt es keine ATR, dort zählt jede Lücke wie heute. Die Wilder-ATR hängt am Fensteranfang; nach gut 100 Kerzen ist das weg, davor kann ein Grenzfall zwischen zwei Fenstern kippen. `config_hash` neuer Gold-Zeilen in `trade_setups` ändert sich.

## Handbuch-Regeln

- `orderblöcke.md`, Lower-TF-OB: „kein FVG-Mindestgrößen-Kriterium“ gilt für Gold M5 nicht mehr. Ein kurzer Absatz bei den M-OBs, abgegrenzt zur „Stärke-Regel (Gültigkeit)“.
- `marktstruktur.md`, Break & Retest, verweist auf „Mindestgröße wie beim OB“ und gilt damit mit.

## Messung

14.320 Gold-M5-OBs. Mit der Regel fallen 1.459 weg (10,2 %), 195 kleine bleiben wegen ihres Körpers. 8 % (2.244 weg) und 10 % (2.768 weg) scheiden aus, weil OBs von Referenz-Paaren und einem Mustertrade wegfielen.

| OB | FVG | Anteil | Körper | Philip | Regel |
|---|---|---|---|---|---|
| 12.10. 12:45 | 0,19 | 8,13 % | 1,04 | „diese FVG ist klar erkennbar“ (Philip, 18.12.) | bleibt |
| 17.11. 13:10 | 0,18 | 5,63 % | 1,17 | gut | bleibt |
| 14.05. 14:40 | 0,25 | 4,76 % | 1,61 | gut | bleibt |
| 12.05. 08:00 | 0,22 | 4,15 % | 1,40 | gut | bleibt |
| 22.10. 02:30 | 0,04 | 1,31 % | 1,17 | gut | bleibt |
| 14.12. 15:15 | 0,20 | 3,91 % | 0,91 | zu klein | weg |
| 12.11. 12:15 | 0,09 | 2,59 % | 0,15 | „echt mini“ (Philip, 18.12.) | weg |
| 14.12. 15:30 | 0,02 | 0,39 % | 0,34 | zu klein | weg |

Die Körpergrenze trennt seine Urteile überall zwischen 0,92 und 1,17. 0,92 ändert kein Ergebnis; 1,04 bringt einen Verlust dazu (Gold Long 27.07. 11:22, LQ-Sweep). Acht Fälle sind wenig: Die Zahl ist damit verträglich, nicht bewiesen.

| Gold 2026 | WR | Max-DD | Trades | ΣR |
|---|---|---|---|---|
| HTF-OB + DOB, heute | 33,3 % | 5 R | 15 | 0 |
| HTF-OB + DOB, Regel | 33,3 % | 3 R | 12 | 0 |
| LQ-Sweep + DOB, heute | 64,3 % | 2 R | 14 | +13 |
| LQ-Sweep + DOB, Regel | 69,2 % | 2 R | 13 | +14 |

HTF-OB ohne Entries, die wegen offener Position gesperrt sind.

## Abnahme

Vor dem Code, in `orderBlockDetection.cases.js` (Lib-Dokumentation und Vitest zugleich). Je Fall echte Kerzen mit rund 120 Kerzen Vorlauf, deutscher Text mit FVG in $, Anteil und Körper in Durchschnittskerzen.

**20 positive:** die fünf guten oben, dazu
- klein, starke Kerze: 13.01. 14:05 · 09.02. 08:45 (4,90 %/1,02) · 24.02. 11:20 · 21.04. 19:40 · 30.04. 12:25 · 04.06. 18:05 · 29.07. 10:05 (4,97 %/1,02) · 31.08. 14:25 · 16.09. 12:05
- groß, schwache Kerze: 20.02. 08:50 · 17.03. 15:15 · 24.06. 08:00 (5,35 %/0,35) · 08.07. 19:20 · 09.11. 09:20 (5,18 %/0,77) · 14.12. 15:25

**10 negative:** die drei zu kleinen oben, dazu 10.02. 09:50 (4,81 %/0,59) · 16.06. 16:25 · 09.09. 15:10 (4,84 %/0,72) · 11.09. 16:10 · 21.09. 08:15 (2,05 %/0,98) · 05.10. 08:30 (4,28 %/0,93) · 21.10. 11:25.

Dazu Tests:
- Kausal: gleiche Antwort, wenn Kerzen nach der FVG dazukommen, und schrittweise gleich wie am Stück.
- Chart, DOB, Break & Retest, Gegenzonen und `dataExport` liefern dieselben M5-OBs.
- GBP und EUR: `obMinimum(…, '5m')` bleibt `null`.

### Bestehende Specs, die kippen: 34 Tests und die Datei `dobSwingStop`

Je Ursache einzeln gegengeprüft: Kommt nur dieser OB zurück, sind die Tests grün.

| Ursache | Tests | Was kippt | Umstellung |
|---|---|---|---|
| OB 12.11. 12:15 (2,59 %/0,15) | 22 + Datei | `dobAlarm` 13, `dobEntryWindowsNy` 2, `doubleOrderBlockEngulfingRoute` 4, `dobTradeSetup` 3, `dobSwingStop`: nutzen den Gold Short 12.11. 14:09 als Beispiel | Beispiel-Trade austauschen, Aussage der Tests bleibt |
| OB 14.12. 15:15 (3,91 %/0,91) | 4 | `tradeSetup3LqSweep` 2, `tradeSetup3LqSweepDobFirst` 2 | Entry am OB 15:25 ist Treffer, siehe unten |
| OB 13.10. 07:40 (2,12 %/0,76) | 2 | `dobLqSweepCoupling`: Beispiel Gold Short 16.10. 19:03 hat keinen LS mehr | anderes Beispiel |
| OB 11.09. 16:10 (2,37 %/0,36) | 1 | `liquiditySweepSelection`, Philips Pseudochart: LS und Extrem bleiben, Umkehr-OB 16:25 statt 16:10 | Wert 16:25; Entscheidung des Mainchats, nicht Philips Wort, siehe unten |
| OB 07.12. 19:45 (1,33 %/0,83) | 1 | `chartTechnikCases`: Hoch 18:10 bleibt IN, Umkehr-OB 19:50 statt 19:45 | Wert |
| OB 27.11. 09:30 (4,05 %/0,73) | 1 | `m5StructurePrefixChain`: gespeichertes LS-Urteil | Wert |
| OB 09.11. 05:20 (2,48 %/0,17) | 1 | `doubleOrderBlockNegativeReferences`: Paar bleibt abgelehnt, der Test verlangt den OB | anderes Beispiel |
| OB 04.11. 19:35 (4,91 %/0,95) | 1 | Schnappschuss `lqObSweepsBehaviorGuard` | neu erzeugen, Differenz nennen |
| der Wert selbst | 1 | `goldM5OrderBlocks` verlangt 0 | Regel |

**Gold Short 14.12. 15:50, Philips ältere und neuere Aussage.**
- Älter, im Testkopf seit 15.12.2026: „den Entry 15:50 am OB 15:25 hat Philip gestrichen (nur der BOS-OB zählt, und der wird hier nie abgeholt)“.
- Neuer, 18.12.2026, Pins: OB 15:15 und OB 15:30 „das hier ist kein M5 OB. FVG zu klein“, OB 15:25 „das hier ist der korrekte entry OB für den short 14.12.“ Dazu im Chat 18.12. 11:49: „die OB mit der FVG 14.12. 15:25 wird 15:45 ganz klar angetestet, das muss doch ein entry ergeben“.

Es gilt die neuere. Die Lib-Regel bleibt: Gibt es einen BOS-OB, zählt nur der, sonst der erste OB nach dem BOS. `tradeSetup3LqSweepBosOb.test.js` bleibt unverändert.

**Gold Short 11.09. 17:52.** Entscheidung des Mainchats: Sein Pin sagt „richtiger sweep für den short 2026-09-11 17:52“. Sweep 15:35, LS 4400,19/4399,23 und Extrem 15:55 bleiben gleich, nur der abgeleitete Umkehr-OB rückt auf 16:25. Ändert sich Sweep, LS oder Extrem: stoppen.

Die Fälle stehen im Abschnitt der Funktion `minFvgAnKerze`, damit die Regel in der Lib-Dokumentation einen eigenen Platz hat.

### Beim Umstellen der Specs festgelegt
- Das Beispiel Gold Short 12.11. 14:10 ersetzen zwei Trades desselben Tages: 04:07 (H1-OB; `dobAlarm`, `dobEntryWindowsNy`, `dobSwingStop`,
  `dobTradeSetup`) und der von Philip geflaggte 06:08 (`doubleOrderBlockEngulfingRoute`). Neuer Negativtest: Short 12.11. 14:11 hat keinen Entry mehr.
- `dobLqSweepCoupling`: Der LS des Beispiels Gold Short 16.10. 19:03 trägt nicht mehr. Die R3-Grenze prüft jetzt das Paar des Short 16.10.
  14:38, künstlich 20 $ tiefer gelegt; der alte Fall bleibt als „koppelt nicht“ stehen.
- `m5StructurePrefixChain`: Für Urteil und Laufzeit bekommt der OB 27.11. 09:30 im Test 10 Cent mehr Lücke; mit echten Kerzen ist das Urteil `unknown`.
- `obDetectionParityGuard`: Der Ausnahme-Eintrag für `dataExport.ts` entfällt, weil der Export jetzt `obMinimum` nutzt.

- `doubleOrderBlockNegativeReferences`: Das am 09.11. abgelehnte Paar (OB2 05:20) bekommt einen eigenen Test: OB2 ist kein OB mehr, das Paar
  entsteht nicht. Den zu großen Preisabstand auf nativem Weg prüft weiter das zweite Beispiel mit diesem Grund.
- Gegenzonen: Alle Instrumente und Zeitebenen urteilen mit `fvgRelevant`, genau die Mindestgröße zählt (vorher erst darüber). Gezählt über alle
  gespeicherten DOB-Trades 2026 (1747 Gold, 2373 GBP, 2378 EUR): eine Gegenzone mehr bei 1 Gold-, 31 GBP- und 23 EUR-Trades. Das Urteil kippt
  zweimal, beide in abgelösten Läufen: GBP Short 03.08. 21:18 (M15) und EUR Short 10.07. 15:47 (H1). In den aktuellen Läufen kippt nichts.
- `dobLqSweepCoupling` und `m5StructurePrefixChain`: Paar bzw. Lücke sind künstlich, das steht im Test; die Aussage der Tests bleibt.

### Schnappschuss `lqObSweepsBehaviorGuard/xauusd`

LS-Reaktionen: Jede Differenz geht auf einen OB unter der Regel zurück (FVG in % der ATR / Körper in ATR). `dir` 1 = Short, −1 = Long.

| Tag | Was sich ändert | OB, der wegfällt |
|---|---|---|
| 12.11. | Short 18:00: eine Kante mehr (OB 17:30) | 12.11. 17:50 (2,35 %/0,88) |
| 13.11. | Short 17:45: eine Kante weniger | 13.11. 16:55 (2,36 %/0,17) |
| 16.11. | Long 03:00: zwei Kanten weniger, `passed` → `unknown` | 12.11. 17:50 (2,35 %/0,88), 16.11. 00:30 (0,82 %/0,38) |
| 16.11. | Long 17.11. 00:45: Pfad A → B | 16.11. 22:35 (3,34 %/0,82) |
| 17.11. | Short 04:50 weg (war `passed`) | eigener OB (0,83 %/0,23) |
| 17.11. | Short 10:05 → 10:10, beide `passed` | eigener OB (1,51 %/0,19), LS-OB 08:55 (2,26 %/0,56) |
| 17.11. | Long 14:50 → 14:55 | eigener OB (0,39 %/0,29) |
| 18.11. | Long 02:00, Short 07:00, Long 12:55: je eine Kante weniger | 17.11. 14:50; 18.11. 05:00 (4,40 %/0,24); 18.11. 12:25 (1,56 %/0,93) |
| 18.11. | Short 13:20 → 13:25 | eigener OB (1,80 %/0,43) |
| 18.11. | Short 18:05 weg | LS-OB 17:30 (1,65 %/0,90) |
| 18.11. | Short 19.11. 00:50 weg (war `passed`) | eigener OB (4,76 %/0,41) |
| 19.11. | Short 08:25 weg | LS-OB 07:20 (3,57 %/0,65) |
| 19.11. | Short 12:00 weg (war `passed`) | LS-OB 10:45 (4,87 %/0,31) |
| 19.11. | Long 12:25: eine Kante weniger | 19.11. 11:40 (2,97 %/0,32) |
| 19.11. | Short 15:10 und 16:10 weg (16:10 war `passed`) | OB 15:10 (4,58 %/0,50), zugleich LS-OB von 16:10 |
| 19.11. | Short 18:40 weg | eigener OB (1,05 %/0,30) |
| 20.11. | Long 13:20 neu, `passed` | Nachbar-OB 13:15 (3,17 %/0,37) |
| 20.11. | Long 08:40, Short 16:05: je eine Kante weniger | 20.11. 08:10 (2,12 %/0,67); 20.11. 13:00 (2,12 %/0,49) |
| 20.11. | Short 20:05 weg | eigener OB (3,95 %/0,39) |

Setup 1 (jedes Setup steht an mehreren Tagen; die vom 17. bis 19.11. stehen schon oben):

| Setup | Was sich ändert | OB, der wegfällt |
|---|---|---|
| Long 02.11. 12:20 | weg | eigener OB (1,58 %/0,89) |
| Long 04.11. 11:50 | weg | eigener OB (1,59 %/0,27) |
| Short 04.11. 19:35 | weg | eigener OB (4,91 %/0,95) |
| Long 10.11. 18:40 | weg | eigener OB (4,73 %/0,70) |
| Short 05.11. 18:20 | neu | Nachbar-OB 05.11. 17:50 (2,10 %/0,52) |
| Long 19.11. 11:35 | neu | 19.11. 10:45 (4,87 %/0,31) |

Das `unknown` am 16.11. 03:00 liegt am Fixture: Es beginnt am 02.11., nach dem Strukturstart. Mit M5-Kerzen ab August bleibt der Long `passed`
(`sourceRangeDirection`). Chart und dob-watcher laden M5 ab dem Strukturstart, live tritt der Fall nicht auf.

## Laufzeit

Kein Lauf in diesem Plan. Die ATR wird je Erkennungsaufruf einmal gerechnet (linear).
