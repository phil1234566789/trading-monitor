# Plan: Schalter „Eine Position gleichzeitig“ (DOB-Konfig, Risk-Management)

Freigabe: 2026-12-16 Mainchat — Plan ok; dob-watcher bleibt unverändert (kein one_position im Select, kein Deploy), Abnahme wie im Plan.
Freigabe Nachtrag: 2026-12-16 Mainchat — Frontend-Zeile ok (pointer nur auf dem neuen Schalter, Feedback über bestehendes Badge „nicht gespeichert“ + Live-Kennzahlen); Abnahme mit aktueller Konfig (an 6 / aus 7, Gold-Short 12.05. 15:47 Berlin) ok.

Task: `dob-konfig-schalter-eine-position-gleichzeitig-unter-risk-management`

## Wortlaut → Verständnis → Ergänzung

| Wortlaut (Philip / Task) | Bau | Ergänzung |
|---|---|---|
| „Ja, als Schalter“ unter Risk-Management | Checkbox „Eine Position gleichzeitig“ im Abschnitt Risk-Management von `DobSetupConfigPanel.vue`, Muster wie „danach SL auf Entry“ | Abschnitt Risk-Management wird immer gezeigt (bisher nur mit Teilprofit-/Swing-Daten), weil der Schalter für jeden Lauf gilt |
| gespeichert je Instrument + POI-Familie in `dob_guardrails` | Spalte `one_position boolean not null default true`, Konfig-Feld `onePosition` in `dobGuardrailsFromRow`/`dobGuardrailsToRow`/`DOB_GUARDRAILS_DEFAULT` | Fehlt die Spalte (alte Zeile), gilt an; bestehende Zeilen bekommen per Default `true` |
| Wirkung über `dobRowsGuardrailReasons`, kein Aufrufer filtert | eine Bedingung in `dobRowsGuardrailReasons`: `onePosition===false` → kein `openPosition`-Grund | `sameDirection`-Messvariante bleibt unverändert |
| „brächte ±x R“, WR und Max-DD vor ΣR | Anzeige an/aus wie beim Gegenimpuls: `WR · Max-DD · ΣR · n` über `configStats` | – |
| Kopfzeile „Mit Konfig“ nennt den Schalter, wenn aus | `dobGuardrailsSummary`: „mehrere Positionen gleichzeitig“ bei aus | an bleibt still (Default) |
| „Skill `frontend`: bestehende Bedienelemente des Panels wiederverwenden (gleiches Checkbox-Muster wie „danach SL auf Entry“), Cursor + Feedback.“ | Checkbox im selben Muster wie „danach SL auf Entry“; Cursor `pointer` nur auf dem neuen Schalter (`.one-position`) | Feedback = bestehende Panel-Mechanik: Badge „nicht gespeichert“, Kennzahlen und Tradeliste aktualisieren sich sofort als Entwurf; keine neue Anzeige |
| Watcher liest die Konfig-Zeile mit dem neuen Feld | `dob-watcher` bleibt unverändert (kein Select-Feld, kein Deploy, laut Freigabe) | **Befund:** der Watcher wendet „eine Position gleichzeitig“ heute gar nicht an (kein Aufruf von `src/dobOnePosition.js` in `supabase/functions`, nur Trockenlauf-Skript `scripts/dobWatcherOnePositionDry.mjs`). Der Schalter wirkt dort also erst, wenn die Regel in den Watcher kommt; das ist nicht Teil dieses Tasks |

## Wiederverwendet

- `dobRowsGuardrailReasons`, `dobAllowedRows` (`src/dobOnePosition.js`)
- `dobGuardrailsFromRow`, `dobGuardrailsToRow`, `DOB_GUARDRAILS_DEFAULT`, `dobGuardrailsSummary` (`src/dobGuardrails.js`)
- `configStats`/`dobTotalStats`, `dobPct`, `dobSignedR` und das `.impact`-Muster im Panel (`src/components/DobSetupConfigPanel.vue`)
- Speichern über bestehendes `save()` (upsert via `dobGuardrailsToRow`)

## Neu gebaut

- Migration `supabase/migrations/20261216150000_dob_one_position.sql` (Spalte + Kommentar)
- Feld `onePosition` in der Konfig, eine Bedingung in `dobRowsGuardrailReasons`, eine Checkbox + Wirkungsanzeige im Panel, ein Kopfzeilen-Teil
- Gibt es noch nicht: die Sperre ist heute fest an

## Handbuch-Regeln

- `trading/dob-setup.md` › POI-Familien: je Familie eigene Konfig; Änderung an LQ-Sweep berührt HTF-OB nie → Schalter je Zeile (Instrument + POI-Art)
- Regelsuche „eine Position gleichzeitig“: keine Handbuch-Regel; Regel steht nur im Code (`src/dobOnePosition.js`)

## Abnahme

Tests (vor dem Code, neue Fälle in `test/dobOnePosition.test.js`, bestehende Specs unverändert):
- Positiv: Konfig `onePosition:false` → Gold-Short 12.11. 06:41 bekommt keinen Sperrgrund (`[null,null,null]`)
- Negativ: Default-Konfig und `dobGuardrailsFromRow({})`/Zeile ohne Spalte → 06:41 weiter `openPosition`; Konfig-Sperren (z. B. Sperrzeit) wirken bei aus weiter
- Round-Trip: `one_position:false` ↔ `onePosition:false`

Live (`#/dob-statistik?poi=lq_sweep&run=dob-lq-sweep-v8b&instrument=XAUUSD&year=2026`, gespeicherte Konfig):
- an → 12 erlaubte Trades, „gesperrt (2)“ = Gold-Long 14.01. 14:55 und Gold-Short 12.05. 15:47
- aus (nur Entwurf, nicht speichern) → 14 erlaubte Trades, keine Sperre „Position läuft noch“
- danach Verwerfen, Schalter steht wieder an; HTF-OB-Konfig unverändert

## Laufzeit

entfällt (kein Lauf, keine Messung)
