# Plan · Sprung aus der DOB-Statistik ohne DOB-Indikator

Branch `claude/nice-snyder-00eb5f`, Basis `origin/main` (73b09fb7).

Freigabe: 2026-12-19 Mainchat (im Auftrag für genau diesen Umfang erteilt)

## Wortlaut → Verständnis → Ergänzung

| Philip (wörtlich) | Was gebaut wird | Was ich ergänze |
|---|---|---|
| „da wir jetzt DOBs in der Analyse indikator drin haben / muss das chart detail beim absprung von der statistik seite nicht mehr die DOBs anhaben. ich muss das jedesmal ausmachen. bitte gleich default false.“ | Der Sprung `?dob=` schaltet den DOB-Indikator nicht mehr ein. | Der Schalter bleibt, wie Philip ihn zuletzt hatte (localStorage, Standard false). Der Telegram-Link nutzt denselben Weg und verhält sich gleich. |

## Wiederverwendet

- `useDobChartRoute` (`src/composables/useDobChartRoute.js`), `useLocalStorageRef('showDoubleOrderBlocks',false)` (`src/views/Chart.vue`): beide bleiben, nur die Kopplung entfällt.
- Testaufbau wie `test/useChartLinkRoute.test.js`.

## Neu gebaut

- Nichts außer dem Test `test/useDobChartRoute.test.js`. Entfernt: die Zuweisung und der Parameter `showDoubleOrderBlocks`; Kommentare in `useDobChartRoute.js` und `dobTradeStatistics.js` angepasst.
- Befund: Position, R-Skala und POI-Bild (`renderDobTradeOverlay`) sowie die DOB Setup Checklist (`useDobTradePair`) lesen den Schalter nicht.
- Befund für den Mainchat: Das DOB-Watcher-Panel (`openDobWatcherChart`) und der Telegram-Link nutzen denselben Weg. Ihre ID ist keine Lauf-Zeile, also erscheint dort kein Trade; das DOB-Paar kam bisher nur vom eingeschalteten Indikator. Jetzt zeigt es die M5 Analyse (DOBs im Trend) oder der von Hand eingeschaltete Indikator.

## Handbuch-Regeln

Keine Fachregel berührt, reine Anzeige.

## Abnahme

- Positiv: Der Sprung lädt den Trade und setzt Instrument und Replay.
- Negativ: `showDoubleOrderBlocks` bleibt dabei unverändert, aus bleibt aus und an bleibt an.
- Browser: beide Fälle über „Im Chart“ auf der DOB-Statistik-Seite.

## Laufzeit

entfällt
