# Plan: M5 Analyse zeigt DOBs, Chart liest DOB-Ereignisse aus kettenVerlauf

Task: `chart-liest-dob-ereignisse-aus-kettenverlauf` · Branch `claude/happy-goldstine-888515`

Freigabe: 2026-12-17 Mainchat — Auflagen: (1) live den DOB-Verlauf fortschreiben, nur neue M5-Schlüsse rechnen; kostet eine neue M5 live trotzdem > 1 s im Worker, Zahl vor dem Push melden. (2) Weicht beim Vergleich alt/neu für XAU ein DOB in der Mitte des Fensters ab: Stopp, erst melden.
Freigabe Nachtrag: 2026-12-17 Mainchat — (1) die 8 Gold-Paare mit a „ungültig“/b „wartet“ bleiben wie die Lib sie liefert (Chart = Lauf = Watcher), im Bericht nennen. (2) Option (b): Worker antwortet erst mit der Pane-Sicht, dann mit den DOBs; Messlatte = Analyse nicht langsamer als heute ohne DOBs. DOB-Schalter aus → kein M1, keine DOB-Erkennung.

## Wortlaut → Verständnis → Ergänzung

| Wortlaut | Bau | Ergänzung |
|---|---|---|
| „Im Menü „M5 Analyse“ fehlt ein Eintrag für DOBs“ | Neuer Schalter „DOBs“ in den Unter-Toggles der M5 Analyse (`Chart.vue`, `STRUKTUR_ANALYSEN`), localStorage `showM5Dobs`, Default aus. | Wirkt wie die anderen Unter-Toggles nur, wenn „M5 Analyse“ an ist. |
| „aus demselben kettenVerlauf (dobEreignisse bzw. dob(asOf)), im Replay kausal nach erkanntBei“ | Der Ketten-Worker (`strukturKette.worker.js`) liest die DOBs aus `kettenVerlauf(...).dobStand(asOf)`: alle DOB-Ereignisse mit `erkanntBei ≤ asOf`, je DOB der letzte Stand bis asOf. | Neue Lib-Methode `dobStand(bis)` neben `dobEreignisse` (siehe „Neu gebaut“): Das Paar aus `dobEreignisse` ist der Stand der ersten Sichtung; ohne den späteren Stand fehlen Loss-Farbe und „+d“-Label, die der Indikator zeigt. |
| „Dafür bekommt der Pane-Verlauf M1-Kerzen“ | `strukturKetteLaden.js` lädt `1m` über denselben IndexedDB-Cache (`fetchCandleRangeCached`), nur wenn DOBs angefragt sind. Fenster: ab Start der 2500. letzten M5 vor asOf (wie der Indikator, `TRADE_SETUP_M5_CANDLE_COUNT`) minus `DOB_LIVE_LOOKBACK_SEC`. | M1-Bereich: Ausschnittstart minus Vorlauf bis Stand + 3 Tage (live bis jetzt, mit jeder Live-Kerze weitergezogen). Neu geladen und die Kette neu gebaut (~5 s) wird, wenn der nötige Start (Ausschnittstart minus Vorlauf) mehr als einen Tag vor dem geladenen Start liegt oder der Stand hinter dem geladenen Ende liegt (keine Toleranz, im Replay Ende = Stand + 3 Tage); dann gilt der neue Bereich, der Start rückt dabei auch nach vorn. Bis zu einem Tag Rücksprung beginnt der Ausschnitt entsprechend später. Gezeigt werden DOBs mit `recognizedAt` ≥ Fensterstart, wie im Indikator-Ausschnitt. |
| „Zeichenweg des bestehenden DOB-Indikators wird wiederverwendet … kein neuer Renderer“ | Der „DOBs“-Schalter schaltet den bestehenden `useDoubleOrderBlockChart` ein (enabled = DOB-Indikator ODER M5-Analyse-DOBs). Zeichnen, Hover, Pin, TSC laufen damit unverändert über `renderDoubleOrderBlocks`/`collectDoubleOrderBlockPins`/`double_order_block`. | Beide Schalter zeigen dieselben Boxen, keine doppelte Zeichnung. |
| „Danach liest auch der bestehende DOB-Chart-Indikator aus diesem Verlauf statt detectDoubleOrderBlocks … nur umhängen“ | `useDoubleOrderBlockChart.load` holt die Paare aus der Ketten-Sicht (`usePriceChartStructure2` → `dobs`) statt `runDoubleOrderBlockWorker`. Die Kette lädt auch, wenn nur der DOB-Indikator an ist. | `useDobTradePair`, Journal-Entry-Finder, Chart-Debugger bleiben bei `detectDoubleOrderBlocks` (nicht im Auftrag). `doubleOrderBlockChartWorker.js` bleibt, solange `useDobTradePair` ihn nutzt. |
| „Für XAU … dieselben DOBs … Beispiel Gold Short 14.12., DOB 14:33“ | Abnahme im Browser: XAU 14.12. live + Replay 14:40 alt (Commit vor Umbau) gegen neu, Liste der Paar-IDs. | Kleine Abweichungen am Fensteranfang (Live-Fenster vs. 2500er-Fenster) werden beziffert gemeldet. |
| „Ladezeit … vorher und nachher für Gold, live und Replay“ | Messung im Browser-Pane (Worker-Antwortzeit, `beginActivity`), XAU live und Replay. | Erwartung: +~5 s beim ersten Aufbau (≈2500 M5-Schlüsse × ~2 ms, gemessen am Fixture 14.12.: 280 Schlüsse 0,56 s). Live baut der Verlauf je neue M5 neu → DOB-Teil ~5 s im Worker; ist das zu träge, melde ich es mit Zahl. |

## Nach Review c8534633

- M1 laufen live parallel zu den übrigen Ebenen mit (kein Extra-Roundtrip vor der Pane-Sicht); im Replay nur bis Stand + 3 Tage statt bis jetzt.
- Scheitert die DOB-Anfrage, steht der Fehler im DOB-Status, die Analyse bleibt stehen und der nächste Refresh fragt nur die DOBs neu an (Review 8f8fc10d).
- Kommentar `doubleOrderBlockData.js`: Journal-Entry c) und DOB-Checkliste bleiben bei `detectDoubleOrderBlocks` (Mainchat-Scope), der Chart liest `dobStand`; a/b-Routen nach Marktschluss können dort verschieden stehen.
- Bewusst so: M1-Wechsel und DOB-Schalter aus bauen die ganze Kette neu (Gold ~4–5 s) (DOB-Teil hängt an `kettenVerlauf`); live erscheinen DOB-Ereignisse am M5-Schluss (Lib-Definition), nicht mehr minütlich.

## Wiederverwendet

- `kettenVerlauf` (`src/chartTechnik/structure2/kettenVerlauf.js`), `dobVerlauf` (`src/chartTechnik/dob/dobVerlauf.js`), `dobGridInputAt`/`dobLiveWindowInput`/`DOB_LIVE_LOOKBACK_SEC` (`dob/dobLiveWindow.js`)
- `strukturKette` (`src/strukturKette.js`), `strukturKetteLader` (`src/strukturKetteLaden.js`), `strukturPaneSicht` (`src/strukturPaneSicht.js`), `createChartStructureWorker` (`src/chartStructureWorkerClient.js`)
- `fetchCandleRangeCached` (`src/candleCache.js`), `fetchArchivedRange`/`fetchInitialCandles` (`src/forexCandles.js`)
- `useDoubleOrderBlockChart` (`src/composables/useDoubleOrderBlockChart.js`), `renderDoubleOrderBlocks`/`doubleOrderBlockDetails`/`hitDoubleOrderBlock` (`src/doubleOrderBlockRendering.js`), `collectDoubleOrderBlockPins` + Registry-Typ `double_order_block` (`src/doubleOrderBlockPin.js`), `doubleOrderBlockDisplay` (Lib)
- `TRADE_SETUP_M5_CANDLE_COUNT` (`src/priceChartConstants.js`), `closedReplayEvaluationTime` (Aufruf in `PriceChart.vue`)

## Neu gebaut

- Lib `dobVerlauf`: `dobStand(bis)` – Ereignisse mit `erkanntBei ≤ bis`, je DOB das Paar der letzten Sichtung ≤ bis (Sichtungen je Schlüssel werden beim Durchlauf mitgeschrieben). Durchgereicht in `kettenVerlauf`. Gibt es nicht: `dob(asOf)` kennt nur die laufende Session, `dobEreignisse` nur die erste Sichtung.
- Lib `dobVerlauf`: Durchlauf beginnt beim ersten M5-Schluss nach der ersten M1 (vorher gibt es kein Live-Fenster mit M1, Ergebnis gleich; spart ~80k leere Erkennungen ab Kettenstart 01.10.2025).
- Lib `dobVerlauf` (Auflage 1): Option `vorher` (voriger DOB-Verlauf) übernimmt Ereignisse und Sichtungen bis zum Schluss, an dem die alten Kerzen vollständig waren (letzte M1/M5), und rechnet nur die Schlüsse danach. `kettenVerlauf` reicht sie als `dobVorher` durch; der Lader gibt sie nur bei gleichem Symbol, gleichen Sessions und gleichem M1-Start weiter.
- Ketten-Worker/Lader: optionaler M1-Abruf + `dobs` in der Pane-Sicht (nur bei Anfrage `dob: true`).
- `Chart.vue`: Unter-Toggle „DOBs“ (M5). `PriceChart.vue`: Verdrahtung Ketten-DOBs → `useDoubleOrderBlockChart`.

## Handbuch-Regeln

- Kein Blick in die Zukunft (`trading/chart-daten.md` › Wichtige Auswertungsregeln): Replay zeigt nur DOBs mit `erkanntBei ≤ asOf`, Paar-Stand ≤ asOf.
- DOB-Definition/Live-Fenster bleibt unverändert in der Lib (`dob/dobLiveWindow.js`, `trading/dob-setup.md`); keine Regel wird geändert.

## Abnahme

Tests vor dem Code (Fixture `test/fixtures/structure2/xauusd-2026-lq-dob-first.json`, 14.12.), neue Datei `test/dobStand.test.js`; `test/dobVerlauf.test.js` bleibt unverändert grün:
- Positiv: `dobStand(bis)` an jedem Schluss = für jedes Ereignis mit `erkanntBei ≤ bis` das Paar aus dem letzten `dob(at)` mit `at ≤ bis`, das es enthielt; Gold Short DOB 14:33 ist ab 14:35 drin.
- Negativ (kausal): `dobStand(14:30)` enthält den Short von 14:33 nicht; kein Paar mit `recognizedAt > bis`; ein früherer Abruf nach einem späteren liefert dasselbe wie ein frischer Verlauf.
- Lader-Test in eigener Datei `test/strukturKetteDob.test.js` (der bestehende `strukturKettePane.test.js` nutzt eine Fixture ohne M1): mit DOBs wird `1m` ab Fensterstart minus Vorlauf geladen, ohne nicht; im Replay nur bis Stand + 3 Tage; DOB aus lässt die M1 fallen.
- Bestehende Tests des alten Ladewegs (keine Fachregel-Specs, sie prüfen den abgelösten Mechanismus): `test/useDoubleOrderBlockChart.test.js` prüft Abruf `5m`/`1m` + `runDoubleOrderBlockWorker` im Indikator; wird auf die Ketten-Quelle umgeschrieben, die Absichten bleiben als Fälle erhalten (kein Blick in die Zukunft/Replay-Rücksprung leert, Paare bleiben bis zur nächsten Sicht stehen, eingefrorener Pin schlägt Live-Paar, Ausschalten löst die Boxen). `test/chartDebuggerIgnoredCandles.test.js` „Chart-Seite baut Worker-Eingabe über dieselbe Funktion“: `useDoubleOrderBlockChart.js` fällt aus der Liste (baut keine Eingabe mehr), `useJournalDobEntryFinder.js` bleibt. Session-Wechsel: die Kette markiert neu (bestehender Pfad in `strukturKetteLaden`), eigener Session-Watcher im Indikator entfällt.
- Browser: Schalter „DOBs“ in M5 Analyse an → Boxen für XAU, GBP, EUR; anpinnen; im TSC auswählbar. XAU 14.12. live + Replay: Paar-IDs alt = neu. Ladezeit vorher/nachher.

## Laufzeit

Kein Messlauf. Tests nur einzeln (`npx vitest run test/<datei>`), volle Suite erst nach Ende der Jahresläufe von m5-kein-trend-ab-anker bzw. über CI.
