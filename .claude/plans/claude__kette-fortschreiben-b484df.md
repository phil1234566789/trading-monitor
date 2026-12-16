# Plan · kette-fortschreiben · M15-Kanten raus, Strukturkette fortschreiben

Freigabe: 2026-12-16 Mainchat — Plan ok. E1 angenommen: ganze Historie statt PANE_LOAD. E2: DOB-Umzug nicht in diesem Task, dafür kommt ein eigener Brain-Task. M15: Kanten fallen als LQ-Level der M5-Analyse raus. M15-Zonen bleiben für Drehungen und den H1-Kind-Retest, weil mit E1 kein Fenster-Problem mehr besteht. Damit ist meine frühere Nachricht „auch als POI raus“ überholt.
Freigabe-Korrektur: 2026-12-16 Mainchat — M15 fällt in der M5-Analyse auch als POI der Drehung weg (Commit 1b). H1-Kind-Retest und 1H-Drehungen bleiben unverändert. Der Rest der Freigabe gilt (E1 ja, E2 eigener Task).

Branch `claude/kette-fortschreiben-b484df`, Basis `origin/main` (ffe84295). Brain-Task
`strukturkette-fortschreiben-statt-neu-bauen-4h-1h-m5-zustandsverlauf`. Zustandsverlauf nur im Speicher je Lauf/Aufrufer, keine DB (Philip 16.12.).

## Messungen vor dem Plan

**Profil v8b** (instrumentierte Kopie des Füllskripts, Repo-Code unverändert, Dump bitgleich zum Basislauf: 14 Trades, 8 W/6 L). Raster 585 s, exklusiv:

| Teil | Zeit | Anteil |
|---|---|---|
| M5-Analyse (`strukturAnalyse` M5: LS, LS-Reaktion, Targets), 1693 Aufrufe | 407 s | 70 % |
| DOB-Erkennung im Raster (34.841 Schritte, M5-OB-Listen, Engulfing) | 81 s | 14 % |
| 4H/1H (Zonen 4H/1H/M15, Fenster markieren, Level, Analyse) | 61 s | 10 % |
| M5-Kette (Level, intern, Drehungen) | 38 s | 6 % |
| Kandidaten (Richter, Kraftquelle ohne Analyse) | < 1 s | 0 % |

**Gleichheit je M5-Schluss** (XAU, 6 Tage: 30.01., 05.02., 03.03., 15.04., 14.05., 24.06.; 1653 Stände). A = heute (`dobStructure2Chain`, PANE_LOAD-Fenster),
Bt = neu bis hier gebaut mit ganzer Historie, Bf = eine fortgeschriebene Kette, je Stichtag nur die Wurzel gesetzt.
- Bf = Bt an allen 1653 Ständen: Fortschreiben ist kausal, kein Blick in die Zukunft.
- A ≠ Bt an 203 Ständen (03.03., 15.04.), Ursache allein das 700er-M15-Fenster (Fall an den Mainchat: Gold 03.03. 10:05, M15-OB 19.02. 14:30 fehlt).
- Ohne M15-Kanten (Philip 16.12., simuliert, 03.03. und 15.04., 552 Stände): alle Ausgaben, die Setups lesen (Merkmale `dobStructure2Features`,
  `strukturAnalyse` 4H/1H/M5, `internerSchenkel`, `m5Suchrichtung`), sind gleich. Es unterscheiden sich nur Rohlisten älterer Ereignisse:
  Drehungen an M15-OBs außerhalb des 700er-Fensters (351 Stände) und interne M5-BOS im seltenen M5-Rückfall auf das 14.000er-Fenster (60 Stände).
- Tempo Analyse je Stand: A 847 s, Bf 111 s über die 6 Tage (7,6×).

**DOB-Erkennung einmal je Session statt je M5-Schluss** (XAU Jan–Jun, 1465 DOBs im Raster): 11 fehlen (gleitendes 2-Tage-Fenster ohne Marktschluss:
02.01., 25.05.), bei 6 verschiebt sich die Erkennungszeit, 4 davon nach vorn (Blick in die Zukunft). Exakt nur mit Erkennung je M5-Schluss.

## Entscheidungen für den Mainchat

- **E1 · Fenster der fortgeschriebenen Kette.** Fortgeschrieben = ganze Historie ab Datenbeginn statt PANE_LOAD (4H 2400, 1H 9000, M15 700, M5 14.000).
  Folgen außer den M15-Kanten: (a) der M15-Kind-Retest der H1-Analyse (`KIND_TF`, `obKind`) und die Drehungen aller Ebenen sehen M15-OBs älter als
  ~7 Tage, (b) der M5-Rückfall ohne eigenen Trend ab der Wurzel liest alle M5 statt der letzten 14.000. Code von `KIND_TF`/`obKind` bleibt unverändert,
  nur sein Kerzenfenster wächst. In den 552 Ständen ohne Ausgabe-Unterschied; der v8b-Vergleich (Schritt 2) ist der Beweis. Empfehlung: so annehmen.
  Gegenvorschlag: Fenster je Stand nachbauen; kostet die Teilung der Memos (gemessen ~1,7× statt ~7,6×).
- **E2 · DOB als Ereignis.** Die DOB-Erkennung (`src/doubleOrderBlocks.js` + 7 Module) ist nicht Lib; die Lib darf sie nicht importieren
  (`test/chartTechnikImportGuard.test.js`). Exakt heißt Erkennung je M5-Schluss, also genau die heutigen 34.841 Aufrufe (81 s), nur an anderer Stelle.
  Empfehlung: in diesem Task nicht umziehen; eigener Task „DOB-Erkennung in die Lib, als Ereignis der M5-Analyse“ (Lib-Umzug + inkrementelle Erkennung).
  Gegenvorschlag: `src/dobVerlauf.js` je M5-Schluss im Lauf statt Raster-Schleife (kein Zeitgewinn, gleicher Code-Pfad wie ein späterer Watcher).

## Wortlaut → Verständnis → Ergänzung

| Wortlaut | Was gebaut wird | Was ich ergänze |
|---|---|---|
| „kA dann lass M15 zeug erst mal weg“ (Philip 16.12.) | `obKantenLs` in `h4Analyse.js` nimmt nur noch M5-OB-Kanten. M15-Zonen bleiben für Drehungen und H1-Kind-Retest (Freigabe). Eigener Commit. | Gemeldet: `obKind` liest M15-Kerzen und -Zonen aus `chain.kerzen.M15` = 700er-Fenster, hängt also am Fenster (siehe E1). 1H-Drehungen könnten M15-Zonen als POI nehmen (Filter fehlt), gemessen an einem Stand 24.06.: 0 von 21; bleibt unangetastet. Spec-Test mit Zitat: M5-Analyse liefert keinen LS mit `obTf: 'M15'`. Umgestellt: `tradeSetup3LqSweepOb1` (LS 5504,93 fehlt, kein Trade; Gegenprobe entfällt mangels Level), `m5PoiRetestExakt` (zurück zu Philips Urteil Gleichstand), `strukturAnalyse.cases.js` M15-Beispiele erwarten „kein LS“. |
| „Handbuch dob-setup.md … auf ‚nur M5-OB, M15 vorerst ausgesetzt‘“ | Abschnitt „OB-Kante als LQ-Level“ und R7-Satz angepasst, vorher `handbuch-check`. | Commit im trading-Repo auf main. |
| „v8b-Lauf, der zeigt, welche Trades sich ändern“ | Trockenlauf nach Commit 1, Diff gegen den Basislauf (14 Trades). | Liste: Asset, Richtung, Datum, Entry Berlin, Chart-Link, Ausgang; WR vorher/nachher. Neuer Stand = Referenz für Schritt 2. |
| „nicht mehr je Stichtag neu gebaut, sondern Kerze für Kerze fortgeschrieben … eine Liste ‚ab Zeit t gilt Zustand X‘“ | Neu `kettenVerlauf({ instrument, candles, sessions, offset, internEbenen })` in `src/chartTechnik/structure2/kettenVerlauf.js` mit `zu(asOf)` → Kette mit Stand asOf. Der Verlauf sind die Ebenen selbst: Pivots, Segmente, Events, Drehungen tragen schon `knownAt`; abgefragt wird je Stichtag. | Kerzen einmal markiert. 4H/1H/M15 einmal über alles; M5 einmal je Wurzel (Wurzel − 2 Tage bis Stand + Puffer, Neubau nach Puffer). Sicht je (M5-Kette, 1H-Wurzel, M5-Wurzel) gecacht, damit Stände die Memos der Analyse teilen. Kleine feste Cache-Größe (Heap). |
| „M5 startet dabei wie bisher an der Top-down-Wurzel aus 1H“ | `wurzel`/`leseAb`/`eigenerTrend` aus `chain.js` werden exportiert und wiederverwendet, nicht kopiert. | Rückfall ohne eigenen Trend: M5 über alle Kerzen (E1 b). |
| „Solange sich die H1-Struktur nicht ändert, teilen sich alle Stichtage dieselbe 4H/1H-Analyse“ | 4H/1H-Ebenen einmal je Lauf; Wechsel nur über die Wurzel-Sicht. | – |
| „Chart, Lauf und künftiger Watcher lesen denselben Zustandsverlauf“ | `tradeSetup3Suche().kette` = `kettenVerlauf(…).zu`; v8b und die TS3-Suchen laufen darüber. | Chart-Pane bleibt unverändert (Abnahme 4: zeigt dasselbe); Umstellung des Panes und Watcher = Folge-Task. Ketten-Memo (32) im Füllskript entfällt. |

## Wiederverwendet

- `analyzeChain`, `wurzel`, `leseAb`, `eigenerTrend`, `WURZEL_VORLAUF_SEC`, `m5Zonen` (`src/chartTechnik/structure2/chain.js`)
- `strukturAnalyse`, `imFenster`-Memos (`h4Analyse.js`), `internerSchenkel` (`tradeSetup3.js`), `tradeSetup3LqSweep`/`tradeSetup3LqKraftquelle`
- `markIgnoredCandles`, `htfObCandles` (`sessionOccurrences.js`), `PANE_LOAD`, `BAR_SEC`
- `dobStructure2Chain`, `dobStructure2Features` (`src/dobStructure2Features.js`) – als Vergleich im Gleichheitstest
- `tradeSetup3Suche` (`src/tradeSetup3.js`), `checkLqSweepDobSetup` (`src/tradeSetup3LqSweep.js`), `collectDobSetups` (`scripts/dobSetupGrid.mjs`)

## Neu gebaut

- `kettenVerlauf` (Lib): gibt es nicht; heute baut jeder Aufrufer je Stichtag neu (`dobStructure2Chain`).
- Export der drei Wurzel-Helfer aus `chain.js` (heute modul-privat).
- Tests: Gleichheitstest Verlauf, Spec-Test „keine M15-Kante als M5-LS“.

## Handbuch-Regeln

- `trading/dob-setup.md` › LQ-Kandidaten und Gültigkeit › OB-Kante als LQ-Level (M5 oder M15) → wird „nur M5, M15 vorerst ausgesetzt“; R7 nennt M15 als Quelle → Satz angepasst.
- `marktstruktur.md` › Top-down (Wurzel 1H → M5): unverändert, wiederverwendet.
- `03-htf-bias.md` › M5: wahrscheinlich ist die Seite mit mehr LS: zählt weniger LS (ohne M15-Kanten); Regel selbst unverändert.

## Abnahme

Commit 1 (M15 raus):
- Positiv: Spec-Test „M5-Analyse zeigt keinen LS mit obTf M15“ (Gold 29.01., Level 5504,93) grün; `m5PoiRetestExakt` erwartet Gleichstand.
- Negativ: der Test schlägt fehl, wenn M15 wieder aufgenommen wird (einmal lokal gegengeprüft, nicht committet).
- v8b-Trockenlauf: Trade-Diff gegen Basislauf als Liste an den Mainchat.

Commit 2 (Fortschreiben), Test geschrieben vor dem Code:
- Positiv: je M5-Schluss eines Fixture-Tags (`test/fixtures/top-down-wurzel/xau-2026-01-29.json`): `kettenVerlauf.zu(t)` liefert dieselben
  `dobStructure2Features`, `strukturAnalyse` 4H/1H/M5, `internerSchenkel` M5/1H, `m5Suchrichtung` wie `analyzeChain` mit Kerzen bis t und `stand: t`.
- Negativ (kein Blick in die Zukunft): Verlauf über das ganze Fixture vs. über das am Stichtag abgeschnittene Fixture → gleiches Ergebnis; Gegenprobe
  lokal: setzt der Verlauf die Wurzel nicht (Sicht = Basis), wird der Test rot.
- v8b-Trockenlauf: dieselben Trades wie nach Commit 1 (Entry-Zeit, Richtung, Preis, SL, Ausgang, ID), Laufzeit vorher/nachher.
- Unverändert grün: Spec-, Snapshot- und Paritäts-Guards; volle Suite + typecheck vor dem Push.

## Laufzeit

v8b-Trockenläufe à ~10–12 min: Basis (erledigt), nach Commit 1, nach Commit 2; nacheinander, höchstens 2 Jobs. Erwartung nach Commit 2:
Raster ~150–250 s statt 585 s (Analyse/Kette ~7×, DOB-Erkennung 81 s unverändert). Dauert ein Lauf > 15 min: abbrechen und melden.

## Nachtrag 16.12.: Laufzeit nachgemessen

Die zuerst gemeldeten 431–441 s Raster liefen parallel zur vollen Vitest-Suite und sind ein Messfehler. Allein, ohne Profiler: Raster
167 s statt 585 s (3,5×), Gesamtlauf 3:02, Dump byte-gleich zu 1b + Commit 2.

Profil-Zähler (v8b, 1b + Commit 2): 1321 zu-Aufrufe für 1307 verschiedene Stände, 79 Kettenaufbauten, 76 Sichten, 1245 Sicht-Treffer
(94 %). strukturAnalyse 2299 Aufrufe auf 1631 (tf, Stand)-Paare. Die Sichten wechseln also selten, und die Memos greifen über Stände.

Rest (exklusiv, mit Profiler): DOB-Erkennung 65 s (nicht Teil der Kette), M5/1H-Analyse ~75 s (targetKontext 37 s, trendRanges 14 s,
poiStand 11 s, protectedVerlauf 6 s, OB-Kanten/LQ 5 s), Zonen-Erkennung je Kettenaufbau 19 s, M5-Level und intern 18 s.
Eine weiter fortgeschriebene M5-Analyse holt höchstens die ~75 s; offen, ob das noch im Task gebaut wird.

## Nachtrag Review 16.12.: Abweichungen vom Plan

Freigabe: 2026-12-16 Mainchat — Abweichungen 1–4 aus „Nachtrag Review 16.12.“ ok. (1) Keine Schattenkopie von analyzeChain, ~4 s ist akzeptiert. (2) Fixture 05-12 ok. (3) und (4) sind Kausalitäts-Fixes, kein Blick in die Zukunft, also richtig so. R7 ohne wirksamen Test ist bekannt und blockiert nicht.

| Plan | Gebaut | Grund |
|---|---|---|
| 4H/1H/M15 einmal über alle Kerzen | Zonen einmal (Basis, an jede M5-Kette weitergereicht; normZone lässt fertige Zonen unverändert). 4H/1H-Level rechnet `analyzeChain` je M5-Kettenaufbau neu (79 Aufbauten, ~4 s) | analyzeChain hat keinen Eingang für fertige Level; ein zweiter Ketten-Bau daneben wäre eine Schattenkopie |
| Gleichheitstest auf `xau-2026-01-29.json` | `xau-2026-05-12.json`, Stände um die Wurzelwechsel 07.05. 23:00 und 12.05. 01:00 | 29.01. liegt vor bzw. am XAU-Strukturstart, dort gibt es gar keine M5-Wurzel |
| — | `alleLs`: ein Eintrag zählt nur, wenn seine Sweep-Kerze in den geschlossenen Kerzen liegt | das Memo nahm monotone Stände an; die fortgeschriebene Kette fragt auch rückwärts (Test „rückwärts gefragt“) |
| — | `kerzen_von` (dobStructure2Features): nur eine zum Stand geschlossene Kerze, sonst null | die fortgeschriebene Kette trägt spätere Kerzen; vorher stand dort bei 5 Januar-Trades eine 4H-Kerze nach dem Entry |
| — | `kettenKerzen`: eine Markierung für Pane-Fenster und Verlauf | Review: sonst doppelt |

Offen ohne Fix: R7 („Sweep-Level nie in OB1“) hat nach dem Wegfall der M15-Kanten keinen wirksamen Test mehr; dafür fehlt ein M5-Beispiel.
v8b nach den Review-Fixes: Dump byte-gleich, Raster 158 s (ohne Last), Gesamtlauf 2:51.
