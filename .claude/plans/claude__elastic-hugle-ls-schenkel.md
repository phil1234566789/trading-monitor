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

- M5-Kraft (`h4Analyse.js`, `zaehlen`) und `ls_long`/`ls_short` (`dobStructure2Features.js`) schließen frühere Schenkel hier weiter aus.
  - Philip hat entschieden, dass ein solcher LS auch dort zählt. 18.12.2026, auf „Zählen Sweeps aus einem früheren Schenkel auch für die Targets?“: „meinst du damit, dass der M5 Analyse indikator ein target für wahrscheinlicher anzeigt? falls ja, dann ist die Frage dumm, denn wie oft soll ich noch sagen, dass LS zu einer Kraftquelle gehört“.
  - Umgesetzt wird es zusammen mit der Frage, ob LS gegen den M5-Trend mitzählen (Vorgabe des Mainchats, 18.12.2026). Allein zeigte die Anzeige GBP 01.09. 16:10 bis 17:20 „Long wahrscheinlich“ bei 1 Long-LS gegen 5 bis 7 Short-LS.
  - Die Gegen-LS kippen Philips Urteil „Gleichstand“ zu EUR 02.11.; der Fall liegt bei ihm. Code dazu: lokaler Branch `claude/elastic-hugle-gegen-ls`.
  - Bis dahin gilt ein LS aus einem früheren Schenkel fürs Setup, aber noch nicht für die Kraft. Dieser Unterschied ist bekannt und vorübergehend. Er ändert keine Trades.
- `ls:` für `poiStand`: andere Sache. Der Filter steuert, ab welchem Sweep der POI der Trend-Seite ohne Fib 0,382 zählt, nicht die Kraft. Bleibt.

## Abnahme

`test/tradeSetup3LqSweepFruehererSchenkel.test.js`, vor dem Code:
- Positiv: GBP Short 01.09. 17:37 ist Treffer mit LS 03:45 (1,35493).
- Negativ: Ein Hoch, das die M5-Analyse nicht als LS zeigt, trägt nicht.
- Long gespiegelt, beides.
- Umgestellt mit Freigabe des Mainchats (18.12.2026): `test/tradeSetup3LqSweep.test.js`, Gold Short 14.09. 10:08. `ok.sweep = false` galt nur wegen des alten Ausschlusses; geprüft werden jetzt `ok.ob1Retest = false` und dass 06:25 kein LS ist. `ls` null und `treffer` false bleiben.
- Jeder andere rote Spec-Test: anhalten.

## Laufzeit

Messung LQ-Sweep 2026 ohne DB (Gold, GBP, EUR): heute, C, A+C, A, also 12 Läufe zu 5 bis 12 min, zwei parallel, rund 50 min. Läuft neben dem Push.
