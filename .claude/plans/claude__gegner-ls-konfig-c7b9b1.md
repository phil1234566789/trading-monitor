# gegner-ls-konfig: Gegner-LS als Sperre in der Setup-Konfiguration

## Wortlaut → Verständnis → Ergänzung

| Zitat | Was gebaut wird | Was der Umsetzer ergänzt |
|---|---|---|
| „LS als anti confluence: Können wir das "wie immer" als Konfig erweiterung bauen?“ | Schalter „Gegner-LS“ je Asset und POI-Art: **Aus** · **Aus Gegenbewegung** · **Jeder jüngere**. Daneben je Stufe Winrate und Max-DD. | Start: Aus. Fehlt einem alten Lauf das Merkmal, sperrt nichts und der Abschnitt ist ausgeblendet. |
| „Abschnitt Anti confluence auf der Statistik seite > Konfiguration“ | Neuer Abschnitt „Anti-Confluence“, nur mit diesem Schalter. | Bestehende Schalter bleiben, wo sie sind. |
| „wir wollen ja long und brechen dort zwangsläufig höhere pivots. die Gegner LS die ich meine kommen von einer bärischen bewegung (im Long Fall)“ | „Aus Gegenbewegung“: Der Pivot des Gegner-LS liegt im internen M5-Schenkel gegen den Trade. Der Startpunkt des Schenkels zählt nicht. | Es entscheidet nur **ein** LS: der mit dem jüngsten Sweep, bei gleicher Kerze das äußerste Level. Das ist die violette Linie im Chart. |
| „dass es etwas langsam ist, wenn wir auf den M5 OB warten. fürs erste ok“ | Nur LS mit bestandener LS-Reaktion beim Entry. | Ein schon verbrauchter LS zählt nicht. |
| Zugesagt: „jünger als der eigene Sweep“ | LQ-Sweep: Gegner-Sweep nach dem eigenen Sweep. HTF-OB: Gegner-Sweep nach dem Retest des 1H-OB. | Frage (a), siehe unten. |
| Zugesagt: „normaler Sperrgrund“ | Erst sperrt die Konfig, dann gilt „Position läuft noch“. Ein gesperrter Entry öffnet keine Position. | Kein späterer Entry rückt nach. Alarme unverändert. |

### (a) „Jünger“ beim HTF-OB
Bezug ist die Retest-Kerze des 1H-OB. Sie ist dort das, was beim LQ-Sweep der eigene Sweep ist: der Moment, in dem die Kraftquelle anspringt.
Grenze: Gespeichert ist der Beginn der 1H-Kerze. Ein Gegner-Sweep in derselben Stunde, aber vor der Berührung, gilt als jünger.

Nachgestellt an v9/v14, jede Zeile gezählt, Stufe „Aus Gegenbewegung“:

| | früher | jetzt |
|---|---|---|
| LQ-Sweep | 0 Wins / 6 Losses | **0 / 6**, gleich |
| HTF-OB | 7 Wins / 1 Loss | **7 / 3** |

Die drei HTF-Losses: Gold Short 15.07. 19:40, EUR Short 15.10. 15:21, US500 Long 30.11. 18:51. Die letzten beiden sind spätere Entries
nach einem Win mit demselben Gegner-LS. Die längere Lebensdauer der M5-LS erklärt die zwei zusätzlichen nicht: Mit dem alten Code-Stand
(6368a396) sind dieselben Gegner-LS da. Ob die frühere Zählung Wiederholungen weggelassen hat, kann ich nicht belegen.

### (b) Kenntnisstand
- LS: Stand der Kette beim Entry (nur geschlossene Kerzen), LS-Reaktion schon bestanden.
- Schenkel: nur Segmente, die beim Schluss der Sweep-Kerze bekannt waren (`knownAt`), auch die rückwirkenden. Mit Kenntnisstand Entry kommt an v9/v14 dasselbe heraus.

### (c) Mustertrades
Alle zehn sind in v9/v14 enthalten. **Keiner** wird gesperrt, in keiner der zwei Stufen.

### (d) Wie das Merkmal in die Läufe kommt
- Neue Läufe schreiben es selbst (eine Zeile im Fill).
- Nachtrag für LQ-Sweep v15 und den dann aktuellen HTF-OB-Lauf (v10, sonst v9), vier Assets, sobald v15 steht.
- Ein Skript liest die gespeicherten Trades, rechnet nur die Kette zum Entry und erzeugt eine Migration mit festen Werten (Trade-ID → `gegner_ls`).
- Die Migration ändert nur `features || jsonb_build_object('gegner_ls', …)`. Wächter: andere Zeilenzahl als erwartet → Abbruch.
- Rückweg: `features - 'gegner_ls'`.

### Was der Schalter an v9/v14 bewirkt
Vorläufig, Winrate / Max-DD bei 2R und einer Position, ohne weitere Filter:

| | Aus | Aus Gegenbewegung | Jeder jüngere |
|---|---|---|---|
| Gold LQ-Sweep | 46,2 % / 4 R | 48,0 % / 4 R | 47,8 % / 4 R |
| GBP LQ-Sweep | 23,5 % / 20 R | 25,0 % / 17 R | 25,0 % / 17 R |
| EUR LQ-Sweep | 22,0 % / 21 R | 22,0 % / 21 R | 21,7 % / 20 R |
| US500 LQ-Sweep | 32,7 % / 12 R | 33,3 % / 12 R | 34,8 % / 10 R |
| Gold HTF-OB | 37,2 % / 10 R | 33,3 % / 12 R | 35,1 % / 10 R |
| GBP HTF-OB | 33,3 % / 7 R | 33,3 % / 7 R | 33,3 % / 7 R |
| EUR HTF-OB | 25,7 % / 15 R | 21,2 % / 18 R | 18,8 % / 18 R |
| US500 HTF-OB | 70,0 % / 1 R | 68,4 % / 2 R | 66,7 % / 2 R |

Beim LQ-Sweep hilft er leicht, beim HTF-OB schadet er eher. Genau dafür ist er je POI-Art getrennt.

## Wiederverwendet

- `istGegnerLs`, `strukturAnalyse(chain, {tf:'M5'}).ls` (`structure2/h4Analyse.js`), `levels.M5.intern.segments`. Kein zweiter LS-Erkenner.
- `gezeichneteLs` (`src/h4AnalyseRendering.js`): Ihre Auswahl „jüngster Sweep, dann äußerstes Level“ zieht in die Lib; Chart und Sperre nutzen dieselbe.
- `dobGuardrailReason`, `dobGuardrailsFromRow/ToRow`, `dobGuardrailsSummary` (`src/dobGuardrails.js`), Muster `counterCandlesMode` (Auswahl) und `counterFvg` (fehlendes Merkmal).
- `dobRowsGuardrailReasons` (`src/dobOnePosition.js`): unverändert, nur ein Test dazu.
- `configStats`, `catOpen`, Radio-Auswahl in `DobSetupConfigPanel.vue`.
- `t.kraftquelle.retestZeit` und die Kette `ts3.k.kette(entryTime)` in `scripts/dobTradeSetupsFill.mjs`.

## Neu gebaut

- `src/chartTechnik/structure2/gegnerLs.js`: `juengsterLs(ls, typ)` (Auswahl aus dem Chart) und `gegnerLsStand(chain, {richtung, seit, asOf})`
  → `{zeit, preis, sweepZeit, stufe: 'gegenbewegung' | 'juenger'}` oder null. Gibt es noch nicht; `istGegnerLs` kennt nur die Seite, nicht Alter und Schenkel.
- `src/chartTechnik/gegnerLsStand.cases.js`: 20 positive, 10 negative Fälle, soweit vorhanden.
- Merkmal `features.gegner_ls` in `src/dobTradeFeatures.js`. Das alte `counter_ls` bleibt unberührt.
- Konfig-Feld `gegnerLsMode`, Spalte `gegner_ls_mode text not null default 'off'` mit Check auf die drei Werte. Sperrgrund `gegnerLs`, Text „Gegner-LS“.
- Texte für den neuen Grund: `dobAlarmLog.js`, `dobAlarm.js` (`WARN_TEXT`), `dobSetupChecklist.js` (`ANTI_REASONS`), Panel.
- Der Watcher liest die neue Spalte nicht und rechnet das Merkmal nicht. Alarme bleiben gleich.
- `analysis/gegner-ls/nachtrag.mjs` für den Nachtrag.

Konflikt möglich mit `claude/ls-intern` (ändert ebenfalls `h4AnalyseRendering.js`): vor dem Push origin/main nachziehen, dort nur eine Funktion betroffen.

## Handbuch-Regeln

- `trading/dob-setup.md`, „LS-Reaktion“: Nur mit bestandener Reaktion ist es ein LS. Eingehalten.
- `trading` `06-dealing-range-validieren.md`, „Anti-Confluences sammeln“: gegenläufige LQ-Sweeps sind Anti-Confluence. Passt.
- Die Regel „Gegner-LS aus der Gegenbewegung“ steht noch nicht im Handbuch. Nach Philips Abnahme kommt sie in `dob-setup.md` (Skill `handbuch-check`).

## Abnahme

Tests zuerst, bestehende Spec-Tests bleiben unverändert.
- Gesperrt bei „Aus Gegenbewegung“: Gold Short 17.12. 13:10.
- Nicht gesperrt bei „Aus Gegenbewegung“: Gold Long 19.02. 18:56, EUR Short 01.10. 09:00, US500 Long 27.08. 17:51, Mustertrade Gold Short 05.02. 20:06.
  Die ersten drei sind Wins und fallen bei „Jeder jüngere“ weg, so wie die Stufe gemeint ist.
- Kein Lookahead: Ein Segment, das erst nach dem Sweep bekannt wird, ändert das Ergebnis nicht.
- Konfig: Default aus, speichern und laden, ungültiger Wert → aus, fehlendes Merkmal sperrt nicht, jede Stufe sperrt das Richtige.
- Eine Position: Ein durch Gegner-LS gesperrter Entry öffnet keine, der nächste Entry zählt.
- Nachtrag: Zeilenzahl, Wins/Losses und Prüfsumme aller Spalten ohne `gegner_ls` vorher und nachher gleich.
- Chart: `gezeichneteLs` liefert dasselbe wie vorher (bestehende Tests).
- Screenshot „Anti-Confluence“ mit echten Zahlen an den Mainchat, bevor es live geht.

## Laufzeit

- Nachtrag: rund 5 Minuten für alle vier Assets, ein Job mit niedriger Priorität (gemessen an v9/v14). Über 15 Minuten breche ich ab und melde es.
- Schreiben unter 1 Minute.
