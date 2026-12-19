# Plan · Sprung aus der DOB-Statistik ohne DOB-Indikator

Branch `claude/nice-snyder-00eb5f`, Basis `origin/main` (73b09fb7).

Freigabe: 2026-12-19 Mainchat (im Auftrag erteilt; Variante B nach dem Review-Befund per Nachricht freigegeben)

## Wortlaut → Verständnis → Ergänzung

| Philip (wörtlich) | Was gebaut wird | Was ich ergänze |
|---|---|---|
| „da wir jetzt DOBs in der Analyse indikator drin haben / muss das chart detail beim absprung von der statistik seite nicht mehr die DOBs anhaben. ich muss das jedesmal ausmachen. bitte gleich default false.“ | Der Sprung aus der Statistik schaltet den DOB-Indikator nicht mehr ein. Entschieden wird nach dem Ergebnis: Gibt es zu `?dob=` eine Zeile in `dob_trade_setups`, ist der Trade sichtbar und der Schalter bleibt unberührt. | Der Schalter bleibt, wie Philip ihn zuletzt hatte (localStorage, Standard false). Ohne Zeile (DOB-Watcher-Panel, Telegram-Link) oder bei einem Ladefehler geht der Indikator an wie bisher, sonst wäre nichts markiert. Ein überholter Sprung schaltet nichts. Hingenommen (Mainchat, 2026-12-19): Nach einem Sprung ohne Zeile oder einem Ladefehler bleibt der Schalter gespeichert an, der nächste Statistik-Sprung zeigt die DOBs dann, bis Philip ihn ausschaltet; kein zweiter, flüchtiger Zustand. |

## Wiederverwendet

- `useDobChartRoute` (`src/composables/useDobChartRoute.js`), `useLocalStorageRef('showDoubleOrderBlocks',false)` (`src/views/Chart.vue`): beide bleiben, das Einschalten rückt hinter das Laden der Zeile.
- Testaufbau wie `test/useChartLinkRoute.test.js`.

## Neu gebaut

- Nichts außer dem Test `test/useDobChartRoute.test.js`. Kommentare in `useDobChartRoute.js` und `dobTradeStatistics.js` angepasst.
- Befund: Position, R-Skala und POI-Bild (`renderDobTradeOverlay`) sowie die DOB Setup Checklist (`useDobTradePair`) lesen den Schalter nicht.

## Handbuch-Regeln

Keine Fachregel berührt, reine Anzeige.

## Abnahme

- Positiv: Mit Zeile lädt der Sprung den Trade, setzt Instrument und Replay und lässt `showDoubleOrderBlocks` stehen (aus und an).
- Negativ: Ohne Zeile und bei Ladefehler geht der Schalter an; ein überholter Sprung ohne Zeile schaltet nichts ein.
- Browser: „Im Chart“ auf der DOB-Statistik-Seite (Schalter aus und an) und ein Sprung mit einer ID ohne Zeile.

## Laufzeit

entfällt
