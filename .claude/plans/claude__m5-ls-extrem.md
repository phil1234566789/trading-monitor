# M5-LS lebt, bis sein Sweep-Extrem bricht

Branch `claude/m5-ls-extrem`, Basis `6368a396`. Brain-Task „M5-LS lebt bis sein Sweep-Extrem bricht (statt bis zum Schluss jenseits des Levels)“.

Freigabe: 19.12.2026 Mainchat (DOB TRades) — Plan c74309ee darf gebaut werden. Auflagen: im EUR-Test nur den fünften LS (Tief 29.10. 15:35, verbraucht) aufnehmen, Testnamen anpassen, im Bericht nennen; „Docht“ ist Auslegung des Lib-Begriffs und steht im Test nicht als Philips Zitat; am `entryOb` vom 25.02. nichts ändern; wird sonst ein Spec-Test oder Mustertrade rot, nicht pushen, sondern melden. (per Nachricht erteilt, vom Umsetzer eingetragen)

Freigabe: 19.12.2026 Mainchat (DOB TRades), Nachtrag zum Stand 18b18da3 — Push auf main, sobald der Vermerk für den gepushten Commit ohne Befund vorliegt und die Branch-CI grün ist. Zu den zwei LS-Enden auf M5 (Sweep-Extrem in Anzeige, Kraft und Setup, Schluss jenseits des Levels in der POI-Ausnahme): „Jetzt so live.“ Die POI-Ausnahme bekommt danach dasselbe Ende, als eigener Nachtrag m5-ls-extrem-poi. Aussage zu den Alarmen: Korrektur angenommen. `trade-from-poi.md` nicht anfassen, anderer Begriff. Testname 09.06. Entry 21:34 im Nachtrag berichtigen. (per Nachricht erteilt, vom Umsetzer eingetragen)

## Wortlaut → Verständnis → Ergänzung

| Philip (wörtlich) | Was gebaut wird | Was ich ergänze |
|---|---|---|
| 19.12.2026 auf „Soll ein M5-LS künftig leben, bis sein Sweep-Extrem bricht, oder bleibt es beim Schluss jenseits des Levels?“: „ja schon. das sweep extrem.“ | Nach bestandener LS-Reaktion endet ein M5-LS erst, wenn sein Sweep-Extrem bricht. Ein Schluss jenseits des Levels beendet ihn nicht mehr. | **Bruch heißt Docht:** Es reicht, dass eine Kerze das Extrem überschreitet. So rechnet die Lib schon (`sweepExtremeBrokenAt`: `high > Extrem` bzw. `low < Extrem`), auch für „Extrem hält“ im LQ-Sweep-Setup. |
| | | Die Regel ist damit nicht nur lockerer: Ein Docht über das Extrem, der wieder vor dem Level schließt, beendete den LS bisher nicht, jetzt schon (Gold-Low 11.02. 06:55, Docht um 14:30). |
| | | Ist das Extrem noch nicht bestätigt (es braucht zwei Folgekerzen), kann es nicht gebrochen sein, der LS lebt. |
| 07.12.2026: „Ja, (a) + main“ (Schluss jenseits des Levels) | Wird ersetzt. | Das Sweep-Extrem stand damals nicht zur Wahl (laut Auftrag). |

Unverändert: Status IN, `ersetzt`, `verbraucht`, 4H/1H (`gehalten`), POI-LS-Regel.

## Umgestellter Test (freigegeben)

`test/m5KraftVerbraucht.test.js`, EUR 02.11. 15:00, 15:10 und 15:35, wird rot. Der Test erwartet genau vier gezeigte LS (Tiefs vom 28.10.). Neu lebt ein fünfter: Tief 29.10. 15:35 (1,11415), Sweep 30.10. 15:00, Extrem 1,11361 hält. Bisher beendete ihn die Kerze 30.10. 16:05 mit einem Schluss 0,9 Pip unter dem Level.
Philips Aussage in diesem Test bleibt wahr: Die vier Tiefs sind verbraucht, beide Targets neutral. Auch der fünfte ist verbraucht, er zählt also nicht.
Der Test prüft den Verbrauch, nicht direkt das alte Ende, und trägt „Nie aufweichen“. Deshalb stelle ich ihn nur mit Freigabe um. Vorschlag: den fünften LS in die erwartete Liste aufnehmen, alles andere bleibt.

## Wiederverwendet

- `reaktion.extremGebrochen` aus `lsReaktionM5` (`src/chartTechnik/structure2/h4Analyse.js`), Quelle `evaluateLiquiditySweepReaction` / `sweepExtremeBrokenAt` (`src/chartTechnik/liquiditySweepReaction.js`).
- Fall-Format `stand(...)` in `src/chartTechnik/strukturAnalyse.cases.js`.

## Neu gebaut

- Keine neue Funktion. Im M5-Filter von `strukturAnalyse` ersetzt `l.reaktion.extremGebrochen == null` die Prüfung mit `schlussZurueck`.
- Kerzen Gold M5 ab 24.02.2026 als Fall-Daten (`src/chartTechnik/caseCandles/`). Diese Tage gibt es dort noch nicht.
- Texte zum alten Ende anpassen: Kommentar in `h4Analyse.js` und `h4Poi.js`, Doku und Fall-Texte in `strukturAnalyse.cases.js`, Tooltip „LQ-Sweeps“ in `useAnalyseToggles.js`, Kommentare in `test/m5GegenKraftBeiLs.test.js`.
- Die Beispiel-Skripte `analysis/m5-ls-reaktion/m5LsBeispiele.mjs` und `m15KantenBeispiele.mjs` rechnen das alte Ende selbst nach (`tod`). Sie nehmen künftig `extremGebrochen`. Nicht neu ausgeführt.

## Handbuch-Regeln

- `trading/00-trading-steps/03-htf-bias/03-htf-bias.md`, „M5: wahrscheinlich ist die Seite mit mehr LS“: „und bleibt es bis zum Schluss jenseits des Sweep-Levels“ → „und bleibt es, bis ein Docht sein Sweep-Extrem überschreitet“. Vorher `handbuch-check`.
- `trading/dob-setup.md`, „LS-Reaktion“ (Sweep-Extrem = erster M5-Pivot ab der Touch-Kerze): unverändert, wird verlinkt.

- `trading/trade-from-poi.md`, „Ende der Dealing Range“: Der POI ist tot, wenn der Preis hinter dem Sweep-Extrem **schließt**. Das betrifft den Start-POI einer Dealing Range, nicht den LS als Kraft. Nicht geändert, dem Mainchat gemeldet.

## Wirkung

- **M5-Wahrscheinlichkeit:** zählt die lebenden, nicht verbrauchten LS je Seite, kann also kippen. Beispiel Gold 25.02. 17:00: bisher Long wahrscheinlich, neu neutral, weil die Hochs 09:35 und 11:00 weiterleben (Extrem 5202,63).
- **LQ-Sweep + DOB:** Die Kraftquelle nimmt nur lebende M5-LS, es kommen also DOBs dazu und es können welche wegfallen. Alarme ändern sich nicht: Keine Edge Function ruft `strukturAnalyse` oder das LQ-Sweep-Setup auf, der `dob-watcher` prüft mit `checkDobTradeSetup`. (Die erste Fassung behauptete das Gegenteil.)
- **Spread Hour:** Kerzen, die die Analyse ignoriert, beenden einen LS nicht mehr. `extremGebrochen` rechnet ohne sie, der alte Schluss rechnete mit ihnen.
- **M5-POI:** Die POI-Ausnahme (Runde 7) bleibt laut Auftrag wie sie ist. Dort endet ein LS auf M5 weiter beim Schluss jenseits des Levels (`gehalten` in `h4Analyse.js`, `h4Poi.js`), in Anzeige, Kraft und Setup am Sweep-Extrem.
- **Suchrichtung:** nicht betroffen. `m5Suchrichtung` liest nur LS von 1H und 4H.
- **Gold Long 25.02. 15:42 (nur geprüft):** weiterhin kein LQ-Sweep-Trade. Das DOB (OB1 02:00, OB2 12:25) scheiterte bisher an `ob1Retest`, weil der LS fehlte. Neu fehlt nur noch `entryOb`: Der M5-BOS kam um 12:55, sein BOS-OB 12:55 (5171,97–5176,28) entstand nach OB2 und hat Vorrang. Der Entry läge aber an OB2.
- Schon gespeicherte Läufe ändern sich nicht, sie sind damit nach alter Regel gerechnet.

## Abnahme

Tests vor dem Code, Gold M5 (Berlin), mit Philips Zitat:
- Low 25.02. 03:50 (5166,16), Sweep 12:10, Extrem 5154,68: lebt um 15:40 und 15:45, obwohl die Kerze 15:35 bei 5159,72 unter dem Level schließt.
- Gegenfall am selben LS: Die Kerze 21:55 läuft bis 5144,68 unter das Extrem, um 22:00 ist er weg.
- Docht genügt: Low 11.02. 06:55 (5046,00), Sweep 09:30, Extrem 5045,40. Die Kerze 14:30 läuft bis 5018,41 und schließt bei 5049,28 über dem Level. Um 14:30 lebt der LS, um 14:35 nicht mehr. (Das Beispiel 25.02. 15:35 aus der ersten Fassung belegt das nicht: Dort beendet schon `ersetzt` den LS.)

Probelauf mit der Änderung in einer Wegwerf-Kopie: 163 betroffene Testdateien, 2048 Tests grün, 3 rot (nur die oben genannten). XAU 17.11. (LS 10:45) und die Mustertrade-Tests sind grün.

Danach Screenshot Gold M5, 25.02. 15:45, Schalter LQ-Sweeps an.

## Laufzeit

Entfällt, kein Lauf und keine Jahresmessung.
