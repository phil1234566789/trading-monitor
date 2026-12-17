# R-Skala im DOB-Detail an die letzte Kerze

## Wortlaut → Verständnis → Ergänzung

| Wortlaut | Bau | Ergänzung |
|---|---|---|
| „diese skala bitte nach rechts schieben und zwar da, wo die aktuelle candles aufhören“ | In `renderDobTrade` (`src/dobTradeRendering.js`) bekommt die `ScalePrimitive` als `startTime` die Zeit der letzten Kerze aus dem übergebenen, schon auf den Replay-Stand geschnittenen `candles`-Array (`clipReplay(allCandles)` in `PriceChart.vue`) statt `row.entry_time`. | Replay: letzte Replay-Kerze; Live: neueste Kerze. Kein neuer Zeitstand, nur `candles.at(-1).time`, das `renderDobTrade` schon für offene Trades nutzt. |
| „ich möchte es da hin verschieben, wo platz ist“ | Die Skala zeigt dort mit Strichen nach links (`side:-1`), die Labels (3R/6R/10R, TP-, SL-Text) stehen rechts der Achse im freien Bereich. | Mit `side:1` lägen die langen Labels wie „TP 2,00R · 4.700,54“ links über den letzten Kerzen; das wäre wieder unübersichtlich. Die Striche (28 px) reichen höchstens über die letzten zwei, drei Kerzen. |
| Mainchat: „Labels TP 2,00R und SL dürfen sich rechts nicht mit der Preisachse überlappen“ | Der Sprung beim Öffnen (`renderDobTradeOverlay` in `PriceChart.vue`) rahmt bis zur letzten Kerze statt bis zum Exit. `computeJumpViewport` lässt dann ohnehin `minBarsPastSpan` = 15 Kerzen Luft hinter dem Rahmen, dort stehen die Labels. | Browser-Check zeigte: Rahmen bis Exit lässt die letzte Kerze direkt an der Preisachse, die Labels wurden abgeschnitten. Die Replay-Zeit der Statistik-Links ist Exit + `DOB_CHART_AFTER_EXIT_SECONDS`, der Rahmen wird also nur moderat breiter. |
| Preise der Stufen bleiben | `entryRiskSpec`/`entryRiskScale` unverändert. | — |
| Entry/SL/WIN-Marker bleiben | `addDobPosition` unverändert. | SL-/TP-Linien vom Entry bis Exit bleiben ebenfalls. |
| Diagonale Linie | Bleibt, wie sie ist. | Die gestrichelte Diagonale im Screenshot gehört nicht zur R-Skala (der Renderer `scaleRendering.js` zeichnet nur senkrechte Achse + waagrechte Striche); sie ist die Struktur-Zickzacklinie des Charts. Wird im Browser-Check bestätigt. |
| Lauf-Positionen im Hauptchart / Trade-Setup-Skalen | Nicht berührt. | Wunsch betrifft nur den Detail-Chart aus der Statistik. |
| (Review-Befund) zweiter Aufrufer `DobEntryM1Section.vue` | Neue Position ist Option `{scaleAtLastCandle:true}` von `renderDobTrade`, nur `PriceChart.vue` setzt sie. Ohne Option bleibt die Skala am Entry. | Der Chart-Debugger rahmt bis kurz nach Exit; dort läge die Skala sonst außerhalb oder an der Preisachse. |

## Wiederverwendet

- `renderDobTrade`, `src/dobTradeRendering.js` (bekommt `candles` bereits replay-geschnitten).
- `ScalePrimitive`/`drawScale`, `src/scaleRendering.js` (unterstützt `side` schon für die Pip-Leiter).
- `entryRiskSpec`, `entryRiskScale`, `src/chartTechnik/dob/entryRisk.js` (unverändert).
- `clipReplay`, `src/components/PriceChart.vue` (Replay-/Live-Stand).
- `jumpToTimeRange`/`computeJumpViewport` (`src/priceChartJumpToTime.js`), Luft hinter dem Rahmen über `minBarsPastSpan`.

## Neu gebaut

Nichts Neues; zwei Werte im Aufruf (`startTime`, `side`).

## Handbuch-Regeln

Keine; reine Darstellung, keine Fachregel berührt.

## Abnahme

Vitest in `test/dobTradeRenderingLqSweep.test.js` (bzw. eigene kleine Datei):
- Positiv: Skala-Primitive hat `startTime` = letzte Kerze und `side` = -1.
- Negativ: `startTime` ist nicht `entry_time`; Stufenpreise (`levels`) gleich wie vorher.
Browser-Check mit Screenshot am Beispiel-Link (XAUUSD 5m, Replay bis 07.05. 11:25 Berlin).

## Laufzeit

entfällt
