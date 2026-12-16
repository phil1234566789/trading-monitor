# Plan · DOB-Erkennung in die Lib, als Ereignis der M5-Analyse

Brain-Task `dob-erkennung-in-die-lib-als-ereignis-der-m5-analyse`. Basis `origin/main` bec02d76.

## Wortlaut → Verständnis → Ergänzung

| Wortlaut | Verständnis (Bauentscheidung) | Ergänzung des Agents |
|---|---|---|
| „Die DOB-Erkennung (`src/doubleOrderBlocks.js` und Nachbarmodule, `dobM5OrderBlocks`) zieht in `src/chartTechnik/` um.“ | `git mv` von `doubleOrderBlocks.js` und seiner ganzen Import-Hülle nach `src/chartTechnik/dob/` (Liste unter „Neu gebaut“). Export über `index.ts`. Alle Aufrufer importieren danach aus `chartTechnik/index.ts`; die alten Dateien sind weg, keine Weiterleitungs-Dateien. | Die Hülle sind 19 Module, nicht 8: `orderBlockReaction.js` zieht M1-FVG-Folge, Penetration, Wochenend-Lücke, Outcome und Entry-Risiko nach. `pricePrecisionForInstrument` wandert von `format.js` in `instrumentConfig.js` (erlaubte Konfig), `format.js` reicht es weiter. |
| „Sie wird ein Ereignis der M5-Analyse und kommt über `kettenVerlauf(...).zu(asOf)` bzw. die M5-Analyse heraus, erkannt bei jedem M5-Schluss.“ | `kettenVerlauf` nimmt zusätzlich `candles['1m']` und liefert neben `zu(asOf)` die Methoden `dob(asOf)` (DOB-Stand am M5-Schluss asOf, Live-Fenster wie heute, Route d an) und `dobEreignisse(bis)` (jedes DOB mit dem M5-Schluss, an dem es zuerst sichtbar war; läuft jeden M5-Schluss genau einmal vorwärts). | Das Live-Fenster (`dobLiveWindowInput`, `dobLiveWindowStart`, `dobGridInputAt`) ist Teil der DOB-Definition (OB verfällt am Marktschluss) und zieht mit in die Lib. Erkennung je M5-Schluss heißt: gleich viele Aufrufe wie heute, kein Zeitgewinn (Task: ~81 s). |
| „Lauf (`src/tradeSetup3LqSweep.js`, `scripts/dobTradeSetupsFill.mjs`) und Chart lesen die DOBs dann von dort.“ | `checkLqSweepDobSetup` ruft `detectDoubleOrderBlocks` nicht mehr selbst, sondern liest `input.dob(evaluatedAt)` aus dem Verlauf; `tradeSetup3Suche` reicht `dob` neben `kette` heraus, das Füllskript gibt es weiter. | **Chart: nur Importpfade.** Das Chart-Pane wird parallel auf `kettenVerlauf` umgestellt (andere Session); das Lesen der DOB-Ereignisse im Chart ist danach ein Einzeiler-Folgetask. Bitte bestätigen. |
| „Die alte Raster-Erkennung bleibt nicht als zweiter Weg daneben stehen.“ | Der v8b-Weg hat nur noch den Verlauf. `detectDoubleOrderBlocks` bleibt die eine Erkennungsfunktion (jetzt in der Lib), der Verlauf ruft sie. | Die deprecated Läufe v0–v4, `dobTradeSetup`/Watcher und der Chart-Worker rufen dieselbe Lib-Funktion direkt über `index.ts`; das ist kein zweiter Weg, nur ein anderer Aufrufer. |
| „Achte auf den Import-Guard … Die Lib bleibt pur und Deno-ladbar.“ | Explizite Endungen, keine Imports aus `src/` außer der erlaubten Konfig, kein Browser/Supabase. `dob-watcher` (Deno) importiert danach aus `index.ts`. | `structurePivotTime.ts` ist TS: bleibt TS (Deno lädt es, tsc-Scope unverändert). |
| „DOBs aus der Analyse identisch mit dem heutigen Raster … Bekannte Abweichungen (11 fehlende, 4 zu früh je Session) beziffern und erklären.“ | Vergleichsskript (Scratchpad): Basis auf main vor dem Umzug (Raster jeder M5-Schluss, Route d an) gegen `dobEreignisse` nach dem Umzug, XAU Jan–Jun, je DOB Schlüssel + `recognizedAt` + erster Sicht-Schluss. Erwartung 1465 = 1465, 0 Abweichungen. | Die 11/4 gehören zur verworfenen Variante „einmal je Session“ (gleitendes 2-Tage-Fenster ohne Marktschluss 02.01./25.05.; Blick in die Zukunft). Gebaut wird je M5-Schluss, daher erwartet 0; der Bericht nennt beides. |
| „v8b liefert dieselben 14 Trades. Win-Rate vorher/nachher, Laufzeit vorher/nachher, ohne parallele Last.“ | `dobTradeSetupsFill.mjs --run dob-lq-sweep-v8b --dry --dump` vor und nach dem Umbau, Dumps bitgleich vergleichen, Laufzeit mit `time`. | Messläufe nacheinander, nie zwei parallel; vorher prüfen, dass kein anderer node-Lauf rechnet. |

### Nachtrag nach Review (30e5a8ff), zur erneuten Freigabe

| Entscheidung im Diff | Warum |
|---|---|
| `dobEreignisse` zählt ein DOB als Paar-ID + OB1-Retest und lässt Paare mit `recognizedAt < liveFrom` weg. | Genau so filtert und schlüsselt `checkLqSweepDobSetup` heute (Memo-Schlüssel `pair.id:firstRetest.candleTime`, Filter `liveFrom`): Paare aus dem Vorlauf vor dem Marktschluss gehören zur Vorsession. Die Raster-Basis (1465) nutzt denselben Filter und Schlüssel. |
| `checkLqSweepDobSetup` gibt `input.options` nicht mehr an die DOB-Erkennung weiter. | Kein Aufrufer setzt `options` (Lauf, Tests); das Ereignis hat feste Optionen (Route d an). |
| Spec-Test `tradeSetup3LqSweepDobFirst.test.js`: die drei Aufrufe bekommen zusätzlich `dob: k.dob`, Erwartungen unverändert. | `dob` ist die neue Pflicht-Eingabe statt der eigenen Erkennung; ohne sie gäbe es einen zweiten Weg. |
| Import-Guard: benannte Ausnahme `SPY_NAMESPACE` für zwei DOB-Tests. | `vi.spyOn` ersetzt eine Funktion nur im Modul-Namespace, über den die Erkennung ruft; über `index.ts` greift der Spy nicht. Erwartungen unverändert. |
| `chartTechnikCases`: Allowlist `DOB_UMZUG` für die 63 umgezogenen Funktionen (+ `dobVerlauf`). | Umzug ohne neue Fachregel; Spezifikation bleibt in den DOB-Tests. Galerie-Fälle wären ein eigener Task. |
| Lookback „2 Tage“ als ein Wert `DOB_LIVE_LOOKBACK_SEC` (dobLiveWindow.js), genutzt von dobVerlauf, Raster (`collectDobSetups`), `tradeSetup3Suche` und den Pin-Fixture-Skripten. | Ein Fachbegriff, ein Wert (Reviewer Punkt 4). |
| `kettenVerlauf` baut den DOB-Verlauf erst beim ersten `dob`-Aufruf. | Aufrufer ohne DOB (v4, Pane) markieren keine M1. |
| Bleibt (zweiter Nachtrag): `checkDobTradeSetup` (Watcher, Läufe v0–v4), `dobSetupWinrate.mjs` und `ts3DobWirkung.mjs` filtern `liveFrom` weiter selbst wie vor dem Diff. Folgetask `livefrom-filter-der-dob-paare-nur-in-der-lib`. | Sie rufen `detectDoubleOrderBlocks` direkt, nicht das Ereignis; den Filter in die Erkennung zu ziehen ändert Chart und Watcher und gehört nicht zu diesem Umzug. Der v8b-Weg filtert nur noch in der Lib. |
| Bleibt: Live-Fenster je Rasterschritt zweimal geschnitten (Raster des Laufs + `dob(asOf)`). | Gemessen +6 s auf 170 s; zusammenlegen hieße, den Lauf-Rahmen umzubauen. |

## Wiederverwendet

- `detectDoubleOrderBlocks`, `dobM5OrderBlocks` (`src/doubleOrderBlocks.js`) → unverändert verschoben.
- `dobLiveWindowInput`, `dobLiveWindowStart`, `dobDataAsOf` (`src/dobTradeSetup.js`) → verschoben, Logik unverändert.
- `dobGridInputAt` (`scripts/dobSetupGrid.mjs`) → in die Lib verschoben, das Skript importiert es von dort.
- `kettenVerlauf`, `kettenKerzen` (`src/chartTechnik/structure2/kettenVerlauf.js`): Markierung der Kerzen (M1 wie M5 mit `markIgnoredCandles`).
- `collectDobSetups` (`scripts/dobSetupGrid.mjs`): Raster des Laufs bleibt (es ist die Entry-Suche, nicht die DOB-Erkennung).
- `tradeSetup3Suche` (`src/tradeSetup3.js`): baut den Verlauf schon; reicht `dob` mit heraus.

## Neu gebaut

- `src/chartTechnik/dob/` mit den verschobenen Modulen: `doubleOrderBlocks.js`, `orderBlockReaction.js`, `doubleOrderBlockOutcome.js`, `orderBlockRetestHold.js`,
  `doubleOrderBlockRetestDay.js`, `doubleOrderBlockPriceGap.js`, `closedCandleTimeBasis.js`, `closedCandlePrefix.js`, `orderBlockPenetration.js`,
  `m1FvgEntrySelection.js`, `m1FvgEntrySequence.js`, `orderBlockReactionVerdict.js`, `goldWeekendGap.js`, `goldChartPolicy.js`, `entryRisk.js`,
  `structurePivotTime.ts`, `orderBlockPriceGeometry.js`, `m1FvgRetestSequence.js`, `orderBlockMitigation.js`, dazu `dobLiveWindow.js` (Live-Fenster aus `dobTradeSetup.js` + `dobGridInputAt`).
- `src/chartTechnik/dob/dobVerlauf.js`: `dobVerlauf({ instrument, m5, m1 })` → `dob(asOf)` (Memo des letzten Stands) und `dobEreignisse(bis)` (inkrementell, nur vorwärts). Gibt es noch nicht: heute rechnet nur das Füllskript-Raster.
- `kettenVerlauf` hängt `dob`/`dobEreignisse` an, wenn `candles['1m']` da ist (ohne M1 wie bisher).
- Importpfade aller Aufrufer (src, scripts, analysis, test, supabase/functions/dob-watcher) per Skript auf `chartTechnik/index.ts`; reine Pfadänderung.

## Handbuch-Regeln

- `trading/dob-setup.md` › Grundregel / DOB-Definition: OB1, OB2, Reaktion, Hold, Retest-Tag, Preisabstand. Inhalt unverändert, nur Ort der Funktion.
- `trading/dob-setup.md` › POI-Familien, LQ-Sweep: `checkLqSweepDobSetup` bleibt fachlich gleich (Kraftquelle, Entry-Suche).
- CLAUDE.md „Fachregeln gehören in die Lib-Funktion des Objekts“: DOB-Erkennung und Live-Fenster liegen danach dort.
- Keine Regeländerung, keine neue Fachfrage an Philip.

## Abnahme

Vor dem Code geschrieben:
- `test/dobVerlauf.test.js` (neu), positiv: auf einer vorhandenen DOB-Fixture ist `dob(t)` für jeden M5-Schluss gleich `detectDoubleOrderBlocks(dobLiveWindowInput(dobGridInputAt(…, t, 2 Tage)), engulfingRoute)`; `dobEreignisse` hat jedes Paar mit dem ersten Schluss, an dem es auftaucht.
- negativ: `dob(t)` und `dobEreignisse(t)` enthalten kein Paar mit `recognizedAt > t` (kein Blick in die Zukunft); ohne `candles['1m']` hat der Verlauf kein `dob`.
- Bestehende Spec-Tests (`doubleOrderBlocks*.test.js` usw.) bleiben inhaltlich gleich, nur Importzeilen ändern sich.
- Import-Guard, `chartTechnikSnapshot`, `setup1ParityGuard`, `obDetectionParityGuard`, volle Suite, `typecheck`, `build` grün.
- XAU Jan–Jun: DOB-Ereignisse = Raster-Basis (Anzahl, Schlüssel, `recognizedAt`, erster Sicht-Schluss), Abweichungen beziffert.
- v8b: 14 Trades bitgleich, WR vorher/nachher, Laufzeit vorher/nachher.

## Laufzeit

- Basis-Dump DOBs auf main: ~3 min; v8b vorher ~3 min; nach dem Umbau beides noch einmal ~3 min. Nacheinander, höchstens 1 Rechenjob.
- Läuft ein Messlauf über 8 min, abbrechen und melden.

Freigabe: 2026-12-16 Mainchat (Plan 8be8b63c; Chart nur Importpfade, Chart-Lesen der DOB-Ereignisse als eigener Brain-Task)

Freigabe: 2026-12-16 Mainchat (Nachtrag nach Review, Punkte 1–5; liveFrom-Filter nur in der Lib)

Freigabe: 2026-12-16 Mainchat (zweiter Nachtrag: alte Aufrufer filtern liveFrom vorerst selbst, Folgetask offen)
