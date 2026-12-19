# Plan: US500-Jahresläufe 2026 (HTF-OB v9, LQ-Sweep v14)

Branch `claude/us500-laeufe-c106f2`, Basis `origin/main` 55f78a20.

## Wortlaut → Verständnis → Ergänzung

| Wortlaut | Was gebaut wird | Was ich ergänze |
|---|---|---|
| Philip, 19.12.2026: „US500 gibts jetzt auch, kannst du mal nen lauf starten?“ | Zwei Läufe mit denselben Regeln wie die anderen Assets: `dob-setup-us500-v9` und `dob-lq-sweep-us500-v14`, 01.01. bis 18.12.2026 | Beide Lauf-IDs entstehen schon aus `--instrument US500`, kein neuer Eintrag nötig. Trades kann es erst ab dem Strukturstart 21.01. geben |
| „die bisherigen läufe gehen ja super schnell, bin gespannt ob das für US500 auch mal eben so klappt“ | Laufzeit je Lauf wird gemessen und gemeldet | – |
| Mainchat: „Beide sind auf der Statistikseite wählbar“ | US500 als viertes Asset auf der Statistikseite | Die Seite nimmt die gemeinsame Liste `INSTRUMENTS`. Damit stehen die Assets dort in derselben Reihenfolge wie im Chart (GBP, EUR, XAU, US500); Start bleibt XAU |
| Mainchat: „Start ohne Sperren, TP 2R, Alarm aus“ | Zwei Zeilen US500 in `dob_guardrails` (HTF-OB, LQ-Sweep) | Nicht zwingend: ohne Zeile zeigt die Seite denselben Default, aber mit Alarm „an“. „Eine Position gleichzeitig“ bleibt an wie bei allen Assets |

## Klärung vor dem Lauf

1. **Feste Listen.** Betroffen sind nur `DobStatistik.vue:26` und ein Beschreibungstext im Füll-Skript: Er wählt den Satz zum Marktschluss nach `XAUUSD`, US500 bekäme
   den Forex-Satz, obwohl es nach dem Gold-Kalender rechnet. Die DB-Checks kennen kein Instrument. `useDobWatcher.js`, `DobWatcherPanel.vue` und der Watcher bleiben ohne US500.
2. **null-Grenzen.** `dobPoiMaxAtr` wirkt in v9/v14 nicht: Nur der alte POI-Finder (`dobHtfObPoi.js`, v1 bis v3) liest es, v9 nimmt die Kraftquelle aus der Struktur.
   `dobMaxPositiveZoneGap: null` heißt „keine Grenze“ (`doubleOrderBlockPriceGap.js`), wie bei GBP und EUR; Gold hat 2 USD. Kein vorläufiger Wert nötig.
3. **Einheiten.** Alles in Punkten: FVG-Minimum 0,72 / 1,8 / 3,6 / 7,2 (M5/M15/1H/4H), POI-Retest-Toleranz 1 Punkt. SL ist die ferne OB-Kante, ohne Puffer.
   „Knapp daneben“ ist ein Anteil der OB-Höhe. Marktpausen laufen über den Gold-Kalender; alle neun Lücken an US-Feiertagen und Frühschlüssen sowie ein später Start (19.03.) zählen als Marktschluss, zwei
   dünne Stellen nicht (16.02. 19:37, 10 min; 07.09. 19:38, 82 min).
4. **Probelauf (`--dry`, unveränderter Code).** HTF-OB November: 6 Trades, 2 Wins, 4 Losses. LQ-Sweep 16. bis 20.11.: 2 Trades, 1 Win, 1 Loss.

Befunde, hier nicht geändert: Das FVG-Minimum ist gemessen an der mittleren Kerzenspanne strenger als bei den anderen Assets (M5 0,19 gegen GBP 0,12 und EUR 0,15;
1H 0,25 gegen 0,16, 0,21 und Gold 0,15). Über einen Feiertag gehaltene Trades enden wie bei Gold als „unknown“.

## Wiederverwendet

- `scripts/dobTradeSetupsFill.mjs` (`RUNS`, `runId`, `lqRunId`), `analysis/ts3-jahressuche/ts3Suche.mjs --out ts3-v9`
- `INSTRUMENTS`, `isArchiveInstrument` (`src/instrumentConfig.js`), `isMarketClose`, `m1GapCovered` (`goldWeekendGap.js`)
- `replace_dob_trade_setups`, `dobGuardrailsQuery`, `dobChartLink`

## Neu gebaut

- `DobStatistik.vue`: gemeinsame Liste statt eigener Kopie
- `dobTradeSetupsFill.mjs`: Marktschluss-Satz nach `isArchiveInstrument` statt nach `XAUUSD`; nur Text, XAU, GBP und EUR bleiben wortgleich
- Migration mit zwei `dob_guardrails`-Zeilen für US500: Alarm aus, TP 2R, keine Entry-Fenster, Gegen-DOB und Gegenkerzen aus

## Handbuch-Regeln

Keine geändert. Berührt: `orderblöcke.md` (FVG-Mindestgröße, für US500 nur skaliert), `dob-setup.md` (beide Setups unverändert).

## Abnahme

- Positiv (`test/us500Instrument.test.js`, vor dem Code): Die Statistikseite bietet jedes Instrument aus `INSTRUMENTS` an, also auch US500.
- Negativ: Der DOB-Watcher und sein Panel kennen US500 nicht.
- XAU bitgleich: `--dump` vor und nach der Änderung, LQ-Sweep v14 an sechs Tagen (6 Trades) und HTF-OB v9 im November (6 Trades). Der Stand davor liegt vor.
- Nach dem Schreiben per SQL: Zeilen je Lauf gleich der Skript-Ausgabe, alle anderen Läufe unverändert.
- Veröffentlichte Seite: US500 mit beiden Läufen wählbar, ein Sprung in den Chart.

## Laufzeit

Aus dem Probelauf hochgerechnet: Jahressuche 8 bis 15 min, Füllen HTF-OB unter 1 min, Füllen LQ-Sweep 8 bis 12 min, beide Rechenjobs parallel. Über 30 min: abbrechen und melden.

Freigabe: 19.12.2026 Mainchat (local_b26bc463-d306-41b8-ba47-9bf6967c35e5)
