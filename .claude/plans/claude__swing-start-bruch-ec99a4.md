# Plan · Schluss hinter dem Start beendet den Swing-Schenkel (M5 und 1H)

Branch `claude/swing-start-bruch-ec99a4`, Basis `origin/main` (fbab3340). Fall: GBPUSD M5, 17.04.2026 08:55 bis 15:10 Berlin.

Freigabe: 2026-12-18 Mainchat (DOB TRades): Bau auf dem Branch nach Plan f4b8d91a, mit Auflagen. Keine Freigabe für main.

Auflagen: Abschnitt „Früherer Versuch“; nichts auf main, bevor Philip die Vergleichsseite gesehen hat; Fall A rot lassen (Mainchat fragt Philip); Fall B rot lassen (Verbrauchs-Regel kommt aus der Nachbar-Session, dieser Branch baut danach darauf auf); C und D umstellen; E neues Beispiel, Aussage bleibt; `trendRanges` und `eigenerTrend` frei; offene Fachfrage nicht bauen, zwei Beispiele auf der Seite.

## Wortlaut → Verständnis → Ergänzung

| Philip (wörtlich, 18.12.2026) | Was gebaut wird | Was ich ergänze |
|---|---|---|
| „dann wird doch erst mal eine perfekte bullische struktur gebildet mit HH, HL, HH: HH: 17.04. 11:25 / LH: 17.04. 13:05 [gemeint: HL] / HH: egal wann, das HH 11:25 wird ja sehr ordentlich gebrochen => wie du sagst mit schlusskurs. Oder ALLERSPÄTESTENS mit pivotbildung drüber.“ | **Regel 1:** Schließt der Kurs hinter dem Start des laufenden Swing-Schenkels, ist der Schenkel vorbei. Ein Docht reicht nicht. **Regel 2:** Hat kein Schluss den Ursprung des Schenkels davor gebrochen, war der beendete Schenkel nur eine Korrektur: Der alte Trend läuft ab seinem eigenen Ursprung weiter, das Korrektur-Extrem ist das HL (Short: LH). | Pivot hinter dem Start ohne Schluss: nur gezählt, nicht gebaut (Zahlen unten). |
| „Dann haben wir die bullische struktur => also müsste es bis 17.04. 15:05 ja ein M5 bullischer swing schenkel sein“ | Ab dem Schluss der Kerze 14:25 genau ein bullischer M5-Schenkel ab 08:55 (1,3504), Hoch 15:10 (1,35991), sobald es als Pivot bekannt ist (15:25). | 15:10 statt 15:05: dort liegt das Hoch in den Kerzen. |
| „ok“ (auf „Mein Vorschlag: sobald der Kurs hinter seinem Start schließt, auf M5 und 1H“) | Regel 1 und 2 gelten für M5 und 1H, Long und Short, in derselben Lib-Funktion. 4H bleibt, wie es ist. | M15 läuft durch dieselbe Funktion, ist aber keine Ebene der Kette. |
| (Auftrag Mainchat, Regel 3) | Hat ein Schluss auch den Ursprung davor gebrochen, beginnt der neue Trend am Extrem des gebrochenen Schenkels. | Gibt es keinen Schenkel davor (Datenanfang), gilt ebenfalls Regel 3. |
| „Zum Teil danach … ich sag jetzt nichts“ | Wann der bullische Schenkel nach 15:10 dreht: CHoCH/BOS unverändert. | – |

**Zwei Ergänzungen, ohne die die Probe Philips Struktur-Katalog (Fall 3 und 4) und fünf Break-&-Retest-Fälle kippte:**
1. Der Start des allerersten Trends einer Kerzenreihe ist geraten. Für Regel 1 zählt dort das Kurs-Extrem seit Datenbeginn statt des ersten Pivots.
2. Bricht die Kerze zugleich ein Pivot des Gegenschenkels, bleibt dieser BOS samt Level erhalten (`legClose` vor der Drehung).

## Früherer Versuch (30d347d0 vom 06.12., zurückgenommen mit cfdfb422)

Philip danach: „der Str 2.0 M5 algo ist jetzt leider total kaputt. die änderungen von davor kannst du eig reverten.“ Welche Stelle er sah, steht nirgends.

| | Früherer Versuch | Diese Lösung |
|---|---|---|
| Schluss hinter dem Start | immer neuer Gegentrend ab dem Trend-Extrem | hält der Ursprung davor, läuft der alte Trend weiter (Regel 2); sonst wie früher (Regel 3) |
| Docht hinter dem Start, Schluss davor | verschiebt den Start auf den Docht („go für 1 und 2“) | Start bleibt, wie heute |
| Protected nach der Drehung | letztes Gegen-Pivot nach dem Extrem, `bosZeit` künstlich auf das Extrem gesetzt, der BOS ohne Level | wie bei jeder anderen Drehung (`schenkelWende`), BOS mit Level |
| Erster Trend am Datenanfang | Start = erstes Pivot | Start = Kurs-Extrem seit Datenbeginn |
| Gezeichnete Schenkel | es kommen welche dazu | es werden weniger (EUR M5 2026: 346 → 262) |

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

**Gemeinsames Risiko:** Auch die neue Regel dreht live öfter als heute (Drehungen M5 2026: GBP 399 → 456, EUR 346 → 378, Gold 368 → 406; früherer Versuch gegen seinen Stand davor: 478 → 528, 434 → 472, 436 → 476). Binnen 12 Kerzen zurückgedreht: GBP 15 → 24, EUR 9 → 27, Gold 8 → 11. Das gehört auf die Vergleichsseite.

## Wiederverwendet

- `schenkelWende` (`src/chartTechnik/structure2/level.js`): dreht den Trend ab dem Extrem des gebrochenen Schenkels. Das ist Regel 3 ohne Änderung; für Regel 2 bekommt sie den fortzusetzenden Trend als Argument.
- `choch`, `legClose`, `protectedNachtragen`, `retro`, `schuetze` (`level.js`): CHoCH-Ereignis, BOS-Level, Protected und rückwirkendes Umfärben mit `knownAt`.
- `firstAfter` (`pivots.js`), `letztes` (`chain.js`).

## Neu gebaut

- `ursprungBruch(c)` in `level.js`: prüft Regel 2 oder 3 und ruft `schenkelWende`. Gab es nicht: Ein Schluss hinter dem Start wurde nirgends geprüft.
- `beginne(d, von)` in `level.js`: eine Stelle, die Trendstart und Startpreis setzt und den beendeten Trend merkt. Ersetzt fünf verstreute Zuweisungen von `trendVon`.
- `trendRanges` (`h4Analyse.js`), eine Zeile: Läuft ein Trend rückwirkend ab einem früheren Ursprung weiter, fallen die Schenkel danach aus der Zeichnung (sonst drei Linien statt einer). **Berührung:** Die Nachbarsession ändert in derselben Datei einen Kommentar; andere Stelle, bitte mit freigeben.
- `eigenerTrend` (`chain.js`), eine Zeile: fragt den jüngsten bekannten Trend statt „irgendeinen seit der Wurzel“, weil ein Trendstart jetzt auch zurückspringen kann.

## Handbuch-Regeln

- `marktstruktur.md` › CHoCH › „Trendwechsel Schritt für Schritt“: Schritt 1 bis 4 bleiben. **Neu als Ausnahme für M5 und 1H:** Schließt der Kurs hinter dem Start des Schenkels, braucht es kein HL und keinen weiteren BOS mehr; dazu Regel 2 und 3.
- `marktstruktur.md` › „Interner Schenkel (nur 1H)“: bleibt; liegt der gebrochene Punkt am Start des Swing-Schenkels, geht die neue Regel vor.
- `marktstruktur.md` › „Wo eine Korrektur beginnt und endet“: Regel 2 ist derselbe Gedanke, kein Widerspruch. Docht = LQ-Sweep bleibt.
- `handbuch-check` gelaufen: richtiger Ort, kein Duplikat, kein neuer Glossar-Begriff. Commit im `trading`-Repo zusammen mit dem Code, also erst nach der Freigabe für main.

**Fertiger Text**, nach Schritt 4 von „Trendwechsel Schritt für Schritt“:

> **Schluss hinter dem Start des Schenkels (M5 und 1H):** Schließt der Kurs hinter dem Punkt, an dem der laufende Swing-Schenkel begonnen hat (im Downtrend sein Hoch, im Uptrend sein Tief), ist der Schenkel vorbei, auch ohne die Schritte 2–4. Ein Docht zählt nicht. Hat bis dahin kein Schluss den Start des Schenkels davor gebrochen, war der beendete Schenkel nur eine Korrektur: Der alte Trend läuft ab seinem eigenen Start weiter, und das Extrem der Korrektur ist sein HL bzw. LH. Sonst beginnt der neue Trend rückwirkend am Extrem des beendeten Schenkels.

In „Interner Schenkel (nur 1H)“, vor dem letzten Satz:

> Ist der gebrochene Startpunkt zugleich der Start des Swing-Schenkels, gilt der Absatz davor.

## Abnahme

Neue Datei `test/structure2SwingStartBruch.test.js`, vor dem Code, mit Zitat und GBP-Fixture (4H, 1H, M5):
1. **Positiv, Philips Fall:** Stände 17.04. 14:30, 15:15, 15:50, 18:00 und 20.04. 02:00: genau ein bullischer M5-Schenkel ab 08:55, ab 15:50 mit Hoch 15:10; 13:05 ist das Ende der Korrektur ab 11:25.
2. **As-of:** Stand 14:25 (vor dem Schluss) zeigt noch den Abwärtsschenkel ab 11:25.
3. **Gespiegelt:** derselbe Verlauf als Short.
4. **Negativ:** nur Docht über dem Start, nichts ändert sich.
5. **Regel 3:** Ursprung davor ist gebrochen, neuer Trend ab dem Extrem.
6. **Invariante:** kein laufender Swing-Trend mit Schluss hinter seinem Start (vorhandene Fixtures im Test; GBP, EUR, Gold 2026 einmal per Messskript). Ausnahme: der geratene erste Trend am Datenanfang.
7. Sichtprüfung im Chart: 17.04. 15:15 und 20.04. 02:00.

### Bestehende Spec-Tests, die rot werden (nicht geändert, Entscheidung nötig)

| Fall | Heute | Mit der Regel | Meine Einschätzung |
|---|---|---|---|
| **A** Gold Short 14.05. 16:24, Mustertrade, 2 Tests (`tradeSetup3LqSweep`, `tradeSetup3LqSweepDobFirst`) | M5 abwärts ab 14.05. 02:15 (4705,31), Treffer | 06:30 schließt bei 4709,20 über dem Start: M5 aufwärts ab 06:00 (4667,87). Kein Treffer. | **Widerspruch zwischen Regel und Mustertrade. Philip muss entscheiden.** Der Mustertrade-Schutz bräche jeden weiteren Gold-Lauf ab v10 ab. |
| **B** EUR M5 02.11. 15:00 bis 15:35 (`m5PoiRetestExakt`) | M5 abwärts, beide Seiten „neutral“ | 09:40 schließt bei 1,12166 über dem Start 1,12144: M5 aufwärts ab 28.10. 08:00. Long „wahrscheinlich“. | Philip urteilte „gleichstand: kein LS oder sonstiges“. **Philip fragen.** |
| **C** Gold 19.11. 04:30 (`lqLevelGueltigPins`, Pin zum LS 3719,76) | Das HL 3722,88 ist gültiges LQ-Level im Aufwärtstrend | 03:55 schließt bei 3709,15 unter dem Start 3719,76: M5 abwärts, HL fällt weg | Passt zur Pin-Notiz „Long … liegt im Downtrend“. Erwartung anpassen. |
| **D** Gold 11.06. 01:32, M5-Drehung 09.06. 18:05 (`m5DrehungOhneM15`) | CHoCH 18:05 am 1H-OB | M5 ist schon seit 16:40 abwärts, der CHoCH 18:05 entfällt | Nur Gegenprobe des Tests. Andere Drehung als Gegenprobe wählen. |
| **E** Gold 20.01. 06:15 und 06:35, 2 Tests (`m5OhneEigenenTrend`) | 1H-Anker 16.01. 16:30 | 1H läuft ab 02.01. 19:00 weiter, der Anker ist weg; die Fixture hat dort keine M5-Kerzen | Die Regel „kein Trend ohne eigenen M5-Trend“ bleibt. Sie braucht ein neues Beispiel. |

**Fall A im Detail:** Um 16:24 steht M5 neu auf „Korrektur“ im Aufwärtstrend ab 06:00. Ein CHoCH fehlt: Seit 06:30 gab es keinen Schluss über einem neuen Hoch, also keinen BOS, deshalb ist das Protected Low der Start selbst (4667,87). Die Kerze 15:40 sticht nur per Docht darunter (4666,13, Schluss 4676,92). Der Treffer scheitert an `m5Swing` (Trend up statt down) und `sweep` (der LS 10:35 → 14:20 zählt im Aufwärtstrend nicht). `ob1Retest`, `lsReaktion`, `extremHaelt`, `m5Bos`, `entryOb` und `m5Intern` fallen nur mit, weil ohne Sweep kein Extrem da ist.

Alle anderen 665 Fälle der 52 Struktur-Testdateien sind in der Probe grün.

## Wirkung (Probe an einer Kopie außerhalb des Repos, 01.01. bis 16.12.2026)

| | Schenkel heute → neu | fallen weg / neu dazu | Regel 2 / Regel 3 | Start per Schluss gebrochen, heute → neu | andere Richtung (Anteil Schlüsse) |
|---|---|---|---|---|---|
| GBP M5 | 399 → 293 | 146 / 40 | 81 / 23 | 81 → 0 | 7,2 % |
| EUR M5 | 346 → 262 | 101 / 17 | 58 / 13 | 61 → 0 | 11,9 % |
| Gold M5 | 369 → 285 | 109 / 25 | 61 / 28 | 70 → 1 (Datenanfang) | 6,0 % |
| GBP 1H | 75 → 49 | 28 / 2 | 17 / 0 | 11 → 0 | 9,0 % |
| EUR 1H | 62 → 48 | 16 / 2 | 10 / 2 | 6 → 0 | 3,6 % |
| Gold 1H | 60 → 50 | 12 / 2 | 7 / 1 | 5 → 0 | 2,6 % |

- **Mustertrades:** Trend an allen 15 DOB-Mustertrades verglichen. Nur Fall A wechselt die Richtung (M5). Ob die übrigen 14 in den Läufen Treffer bleiben, zeigen erst die Läufe.
- **Nur Pivot hinter dem Start, kein Schluss** (gezählt, nicht gebaut): M5 GBP 25, EUR 18, Gold 26; 1H 2, 2, 3.
- **M5 ohne Trend:** drei Abschnitte, in denen M5 heute einen Trend zeigt und neu keinen (EUR 24.04. und 03.06., Gold 25.05.), weil der 1H-Anker zurückspringt. Umgekehrt bekommen mehr Stände einen Trend.

**Offene Fachfrage, nicht gebaut:** Dreht M5 nach der Korrektur schon regulär (CHoCH + BOS ab dem HL), bevor das alte Hoch bricht, bleiben es drei Schenkel statt einem, obwohl die Form dieselbe ist (HH, HL, HH). Nach der Änderung kommt das noch vor: M5 GBP 85, EUR 78, Gold 80; 1H 19, 17, 15. Soll auch dort ein Schenkel daraus werden, sobald das alte Hoch per Schluss bricht?

## Laufzeit

- Bau und betroffene Tests: wenige Minuten je Durchgang (Struktur-Tests 103 s). Messskript über drei Assets: rund 1 Minute.
- Aufbauzeit der Kette in der Probe: GBP 16,4 s → 17,6 s, EUR 14,6 s → 16,9 s, Gold 8,9 s → 9,8 s (je ein Lauf, ungenau, neben fremden Läufen).
- Keine Trade-Läufe.

## Stand nach dem Bau

- Gebaut wie oben. Grün: neuer Test (11 Fälle), C, D, E, Typecheck, alle Struktur-Tests bis auf A (2) und B (1).
- **C:** Erwartung umgestellt: HL 3722,88 ist nach dem Schluss 03:55 kein LQ-Level mehr. Vorher: gültig mit Regel „trend“.
- **D:** Gegenprobe ist jetzt die M5-Drehung 09.06. 08:55 am selben 1H-OB 4339,71–4353,35. Vorher: 09.06. 18:05.
- **E:** neues Beispiel EUR 31.03., 1H-Anker 30.03. 17:15: 14:00 kein Trend, 14:30 aufwärts. Vorher: Gold 20.01., 06:15 und 06:35. Aussage gleich.
- Im Chart geprüft: GBP M5, Replay 17.04. 15:15 und 20.04. 02:00.
- Vergleichsseite (privat): https://claude.ai/artifact/Wh6XEfXHQicovPxSpWcLrV
