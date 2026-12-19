# TSC: jedes Chart-Objekt als Bestätigung, auch als erste einer neuen Dealing Range

Brain-Task „TSC: jedes Chart-Objekt als Bestätigung, auch als erste einer neuen Dealing Range“. Basis: `origin/main` 4a1ed94c.

## Wortlaut → Verständnis → Ergänzung

| Zitat | Was gebaut wird | Was der Umsetzer ergänzt |
|---|---|---|
| Philip: „jedes beliebige Chart Objekt kann ich im TSC als Bestätigung verwenden“ | Der Alert beim ersten Klick fällt weg. Jedes anklickbare Objekt startet eine neue Range oder kommt zu einer bestehenden dazu. | Zwei Objekte sind heute als Bestätigung gar nicht anklickbar und kommen dazu: Fib (0,5) und der M1-OB. Beide sind schon gezeichnet, nur der Klick fehlt. |
| Philip: „und das gilt dann“ | Keine fachliche Prüfung, kein Hinweis. | Ein gebrochener OB trägt weiter den Zusatz „historisch · ungültig · kein GO“ und zählt nicht für die „mind. 2 Bestätigungen“. Das ist Wertung, nicht Auswahl: bleibt, nur gemeldet (Frage 1). |
| Brief: Richtung automatisch, wo eindeutig | LS am Tief = Long, am Hoch = Short; bullische Divergenz = Long, bärische = Short; Pivot und OB wie bisher; DOB nach seiner Richtung. | BOS und CHoCH fragen: ob mit oder gegen den Bruch gehandelt wird, sagt das Objekt nicht (Frage 2). |
| Brief: sonst kurze Auswahl Long/Short, Abbrechen legt nichts an | Im Cockpit unter „Bestätigungen“ erscheint das angeklickte Objekt mit den Chips Long und Short und einem Schließen-Knopf. Erst der Chip schreibt in die DB. | Symbolwechsel, Laden einer anderen Range, ein anderer Klick-Modus und ein neuer Klick auf „Bestätigung hinzufügen“ brechen ebenfalls ab. |
| Brief: MCP-Tool mit optionalem Parameter | `add_trade_confirmation` bekommt `rangeDirection` (`long`/`short`), nur für eine neu angelegte Range. Fehlt er und ist die Richtung unklar, nennt der Fehler genau diesen Parameter. | Ein mitgegebener Wert geht der Automatik vor. Ausnahme wie bisher: Eine OB-Bestätigung setzt die Richtung der Range auf die des OB. |

### Objekttypen

Range = Bestätigung der Dealing Range, Position = Bestätigung eines Entrys. „Weitere“ gilt heute für beide gleich.

| Objekttyp | heute erste | heute weitere (Range / Position) | künftig | Richtung woher |
|---|---|---|---|---|
| Pivot (LQ 1.0) | ja | ja / ja | unverändert | Seite des Levels |
| OB 4H, 1H, M15, M5 | ja | ja / ja | unverändert | OB-Richtung |
| OB M1 | nein | nein / nein | beide | OB-Richtung |
| DOB (zwei OB-Einträge, eigener Weg) | ja | ja / ja | unverändert | DOB-Richtung |
| Altes Trade-Setup (LS + OB) | ja | ja / ja | unverändert | Setup-Richtung |
| RSI-Divergenz | nein | ja / ja | beide | bullisch = Long, bärisch = Short |
| Fib 0,5 | nein | nein / nein (nur Zusatzargument) | beide | Auswahl |
| `h4_/h1_/m5_analyse_ob` (auch POI) | ja | ja / ja | unverändert | Registry `direction` (wie bisher) |
| `h4_/h1_/m5_analyse_ls`, extern und intern | nein | ja / ja | beide | Registry `direction`, neu: Tief = Long |
| `h4_/h1_/m5_analyse_range` | nein | ja / ja | beide | Auswahl |
| `h4_/h1_/m5_analyse_protected` (auch CHoCH) | nein | ja / ja | beide | Auswahl |
| `h4_/h1_/m5_analyse_bos` (Swing und intern) | nein | ja / ja | beide | Auswahl |
| `h4_/h1_/m5_analyse_target` | nein | ja / ja | beide | Auswahl |
| `liquidity2_ls` | nein | ja / ja | beide | Registry `direction`, neu: Tief = Long |
| `liquidity_ob_sweep_m5` | nein | ja / ja | beide | Registry `direction`, neu: Tief = Long |
| `double_order_block` (Registry) | nein | ja / ja | beide | Registry `direction`, neu: DOB-Richtung |

Nicht anklickbar und nicht pinnbar, deshalb außen vor: Break & Retest, Tages-Pivots, Session-Bänder, TS1.1-Level.

### Fragen an den Mainchat (Vorgabe gilt, wenn nichts kommt)

1. Gebrochener OB: zählt weiter nicht als GO. Vorgabe: nicht anfassen.
2. BOS und CHoCH: Auswahl statt Automatik. Vorgabe: Auswahl.

## Wiederverwendet

- `chartObjectItem` (`src/chartObjectRegistry.js`): liest `def.direction` schon heute, es fehlt nur der Eintrag an den Typen
- `matchFibLevel`, `matchDivergence`, `matchOBZone` (`src/priceChartHitTest.js`), `findClickedTarget` (`PriceChart.vue`)
- `createDealingRange`, `addRangeConfirmation` (`src/tradeIntake.js`): Schreibweg unverändert, keine Migration
- `ChoiceChips`, `IconButton` (`src/components/ui`), `evidenceKindLabel`, `chartObjectDisplayLabel` für den Namen des Objekts
- Muster `useSetupConfirmations` für den Composable
- MCP: `chartObjectType` aus der Registry. `h4AnalysePins.js`, `liquidity2.js` und `doubleOrderBlockPin.js` sind Deno-ladbar; nur `liquidity_ob_sweep_m5` hängt an `localStorage` und braucht dort `rangeDirection`

## Neu gebaut

- `src/evidenceDirection.js`: `sweepDirection(dir)` und `divergenceDirection(type)`. Eine Stelle für Registry-Typen, Chart-Klick und MCP; heute steht die Pivot-Regel zweimal im Code.
- `src/composables/useTscBootstrap.js`: Range anlegen oder auf die Auswahl warten (`start`, `choose`, `cancel`, `pending`, `error`). Ersetzt den Zweig in `Chart.vue` und macht ihn testbar.
- Auswahlzeile in `TradeSetupCockpit.vue`.
- `rangeDirection` in `db.ts` und `tools/trades.ts`, Tool-Beschreibung dazu.
- Hinweistexte: „auf ein OB“, „Sweep/OB/Divergenz“ werden „Chart-Objekt“.

Nicht angefasst: `h4AnalyseRendering.js`, `dobSetupChecklist.js`, `DobSetupConfigPanel.vue`, Sperren, Score, Erkennung, Läufe, Alarme.

## Handbuch-Regeln

- Bestätigung = Kraftquelle der Dealing Range (`trading/trade-from-poi.md`, Abschnitt „Confirmation, Confluence und Anti-Confluence“). Das Handbuch führt Fib als Zusatzargument. Philips Satz geht für das Journal vor; die automatische Einordnung im MCP-Tool (Fib → Zusatzargument) bleibt. Handbuchtext wird nicht geändert.
- Sweep eines Tiefs = Long-Erwartung, eines Hochs = Short: steht schon im Code für Pivots, gilt jetzt auch für LS der Registry.

## Abnahme

- Je Objekttyp der Tabelle: erste und weitere Bestätigung (Vitest, echte Registry-Definitionen)
- LS Hoch = Short, LS Tief = Long, extern und intern, auf H4, H1 und M5
- Negativ: Fib, Range, Protected, BOS und Target legen ohne Auswahl nichts an; Abbruch und Symbolwechsel ebenso
- Pivot und OB legen wie bisher sofort an, ohne Auswahl
- MCP: LS und Divergenz ohne Parameter, Fib nur mit `rangeDirection`, sonst Fehler, der den Parameter nennt, und kein Insert
- Bestehende Tests: Nach Grep prüft keiner die alte Sperre, es wird also voraussichtlich keiner umgestellt
- Browser: LS der M5-Analyse startet eine Range, Screenshot der Auswahl an den Mainchat, Testdaten gelöscht, SQL-Zählung vorher und nachher

## Laufzeit

entfällt
