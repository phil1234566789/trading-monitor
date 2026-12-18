# Plan · Läufe 2026 · HTF-OB + DOB v7 und LQ-Sweep + DOB v12

Branch `claude/elastic-hugle-laeufe-2026`, aufgesetzt auf die Gold-M5-Körper-Regel (`claude/elastic-hugle-gold-m5-koerper`, c1c699da).

Freigabe: 2026-12-18 Mainchat „DOB TRades“: reine Lauf-Anlage ohne Regeländerung gilt als freigegeben; plan-reviewer und CI trotzdem vor dem Push.

## Wortlaut → Verständnis → Ergänzung

| Wortlaut | Was gebaut wird | Was ich ergänze |
|---|---|---|
| Philip (über den Mainchat): „brauch ma nicht messen, kannst direkt lauf starten“ | Kein eigener Messdurchgang vorab, der Lauf wird direkt gerechnet und gespeichert. | Das Füll-Skript prüft vor dem Schreiben selbst die Mustertrades. |
| Mainchat: „2026 bis heute, XAUUSD, GBPUSD, EURUSD, je LQ-Sweep + DOB und HTF-OB + DOB. Neue Lauf-Version, alte Läufe bleiben unverändert.“ | Zwei Einträge in `RUNS`: `v7` (Kopie von `v6`, Rohdateien `ts3-v7`) und `dob-lq-sweep-v12` (Kopie von `v11`). | Nur Name, Beschreibung, Sortierung, Version und Rohdaten-Ordner sind neu. |
| „Gerechnet wird erst auf dem Stand, der live auf main ist.“ | Rechnen im eigenen Worktree auf `origin/main` nach Release, mit frisch geladenen Kerzen. | Suche und Füllen teilen denselben Kerzen-Cache, sonst bricht das Skript wegen ungleichem Datenende ab. |
| „--allow-missing-model und --allow-changed-trades nicht benutzen. Fehlt ein geschützter Mustertrade: stoppen“ | Beide Schalter bleiben weg; Abbruch = Meldung. | – |

## Wiederverwendet

`RUNS`, `runId`, `lqRunId` in `scripts/dobTradeSetupsFill.mjs`; `analysis/ts3-jahressuche/ts3Suche.mjs --out ts3-v7`; `dobModelRunIds` (`src/dobTradeStatistics.js`) nimmt v12 ohne Änderung auf.

## Neu gebaut

Nur die zwei Lauf-Einträge, kein neuer Code-Pfad.

## Handbuch-Regeln

Keine geändert. Die Regeln selbst stehen in `orderblöcke.md` (Kleine FVG Gold M5) und `target-findung.md`.

## Abnahme

- Positiv: `test/dobModelTrades.test.js` prüft bereits, dass ein Lauf v12 die Mustertrades aller früheren Läufe seiner Familie schützt.
- Negativ: derselbe Test, dass ältere Läufe v12 nicht mitprüfen; ein fehlender Mustertrade bricht das Füllen ohne Schreiben ab.
- Nach jedem Schreiben SQL-Zählung je Lauf; v6 und v11 behalten Zeilenzahl und Datenende.

## Laufzeit

Je Asset Suche 5–12 min und Füllen 10–16 min (Messwerte vom 18.12.2026), höchstens 2 Jobs parallel: Gold ~15 min, GBP ~20 min, EUR ~20 min. Mehr als doppelt so lang: abbrechen und melden.
