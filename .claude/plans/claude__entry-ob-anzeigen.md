# entry-ob-anzeigen: echten Entry-OB am DOB-Trade speichern und im Chart zeigen

Freigabe: 19.12.2026, Mainchat local_b26bc463-d306-41b8-ba47-9bf6967c35e5, Plan .claude/plans/claude__entry-ob-anzeigen.md, Stand 1a16210c. Auflagen: Checklist mitkorrigieren ja; kein Nachtrag für HTF-OB v9 und LQ-Sweep v14, es zählt v15; Speichern als eigener Commit zuerst auf main, danach Meldung an local_15a5c624; Nachtrag für v15 freigegeben, falls der Lauf vorher geschrieben ist; Anzeige erst nach Philips Abnahme. (per Nachricht erteilt, vom Umsetzer eingetragen)

## Wortlaut → Verständnis → Ergänzung

| Zitat | Was gebaut wird | Was der Umsetzer ergänzt |
|---|---|---|
| Frage: „Soll der Chart bei jedem Trade den OB zeigen, an dem wirklich eingestiegen wurde?“ Philip: „Ja, anzeigen“ | Öffnet man einen Trade im Chart und war der Einstieg nicht an OB2, kommt eine Box „Entry-OB 12:50“ dazu. | War der Einstieg an OB2, kommt keine Box. Die Box geht vom Start des OB bis zum Entry, Farbe und Rahmen wie OB1/OB2. |
| (dieselbe Antwort) | Jeder Trade speichert Startzeit, Ober- und Unterkante seines Entry-OB, auch wenn es OB2 ist. | Die Trades selbst ändern sich nicht. Keine neue Regel. |
| Mainchat: „Nachgetragen werden die neuen Läufe HTF-OB v10 und LQ-Sweep v15, nicht v9 und v14.“ | Ist das Feld vor dem Füllen auf main, schreibt der Lauf es selbst und ich prüfe nur nach. Sonst Nachtrag, nur dieses eine Feld. | Das Speichern geht zuerst auf main, die Anzeige erst nach Philips Abnahme. So schafft es der Lauf am ehesten selbst. |
| Mainchat: „keine Migration für v9 und v14 […] Es zählt v15.“ | Nur LQ-Sweep v15 bekommt das Feld, vom Lauf selbst oder per Nachtrag. | Neue HTF-OB-Läufe (v10, falls er kommt) schreiben es ohnehin selbst. |
| Mainchat: „für alte Läufe ohne Feld zeigt der Chart einfach keine zusätzliche Box“ | LQ-Sweep v14 und HTF-OB v9 und älter bleiben unverändert und zeigen keine Box. | – |
| – | Die Seitenleiste „DOB Setup Checklist“ nennt beim neuen OB ebenfalls den Entry-OB. | Heute steht dort bei diesen 30 Trades der OB2-Retest, die OB2-Bestätigungskerze und „ferne OB2-Kante“. Das ist falsch und widerspräche der Box. |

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
- `scripts/dobTradeSetupsFill.mjs`: schreibt das Feld für Trade-Setup-3.0-Läufe (eine Zeile im Zeilenbau, dazu der Import). Die RUNS-Einträge fasse ich nicht an, dort legt die Session local_15a5c624 v10 und v15 an.
- `src/dobTradeRendering.js`: die Box. `src/dobSetupChecklist.js`: Rahmen und die drei Textstellen.
- Keine der sechs Dateien der Session `claude/ls-intern` wird berührt.

**Schema:** keine neue Spalte, keine Schemaänderung. Eine eigene Spalte brächte nichts, gefiltert wird nach dem Feld nicht.

**Nachtrag (nur falls v15 ohne das Feld geschrieben wurde):** eine Migration in `supabase/migrations/` mit festen Werten (Trade-ID → `entry_ob`).
- `update … set features = features || jsonb_build_object('entry_ob', …)`, sonst keine Spalte.
- Wächter in derselben Transaktion: andere Zahl geänderter Zeilen als erwartet → Abbruch, nichts geschrieben.
- Ausgeführt wird sie mit `npx supabase db push`, freigegeben, vorher kurz angesagt.
- Werte: am Code-Stand des neuen Laufs, nur an den Tagen mit Trades.
  Gefunden heißt: Richtung, Entry-Zeit, Entry, SL, OB1 und OB2 gleich. Nicht Gefundenes bleibt leer und wird genannt.

Der Weg ist an v9/v14 nur lesend erprobt: 370 von 370 Trades wiedergefunden, 30 davon mit anderem OB als OB2, alle LQ-Sweep.
Das Skript liegt im Notizordner unter `entry-ob/`. In v9 und v14 wird nichts geschrieben.

**Rückweg:** `update dob_trade_setups set features = features - 'entry_ob'` für die v15-Läufe. Ohne Feld zeigt der Chart dasselbe wie heute.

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
- v15 per SQL: jede Zeile hat das Feld, der SL liegt an der fernen Kante des Entry-OB, Zahl der Trades ≠ OB2 je Lauf.
  Bei einem Nachtrag zusätzlich: Zeilenzahl und Prüfsumme über alle Spalten ohne `entry_ob` vorher und nachher gleich.
- Browser: Screenshot des Gold-Falls an den Mainchat, bevor die Anzeige auf main kommt. Dazu ein Trade mit Entry an OB2 ohne Box.
  Für den Screenshot setze ich das Feld nur lokal im Browser.
- Reihenfolge: Freigabe → Speichern (Tests, Code, Review, Push) → Anzeige (Tests, Code, Screenshot, Philips Abnahme, Review, Push) → v15 prüfen oder nachtragen.

## Laufzeit

- Jetzt keine eigenen Rechenjobs außer dem Fill-Vergleich für einen Tag (rund 2 Minuten, zweimal).
- Nachtrag, falls nötig: rund 6 Minuten Rechnen nach dem Ende der Jahresläufe, ein Job mit niedriger Priorität (gemessen an v9/v14). Schreiben unter 1 Minute.
- Dauert etwas länger als das Dreifache, breche ich ab und melde es.
