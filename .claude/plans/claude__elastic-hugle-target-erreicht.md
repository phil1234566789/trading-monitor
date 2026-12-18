# Plan: Läuft der Kurs über das Trend-Extrem hinaus, zählt für Target und Fib sofort das neue

Freigabe: 2026-12-18 Mainchat (DOB TRades), auch für die Fassung „neues Extrem sofort“. Der Vorbehalt zum abgenommenen H4-Stand GBP ist erledigt: Philip, 18.12.2026 (weitergereicht), zu den 27 Linien: „ja, übernehmen“.

Anlass: Gold Short 12.11.2026 06:08 (HTF-OB, Mustertrade) fehlt auf main. Der Mustertrade-Schutz würde den neuen Lauf abbrechen.

## Wortlaut → Verständnis → Ergänzung

| Wortlaut | Verständnis | Ergänzung |
|---|---|---|
| Philip: „die mustertrades, die gesichert werden sollen habe ich ja geflagged“ | Gold Short 12.11. 06:08 muss wieder Treffer sein. | Er kommt über eine Regelkorrektur zurück, nicht über eine Ausnahme. |
| Philip, 18.12.2026 (weitergereicht): „korrekt. das aktuelle 1H Short target liegt grad auf 11.11. 21:05 aber 12.11. 01:10 bildet schon tiefere extreme. daher ist 11.11. 21:05 richtig veraltet. das ist ein echter fehler“ | Das Tief 11.11. 21:00 ist ab der ersten tieferen Kerze kein Short-Target mehr. | – |
| Philip, 18.12.2026 (weitergereicht): „alternativ warten wir auf kein pivot. tiefere 1h kerze heißt halt nun mal neues extrem. das passt auch zum M5 trading. 1H ist ne gefühlte ewigkeit im M5“ | Läuft eine Kerze über das Trend-Extrem hinaus, ist ihr Extrem sofort das Target und läuft mit jeder weiteren mit. Kein Warten auf den Pivot, keine Lücke. | Es zählt die geschlossene Kerze der jeweiligen TF. Gleichstand zählt nicht. Gilt auf 4H, 1H und M5 und für Longs gespiegelt. M5: Liegt das neue Extrem in der Spread Hour, ist es wie bisher kein Target. |
| Philip dazu am Gold Short 29.04. 13:05: altes Tief 4554,82, neues Tief 4551,42 | Bedingung 6 des HTF-OB-Setups liest dasselbe Extrem wie das Target im Chart, ohne Ausnahme. | Das Protected als zweiter Weg in Bedingung 6 bleibt. |
| Philip, 18.12.2026 (weitergereicht), zum Fib: „jo fib wird aufs neue tief gezogen, so mach ichs als Mensch auch“ | Fib und Target messen am selben laufenden Extrem, auf 4H, 1H und M5: Schwelle 0,382 für Trend-POI und LQ-Level als Target, gezeichnete Striche 0,5 und 0,382. | Die Linie im Swing-Zickzack endet mit am neuen Extrem, weil die Striche auf ihr sitzen. Planfreigabe für diesen Teil: Mainchat, 18.12.2026. |
| Philip, 18.12.2026 (weitergereicht), auf „Soll das Label sofort mitwandern (samt der 34 Stände) oder bis zum Pivot stehen bleiben?“: „Ja, mitwandern“ | Die Beschriftung „Uptrend.high“ bzw. „Downtrend.low“ steht sofort am neuen Extrem, auf 4H, 1H und M5. | `strukturAnalyse().ranges` behält das bestätigte Pivot, weil LS und Protected daran messen. Gezeichnet wird mit `swingRanges`. |

Nur Target, Fib und die Beschriftung des Trend-Extrems ändern sich. Pivots, BOS, CHoCH, Trendwechsel und LS behalten ihre Pivot-Bestätigung. Das CHoCH-Level (`level.js`) misst sein 0,382 schon immer an der laufenden Kerze.

**Folge für Retests:** Ihr Ziel ist das Target bei der Berührung. Weil es jetzt das laufende Extrem ist, leben manche Retests länger und manche kürzer (GBP 1H, OB 23.01. 21:00: Ende 25.01. 21:00 statt 26.01. 15:00). Über die geflaggten Trades hinaus ist die Wirkung auf die Setups nicht beziffert; das zeigt der nächste Lauf.

## Ursache

1. Der 1H-OB 11.11. 18:00 (3998,47 bis 4006,87) wird um 02:00 retestet. Als Short-Target gilt da das Trend-Tief 3982,53 vom 11.11. 21:00.
2. Dieses Tief war schon um 00:00 unterschritten (3978,11), um 01:00 noch tiefer (3968,70). 3968,70 ist aber erst um 04:00 als Pivot bestätigt, bis dahin steht das alte Tief als Extrem da.
3. Die Kerze 03:00 (Tief 3973,87) „erreicht“ 3982,53 ein zweites Mal. Der Retest gilt als verbraucht, `m5AusH1Box` scheitert.

**Auslöser:** `8eba649f` (15.12.2026, top-down root), mit je einer Kette vor und nach dem Commit geprüft. Vorher war das Target 3945,66, die hintere Kante eines älteren bullischen 1H-OB. Seit dem Commit liest 1H erst ab dem 4H-Trendstart, der OB fällt weg und das Extrem springt ein. Der Fehler selbst ist älter, der Commit hat ihn hier nur sichtbar gemacht.

## Wiederverwendet

`h4Targets` (`h4Targets.js`), `targetKontextNeu`, `trendRanges`, `spreadHour` (`h4Analyse.js`), `tradeSetup3`. Der Retest-Lebenslauf in `h4Poi.js` bleibt unverändert.

## Neu gebaut

- `weitestesExtrem` in `h4Analyse.js`: das bestätigte Extrem des Trends oder, sobald eine Kerze weiter lief, das weiteste Kerzen-Extrem danach. Es steht als `range.ende` im Target-Kontext, einen zweiten Wert gibt es dort nicht.
- Leser: `h4Targets` (Target-Linie, Retest-Ende, 0,382 für LQ-Level), `h4Poi.js` (0,382 für den Trend-POI), `trendExtrem` für Bedingung 6 in `tradeSetup3.js` und die Quellen-Angabe in `structure2Abnahme.js`, `swingRanges` für Beschriftung, Zickzack-Linie und Fib-Striche im Chart.
- Durchgesehen und nicht betroffen: LS-Gültigkeit, LS-Verbrauch (`lsVerbraucht`) und Protected messen bewusst am bestätigten Pivot. Das Cockpit liest keine Ranges. `dobStructure2Features.js` liest Targets, Trend-POI und LS, dazu aus `messFelder` (`context.js`, `extremZiel`) `zielTyp`/`zielPreis`. Die MCP-Tools zeigen kein Trend-Extrem. Pins übernehmen Preis und Zeit der gezeichneten Linie.
- `zielPreis`/`extremZiel` bleibt unverändert wie auf main (Entscheidung des Mainchats, 18.12.2026, nicht Philips Wort). Abgrenzung: Es meint das nächste unberührte bestätigte Pivot einer höheren TF jenseits des Kurses, nicht das Trend-Extrem, und ist damit kein zweiter Wert für denselben Begriff. Kein Code zeichnet oder filtert damit. Ob das Feld wegkann, ist ein eigener Folgepunkt.
- Die Zwischenfassung dieses Branches (`extremUeberschritten`, kein Target bis zum Pivot) fällt wieder weg.

## Handbuch-Regeln

`target-findung.md` › Was als Target-Kandidat zählt: „der Kurs war schon da“ gilt für Pivot und OB, das Trend-Extrem war nicht genannt. Dort kommt ein Satz dazu: überschrittenes Trend-Extrem, das neue zählt sofort mit der geschlossenen Kerze, Gleichstand zählt nicht.

`fibonacci.md` › Fibonacci zeichnen: „läuft das Fib mit“ bekommt den Zeitpunkt, sofort und ohne auf den Pivot zu warten. `target-findung.md`: ungesweeptes LQ-Level ist erst ab 0,382 ein Target. Die Regel ist alt und getestet (Philip, 02.12.2026: „wenn das 4h LS vom 19.01. 23:00 dabei ist, dann ja ok“), im Handbuch fehlte sie.

## Abnahme, Test vor dem Code

Probe auf einer Wegwerfkopie von 5a7d923a (mit Schenkel-Regel), gleiches Ergebnis wie vorher auf 601de143:

| Geflaggter Trade | vorher | nachher |
|---|---|---|
| Gold Short 29.04. 13:05 (HTF-OB) | Treffer | Treffer |
| Gold Short 12.11. 06:08 (HTF-OB) | fehlt | Treffer |
| Gold Short 12.11. 14:09 (HTF-OB) | Treffer | Treffer |
| Gold Short 05.02. 20:06 (LQ-Sweep) | Treffer | Treffer |
| Gold Short 14.05. 16:24 (LQ-Sweep) | Treffer | Treffer |
| Gold Short 14.12. 15:50 (LQ-Sweep) | fehlt | fehlt (anderer Grund, FVG-Größe) |
| GBP Short 03.08. 09:03 (LQ-Sweep) | Treffer | Treffer |
| GBP Short 01.09. 17:37 (LQ-Sweep) | Treffer | Treffer |

In derselben Gold-Session kommt Short 12.11. 06:41 dazu. Er stand schon in Lauf v4, als Verlust.

- Positiv: 1H-Stand 12.11.: um 01:00 ist 3978,11 Short-Target, um 02:00 bis 07:00 3968,70 (als Pivot erst um 04:00 bestätigt); der Retest des OB 11.11. 18:00 lebt bis 07:00. Kurse gespiegelt ebenso.
- Negativ: Ein nicht unterschrittenes Extrem bleibt Target, Gleichstand ebenso. Wird 3968,70 nach dem Retest erreicht, endet der Retest wie bisher. Stand 02:00 kennt keine spätere Kerze.
- `tradeSetup3`: Gold Short 12.11. 06:08 als Treffer. Die Kette braucht `stand` (1H ab dem 4H-Trendstart) wie Chart und Lauf; der bestehende Test in `tradeSetup3.test.js` baut sie ohne und war deshalb immer grün.

**Kippende Specs (62 betroffene Dateien, 817 Tests, auf 5a7d923a): genau einer.** `test/structure2H4TrendPoi.test.js`, „Replay 06.03. 19:00: keine Retest-Box mehr, die POI-Box 01.03. 19:00 bleibt“, GBP 4H.
- Alt: keine Box „4H-OB Retest“. Neu: eine Box, der 4H-OB 03.03. 07:00 (1,33601 bis 1,34119), Retest 03.03. 19:00.
- Grund: derselbe Fehler. Als Target galt beim Retest das Tief 1,33138 vom 02.03. 07:00, der Kurs war um 15:00 schon bei 1,32524. Danach zählt 1,32524, und das ist bis 06.03. 19:00 nicht erreicht.
- Der OB 03.03. 03:00, den der Testkommentar nennt, bleibt verbraucht. Die POI-Box bleibt.
- Die Datei trägt „Nie aufweichen“, der Test stützt sich auf ein weitergereichtes „Ja, ausliefern“ von Philip. Die Umstellung ist freigegeben (Mainchat, 18.12.2026, mit Philips „yes muss behoben werden“). Nur dieser eine Spec.

**Freigegeben von Philip:** `test/structure2H4Abnahme.test.js`, sein abgenommener Stand GBP 4H. Nach seinem „ja, übernehmen“ vom 18.12.2026 (weitergereicht) übernimmt die Fixture genau diese 27 Linien, per Skript gegen jede weitere Abweichung geprüft. An 27 von 156 Ständen ändert sich nur die Target-Linie der Trend-Seite: 3 springen auf das neue Extrem, 24 kommen dazu, wo bis zum Pivot keine war. Retests, POI, LS und die Gegenseite bleiben.

| Replay | Seite | Linie bisher | Linie neu | Kerze des neuen Extrems |
|---|---|---|---|---|
| 09.01. 07:00 | Short | keine | 1,34044 | 09.01. 07:00 |
| 09.01. 11:00 | Short | 1,34153 | 1,33891 | 09.01. 11:00 |
| 09.01. 15:00 | Short | keine | 1,33891 | 09.01. 11:00 |
| 15.01. 11:00 | Short | keine | 1,33683 | 15.01. 11:00 |
| 15.01. 15:00 | Short | keine | 1,33622 | 15.01. 15:00 |
| 15.01. 19:00 | Short | keine | 1,33622 | 15.01. 15:00 |
| 18.01. 19:00 | Short | keine | 1,33199 | 18.01. 19:00 |
| 18.01. 23:00 | Short | 1,33622 | 1,33199 | 18.01. 19:00 |
| 20.01. 07:00 | Long | keine | 1,34914 | 20.01. 07:00 |
| 20.01. 11:00 | Long | keine | 1,34914 | 20.01. 07:00 |
| 22.01. 15:00 | Long | keine | 1,34987 | 22.01. 15:00 |
| 22.01. 19:00 | Long | keine | 1,35065 | 22.01. 19:00 |
| 22.01. 23:00 | Long | keine | 1,35081 | 22.01. 23:00 |
| 23.01. 03:00 | Long | keine | 1,35081 | 22.01. 23:00 |
| 23.01. 07:00 | Long | keine | 1,35344 | 23.01. 07:00 |
| 23.01. 11:00 | Long | keine | 1,35363 | 23.01. 11:00 |
| 23.01. 15:00 | Long | keine | 1,36225 | 23.01. 15:00 |
| 23.01. 19:00 | Long | keine | 1,36451 | 23.01. 19:00 |
| 25.01. 19:00 | Long | keine | 1,36677 | 25.01. 19:00 |
| 25.01. 23:00 | Long | keine | 1,36803 | 25.01. 23:00 |
| 26.01. 03:00 | Long | keine | 1,36803 | 25.01. 23:00 |
| 26.01. 15:00 | Long | keine | 1,37128 | 26.01. 15:00 |
| 26.01. 19:00 | Long | 1,36803 | 1,37128 | 26.01. 15:00 |
| 27.01. 11:00 | Long | keine | 1,37481 | 27.01. 11:00 |
| 27.01. 15:00 | Long | keine | 1,37905 | 27.01. 15:00 |
| 27.01. 19:00 | Long | keine | 1,38684 | 27.01. 19:00 |
| 27.01. 23:00 | Long | keine | 1,38684 | 27.01. 19:00 |

**Freigegeben von Philip, 18.12.2026 (weitergereicht): „Ja, übernehmen“.** Das Fib ändert an 9 weiteren Ständen den Trend-POI samt Box. Die Fixture übernimmt genau diese, per Skript gegen jede weitere Abweichung geprüft.

| Replay | Seite | Trend-POI bisher | Trend-POI neu |
|---|---|---|---|
| 18.01. 19:00 und 23:00 | Short | OB 13.01. 15:00 (1,34538–1,34942), Box „4H-OB Retest“ | OB 15.01. 11:00 (1,34231–1,34382) |
| 23.01. 15:00 | Long | OB 22.01. 15:00 (1,34012–1,34524) | OB 23.01. 07:00 (1,34819–1,35001) |
| 23.01. 19:00, 25.01. 19:00 und 23:00, 26.01. 03:00 | Long | OB 22.01. 15:00 (1,34012–1,34524) | OB 23.01. 15:00 (1,35139–1,35363) |
| 05.02. 23:00, 06.02. 03:00 | Short | OB 04.02. 15:00 (1,36943–1,37287) | OB 05.02. 03:00 (1,36392–1,36473) |

Neue Specs zum Fib: `structure2H4TrendPoi.test.js` (Replay 18.01. 19:00, Short und gespiegelt), `h4AnalyseZigzag.test.js` (Linie und Striche enden am neuen Extrem). Sonst kippt kein Spec.

**Freigegeben von Philip, 18.12.2026 (weitergereicht): „Ja, mitwandern“.** 34 Stände, je nur Preis und Zeit der einen Beschriftung:

| Replay | Beschriftung | bisher | neu |
|---|---|---|---|
| 09.01. 07:00 | Downtrend.low | 1,34153 (08.01. 11:00) | 1,34044 (09.01. 07:00) |
| 09.01. 11:00 | Downtrend.low | 1,34153 (08.01. 11:00) | 1,33891 (09.01. 11:00) |
| 09.01. 15:00 | Downtrend.low | 1,34153 (08.01. 11:00) | 1,33891 (09.01. 11:00) |
| 15.01. 11:00 | Downtrend.low | 1,33891 (09.01. 11:00) | 1,33683 (15.01. 11:00) |
| 15.01. 15:00 | Downtrend.low | 1,33891 (09.01. 11:00) | 1,33622 (15.01. 15:00) |
| 15.01. 19:00 | Downtrend.low | 1,33891 (09.01. 11:00) | 1,33622 (15.01. 15:00) |
| 18.01. 19:00 | Downtrend.low | 1,33622 (15.01. 15:00) | 1,33199 (18.01. 19:00) |
| 18.01. 23:00 | Downtrend.low | 1,33622 (15.01. 15:00) | 1,33199 (18.01. 19:00) |
| 20.01. 07:00 | Uptrend.high | 1,34348 (19.01. 15:00) | 1,34914 (20.01. 07:00) |
| 20.01. 11:00 | Uptrend.high | 1,34348 (19.01. 15:00) | 1,34914 (20.01. 07:00) |
| 22.01. 15:00 | Uptrend.high | 1,34914 (20.01. 07:00) | 1,34987 (22.01. 15:00) |
| 22.01. 19:00 | Uptrend.high | 1,34914 (20.01. 07:00) | 1,35065 (22.01. 19:00) |
| 22.01. 23:00 | Uptrend.high | 1,34914 (20.01. 07:00) | 1,35081 (22.01. 23:00) |
| 23.01. 03:00 | Uptrend.high | 1,34914 (20.01. 07:00) | 1,35081 (22.01. 23:00) |
| 23.01. 07:00 | Uptrend.high | 1,34914 (20.01. 07:00) | 1,35344 (23.01. 07:00) |
| 23.01. 11:00 | Uptrend.high | 1,34914 (20.01. 07:00) | 1,35363 (23.01. 11:00) |
| 23.01. 15:00 | Uptrend.high | 1,34914 (20.01. 07:00) | 1,36225 (23.01. 15:00) |
| 23.01. 19:00 | Uptrend.high | 1,34914 (20.01. 07:00) | 1,36451 (23.01. 19:00) |
| 25.01. 19:00 | Uptrend.high | 1,34914 (20.01. 07:00) | 1,36677 (25.01. 19:00) |
| 25.01. 23:00 | Uptrend.high | 1,34914 (20.01. 07:00) | 1,36803 (25.01. 23:00) |
| 26.01. 03:00 | Uptrend.high | 1,34914 (20.01. 07:00) | 1,36803 (25.01. 23:00) |
| 26.01. 15:00 | Uptrend.high | 1,36803 (25.01. 23:00) | 1,37128 (26.01. 15:00) |
| 26.01. 19:00 | Uptrend.high | 1,36803 (25.01. 23:00) | 1,37128 (26.01. 15:00) |
| 27.01. 11:00 | Uptrend.high | 1,37128 (26.01. 15:00) | 1,37481 (27.01. 11:00) |
| 27.01. 15:00 | Uptrend.high | 1,37128 (26.01. 15:00) | 1,37905 (27.01. 15:00) |
| 27.01. 19:00 | Uptrend.high | 1,37128 (26.01. 15:00) | 1,38684 (27.01. 19:00) |
| 27.01. 23:00 | Uptrend.high | 1,37128 (26.01. 15:00) | 1,38684 (27.01. 19:00) |
| 05.02. 03:00 | Downtrend.low | 1,36226 (02.02. 15:00) | 1,36156 (05.02. 03:00) |
| 05.02. 07:00 | Downtrend.low | 1,36226 (02.02. 15:00) | 1,35562 (05.02. 07:00) |
| 05.02. 11:00 | Downtrend.low | 1,36226 (02.02. 15:00) | 1,35396 (05.02. 11:00) |
| 05.02. 15:00 | Downtrend.low | 1,36226 (02.02. 15:00) | 1,35171 (05.02. 15:00) |
| 05.02. 19:00 | Downtrend.low | 1,36226 (02.02. 15:00) | 1,35171 (05.02. 15:00) |
| 05.02. 23:00 | Downtrend.low | 1,36226 (02.02. 15:00) | 1,35081 (05.02. 23:00) |
| 06.02. 03:00 | Downtrend.low | 1,36226 (02.02. 15:00) | 1,35081 (05.02. 23:00) |

**Umgestellt, beide erst auf diesem Branch entstanden:** `structure2TargetErreicht.test.js` und zwei Fälle in `structure2H4Targets.test.js` verlangten kein Target bis zur Pivot-Bestätigung, jetzt das laufende Extrem. Auf main kippt sonst kein weiterer Spec.

## Laufzeit

Tests wenige Minuten. Kein Lauf in diesem Paket. Kette und Analyse (M5 + 1H, Gold, 120 Stände): rund 36 ms je Stand, vorher und nachher gleich.
