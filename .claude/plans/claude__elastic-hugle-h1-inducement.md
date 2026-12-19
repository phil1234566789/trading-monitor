# LQ-Sweep + DOB: 1H Inducement in Trendrichtung legitimiert den Trade

Branch `claude/elastic-hugle-h1-inducement`, Basis `origin/main`. Gepusht wird erst nach den Vortags-OBs (Branch
`claude/elastic-hugle-vortags-ob`), weil der Anlass-Trade deren OB1 (16.10. 17:45) braucht.

Freigabe: 2026-12-18 Mainchat — Plan e229bd1b, auch der Handbuchsatz in dob-setup.md. Gebaut wird auf dem lokalen Stand der Vortags-OBs; Pushes getrennt.

## Wortlaut → Verständnis → Ergänzung

| Wortlaut | Verständnis (wird gebaut) | Ergänzung (Annahme) |
|---|---|---|
| Philip, 18.12.2026, GBPUSD 1H, 19.10.2026 15:00: „1H swing trend ist down / 1h interne schenkel: runter und dann hoch ab 19.10. 09:00 / aber 1H Minor Inducement des pivots 19.10. 02:00 (asia.high) um 13:00 => legitimiert den Short“ | Die 1H-Bedingung ist erfüllt, wenn 1H intern in Trade-Richtung zeigt **oder** der 1H-Swing-Trend in Trade-Richtung zeigt und der Sweep des Setups zugleich ein lebendes 1H Inducement ist (Short: ein Hoch wurde geholt, Long: ein Tief). | – |
| „1H Minor Inducement“ | Jeder 1H-LS, den die H1 Analyse zum Entry-Zeitpunkt zeigt. | **Mainchat:** Medium und Major zählen wie Minor (älter = stärker). Die Stufe steht als Merkmal am Ergebnis. |
| „des pivots 19.10. 02:00 … um 13:00“ | Am 19.10. ist das 1H Inducement derselbe Pivot wie der M5-Sweep des Setups (beide Hoch 02:00, 1.33382; M5 geholt 13:20). | **Mainchat, 18.12.2026:** Es zählt nur derselbe Pivot (Variante A), weil das genau Philips Fall ist. Ein anderes lebendes 1H Inducement reicht nicht. |
| „Die Sperre ‚1H intern nicht anfassen‘ ist damit für diesen Auftrag aufgehoben“ (Mainchat) | Nur diese eine Bedingung ändert sich. | 1H-Swing allein (ohne Inducement) bleibt keine Bedingung; HTF-OB-Setup bleibt unverändert. |

**Nachgerechnet, 19.10.2026 15:14:** Die H1 Analyse führt genau einen LS: Hoch 02:00 bei 1.33382, geholt in der 13:00-Kerze, Minor, lebt. 1H- und 4H-Trend
abwärts. Der interne Schenkel aufwärts beginnt 09:00 (Tief 1.33068) und ist seit 14:00 erkannt; ausgelöst hat ihn derselbe Docht, der das Hoch holt.

**Folge der Kerzen-Schlüsse:** Ein 1H Inducement steht erst mit dem Schluss der 1H-Kerze fest, die das Level holt. Ein Entry vor diesem Schluss bekommt
es noch nicht. So bleibt die Regel ohne Blick in die Zukunft.

## Wiederverwendet

- `strukturAnalyse(chain, { tf: '1H', asOf })` (`structure2/h4Analyse.js`): `trend` und `ls`, in `tradeSetup3LqSweep` schon als `h1` berechnet
- `internerSchenkel` (`structure2/tradeSetup3.js`): 1H intern wie bisher
- `lsInducementTier` (`liquidityDetection.js`): Stufe, nur als Merkmal
- M5-Sweep des Setups: `s.ls` aus `kraftquelleAus`

## Neu gebaut

In `structure2/tradeSetup3LqSweep.js`, sonst nirgends:
1. `h1Inducement`: der lebende 1H-LS, der derselbe Sweep ist wie der des Setups (gleicher Typ, gleicher Preis, der M5-Pivot liegt in der
   1H-Pivotkerze), samt Stufe, sonst null; nur bei 1H-Trend in Trade-Richtung. Kommt als Merkmal ins Ergebnis.
2. Bedingung `h1Richtung` = `h1Intern` oder `h1Inducement` vorhanden. Sie ersetzt `h1Intern` in `TRADE_SETUP_3_LQ_BEDINGUNGEN`; `ok.h1Intern` bleibt als
   Merkmal mit unveränderter Bedeutung. Eigener Name, damit „1H intern“ nicht zwei Dinge heißt.

Der Kommentar über den Bedingungen wird angepasst. Keine neue Erkennung, keine neue Schwelle.

## Handbuch-Regeln

- `trade-from-poi.md` › Bedingung 1: High-Pivot im 1H-Downtrend = gültiges Short-Setup. Trägt die Regel.
- `liquidität.md` › Inducement, Klassifizierung nach Alter: ein LS auf 1H ist ein Inducement; Stufen Minor/Medium/Major.
- `dob-setup.md`: nennt die 1H-Bedingung des Setups bisher nicht. Vorschlag, mit dem Code-Push: ein Satz mit der Regel bei „LQ-Sweep + DOB“.

## Abnahme

Tests zuerst, in einer neuen Datei `test/tradeSetup3LqSweepInducement.test.js`; bestehende Spec-Tests bleiben unberührt.
- GBPUSD Short 19.10.2026 15:14 (Entry 1.33273, SL 1.33346): alle Bedingungen stimmen, `ok.h1Intern` ist falsch, 1H Inducement Hoch 02:00, Minor.
- Gegenfall: GBPUSD Short 08.10.2026 18:14 bleibt gesperrt (1H-Trend ab, intern auf, lebende 1H Inducements, aber an anderen Pivots als der Sweep).
- Gegenfall: ein lebendes 1H Inducement eines anderen Pivots als der Setup-Sweep hilft nicht.
- Gegenfall: ein 1H Inducement gegen die Trade-Richtung hilft nicht.
- Gegenfall: ein durch Schluss gebrochenes 1H Inducement hilft nicht.
- Gespiegelt: Long mit geholtem Tief im 1H-Uptrend.
- Gold Short 14.12.2026 15:50 bleibt (1H-Swing aufwärts, intern abwärts), ebenso die übrigen geschützten Mustertrades, einzeln geprüft.

Neue Merkmale sind keine Chart-Objekte; das Inducement zeigt die H1 Analyse schon, anpinnbar ist es dort.

## Laufzeit

Entfällt: keine Statistik, kein Jahreslauf (Mainchat, 18.12.2026). Bauen, gezielte Tests, voller Testlauf (~3 min), Mustertrades an ihren Tagen, Review.
Kein DB-Schreiblauf ohne Ansage.

## Nachtrag (19.12.2026): ein Lauf 2026 für beide Regeln

- Auftrag Mainchat, weil Philip die neuen Trades ansehen will: nach beiden Pushes ein frischer Lauf, HTF-OB `v8` und LQ-Sweep `v13`, nicht je Regel einer.
- Neu sind nur zwei Einträge in `RUNS` (`scripts/dobTradeSetupsFill.mjs`): Name, Beschreibung, Sortierung, Version, Rohdaten-Ordner. Konfig wie v7/v12.
- Schreiben erst nach grünem CI und Ansage, ohne `--allow-missing-model` und `--allow-changed-trades`, danach SQL-Zählung; v7 und v12 bleiben stehen.
- Laufzeit je Asset wie v7/v12: Suche 5–12 min, Füllen 10–16 min. Reihenfolge GBP, Gold, EUR, höchstens 4 Jobs.
