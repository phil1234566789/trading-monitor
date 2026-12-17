# Plan · chart-pane-auf-kettenverlauf-umstellen · Pane liest dieselbe Kette wie der Lauf

Branch `claude/charming-aryabhata-3fa03e`, Basis `origin/main` (bec02d76). Brain-Task `chart-pane-auf-kettenverlauf-umstellen`.
Die Lib-Analyse (`src/chartTechnik/**`) bleibt unberührt, weil `dob-in-m5-analyse` parallel daran arbeitet.

Freigabe: 2026-12-16 Mainchat — Plan c1821c85 ok; (1) fester Start auch für den Lauf ok (GBP/EUR ohne TS3-Lauf); (2) dobStructure2Chain behält PANE_LOAD, Folge-Task anlegen. Auflage: Ladezeit im Browser kalt und beim Wechsel auf den nächsten Stand, live und Replay 13.12.; Öffnen > ~2 s mehr oder Replay-Schritt > ~300 ms → mit Zahlen melden, kein eigenes Begrenzungsfenster.
Freigabe Nachtrag: 2026-12-16 Mainchat — Pane lädt bis jetzt, baut den Verlauf einmal, liest je Stand zu(Stand); Test „kein Blick nach vorn“ Pflicht und bleibt im Repo.
Freigabe: 2026-12-17 Mainchat — (a): der Worker schickt nur, was das Pane braucht, und baut die Pane-Daten selbst; live öffnete das Pane +3 s langsamer (Übergabe der ganzen zu-Sicht).

## Wortlaut → Verständnis → Ergänzung

| Wortlaut | Was gebaut wird | Was ich ergänze |
|---|---|---|
| „Das Pane liest dieselbe Kette wie der Lauf (`kettenVerlauf(...).zu(asOf)`, live und im Replay)“ | Neu `src/strukturKette.js` mit `strukturKette({ symbol, candles, sessions })` = `kettenVerlauf({ instrument, candles ab Kettenstart, sessions, offset: berlinOffsetMinutes, internEbenen: ['4H','1H','M5'] })`. `tradeSetup3Suche().kette` und das Pane rufen beide diese eine Funktion auf. | Das Pane bekommt damit auch den internen 4H-Zickzack, den der Lauf schon hat. Session-Offset im Pane ist dann Berlin statt Browser-Ortszeit; bei Philip ist das dieselbe Zeit. |
| „mit der ganzen Historie“ | Kettenstart je Ebene = die Tage, ab denen der Lauf heute lädt (`scripts/tradeSetup3Candles.mjs` VORLAUF): 4h/1h 01.03.2025, 15m 10.12.2025, 5m 01.10.2025 (Berlin). Die Daten wandern als `KETTEN_VON` nach `src/strukturKette.js`, das Skript importiert sie. `strukturKette` schneidet die Kerzen auf `time ≥ Start`. Lauf und Pane haben so denselben Kerzenanfang. | Bei XAU beginnt das Archiv erst am 02.01.2026, der Schnitt greift also nicht: Lauf und DOB-Zahlen bleiben gleich. Bei GBP/EUR lud der Lauf bisher je nach Cache-Datum unscharf früher. Ab jetzt gilt derselbe feste Start wie im Pane. |
| „PANE_LOAD als zweiter Weg fällt weg, wo er nur noch die Kette begrenzt“ | `usePriceChartStructure2.js` nutzt `PANE_LOAD`/`analyzeChain` nicht mehr. Die Kerzen kommen aus `src/strukturKetteLaden.js`: einmal je Symbol das Archiv von `KETTEN_VON` bis Stand, monatsweise parallel gelesen. Dazu der Live-Rest über `fetchInitialCandles` (wie heute). Beides wird im Speicher gehalten. **Nachtrag (nach Freigabe, Auflage 300 ms):** Geladen wird bis jetzt, auch im Replay. Darauf baut das Pane den Verlauf einmal, wie der Lauf (`strukturKette(alle Kerzen)`), und liest je Stand nur `zu(Stand)`. Ein Replay-Schritt kostet so keinen Neuaufbau (vorher ~440 ms je Schritt auf XAU 13.12.). Neu gebaut wird nur, wenn live eine neue Kerze dazukommt, dann wird nur der Rest nachgeladen. | `dobStructure2Chain` (Watcher, alte Läufe) behält PANE_LOAD. Das wäre ein eigener Umbau am Edge-Watcher (Folge-Task, Meldung an den Mainchat). Keine IndexedDB für diese Kerzen, erst messen: Ein Seiten-Reload lädt sie neu. |
| (Review b5697b4b) | Ändern sich die Sessions (Sync aus der DB, Sessions-Modal), wird die Kette neu gebaut (Vergleich der Sessions je Abruf). Ein Replay-Klick während des Erstladens teilt den laufenden Abruf. Ein fehlgeschlagener Archiv-Monatsblock bricht das Laden ab (Pane bleibt beim letzten Stand, nächster Refresh versucht neu) statt still eine Lücke zu rechnen. | Live-Rest = die letzten 500 Kerzen über `fetchInitialCandles`. Hinkt das Archiv weiter hinterher, bleibt eine Lücke (`ponytail:`-Kommentar). Heute ist das Archiv minutenaktuell. |
| (Mainchat 2026-12-16) „Kein eigener Kerzenabruf neben `candleCache.js` … erweitere ihn dort“ | Neu `fetchCandleRangeCached(fetchRange, symbol, bar, fromSec, toSec)` in `candleCache.js`: liest den IndexedDB-Eintrag, holt nur die Stücke von [fromSec, toSec], die die vorhandene `coverage` nicht deckt (über den Bereichsabruf Archiv + Live-Rest), merged und schreibt zurück. Der Lader nutzt nur noch diesen Weg. Ein Reload holt so nur den Rest seit dem letzten Stand. | Coverage eines Bereichsabrufs beginnt am angefragten Start, nicht an der ersten Kerze. Beginnt das Archiv später (XAU), ist der Zeitraum davor nachweislich leer und wird nicht bei jedem Reload neu gefragt. Coverage endet an der letzten geschlossenen Kerze; die offene wird beim nächsten Stand neu geholt. Kein DB_VERSION-Bump: Alte Einträge bleiben gültig. |
| (Mainchat 2026-12-16) „Läuft der [Neuaufbau] im Hauptthread? … schreib die Kette fort … oder rechne im Worker“ | Ja, gemessen: Bau XAU mit Sessions 725 ms + `zu` 128 ms synchron. **Gewählt: Worker** (`src/strukturKette.worker.js`). Er hält Lader und Verlauf und schickt je Stand die `zu`-Sicht per postMessage. Das Pane rechnet darauf unverändert weiter. | Fortschreiben hieße `kettenVerlauf` in der Lib zu ändern, wo die DOB-Session parallel arbeitet. Der Worker braucht keine Lib-Änderung. Die Sicht ist klonbar: keine Funktionen, XAU 4,7 MB, Serialisieren 14 ms. Das Pane-Ergebnis allein wären 0,2 MB, aber dann müsste die ganze Pane-Logik in den Worker. |
| (Review fa1d1d4b) | Pane-Ladeschlüssel enthält die Sessions; der Sessions-Watcher in `PriceChart.vue` ruft auch das Pane auf (Test `usePriceChartStructure2Sessions`). `fetchCandleRangeCached` trägt Coverage nur ein, soweit der Abruf sie belegt (`safeCompleteUpTo`, `hasLargeCandleGap`), sonst bliebe bei stehendem Archiv eine Lücke als gedeckt in IndexedDB. `fetchCandlesCached` löscht die Coverage, wenn es live den alten Teil verwirft. Klon-Gleichheit der Sicht (postMessage) im Pane-Test. | Chart und Pane-Worker schreiben ohne Sperre in denselben Cache-Eintrag. Jeder schreibt Kerzen und Coverage zusammen, der letzte gewinnt. Das bleibt konsistent und kostet höchstens einen erneuten Abruf. |
| „Chart soll natürlich den neuesten shit bekommen“ | Live: Stand = nächste M5-Grenze wie heute. Jede neue M5-Kerze lädt den Rest nach und rechnet die Kette neu. | – |
| „Ladezeit vorher/nachher messen; spürbar langsamer → melden, nicht still begrenzen“ | Messung im Browser (Dev-Server): Zeit von `load()`-Start bis Kette fertig, für XAU und GBP, Erstladen und Folge-Stand, vorher auf bec02d76 und nachher. Gemessen wird mit lokaler Instrumentierung, die nicht committet wird. | Ist das Erstladen spürbar langsamer (> ~1 s mehr), melde ich es mit Zahlen und begrenze nichts still. |
| „Pinnen/TSC-Auswahl der Analyse-Objekte funktioniert weiter“ | `pinSources`/`renderH4Analyse` unverändert, sie bekommen nur die neue Kette. | Im Browser ein Analyse-Objekt anklicken bzw. die Pin-Liste prüfen. |
| (Mainchat 17.12., Ladezeit) | `src/strukturPaneSicht.js`: der Worker rechnet die Sicht des Panes (strukturAnalyse, strukturBos, internBos, internRanges je Ebene, m5Suchrichtung, buildPaneRows ab der ersten Chartkerze, Pivots + sec je Ebene für analysePivots/chartPivots) mit dem genauen asOf des Refreshs, ~0,5 MB statt der ganzen zu-Sicht. Der Lader merkt sich zu(toSec); der Worker rechnet nur für die neueste Anfrage. | Gerundetes asOf geht nicht: Pin-Schlüssel und Range-Enden tragen asOf. Test: Sicht nach structuredClone = die Lib-Aufrufe auf der Lauf-Kette mit asOf mitten in der Kerze. |

## Wiederverwendet

- `kettenVerlauf`, `kettenKerzen` (`src/chartTechnik/structure2/kettenVerlauf.js`), unverändert. `candlesKnownAt` (chartTechnik) für den kausalen Schnitt.
- `fetchInitialCandles` (`src/forexCandles.js`) für den Live-Rest, `fetchArchivedPage`-Logik (ebenda, paginiert und PostgREST-Cap-fest) für das Archiv. `mergeCandles` (`src/candleCache.js`).
- `berlinOffsetMinutes`, `berlinDayRangeUtcMs` (`src/berlinTime.js`), `sessions` (`src/sessions.js`).
- `strukturAnalyse`, `strukturBos`, `internBos`, `internRanges`, `buildPaneRows`, `chartPivots`, `m5Suchrichtung` und alle Renderer im Pane: unverändert, nur andere Kette.

## Neu gebaut

- `src/strukturKette.js`: `KETTEN_VON`, `strukturKette`. Die Kette mit Lauf-Optionen gibt es bisher nur inline in `tradeSetup3Suche`. Herausgezogen, damit Pane und Lauf denselben Aufruf haben.
- `src/strukturKetteLaden.js` (Frontend): Kerzen ab Kettenstart laden und halten. Bisher lädt nur `fetchCandlesCached` mit fester Anzahl. Das passt nicht: Bei XAU ist das Archiv kürzer als jede Anzahl ab Start, der Cache träfe nie und jeder Replay-Schritt lüde ~90k Kerzen neu.
- In `src/forexCandles.js` ein exportiertes `fetchArchivedRange(symbol, bar, fromSec, toSec)`. Es baut auf der vorhandenen Seitenlogik auf, mit `gte`/`lte`, monatsweise parallel.
- Test `test/strukturKettePane.test.js`.

## Handbuch-Regeln

- Keine Fachregel ändert sich. Die Kette rechnet die Lib wie bisher; die Regelsuche („Struktur 2.0 Kette Chart Pane“) ergab nichts Einschlägiges.
- CLAUDE.md „Zwei Laufzeiten, eine Erkennung“ und „Jeder Fachbegriff hat einen Wert“: genau das wird hier für den Kerzenanfang der Kette hergestellt.

## Abnahme

- Positiv (kein Blick nach vorn, zum Nachtrag): Lader mit Kerzen bis Fixture-Ende, Replay-Stände davor. Die Pane-Zeichnung (`buildPaneRows`, `chartPivots`, `strukturBos`, `internBos`) ist gleich der aus einem Verlauf nur über die bis T geschlossenen Kerzen.
- Positiv (Gleichheitstest, vor dem Code geschrieben): Fixture `test/fixtures/top-down-wurzel/xau-2026-05-12`, `forexCandles` gemockt. Das Pane bekommt über `strukturKetteLaden` für mehrere Replay-Stände T (inkl. einem früheren Stand nach einem späteren und einem Folge-Stand mit Nachladen) dieselbe Kette wie `tradeSetup3Suche({…}).kette(T)`. Verglichen werden `strukturAnalyse` 4H/1H/M5 (Trend, LS, Targets, POI), `m5Suchrichtung`, Wurzeln, `internRanges`.
- Negativ: Eine Kette aus einem gekappten Fenster (wie heute M5 nur die letzten 300 Kerzen) weicht im selben Test von der Lauf-Kette ab. Das zeigt, dass der Vergleich Fensterunterschiede sieht.
- Unverändert grün: `test/kettenVerlauf.test.js`, `test/dobStructure2Features.test.js`, `test/chartTechnikSnapshot.test.js`, Guards. Volle Suite + typecheck + build einmal vor dem Push.
- Browser: Replay Gold 03.03.2026 10:05 Berlin (`replay=1772528700`). Die Pane-Objekte H4/H1/M5 (Trend, LS, Targets) im Seitenkontext serialisiert müssen gleich der Lauf-Kette sein, die Node an diesem Stand aus dem Lauf-Cache `.debug/dob-setup` baut. Dazu ein Screenshot. Pin-Liste der Analyse-Objekte gefüllt.
- Ladezeit vorher/nachher wie oben, Zahlen in der Fertig-Meldung.

## Laufzeit

entfällt (kein Lauf). Tests ~1 min, volle Suite einmal.
