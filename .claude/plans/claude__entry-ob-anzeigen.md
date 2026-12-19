# entry-ob-anzeigen: echten Entry-OB am DOB-Trade speichern und im Chart zeigen

## Wortlaut → Verständnis → Ergänzung

| Zitat | Was gebaut wird | Was der Umsetzer ergänzt |
|---|---|---|
| Frage: „Soll der Chart bei jedem Trade den OB zeigen, an dem wirklich eingestiegen wurde?“ Philip: „Ja, anzeigen“ | Öffnet man einen Trade im Chart und war der Einstieg nicht an OB2, kommt eine Box „Entry-OB 12:50“ dazu. | War der Einstieg an OB2, kommt keine Box. Die Box geht vom Start des OB bis zum Entry, Farbe und Rahmen wie OB1/OB2. |
| (dieselbe Antwort) | Jeder Trade speichert Startzeit, Ober- und Unterkante seines Entry-OB, auch wenn es OB2 ist. | Die Trades selbst ändern sich nicht. Keine neue Regel. |
| Mainchat: „Nachtrag für Läufe v9 und v14 aller vier Assets, ohne neu zu füllen“ (sinngemäß) | Die 370 vorhandenen Trades bekommen nur dieses eine Feld. | Ältere Läufe bleiben ohne Feld und zeigen keine Box. |
| – | Die Seitenleiste „DOB Setup Checklist“ nennt beim neuen OB ebenfalls den Entry-OB. | Heute steht dort bei diesen 30 Trades der OB2-Retest, die OB2-Bestätigungskerze und „ferne OB2-Kante“. Das ist falsch und widerspräche der Box. **Bitte mit freigeben oder streichen.** |

OB1 und OB2 zeichnet der DOB-Indikator. Ein Sprung aus der Statistik lässt seinen Schalter, wie er ist. Ist er aus, steht die
Entry-OB-Box allein. Daran ändert der Plan nichts.

## Wiederverwendet

- Feld `entryOb` aus `checkLqSweepDobSetup` (`src/tradeSetup3LqSweep.js`) und `sessionEntries` (`src/tradeSetup3.js`). Keine zweite Erkennung.
- `t.chart.secondOrderBlock` in `scripts/dobTradeSetupsFill.mjs`: trägt den Entry-OB schon, beide Setups.
- jsonb-Spalte `features` in `dob_trade_setups`; Schlüssel nur in `src/dobTradeFeatures.js`. RPC, Chart-Abfrage und Statistik lesen und schreiben sie schon.
- `renderDobTrade` (`src/dobTradeRendering.js`) mit `OrderBlockPrimitive`; Farbe `dobConfirmed` wie `renderDoubleOrderBlocks`.
- `frame` und `ChecklistOrderBlock` in der DOB Setup Checklist (`src/dobSetupChecklist.js`).

## Neu gebaut

- `src/dobTradeFeatures.js`: Schlüssel `entry_ob` = `{start_time, top, bottom}`, dazu eine Funktion zum Schreiben und eine zum Lesen.
  Die Lesefunktion gibt null zurück, wenn das Feld fehlt oder der Entry-OB = OB2 ist. Diese Prüfung steht nur dort.
- `scripts/dobTradeSetupsFill.mjs`: schreibt das Feld für Trade-Setup-3.0-Läufe (eine Zeile). Neue Läufe haben es damit von selbst.
- `src/dobTradeRendering.js`: die Box. `src/dobSetupChecklist.js`: Rahmen und die drei Textstellen.
- Keine der sechs Dateien der Session `claude/ls-intern` wird berührt.

**Schema:** keine neue Spalte, keine Schemaänderung. Eine eigene Spalte brächte nichts, gefiltert wird nach dem Feld nicht.

**Nachtrag:** eine Migration in `supabase/migrations/` mit 370 festen Werten (Trade-ID → `entry_ob`).
- `update … set features = features || jsonb_build_object('entry_ob', …)`, sonst keine Spalte.
- Wächter in derselben Transaktion: andere Zahl als 370 geänderter Zeilen → Abbruch, nichts geschrieben.
- Ausgeführt wird sie mit `npx supabase db push`, erst nach Freigabe und vorher angesagt.

**Werte (schon gerechnet, nur lesend):**
- LQ-Sweep v14 am Code-Stand `3b79f231`. Das ist der letzte vor `9190ff61` („1H inducement no longer lifts …“, 12:50 Uhr), der die Trades ändert. Die Läufe wurden 11:32 bis 12:32 Uhr geschrieben.
- Was sich zwischen Gold-Lauf und `3b79f231` in der Rechnung änderte, betrifft nur US500.
- HTF-OB v9 aus den Rohdateien der Jahressuche, aus denen der Lauf gefüllt wurde.
- Ein Trade zählt nur als gefunden, wenn Richtung, Entry-Zeit, Entry, SL und OB2 gleich sind (bei v14 auch OB1).

| Asset | HTF-OB v9 | LQ-Sweep v14 | davon Entry-OB ≠ OB2 |
|---|---|---|---|
| Gold | 46 von 46 | 27 von 27 | 13 |
| GBPUSD | 30 von 30 | 62 von 62 | 9 |
| EURUSD | 42 von 42 | 67 von 67 | 6 |
| US500 | 29 von 29 | 67 von 67 | 2 |

Kein Trade bleibt leer, auch Gold Short 29.09. 17:51 ist dabei. Die 30 Trades mit neuem OB sind dieselben wie in der Recherche, alle aus LQ-Sweep.
Skript und Werte liegen im Notizordner unter `entry-ob/`.

**Rückweg:** `update dob_trade_setups set features = features - 'entry_ob'` für dieselben Läufe. Ohne Feld zeigt der Chart dasselbe wie heute.

## Handbuch-Regeln

- `trading/dob-setup.md`, „Offene FVG nach dem Bruch (Trade-Setup 3.0)“: es gilt der obere OB, „auch wenn er nach OB2 entstand“. Genau diesen OB zeigt die Box. Keine Regel ändert sich, keine Handbuch-Änderung.
- `CLAUDE.md`, „Neuer Chart-Indikator oder neues Chart-Objekt … anpinnen und im Trade-Setup-Cockpit auswählen“: Der Entry-OB ist ein normaler M5-OB, kein neuer Objekttyp.
  Geprüft wird im Browser, ob der OB 12:50 über die vorhandene M5-OB-Anzeige anpinnbar und auswählbar ist. Geht das nicht, melde ich es, statt einen zweiten Weg zu bauen.

## Abnahme

Tests zuerst, bestehende Spec-Tests bleiben unverändert.
- Positiv: Gold Long 21.04. Entry 13:06 → genau eine Box „Entry-OB 12:50“, 4.785,42 bis 4.787,78, Ende am Entry.
- Negativ: derselbe Trade mit Entry-OB = OB2 → keine Box. Ohne Feld (alter Lauf) → keine Box.
- Checklist: mit neuem OB Rahmen „Entry-OB (12:50)“, Bestätigungskerze 13:05, SL an der fernen Kante des Entry-OB; mit OB2 Text wie bisher.
- Fill mit `--dry --days 2026-04-21 --dump`, vorher und nachher: einziger Unterschied ist `entry_ob`.
- Nachtrag per SQL: Zeilenzahl je Lauf gleich, Prüfsumme über alle Spalten ohne `entry_ob` vorher und nachher gleich, 370 Zeilen mit Feld, 30 davon ≠ OB2.
- Browser: Screenshot des Gold-Falls an den Mainchat, bevor die Anzeige auf main kommt. Dazu ein Trade mit Entry an OB2 ohne Box.
  Für den Screenshot vor dem Nachtrag setze ich das Feld nur lokal im Browser.
- Reihenfolge: Freigabe, Tests, Code, Screenshot, Philips Abnahme, Review, Push, Nachtrag, Nachzählung.

## Laufzeit

- Entry-OBs rechnen: erledigt, 39 s Gold, 128 s GBPUSD, 110 s EURUSD, 63 s US500, ein Job mit niedriger Priorität.
- Nachtrag: unter 1 Minute. Fill-Vergleich für einen Tag: rund 2 Minuten, zweimal.
- Dauert etwas länger als das Dreifache, breche ich ab und melde es.
