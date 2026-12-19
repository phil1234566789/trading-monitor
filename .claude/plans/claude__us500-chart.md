# US500 Etappe 1: Chart, Replay, Historie

Brain-Task `us500-als-viertes-instrument-fxcm-spx500-in-drei-etappen`, nur Etappe 1.

## Wortlaut → Verständnis → Ergänzung

| Philip | Was gebaut wird | Ergänzung des Agenten |
|---|---|---|
| „ich würde gern US500 auch traden" | US500 als viertes Instrument im normalen Chart, Kerzen nativ von FXCM | Interner Name `US500`, nur der Collector kennt FXCMs Namen `SPX500` |
| „Erledige diese Aufgabe hier: US500 Etappe 1: Chart, Replay, Historie" | Laufender Feed M1 bis D1, Historie ab 01.01.2026, Replay | Keine Telegram-Alarme, keine DOB-Läufe, kein MT5 |
| „21.01.“ (Antwort auf die Frage nach dem Strukturstart) | `STRUKTUR_START.US500` = H4-Kerze 21.01.2026, 11:00 Uhr | Uhrzeit ergänzt: Tief des Tages 6.781,72 als Start-Pivot, wie bei den anderen Assets |
| „doch das geht" (Konten können US500 handeln) | Kein Umbau in dieser Etappe | Symbolname und Kontraktgröße erst in Etappe 3 am Broker prüfen |

Vorläufige Werte, nicht gemessen: Abstands-Skala 18000 (eine Woche M5-Kerzen gegen GBPUSD), Mindest-FVG = Forex-Pips mal dieser Skala,
1 Pip = 1 Punkt. Damit liegt die Toleranz am POI-Retest (1 Pip, `structure2/h4Poi.js`) bei 1 Punkt.
Sessions und Handelsfenster: „Wie bei Gold“ (Philip), in der Datenbank kopiert; das Alarmfenster bleibt leer.

## Wiederverwendet

- `instrumentConfig`, `strategyDistance`, `obMinimum`, `FOREX_MIN_FVG_PIPS` (`src/instrumentConfig.js`)
- Archiv-Weg von Gold: `fetchInitialCandles`, `fetchOlderCandles` (`src/forexCandles.js`), `useGoldChartHistory`, `goldNativeZones`
- Marktschluss-Kalender `goldWeekendGap.js`, `goldWeekendClosed` (`src/fxcmGoldCalendar.js`): SPX500 pausiert laut Stichprobe 10.–18.12.2026 zu denselben New-York-Zeiten (17–18 Uhr, Wochenende Fr 16:45 bis So 18 Uhr)
- `poi-watcher` (Telegram aus) und `daily-structure-pivots`, damit H1/H4-Level und Tages-Pivots anpinnbar sind, wie bei Gold
- Collector, Ingest, Watchdog von Gold

## Neu gebaut

- Eintrag US500 in `instrumentConfig` plus zwei Eigenschaften je Instrument: `archiveOnly` (nur Archiv, Gold-Kalender) und `unit` (Anzeige-Einheit). Ersetzt `isGoldInstrument` durch `isArchiveInstrument`; die Werte für Gold und Forex bleiben gleich.
- `INSTRUMENTS` als eine gemeinsame Liste statt einzelner Kopien im Frontend
- Symbol-Zuordnung `US500 → SPX500` im Collector
- Migration: erlaubte Instrumente für Kerzen, Ziel-Beobachtungen, DOB-Pin und Setup-Quelle

## Handbuch-Regeln

- FVG-Mindestgröße der OBs: Werte stehen in `FOREX_MIN_FVG_PIPS`, für US500 nur skaliert, keine neue Regel
- Strukturstart je Asset (`STRUKTUR_START` in `structure2/chain.js`): setzt Philip von Hand; für US500 der 21.01.2026

## Abnahme

- Positiv: US500 hat 2 Nachkommastellen, Einheit Punkte, skalierte Abstände; Ingest nimmt US500 an; Collector fragt `SPX500`; Pausen gelten als Marktschluss
- Negativ: unbekanntes Symbol (`SPX500`, `US30`) wird vom Ingest abgelehnt; Forex und Gold unverändert (bestehende Snapshots und Tests ohne Änderung grün)
- Strukturstart: 4H-Pivots von US500 beginnen mit dem Tief 21.01., 11:00 Uhr; negativ: kein Pivot davor
- Live: Kerzen je Zeitrahmen per SQL gezählt, Chart und Replay im Browser, Pin und Cockpit-Auswahl geprüft

## Laufzeit

Backfill 2026 für sieben Zeitrahmen: Erwartung 30 bis 60 Minuten, Abbruch und Meldung ab 2 Stunden. Reihenfolge: Migration, `fxcm-ingest` und Backfill vor dem Push auf `main`, sonst bricht der `poi-watcher` ohne US500-Historie ab.

Freigabe: 2026-12-19 Mainchat, zugleich Umsetzer (Philip hat die Etappe ausdrücklich in diesen Chat gegeben), begrenzt auf die Punkte oben; Review durch plan-reviewer bleibt Pflicht.
