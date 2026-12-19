# ls-intern: interne LQ-Sweeps auf M5 und 1H anzeigen, dann lokaler Testlauf im Setup „LQ-Sweep + DOB“

Basis: `origin/main` 99cdd9ae (samt m5-ls-extrem und Nachtrag).

Freigabe: 19.12.2026 Mainchat (DOB TRades), Stand 719bd535. Die beiden Tests zur Umbenennung dürfen umgestellt werden. Kein eigener Lauf nur mit 1H. Ergänzungen: alle zehn Mustertrades in ihrem jeweiligen Setup prüfen; Bericht stellt die Basis neben v14; Lauf und Anzeige parallel, je eigene Meldung; nichts auf main vor Philips Abnahme der Screenshots; Messoption in eigenem Commit, damit die Anzeige ohne sie auf main kann. (per Nachricht erteilt, vom Umsetzer eingetragen)

## Wortlaut → Verständnis → Ergänzung

| Zitat | Was gebaut wird | Was der Umsetzer ergänzt |
|---|---|---|
| Philip: „wie wärs wenn wir interne LQ-Sweeps einführen? dann auch auf dem H1.“ | `strukturAnalyse` liefert auf M5 und 1H zusätzlich das Feld `lsIntern`, aber nur, wenn der Aufrufer es anfordert. `ls` bleibt unverändert. | Intern ist ein Sweep, dessen Level **nur** an einer Bedingung scheitert: Das Pivot steht beim Schluss der Sweep-Kerze nicht im Swing-Zickzack. Alle anderen LS-Regeln gelten gleich. Entschieden wird einmal am Sweep, ein LS wechselt später nicht die Seite. |
| Philip: „fachlich wären dann die swing sweeps sogenannte "externe sweeps"“, „kannst den toggle auch umbenennen“ | Schalter „LQ-Sweeps“ heißt „LQ-Sweeps extern“, auch im Code. M5 und H1 bekommen beide Schalter: extern an, intern aus. H4 bleibt, wie es ist. | Philips gespeicherter Stand von `showM5LqSweeps` wird übernommen (`legacyKey`). H1 zeichnet seine LS heute immer, deshalb steht der neue Schalter dort auf an. Aus dem Tooltip fällt „und OB-Kanten“. |
| Philip: „damit wirhier nichts kaputt machen“ | Kraft, Wahrscheinlichkeit, Targets, POI, Suchrichtung, Setups und Alarme lesen `lsIntern` nicht. | Ein Test vergleicht die Ausgabe mit und ohne Anforderung. |
| Philip: „dann können wir nen test lauf machen, wie viele trades da dazukommen mit winrate, wenn man die internen sweeps auch einbezieht“ | Lokaler Lauf ohne DB-Schreiben, vier Assets, Zeitraum von Lauf v14: Basis, Variante 1 (+ interne M5-Sweeps als Kraftquelle), Variante 2 (Variante 1 + interne 1H-Sweeps). | Basis ist der Code-Stand von heute, nicht v14. Variante 2 baut auf Variante 1 auf. Sie wirkt dort, wo das Setup 1H-LS liest: Suchrichtung (Major Inducement) und 1H Inducement. |

**Was „ohne Swing-Zickzack“ auf 1H heißt:** Die 1H-Gültigkeit (`lsGueltig`, `imFrueherenSchenkel`) liest den Zickzack nur für die *anderen* Pivots, nämlich ob der Trend nach dem Level weitergelaufen ist. Das Level selbst muss dafür nicht auf dem Zickzack stehen. Die Regel bleibt also unverändert anwendbar. Auf 1H gibt es keine LS-Reaktion: Auch ein interner 1H-Sweep endet wie heute beim Schluss jenseits des Levels, außer vorher kam ein lebender Umkehr-OB.

**Anzahl (Prototyp, Gold, Februar 2026):**

| Ebene | verschiedene externe LS | verschiedene interne LS | in beiden | Stände mit lebendem internem LS |
|---|---|---|---|---|
| M5 | 107 | 17 | 0 | 4067 von 5504 |
| 1H | 15 | 3 | 0 | 121 von 455 |

Der Anlassfall stimmt: Gold 25.02.2026, Replay 16:00: Tief 12:40 (5166,30, Sweep 15:35) ist intern, Tief 13:35 (Sweep 15:25) bleibt extern.

## Wiederverwendet

- `alleLs`, `lsEintrag`, `lqLevelGueltig`, `lsGueltig`, `imFrueherenSchenkel`, `gehalten`, Reaktion, `ersetzt`, `lsVerbraucht` (`src/chartTechnik/structure2/h4Analyse.js`, `lqLevelGueltig.js`): dieselben Funktionen für beide Listen. Keine zweite Erkennung.
- `gezeichneteLs`, `strecke`, `lsLabel` (`src/h4AnalyseRendering.js`): auch intern je Seite nur der jüngste Sweep.
- Pin-Typ `m5_analyse_ls` / `h1_analyse_ls` (`src/h4AnalysePins.js`): dieselbe Objektart mit anderem Label, kein neuer Typ. Dadurch funktionieren Pin-Menü, Pin-Liste und alle Rollen im Trade-Setup-Cockpit über die vorhandene Registry. Schlüssel (Typ, Level-Zeit, Sweep-Zeit) kollidieren nicht, weil ein Level nie in beiden Listen steht.
- `useLocalStorageRef` mit `legacyKey`.
- Lauf: `tradeSetup3Suche`, `checkLqSweepDobSetup`, `tradeSetup3LqSweepTrades`, `collectDobSetups` (`scripts/dobSetupGrid.mjs`), `ausgang`. Also der Rechenweg von v14.

## Neu gebaut

**Erkennung (`h4Analyse.js`):** `lsEintrag` verwirft das Pivot nicht mehr am Zickzack, sondern merkt `intern: true`. `strukturAnalyse` trennt danach. Neue Option `mitIntern` (Standard aus) gibt `lsIntern` zurück, auch ohne laufenden Trend. Ohne Option fehlt das Feld.

**Anzeige**
- `strukturPaneSicht.js` fordert `mitIntern` für M5 und 1H an.
- Schalter-Schlüssel `lqSweepsExtern` / `lqSweepsIntern`, Speicher `showM5LqSweepsExtern` (übernimmt `showM5LqSweeps`), `showH1LqSweepsExtern`, `showM5LqSweepsIntern`, `showH1LqSweepsIntern`.
- Label „M5-LS intern“ bzw. „1H Minor Inducement intern“ (Stufe wie heute). Eigene, blassere Farbe `h4AnalyseInternSweep`, einstellbar im Style-Dialog. Keine zusätzliche Gegner-Farbe für interne Sweeps.
- Screenshots M5 und 1H gehen zuerst an den Mainchat. Die UI wird erst nach Philips Abnahme gepusht.

**algoVersion der Analyse-Pins: v1 → v2**
- Das Hochzählen ist überfällig, die Erkennung hat sich mehrfach geändert.
- Bestehende Pins: zwei Stück, eine 1H-LS und ein 4H-Protected. Ihr gespeicherter Stand behält „v1“ und wird nicht angefasst, keine Migration.
- Sie bleiben lesbar: Die Version wird nur im Pin-Panel angezeigt, nirgends verglichen, und sie steckt nicht im Schlüssel.
- Pinnt Philip dasselbe Objekt erneut, überschreibt das den Stand wie heute schon, dann mit „v2“.

**Messoption für den Lauf:** `checkLqSweepDobSetup`, `tradeSetup3LqKraftquelle`, `tradeSetup3LqSweep` und `m5Suchrichtung` bekommen `intern: { m5, h1 }`, Standard aus. Kein Live-Aufrufer setzt sie. Entscheidet Philip dagegen, fliegt sie wieder raus.

**Skript:** `analysis/ls-intern/lauf.mjs`, rechnet je Asset alle drei Varianten in einem Rasterlauf und schreibt nur lokale Dateien. Kein Eintrag in `RUNS`, kein Supabase-Zugriff.

**Nicht gebaut:** 4H intern, Alarme, Watcher, Setup-Karte, Eintrag im Lauf-Dropdown.

## Handbuch-Regeln

- `liquidität.md` › Liquiditäts-Sweep — Mechanismus, Inducement-Stufen: gelten unverändert für beide Arten.
- `dob-setup.md` › LS-Reaktion, LQ-Kandidaten und Gültigkeit: gelten unverändert. „Jüngster Sweep zuerst“ heißt in den Varianten: Ein interner Sweep kann einen älteren externen verdrängen. Diese Fälle listet der Bericht getrennt.
- `03-htf-bias.md` › M5-LS: Ein M5-LS entsteht mit bestandener LS-Reaktion und endet am Bruch des Sweep-Extrems. Gilt auch intern.
- Neu ins Handbuch (nach handbuch-check, zusammen mit der UI): „externer“ und „interner LQ-Sweep“ in `glossar.md` (Abschnitt Liquidität) und als kurze Definition in `liquidität.md`. Bisher gibt es dort keinen der Begriffe. Dass interne Sweeps Kraft geben, steht **nicht** drin, das entscheidet Philip nach den Zahlen.

## Abnahme

Tests zuerst:
1. Lib-Fall Gold 25.02.2026, Replay 16:00: 12:40 nur in `lsIntern`, 13:35 nur in `ls`.
2. 20 positive und 10 negative Beispiele in `strukturAnalyse.cases.js`, M5 und 1H, aus allen vier Assets. Negativ: Level steht im Swing-Zickzack (also extern), LS-Reaktion OUT oder offen, Sweep-Extrem gebrochen, Spread Hour, Level nach den Gültigkeitsregeln ungültig.
3. Nichts kaputt: Die Ausgabe mit `mitIntern` ist nach Wegnehmen von `lsIntern` gleich der ohne Option. Ohne Option fehlt das Feld. Zusätzlich lokal alt gegen neu über mindestens einen Monat je Asset, M5 und 1H: 0 Abweichungen.
4. Setup: Ohne Messoption sind die Ergebnisse gleich wie auf main. Mit Option trägt ein interner Sweep (Testfall US500 28.10.2026).
5. Schalter: Standardwerte, Übernahme des alten Speicherstands (auch „aus“), extern und intern unabhängig, H4 unverändert.
6. Pins: interner Sweep ist pinnbar, im Cockpit wählbar, altes Label und alter v1-Stand bleiben lesbar.
7. Rechenzeit der Standard-Ausgabe höchstens 10 % über heute.

**Bestehende Tests, die sich durch die Umbenennung ändern müssen (bitte mit freigeben):** `test/analysePanel.test.js` (Liste der Beschriftungen und Standardwerte), `test/gegnerLs.test.js:34` (Schlüssel `lqSweeps` → `lqSweepsExtern`). Nur Namen und die neuen Schalter, keine fachliche Erwartung. Nachtrag, vom Mainchat am 19.12.2026 freigegeben: `test/h1Analyse.test.js` (55, 64), `test/m5Analyse.test.js` (64, 73) und `test/h4AnalysePins.test.js` (50) erwarten die Pin-Version wörtlich, dort nur `-analyse-v1` → `-analyse-v2`. Im Prototyp blieben 1022 Struktur-, Setup- und Lib-Tests unverändert grün.

Testlauf:
- Bericht je Asset: Trades, WR und Max-DD zuerst. Dann dazugekommen, weggefallen, geändert mit Win/Loss, als Liste mit Asset, Richtung, Datum, Entry-Zeit (Berlin) und Chart-Link. Verdrängungen getrennt.
- Die neun Mustertrades werden geprüft.

Aufteilung: Die Messoption samt Laufskript und ihrem Test (Punkt 4, zweiter Satz) liegt auf `claude/ls-intern-messung` und geht nicht mit der Anzeige auf main. Philip hat die Screenshots am 19.12.2026 abgenommen (vom Mainchat übermittelt): „int sweeps: passt“.

## Laufzeit

**Der Lauf kann starten, sobald die Erkennung und die Messoption stehen und ihre Tests grün sind**, parallel zu UI, Pins und Lib-Fällen. Er braucht nichts aus der Anzeige und lädt den Code beim Start, spätere Änderungen stören ihn nicht. Er läuft auf einem festgehaltenen Commit. Ändert sich die Erkennung danach noch, wird er wiederholt.

Probelauf mit dem Prototyp, ein Monat, alle drei Varianten zusammen:

| Asset | Monat | Zeit | Basis | Variante 1 | Variante 2 |
|---|---|---|---|---|---|
| Gold | Februar | 22 s | 2W / 1L | 2W / 1L | 2W / 1L |
| GBP | Oktober | 126 s | 1W / 6L | 1W / 6L | 1W / 6L |
| EUR | Oktober | 88 s | 3W / 2L | 3W / 2L | 3W / 2L |
| US500 | Oktober | 23 s | 2W / 5L | 2W / 6L | 2W / 6L |

- Hochgerechnet auf 02.01.–18.12.2026: Gold und US500 je rund 5 min, EUR 18 min, GBP 25 min. Vier Jobs parallel mit niedriger Priorität: **rund 30 min**. Abbruch und Meldung ab 60 min.
- Speicher im Monatslauf 0,5 bis 1 GB je Job, frei waren 15 GB. Unter 4 GB frei laufen weniger Jobs.
- Nur betroffene DOBs neu zu rechnen lohnt bei 30 min nicht, und Verdrängungen wären damit leicht zu übersehen.
- **Vorschau, kein Ergebnis:** In diesen vier Monaten kam ein Trade dazu (US500 Long 28.10.2026, Entry 14:19, Loss). Bei einem weiteren (Gold Long 25.02.2026, Entry 16:33) wurde nur der tragende Sweep verdrängt, der Trade blieb. Variante 2 änderte gegenüber Variante 1 nichts. Im Jahr ist also eher mit wenigen zusätzlichen Trades zu rechnen.
