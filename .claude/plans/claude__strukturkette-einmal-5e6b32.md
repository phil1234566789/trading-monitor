# Plan · strukturkette-einmal · Kette einmal bauen + 4 Reviewer-Hinweise

Branch `claude/strukturkette-einmal-5e6b32`, Basis `origin/main` (c558e301). Brain-Task
`strukturkette-nur-einmal-bauen-kette-tradesetup3suche-auf-dobstructure2chain-umstellen`. Reiner Umbau: für Philip ändert sich nichts.

Freigabe: 2026-12-16 Mainchat — Plan ok; Auflage: Die IDs der 14 v8b-Trades (die unter `run_id` in `dob_trade_setups` gespeicherte Setup-/Trade-ID) bleiben gleich.
Freigabe Nachtrag: 2026-12-16 Mainchat — (1) Zähler-Test auf 14.12. (16 = 7 DOBs + 9 Kandidaten, Gegenprobe rot) ok; (2) ID-Test nur Format ok, da 0 echte Fälle mit zwei Retest-Varianten, kein Mock; (3) vierte OB-Kopie in chartDebuggerCases.js über dobM5OrderBlocks ok.

## Wortlaut → Verständnis → Ergänzung

| Wortlaut (Task) | Was gebaut wird | Was ich ergänze |
|---|---|---|
| „`dobStructure2Chain` bekommt Option `internEbenen`, `kette` ruft sie auf“ | `dobStructure2Chain({…, internEbenen})` reicht die Option an `analyzeChain` durch (ohne Option wie heute). `tradeSetup3Suche().kette(asOf)` = `dobStructure2Chain({ instrument, candles, sessions, offset, asOf, internEbenen: ['4H','1H','M5'] })`. | `fenster` sucht das Kerzenende per Binärsuche statt rückwärts linear (gleiches Ergebnis: alle Kerzen mit `time + bar ≤ asOf`), sonst würde die Kette über die ganze Jahreshistorie langsamer als heute. |
| „bei zwei Retest-Varianten desselben Paars überschreibt ein späterer Treffer still den früheren. Schlüssel angleichen + Test“ | Zeilen-ID in `checkLqSweepDobSetup` = `${pair.id}:${firstRetest}:lq` (wie der Memo-Schlüssel `dobKey`). Das Raster (`collectDobSetups`, Schlüssel `s.id`) behält damit beide Varianten; welche zählt, entscheidet wie bisher nur `tradeSetup3LqSweepTrades` (ein Paar trägt einen Entry, den ersten). | Ändert das die 14 Trades von v8b (es gab also echte Kollisionen), melde ich die Abweichung mit Trades an den Mainchat, bevor ich pushe. |
| „obsBis ist die dritte Kopie von orderBlockRecognitionTimes+detectOrderBlocks+obMinimum … auf eine Funktion zurückführen“ | Neu `dobM5OrderBlocks(m5, instrument)` in `src/doubleOrderBlocks.js` = M5-OBs mit `recognizedAt` (Erkennung wie DOB). Benutzt von `detectDoubleOrderBlocks`, `tradeSetup3Suche` (`sessionEngulfings`) und `tradeSetup3LqSweep` (`obsBis`). | `detectDoubleOrderBlocks` liest danach `zone.recognizedAt` statt der Map; Paritäts-/Snapshot-Tests sichern das ab. |
| „Urteils-Memo in dobTradeSetupsFill.mjs wächst unbegrenzt … begrenzen“ | Memo je DOB gebündelt (`memo: dobKey → { retest, kq, fertig, urteile }`). `checkLqSweepDobSetup` löscht zu Beginn jedes Aufrufs DOBs, deren OB1-Retest vor der ersten Eingabekerze liegt: die kann die Erkennung nie mehr liefern. Exakt statt fester Obergrenze, gilt für Lauf, Test und einen späteren Watcher. | Ketten-Memo (32) im Fill-Skript bleibt. |
| „Test ‚Kraftquelle einmal je DOB‘ … Zähler prüfen“ | Neuer `it` im selben `describe` (bestehender Test unverändert): zählende `kette`; erwartete Aufbauten = je DOB einer (Stand Entstehen) + je beurteiltem Kandidat einer. DOBs ohne Kraftquelle tragen nur ihren einen bei. | Tag/Zeit so gewählt, dass die Zählung eindeutig ist (fester Ausschnitt 06.05.). |
| „Kein Verhaltenswechsel; Snapshot-/Spec-Tests grün, DOB-Läufe identisch“ | Spec- und Snapshot-Tests bleiben unangetastet. | – |

## Wiederverwendet

- `analyzeChain` (`src/chartTechnik/structure2/chain.js`, Option `internEbenen`), `markIgnoredCandles`, `htfObCandles`, `PANE_LOAD`, `BAR_SEC` (chartTechnik).
- `dobStructure2Chain` (`src/dobStructure2Features.js`) – wird die eine Kette.
- `detectOrderBlocks`, `orderBlockRecognitionTimes` (chartTechnik), `obMinimum` (`src/instrumentConfig.js`) – nur noch in `dobM5OrderBlocks` kombiniert.
- `collectDobSetups` (`scripts/dobSetupGrid.mjs`), `tradeSetup3LqSweepTrades` (`src/tradeSetup3LqSweepAuswahl.js`) – unverändert.

## Neu gebaut

- `dobM5OrderBlocks` (`src/doubleOrderBlocks.js`): gibt es noch nicht als Funktion, nur als dreifach kopierte Zeile.
- Memo-Aufräumen in `checkLqSweepDobSetup` (gab es nicht).
- Ein Test (Ketten-Zähler) und ein Test für die Zeilen-ID je Retest-Variante.

## Handbuch-Regeln

- `trading/dob-setup.md` › POI-Familien: LQ-Sweep-Änderungen dürfen HTF-OB nie berühren – hier ändert sich keine Regel; `detectDoubleOrderBlocks` bleibt verhaltensgleich (Paritäts-/Snapshot-Guards).
- „Ein DOB trägt einen Entry, den ersten“ (Kommentar `tradeSetup3LqSweepAuswahl.js`, Plan ts3-dob-first): bleibt in `tradeSetup3LqSweepTrades`.

## Abnahme

- Positiv: `node scripts/dobTradeSetupsFill.mjs --run dob-lq-sweep-v8b --dry --dump` vorher (c558e301) und nachher: gleiche 14 Trades (8W/6L), gleiche Entry-Zeiten/Richtungen/Ausgänge; Laufzeit nachher ≤ 583 s.
- Positiv: neuer Zähler-Test grün; Retest-Varianten-Test: zwei Varianten desselben Paars landen unter zwei IDs.
- Negativ: der Zähler-Test schlägt fehl, wenn für ein DOB ohne Kraftquelle eine Kandidaten-Kette gebaut würde (Gegenprobe einmal lokal durch kurzzeitiges Entfernen des `continue`, nicht committet).
- Unverändert grün: `test/tradeSetup3LqSweep*.test.js`, `test/chartTechnikSnapshot.test.js`, `test/obDetectionParityGuard.test.js`, `test/setup1ParityGuard.test.js`, `test/dobStructure2Features.test.js`, DOB-Tests; volle Suite + typecheck einmal vor dem Push.

## Laufzeit

Zwei Trockenläufe à ~10 min (vorher/nachher, nacheinander, nie mehr als 2 Jobs parallel). Dauert einer > 15 min: abbrechen und melden.
