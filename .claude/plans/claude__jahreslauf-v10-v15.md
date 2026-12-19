# Plan: Jahresläufe v10 (HTF-OB) und v15 (LQ-Sweep) für alle vier Assets

Branch `claude/jahreslauf-v10-v15`, Basis `origin/main` 99cdd9ae.

## Wortlaut → Verständnis → Ergänzung

| Wortlaut | Was gebaut wird | Was ich ergänze |
|---|---|---|
| Philip, 19.12.2026: „Ich sehe die "fixes" der losses die ich vorhkn kommentiert hab sind done?“ | Der Lauf rechnet mit dem Regelstand von 99cdd9ae; die sechs kommentierten Gold-Losses werden einzeln berichtet | Gegner-LS als Sperre und interne LQ-Sweeps sind nicht enthalten |
| „Dann lauf für alle assets nochmal bitte“ | Acht Läufe: HTF-OB v10 und LQ-Sweep v15, je XAUUSD, GBPUSD, EURUSD, US500, 01.01. bis 18.12.2026 | Dieselben Kerzen und dasselbe Datenende wie v9/v14, damit jeder Unterschied von den Regeln kommt |
| „ging ja recht fix“ | Trockenläufe parallel zu Review und CI | Zwei eigene Jobs, solange die zwei fremden laufen, danach höchstens vier |

Erwartung aus dem Code: Die Trades des HTF-OB ändern sich nicht. `tradeSetup3.js` liest keine M5-LS, und 9190ff61 ändert nur `tradeSetup3LqSweep.js`.
In v10 ändern sich dann nur Merkmale (`str2_m5`). Beim LQ-Sweep ändern sich Trades: Trades fallen weg (Bruch der M5-Struktur auch bei 1H Inducement),
neue kommen dazu (M5-LS überlebt einen Schluss jenseits des Levels). Stimmt das nicht, steht es als Befund im Bericht.

## Wiederverwendet

- `scripts/dobTradeSetupsFill.mjs`: `RUNS`, `runId`, `lqRunId`, `STRUKTUR_CHECK`, Mustertrade-Prüfung (`missingDobModelTrades`)
- `analysis/ts3-jahressuche/ts3Suche.mjs --out ts3-v10`
- `replace_dob_trade_setups`. Dropdown und Statistik lesen `dob_trade_setup_runs` (höchster `sort` zuerst), dort ist kein Code nötig

## Neu gebaut

- Zwei Einträge in `RUNS` mit ihren Texten: v10 (`sort` 10, `ts3Dir` `ts3-v10`) und v15 (`sort` 28). Konfig wie v9/v14.
- Der Text von v15 baut auf v13 plus `STRUKTUR_CHECK` auf, nicht auf v14: v14 nennt noch „trägt ein 1H Inducement den Trade, gilt die HL-Sperre nicht“.
- Sonst keine Zeile im Skript, wegen der parallelen Arbeit am Feld für den Entry-OB.

## Handbuch-Regeln

Keine geändert. Berührt: `dob-setup.md` (beide Setups), `03-htf-bias.md` (M5-LS). Der Code dazu liegt schon auf main.

## Abnahme

- Positiv (`test/dobRunsV10V15.test.js`, vor dem Code): v10 und v15 haben eigene Version, Sortierung und Rohdaten-Ordner; der Text nennt die neuen Regeln.
- Negativ: Der Text von v15 enthält die alte Inducement-Ausnahme nicht und erbt nicht von v14; die Einträge v9 und v14 stehen unverändert da.
- Vor dem Schreiben: alle zehn Mustertrades aus dem Auftrag stehen in den Trockenläufen. Fehlt einer, wird nichts geschrieben.
- Nach dem Schreiben per SQL: Zeilen je Lauf gleich dem Trockenlauf; v9/v14 aller Assets unverändert (Prüfsumme über alle Zeilen, Stand davor liegt vor).
- Veröffentlichte Seite: v10 und v15 bei allen vier Assets wählbar.

## Laufzeit

Je Lauf rund 6 min (gemessen an US500). Trocken mit zwei bis vier Jobs: 15 bis 30 min. Das Schreiben rechnet LQ-Sweep neu: weitere 10 bis 20 min.
Über 30 min je Lauf: abbrechen und melden.
