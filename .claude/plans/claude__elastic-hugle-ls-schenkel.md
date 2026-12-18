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
