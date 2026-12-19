# Plan: Jahresläufe v15 (LQ-Sweep) für alle vier Assets, HTF-OB als Gegenprobe

Branch `claude/jahreslauf-v10-v15`, Basis `origin/main` 99cdd9ae.

## Wortlaut → Verständnis → Ergänzung

| Wortlaut | Was gebaut wird | Was ich ergänze |
|---|---|---|
| Philip, 19.12.2026: „Ich sehe die "fixes" der losses die ich vorhkn kommentiert hab sind done?“ | Der Lauf rechnet mit dem Regelstand von 99cdd9ae; die sechs kommentierten Gold-Losses werden einzeln berichtet | Gegner-LS als Sperre und interne LQ-Sweeps sind nicht enthalten |
| „Dann lauf für alle assets nochmal bitte“ | LQ-Sweep v15 für XAUUSD, GBPUSD, EURUSD, US500, 01.01. bis 18.12.2026; HTF-OB wird nur trocken nachgerechnet (Auflage der Freigabe) | Dieselben Kerzen und dasselbe Datenende wie v9/v14, damit jeder Unterschied von den Regeln kommt |
| „ging ja recht fix“ | Trockenläufe parallel zu Review und CI | Zwei eigene Jobs, solange die zwei fremden laufen, danach höchstens vier |

Erwartung aus dem Code: Die Trades des HTF-OB ändern sich nicht. `tradeSetup3.js` liest keine M5-LS, und 9190ff61 ändert nur `tradeSetup3LqSweep.js`.
Es ändern sich nur Merkmale (`str2_m5`, `str2_ctx.m5_topdown`). Die Gegenprobe rechnet `dob-setup-…-v9` trocken auf dem neuen Code und vergleicht Trades, Entry, SL und Ergebnis mit v9.
Sind sie in allen vier Assets gleich, gibt es kein v10; bei jedem Unterschied kommt v10 als eigener Commit. Beim LQ-Sweep ändern sich Trades: Trades fallen weg (Bruch der M5-Struktur auch bei 1H Inducement),
neue kommen dazu (M5-LS überlebt einen Schluss jenseits des Levels). Stimmt das nicht, steht es als Befund im Bericht.

## Wiederverwendet

- `scripts/dobTradeSetupsFill.mjs`: `RUNS`, `runId`, `lqRunId`, `STRUKTUR_CHECK`, Mustertrade-Prüfung (`missingDobModelTrades`)
- `analysis/ts3-jahressuche/ts3Suche.mjs --out ts3-v9` (Gegenprobe, nur lokal)
- `replace_dob_trade_setups`. Dropdown und Statistik lesen `dob_trade_setup_runs` (höchster `sort` zuerst), dort ist kein Code nötig

## Neu gebaut

- Ein Eintrag in `RUNS` mit seinem Text: v15 (`sort` 28), Konfig wie v14.
- Der Text von v15 baut auf v13 plus `STRUKTUR_CHECK` auf, nicht auf v14: v14 nennt noch „trägt ein 1H Inducement den Trade, gilt die HL-Sperre nicht“.
- Sonst keine Zeile im Skript, wegen der parallelen Arbeit am Feld für den Entry-OB.

## Handbuch-Regeln

Keine geändert. Berührt: `dob-setup.md` (beide Setups), `03-htf-bias.md` (M5-LS). Der Code dazu liegt schon auf main.

## Abnahme

- Positiv (`test/dobRunV15.test.js`, vor dem Code): v15 hat eigene Version und Sortierung; der Text nennt die neuen Regeln.
- Negativ: Der Text von v15 enthält die alte Inducement-Ausnahme nicht und erbt nicht von v14; der Eintrag v14 steht unverändert da.
- Vor dem Schreiben: alle zehn Mustertrades aus dem Auftrag stehen in den Trockenläufen, die sieben LQ-Sweep vor dem Schreiben, die drei HTF-OB in der Gegenprobe. Fehlt einer, wird nichts geschrieben.
- Nach dem Schreiben per SQL: Zeilen je Lauf gleich dem Trockenlauf; v9/v14 aller Assets unverändert (Prüfsumme über alle Zeilen, Stand davor liegt vor).
- Veröffentlichte Seite: v15 bei allen vier Assets wählbar.

## Laufzeit

Je Lauf rund 6 min (gemessen an US500). Trocken mit zwei bis vier Jobs: 15 bis 30 min. Das Schreiben rechnet LQ-Sweep neu: weitere 10 bis 20 min.
Über 30 min je Lauf: abbrechen und melden.

Freigabe: 19.12.2026 Mainchat (local_b26bc463-d306-41b8-ba47-9bf6967c35e5, Nachricht zu 6a85b65b), mit der Auflage: v15 zuerst, HTF-OB nur als Gegenprobe
