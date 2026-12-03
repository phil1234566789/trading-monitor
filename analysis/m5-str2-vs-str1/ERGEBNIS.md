# Struktur 2.0 M5 vs. Struktur 1.0 M5

Frage: Liefert Struktur 2.0 auf M5 dieselbe Struktur wie Struktur 1.0 (Chart-Toggle „Structure“)? **Nein.**

## Aufbau

- **Struktur 1.0** wie `usePriceChartMarketStructure.refreshM5Structure` → `createChartStructureCalculator` (kind `m5`):
  Anker `innermostStructureStart(H1-Zustand, outerCutoff)`, H1 mit Perioden 5/2 und 7-Tage-Lookback (`rangesLookbackHours` 168),
  M5 mit Perioden 5/2 (`m5StructurePeriod`/`m5Structure2Period`), Spread Hour per `withoutIgnored` entfernt. Das sind die
  Default-Props in `PriceChart.vue`; nichts im Dashboard setzt sie anders.
  Je M5-Schluss T neu gerechnet. Abweichung zum Chart: H1 nur mit geschlossenen Kerzen (`clipReplay` nimmt im Replay die bei T
  offene H1-Kerze mit fertigem OHLC mit, das wäre ein Vorgriff).
  `pruefen.mjs`: Nachbau = Chart-Rechner an 20 Stichproben je Lauf, 0 Abweichungen.
- **Struktur 2.0**: Ebene M5 aus `analyzeChain` (Kette 4H/1H/M5, Periode 2, Konsolidierungsschutz an), rohe M5-Kerzen wie
  `usePriceChartStructure2`. Phase/Protected per `ownPhaseAt(level, Kerzenzeit, asOf = T)`. Kausalitätsstichprobe
  (Ebene nur auf Kerzen bis T gerechnet) 0/25 Abweichungen je Lauf.
- **Daten**: `forex_candles` über `fetchInitialCandles` (der Weg der Abnahme-Fixture), Sessions aus der DB.
  GBPUSD 05.01.2026 23:00 – 10.02.2026 00:00 (7.341 Schlüsse), EURUSD 26.10. – 21.11.2026 (5.801 Schlüsse), Vorlauf ab 01.12.2025 bzw. 20.09.2026.

## Übereinstimmung je M5-Schluss

| Merkmal | GBPUSD | EURUSD |
|---|---|---|
| Hauptrichtung (Str2 `richtung` = Str1 Outer-Trend) | 54,3 % | 66,5 % |
| Angezeigte Richtung (Str2: Korrektur/unbestätigt = Gegenrichtung, Konsolidierung = keine; Str1: innerste Ebene) | 45,6 % | 46,2 % |
| Dito, Korrektur zählt als Trendrichtung | 56,9 % | 62,0 % |
| Bestfall: Str2 `richtung` = Str1 innerste Ebene | 71,8 % | 72,6 % |
| Protected (Zeit + Preis, Str1 innerste Ebene mit Protected) | 18,6 % | 22,8 % |
| Protected auf irgendeiner Str1-Ebene | 19,3 % | 24,3 % |

Zwei zufällige Richtungsreihen träfen sich zu etwa 50 %.

## Ereignisse (Treffer: gleiche Richtung, bekannt höchstens 30 min auseinander, gleiches Level, wo beide eins haben)

| Vergleich | GBP n Str2 / Str1 | GBP Str2→Str1 / Str1→Str2 | EUR n | EUR |
|---|---|---|---|---|
| CHoCH gleichnamig (Str2 `choch` ↔ Str1 CHoCH-Label) | 111 / 72 | 0,9 % / 1,4 % | 50 / 58 | 0 % / 0 % |
| BOS gleichnamig (Str2 `bos` ↔ Str1 BOS-Label, ohne Level) | 224 / 130 | 23,2 % / 50,8 % | 133 / 106 | 30,1 % / 41,5 % |
| Gleiche Bedeutung „Schluss hinter Protected“ (Str2 `choch` ↔ Str1 BOS-Label) | 111 / 130 | 18,0 % / 15,4 % | 50 / 106 | 26,0 % / 12,3 % |

Die Namen bedeuten Verschiedenes: Str 1.0 nennt den Schlussbruch des Protected „BOS“ (`break-of-structure`, `range.type.ts`,
`deriveTrendReaction`), Str 2.0 nennt genau das „CHoCH“ (`level.js`, `onClose`: `if (s.prot && beyond(x, s.prot.preis, -d)) return choch(c)`),
wie `marktstruktur.md`. Der Str-1.0-„CHoCH“ ist die Bestätigung einer neuen Nested-Gegenebene.

## Pivots (Messfenster, gleiche Zeit + Typ)

| | GBPUSD | EURUSD |
|---|---|---|
| Anzahl Str2 P2 / Str1 P2 / Str1 P5 | 1.830 / 1.856 / 816 | 1.346 / 1.390 / 656 |
| Str2-Pivots auch Str1-P2 | 95,6 % | 95,5 % |
| Str1-P2-Pivots auch Str2 | 94,3 % | 92,4 % |
| Str1-P5-Pivots auch Str2 | 92,6 % | 92,4 % |

Die Pivots sind fast gleich; die Unterschiede kommen aus Fraktal-Regel und Spread Hour (Ursachen A, B).

## Ursachen (im Code belegt)

- **A Fraktal-Regel**: Str 1.0 nimmt die Pine-Kaskade, gleiche Hochs/Tiefs davor sind erlaubt (`liquidityDetection.js` `isUpFractal`/`isDownFractal`,
  `c1..c4` mit `<=`/`>=`); Str 2.0 verlangt streng kleiner/größer auf beiden Seiten (`structure2/pivots.js` `findFractals`).
  Beispiel GBP 06.01. 05:00: Tief 1,35573 gleich dem Tief 04:55 → nur Str-1.0-Pivot.
- **B Spread Hour**: Str 1.0 wirft die Spread-Hour-Kerzen weg (`usePriceChartMarketStructure.js` `withoutIgnored`), Str 2.0 rechnet die rohen
  M5-Kerzen (`usePriceChartStructure2.js`: `bar === "5m" ? bars[i]`). Pivots und Brüche 23:00–23:55 gibt es nur in Str 2.0.
- **C Startpunkt**: Str 1.0 startet die M5-Struktur bei jedem Rechnen neu am H1-Anker. Ohne Nested-H1 ist der Anker der rollende
  7-Tage-Cutoff (`computeRangesPivotsFor`: `now - lookbackHours * 3600`, Fallback in `innermostStructureStart`). Das war bei GBP
  77 %, bei EUR 91 % der Schlüsse so; der Anker wechselte 936- bzw. 874-mal. Str 2.0 rechnet durchgehend ab Datenbeginn.
- **D Protected-Regel**: Str 1.0 nimmt nur Periode-5-Pullbacks, die zum Bestätigungszeitpunkt ungetoucht sind, den jüngsten davon
  (`marketStructureAnalysis.ts` `tryConfirmTrend`, `qualifyingPullbacks` nur aus `structurePivots`). Gibt es keinen, gibt es kein Protected.
  Str 2.0 nimmt das letzte Periode-2-Gegenpivot vor dem BOS (`level.js` `bos`: `s.prot = lastOf(typOf(-d))`).
- **E Trendmodell**: Str 1.0 bestätigt den Outer-Trend über P5-Struktur und zeigt Gegenbewegungen als verschachtelte Nested-Ebenen
  (bis Tiefe 5, `advanceNestedTrend`). Str 2.0 hat eine Ebene mit den Phasen Korrektur, unbestätigt und Konsolidierung (`level.js`).
- **F Konsolidierung**: Str 2.0 setzt bei gleichen Pivots (0,25 × ATR) eine richtungslose Konsolidierung (`addPivot`). Das waren bei GBP
  1.138 von 7.341 Schlüssen (15,5 %) und bei EUR 667 von 5.801 (11,5 %). Str 1.0 kennt keine Konsolidierung.

## Erste 10 Abweichungen (GBPUSD, Berlin)

| Zeit | Merkmal | Str 1.0 | Str 2.0 | Ursache |
|---|---|---|---|---|
| 05.01. 23:05 | angezeigte Richtung | ↑ (Tiefe 0) | unbestätigt ↓ (CHoCH 23:00 unter Tief 20:50, 1,35403) | B: Die CHoCH-Kerze 23:00 liegt in der Spread Hour, Str 1.0 sieht sie nicht. |
| 05.01. 23:05 | Protected | keins | Tief 20:50, 1,35403 | D: Kein ungetouchter P5-Pullback seit dem Range-Hoch, also kein Protected in Str 1.0. |
| 06.01. 00:05 | Hauptrichtung | ↑ | ↓ (BOS 00:00, rückwirkend ab Hoch 22:20) | E+D: Str 2.0 bestätigt die Wende über P2-Schlüsse; Str 1.0 hat kein Protected, das brechen könnte. |
| 06.01. 01:15 | angezeigte Richtung | ↑ (Tiefe 0) | ↓ | E: Die Nested-Gegenebene von Str 1.0 bestätigt erst um 02:10 (P5-Pivots stehen 25 statt 10 min später fest). |
| 06.01. 02:10 | Protected | Nested ↓ ohne Protected | Hoch 01:15, 1,35346 | D: Die Nested-Ebene hat keinen qualifizierenden P5-Pullback. |
| 06.01. 03:20 | angezeigte Richtung | Nested ↓ | ↑ (CHoCH 01:55, BOS 02:35) | E: Str 2.0 hat die Rückwende bestätigt; der Nested-Tracker von Str 1.0 endet erst an einem neuen Haupt-Extrem. |
| 06.01. 04:40 | Protected | Tief 03:35, 1,35425 | Tief 04:10, 1,35503 | D: 04:10 ist nur ein P2-Pivot, Str 1.0 nimmt den jüngsten P5-Pullback. |
| 06.01. 04:55 | angezeigte Richtung | ↑ | Korrektur (ab Hoch 04:40) | E: Str 2.0 öffnet ab jedem neuen Trend-Extrem eine Korrektur (`korrekturPivot`), Str 1.0 kennt diese Phase nicht. |
| 06.01. 07:25 | angezeigte Richtung | Nested ↓ (Protected-High 06:05) | ↑ (CHoCH 06:45 gescheitert, Trend rückwirkend weiter) | E: Str 2.0 verwirft den CHoCH über das Rücklauf-Pivot (`onClose`, Zweig unbestätigt), Str 1.0 behält die Nested-Ebene. |
| 06.01. 10:15 | Hauptrichtung | ↑ (Protected 06:50, 1,35454 hält) | ↓ (CHoCH 08:20 unter Tief 07:45, BOS 10:10) | D: Das Protected von Str 2.0 ist das P2-Tief 07:45, das bricht; das P5-Protected von Str 1.0 hält. |

Alle Abweichungen: `ergebnis.json` (`ersteAbweichungen`, 487 GBP- und 331 EUR-Abweichungsstrecken). Einzelne Zeitpunkte: `zeigen.mjs`.

## Urteil

Struktur 2.0 M5 kann Struktur 1.0 M5 **nicht 1:1 ersetzen**, weil die beiden Algorithmen nicht dasselbe messen. Nur die Pivots
stimmen fast überein (etwa 95 %). Die Richtung stimmt in 54 bis 67 % der Schlüsse, im Bestfall 72 %. Protected stimmt in etwa 20 %,
gleichnamige CHoCH-Ereignisse stimmen fast nie. Ein Wechsel ist eine fachliche Neudefinition, kein Austausch der Rechnung.

Was für einen Wechsel fehlt:

1. **Fachentscheid Philip**: Str 2.0 entspricht `marktstruktur.md` (P2, BOS mit dem Trend, CHoCH = Schluss hinter Protected,
   Korrektur, Konsolidierung). Str 1.0 weicht bewusst davon ab (P5-Struktur, Nested-Ebenen, vertauschte Namen). Philip entscheidet, ob
   die M5-Verbraucher die neue Bedeutung übernehmen.
2. **Verbraucher umstellen**: Die Str-1.0-Form (`trend`, `nestedTrend`, `structurePivots` mit `protected-*`/`break-of-structure`,
   `deriveTrendReaction`) lesen TSC-Trend, `m5StructureContext.js`/`m5StructurePrefixChain.js` (LS-Reaktion, LQ-Algo), der
   Close-Reaction-Beleg, countertrendEntryPattern1, Snapshot-Indikatoren und der MCP. Für sie gibt es in Str 2.0 kein Gegenstück
   und keinen Adapter.
3. **Zwei offene Einzelfragen**: Soll Str 2.0 die Spread Hour wie Str 1.0 weglassen (B)? Bleibt der Konsolidierungsschutz auf M5 (F,
   laut `chain.js` „bis Philip entscheidet“)?
4. **M5 abnehmen**: Str 2.0 ist auf 4H abgenommen, 1H und M5 nicht. Vor dem Wechsel braucht M5 eine eigene Abnahme an Philips Beispielen.
