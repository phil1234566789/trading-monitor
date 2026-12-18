# Nachtrag 7 (C): Jeder Sweep der M5-Analyse trägt den LQ-Sweep-Trade

Freigabe: 2026-12-18 Mainchat (DOB TRades), Umfang unten. Push auf main nach plan-reviewer und grüner Branch-CI, ohne auf die Messung zu warten; Nachtrag 5 (A) nicht im selben Stand.

## Wortlaut → Verständnis → Ergänzung

| Wortlaut | Verständnis | Ergänzung |
|---|---|---|
| Philip, 18.12.2026, zum Ausschluss früherer Schenkel: „das ist wirklich absoluter quatsch! wenn die M5 Analyse den Sweep anzeigt, dann passts“ | `kraftquelleAus` filtert nicht mehr nach `frueherSchenkel`. Was gültig ist, entscheidet allein die M5-Analyse. | Kein Ersatzfilter, keine Altersgrenze. Gilt für Short und Long und alle Instrumente. |
| Philip, 18.12.2026, GBP Short 01.09. 17:37: „der LS des Pivots 01.09. 03:45 ist gültig, wird in der M5 Analyse angezeigt (dann passts sowieso!!)“ | Dieser Trade ist wieder Treffer. | 03:45 und 07:45 werden von derselben Kerze geholt. Laut Handbuch gilt dann das älteste Level, also 03:45; die Sortierung dafür gibt es schon. |

## Wiederverwendet

- `kraftquelleAus` (`src/chartTechnik/structure2/tradeSetup3LqSweep.js`): nur die Bedingung `!l.frueherSchenkel` fällt weg.
- `strukturAnalyse().ls`, `lqLevelGueltig` (`h4Analyse.js`, `lqLevelGueltig.js`): unverändert, einzige Quelle der Gültigkeit.

## Neu gebaut

Nichts.

## Handbuch-Regeln

- `trading/dob-setup.md` › „LQ-Kandidaten und Gültigkeit“: neuer Punkt mit Zitat, dass ein LS aus einem früheren Schenkel trägt. Vorher `handbuch-check`. Eine Regel dagegen steht weder dort noch in den Spec-Tests.
- Unverändert: Seite des Sweeps, R6, R7, LS-Reaktion IN, OB1-Retest in der Sweep-Bewegung, M5-Trend in Trade-Richtung.

## Bleibt stehen (nur benannt)

- `poiStand` und die Zählung der M5-Kraft (`h4Analyse.js`) schließen frühere Schenkel weiter aus, ebenso `dobStructure2Features.js` (Merkmal). Vorgabe des Mainchats (18.12.2026): unverändert lassen, nur benennen. Philip hat dazu nichts gesagt; ob ein solcher LS auch als M5-Kraft zählt, ist offen und steht im Bericht.

## Abnahme

`test/tradeSetup3LqSweepFruehererSchenkel.test.js`, vor dem Code:
- Positiv: GBP Short 01.09. 17:37 ist Treffer mit LS 03:45 (1,35493).
- Negativ: Ein Hoch, das die M5-Analyse nicht als LS zeigt, trägt nicht.
- Long gespiegelt, beides.
- Umgestellt mit Freigabe des Mainchats (18.12.2026): `test/tradeSetup3LqSweep.test.js`, Gold Short 14.09. 10:08. `ok.sweep = false` galt nur wegen des alten Ausschlusses; geprüft werden jetzt `ok.ob1Retest = false` und dass 06:25 kein LS ist. `ls` null und `treffer` false bleiben.
- Jeder andere rote Spec-Test: anhalten.

## Laufzeit

Messung LQ-Sweep 2026 ohne DB (Gold, GBP, EUR): heute, C, A+C, A, also 12 Läufe zu 5 bis 12 min, zwei parallel, rund 50 min. Läuft neben dem Push.

# Nachtrag 5 (A): Interner BOS am älteren, tieferen Pivot

Freigabe: 2026-12-18 Mainchat (DOB TRades), Bau und Messung. Die Push-Sperre ist mit der Freigabe von Nachtrag 9 aufgehoben.

| Wortlaut | Verständnis | Ergänzung |
|---|---|---|
| Frage an Philip: „Soll der Schluss unter so einem älteren, tieferen Tief (hier 14:10) auch als interner BOS zählen, also hier als BOS-2?“ Antwort, 18.12.2026: „ja“ | Ein Schluss hinter einem älteren, noch nicht gebrochenen Pivot ist ein interner BOS, auch wenn danach ein flacheres Pivot kam. Gold M5 14.12.: Schluss 15:35 (3688,81) unter dem Tief 14:10 (3693,96) = BOS-2. Long gespiegelt. | Gilt auf jeder Ebene mit innerer Struktur (4H, 1H, M5), weil die Regel in `internerZickzack` steht. Ein Docht (15:30) bricht das Pivot nicht und macht es nicht ungültig. |

**Festlegung des Mainchats für Bau und Messung (engste Auslegung), nicht Philips Wort. Philip hat nur den Fall oben bestätigt:**
1. **Wie weit zurück?** Nur Pivots des laufenden Schenkels (Pivot-Zeit ab Start-Extrem, im Fall 13:50). Das jüngste Pivot zählt wie bisher auch, wenn es vor dem Start liegt (Spec EUR 30.11.: BOS-1 am Tief 13:00, Start 13:05).
2. **Eine Kerze bricht mehrere Pivots?** Ein BOS. Level ist das jüngste davon, wie heute; alle überschrittenen gelten als gebrochen.
3. **Gegen-BOS am älteren Pivot?** Mit Vorschlag 1 nicht: Der Gegen-BOS am jüngsten Pivot dreht den Schenkel, ältere Hochs davor gehören dann zum alten Schenkel. Folge: Nach der Drehung nach oben ist der Schluss über dem alten Start-Hoch (hier 13:50) kein interner BOS-2. Der Swing-Trend wertet den Bruch des Schenkel-Starts schon getrennt (`level.js`). Soll er auch intern zählen, setzt er den Entry-BOS früher zurück; das wäre eine eigene Entscheidung.

**Wiederverwendet:** `internerZickzack` (`src/chartTechnik/structure2/internerZickzack.js`) mit `queue`, `letztes`, `gebrochen`, `start`; Verbraucher unverändert: `level.js` (Schenkel-Wende, Zwei-BOS-Wende), `tradeSetup3LqSweep.js` (`bosNachExtrem`), `tradeSetup3.js` (`internerSchenkel`, `m5Bos`).

**Neu gebaut:** In `internerZickzack` kommen neben `letztes` die bestätigten, ungebrochenen Pivots des laufenden Schenkels als Kandidaten dazu. Kein zweiter Detektor, kein Filter beim Aufrufer.

**Handbuch-Regeln:** `trading/dob-setup.md` › „Korrektur bestätigt“, Punkt 1 „Schlusskurs hinter dem letzten Tief bzw. Hoch der inneren Struktur“. Neuer Wortlaut (nach `handbuch-check`, erst mit der Freigabe der Wirkung): „… hinter einem noch nicht gebrochenen Tief bzw. Hoch der inneren Struktur: dem letzten oder einem älteren des laufenden inneren Schenkels. Bricht eine Kerze mehrere, ist das ein BOS.“ Nach dem Review ergänzt und freigegeben (18.12.2026, Mainchat): Das ältere Pivot muss in Schenkel-Richtung extremer sein als das letzte. Der Code war schon so.

**Abnahme (Test vor dem Code, `test/structure2InternAelteresPivot.test.js`, Kerzen Gold M5 14.12.):**
- Positiv: BOS-1 15:15 am Tief 14:45, BOS-2 15:35 am Tief 14:10.
- Negativ: 15:30 (nur Docht) ist kein BOS; ein älteres Tief vor dem Schenkel-Start ergibt keinen; eine Kerze durch beide Tiefs ergibt einen BOS, nicht zwei.
- Long gespiegelt. Bestehende Spec-Tests bleiben unverändert; wird einer rot, Meldung an den Mainchat.

**Wirkung (vor dem Push melden):** Vorher/Nachher Gold, GBP, EUR 2026 für LQ-Sweep (wie v11) und HTF-OB (wie v6; liest die innere Struktur über `m5Intern`, `m5Bos`, `h1Intern` und den Swing-Trend). Trades, WR, Max-DD zuerst, ΣR daneben, geänderte Trades namentlich, Mustertrades getroffen ja/nein. Beide Stände rechnen auf demselben Kerzenstand; die gespeicherten Läufe taugen nicht als Vorher, weil ihr Datenende abweicht.

# Nachtrag 8: Ein LS aus einem früheren Schenkel ist M5-Kraft

Freigabe: 2026-12-18 Mainchat (DOB TRades), mit der Ergänzung unten (LS gegen den Trend zählen mit).

## Wortlaut → Verständnis → Ergänzung (Nachtrag 8)

| Wortlaut | Verständnis | Ergänzung |
|---|---|---|
| Philip, 18.12.2026, auf „Zählen Sweeps aus einem früheren Schenkel auch für die Targets?“: „meinst du damit, dass der M5 Analyse indikator ein target für wahrscheinlicher anzeigt? falls ja, dann ist die Frage dumm, denn wie oft soll ich noch sagen, dass LS zu einer Kraftquelle gehört“ | Jeder LS, den die M5-Analyse zeigt, zählt als M5-Kraft und in `ls_long`/`ls_short`, egal aus welchem Schenkel. | Nur M5. 4H und 1H behalten in `ls_long`/`ls_short` ihren Filter, dazu hat Philip hier nichts gesagt. |

## Änderung

- `h4Analyse.js`, `zaehlen`: alle `ls` der M5-Analyse statt ohne `frueherSchenkel`.
- `dobStructure2Features.js`, `lebend`: auf M5 zählt genau, was die Analyse zeigt. Damit entfällt dort neben `frueherSchenkel` auch `gebrochen`: Es rechnet die Lebensdauer ab dem Sweep statt ab dem IN und strich GBP 01.09. 03:45, obwohl die Analyse ihn zeigt.
- Neu gebaut: nichts. Kommentare an beiden Stellen und in `h4Analyse.js` zu `frueherSchenkel` nachziehen.

## Bleibt

- Filter in `h4Analyse.js` bei `ls:` für `poiStand`: andere Sache. Er bestimmt, ab welchem Sweep der POI der Trend-Seite ohne Fib 0,382 zählt, nicht die Kraft. Er gilt auch für 4H und 1H. Auf M5 ohne Wirkung: In 3000 M5-Ständen (GBP bis 01.09., Gold 06.05., 12.05., 14.05., 14.12.) ändert sich ohne ihn kein Ergebnis.

## Ergänzung: LS gegen den M5-Trend zählen mit

- Grundlage: dasselbe Zitat und 03-htf-bias.md („Auf M5 zählt jede Seite ihre LS“; ein gesweeptes Hoch ergibt bärische Kraft, „auch in einem Uptrend“). Der „Offen“-Satz beschrieb nur den Baustand. Diese Zuordnung ist die des Mainchats.
- `h4Poi.js`, `zaehlen`: LS je Seite zählen, mehr gewinnt, gleich viele = neutral. Jeder LS zählt einzeln, auch mehrere an derselben Sweep-Kerze. Nur M5.
- Sperre: Laufen 4H, 1H und M5 gleich und lebt ein M5-LS in diese Richtung, wird das Gegen-Target nie wahrscheinlich. Hat die Gegenseite dann mehr LS, sind beide Targets neutral. Wiederverwendet: `gegenGesperrt` (`hoehereTfMit`).
- Commit a0f47f68 (05.12.2026) steht dem nicht entgegen: Er betraf den Retest eines Gegen-OB, nicht LS, und ist nicht mehr im Code.
- Handbuch: „Offen: LS gegen den Trend zählen noch nicht mit“ streichen.

## Wirkung

- Trades: keine Änderung. Die Setups lesen aus der M5-Analyse LS, Trend, Protected und Retests, nicht die Wahrscheinlichkeit. Die laufenden A/C-Läufe bleiben gültig.
- Anzeige: Es ändert sich nur die Wahrscheinlichkeit der Targets.
- Gespeicherte Merkmale je Trade (`ls_long`, `ls_short`, `wahrscheinlich`, `m5_topdown`) können sich bei einem neuen Lauf ändern. `m5_topdown.sperre` filtert nichts.

## Abnahme (Nachtrag 8)

- GBP 01.09. 16:20 (M5 aufwärts): gezählte LS je Seite und Ergebnis. 17:40 (M5 abwärts) ebenso. Beides gespiegelt.
- Gleichstand = neutral, Sperre = Gegen-Target nicht wahrscheinlich, ohne LS in Trendrichtung greift sie nicht.
- `ls_long` auf M5 zählt diesen LS.
- Negativ: Gold 14.12. 12:00 ohne gezeigten LS bleibt auf beiden Seiten neutral.
- Bestehende Spec-Tests, die rot werden: einzeln mit altem und neuem Wert an den Mainchat, umstellen erst nach Antwort.

## Handbuch (Nachtrag 8)

`00-trading-steps/03-htf-bias/03-htf-bias.md`, Abschnitt „M5: wahrscheinlich ist die Seite mit mehr LS“, nach dem Satz zum Target: „Aus welchem Schenkel das Level stammt, spielt keine Rolle.“ Das Zitat kommt in die Commit-Nachricht, weil Step-Dateien ohne Zitate bleiben. `handbuch-check` davor.

## Laufzeit (Nachtrag 8)

Kein Lauf.

# Nachtrag 9: Verbrauchte Kraft, und alles in einem Paket

Freigabe: 2026-12-18 Mainchat (DOB TRades), Nachtrag 9 als ein Paket (Nachtrag 5 = A, 7, 8, 9), Stand 2de98c20.

Auflagen: Die Spec „OB 12.11. 05:30“ → BOS-4 ist als Folge von A freigegeben, solange Gold Short 12.11. 14:09 Treffer bleibt und im selben Test sonst nichts kippt. GBP 01.09. 16:20 in `m5KraftLsJeSeite` darf neu geschrieben werden. Gold 17.11. 13:15 bleibt wie auf main. Für Setup-Trades mit verbrauchtem LS ändert sich nichts.

**Paket für einen Push:** Nachtrag 7 (LS aus früherem Schenkel trägt das Setup), Nachtrag 8 (er zählt als M5-Kraft, LS gegen den Trend zählen mit), Nachtrag 9 (verbrauchte Kraft) und Nachtrag 5 (A, interner BOS am älteren Pivot). A lässt sich konfliktfrei dazulegen. Die Messungen aus Nachtrag 5 bis 7 entfallen auf Philips Wort vom 18.12.2026: „brauch ma nicht messen, kannst direkt lauf starten.“

**Regel:** Ein M5-LS zählt nicht mehr als Kraft, sobald nach dem Sweep eine M5-Kerze jenseits des Swing-Extrems schließt, das beim Sweep in LS-Richtung schon stand.

## Wortlaut → Verständnis → Ergänzung (Nachtrag 9)

| Wortlaut | Verständnis | Ergänzung |
|---|---|---|
| Philip, 18.12.2026, zu EUR 02.11. 15:10 und den vier Tiefs vom 28.10.: „zu alt weil: diese LS haben dafür gesorgt, dass der swing.high 30.10. 02:15 nach oben weiter bullisch fortgeführt wird. also ist die Kraft schon verbraucht“ | Der Grund ist Verbrauch, nicht Alter. Die LS haben den Uptrend über sein altes Hoch getragen; damit ist ihre Kraft weg. | Maßstab ist das Extrem, das beim Sweep stand (1,11690 vom 28.10. 19:45), überschritten am 29.10. 16:10. Entscheidung des Mainchats, nicht Philips Wort. |
| Philip, 05.12.2026 (laut Mainchat): „es geht von kraft zu kraft … der M5-LS von dem XAU Beispiel reicht aus um mindestens mal das nächste short-target anzulaufen. Danach muss man halt wieder gucken“ | Das nächste Target allein beendet den LS nicht. | – |
| Philip, 07.12.2026, auf die Frage „Variante (a) bauen“ (LS zählt, bis ein Kurs jenseits des Sweep-Levels schließt): „Ja, (a) + main“ | Dieses Ende bleibt. Der Verbrauch kommt als zweites Ende dazu. | Darum wird der Handbuchsatz „ein erreichtes Target beendet ihn hier nicht“ ergänzt, nicht ersetzt. |
| Philip, 18.12.2026: „der LS des Pivots 01.09. 03:45 ist gültig“ (GBP Short 01.09. 17:37) | Er muss beim Entry noch zählen. | Deshalb Schluss, nicht Docht: Der Docht 17:25 (1,35243) liegt 0,4 Pip unter dem Extrem 1,35247. Verworfen ist auch das Extrem, das erst nach dem Sweep entsteht; es hätte 03:45 um 17:20 beendet. |

## Festlegungen

- **Swing-Extrem:** `ende` aus `trendRanges` (`h4Analyse.js`), also swing.high des Uptrends bzw. swing.low des Downtrends. Genommen wird die jüngste M5-Range in LS-Richtung, die beim Sweep schon ein Extrem hat.
- **As-of:** Aufruf mit Stand und Obergrenze = Sweep-Zeit. Ein Pivot, das erst danach bekannt wird, zählt nicht.
- **Ungekürzte M5-Ebene** (`chain.levels.M5`) statt des Fensters ab der Wurzel. Sonst fällt die alte Range heraus, sobald die Wurzel weiterwandert, und der LS hätte kein Extrem mehr. In der Probe (je 1.200 Stände Gold, GBP, EUR) fehlte es so nie; mit Fenster bei GBP an 121 Ständen.
- **Keine Range in LS-Richtung beim Sweep:** Dann gibt es nichts zu überschreiten. Der LS zählt bis zum Schluss jenseits des Sweep-Levels, wie heute.
- **Ab wann:** erste Kerze nach der Sweep-Kerze. Einmal verbraucht bleibt verbraucht.
- **Jeder LS zählt einzeln**, auch mehrere an einer Sweep-Kerze, wie in Nachtrag 8.
- **Nur M5-Kraft.** Das Setup LQ-Sweep + DOB, 4H und 1H bleiben unverändert. Der LS bleibt im Chart sichtbar.

## Wiederverwendet (Nachtrag 9)

`trendRanges`, `geschlossen`, `memo` (`h4Analyse.js`), `schlussZurueck` (`pivots.js`), `zaehlen` in `poiStand` (`h4Poi.js`).

## Neu gebaut (Nachtrag 9)

- `lsVerbraucht(L, ls, asOf)` in `h4Analyse.js`, rund 5 Zeilen. Gab es nicht: Verbrauch einer Kraft wurde nirgends bestimmt.
- `strukturAnalyse` gibt jedem M5-LS `verbraucht` mit. `zaehlen` und `dobStructure2Features.js` (`ls_long`, `ls_short`) lesen dasselbe Feld; ein verbrauchter LS zählt in beiden nicht. Das ändert die Bestätigung aus Nachtrag 8 „genau die gezeigten“ in „die gezeigten, nicht verbrauchten“.
- `dobStructure2Features.js`: `gebrochen` ist auf M5 immer falsch, weil die Analyse nur lebende LS zeigt. Bisher stand 03:45 dort als gebrochen und wurde trotzdem gezählt.

## Abnahme (Nachtrag 9), Test vor dem Code

| Stand (Berlin) | LS Long : Short gezeigt | davon zählen | Ergebnis |
|---|---|---|---|
| EUR 02.11. 15:00, 15:10, 15:35 | 4 : 0 | 0 : 0 | Gleichstand (Philips Urteil) |
| Gold 17.11. 13:20, 14:30 | 0 : 6 | 0 : 2 (16.11. 03:40, 17.11. 10:45) | Short (Philips Urteil) |
| Gold 17.11. 13:15 | 0 : 5 | 0 : 1 (16.11. 03:40) | Short, wie heute im Test |
| GBP 01.09. 16:10, 16:20 | 1 : 5 | 0 : 0 | neutral |
| GBP 01.09. 17:20 | 1 : 7 | 0 : 2 (03:45, 07:45) | Short |
| GBP 01.09. 17:25, 17:35, 17:40 | 0 : 7 | 0 : 2 (03:45, 07:45) | Short |

- Negativ: Docht jenseits des Extrems verbraucht nicht (GBP 17:35). Extrem erst nach dem Sweep bekannt zählt nicht.
- Gespiegelt: GBP-Stände mit gespiegelten Kursen.
- `ls_short` auf M5 ist bei GBP 17:35 gleich 2.

**Bestehende Spec-Tests (Probe mit dem ganzen Paket, 63 Dateien Struktur, M5, TS3, LQ, Lib-Schnappschuss):**
- Durch Nachtrag 9 kippt kein Test von `main`. EUR 02.11. in `m5PoiRetestExakt` war mit Nachtrag 8 allein rot und ist jetzt wieder grün, unverändert.
- Rot ist nur `test/m5KraftLsJeSeite.test.js`, GBP 01.09. 16:20, Original und gespiegelt: Short wahrscheinlich → neutral. Das ist mein eigener Test aus diesem Paket, nie auf `main` und nie von Philip beurteilt. Er wird neu geschrieben, der Satz „Nie aufweichen“ entfällt dort.
- Aus den Teilen davor umgestellt: `tradeSetup3LqSweep`, Gold Short 14.09. 10:08 (Nachtrag 7, freigegeben) und `tradeSetup3`, Merkmal „OB 12.11. 05:30 löst einen internen BOS aus“: keinen → BOS-4 am Tief 03:40 (A).

**Lib-Galerie** (CLAUDE.md „Neue Lib-Erkennung“): `lsVerbraucht.cases.js`, 20 verbrauchte und 10 noch zählende LS aus den vorhandenen Kerzen der M5-LS-Beispiele, davon 8 Docht-Fälle. Das Extrem ist je Fall mit einer Kette gegengerechnet, die nur die Kerzen bis zum Sweep kennt.

**Ende der Sperre (4H, 1H, M5 gleich), Befund des Reviewers zu 6b4f8eef.** Freigabe: 2026-12-18 Mainchat (DOB TRades), Variante A. Das ist die Entscheidung des Mainchats, nicht Philips Wort; widerspricht er, kommt ein Folgeauftrag.
- Eine Lebensdauer je LS: Die Sperre liest dasselbe Feld wie die Zählung. Im Handbuch wird aus „nicht gebrochen, Target nicht erreicht“ dann „nicht gebrochen, Kraft nicht verbraucht“. Der Code bleibt.
- Der alte Satz vom 05.12. geht auf Philip zurück: „… reicht aus um mindestens mal das nächste short-target anzulaufen. Danach muss man halt wieder gucken“. Jünger sind sein „Ja, (a) + main“ (07.12.) und „also ist die Kraft schon verbraucht“ (18.12.).
- Verworfen (B): eigenes Ende am Target nur für die Sperre. Derselbe LS hätte zwei Lebensdauern, gegen CLAUDE.md „Jeder Fachbegriff hat in der Lib genau einen Wert“.
- Wirkung laut Reviewer: In 4.500 M5-Ständen (je 1.500 Gold, GBP, EUR) griff die Sperre nie. Weil ein verbrauchter LS nicht mehr sperrt, gibt es bei EUR 36 Stände (ab 26.10. 11:10) mit gleichem Trend auf allen drei Ebenen und wahrscheinlichem Gegen-Target.

## Gold 17.11. 13:15: belegt, nicht geändert

- 07.12.2026, `0c4fa199`: Gleichstand, nach Philips „13:15: LS nicht erkannt, aber bullische OB. ich hab doch gesagt ein OB reicht nicht mehr.“
- 15.12.2026, `773d7d07`: Short wahrscheinlich, weil seitdem auch ältere LS zählen. Der Bericht der Session nennt das „freigegeben“. Eine Zustimmung von Philip ist nicht zu finden: Er schrieb „okay dann ist alles geklärt und es wird gebaut oder?“, und erst die Antwort darauf nannte die Änderung bei 13:15.
- Auch mit Nachtrag 9 bleibt ein LS übrig: Hoch 16.11. 03:40, geholt 15:45. Das swing.low beim Sweep (3.832,18 vom 16.11. 06:55) ist bis 13:15 nicht unterschritten.

## Abhängigkeit: Session swing-start-bruch

Mit ihrer Probe (Stand v3) auf diesem Paket gerechnet:
- EUR 02.11.: M5 wird aufwärts, es bleibt 0 : 0 und damit Gleichstand. Ihr Fall B ist damit gelöst. Die Targets ändern sich.
- Gold 17.11.: alle drei Stände gleich.
- GBP 01.09.: gleiches Ergebnis, andere Zahlen. 16:10 und 16:20 zeigen 0 : 5 statt 1 : 5; ab 17:20 zählt zusätzlich das Hoch 11:40 (geholt 16:00), also 0 : 3 statt 0 : 2.
- Prüfpunkt für ihren Rebase: Die LS-Zahlen bei GBP ziehen mit, die Ergebnisse dürfen es nicht.

## Handbuch-Regeln (Nachtrag 9)

`handbuch-check` davor, Commit zusammen mit dem Code, ohne Zitate und Daten.
- `03-htf-bias.md`, „M5: wahrscheinlich ist die Seite mit mehr LS“. Nach „ein erreichtes Target beendet ihn hier nicht.“ kommt: „Seine Kraft ist verbraucht, sobald eine M5-Kerze jenseits des Swing-Extrems schließt, das beim Sweep in LS-Richtung schon stand (Long: swing.high des jüngsten Uptrends, Short: swing.low des jüngsten Downtrends). Aus welchem Schenkel das Level stammt und ob der LS gegen den Trend läuft, spielt keine Rolle.“ Der Satz „Offen: LS gegen den Trend zählen noch nicht mit“ entfällt, „Trend-Richtung und DOBs als weitere Argumente“ bleibt offen.
- `dob-setup.md`: früherer Schenkel (Nachtrag 7) und Wortlaut zu A (Nachtrag 5).

## Laufzeit (Nachtrag 9)

Kein Lauf in diesem Paket. Tests je Durchgang wenige Minuten. Der neue Jahreslauf kommt später auf Ansage des Mainchats.
