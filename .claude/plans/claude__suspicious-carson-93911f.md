# Plan: Trade-Setup 3.0 Jahresläufe HTF-OB und LQ-Sweep für XAU, GBP, EUR

Brain-Task `trade-setup-3-0-jahresl-ufe-htf-ob-und-lq-sweep-f-r-xau-gbp-eur`. Basis `origin/main` cf4685a5.

## Wortlaut → Verständnis → Ergänzung

| Wortlaut | Verständnis (Bauentscheidung) | Ergänzung (Annahmen, Defaults) |
|---|---|---|
| „Läufe für beide setups“ | HTF-OB = Konfig von `dob-setup-v4` (Trade-Setup 3.0, Route d, Jahressuche `analysis/ts3-jahressuche/ts3Suche.mjs`); LQ-Sweep = Konfig von `dob-lq-sweep-v8b` (vom DOB aus, `checkLqSweepDobSetup`). | Neue Lauf-Versionen statt Nachfüllen: HTF-OB `v5`, LQ-Sweep `v9`. v4/v8b bleiben eingefroren als Vergleich (Code hat sich seit ihrem Füllen geändert: `kettenVerlauf`, M15 raus, DOB als M5-Ereignis). |
| „für alle assets“ | Beide Versionen für XAUUSD, GBPUSD, EURUSD; Lauf-IDs nach bestehendem Muster `runId`: XAU `dob-setup-v5` / `dob-lq-sweep-v9`, sonst mit Instrument (`dob-setup-gbpusd-v5`, `dob-lq-sweep-gbpusd-v9`). | Die Suche (`tradeSetup3Suche`, `tradeSetup3LqSweep`) ist instrumentneutral (Pip/FVG aus `instrumentConfig`); keine Fachregel wird angefasst. |
| „fürs ganze Jahr“ | Ab 01.01.2026 bis zur letzten vollständigen Kerze (Datenende wie bisher `dataEnd` aus M1). v9 ohne `endDay`. | Kerzenprüfung per SQL erledigt: keine Lücke an Handelstagen; nur Sonntagsöffnungen, XAU Karfreitag 03.04. (Feiertag) und Wochenend-Artefakte. XAU hat in allen TFs erst Kerzen ab 02.01.2026 (kein Vorlauf), wie schon bei v4/v8b. |
| (Kontrolle laut Auftrag) | XAU v9 Jan–Jun muss dieselben 14 Trades wie v8b haben. | Abweichung wird mit Trades gemeldet, nicht still hingenommen. |

## Wiederverwendet

- `scripts/dobTradeSetupsFill.mjs`: `RUNS`, `runId`, Schreibweg `replace_dob_trade_setups`, Wächter `missingDobModelTrades` / `changedDobRunTrades`, `lqDobRows` (v8b-Raster).
- `src/tradeSetup3.js` `tradeSetup3Suche`, `tradeSetup3Trades`, `ts3HintererOb2`; `src/tradeSetup3LqSweep.js` `checkLqSweepDobSetup`.
- `analysis/ts3-jahressuche/ts3Suche.mjs` (Rohdateien `.debug/ts3/<SYM>-<von>-<bis>.json`) für HTF-OB; `scripts/tradeSetup3Candles.mjs`.
- UI: `src/views/DobStatistik.vue` liest `dob_trade_setup_runs` je Instrument, neue Läufe erscheinen ohne UI-Änderung.

## Neu gebaut

Nur Lauf-Definitionen in `scripts/dobTradeSetupsFill.mjs`:
- Die Objekte von v4 und v5–v8b werden unabhängig vom Instrument gebaut, aber wie bisher nur für XAU registriert (XAU-Läufe bleiben unverändert).
- `v5` (HTF-OB, Jahr) = v4-Objekt mit eigener Version/Label/Sort, für alle Instrumente.
- `v9` (LQ-Sweep, Jahr) = v8b-Objekt ohne `endDay`, für alle Instrumente.
- `lqDobRows`-Aufruf: ohne `endDay` kein Ende (statt `berlinDayRangeUtcMs(undefined)`).
- `ts3Dir` für v5: eigener Ordner `.debug/ts3-v5`, damit alte XAU-Rohdateien in `.debug/ts3` nie gemischt werden (Fill liest alle Dateien mit Präfix `<SYM>-`). `ts3Suche.mjs` bekommt dafür `--out <ordner>` (Default `ts3` wie bisher).

## Handbuch-Regeln

- `trading/dob-setup.md` › POI-Familien: zwei Familien mit eigenen Läufen; Änderungen an LQ-Sweep berühren HTF-OB nie → getrennte Lauf-IDs, keine geteilte Logik geändert.
- `trading/dob-setup.md` › Grundregel DOB-Setup = TS1.1 + DOB: unverändert, steckt in `checkLqSweepDobSetup`.
- HTF-OB-Regel „1,5 × H1-ATR, gemessen nur für XAU“: v4/v5 (Trade-Setup 3.0) nutzt sie nicht (1H-OB-Retest im internen M5-Schenkel), daher keine Forex-Übertragung nötig.
- Mustertrade-Wächter: fehlende Mustertrades werden gelistet. `--allow-missing-model` nur, wenn alle fehlenden Pins aus den deprecateten Läufen v0–v3 / LQ-Sweep vor Struktur 2.0 stammen; sonst Meldung an den Mainchat statt Schreiben.

## Abnahme

- Positiv: `--dry --run dob-lq-sweep-v9` XAU liefert für Jan–Jun genau die 14 Trades von v8b (Richtung, Entry-Zeit, Entry, SL, Ausgang gleich; Vergleich per SQL gegen `dob_trade_setups` run `dob-lq-sweep-v8b`).
- Negativ: `--run dob-lq-sweep-v8b --instrument GBPUSD` bricht weiter mit „Unbekannter Lauf“ ab (XAU-only-Läufe bleiben XAU-only); `--dry --run dob-lq-sweep-v8b` XAU liefert weiter 14 Trades bis Juni (endDay greift noch).
- Nach dem Füllen: 6 Zeilen in `dob_trade_setup_runs`, Trade-Zahl je Lauf per SQL = Konsolenausgabe; Läufe im Dropdown `/dob-statistik` je Instrument sichtbar.
- `npm run test` grün (keine Spec-Tests geändert).

## Laufzeit

- LQ-Sweep v9: v8b XAU Jan–Jun ~3 min → Jahr ~6–8 min je Asset.
- HTF-OB: `ts3Suche.mjs` je Asset zwei Hälften parallel, erwartet ~10–20 min je Asset; Fill danach ~5 min.
- Kerzen-Cache im Worktree neu (Supabase-Paging), ~2–5 min je Asset beim ersten Lauf.
- Höchstens 2 Jobs parallel. Läuft ein Job mehr als doppelt so lang wie erwartet: abbrechen und melden.

Freigabe: 2026-12-16 Mainchat (HTF-OB-Schwelle 1,5 × H1-ATR nur an XAU gemessen, gilt für GBP/EUR unverändert; fehlt ein Mustertrade aus v4/v8b: stopp und melden)
