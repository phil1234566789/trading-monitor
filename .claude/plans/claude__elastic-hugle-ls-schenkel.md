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

Freigabe: 2026-12-18 Mainchat (DOB TRades). Die dazu angeordnete Zählung von LS gegen den Trend hat der Mainchat am selben Tag
zurückgenommen: Sie kippt Philips Urteil „Gleichstand“ zu EUR 02.11. Er klärt den Fall mit Philip.

## Wortlaut → Verständnis → Ergänzung (Nachtrag 8)

| Wortlaut | Verständnis | Ergänzung |
|---|---|---|
| Philip, 18.12.2026, auf „Zählen Sweeps aus einem früheren Schenkel auch für die Targets?“: „meinst du damit, dass der M5 Analyse indikator ein target für wahrscheinlicher anzeigt? falls ja, dann ist die Frage dumm, denn wie oft soll ich noch sagen, dass LS zu einer Kraftquelle gehört“ | Jeder LS, den die M5-Analyse zeigt, zählt als M5-Kraft und in `ls_long`/`ls_short`, egal aus welchem Schenkel. | Nur M5. 4H und 1H behalten in `ls_long`/`ls_short` ihren Filter, dazu hat Philip hier nichts gesagt. |

## Änderung

- `h4Analyse.js`, `zaehlen`: alle `ls` der M5-Analyse statt ohne `frueherSchenkel`.
- `dobStructure2Features.js`, `lebend`: `ls_long`/`ls_short` zählen auf M5 genau die gezeigten LS (vom Mainchat bestätigt). Dort entfällt neben `frueherSchenkel` auch `gebrochen`: Es rechnet ab dem Sweep statt ab dem IN und strich GBP 01.09. 03:45, obwohl die Analyse ihn zeigt.
- Neu gebaut: nichts. Kommentare an beiden Stellen und in `h4Analyse.js` zu `frueherSchenkel` nachziehen.

## Bleibt

- Filter in `h4Analyse.js` bei `ls:` für `poiStand`: andere Sache. Er bestimmt, ab welchem Sweep der POI der Trend-Seite ohne Fib 0,382 zählt, nicht die Kraft. Er gilt auch für 4H und 1H. Auf M5 ohne Wirkung: In 3000 M5-Ständen (GBP bis 01.09., Gold 06.05., 12.05., 14.05., 14.12.) ändert sich ohne ihn kein Ergebnis.
- „LS gegen den Trend zählen noch nicht mit“ (03-htf-bias.md): offen, unverändert. Deshalb zeigt GBP 01.09. 16:10 bis 17:20 vorübergehend Long wahrscheinlich, obwohl fünf bis sieben Short-LS leben.
- Ob mehrere LS derselben Sweep-Kerze einzeln zählen: offen, erst mit den Gegen-LS von Belang.

## Wirkung

- Trades: keine Änderung. Die Setups lesen aus der M5-Analyse LS, Trend, Protected und Retests, nicht die Wahrscheinlichkeit. Die laufenden A/C-Läufe bleiben gültig.
- Anzeige: In denselben 3000 Ständen ändert sich nur die Wahrscheinlichkeit der Targets, in 108 Ständen (GBP 15, Gold 14.12. 93).
- Gespeicherte Merkmale je Trade (`ls_long`, `ls_short`, `wahrscheinlich`, `m5_topdown`) können sich bei einem neuen Lauf ändern. `m5_topdown.sperre` filtert nichts.

## Abnahme (Nachtrag 8)

- Positiv: GBP 01.09. 16:20, M5 aufwärts, LS Tief 10:10 (1,35285) aus früherem Schenkel: Long-Target 1,35782 neutral → wahrscheinlich, Short-Target 1,35357 neutral → unwahrscheinlich.
- Gespiegelt als Short dasselbe.
- `ls_long` auf M5 zählt diesen LS.
- Negativ: Gold 14.12. 12:00 ohne gezeigten LS bleibt auf beiden Seiten neutral.
- Bestehende Spec-Tests: In der Probe mit beiden Änderungen wird keiner rot, umzustellen ist nichts.

## Handbuch (Nachtrag 8)

`00-trading-steps/03-htf-bias/03-htf-bias.md`, Abschnitt „M5: wahrscheinlich ist die Seite mit mehr LS“, nach dem Satz zum Target: „Aus welchem Schenkel das Level stammt, spielt keine Rolle.“ Das Zitat kommt in die Commit-Nachricht, weil Step-Dateien ohne Zitate bleiben. `handbuch-check` davor.

## Laufzeit (Nachtrag 8)

Kein Lauf.
