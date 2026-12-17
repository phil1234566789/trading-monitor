# Plan: Chart zeigt nur DOBs in Richtung des M5-Swing-Trends

Task: `chart-liest-dob-ereignisse-aus-kettenverlauf` (Folgeauftrag zur Abnahme) · Branch `claude/happy-goldstine-888515`

Freigabe: 2026-12-17 Mainchat — Plan 4226ab0b (Option imTrend wählt dobStandImTrend oder dobStand; DOB-Indikator bleibt bei dobStand; sind beide an, zeigt ein Renderer alle DOBs).
Vorgänger-Plan (DOBs aus kettenVerlauf, released 61b67094) steht in Git.

## Wortlaut → Verständnis → Ergänzung

| Wortlaut | Bau | Ergänzung |
|---|---|---|
| „ich will nur DOBs, die zum Trend gehören … der M5 swing schenkel Trend“ (Philip) | Ein DOB bleibt nur, wenn seine Richtung dem M5-Swing-Trend der Kette entspricht: Long ↔ `up`, Short ↔ `down`. | Mainchat-Vorgabe: Trend beim Erkennen (`erkanntBei`); M5 „kein Trend“ (`null`) → ausgeblendet. Ein DOB, das später gegen einen gedrehten Trend steht, bleibt (Trend zählt nur bei `erkanntBei`). |
| „Lies diesen Trend dort ab, wo die Setups ihn ablesen“ (Mainchat) | Der Trend ist derselbe Wert wie `m5Swing` in `tradeSetup3` / `tradeSetup3LqSweep`: `strukturAnalyse(chain, { tf: 'M5', asOf }).trend` auf `zu(asOf)`. | `strukturAnalyse` rechnet für M5 auch LS-Reaktionen (teuer, je DOB). Ich ziehe die eine Zeile, die `trend` bestimmt (`phaseAt(imFenster(L, tf, asOf), asOf, { asOf }).richtung`), als exportierte Funktion `strukturTrend(chain, { tf, asOf })` in `h4Analyse.js` heraus; `strukturAnalyse` nutzt sie selbst. Ein Wert, keine zweite Logik, Setup-Zahlen unverändert. |
| „gefilterte Sicht als Lib-Funktion … nicht als Filter in Chart, Composable oder Worker“ (Mainchat) | Neue Methode `dobStandImTrend(bis)` am `kettenVerlauf` neben `dobStand`: `dobStand(bis)` gefiltert nach `strukturTrend(zu(e.erkanntBei), M5)`. Der Trend je `erkanntBei` wird im Verlauf gemerkt (kausal, ändert sich nicht). | Beide Methoden hängen am selben `dobVerlauf`, nichts wird doppelt gerechnet. |
| „den alten DOB Indikator so lassen wie er ist, gell“ (Philip) | Nur der Menüpunkt „DOBs“ der M5 Analyse liest `dobStandImTrend`; der DOB-Indikator liest weiter `dobStand` und zeigt alle DOBs wie heute. Umsetzung: Option `imTrend` an der DOB-Anfrage (`usePriceChartStructure2.refresh` → Worker → `strukturKetteLaden.dobs(asOf, { imTrend })`), die nur wählt, welche Lib-Methode gelesen wird. `PriceChart.vue` setzt `imTrend` = Menüpunkt DOBs an und DOB-Indikator aus. | Sind beide an, zeigt der Chart alle DOBs (der Indikator bleibt unverändert, die Trend-DOBs sind darin enthalten; ein Renderer, keine Doppelzeichnung). Der Umschalter gehört zum Anfrage-Schlüssel, damit ein Wechsel neu anfragt (nur DOB-Teil, Kette bleibt). |
| „`dobEreignisse` und `dob` bleiben ungefiltert … Zahlen der Läufe dürfen sich nicht ändern“ (Mainchat) | `dob`, `dobEreignisse`, `dobStand` unverändert. | Die Läufe rufen `strukturAnalyse(...).trend` weiter auf; durch das Herausziehen ändert sich der Wert nicht (Snapshot-/Setup-Tests als Gegenprobe). |
| „Pinnen und Auswahl im TSC funktionieren weiter“ (Mainchat) | Pin-/TSC-Weg unverändert (`collectDoubleOrderBlockPins`, gleiche Paar-Objekte; im Menüpunkt nur weniger). | Im Browser einen DOB anpinnen und im TSC auswählen. |
| „Nenne für Gold 14.12. im Replay, wie viele DOBs vorher und nachher“ (Mainchat) | Browser-Zählung XAU Replay 14.12. 14:50: DOB-Indikator vorher/nachher (gleich), Menüpunkt DOBs (nur im Trend). | Zusätzlich live die Zahl und die Ladezeit der DOB-Antwort (Trend je DOB kostet `zu` + `strukturTrend`). |

## Wiederverwendet

- `strukturAnalyse` / `imFenster` (`src/chartTechnik/structure2/h4Analyse.js`), `phaseAt` (`structure2/chain.js`) — Trendwert wie `m5Swing` in `structure2/tradeSetup3.js:48`, `tradeSetup3LqSweep.js:95`
- `kettenVerlauf` mit `zu`, `dobStand` (`structure2/kettenVerlauf.js`, `dob/dobVerlauf.js`)
- `strukturKetteLader.dobs` (`src/strukturKetteLaden.js`, bekommt nur die Option `imTrend`), `useDoubleOrderBlockChart` (Renderer unverändert), `collectDoubleOrderBlockPins` unverändert

## Neu gebaut

- `strukturTrend(chain, { tf, asOf })` in `h4Analyse.js`: die bisher inline berechnete Trendzeile von `strukturAnalyse`, exportiert, damit der Verlauf den Trend ohne die teure LS-Auswertung liest. Gibt es noch nicht einzeln.
- `kettenVerlauf(...).dobStandImTrend(bis)`: Fachregel „Chart zeigt nur DOBs in M5-Swing-Trendrichtung beim Erkennen“. Gibt es noch nicht; `dobStand` bleibt ungefiltert für Läufe.

## Handbuch-Regeln

- Keine Handbuchstelle zu „DOB nur in Trendrichtung“ gefunden (`search-rules.mjs`); Regel kommt von Philip (Wortlaut oben), Trenddefinition `marktstruktur.md` (Swing-Trend, BOS/CHoCH) über die Lib.
- `dob-setup.md` Setup 2 nennt Gegentrend „handelbar, mit weniger RR und schlechterer Winrate“ — betrifft die Läufe, nicht diese Chart-Sicht; die Läufe bleiben ungefiltert.

## Abnahme

- Spec-Test `test/dobStandImTrend.test.js` (Gold-Fixture 14.12., vor dem Code geschrieben):
  - positiv: ein DOB in Richtung des M5-Trends bei `erkanntBei` bleibt drin.
  - negativ: ein DOB gegen den Trend (oder bei „kein Trend“) fehlt; in `dobStand` ist er da.
  - gleich: Jeder Eintrag von `dobStand` ist genau dann in `dobStandImTrend`, wenn `strukturAnalyse(zu(erkanntBei), { tf: 'M5' }).trend` zur Richtung passt (gleicher Wert wie `m5Swing`).
- Gegenprobe ungefiltert: `dobStand.test.js`, `kettenVerlauf.test.js`, `tradeSetup3*.test.js`, `chartTechnikSnapshot.test.js`, `strukturKetteDob.test.js` bleiben grün (einzeln).
- Loader-Test (`test/strukturKetteDob.test.js`): `dobs(asOf)` = `dobStand`, `dobs(asOf, { imTrend: true })` = `dobStandImTrend` (gleicher Ausschnitt); Composable-Test (`usePriceChartStructure2Sessions.test.js`): `imTrend` geht an den Worker und gehört zum Schlüssel.
- Browser: Gold Replay 14.12. 14:50 — DOB-Indikator zeigt dieselbe Anzahl wie vorher, Menüpunkt DOBs nur die DOBs im Trend; beide Zahlen nennen. Ein Pin aus dem Menüpunkt + TSC-Auswahl.

## Laufzeit

Entfällt als Messlauf. Erwartung Browser: DOB-Antwort live + wenige Sekunden (je DOB-Erkennungszeit ein `zu`; ~130 DOBs, `zu` gecacht je Wurzel). Mehr als +5 s → melden.
