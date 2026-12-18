# Plan: Menüpunkt DOBs der M5 Analyse rechnet erst ab dem M5-Start

Task: `chart-liest-dob-ereignisse-aus-kettenverlauf` (Folgeauftrag) · Branch `claude/dob-ab-m5-start`, Basis origin/main 5a7d923a

Freigabe: 2026-12-18 Mainchat (DOB TRades) — Plan 2ff7d7b1, gilt ab dem Moment, in dem die Schenkel-Regel (`claude/swing-start-bruch-ec99a4`) auf main ist; vorher kein Code. Ausschnitt als Grenze, M1 ab Start minus 4 Tage und das Verschwinden älterer DOBs sind bestätigt. Nach dem Rebase Stichproben: je Asset ein Stand, dazu Gold 14.12.; weicht der Start stark ab, melden.
Freigabe: 2026-12-18 Mainchat (DOB TRades) — Nachtrag 2cc2cb37, alle drei Punkte. Auflage: Test mit verspäteter 1H-Kerze, der ohne die neue Grenze rot ist (Gold 12.10.2026, `test/dobAbM5Start.test.js`).

## Wortlaut → Verständnis → Ergänzung

| Wortlaut | Bau | Ergänzung |
|---|---|---|
| „die M5 Analyse > DOBs berechnung ist doch bissl langsam“ (Philip) | Zwei Bremsen: die DOB-Erkennung beim ersten Laden (3,5 bis 5,6 s) und die Trendprüfung je DOB, die bei jeder neuen Kerze von vorn läuft (0,1 bis 1,7 s). Beide werden kleiner. | Die zweite Bremse löst der Start allein nicht ganz. Darum wird der Trend je DOB über neue Kerzen hinweg gemerkt. |
| „DOBs erst ab M5 trend berechnungs start berechnen“ (Philip) | Start = M5-Wurzel zum Stand = Beginn des neuesten 1H-Swing-Schenkels (marktstruktur.md, „Wurzel der unteren Ebene“), gelesen aus `zu(asOf).levels.M5.wurzel`. `wurzel('M5')` und `leseAb` liefern auf M5 denselben Wert, es gibt also nur einen Kandidaten. | Folge: Macht 1H einen neuen Swing-Schenkel, verschwinden ältere DOBs aus dem Menüpunkt, auch solche mit noch laufendem Trade. Beispiel GBP 14.12. 14:50: 135 → 52 DOBs. Der DOB-Indikator zeigt sie weiter. |
| „Gibt es keine Wurzel, bleibt das heutige Fenster“ (Mainchat) | Ohne Wurzel gilt der heutige Ausschnitt (letzte 2500 M5). | Auch bei einem Start **vor** diesem Ausschnitt bleibt der Ausschnitt die Grenze. Sonst würde es langsamer statt schneller (EUR 25.11.: Start 04.11.). Gilt mit der Schenkel-Regel für 16 % der Stände bei XAU, 22 % GBP (vorher 3 %), 37 % EUR. |
| „Ein DOB, der schon vor dem Start erkannt war, darf am Start nicht als neu erscheinen“ (Mainchat) | Gerechnet wird ab dem Marktschluss vor dem Start, gezeigt wird ab `erkanntBei >= Start`. | Das ist exakt: Ein Paar gehört immer zur laufenden Session (`recognizedAt >= liveFrom`). Wer ab deren Beginn rechnet, kennt jede frühere Sichtung. Ohne Marktschluss im Vorlauf (Feiertage) beginnt die Rechnung zwei Tage vor dem Start, weil das Live-Fenster dann so weit reicht. |
| „Auch der M1-Abruf beginnt erst ab Start minus Live-Vorlauf“ (Mainchat) | M1 ab Rechenbeginn minus Live-Vorlauf. | Der Rechenbeginn steht erst mit den M1 fest und liegt höchstens zwei Tage vor dem Start. Abgerufen wird darum ab Start minus 2 × Vorlauf (4 Tage), das kostet rund 0,2 s mehr als 2 Tage. |
| „Der alte DOB-Indikator bleibt unverändert … Läufe, Setups und Watcher ebenso“ (Mainchat) | `dob`, `dobEreignisse`, `dobStand` ohne neue Option rechnen wie heute ab der ersten M1. | Sind Indikator und Menüpunkt an, zeigt der Chart wie heute alle DOBs aus einer einzigen Rechnung (`dobModus` 'alle'). |
| „Wandert der Start … stimmt die Liste weiterhin und das Fortsetzen (dobVorher) bleibt erhalten“ (Mainchat) | Start wandert vor: Verlauf bleibt, nur der Schnitt ändert sich. Start wandert zurück (Replay) oder der Indikator kommt dazu: Verlauf ab dem früheren Beginn neu. | Seit der Schenkel-Regel springt der Start auch live gelegentlich zurück: in 11 von 1402 Ständen (alle 4 h seit 01.09.; XAU 2, GBP 8, EUR 1), vorher nie. Dann rechnet der Verlauf einmal ab dem früheren Beginn neu, höchstens so teuer wie heute das erste Laden, und ältere DOBs kommen zurück. Dieser Fall gehört in den Test „wandernder Start“. |

## Messung vor der Schenkel-Regel (Code von 601de143, lokale Lauf-Kerzen, je Stand einmal, zwei andere Sessions rechneten parallel)

**Erstes Laden**, Zeiten in ms. „ab Start“ = dieselbe Erkennung ab Marktschluss vor dem Start, gedeckelt auf den Ausschnitt:

| Asset, Stand | Start | Schlüsse heute → neu | Erkennung heute → ab Start | Trendprüfung heute | DOBs im Trend heute → neu | ab Start gleich? |
|---|---|---|---|---|---|---|
| XAU 14.12. 14:50 | 25.11. (Deckel) | 2949 → 2671 | 3764 → 3232 | 390 | 89 → 71 | ja |
| XAU 12.11. 15:00 | 09.11. | 3054 → 1011 | 3571 → 1120 | 453 | 92 → 25 | ja |
| XAU 22.10. 15:00 | 16.10. | 3054 → 1300 | 3742 → 1563 | 517 | 82 → 32 | ja |
| GBP 14.12. 14:50 | 09.12. | 3076 → 1051 | 3725 → 1263 | 1500 | 135 → 52 | ja |
| GBP 10.12. 10:00 | 04.12. | 3076 → 1311 | 3600 → 1331 | 1156 | 114 → 43 | ja |
| EUR 14.12. 14:50 | 10.12. | 3076 → 761 | 5633 → 1008 | 1769 | 92 → 40 | ja |
| EUR 10.12. 10:00 | 04.12. | 3076 → 1296 | 5071 → 1415 | 1433 | 79 → 14 | ja |

„Gleich“ heißt: dieselben DOBs mit derselben Erkennungszeit wie heute, gefiltert auf `erkanntBei >= Start`. „Heute“ zählt die 89 und 92 DOBs des ganzen Verlaufs, der Chart schneidet schon jetzt auf den Ausschnitt.

- **Alter des Starts** in M5-Kerzen (Median): XAU 1150, GBP 970, EUR 1696, heute fest 2500. Bei Gold am 14.12. spart der Start selbst nichts. Dort fällt nur der Teil weg, der heute umsonst läuft: Die Schlüsse im M1-Vorlauf vor dem Ausschnitt werden erkannt und dann verworfen.
- **M1-Abruf** (Archiv, ohne IndexedDB, Node): 15 Tage 1,4 bis 2,3 s, 8 Tage 0,7 bis 0,8 s, 4 Tage rund 0,5 s.
- **Kette**: Bau 0,5 bis 1,3 s, Stand lesen 0,1 bis 0,3 s, Pane-Sicht 0,3 bis 1,0 s. Fällt auch ohne DOBs an und ist nicht Teil dieses Auftrags.
- **Neue M5-Kerze**: DOB-Erkennung 3 bis 7 ms (Fortsetzen wirkt), Trendprüfung 57 bis 1680 ms. Grund: Der neue Verlauf vergisst die Trends und baut je alter Wurzel die M5-Kette neu. Das ist der echte Engpass im Live-Betrieb.
- **Replay-Schritt**: im Browser noch nicht gemessen, folgt mit der Umsetzung vorher/nachher.

### Stichproben nach dem Rebase auf die Schenkel-Regel (5a7d923a)

| Asset, Stand | Start | Erkennung heute → ab Start | Trendprüfung neue Kerze | DOBs im Trend heute → neu | ab Start gleich? |
|---|---|---|---|---|---|
| XAU 14.12. 14:50 | 25.11. (Deckel), unverändert | 3735 → 3208 | 445 | 90 → 72 | ja |
| XAU 12.11. 15:00 | 09.11., unverändert | 3412 → 1109 | 533 | 94 → 25 | ja |
| GBP 14.12. 14:50 | 09.12., unverändert | 3675 → 1196 | 1327 | 128 → 52 | ja |
| EUR 14.12. 14:50 | 10.12., unverändert | 5999 → 1112 | 1724 | 122 → 41 | ja |

Alter des Starts jetzt (Median): XAU 1236, GBP 1256 (vorher 970), EUR 1775.

## Wiederverwendet

- `kettenVerlauf.zu(asOf).levels.M5.wurzel` (`structure2/kettenVerlauf.js`, `structure2/chain.js` `wurzel`/`leseAb`): der Start
- `dobLiveWindowStart`, `DOB_LIVE_LOOKBACK_SEC` (`dob/dobLiveWindow.js`): Marktschluss vor dem Start
- `dobVerlauf` mit `vorher`/`zustand` (`dob/dobVerlauf.js`), `strukturTrend` (`structure2/h4Analyse.js`)
- `strukturKetteLader` mit `m1Ab`, `dobFensterStart`, `dobs` (`src/strukturKetteLaden.js`), Worker und `usePriceChartStructure2` mit dem vorhandenen Modus `imTrend`
- Renderer, Pins, TSC: unverändert, gleiche Paar-Objekte

## Neu gebaut

- `dobVerlauf.dobStand(bis, ab)`: optionaler Beginn. Mit `ab` beginnt der Durchlauf am Marktschluss davor und liefert nur `erkanntBei >= ab`. Liegt ein späteres `ab` vor dem bisherigen Beginn (oder fehlt es), rechnet er von vorn. Der Beginn gehört zu `zustand`, damit das Fortsetzen ihn übernimmt. Gibt es noch nicht: Heute beginnt der Durchlauf immer an der ersten M1.
- `kettenVerlauf.dobStandImTrend(bis, { von })`: nimmt `ab = max(M5-Start zum Stand bis, von)`; `von` ist der Ausschnitt des Laders. Die Regel „DOBs ab M5-Start“ steht damit in der Lib.
- `kettenVerlauf.dobAb(asOf, von)`: gibt max(M5-Wurzel zum Stand, von) heraus, damit der Lader den M1-Abruf daran ausrichtet und dieselbe Quelle liest. Keine neue Definition.
- Gemerkte Trends wandern mit `dobFortsetzung` in den nächsten Verlauf, nur für Erkennungen vor dem Schluss der ersten Kerze, die dem alten Verlauf auf 4H, 1H oder M5 fehlen kann (Beginn der letzten Kerze plus zwei Kerzendauern). Die Grenze der DOB-Ereignisse (letzte M1/M5) reicht nicht: Sie sieht eine verspätete 1H-Kerze nicht, aus der der Trend gelesen wird. Geänderte Sessions oder M1 verwerfen sie wie bisher den ganzen Verlauf.
- Lader: `kette(…, dob)` bekommt den Modus. Bei `imTrend` beginnt der M1-Abruf bei max(Start, Ausschnitt) minus 4 Tage, sonst wie heute. Die Toleranz von einem Tag beim Rücksprung entfällt, solange die M1 am Start ausgerichtet sind, sonst fehlten DOBs ab dem Start. `coverage` nennt den tatsächlichen Beginn, die Statuszeile zeigt ihn dann von selbst.

Kosten an anderer Stelle: Wer den DOB-Indikator dazuschaltet, nachdem nur der Menüpunkt an war, lädt die fehlenden M1 nach und rechnet einmal voll (heute ist der Wechsel sofort da). Der Ladezustand muss dabei sichtbar sein (Vorgabe Mainchat).

## Handbuch-Regeln

- `marktstruktur.md`, „Wurzel der unteren Ebene“ (Zeile 138): „M5 ab dem Beginn des neuesten 1H-Swing-Schenkels“. Definition bleibt, der Plan liest sie nur.
- `dob-setup.md`: keine Regel zum Beginn der DOB-Anzeige. Läufe und Setups sind nicht betroffen.

## Abnahme

Tests zuerst, neue Datei `test/dobAbM5Start.test.js`, für Gold, GBP und EUR. Gold 14.12. und GBP 01.09. liegen als Fixtures mit M1 vor, für EUR kommt eine kleine Fixture dazu. Liegt der Start einer Fixture vor deren erster M1, setzt der Test `von` auf einen Zeitpunkt mitten in der Session.

- Positiv: `dobStandImTrend(bis, { von })` = heutige Liste gefiltert auf `erkanntBei >= max(Start, von)`, samt Paar-Objekten.
- Negativ: Ein DOB, das in derselben Session vor dem Start erkannt wurde und danach noch sichtbar ist, fehlt. Gegenprobe: Ohne den Vorlauf bis zum Marktschluss wird dieser Test rot.
- Feiertag bzw. fehlender Marktschluss: Gleichheit gilt auch, wenn die Schlusslücke in den M1 fehlt.
- Wandernder Start: vor, zurück und wieder vor = jeweils frisch gerechnet. Fortgesetzt (`dobVorher`, neue Kerze, M1 hinkt nach) = frisch gerechnet, auch die Trends.
- Keine Wurzel: gleich wie heute mit dem Ausschnitt.
- Aufwand: Zähler auf der Erkennung. Mit Start weniger Schlüsse als ohne, neue Kerze nur der neue Schluss und kein neuer Trend für alte DOBs.
- Lader (`test/strukturKetteDob.test.js`, nur ergänzt): M1-Abruf ab Start minus 4 Tage bei `imTrend`, unverändert bei `alle`, Wechsel `imTrend` → `alle` liefert die volle Liste.
- Unverändert grün: `dobStand`, `dobStandImTrend`, `kettenVerlauf`, `strukturKetteDob`, `usePriceChartStructure2Sessions`, `useDoubleOrderBlockChart`, `tradeSetup3*`, `chartTechnikCases`, `chartTechnikSnapshot`, `chartTechnikImportGuard`. Volle Suite vor dem Push.
- Browser, je XAU, GBP, EUR vorher/nachher: kalt (leerer Cache), neue Kerze, Replay-Schritt vor und zurück. Gold-Replay 14.12. 14:50: DOB-Indikator weiter 121.
- Test-Pin auf einen Menü-DOB, im TSC auswählen (Writes abgefangen), Pin löschen.

## Laufzeit

Kein Messlauf. Einzelmessungen unter 1 Minute je Asset, volle Suite rund 2 Minuten. Ziel: erstes Laden der DOBs im Median mindestens halbiert, neue Kerze unter 100 ms für den DOB-Teil. Wird das verfehlt, melde ich es vor dem Push.
