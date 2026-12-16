# Plan · ts3-dob-first · LQ-Sweep + DOB vom DOB aus

Branch `claude/ts3-dob-first-8c1153`, Basis `origin/main` (2d5eec2b). Brain-Task `trade-setup-3-0-lauf-lq-sweep-dob-f-r-gold-2026`.

## Wortlaut → Verständnis → Ergänzung

| Philip (wörtlich) | Was gebaut wird | Was ich ergänze |
|---|---|---|
| „wir gehen wieder von einem DOB aus.“ / „Lass lieber DOBs erkennen. Dann bei jedem DOB prüfen, ob es ein valides setup gibt“ | Startpunkt ist die DOB-Erkennung: je Auswertungszeitpunkt **einmal** `detectDoubleOrderBlocks` (wie `checkDobTradeSetup`), danach eine Schleife über die erkannten Paare. Die heutige Suche ab jedem M5-OB-Kandidaten (je Kandidat DOB und Kette neu) fliegt raus. | DOB-Erkennung mit `engulfingRoute: true` wie v7 und der Chart-Indikator (Paar entsteht an der M1-Engulfing an OB2). |
| „Kraftquelle: M5 LQ-Sweep IM TREND … der RETEST des 1. OBs der DOBs ist gleichzeitig der M5 Sweep“ | Je DOB zuerst die Kraftquelle aus der Lib (`tradeSetup3LqSweep`: sweep, ob1Retest, lsReaktion, extremHaelt, suchrichtung). Ohne Kraftquelle keine Entry-Suche für dieses DOB. | Geprüft mit Stand am jeweiligen Entry-Kandidaten (kausal), nicht mit Stand Sessionende. |
| „Achtung! das interne-M5-BOS ist eine ENTRY Bestätigung. … ZUM ZEITPUNKT, wo der DOB entsteht ist nicht zwingend ein entry möglich. vielleicht schon, aber nicht zwingend.“ / „also vom DOB aus gucken wir nach einem entry“ | Ab `pair.recognizedAt` laufen die Entry-Kandidaten des DOB in Zeitreihenfolge durch: zuerst die Engulfing an OB2 (Route d, = Entstehen des DOB), danach Engulfings an neuen M5-OBs in Trade-Richtung bis Sessionende. Der erste Kandidat, an dem alle Bedingungen stehen, ist der Entry; ein DOB trägt einen Entry. | Suche endet früher, sobald das Sweep-Extrem gebrochen ist (`extremHaelt` false) – danach kann kein Kandidat mehr bestehen. Ein OB verfällt am Sessionende (wie DOB-Pipeline). |
| „kein interner M5-Bos, kein entry“ | Bedingung `m5Bos` aus `tradeSetup3LqSweep` bleibt Pflicht. | – |
| „dann wird das pivot 14.12. 14:45 gebrochen.“ | Interner M5-BOS = Schluss hinter dem Pivot des inneren Schenkels (Lib-Kette, `internerSchenkel`). Gegen-BOS-Regel als **zwei Messvarianten**: A = jeder Gegen-BOS setzt zurück (Handbuch, `internerSchenkel` wie heute), B = erst ab Gegen-BOS-2. Der Historien-BOS (heute Z. 273 `structure2/tradeSetup3LqSweep.js`) wird für A/B nicht benutzt. | B so gelesen: ein BOS in Trade-Richtung nach dem Sweep-Extrem gilt, bis danach ein Gegen-BOS mit `nr ≥ 2` kommt; ein Docht-Bruch des Ursprungs setzt in B nicht zurück. **Bitte bestätigen**, sonst rechne ich B anders. |
| „DANN schauen wir nach nem NEUEN M5-OB (also nicht zwingend das DOB selbst)“ | Entry-OB-Wahl bleibt die Lib-Logik `entryObArt` (OB2, wenn der BOS beim DOB schon da ist; sonst BOS-OB als Entscheider, sonst erster neuer M5-OB nach dem BOS). Kandidaten = OB2 + M5-OBs in Trade-Richtung, die nach OB2 starten. | Für neue OBs wird die Engulfing erst ab Erkennung des DOB gesucht (eine Engulfing vor dem DOB ist kein Entry vom DOB aus). |
| „dann entry bei engulfing candle“ | Entry an der M1-Engulfing (`m5ObEngulfingEntry`), SL ferne Kante des Entry-OB, TP 2R wie v7. | – |
| (Nachtrag nach Bau, Mainchat-Freigabe 2026-12-16) | – | **Festschreiben:** Hat ein DOB seinen Treffer oder ist sein Sweep-Extrem gebrochen, steht sein Ergebnis fest; spätere Rasterschritte suchen nicht neu (gleiches Ergebnis, nur schneller). |
| (Nachtrag) | – | **Ketten-Memo:** behält die letzten 32 Ketten, weil alle Ketten den Heap sprengten; die Urteile je Kandidat sind gemerkt, deshalb wird keine Kette für denselben Kandidaten neu gebraucht. Der Fortschritt zählt alle Aufbauten. |
| (Nachtrag) | – | **Grund `entryObGeometrie`:** ein Kandidat-OB steht mit Stand am Entry (nur bis dahin geschlossene M5) nicht mit derselben Geometrie da; er wird nicht beurteilt, damit kein späterer Stand (Lookahead) den Entry-OB bestimmt. |
| (Nachtrag) | – | **`ts3LqGegenprobe.mjs` gelöscht:** importierte die entfernte Suche; die Lookahead-Gegenprobe der alten Läufe v5–v7 entfällt, die Läufe sind abgelöst. |
| „yo B“ (Mainchat 2026-12-16, A/B-Entscheidung) | Gegen-BOS-Regel B ist die einzige: Option `gegenBos`, `TRADE_SETUP_3_LQ_GEGEN_BOS` und die Zweige `historie`/`A` fallen aus Lib, Pipeline und Fill-Skript; Läufe v8a/v8h fallen weg, v8b bleibt. | Tests, die nur historie/A prüfen, werden auf B umgestellt (14.05. 16:24 liegt in B; 06.05. 18:03 ist in B kein Entry). Die Spec `test/tradeSetup3LqSweep.test.js` bleibt unverändert und muss unter B grün sein; ist sie es nicht, melde ich das, statt sie zu ändern. |
| „ja“ (Laufzeit-Hebel: Kraftquelle einmal je DOB mit Stand Entstehen, extremHaelt weiter je Kandidat) | Lib bekommt `tradeSetup3LqKraftquelle(chain, {asOf, direction, pair})` (sweep, ob1Retest, lsReaktion, gewählter Sweep samt Extrem), herausgelöst aus `tradeSetup3LqSweep`, das sie ohne Vorgabe selbst aufruft (Spec unverändert). Pipeline: je DOB einmal mit `kette(pair.recognizedAt)`; fehlt die Kraftquelle, wird das DOB ohne Kandidaten-Ketten abgelehnt und festgeschrieben. Sonst bekommt jeder Kandidat die Kraftquelle mit, und `extremHaelt` liest die LS-Reaktion desselben LS mit Stand E. | Fehlt derselbe LS mit Stand E in der M5 Analyse, gilt `extremHaelt` = false (wird im Vergleich sichtbar). `suchrichtung` und die Trends bleiben je Kandidat. |
| „dann ok“ / „ist in ordnung“ (zweiter Entry am selben M5-OB durch ein neues DOB, Gold-Short 12.05. 15:47) | Bleibt so. | – |
| Handbuch nachziehen (Mainchat) | `trading/dob-setup.md` › „Korrektur bestätigt“ bekommt einen Punkt: Für die Entry-Bestätigung von LQ-Sweep + DOB gilt der interne M5-BOS nach dem Sweep-Extrem, bis ein Gegen-BOS-2 kommt; ein Docht-Bruch setzt nicht zurück. Commit direkt auf `main` des trading-Repos. | Der bestehende Satz („dreht bei jedem Gegen-BOS“) bleibt für die Richtung der inneren Struktur stehen, weil `internerSchenkel` damit weiter `m5Intern`/`h1Intern` rechnet; nur der Entry-BOS folgt B. **Bitte bestätigen.** |
| „bitte sorg dafür, dass ich es mir in der ui anschauen kann also bei DOB-STatistik“ | Nach grünem CI ein Schreiblauf `dobTradeSetupsFill.mjs --run dob-lq-sweep-v8b` (ohne `--dry`, Gold Jan–Jun 2026, Tabellen `dob_trade_setup_runs`/`dob_trade_setups`), vorher eine Zeile Ansage, danach SQL-Zählung (Trades/WR = Dry-Lauf). v8a wird nicht geschrieben. | Die DOB-Statistik liest die Läufe aus `dob_trade_setup_runs` (`DobStatistik.vue`, `usePriceChartDobPositions.js`); eine Code-Änderung erwarte ich nicht. Ich prüfe in der UI, dass v8b neben v7 auswählbar ist und die Trades mit Chart-Links zeigt; braucht es doch Code, kommt er in diesen Plan. |

## Wiederverwendet

- `detectDoubleOrderBlocks` (`src/doubleOrderBlocks.js`, Option `engulfingRoute`) – einmal je Auswertung.
- Aufbau nach `checkDobTradeSetup` (`src/dobTradeSetup.js`): Kandidaten je Paar, `liveFrom`-Filter, `setups`/`rejected` mit Grund (nichts verschwindet still).
- `dobLiveWindowInput` / `dobLiveWindowStart` (`src/dobTradeSetup.js`) – Eingabeschnitt wie dob-watcher.
- `collectDobSetups`, `dobGridInputAt`, `uniqueDobTrades` (`scripts/dobSetupGrid.mjs`) – Raster jeder M5-Schluss wie der Watcher.
- `tradeSetup3LqSweep`, `internerSchenkel` (`src/chartTechnik/structure2/tradeSetup3LqSweep.js`, `tradeSetup3.js`) – alle Fachbedingungen.
- `detectOrderBlocks`, `orderBlockRecognitionTimes`, `m5ObEngulfingEntry` (`src/chartTechnik/index.ts`).
- `tradeSetup3Suche().kette` (`src/tradeSetup3.js`) für die Kette im Lauf; für den Watcher `dobStructure2Chain` (`src/dobStructure2Features.js`). Beide werden als Funktion hereingereicht (wie `trendGate`), damit die Kette nicht ins Watcher-Bundle muss.
- `evaluateDoubleOrderBlockOutcome` (Ausgang, 2R), `tradeSetup3LqSweepTrades` (`src/tradeSetup3LqSweepAuswahl.js`, ein Entry = ein Trade).
- `scripts/dobTradeSetupsFill.mjs` Grid-Pfad (`collectDobSetups` → `dobGridTrades`) für die Laufdefinition; `--dry` für die Messung ohne Schreiben.

Befund (nicht in diesem Auftrag behoben): `kette` in `tradeSetup3Suche` und `dobStructure2Chain` bauen dieselbe Kette doppelt (Unterschied nur `internEbenen`). Vorschlag: `dobStructure2Chain` bekommt `internEbenen`, `kette` ruft sie. Nur mit Go, sonst Folgeauftrag.

## Neu gebaut

- **Lib** `tradeSetup3LqSweep(chain, {…, gegenBos})`: Option `gegenBos: 'historie' | 'A' | 'B'`, Standard `'historie'` (heutiges Verhalten, hält die Spec-Tests grün, bis Philip entscheidet). A = BOS nur aus `internerSchenkel` in Trade-Richtung; B = siehe Tabelle. Kein zweiter Richter, nur der BOS-Zweig wird schaltbar.
- **`src/tradeSetup3LqSweep.js`** wird ersetzt: `checkLqSweepDobSetup(input)` statt `tradeSetup3LqSweepEntries`. Eingabe = `dobLiveWindowInput`-Form + `kette(asOf)` + `gegenBos`. Ablauf: DOB-Paare → je Paar Kandidaten (OB2-Engulfing, neue OB-Engulfings ≤ `evaluatedAt`) → Lib-Urteil je Kandidat (Kette je Entry-Zeit memoisiert) → erster Treffer = Setup, sonst `rejected` mit erster fehlender Bedingung.
- **Laufdefinition** `dob-lq-sweep-v8a` / `-v8b` (und `-v8h` = Historien-BOS zum Vergleich mit v7) in `dobTradeSetupsFill.mjs` über den Grid-Pfad statt Rohdateien. `collectDobSetups` bekommt eine Fortschrittsausgabe (erledigt/gesamt je Monat, `console.error`, ungepuffert).
- `analysis/ts3-jahressuche/ts3LqSuche.mjs` (die 1-h-Suche) wird gelöscht; v5–v7-Rohdateien in `.debug` bleiben liegen.
- Test-Fixtures mit M1/M5/M15/1H/4H für 14.12., 14.05., 06.05. (aus dem Kerzen-Cache `.debug/dob-setup`).

## Handbuch-Regeln

- `trading/dob-setup.md` › „Korrektur bestätigt“: „Die innere Struktur dreht bei jedem Gegen-BOS … der nächste BOS ist wieder BOS-1.“ → Variante A. B ist Philips offene Alternative.
- `trading/dob-setup.md` › „LS-Reaktion — welcher Sweep hat den DOB ausgelöst“ (Kandidaten, Reihenfolge, Sweep-Extrem, IN/OUT) – steckt in `m5.ls[].reaktion`, unverändert.
- `trading/marktstruktur.md` › BOS – Schluss hinter dem Level.
- Spec `test/tradeSetup3LqSweep.test.js`: Mustertrade 14.12. 15:50 am OB 15:25 ist **gestrichen** (nur BOS-OB 15:15 zählt, nie abgeholt) – Mustertrade bleibt ohne Entry.

## Abnahme

Tests vor dem Code, bestehende Spec-Tests bleiben unverändert grün (Modus `historie`).

1. **Gold-Short 14.12.** (DOB 14:33, [Chart](https://phil1234566789.github.io/trading-monitor/#/?instrument=XAUUSD&bar=5m&replay=1797255180)): Pipeline erkennt das DOB, an der OB2-Engulfing 14:33 kein Entry (`m5Bos` fehlt), Suche läuft weiter, BOS 15:15 (Pivot 14:45 gebrochen), Ergebnis in allen Modi **kein Entry** mit Grund `entryOb` (BOS-OB 15:15 nie abgeholt). **Konflikt zur Vorgabe „Positivfall“:** laut Spec ist der 15:50-Entry gestrichen. Positivfall hier = „DOB erkannt, Suche vom DOB aus, BOS erkannt“; einen Trade gibt es nicht. Bitte bestätigen.
2. **Positiv-Trade:** Gold-Short 14.05. Entry 16:24 ([Chart](https://phil1234566789.github.io/trading-monitor/#/?instrument=XAUUSD&bar=5m&replay=1778768640)) über die neue Pipeline im Modus `historie` = v7-Treffer. **Befund:** dieser Spec-Treffer hängt am Historien-BOS (interner Schenkel um 16:24 aufwärts); unter A fällt er sicher weg, unter B vermutlich. Der Test zeigt das als Messwert, er wird nicht geändert. Positivfall für A/B: der erste v7-Trade, der unter A bleibt (wird beim Bau bestimmt und in der Meldung genannt).
3. **Negativ:** Gold-Long 06.05. Entry 18:03 (drei Gegen-BOS, [Chart](https://phil1234566789.github.io/trading-monitor/#/?instrument=XAUUSD&bar=5m&replay=1778083380)): A und B kein Entry, Grund `m5Bos`.
4. **Live-Tauglichkeit:** für 14.05. liefert `checkLqSweepDobSetup(dobLiveWindowInput(stand))` an jedem M5-Schluss bis Sessionende dasselbe Setup wie der Gesamtlauf (Gegenprobe wie `test/dobLiveWindow*`).
6. **DOB-Statistik:** nach dem Schreiblauf ist `dob-lq-sweep-v8b` in der DOB-Statistik neben v7 auswählbar und zeigt die Trades mit Chart-Links; SQL-Zählung passt zum Dry-Lauf.
5. **Vergleich mit v7** (Messung, kein Test): die 12 v7-Trades je Modus A/B/historie – bleibt, fällt weg (erste fehlende Bedingung), neu dazu; jeweils Asset, Richtung, Datum, Entry-Zeit Berlin, Chart-Link, Ausgang. Tabelle WR und Max-DD zuerst, ΣR daneben.

## Laufzeit

Nachtrag B/Hebel: ein Lauf `dob-lq-sweep-v8b --dry`, Ziel **unter 10 Minuten**, Fortschritt erledigt/gesamt; Vergleich mit dem bisherigen v8b (14 Trades, 57,1 %), jede Abweichung einzeln mit Chart-Link. Über 20 Minuten abbrechen und melden.

Bisher: Messung `dobTradeSetupsFill.mjs --run dob-lq-sweep-v8a --dry` (und v8b, v8h), Gold Jan–Jun 2026, höchstens 2 parallel. Erwartung je Lauf **unter 10 Minuten** (DOB-Raster wie die übrigen DOB-Läufe, Kette nur für Kandidaten mit Kraftquelle). Über 20 Minuten: abbrechen und melden. Fortschritt erledigt/gesamt je Monat auf stderr. Kein Füll-Schreiblauf, Philip entscheidet A/B und den Lauf.


Freigabe: 2026-12-16 Mainchat — B wie geplant (wie Schnellcheck: zurück erst ab Gegen-BOS mit nr ≥ 2), 14.12. ohne Entry ok (Spec), Standard historie nur bis Philips A/B-Entscheidung. Auflage: Kette über alle Rasterschritte memoisieren und Anzahl Kettenaufbauten im Fortschritt ausgeben.
Freigabe Nachtrag: 2026-12-16 Mainchat (Zeilen 16–19)
Freigabe Nachtrag B/Hebel: 2026-12-16 Mainchat — (1) und (2) ok; Auflage Schreiblauf v8b + Sichtprüfung DOB-Statistik.
Freigabe Nachtrag B/Hebel/DOB-Statistik: 2026-12-16 Mainchat — (1) Handbuch B nur Entry-BOS ok, (2) extremHaelt=false ohne LS mit Stand E ok, Abnahme 6 ok.
