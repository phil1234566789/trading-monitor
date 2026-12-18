# Plan · Schluss hinter dem Start beendet den Swing-Schenkel (M5 und 1H)

Branch `claude/swing-start-bruch-ec99a4`, Basis `origin/main` (fbab3340). Fall: GBPUSD M5, 17.04.2026 08:55 bis 15:10 Berlin.

Freigabe: 2026-12-18 Mainchat (DOB TRades): Bau auf dem Branch nach Plan f4b8d91a, mit Auflagen. Keine Freigabe für main.

Auflagen: Abschnitt „Früherer Versuch“; nichts auf main, bevor Philip die Vergleichsseite gesehen hat; Fall A rot lassen (Mainchat fragt Philip); Fall B rot lassen (Verbrauchs-Regel kommt aus der Nachbar-Session, dieser Branch baut danach darauf auf); C und D umstellen; E neues Beispiel, Aussage bleibt; `trendRanges` und `eigenerTrend` frei; offene Fachfrage nicht bauen, zwei Beispiele auf der Seite.

**Umstellung am selben Tag (Mainchat, nach Philips Urteil zu Gold 14.05.):** „Passt V1, dann den Code (c57b26a9) und den Plan darauf umstellen, Regel 3 nicht ins Handbuch.“ V1 = Regel 3 entfällt, Regel 2 bleibt. V1 passt. Fall A ist damit kein offener Punkt mehr, beide Tests sind unverändert grün.

**Abnahme der Vergleichsseite (Philip, 18.12.2026, wörtlich):** „alle bilder schauen ziemlich schlüssig aus. einzig "Gold 14.05. 16:20: bleibt abwärts" schaut komisch aus. können wir aber danach fixen“

**Offen, nicht in diesem Paket:** Gold 14.05. 16:20 sieht für Philip komisch aus. Das Verhalten dort ist dasselbe wie heute auf main. Unbeantwortet sind auch die beiden Fragen der Vergleichsseite, sie werden nicht gebaut:
1. Sollen Schenkel trotz Schluss hinter ihrem Start weiterlaufen, wenn der Start davor schon gebrochen ist?
2. Soll HH, HL, HH auch dann ein einziger Schenkel werden, wenn die Korrektur dazwischen schon regulär gedreht hatte?

**Fall C, Gold M5 19.11. 04:30 (Philip, 18.12.2026, weitergegeben vom Mainchat, mit Chart-Screenshot Stand rund 04:25):** auf „Mit der neuen Regel ist M5 ab da abwärts. Das höhere Tief 3.722,88 von 22:50 zählt dann nicht mehr als LS für einen Long.“ antwortet er: „sieht das für dich bullisch aus?“ Lesart des Mainchats: rhetorisch, also kein Aufwärtstrend. Das passt zur Notiz am Pin zum LS 3.719,76 („liegt im Downtrend“). Die alte Erwartung zu 3.722,88 stammt laut Mainchat aus b48b3b55, also von einer Session, nicht von Philip. Der umgestellte Test bleibt.

**Bedingte Freigabe für main (Mainchat, 18.12.2026); 1 und 2 erfüllt, 3 folgt mit dem Vermerk für HEAD:**
1. Das LS-Paket „Kraft verbraucht“ der Nachbar-Session ist auf main, dieser Branch ist darauf rebased, und EUR 02.11. ist ohne Teständerung grün.
2. Nach dem Rebase neu geprüft: GBP 17.04., GBP Short 01.09. 17:37, Gold 14.05., EUR 02.11.
3. plan-reviewer „ok“ für den finalen HEAD und Branch-CI grün.

Erwartung des Mainchats nach dem Rebase (Probe der Nachbar-Session, hier noch nicht geprüft): EUR 02.11. bleibt 0:0, also Gleichstand. GBP 01.09.: ab 17:20 0:3 statt 0:2 LS, 16:10 und 16:20 0:5 statt 1:5. Diese LS-Zahlen dürfen mitziehen, die Ergebnisse nicht.

**Nach dem Rebase auf 601de143 geprüft (main gegen diesen Branch):**
- GBP 17.04., Gold 14.05. 11:00 und 16:20: wie abgenommen. EUR 02.11.: Gleichstand, Test unverändert grün.
- GBP 01.09. 16:10 bis 17:40: nur die LS-Zahlen ändern sich wie oben erwartet (`m5KraftLsJeSeite` nachgezogen). Trend, Targets und Wahrscheinlichkeiten gleich.
- Gold 17.11. 13:15, 13:20, 14:30: gleich. Gold 19.11. 04:30: abwärts.
- `lsVerbraucht`: alle Lib-Beispiele grün.

**GBP 01.09. vor 16:10: hier ändern sich auch Ergebnisse (M5, main → dieser Branch).** M5 bleibt überall abwärts. Grund: Der Abwärts-Schenkel ab 31.08. 16:50 läuft bis 01.09. 15:05 weiter. Das Tief 10:10 liegt jetzt in seiner Gegenbewegung, sein Sweep 15:00 zählt nicht mehr als LS für Long.

| Stand | Short-Target | Long-Target |
|---|---|---|
| 15:10 | 1,35287 → 1,35284, weiter neutral | gleich |
| 15:35 | 1,35278 unwahrscheinlich → neutral | gleich |
| 15:40, 15:45, 15:50, 16:05 | 1,35294 unwahrscheinlich → neutral | gleich |
| 15:55, 16:00 | 1,35294 unwahrscheinlich → neutral | 1,35453 wahrscheinlich → neutral |

Freigabe: 2026-12-18 Mainchat (DOB TRades) für diese acht Stände. Das ist die Entscheidung des Mainchats, nicht Philips Wort: Wirkung der abgenommenen Schenkel-Regel, kein Spec-Test und kein Urteil von Philip zu diesen Ständen, der Mustertrade Short 17:37 bleibt gleich.

**Neuer Befund, entschieden:** `tradeSetup3LqSweep`, „09.06. Entry 21:34: der LS 18:35 ist seit dem Schluss der Kerze 20:15 tot, kein Treffer“ (Gold Short). Der LS 18:35 bleibt tot, und es bleibt kein Treffer. Rot ist nur `ok.sweep`: Es zeigt jetzt true, weil ein anderer LS gilt, das Hoch 08.06. 02:25 (4353,35), geholt 09.06. 15:45. Es liegt neu im Abwärts-Schenkel 04.06. 15:45 → 08.06. 07:35. `ob1Retest` bleibt false. Philip, 18.12.2026, auf „Darf der Test zu Gold Short 09.06. 21:34 angepasst werden?“: „Ja, anpassen“. Der Test prüft jetzt `ok.ob1Retest` = false, `ls` = null und dass der LS 18:35 nicht gezeigt wird. „Kein Treffer“ bleibt.

Für später, nicht in diesem Paket: Philip findet auch Gold M5 08.04. bis 13.04. komisch und schaut es nach dem Release selbst an.

## Wortlaut → Verständnis → Ergänzung

| Philip (wörtlich, 18.12.2026) | Was gebaut wird | Was ich ergänze |
|---|---|---|
| „dann wird doch erst mal eine perfekte bullische struktur gebildet mit HH, HL, HH: HH: 17.04. 11:25 / LH: 17.04. 13:05 [gemeint: HL] / HH: egal wann, das HH 11:25 wird ja sehr ordentlich gebrochen => wie du sagst mit schlusskurs. Oder ALLERSPÄTESTENS mit pivotbildung drüber.“ | Schließt der Kurs hinter dem Start des laufenden Swing-Schenkels **und** hat kein Schluss den Start des Schenkels davor gebrochen, war der laufende nur eine Korrektur: Der alte Trend läuft ab seinem eigenen Start weiter, das Korrektur-Extrem ist das HL (Short: LH). Ein Docht reicht nicht. | Pivot hinter dem Start ohne Schluss: nur gezählt, nicht gebaut (Zahlen unten). |
| „Dann haben wir die bullische struktur => also müsste es bis 17.04. 15:05 ja ein M5 bullischer swing schenkel sein“ | Ab dem Schluss der Kerze 14:25 genau ein bullischer M5-Schenkel ab 08:55 (1,3504), Hoch 15:10 (1,35991), sobald es als Pivot bekannt ist (15:25). | 15:10 statt 15:05: dort liegt das Hoch in den Kerzen. |
| „ok“ (auf „Mein Vorschlag: sobald der Kurs hinter seinem Start schließt, auf M5 und 1H“) | Die Regel gilt für M5 und 1H, Long und Short, in derselben Lib-Funktion. 4H bleibt, wie es ist. | M15 läuft durch dieselbe Funktion, ist aber keine Ebene der Kette. |
| „Abwärts“ (auf „Ist M5 bei Gold am 14.05. um 16:20 für dich aufwärts oder abwärts?“) | Hat der laufende Schenkel den Start des Schenkels davor schon gebrochen, beendet ihn der Schluss hinter seinem eigenen Start nicht. Er dreht wie bisher über CHoCH + BOS (1H auch über BOS-2). | Auf M5 laufen dadurch einige Schenkel trotz Schluss hinter ihrem Start weiter (Zahlen unten). Zwei Beispiele auf der Vergleichsseite. |
| „was ich erwarte: * LS des pivots 13.05. 08:15 * dann ab 14.05. 09:35 wird eine abwärtsbewegung erkannt“ | Spec-Fall, Stände 11:00 und 16:20: LS gezeigt, interner Schenkel abwärts ab 09:35, Swing abwärts. Keine Sonderregel. | – |
| „Zum Teil danach … ich sag jetzt nichts“ | Wann der bullische Schenkel nach 15:10 dreht: CHoCH/BOS unverändert. | – |

**Ergänzung:** Bricht die Kerze zugleich ein Pivot des Gegenschenkels, bleibt dieser BOS samt Level erhalten (`legClose` vor der Drehung); sonst kippt Philips Struktur-Katalog.

**Grenze:** Vor dem allerersten Schenkel der geladenen Kerzen gibt es keinen älteren Trend. Dort greift die Regel nicht, es dreht erst CHoCH + BOS.

## V1 gegen V2

V2 (Regel 3 bleibt) scheidet aus: M5 steht am 14.05. 16:20 in der Korrektur eines Aufwärtstrends ab 06:00, ein CHoCH kommt bis dahin nicht (siehe „Fall A im Detail“). Ohne Sonderregel wird M5 nicht wieder abwärts.

| | V1 (gebaut) | V2 |
|---|---|---|
| Gold 14.05. 11:00 und 16:20 | Swing abwärts ab 02:15, LS 13.05. 08:15 „in“, intern abwärts ab 09:35 | Swing **aufwärts** ab 06:00; LS und interner Schenkel gleich |
| GBP 17.04. 14:30 bis 20.04. 02:00 | ein Schenkel 08:55 → 15:10 | gleich |
| EUR 03.12. | Tabelle unten | gleich |
| EUR 02.11. 15:00 | aufwärts ab 28.10. 08:00 | gleich |
| 15 Mustertrades | keiner wechselt die Richtung; 3 haben einen früheren Schenkel-Start | Gold Short 14.05. wechselt |
| Rote Alt-Specs | B (1), dazu C, D, E umgestellt | A (2), B (1), dazu C, D, E umgestellt |
| Drehungen live, M5 GBP / EUR / Gold (heute 399 / 346 / 368) | 442 / 376 / 396 | 456 / 378 / 406 |
| binnen 12 Kerzen zurück (heute 15 / 9 / 8) | 22 / 28 / 11 | 24 / 27 / 11 |
| Drehungen live, 1H (heute 74 / 62 / 59) | 82 / 68 / 61 | gleich |
| Schluss hinter dem Start, M5 (heute 81 / 61 / 70) | 17 / 11 / 18 | 0 / 0 / 1 |
| Schluss hinter dem Start, 1H (heute 11 / 6 / 5) | 0 / 0 / 0 | 0 / 0 / 0 |

**Grenze von V1:** Einzelne M5-Schenkel laufen weit gegen den Kurs weiter, wie heute auch. Gold aufwärts ab 01.04. 15:00 (4716,15): Schluss bis 148 Dollar darunter, Schenkel steht bis 15.04. GBP abwärts ab 03.08. 14:30: Schluss bis 47 Pips darüber. Philip soll das am Bild beurteilen.

## Früherer Versuch (30d347d0 vom 06.12., zurückgenommen mit cfdfb422)

Philip danach: „der Str 2.0 M5 algo ist jetzt leider total kaputt. die änderungen von davor kannst du eig reverten.“ Welche Stelle er sah, steht nirgends.

| | Früherer Versuch | Diese Lösung |
|---|---|---|
| Schluss hinter dem Start | immer neuer Gegentrend ab dem Trend-Extrem | hält der Ursprung davor, läuft der alte Trend weiter; sonst keine Drehung durch diesen Schluss |
| Docht hinter dem Start, Schluss davor | verschiebt den Start auf den Docht („go für 1 und 2“) | Start bleibt, wie heute |
| Protected nach der Drehung | letztes Gegen-Pivot nach dem Extrem, `bosZeit` künstlich auf das Extrem gesetzt, der BOS ohne Level | wie bei jeder anderen Drehung (`schenkelWende`), BOS mit Level |
| Gezeichnete Schenkel | es kommen welche dazu | es werden weniger (EUR M5 2026: 346 → 260) |

**EUR M5 03.12., Uptrend 05:40 (1,08117) → 11:00 (1,08405):**

| Stand | Heute | Früherer Versuch | Neu |
|---|---|---|---|
| 08:40 | aufwärts ab 05:40 | gleich | gleich |
| 08:50 | unbestätigt, aufwärts ab 05:40 | gleich | gleich |
| 14:40 | Korrektur, aufwärts ab 05:40 | gleich | gleich |
| 15:40 | Korrektur, aufwärts ab 05:40 | gleich | **Korrektur, abwärts ab 01.12. 11:30** |
| 15:45 (Schluss der Kerze 15:40) | unbestätigt, aufwärts | **abwärts ab 03.12. 11:00** | **abwärts ab 01.12. 11:30** |
| 16:05 | unbestätigt, aufwärts | **abwärts ab 03.12. 11:00** | **unbestätigt, abwärts ab 01.12. 11:30** |

Nicht dasselbe Bild: Die Richtung stimmt am Ende überein (Philips damaliges SOLL „downtrend“), aber der Anstieg 05:40 → 11:00 ist neu nur eine Korrektur im Abwärtsschenkel ab 01.12. 11:30, kein eigener Schenkel. Die neue Regel greift früher, schon am Schluss 15:05 (1,08113), weil die Dochte 09:20 und 10:10 den Start nicht verschieben.

**Gemeinsames Risiko:** Auch die neue Regel dreht live öfter als heute (Drehungen M5 2026: GBP 399 → 442, EUR 346 → 376, Gold 368 → 396; früherer Versuch gegen seinen Stand davor: 478 → 528, 434 → 472, 436 → 476). Binnen 12 Kerzen zurückgedreht: GBP 15 → 22, EUR 9 → 28, Gold 8 → 11. Das steht auf die Vergleichsseite.

## Wiederverwendet

- `schenkelWende` (`src/chartTechnik/structure2/level.js`): dreht den Trend; bekommt den fortzusetzenden Trend als Argument.
- `choch`, `legClose`, `protectedNachtragen`, `retro`, `schuetze` (`level.js`): CHoCH-Ereignis, BOS-Level, Protected und rückwirkendes Umfärben mit `knownAt`.
- `firstAfter` (`pivots.js`), `letztes` (`chain.js`).

## Neu gebaut

- `nurKorrektur(c)` in `level.js`: prüft die Regel und ruft `schenkelWende`. Gab es nicht: Ein Schluss hinter dem Start wurde nirgends geprüft.
- `beginne(d, von)` in `level.js`: eine Stelle, die Trendstart und Startpreis setzt und den beendeten Trend merkt. Ersetzt fünf verstreute Zuweisungen von `trendVon`.
- `trendRanges` (`h4Analyse.js`), eine Zeile: Läuft ein Trend rückwirkend ab einem früheren Ursprung weiter, fallen die Schenkel danach aus der Zeichnung (sonst drei Linien statt einer). Der Schenkel davor behält sein Ende. Die Funktion zeichnet auch die internen Schenkel; dort fallen dadurch vereinzelt Schenkel weg, die in derselben Kerze beginnen und enden. **Berührung:** Die Nachbarsession ändert in derselben Datei einen Kommentar; andere Stelle, bitte mit freigeben.
- `eigenerTrend` (`chain.js`), eine Zeile: fragt den jüngsten bekannten Trend statt „irgendeinen seit der Wurzel“, weil ein Trendstart jetzt auch zurückspringen kann.

## Handbuch-Regeln

- `marktstruktur.md` › CHoCH › „Trendwechsel Schritt für Schritt“: Schritt 1 bis 4 bleiben. **Neu als Ausnahme für M5 und 1H:** Schließt der Kurs hinter dem Start des Schenkels, braucht es kein HL und keinen weiteren BOS mehr; aber nur, wenn der Start des Schenkels davor hält.
- `marktstruktur.md` › „Interner Schenkel (nur 1H)“: bleibt; liegt der gebrochene Punkt am Start des Swing-Schenkels, geht die neue Regel vor.
- `marktstruktur.md` › „Wo eine Korrektur beginnt und endet“: die Regel ist derselbe Gedanke, kein Widerspruch. Docht = LQ-Sweep bleibt.
- `handbuch-check` gelaufen: richtiger Ort, kein Duplikat, kein neuer Glossar-Begriff. Commit im `trading`-Repo zusammen mit dem Code, also erst nach der Freigabe für main.

**Fertiger Text**, nach Schritt 4 von „Trendwechsel Schritt für Schritt“:

> **Schluss hinter dem Start des Schenkels (M5 und 1H):** Schließt der Kurs hinter dem Punkt, an dem der laufende Swing-Schenkel begonnen hat (im Downtrend sein Hoch, im Uptrend sein Tief), und hat kein Schluss den Start des Schenkels davor gebrochen, war der laufende Schenkel nur eine Korrektur: Der alte Trend läuft ab seinem eigenen Start weiter, und das Extrem der Korrektur ist sein HL bzw. LH. Die Schritte 2–4 braucht es dafür nicht. Ein Docht zählt nicht. Ist der Start des Schenkels davor schon gebrochen, gelten nur die Schritte oben.

In „Interner Schenkel (nur 1H)“, vor dem letzten Satz:

> Ist der gebrochene Startpunkt zugleich der Start des Swing-Schenkels und hält der Start des Schenkels davor, gilt der Absatz davor.

## Abnahme

Neue Datei `test/structure2SwingStartBruch.test.js`, vor dem Code, mit Zitat und GBP-Fixture (4H, 1H, M5):
1. **Positiv, Philips Fall:** Stände 17.04. 14:30, 15:15, 15:50, 18:00 und 20.04. 02:00: genau ein bullischer M5-Schenkel ab 08:55, ab 15:50 mit Hoch 15:10; 13:05 ist das Ende der Korrektur ab 11:25.
2. **As-of:** Stand 14:25 (vor dem Schluss) zeigt noch den Abwärtsschenkel ab 11:25.
3. **Gespiegelt:** derselbe Verlauf als Short.
4. **Negativ:** nur Docht über dem Start, nichts ändert sich.
5. **Ursprung davor gebrochen (Gold 14.05., Philips Abnahmefall):** M5 bleibt um 11:00 und 16:20 abwärts, LS 13.05. 08:15 und interner Schenkel ab 09:35 stehen.
6. **Invariante:** Ein Schenkel mit Schluss hinter seinem Start läuft nur weiter, wenn der Start des Schenkels davor schon gebrochen ist.
7. Sichtprüfung im Chart: 17.04. 15:15 und 20.04. 02:00.

### Bestehende Spec-Tests, die in der ersten Probe (V2) rot wurden

Entschieden: A gelöst durch V1. B ist seit dem Rebase auf 601de143 ohne Teständerung grün (Verbrauchs-Regel der Nachbar-Session). C, D, E umgestellt.

| Fall | Heute | Mit der Regel | Meine Einschätzung |
|---|---|---|---|
| **A** Gold Short 14.05. 16:24, Mustertrade, 2 Tests (`tradeSetup3LqSweep`, `tradeSetup3LqSweepDobFirst`) | M5 abwärts ab 14.05. 02:15 (4705,31), Treffer | 06:30 schließt bei 4709,20 über dem Start: M5 aufwärts ab 06:00 (4667,87). Kein Treffer. | **Widerspruch zwischen Regel und Mustertrade. Philip muss entscheiden.** Der Mustertrade-Schutz bräche jeden weiteren Gold-Lauf ab v10 ab. |
| **B** EUR M5 02.11. 15:00 bis 15:35 (`m5PoiRetestExakt`) | M5 abwärts, beide Seiten „neutral“ | 09:40 schließt bei 1,12166 über dem Start 1,12144: M5 aufwärts ab 28.10. 08:00. Long „wahrscheinlich“. | Philip urteilte „gleichstand: kein LS oder sonstiges“. **Philip fragen.** |
| **C** Gold 19.11. 04:30 (`lqLevelGueltigPins`, Pin zum LS 3719,76) | Das HL 3722,88 ist gültiges LQ-Level im Aufwärtstrend | 03:55 schließt bei 3709,15 unter dem Start 3719,76: M5 abwärts, HL fällt weg | Passt zur Pin-Notiz „Long … liegt im Downtrend“. Erwartung anpassen. |
| **D** Gold 11.06. 01:32, M5-Drehung 09.06. 18:05 (`m5DrehungOhneM15`) | CHoCH 18:05 am 1H-OB | M5 ist schon seit 16:40 abwärts, der CHoCH 18:05 entfällt | Nur Gegenprobe des Tests. Andere Drehung als Gegenprobe wählen. |
| **E** Gold 20.01. 06:15 und 06:35, 2 Tests (`m5OhneEigenenTrend`) | 1H-Anker 16.01. 16:30 | 1H läuft ab 02.01. 19:00 weiter, der Anker ist weg; die Fixture hat dort keine M5-Kerzen | Die Regel „kein Trend ohne eigenen M5-Trend“ bleibt. Sie braucht ein neues Beispiel. |

**Fall A im Detail (nur V2):** Um 16:24 steht M5 neu auf „Korrektur“ im Aufwärtstrend ab 06:00. Ein CHoCH fehlt: Seit 06:30 gab es keinen Schluss über einem neuen Hoch, also keinen BOS, deshalb ist das Protected Low der Start selbst (4667,87). Die Kerze 15:40 sticht nur per Docht darunter (4666,13, Schluss 4676,92). Der Treffer scheitert an `m5Swing` (Trend up statt down) und `sweep` (der LS 10:35 → 14:20 zählt im Aufwärtstrend nicht). `ob1Retest`, `lsReaktion`, `extremHaelt`, `m5Bos`, `entryOb` und `m5Intern` fallen nur mit, weil ohne Sweep kein Extrem da ist.

**Messstand:** Alle Wirkungstabellen und der Mustertrade-Vergleich in diesem Plan, auch „V1 gegen V2“, sind vor dem Rebase auf 601de143 gemessen und nicht wiederholt.

## Wirkung von V1 (gemessen 01.01. bis 16.12.2026)

| | Schenkel heute → neu | fallen weg / neu dazu | Start per Schluss gebrochen, heute → neu | andere Richtung (Anteil Schlüsse) |
|---|---|---|---|---|
| GBP M5 | 399 → 281 | 144 / 26 | 81 → 17 | 5,4 % |
| EUR M5 | 346 → 260 | 101 / 15 | 61 → 11 | 11,1 % |
| Gold M5 | 369 → 275 | 108 / 14 | 70 → 18 | 2,8 % |
| GBP 1H | 75 → 49 | 28 / 2 | 11 → 0 | 9,0 % |
| EUR 1H | 62 → 48 | 16 / 2 | 6 → 0 | 3,6 % |
| Gold 1H | 60 → 50 | 12 / 2 | 5 → 0 | 2,6 % |

- **Mustertrades:** Trend an allen 15 DOB-Mustertrades verglichen, keiner wechselt auf M5 oder 1H die Richtung. Ob alle in den Läufen Treffer bleiben, zeigen erst die Läufe.
- **Nur Pivot hinter dem Start, kein Schluss** (gezählt, nicht gebaut): M5 GBP 20, EUR 17, Gold 21; 1H 2, 2, 3.
- **M5 ohne Trend:** Abschnitte, in denen M5 heute einen Trend zeigt und neu keinen, weil der 1H-Anker zurückspringt, die längsten: EUR 28.05. bis 08.06., Gold 25.05. bis 26.05., GBP 27.03. bis 30.03. Umgekehrt bekommen andere Abschnitte einen Trend (Gold 08.04. bis 13.04.).

**Offene Fachfrage, nicht gebaut:** Dreht M5 nach der Korrektur schon regulär (CHoCH + BOS ab dem HL), bevor das alte Hoch bricht, bleiben es drei Schenkel statt einem, obwohl die Form dieselbe ist (HH, HL, HH). Nach der Änderung kommt das noch vor: M5 GBP 82, EUR 78, Gold 77; 1H 19, 17, 15. Soll auch dort ein Schenkel daraus werden, sobald das alte Hoch per Schluss bricht?

## Laufzeit

- Bau und betroffene Tests: wenige Minuten je Durchgang (Struktur-Tests 103 s). Messskript über drei Assets: rund 1 Minute.
- Aufbauzeit der Kette in der Probe: GBP 16,4 s → 17,6 s, EUR 14,6 s → 16,9 s, Gold 8,9 s → 9,8 s (je ein Lauf, ungenau, neben fremden Läufen).
- Keine Trade-Läufe.

## Stand nach dem Bau

- Gebaut wie oben. Grün: neuer Test (13 Fälle), A, C, D, E, Typecheck, alle Struktur-Tests.
- **C:** Erwartung umgestellt: HL 3722,88 ist nach dem Schluss 03:55 kein LQ-Level mehr. Vorher: gültig mit Regel „trend“.
- **D:** Gegenprobe ist jetzt die M5-Drehung 09.06. 08:55 am selben 1H-OB 4339,71–4353,35. Vorher: 09.06. 18:05.
- **E:** neues Beispiel EUR 31.03., 1H-Anker 30.03. 17:15: 14:00 kein Trend, 14:30 aufwärts. Vorher: Gold 20.01., 06:15 und 06:35. Aussage gleich.
- Im Chart geprüft: GBP M5, Replay 17.04. 15:15 und 20.04. 02:00.
- Vergleichsseite (privat): https://claude.ai/artifact/Wh6XEfXHQicovPxSpWcLrV
