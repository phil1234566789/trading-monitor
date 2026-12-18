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

**Nachgezogen nach dem Review:** v6, v7 und v8b enden am 01.07. (`endDay`, bei v6 und v7 neu eingetragen; ihre Rohdateien reichen nur bis Juni). Pins danach liegen außerhalb des gerechneten Zeitraums und werden nicht geprüft (`toSec` in `missingDobModelTrades`), sonst bräche ihr Neulauf am Gold Short 14.12. ab. Läufe ohne `endDay` prüfen unverändert alles.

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

## Nachtrag 5 (A): Interner BOS am älteren, tieferen Pivot

Freigabe: 2026-12-18 Mainchat (DOB TRades), Bau und Messung. Push gesperrt, bis Philip die Wirkung gesehen hat und der Mainchat freigibt.

| Wortlaut | Verständnis | Ergänzung |
|---|---|---|
| Frage an Philip: „Soll der Schluss unter so einem älteren, tieferen Tief (hier 14:10) auch als interner BOS zählen, also hier als BOS-2?“ Antwort, 18.12.2026: „ja“ | Ein Schluss hinter einem älteren, noch nicht gebrochenen Pivot ist ein interner BOS, auch wenn danach ein flacheres Pivot kam. Gold M5 14.12.: Schluss 15:35 (3688,81) unter dem Tief 14:10 (3693,96) = BOS-2. Long gespiegelt. | Gilt auf jeder Ebene mit innerer Struktur (4H, 1H, M5), weil die Regel in `internerZickzack` steht. Ein Docht (15:30) bricht das Pivot nicht und macht es nicht ungültig. |

**Festlegung des Mainchats für Bau und Messung (engste Auslegung), nicht Philips Wort. Philip hat nur den Fall oben bestätigt:**
1. **Wie weit zurück?** Nur Pivots des laufenden Schenkels (Pivot-Zeit ab Start-Extrem, im Fall 13:50). Das jüngste Pivot zählt wie bisher auch, wenn es vor dem Start liegt (Spec EUR 30.11.: BOS-1 am Tief 13:00, Start 13:05).
2. **Eine Kerze bricht mehrere Pivots?** Ein BOS. Level ist das jüngste davon, wie heute; alle überschrittenen gelten als gebrochen.
3. **Gegen-BOS am älteren Pivot?** Mit Vorschlag 1 nicht: Der Gegen-BOS am jüngsten Pivot dreht den Schenkel, ältere Hochs davor gehören dann zum alten Schenkel. Folge: Nach der Drehung nach oben ist der Schluss über dem alten Start-Hoch (hier 13:50) kein interner BOS-2. Der Swing-Trend wertet den Bruch des Schenkel-Starts schon getrennt (`level.js`). Soll er auch intern zählen, setzt er den Entry-BOS früher zurück; das wäre eine eigene Entscheidung.

**Wiederverwendet:** `internerZickzack` (`src/chartTechnik/structure2/internerZickzack.js`) mit `queue`, `letztes`, `gebrochen`, `start`; Verbraucher unverändert: `level.js` (Schenkel-Wende, Zwei-BOS-Wende), `tradeSetup3LqSweep.js` (`bosNachExtrem`), `tradeSetup3.js` (`internerSchenkel`, `m5Bos`).

**Neu gebaut:** In `internerZickzack` kommen neben `letztes` die bestätigten, ungebrochenen Pivots des laufenden Schenkels als Kandidaten dazu. Kein zweiter Detektor, kein Filter beim Aufrufer.

**Handbuch-Regeln:** `trading/dob-setup.md` › „Korrektur bestätigt“, Punkt 1 „Schlusskurs hinter dem letzten Tief bzw. Hoch der inneren Struktur“. Neuer Wortlaut (nach `handbuch-check`, erst mit der Freigabe der Wirkung): „… hinter einem noch nicht gebrochenen Tief bzw. Hoch der inneren Struktur: dem letzten oder einem älteren des laufenden inneren Schenkels. Bricht eine Kerze mehrere, ist das ein BOS.“

**Abnahme (Test vor dem Code, `test/structure2InternAelteresPivot.test.js`, Kerzen Gold M5 14.12.):**
- Positiv: BOS-1 15:15 am Tief 14:45, BOS-2 15:35 am Tief 14:10.
- Negativ: 15:30 (nur Docht) ist kein BOS; ein älteres Tief vor dem Schenkel-Start ergibt keinen; eine Kerze durch beide Tiefs ergibt einen BOS, nicht zwei.
- Long gespiegelt. Bestehende Spec-Tests bleiben unverändert; wird einer rot, Meldung an den Mainchat.

**Wirkung (vor dem Push melden):** Vorher/Nachher Gold, GBP, EUR 2026 für LQ-Sweep (wie v11) und HTF-OB (wie v6; liest die innere Struktur über `m5Intern`, `m5Bos`, `h1Intern` und den Swing-Trend). Trades, WR, Max-DD zuerst, ΣR daneben, geänderte Trades namentlich, Mustertrades getroffen ja/nein. Beide Stände rechnen auf demselben Kerzenstand; die gespeicherten Läufe taugen nicht als Vorher, weil ihr Datenende abweicht.

## Nachtrag 6 (B): FVG-Mindestgröße Gold M5, nur Messung

Freigabe: 2026-12-18 Mainchat (DOB TRades), nur Messung. Reihenfolge: erst alle LQ-Sweep-Varianten; HTF-OB danach nur für 0 und für Varianten, die im LQ-Sweep Gold Short 14.05. 16:24 behalten.

| Wortlaut | Verständnis | Ergänzung |
|---|---|---|
| Philip, Pins 18.12.2026: „das hier ist kein M5 OB. FVG zu klein“ (Gold M5 Short 14.12. 15:15 und 15:30); „das hier ist der korrekte entry OB für den short 14.12.“ (15:25) | Messen, welche Mindestgröße diese OBs entfernt und was sie sonst kostet. Keine Regeländerung. | Relative Variante: Lücke ≥ 0,04 × M5-ATR(14) (`wilderAtrValues`, Stand Kerze vor dem Impuls). |

**Vorprobe (SQL, ATR als einfacher Schnitt der 14 Kerzen davor):**

| M5-OB Gold Short | Lücke | Lücke / ATR |
|---|---|---|
| 14.12. 15:30, „zu klein“ | 0,02 | 0,004 |
| 14.12. 15:15, „zu klein“ | 0,20 | 0,035 |
| OB1 zu 12.05. 15:25 und 15:47 | 0,22 | 0,038 |
| OB2 zu 14.05. 16:24, Mustertrade | 0,25 | 0,044 |
| OB2 zu 22.10. 05:23 | 0,23 | 0,053 |
| OB1 zu 14.05. 16:24, Mustertrade | 0,44 | 0,074 |
| 14.12. 15:25, „korrekt“ | 1,75 | 0,32 |

Zwischen „zu klein“ und Mustertrade liegen 0,05 USD. 0,30 und 0,60 nehmen dem 14.05. 16:24 und dem 22.10. 05:23 den OB2; ob der Trade dann über einen anderen OB bleibt, zeigt die Messung. 0,04 ATR trennt auch, aber ebenso knapp.

**Varianten Gold 2026, je LQ-Sweep und HTF-OB:** 0 (heute), 0,21, 0,30, 0,60, 0,04 ATR; jeweils ohne A (B allein) und mit A (A+B).

**Wiederverwendet:** `obMinimum`/`instrumentConfig`, `fvgRelevant`, `dobTradeSetupsFill.mjs --dry --dump`, `analysis/ts3-jahressuche/ts3Suche.mjs`.

**Neu gebaut:** nichts, das bleibt. Die Schalter für A und die Mindestgröße sind ein lokaler Patch, der nie committet wird. Keine DB-Einträge, keine Pins.

**Handbuch-Regeln:** keine Änderung. `orderblöcke.md` (FVG des OB) wäre erst bei einer Entscheidung betroffen.

**Abnahme:** Variante 0 ohne A muss die Trades von v11 bis zu dessen Datenende genau treffen, sonst stimmt der Messaufbau nicht. Positiv: ab 0,21 fehlt der OB 15:15, der OB 15:25 bleibt. Negativ: GBP und EUR ändern sich durch B nicht.

**Laufzeit (höchstens 2 Jobs parallel):** Erst A: 6 LQ-Läufe rund 25 min, 6 HTF-OB-Läufe rund 1,5 h. Dann B und A+B: 8 LQ-Läufe rund 20 min, 8 HTF-OB-Läufe rund 2 h. Die HTF-Zahl stützt sich auf „10–20 min je Asset“ aus einem früheren Plan; nach dem ersten HTF-Lauf melde ich die echte.
