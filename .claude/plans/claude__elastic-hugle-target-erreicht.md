# Plan: Ein Extrem, das der Kurs schon unterschritten hat, ist kein Target mehr

Freigabe: 2026-12-18 Mainchat (DOB TRades)

Anlass: Gold Short 12.11.2026 06:08 (HTF-OB, Mustertrade) fehlt auf main. Der Mustertrade-Schutz würde den neuen Lauf abbrechen.

## Wortlaut → Verständnis → Ergänzung

| Wortlaut | Verständnis | Ergänzung |
|---|---|---|
| Philip: „die mustertrades, die gesichert werden sollen habe ich ja geflagged“ | Gold Short 12.11. 06:08 muss wieder Treffer sein. | Er kommt über eine Regelkorrektur zurück, nicht über eine Ausnahme. |
| Mainchat, 18.12.2026: „Ein Target, das der Kurs schon vor dem Retest unterschritten hatte …, kann danach nicht mehr als erreicht zählen.“ | Ist das Trend-Extrem schon überschritten, fällt es als Target weg, bis das neue Extrem als Pivot bestätigt ist. | Gilt auf 4H, 1H und M5 und für beide Richtungen. Jenseits heißt weiter als das Extrem, Gleichstand zählt nicht. |
| Philip, 18.12.2026 (weitergereicht): „korrekt. das aktuelle 1H Short target liegt grad auf 11.11. 21:05 aber 12.11. 01:10 bildet schon tiefere extreme. daher ist 11.11. 21:05 richtig veraltet. das ist ein echter fehler“ | Das Tief 11.11. 21:00 ist ab der ersten tieferen Kerze kein Short-Target mehr. | – |
| Philip zum Satz „Dann gilt erst das neue, tiefere Tief. Für Longs gilt es umgekehrt mit Hochs.“: „ganz genau“, „yes muss behoben werden“ | Danach zählt das neue Extrem, Long gespiegelt. | Ab seiner Bestätigung als Pivot; dazwischen hat die Seite kein Extrem als Target (Mainchat). |

## Ursache

1. Der 1H-OB 11.11. 18:00 (3998,47 bis 4006,87) wird um 02:00 retestet. Als Short-Target gilt da das Trend-Tief 3982,53 vom 11.11. 21:00.
2. Dieses Tief war schon um 00:00 unterschritten (3978,11), um 01:00 noch tiefer (3968,70). 3968,70 ist aber erst um 04:00 als Pivot bestätigt, bis dahin steht das alte Tief als Extrem da.
3. Die Kerze 03:00 (Tief 3973,87) „erreicht“ 3982,53 ein zweites Mal. Der Retest gilt als verbraucht, `m5AusH1Box` scheitert.

**Auslöser:** `8eba649f` (15.12.2026, top-down root), mit je einer Kette vor und nach dem Commit geprüft. Vorher war das Target 3945,66, die hintere Kante eines älteren bullischen 1H-OB. Seit dem Commit liest 1H erst ab dem 4H-Trendstart, der OB fällt weg und das Extrem springt ein. Der Fehler selbst ist älter, der Commit hat ihn hier nur sichtbar gemacht.

## Wiederverwendet

`h4Targets` (`h4Targets.js`; im Kopf steht schon „Erreichte Kandidaten fallen weg“, das Extrem hielt sich nicht daran), `targetKontextNeu`, `trendRanges` (`h4Analyse.js`), `ungetroffen` (`h4Analyse.js`). Der Retest-Lebenslauf in `h4Poi.js` bleibt unverändert: Ohne Target nimmt er schon heute das nächste.

## Neu gebaut

- `targetKontextNeu` gibt `extremUeberschritten` mit: Eine Kerze nach dem Extrem bis zum Stand lief weiter als das Extrem. Geprüft mit dem vorhandenen `ungetroffen`.
- `h4Targets` nimmt das Extrem dann nicht als Target. Zusammen rund 3 Zeilen.

**Verworfen:** Prüfung nur im Retest-Lebenslauf (`h4Poi.js`). Gleiches Ergebnis bei Trades und Specs, aber die Regel stünde beim Aufrufer, und POI-Ende, Kraft und LS-Ausnahme läsen weiter das erledigte Target.

**Sichtbare Folge:** Zwischen Unterschreiten und Pivot-Bestätigung fehlt auf der Trend-Seite die Target-Linie, wenn kein Gegen-OB als Target da ist. Wie oft das vorkommt, ist nicht gezählt.

## Handbuch-Regeln

`target-findung.md` › Was als Target-Kandidat zählt: „der Kurs war schon da“ gilt für Pivot und OB, das Trend-Extrem war nicht genannt. Dort kommt ein Satz dazu: überschrittenes Trend-Extrem, neues ab Bestätigung, Gleichstand zählt nicht.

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

- Positiv: 1H-Stand 12.11. 03:00 ohne Short-Target 3982,53; um 04:00 und 06:08 lebt der Retest des OB 11.11. 18:00. Kurse gespiegelt ebenso.
- Negativ: Ein nicht unterschrittenes Extrem bleibt Target. Gleichstand bleibt Target. Ein bestätigtes neues Extrem (3968,70) ist wieder Target, und wird es nach dem Retest erreicht, endet der Retest wie bisher.
- `tradeSetup3`: Gold Short 12.11. 06:08 als Treffer. Die Kette braucht `stand` (1H ab dem 4H-Trendstart) wie Chart und Lauf; der bestehende Test in `tradeSetup3.test.js` baut sie ohne und war deshalb immer grün.

**Kippende Specs (62 betroffene Dateien, 817 Tests, auf 5a7d923a): genau einer.** `test/structure2H4TrendPoi.test.js`, „Replay 06.03. 19:00: keine Retest-Box mehr, die POI-Box 01.03. 19:00 bleibt“, GBP 4H.
- Alt: keine Box „4H-OB Retest“. Neu: eine Box, der 4H-OB 03.03. 07:00 (1,33601 bis 1,34119), Retest 03.03. 19:00.
- Grund: derselbe Fehler. Als Target galt beim Retest das Tief 1,33138 vom 02.03. 07:00, der Kurs war um 15:00 schon bei 1,32524. Danach zählt 1,32524, und das ist bis 06.03. 19:00 nicht erreicht.
- Der OB 03.03. 03:00, den der Testkommentar nennt, bleibt verbraucht. Die POI-Box bleibt.
- Die Datei trägt „Nie aufweichen“, der Test stützt sich auf ein weitergereichtes „Ja, ausliefern“ von Philip. Die Umstellung ist freigegeben (Mainchat, 18.12.2026, mit Philips „yes muss behoben werden“). Nur dieser eine Spec.

**Beim Bau gefunden:**
- **Zweiter kippender Spec, freigegeben:** `test/structure2H4Abnahme.test.js`, von Philip abgenommener Stand GBP 4H. Die Probe hatte die Datei nicht in der Testauswahl. An 3 von 156 Ständen fällt nur die Target-Linie des schon überschrittenen Extrems weg: Replay 09.01. 11:00 (Short 1,34153), 18.01. 23:00 (Short 1,33622), 26.01. 19:00 (Long 1,36803).
  Freigabe: 2026-12-18, Philip „ja“ auf die Frage des Mainchats, ob genau diese drei Linien verschwinden dürfen (weitergereicht). Verglichen: An den übrigen 153 Ständen ist kein Feld anders.
- **Offen: Bedingung 6 des HTF-OB-Setups** (`tradeSetup3.js`, `h1Target`) liest das Trend-Extrem direkt, ohne `h4Targets`, und zählt ein überschrittenes weiter. Keine Freigabe als Ausnahme (vom Mainchat zurückgezogen).
  Wendet man die Regel auch dort an, fällt Philips geflaggter Gold Short 29.04. 13:05 weg. Zu klären mit Philip: ob nach dem Überschreiten schon das laufende neue Extrem zählt oder erst das bestätigte Pivot. Kein Push, bis das entschieden ist.

## Laufzeit

Tests wenige Minuten. Kein Lauf in diesem Paket.
