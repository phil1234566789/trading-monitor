# DOB-Statistik: LS-POI im Chart bei TS3-LQ-Sweep-Läufen

Task: `dob-statistik-ls-poi-im-chart-zeigen-bei-lq-sweep-l-ufen-ts3` · Branch `claude/sharp-dirac-c38701`

## Wortlaut → Verständnis → Ergänzung

| Wortlaut (Philip) | Verständnis / Bau | Ergänzung |
|---|---|---|
| „bei HTF-OB Setups … wird der POI-OB gold markiert: PASST SO!“ | HTF-OB-Zweig in `renderDobTrade` bleibt unverändert. | Gegenprobe im Browser plus bestehender Test „HTF-OB bleibt beim goldenen POI“. |
| „bei LQ POI: dort sollte der LS-POI auch sichtbar sein“ | `ts11`-Zeilen zeichnen den LS-POI auch ohne `row.lsReaction`, sobald `features.poi_ls_price` da ist; `dobLsReactionLs` liest `features` schon zuerst. | Gilt damit auch für v3d-Zeilen ohne TS1.1-ID (gleiche Lücke). |
| „aktuell muss ich ihn immer sehr mühsam suchen“ | `dobTradeFrame` startet den Ausschnitt auch ohne `lsReaction` am LS-Pivot, damit Pivot und Sweep im Bild sind. | — |
| (Task) „Reaktions-OB nur, wenn die Daten ihn hergeben“ | Box nur mit `lsReaction`. v7/v8b/v9 haben `poi_matched_ob`/`poi_reaction_ob_start`/`poi_ls_reaction` durchgehend null (SQL geprüft) → keine Box. | Ohne Box fällt deren Label weg; LS-Linie (`LS <Preis>`) und Sweep-Marke (`Sweep <Zeit>`) tragen Preis und Zeit. |

## Wiederverwendet

- `addLsReactionPoi`, `dobLsReactionLevels`, `dobLsReactionLs` (`src/dobTradeRendering.js`)
- `LiquidityLinePrimitive` (`src/liquidity.js`), `OrderBlockPrimitive` (`src/orderBlocks.js`)
- Farben `tradeSetupShort`/`tradeSetupLong` (`src/chartColors.js`), `lineWidth` (`src/chartLineWidths.js`)

## Neu gebaut

Nichts Neues. Nur das Gate `if(row.lsReaction)` wird zu „lsReaction oder `features.poi_ls_price` vorhanden“ (in `renderDobTrade` und
`dobTradeFrame`), und `addLsReactionPoi` zeichnet die Box nur, wenn `lsReaction` da ist (heute crasht sie sonst an `ts.ob_top`).

## Handbuch-Regeln

- `trading/dob-setup.md` › POI-Familien: „Änderungen an der LQ-Sweep-Familie dürfen die HTF-OB-Familie nie berühren.“ → HTF-Zweig unberührt.
- `trading/dob-setup.md` › LS-Reaktion: POI = verantwortlicher Sweep (LS) → genau dieser (gespeichert in `features.poi_ls_*`) wird gezeichnet.

## Abnahme

Tests in `test/dobTradeRenderingLqSweep.test.js` (neu, vor dem Code):
- Positiv: TS3-Zeile ohne `lsReaction`, `poi_trade_setup_id:null`, `poi_match:'causal'`, `poi_ls_*` gesetzt → Linie `LS <Preis>` und `Sweep HH:MM`, keine OB-Box, kein goldener POI; `dobTradeFrame.from` = `poi_ls_pivot_time`.
- Negativ: gleiche Zeile ohne `poi_ls_price` → keine LS-Linie, kein Absturz.
- Bestehende Tests (HTF-OB golden, lsReaction-Box) bleiben unverändert grün.
Browser: je ein v9-Trade XAU/GBP/EUR + ein HTF-OB-Trade, Screenshot.

## Laufzeit

entfällt (kein Lauf, keine Messung).

Freigabe: 2026-12-17 Mainchat
