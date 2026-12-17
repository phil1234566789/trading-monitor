# Plan · m5-kein-alter-trend · M5 nach neuem 1H-Anker ohne eigenen Trend = kein Trend

Branch `claude/interesting-curran-f65724`, Basis `origin/main` (0cba4c14). Brain-Task
`struktur-2-0-m5-nach-neuem-h1-anker-ohne-eigenen-trend-kein-trend-statt-alter-trend-ber-ganze-historie`.

Freigabe: 2026-12-17 Mainchat — Plan ok, alle drei Punkte so. (1) nur der Zustand „noch kein eigener Trend“ blendet aus; (2) 1H-Kind-Folge hinnehmen, beziffern wie oft sich eine 1H-Phase ändert, 1–2 Beispiele mit Chart-Link; (3) --allow-missing-model nur für die 3 bekannten Gold-Shorts, sonst Stopp. Spec-Fall Gold 20.01.2026 06:00–06:30.
Freigabe Nachtrag: 2026-12-17 Mainchat — Jahresläufe nur XAU (HTF-OB v6 XAU, LQ-Sweep v10 XAU), GBP/EUR-Läufe entfallen (Philip: „da reicht doch ein asset. spart tokens“); 1H-Vergleich GBP/EUR bleibt im Bericht.
Freigabe Nachtrag 2: 2026-12-17 Mainchat — intern-Zickzack bleibt eigenständig (Entry-BOS laut dob-setup.md hängt daran): Der intern-Zickzack (`internRanges`/`internBos`, DOB-Kraftquelle) läuft durch dasselbe `imFenster`; `alt` wird dort an seinen eigenen Trends gemessen, er bleibt also eigenständig. Am Spec-Stand Gold 20.01.2026 06:15: M5 ohne Trend, intern weiter 21 Ranges/35 BOS (intern-Trend up seit 20.01. 01:25 Berlin). Lauf-Einträge v6/v10 kommen mit in diesen Push.

## Wortlaut → Verständnis → Ergänzung

| Wortlaut | Was gebaut wird | Was ich ergänze |
|---|---|---|
| Frage „Soll M5 nach einem neuen H1-Anker ‚noch kein Trend‘ zeigen, bis der erste eigene BOS kommt (a), oder den alten Trend weiterzeigen (b)?“ → Philip: „a“ | `leseAb` (`chain.js`) liest M5 immer ab dem Anker (der M5-Wurzel), nicht mehr ab dem Start des alten Trends. Hat M5 ab dem Anker noch keinen eigenen Trend (`eigenerTrend` falsch), blendet `imFenster` (`h4Analyse.js`) die M5-Phasen des alten Trends (`trendVon` vor dem Anker) und dessen BOS aus. Damit liefert die M5 Analyse `trend: null`, keine Ranges, keine Targets, kein POI; LS fallen ohne Range über `lqLevelGueltig` weg. | „Eigener BOS“ = der Trend, den `eigenerTrend` schon heute erkennt (`trendVon` ≥ Anker, also CHoCH + BOS nach dem Anker). Sobald er bekannt ist, gilt die Ansicht wie heute (Phasen ab dem Anker, auch die alten bis zum neuen Trendstart). Die Regel steht als Liste `WURZEL_OHNE_ALTTREND = ['M5']` in `chain.js` neben `SCHENKEL_EBENEN`; `leseAb` und `imFenster` lesen sie, kein Aufrufer filtert. |
| „Der Fallback `kette(null)` über die ganze Historie entfällt für diesen Fall.“ | `analyzeChain` (Zeile 161 f.) rechnet M5 nicht mehr über alle Kerzen neu; `kettenVerlauf.zu` ruft `kette(null)` nur noch ohne 1H-Wurzel. | Folge, die ich messe und melde: 1H liest M5 als Kind-Ebene (Korrektur/Hysterese in `phaseAt`). In diesem Fall sieht 1H dann die ab Anker − 2 Tage gerechnete M5-Ebene statt der ganzen Historie, wie heute schon im Normalfall. 1H-Phasen können sich dadurch an einzelnen Ständen ändern. |
| „Ohne 1H-Wurzel (w5 == null) bleibt es vorerst wie es ist; im Bericht beziffern, wie oft das vorkommt.“ | Unverändert. | Zählung je M5-Schluss 2026, XAU/GBP/EUR, mit `strukturKette` (Skript im Scratchpad, nicht committet). |
| „1H nutzt dieselbe `leseAb`-Regel: NICHT ändern, im Bericht nennen, ob dort derselbe Fall auftritt.“ | 1H bleibt bei `leseAb` alt. | Tritt auf: Gold 10.06.2026 ab 23:00 Berlin, 4H-Anker 10.06. 19:00, 1H liest ab 29.05. 17:00 (Trend down). Jahreszählung je Asset im Bericht. |
| „Spec-Tests, die genau das alte Verhalten (b) prüfen, sind freigegeben: umstellen und namentlich nennen.“ | Rote Tests nach der Änderung einzeln prüfen: nur solche umstellen, die (b) prüfen; jeden im Bericht nennen. | Ein roter Test, der nicht (b) prüft, ist ein Befund an den Mainchat, kein Umstellen. |
| „Handbuch-Regel … ergänzen und auf dessen main pushen.“ | `trading/marktstruktur.md`, Absatz „Top-down — jede Zeitebene für sich“: ein Satz zur M5-Wurzel. Vorher Skill `handbuch-check`. | Push auf `trading` main ohne Rückfrage (Regel aus CLAUDE.md). |
| „Pane live öffnen Gold/GBP vorher/nachher; `tradeSetup3Suche`-Gleichheit Pane==Lauf bleibt.“ | Browser (Dev-Server, Built-in-Browser), lokale Zeitmessung im Worker (`load()`-Start bis Sicht), nicht committet; vorher auf 0cba4c14, nachher auf dem Branch. Gleichheit über `test/strukturKettePane.test.js` und `test/kettenVerlauf.test.js`. | Gleiche Messbedingungen wie die Abnahme vom 17.12. (warm, live). |
| „neue Jahresläufe für beide Familien, alle Assets (HTF-OB v6, LQ-Sweep v10)“ | `scripts/dobTradeSetupsFill.mjs`: `v6` = v5 mit `ts3Dir: 'ts3-v6'`, `dob-lq-sweep-v10` = v9 (Mustertrades v8b). Suche `ts3Suche.mjs --out ts3-v6` je Asset, dann Füllen. Vorher Zeile an den Mainchat, danach SQL-Zählung. | Fehlen bei HTF-OB v6 XAU wieder genau die 3 Gold-Shorts, die schon v5 fehlten (03.03. 19:14, 12.11. 06:08, 12.11. 06:41), schreibe ich mit `--allow-missing-model` wie bei v5; jeder andere fehlende Mustertrade: Stopp und Meldung. |

## Wiederverwendet

- `wurzel`, `eigenerTrend`, `leseAb`, `analyzeChain`, `WURZEL_VORLAUF_SEC` (`src/chartTechnik/structure2/chain.js`)
- `kettenVerlauf.zu` / `kette` (`src/chartTechnik/structure2/kettenVerlauf.js`), `strukturKette` (`src/strukturKette.js`)
- `imFenster`, `strukturAnalyse`, `trendRanges`/`swingRanges` (`src/chartTechnik/structure2/h4Analyse.js`)
- `lqLevelGueltig` (keine Range → kein LS) unverändert
- Fixture `test/fixtures/top-down-wurzel/xau-2026-01-21.json` (Fall M5) und `xau-2026-06-11.json` (Fall 1H)
- Lauf-Gerüst `RUNS`/`TS3` in `scripts/dobTradeSetupsFill.mjs`, `analysis/ts3-jahressuche/ts3Suche.mjs --out`, `.debug/konfigStats.mjs` (Konfig-Zahlen wie v5/v9)

## Neu gebaut

- `WURZEL_OHNE_ALTTREND` (eine Liste, eine Regel) und die Bedingung in `leseAb` und `imFenster`. Gibt es noch nicht: heute behält M5 den alten Trend.
- Lauf-Einträge v6 / v10 (Konfig-Kopien von v5 / v9).
- Spec-Test `test/m5OhneEigenenTrend.test.js`.

## Handbuch-Regeln

- `trading/marktstruktur.md` › „Top-down — jede Zeitebene für sich“ (Ergänzung, siehe oben).
- `trading/dob-setup.md` › POI-Familien: HTF-OB und LQ-Sweep teilen den Suchkern (`tradeSetup3Suche`); die Änderung ist eine Struktur-2.0-Regel und trifft beide Familien gewollt, deshalb beide Läufe neu.

## Abnahme

Tests vor dem Code (`test/m5OhneEigenenTrend.test.js`):
- Positiv: Gold 20.01.2026 06:15 Berlin (1H-Anker der M5-Wurzel 16.01. 16:30): `levels.M5.wurzel` = 16.01. 16:30; M5 Analyse `trend` null, `targets` leer, `ranges` leer. Heute: Wurzel 15.01. 12:35, Trend down, 2 Targets.
- Positiv: 06:35 (erster eigener Trend ab dem Anker): M5 Trend up, Wurzel 16.01. 16:30 (wie heute).
- Positiv: `kettenVerlauf(...).zu(t)` liefert für 06:15 und 06:35 dieselbe M5-Wurzel und denselben Trend wie `analyzeChain(…, { stand: t })`.
- Negativ: 1H Gold 11.06.2026 00:00: `levels['1H'].wurzel` bleibt 29.05. 17:00 (alter 4H-Trend), 1H Trend down — 1H unverändert.
- Unverändert grün: `topDownWurzel`, `kettenVerlauf`, `strukturKettePane`, `tradeSetup3LqSweep*`, `m5*`, `dobStructure2Features`, `chartTechnikSnapshot`; volle Suite + typecheck einmal vor dem Push.
- Pane: Gold/GBP live vorher/nachher, Zahlen im Bericht; nachher nicht langsamer als vorher.

## Laufzeit

- Tests betroffen: ~3 min; volle Suite ~4 min.
- Jahresläufe (höchstens 2 Jobs parallel), nach v5/v9 geschätzt: HTF-OB-Suche GBP ~35 min, EUR ~21 min, XAU ~4 min (je zwei Hälften), Füllen v6 je < 2 min; LQ v10 Füllen XAU ~8 min, GBP ~13 min, EUR ~20 min. Gesamt ~1,5 h Wanduhr. Läuft ein Schritt mehr als doppelt so lang wie geschätzt: abbrechen und melden.
- Jahreszählung (w5 null, 1H-Fall): ~5 min je Asset.
