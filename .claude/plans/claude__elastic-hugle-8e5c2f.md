# Plan · Docht-Drehung als LS → neuer innerer Schenkel in alte Richtung

Branch `claude/elastic-hugle-8e5c2f`, Basis `origin/main` (e7c307d8). Fall: Gold 21./22.10.2026, 1H intern.

Freigabe: 2026-12-17 Mainchat (DOB TRades), inkl. Wirkung auf level.js (1H-Swing-Schenkel-Wende) – Verschiebungen beziffern und melden.

## Wortlaut → Verständnis → Ergänzung

| Philip (wörtlich) | Was gebaut wird | Was ich ergänze |
|---|---|---|
| Docht-Regel vom 07.12. „BLEIBT“ (dob-setup.md › Korrektur bestätigt) | Die Docht-Drehung in `internerZickzack` (`src/chartTechnik/structure2/internerZickzack.js`) bleibt unverändert: Docht über/unter den Ursprung des laufenden Schenkels dreht, neuer Schenkel ab dem Extrem des alten. | – |
| „dass der schenkel hoch geht ist ok, aber dann muss ab 22:00 ein neuer schenkel nach unten gehen“ | Nach jeder Docht-Drehung prüft dieselbe Funktion, ob der Docht-Bruch ein LS ist. Wenn ja, beginnt am **Sweep-Extrem** ein neuer innerer Schenkel in die **alte** Richtung (neues Segment `status: 'rueckwirkend'`, `start` = Sweep-Extrem, BOS-Zählung wieder ab 1). | LQ-Level des LS = Ursprungs-Extrem des alten Schenkels (`start.preis`), Touch = Kerze der Docht-Drehung. Keine weiteren LQ-Gültigkeitsfilter (Range-Extrem, R6 usw.), weil das Level per Definition der Ursprung des Schenkels ist. |
| „also a“ / „es entsteht ja dann eine 1H OB, daher LS Reaktion gültig“ | Der neue Schenkel steht fest (`knownAt`), sobald die LS-Reaktion **IN** ist, gerechnet mit der vorhandenen Lib-Funktion `evaluateLiquiditySweepReaction` (`src/chartTechnik/liquiditySweepReaction.js`) auf **derselben Ebene** (1H-Kerzen und 1H-OBs für 1H intern, M5 für M5 intern), kausal: nur Kerzen, OBs und P2-Pivots, die bis zum jeweiligen Kerzenschluss bekannt sind. OUT (Gegen-FVG/Gegen-OB zuerst oder Extrem überboten) → kein neuer Schenkel. | Solange die Reaktion `pending` ist, wird je Kerze neu geprüft. Dreht die innere Struktur vorher auf anderem Weg (Gegen-BOS, nächste Docht-Drehung), verfällt die offene Prüfung. Sweep-Extrem = erster P2-Pivot ab der Touch-Kerze, wie in der LS-Reaktion. Spread-Hour-Kerzen (`ignored`) raus wie in `lsReaktionM5`. |
| (Nachtrag nach Bau, Spec `structure2JederBruch1711` „nur BOS wechseln“) | Jeder interne BOS vor dem IN beendet die offene LS-Prüfung: Ein BOS in Docht-Richtung bestätigt die Docht-Drehung per Schluss, ein Gegen-BOS dreht ohnehin. | Ohne das lag bei EUR M5 13.11. der Abwärts-BOS 15:25 (nach Docht 15:20, IN erst 15:50) rückwirkend in einem Aufwärtsschenkel ab 15:20 – Verstoß gegen die Spec. Freigabe Nachtrag: 2026-12-17 Mainchat. Spec-Fall EUR 13.11. in test/structure2InternDochtLs.test.js, Handbuch trading f8a8ab1. |
| „Gilt für alle TFs mit innerer Struktur“ | Gilt in `internerZickzack`, also für `levels.1H.intern` und `levels.M5.intern` (`chain.js`, `INTERN_EBENEN`) **und** für die internen Schenkel, die `analyzeLevel` (`level.js`) für die 1H-Swing-Schenkel-Wende liest – eine Funktion, ein Wert. | Folge, die ich beziffere: Die 1H-Swing-Schenkel-Wende (marktstruktur.md › Interner Schenkel) sieht damit die neuen Startpunkte; Swing-Trends können sich verschieben. Zeigt sich das in den Läufen, melde ich es mit Zahlen. |
| „Erwartung: h1Intern am 22.10. 05:23 = abwärts … ob das bis 05:00 erkannt ist: belege den knownAt“ | Spec-Test Gold 21./22.10. 1H: Aufwärtsschenkel 21:00 (4104.85) → 22:00 bleibt, danach Abwärtsschenkel ab Hoch 22:00 (4142.14) mit `knownAt` = Erkennung des 1H-Umkehr-OB; `internerSchenkel(chain,'1H',05:23)` = `down`. knownAt wird im Test festgehalten und gemeldet. | Fixture aus dem Kerzen-Cache `.debug/dob-setup` (1H/4H/M5, 15.–22.10.), Zuschnitt wie bestehende Fixtures. |
| Messung „nur candle closes zählen lassen, kein docht“ (nur messen) | Drei Varianten ohne Auslieferung: heute / neue LS-Regel / nur Schluss dreht (Docht-Drehung aus). Gold LQ-Sweep v10 und HTF-OB v6, Sep–Dez 2026, `--dry`. Tabelle WR, Max-DD, Trades zuerst, ΣR daneben. | Variante „nur Schluss“ als lokaler, nicht committeter Patch; v6 braucht dafür je Variante `analysis/ts3-jahressuche/ts3Suche.mjs --von 2026-09 --bis 2026-12` in eigenen `.debug`-Ordner. Max. 2 Jobs parallel. |
| (Freigabe Fill, Mainchat 2026-12-17) Geänderte Trades bekommen eine neue Lauf-ID, kein --allow-* | Neuer Lauf `dob-lq-sweep-v11` in `scripts/dobTradeSetupsFill.mjs` (= v10 + Regel, Label „Docht-Bruch als LS startet Gegenschenkel“). HTF-OB: `dob-setup-v7` nur, wenn sich v6-Trades ändern, sonst bleibt v6. | Alte Läufe bleiben unangetastet. |
| Push, Fill-Läufe, Abnahme | Nach grünem CI `git push origin HEAD:main`, `gh run watch`; danach Schreibläufe `dobTradeSetupsFill.mjs --run dob-lq-sweep-v10` und `--run dob-setup-v6` (vorher je eine Zeile Ansage), per SQL nachzählen, vorher/nachher melden. | v6 braucht vorher die Rohdateien `.debug/ts3-v6` neu (`ts3Suche.mjs --out ts3-v6`, beide Hälften). Ändern sich Mustertrades, bricht der Lauf ab; dann melde ich statt `--allow-*`. |

## Wiederverwendet

- `internerZickzack` (`src/chartTechnik/structure2/internerZickzack.js`) – Ort der Regel, Docht-Drehung bleibt.
- `evaluateLiquiditySweepReaction`, `LS_REACTION_EXTREME_PERIOD` (`src/chartTechnik/liquiditySweepReaction.js`) – einzige LS-Reaktion.
- `detectLiquidityLevels` (`src/chartTechnik/liquidityDetection.js`) – P2-Pivots für das Sweep-Extrem, wie `lsReaktionM5` in `h4Analyse.js`.
- `detectZones` / `m5Zonen` (`src/chartTechnik/structure2/chain.js`) mit `detectOrderBlocksWithEdge` + `obMinimum` – OBs der Ebene samt `knownAt`.
- `internerSchenkel` (`structure2/tradeSetup3.js`), `analyzeChain`, `kettenVerlauf` – unverändert, lesen die neuen Segmente.
- `scripts/dobTradeSetupsFill.mjs` (`--dry`, `--from`, `--run`), `analysis/ts3-jahressuche/ts3Suche.mjs` – Messung und Läufe.

## Neu gebaut

- `internerZickzack(level, { obs })`: neuer optionaler Parameter `obs` (OBs der Ebene mit `dir/startTime/knownAt`). Ohne `obs` keine LS-Prüfung (Bestandsaufrufe in Tests). Nach der Docht-Drehung ein offener LS-Kandidat; je Kerze kausale Prüfung mit `evaluateLiquiditySweepReaction`; bei IN neues Segment in alte Richtung.
- `chain.js`: übergibt `obs` aus `detectZones` für die Ebene (1H: Label `1H`, M5: wie `m5Zonen`) an `internerZickzack`; `level.js`/`analyzeLevel` bekommt dieselben `obs` über eine Option, damit die Schenkel-Wende dieselben Segmente sieht. Dafür braucht `analyzeLevel` das Instrument bzw. die OBs von `analyzeChain`.
- Spec-Test `test/structure2InternDochtLs.test.js` mit Fixture Gold 15.–22.10.

## Handbuch-Regeln

- `trading/dob-setup.md` › „Korrektur bestätigt“, Punkt Docht-Drehung („Sie dreht auch, sobald ein Docht das Ursprungs-Extrem … bricht“) – bleibt; neuer Satz dahinter: Ist der Docht-Bruch ein LS (LS-Reaktion IN, `#ls-reaktion--welcher-sweep-hat-den-dob-ausgelöst`), beginnt am Sweep-Extrem ein neuer innerer Schenkel in die alte Richtung, fest ab LS-Reaktion IN; gilt für 1H und M5 intern. Vorher Skill `handbuch-check`, Commit direkt auf trading `main`.
- `trading/dob-setup.md` › „LS-Reaktion — welcher Sweep hat den DOB ausgelöst“ (IN/OUT, Sweep-Extrem) – unverändert genutzt.
- `trading/marktstruktur.md` › „Interner Schenkel (nur 1H)“ – Schenkel-Wende liest die Segmente; Regel unverändert.

## Abnahme

Tests vor dem Code; bestehende Spec-Tests bleiben unverändert grün (bricht einer, Rückfrage statt Änderung).

1. **Positiv** Gold 1H 21./22.10.: `internRanges(ch,{tf:'1H',asOf:22.10. 05:23})` enthält up 21:00 (4104.85) → 22:00 (4142.14) und danach down ab 22:00 (4142.14); `internerSchenkel(..,'1H',05:23).richtung === 'down'`; `knownAt` des neuen Segments ≤ 22.10. 05:00 (Wert im Test fest).
2. **Negativ (Stand vor IN):** mit Stand vor der Umkehr-OB-Erkennung steht 1H intern noch `up` (kein Lookahead).
3. **Negativ (OUT):** Spec-Test `structure2InternExtremBruch.test.js` (EUR M5 30.11.) bleibt grün; dort darf kein zusätzlicher Schenkel entstehen, falls die Reaktion OUT ist – Ergebnis wird im Bericht genannt.
4. Abnahme im Chart: [Gold 22.10. 05:23, 1H](https://phil1234566789.github.io/trading-monitor/#/?dob=dob%3AXAUUSD%3A-1%3A1792627800%3A1792636800&instrument=XAUUSD&bar=1h&replay=1792639380) zeigt 1H intern abwärts; Kandidat 05:23 (Paar OB1 02:10/OB2 04:40) mit der Lib nachgerechnet: Treffer oder erste fehlende Bedingung.
5. Volle Suite + typecheck vor dem Push, plan-reviewer-Vermerk.

## Laufzeit

- Tests/Bau: wenige Minuten.
- Messung: 3 Varianten × (v10 Sep–Dez ~15 min, v6 Suche Sep–Dez ~20 min) ≈ 1,5–2 h bei 2 parallel. Deutlich länger → abbrechen und melden.
- Fill-Läufe nach Push: v10 Jahr ~45 min, v6 Suche Jahr (2 Hälften parallel) + Fill ~60 min.

## Nachtrag 2: OB-Kanten zählen nicht mehr als LQ-Level

| Wortlaut | Verständnis | Ergänzung |
|---|---|---|
| „ja weg mit der Regel, dass OB-Kanten auch Sweeps sind“ | M5-OB-Kanten sind kein LQ-Level/LS der M5 Analyse mehr; nur Pivot, HTF- und Session-Level zählen. | Gilt für die Struktur-2.0-M5-Analyse (`strukturAnalyse` M5 = LQ-Sweep-DOB, M5-LS-Zählung im HTF-Bias). Alt-Pfade siehe unten. |

**Lib-Stelle (einzige Quelle der OB-Kanten-LS in Struktur 2.0):** `src/chartTechnik/structure2/h4Analyse.js` › `obKantenLs` und der `kante`-Zweig von `lsEintrag` werden gelöscht; `ersetzt` verliert `!l.obKante`. `lqLevelGueltig.js`: Kopfkommentar ohne OB-Kante (Logik unverändert, sie kennt nur `zeit/preis`). `tradeSetup3LqSweep.js` R7-Kommentar ohne „M5-OB-Kante“.

**Nicht angefasst (Alt-Pfade, kein Aufrufer der v10/v11- und v6-Läufe):** `detectOrderBlockLiquidityLevels` selbst bleibt, weil sie noch speist: TS1.x (`tradeSetup.js`, `tradeSetupSweepSources.js`, `setup1Detection.js`, Edge `poi-watcher`/MCP), TS2.0 (`liquiditySweepSelection.js` + `liquiditySourceOwnership.js` mit `sourceKind:'orderBlock'`) und die Chart-Ebene „OB Sweeps“ (`liquidity.js`). TS2.0/TS1.x sind deprecated (nur v4+/Struktur 2.0 wird gemessen). **Frage an den Mainchat:** Soll die Regel auch dort fallen (dann `detectOrderBlockLiquidityLevels` und Chart-Ebene „OB Sweeps“ entfernen, eigener Commit, Wirkung auf Alarme/MCP)? Default ohne Antwort: nur Struktur 2.0.

**Tests:** `test/lqLevelGueltigPins.test.js` Pin 632 pinnt das alte Verhalten → wird „4004.92 ist kein LQ-Level“ (im Bericht genannt). Neuer Spec-Fall Gold 22.10.: LS des Short ist das Pivot-Hoch 4118.07 (Sweep 04:25), nicht 4121.12. Bricht mehr (z. B. Mustertrades), Rückfrage.

**Handbuch:** `trading/dob-setup.md` › „OB-Kante als LQ-Level“ wird ersetzt (nicht daneben geschrieben): Quellen = M5-Pivot, HTF- und Session-Level; M15-Satz bleibt für 1H-Drehungen; OB-Kanten-Regel/Pin-632-Zitat fallen weg; R7-Zeile ohne OB-Kante. Vorher `handbuch-check`.

**Messung:** Gold LQ-Sweep Jun–Dez vorher (Stand nach Docht-LS) / nachher, WR, Max-DD, Trades zuerst, ΣR daneben. HTF-OB v6 entfällt: `tradeSetup3.js` liest aus der M5 Analyse nur `trend` und den internen Schenkel, nie `ls`.

**Fill:** danach EIN Lauf `dob-lq-sweep-v11`, Label nennt beide Regeln; Ansage, dann SQL-Zählung.

Freigabe: 2026-12-17 Mainchat (DOB TRades), Nachtrag 2 mit Default nur Struktur 2.0; Alt-Pfade, detectOrderBlockLiquidityLevels und Chart-Ebene „OB Sweeps“ bleiben.

**Laufzeit:** Code/Tests 15 min; Messung 2 × ~25 min; Fill ~45 min.

## Nachtrag 3: Mustertrade-Schutz über alle Läufe des Trade-Setups 3.0 LQ-Sweep

Freigabe: 2026-12-18 Mainchat (DOB TRades), wie geplant; keine Regel ändern, keine Ausnahme, Pins nicht anfassen, kein neuer Lauf.

| Wortlaut | Verständnis | Ergänzung |
|---|---|---|
| Philip, 18.12.2026: „neuen lauf starten, dann markiere ich ihn als mustertrade, dann ist er abgesichert.“ | Ein Mustertrade-Pin aus einem LQ-Sweep-Lauf des Trade-Setups 3.0 wird von jedem späteren Lauf derselben Familie und desselben Assets geprüft. Fehlt er, schreibt der Lauf nichts. | „Familie“ = `ts3: 'lq'` in RUNS (v5, v6, v7, v8b, v9, v10, v11 und alles, was davon erbt). „Später“ = `sort` des Pin-Laufs ≤ `sort` des gerechneten Laufs. Pins aus v0–v4 bleiben draußen. |

**Wiederverwendet:** `missingDobModelTrades` und `matchDobTradePins` (`src/dobTradeStatistics.js`), `fetchDobTradePins` (`src/pinContext.js`), die Felder `ts3` und `sort` der Lauf-Einträge.

**Neu gebaut:** `dobModelRunIds(runs, runId)` in `src/dobTradeStatistics.js`: leitet die Läufe aus `ts3`/`sort` ab. Ersetzt das von Hand gepflegte `modelRuns` in `scripts/dobTradeSetupsFill.mjs`, das entfällt. Das Asset trennt schon `fetchDobTradePins(SYMBOL)`.

**Handbuch-Regeln:** keine berührt (Schutz der Läufe, keine Chart-Fachregel).

**Abnahme (`test/dobModelTrades.test.js`, vor dem Code):**
- Positiv: Ein v12, das per Spread von v11 erbt, prüft Pins aus v5–v11, ohne dass eine Liste ergänzt wird.
- Negativ: Pins aus v1–v4 werden nicht geprüft; ein v10-Neulauf prüft keinen v11-Pin.

**Bestehende Pins, Wirkung (SQL 18.12.2026):**
- Gold Short 05.02. 20:06 und Gold Short 14.05. 16:24 (v10): v11 trifft beide.
- GBP Short 03.08. 09:03 (v10): v11 trifft ihn.
- GBP Short 01.09. 17:37 (v10, Win): fehlt in v11 an `ob1Retest`. Sein LS 1,3548 (Pivot 11:45, Touch 16:00) ist die Oberkante des M5-OB 11:45, und OB-Kanten sind keine LQ-Level mehr. Rückfrage an den Mainchat, keine Ausnahme im Code.
- Gold Short 14.12. 15:50 (v5, Win): steht nur in v5 und fehlt in v9, v10 und v11 an `entryOb`: Der BOS-OB wurde nie abgeholt, laut Regelkommentar in `tradeSetup3LqSweep.js` „kein Trade“. Philip hat das am 15.12. vorläufig hingenommen („ah mist. hm ok, ja fahren wir erst mal so“, laut Mainchat). Mit dieser Änderung bricht trotzdem jeder weitere Gold-Lauf daran ab; keine Ausnahme im Code.

**Nachgezogen nach dem Review:** v8b endet am 01.07. (`endDay`). Pins danach liegen außerhalb des gerechneten Zeitraums und werden nicht geprüft (`toSec` in `missingDobModelTrades`), sonst bräche sein Neulauf am Gold Short 14.12. ab. v6 und v7 (auch Jan–Jun) haben kein `endDay`, sind aber ohne Suchskript und Rohdateien nicht mehr neu rechenbar. Läufe ohne `endDay` prüfen unverändert alles.

**Grenze:** Ein Trade hat über alle Läufe nur einen Pin, und dessen Lauf bleibt der erste (`addDobTradePin`). War ein Trade schon aus v0–v4 oder einem HTF-OB-Lauf gepinnt und wird in v11 erneut markiert, bleibt er ungeprüft. Für Gold Short 22.10. 05:23 gibt es noch keinen Pin, der Fall trifft ihn nicht.

**Laufzeit:** Code und Tests wenige Minuten, kein Fill.

## Nachtrag 4: Kerzen-Cache lädt mit negativer Anzahl nach, wenn der Cache hinter den neuen Start zurückreicht

Freigabe: 2026-12-18 Mainchat (DOB TRades), begrenzt auf genau diesen Fehler.

| Wortlaut | Verständnis | Ergänzung |
|---|---|---|
| Mainchat, 18.12.2026: „An der Ursache beheben, ein Test, der ohne den Fix rot ist.“ | Reicht der Cache schon weiter zurück als der neue Start, darf die Nachlade-Anzahl nicht negativ werden. | Dann wird genau das Vorlauf-Fenster vor der ältesten Cache-Kerze geladen, so ist der Vorlauf auch über ein Wochenende voll. |

**Ursache:** Der erste Abruf zählt Kalenderbars und reicht wegen der Wochenenden weit vor seinen Start zurück. `coveredFrom` merkt sich nur den Start. Ein früherer Start, der noch hinter der ältesten Kerze liegt, rechnete `(älteste Kerze − Start) / Sekunden + Fenster` = −13707.

**Wiederverwendet:** `dobCandleCache` (`scripts/dobCandleCache.mjs`), Anzahl-Formel bleibt, der Abstand ist mindestens 0.

**Neu gebaut:** nichts.

**Handbuch-Regeln:** keine berührt.

**Abnahme (`test/dobCandleCache.test.js`, vor dem Code):**
- Positiv: Cache reicht vor den neuen Start zurück → Anzahl ist das Fenster, Kerzen bleiben lückenlos und ohne Doppelte.
- Negativ: Cache beginnt nach dem neuen Start → Anzahl wie bisher; gedeckter Start → kein Abruf.

**Laufzeit:** entfällt.
