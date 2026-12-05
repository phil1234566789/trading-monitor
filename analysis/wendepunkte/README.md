# Wendepunkte der Struktur-2.0-Zickzack-Linie

Messung ohne Live-Logik: Jede Wende der Zickzack-Linie (Phasen-Pane, `zigzag(level)`) auf 4H, 1H und M5, GBPUSD und EURUSD, 2026.
Kontext wird mit dem Stand an der Wende-Kerze gemessen, ohne Vorgriff. Ergebnis im privaten Artifact „Wendepunkte Struktur 2.0“
(https://claude.ai/artifact/5un1Yf5dgVs2XZLosP45Pm, Brain-Task `wendepunkt-messung-4h-1h-m5-zickzack-2026-mit-str-2-0-kontext`).

Höchstens 2 parallele Jobs (Voreinstellung von `alleMonate.mjs`); mehr blockiert den Rechner.

Reproduktion (Rohdaten bleiben in `local-data/wendepunkte/`, gitignored):

1. `node analysis/wendepunkte/zieheKerzen.mjs`: forex_candles 4h/1h/15m/5m, paginiert.
2. `node analysis/wendepunkte/alleMonate.mjs 4H,1H,M5 2`: ruft `messeWenden.mjs` je Asset, Ebene und Monat auf.
3. `node analysis/wendepunkte/alleMonate.mjs <tf> 2 verzugVoll.mjs`: misst den Trend-Verzug ohne Deckel (schreibt die Roh-Dateien neu;
   nicht parallel zu einer Auswertung laufen lassen).
4. `node analysis/wendepunkte/auswertung.mjs`: schreibt `ergebnis-<tf>.json` und die Artifact-Daten.
5. `node analysis/wendepunkte/alleMonate.mjs 4H,1H,M5 2 messeTargets.mjs`, dann `node analysis/wendepunkte/auswertungTargets.mjs`:
   Target-Messungen (Einstufung, Target-Typen, Endboss mit Abstands-Baseline und Out-of-Sample-Prüfung) → `ergebnis-targets.json`.
6. Range-ZigZag der H4 Analyse als Wende-Definition: dieselben Schritte mit `range` als letztem Argument
   (`alleMonate.mjs 4H,1H,M5 2 messeWenden.mjs range`, `alleMonate.mjs 4H,1H,M5 2 verzugVoll.mjs range`, `auswertung.mjs range`,
   `auswertungTargets.mjs range`) → `roh-range/`, `ergebnis-range-*.json`. `node analysis/wendepunkte/vergleich.mjs` stellt beide
   Definitionen in `artifact/vergleich.json` gegenüber.
7. `node analysis/wendepunkte/kontrollfall.mjs EURUSD "2026-11-02 18:55"`: berechnet Philips Handfall.

Begriffe und Grenzen der Messung stehen im Artifact (Abschnitt „Messweise und Grenzen“).
