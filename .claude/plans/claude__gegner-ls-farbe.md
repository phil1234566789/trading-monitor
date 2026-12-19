# Gegner-LS in der M5 Analyse: eigene Farbe, etwas dicker

Branch `claude/gegner-ls-farbe`, Basis `3b79f231`. Nur Anzeige. Erkennung, Setups, Läufe und Alarme bleiben unverändert.

## Wortlaut → Verständnis → Ergänzung

| Philip (wörtlich) | Was gebaut wird | Was ich ergänze |
|---|---|---|
| „als erstes brauchen wir es im Analyse indikator“ | Nur die Zeichnung der M5 Analyse. H4 und H1 bleiben, wie sie sind. | Nur M5: Das steht so im Auftrag des Mainchats, nicht in Philips Zitat. Keine Sperre, kein neues Merkmal an Setups. |
| „gegnerische LS“ | LS gegen den angezeigten M5-Trend: Downtrend → geholtes Tief, Uptrend → geholtes Hoch. | Ohne Trend gibt es keinen Gegner, dann sehen alle LS aus wie bisher. Wechselt der Trend, wechselt auch die Farbe. |
| „Toggle wäre LQ-Sweeps“ | Derselbe Schalter, kein neuer. | Weiter je Seite nur der jüngste lebende LS, also höchstens ein Gegner-LS im Chart. Die Beschriftung bleibt „M5-LS“. |
| „nur dass die Gegner ne andere Farbe haben“ | Neue Farbe Violett `#a06bff`, im Style-Fenster direkt unter „Sweep“ als „M5 Analyse: Gegner-Sweep“. | Violett, weil Gelb, Orange, Türkis, Grün und Pink in der Analyse vergeben sind. Frei änderbar. |
| „ein ticken dickere Linie“ | Stärke 2 statt 1. | Im Style-Fenster einstellbar wie bei anderen Linien. |

## Wiederverwendet

- `gezeichneteLs`, `strecke` in `src/h4AnalyseRendering.js`: Auswahl und Linie unverändert, nur Farbschlüssel und Stärke je LS.
- `strukturAnalyse().trend` und `.ls` (`src/chartTechnik/structure2/h4Analyse.js`): Trend und LS, nichts neu berechnet.
- `cssColor` (`src/chartColors.js`), `lineWidth` (`src/chartLineWidths.js`), Felder im `StyleModal.vue`.
- Pins: `src/h4AnalysePins.js` und `usePriceChartPinnedChartObjects.js` unverändert. Der Snapshot trägt schon `styleKey`, die Linie eines nicht gezeichneten Pins nimmt daraus Farbe und Stärke.
- Echte Kerzen für den Test: `src/chartTechnik/caseCandles/m5LsBeispiele.js`.

## Neu gebaut

- `istGegnerLs(ls, trend)` in `src/chartTechnik/structure2/h4Analyse.js`, Export über `structure2.js`. Gibt es noch nicht: `src/dobCounterLs.js` meint etwas anderes (LS der Gegenseite nach OB1 eines DOB, Struktur 1.0). Die spätere Sperre nimmt dieselbe Funktion.
- Korrektur nach dem Review: `m5Suchrichtung` (gleiche Datei) rechnete „LS gegen den 1H-Trend“ schon selbst. Sie ruft jetzt `istGegnerLs` auf, mit demselben Ergebnis, damit es nur eine Rechnung gibt.
- Farbschlüssel `h4AnalyseGegnerSweep` in `chartColors.js` und `chartLineWidths.js` (2), Feld in `StyleModal.vue`.
- Keine neue Erkennung, sondern ein Vergleich zweier vorhandener Werte: deshalb Spec-Tests statt der Galerie mit 20 + 10 Beispielen.

## Handbuch-Regeln

- `trading/00-trading-steps/03-htf-bias/03-htf-bias.md`, „M5: wahrscheinlich ist die Seite mit mehr LS“: Wann ein M5-LS lebt, entscheidet weiter `strukturAnalyse` (LS-Reaktion bestanden, kein Schluss jenseits des Levels).
- `trading/dob-setup.md`, „LS-Reaktion“: unverändert.
- Eine Regel zum Gegner-LS steht noch nicht im Handbuch. Sie gehört zum Folgetask mit der Sperre.

## Abnahme

Tests, vor dem Code geschrieben:
- `istGegnerLs`: Downtrend + Tief ja, Uptrend + Hoch ja; Downtrend + Hoch nein, Uptrend + Tief nein, ohne Trend nein.
- Zeichnung M5 mit beiden Seiten: Gegner mit neuem Schlüssel und Stärke 2, der andere LS gelb mit Stärke 1. Nach Trendwechsel umgekehrt, ohne Trend beide gelb.
- Negativ: dieselben LS auf 4H und 1H behalten Farbe und Stärke. Schalter LQ-Sweeps aus: keine LS-Linie.
- Pins: `key`, Typ und Label des Gegner-LS sind dieselben wie vorher; ein alter Pin-Snapshot mit `h4AnalyseSweep` wird weiter gezeichnet; der Gegner-LS ist im Cockpit wählbar (`chartObjectRoleTarget`).
- Echter Stand aus den M5-Beispielkerzen mit Gegner-LS.
- Bestehende Tests bleiben unverändert.

Im Browser: Gold, M5, Replay 17.12.2026 13:10. Trend abwärts, Gegner-LS = Tief 17.12. 10:05 (3674,29), Sweep 12:10, violett und dicker. Screenshot an den Mainchat. Push auf `main` erst nach Philips Ja zur Optik.

## Laufzeit

Entfällt, kein Lauf und keine Messung.

## Diagnose ohne Fix: Gold Long 18.08.2026 15:51

Gerechnet mit der Kette des Charts auf dem lokalen Kerzen-Cache, nur gelesen.

- Der Sweep ist da: Kerze 15:40 holt die Hochs 18.08. 04:15 (4405,45) und 05:00 (4404,07). Beide sind gültige Kandidaten (Wurzel-Regel).
- Um 15:51 ist seine LS-Reaktion noch **offen**: Es gibt noch keinen bärischen M5-OB nach dem Sweep. Nicht OUT, nicht ersetzt.
- Der Umkehr-OB ist die Kerze 15:45. Bekannt ist er erst mit dem Schluss der Kerze 15:50, also um **15:55**. Ab da steht der LS in der Liste, vier Minuten nach dem Entry.
- Der M5-Trend ist um 15:51 aufwärts, das geholte Hoch wäre also ein Gegner-LS. Gezeichnet wird ab 15:55 das äußere Level 04:15.
- Folge für die Sperre: Mit der heutigen LS-Definition hätte sie diesen Entry nicht verhindert. Ob dort schon der offene Sweep zählen soll, entscheidet Philip.

Freigabe: 19.12.2026 Mainchat (Auftrag Philip 19.12.2026). Push auf `main` erst nach Philips Ja zum Screenshot.

Nachtrag zur Abnahme: Die Lib verlangt je öffentlicher Funktion einen Fall auf echten Kerzen (`test/chartTechnikCases.test.js`). Dafür gibt es `src/chartTechnik/istGegnerLs.cases.js` mit neun Ständen (fünf Gegner, vier keine), ebenso sichtbar auf der Seite Lib-Dokumentation. An den Bauentscheidungen ändert das nichts.
