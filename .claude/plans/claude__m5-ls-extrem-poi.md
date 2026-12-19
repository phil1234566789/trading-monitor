# m5-ls-extrem-poi: Die POI-Ausnahme auf M5 nimmt dieselben LS wie Anzeige und Kraft

Freigabe: 19.12.2026 Mainchat (DOB TRades), Stand 582a48fd, mit der gemeinsamen LS-Liste, also samt bestandener LS-Reaktion als Anfang der Ausnahme; Variante A nicht. Begründung des Mainchats: Ein M5-LS entsteht laut Handbuch (03-htf-bias.md) erst mit bestandener LS-Reaktion, jeder Fachbegriff hat einen Wert. Das ist Anwendung von Philips Regel durch den Mainchat, kein neues Zitat von Philip. Bedingungen: 4H, 1H und Target-Ende unverändert; weichen Targets oder Wahrscheinlichkeit ab oder wird ein Spec-Test rot, nicht pushen, melden. (per Nachricht erteilt, vom Umsetzer eingetragen)

Freigabe: 19.12.2026 Mainchat (DOB TRades), ergänzter Plan 258a12f5 — Verbrauchte M5-LS tragen die POI-Ausnahme vorerst weiter: heutiges Verhalten, nicht Teil des Auftrags. Offen, keine Entscheidung von Philip; der Mainchat führt es als spätere Frage an ihn. Testfall Gold 11.02. 16:00 statt 04.02. 07:50 ist ok. (per Nachricht erteilt, vom Umsetzer eingetragen)

## Wortlaut → Verständnis → Ergänzung

| Zitat | Was gebaut wird | Was der Umsetzer ergänzt |
|---|---|---|
| Philip, M5-LS: „ja schon. das sweep extrem.“ | Ein M5-LS endet auch in der POI-Ausnahme erst, wenn sein Sweep-Extrem bricht. Ein Schluss jenseits des Levels beendet die Ausnahme auf M5 nicht mehr. | Docht als Bruch, wie `extremGebrochen`. Das ist Auslegung des Lib-Begriffs, nicht Philips Wortlaut. |
| Philip, Runde 7: „bis dieser LS gebrochen ist oder das target erreicht worden ist“ | Das Ende am Target bleibt. 4H und 1H bleiben beim Schluss jenseits des Levels. | – |
| Mainchat: „Auch die POI-Ausnahme auf M5 nimmt dasselbe LS-Ende.“ | Die POI-Rechnung bekommt auf M5 die Liste `ls`, die auch Anzeige und Kraft nehmen, statt einer eigenen Auswahl. | **Zu entscheiden:** Damit gilt auch derselbe Anfang. Die Ausnahme braucht dann eine bestandene LS-Reaktion, heute reicht ein Sweep, dessen Level hält. Begründung und Gegenvariante unten. |
| Mainchat: „Testname 09.06. Entry 21:34: im Nachtrag berichtigen, nur den Namen, nicht die Erwartung.“ | Neuer Name: „der LS 18:35 ist OUT (die Kerze 19:40 bricht sein Sweep-Extrem vor dem Umkehr-OB), kein LS trägt, kein Treffer“. | – |

**Unterschied zur Kraft (bestehendes Verhalten, offene Frage an Philip, keine Entscheidung von ihm):** Die Kraft zählt verbrauchte LS nicht, die POI-Ausnahme läuft mit ihnen weiter wie bisher. Handbuch: Die Ausnahme endet mit dem Bruch des LS oder am Target; „Kraft nicht verbraucht“ steht bei der Sperre des Gegen-Targets und beim Zählen der LS je Seite, nicht bei der Ausnahme. Beispiel Gold 25.02.2026 06:30: LS 02:55 verbraucht, Trend-POI trotzdem der flache OB 06:00. Laut Review 43 von 2425 Ständen der Fall-Kerzen.

**Warum die ganze Liste und nicht nur das Ende (Variante A):**
- Handbuch: Die Ausnahme gilt, „solange der LS die aktuelle Kraftquelle ist“. Kraftquelle ist ein M5-LS erst mit bestandener Reaktion.
- Ein Sweep ohne bestandene Reaktion hat oft kein Sweep-Extrem. Variante A könnte ihn nie beenden. Gold 03.02. 04:00: kein einziger gültiger LS, A gäbe trotzdem die Ausnahme.

## Wiederverwendet

- `ls` aus `strukturAnalyse` (`src/chartTechnik/structure2/h4Analyse.js`): Reaktion IN, Sweep-Extrem hält, nicht ersetzt.
- `poiStand` (`src/chartTechnik/structure2/h4Poi.js`): Ablauf, Target-Ende und Fib-Regel bleiben.

## Neu gebaut

Keine neue Funktion.
- `h4Analyse.js`: `(reaktion ? pivotLs.filter(gehalten) : ls)` wird zu `ls`. `gehalten` gilt danach nur noch für 4H und 1H.
- `h4Poi.js`: Die Prüfung auf den Schluss jenseits des Levels entfällt für LS mit `reaktion` (M5). Die Liste enthält nur LS, deren Extrem zum Stand hält.
- Kommentare an beiden Stellen angepasst.

## Handbuch-Regeln

- `trading/00-trading-steps/03-htf-bias/03-htf-bias.md`, „Fib-Schwelle 0,382 — OB ja, LS nein“: passt, keine Änderung.
- Ebenda „M5: wahrscheinlich ist die Seite mit mehr LS“: LS ab bestandener Reaktion bis zum Bruch des Sweep-Extrems. Gilt dann überall auf M5.
- Kein Spec-Zitat von Philip widerspricht. Das Zitat in `test/structure2H4Poi.test.js` (EUR 30.09. 19:00) gilt dem H1, dort ändert sich nichts.

## Wirkung (Probelauf in einer Wegwerf-Kopie)

- **Rote Tests: keine.** 169 Testdateien, 2091 grün, für den heutigen Stand, A und B gleich.
- **Gold 02.02. bis 20.02., 4127 M5-Stände:** Der Trend-POI ist an 72 Ständen anders (A: 117). Targets und Wahrscheinlichkeit sind an allen Ständen gleich.
- Andere Assets nicht verglichen, für den Vergleich fehlen lokal deren Session-Dateien.
- Der Trend-POI ist eine Zeichnung im Chart und das gespeicherte DOB-Merkmal `trend_poi`. Setups, Suchrichtung und Alarme lesen ihn nicht. Bereits gespeicherte Merkmale bleiben nach alter Regel.

## Abnahme

Neue Fälle, vor dem Code geschrieben:
- **Positiv:** Gold 04.02.2026 07:55. Die Tiefs 05:20 (5055,86) und 06:35 (5068,96) sind gesweept, Kerzen schließen unter beiden Levels, das Sweep-Extrem 5050,68 hält, Umkehr-OB 07:45. Soll: Trend-POI ist der OB 07:45 (5060,20–5070,90). Heute: OB 01:05.
- **Negativ, Reaktion OUT:** Gold 11.02.2026 16:00. Die Kerze 14:30 bricht das Extrem des LS 06:55, die von ihr geholten Tiefs sind OUT. Soll: Trend-POI ist der OB 06.02. 21:50, nicht der flache OB 15:50 wie heute. (Ersetzt den ersten Vorschlag 04.02. 07:50: Der war schon vorher grün und prüfte die offene Reaktion nicht.)
- **Negativ, ersetzter LS:** Gold 10.02.2026 18:25. Soll: Trend-POI ist der OB 06.02. 15:30, nicht der flache OB 18:15 wie heute.
- **4H/1H unverändert:** Der bestehende Fall in `structure2H4Poi.test.js` („Schluss unter dem LS: Ausnahme vorbei“) bleibt, wie er ist.

Bestehende Erwartungen ändern sich nicht, nur der oben genannte Testname.

## Laufzeit

Entfällt, kein Lauf. Tests rund 2 Minuten.
