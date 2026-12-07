# v4 · Muster wie XAU Short 30.10.2026 10:23 (Struktur 2.0)

Lauf `dob-lq-sweep-v4` (Trades wie v3d, Struktur-2.0-Etiketten kausal ab Entry wie das Chart-Pane), XAU, Daten bis 05.12.2026.
Stand: Lauf in der DB (Datenende 04.12.2026); Tabelle erzeugt aus dem Dump (`--dump`) mit `node scripts/dobStr2Muster.mjs <dump> dob:XAUUSD:-1:1793339700:1793351100:a`.

## Beispiel
XAU Short 30.10.2026, Entry 10:23 Berlin. Etiketten: 4H Abwärts, 1H Korrektur im Abwärtstrend, M5 unbestätigt (CHoCH gegen den
M5-Abwärtstrend, noch kein BOS). Das passt zu Philips Lesart im Chart. Das wahrscheinliche Target laut Struktur 2.0 ist auf M5 Short,
auf 1H und 4H neutral.

## Muster
Phase je Ebene gleich und Trend-Richtung relativ zur Trade-Richtung gleich: 4H Trend mit · 1H Korrektur, Trend mit · M5 unbestätigt, Trend mit.
Gespiegelt (alles aufwärts, Long) gibt es keinen Treffer. 11 Trades, alle Short:

| Trade | Entry (Berlin) | Chart | Ergebnis | max_r | wahrsch. Target M5 / 1H / 4H | lebende Short-LS M5 / 1H | M5-Trend-POI angetestet | M5-Regel würde Gegen-Target sperren |
|---|---|---|---|---|---|---|---|---|
| XAU Short | 06.02.26, 10:03 | [Chart](https://phil1234566789.github.io/trading-monitor/#/?dob=dob-lq-sweep-v4%3Adob%3AXAUUSD%3A-1%3A1770357900%3A1770366900%3Aa&instrument=XAUUSD&bar=5m&replay=1770368700) | loss | 0.5 | long / keins / short | 2 / 0 | nein | ja |
| XAU Short | 24.03.26, 15:07 | [Chart](https://phil1234566789.github.io/trading-monitor/#/?dob=dob-lq-sweep-v4%3Adob%3AXAUUSD%3A-1%3A1774353000%3A1774355400%3Aa&instrument=XAUUSD&bar=5m&replay=1774361400) | loss | 0 | short / long / keins | 1 / 0 | ja | nein |
| XAU Short | 24.03.26, 15:38 | [Chart](https://phil1234566789.github.io/trading-monitor/#/?dob=dob-lq-sweep-v4%3Adob%3AXAUUSD%3A-1%3A1774353000%3A1774354800%3Aa&instrument=XAUUSD&bar=5m&replay=1774363200) | loss | 0 | keins / long / keins | 0 / 0 | ja | nein |
| XAU Short | 15.05.26, 20:08 | [Chart](https://phil1234566789.github.io/trading-monitor/#/?dob=dob-lq-sweep-v4%3Adob%3AXAUUSD%3A-1%3A1778844300%3A1778867100%3Aa&instrument=XAUUSD&bar=5m&replay=1778868600) | loss | 0 | short / keins / keins | 3 / 1 | ja | nein |
| XAU Short | 18.05.26, 06:49 | [Chart](https://phil1234566789.github.io/trading-monitor/#/?dob=dob-lq-sweep-v4%3Adob%3AXAUUSD%3A-1%3A1779056100%3A1779078000%3Ab&instrument=XAUUSD&bar=5m&replay=1779079800) | loss | 0.5 | short / keins / keins | 2 / 1 | ja | nein |
| XAU Short | 23.06.26, 17:22 | [Chart](https://phil1234566789.github.io/trading-monitor/#/?dob=dob-lq-sweep-v4%3Adob%3AXAUUSD%3A-1%3A1782224700%3A1782227100%3Ab&instrument=XAUUSD&bar=5m&replay=1782228300) | loss | 0 | short / long / long | 3 / 0 | ja | nein |
| XAU Short | 28.09.26, 16:32 | [Chart](https://phil1234566789.github.io/trading-monitor/#/?dob=dob-lq-sweep-v4%3Adob%3AXAUUSD%3A-1%3A1790598300%3A1790604300%3Aa&instrument=XAUUSD&bar=5m&replay=1790606100) | loss | 1 | short / keins / long | 3 / 1 | ja | nein |
| XAU Short | 08.10.26, 18:34 | [Chart](https://phil1234566789.github.io/trading-monitor/#/?dob=dob-lq-sweep-v4%3Adob%3AXAUUSD%3A-1%3A1791433200%3A1791470400%3Ab&instrument=XAUUSD&bar=5m&replay=1791477300) | loss | 0 | keins / keins / short | 0 / 1 | nein | nein |
| XAU Short | 30.10.26, 10:23 | [Chart](https://phil1234566789.github.io/trading-monitor/#/?dob=dob-lq-sweep-v4%3Adob%3AXAUUSD%3A-1%3A1793339700%3A1793351100%3Aa&instrument=XAUUSD&bar=5m&replay=1793352300) | success | 5 | short / keins / keins | 2 / 2 | ja | nein |
| XAU Short | 25.11.26, 13:41 | [Chart](https://phil1234566789.github.io/trading-monitor/#/?dob=dob-lq-sweep-v4%3Adob%3AXAUUSD%3A-1%3A1795604400%3A1795605900%3Aa&instrument=XAUUSD&bar=5m&replay=1795610700) | success | 5 | short / keins / long | 0 / 4 | ja | nein |
| XAU Short | 01.12.26, 04:17 | [Chart](https://phil1234566789.github.io/trading-monitor/#/?dob=dob-lq-sweep-v4%3Adob%3AXAUUSD%3A-1%3A1796087700%3A1796093700%3Aa&instrument=XAUUSD&bar=5m&replay=1796095200) | loss | 0.5 | long / keins / long | 3 / 2 | nein | ja |

Nebeninfo Winrate: 2 von 11 (beide 5R). Enger gefasst, mit wahrscheinlichem M5-Target in Trade-Richtung (Short): 2 von 7.

## Lesart
- Die Etiketten allein trennen 30.10. nicht von den Verlierern: Alle 11 haben eine M5-Drehung am POI und fast alle einen angetesteten M5-Trend-POI.
- 06.02. 10:03 und 01.12. 04:17 haben auf M5 ein wahrscheinliches Long-Target gegen den Trade, obwohl ein M5-Short-LS lebt. Mit der M5-Top-down-Regel
  (noch nicht auf main) wären sie neutral. Beide sind Verlierer.
- Ob die Trades im Chart gleich aussehen, muss Philip über die Links prüfen. Die Etiketten beschreiben nur den Struktur-Stand; Lage und Abstand der Targets
  stehen in `features.str2_*.targets`.

## Offene Punkte
- v4 ↔ v3d: 441 von 443 sind gleich. Es fehlen XAU Long 08.05.2026 11:08 und 11:59 (beide OB1 09:30). Grund ist die Kantenregel seit 05.12.2026 (Commit ce848177):
  Das Retest-Tief von OB1 liegt bei 4.706,53 (09:40), und die M5-Kerze 10:05 erreicht genau 4.706,53. Gleichstand gilt jetzt als Bruch, deshalb entsteht kein DOB.
- `str2_ctx.m5_topdown.sperre` ist nur eine Annäherung am Entry. Das Ende eines LS über „LS-Target erreicht“ fehlt, weil es nur in poiStand steckt.
