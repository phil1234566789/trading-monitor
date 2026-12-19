# Plan · Analyse-Menü als festes Panel rechts vom Chart

Branch `claude/analyse-panel-c87d11`, Basis `origin/main` (02d36ffb).

Freigabe: 19.12.2026 Mainchat (DOB TRades) — Plan 182a5707 wie geschrieben, für Bau, Tests und Branch-Push; main bleibt gesperrt bis zu Philips Ja nach den Screenshots. Auflagen: „Alle“ schaltet genau die bisherigen Schalter (Struktur 2.0, H4, H1, M5, M5-Ebenen), Unterpunkte behalten ihren Stand; unsichtbare Fib-Klickziele nur auf die Liste; im Bericht ein Satz, was bei abweichenden alten Werten anders aussieht. (per Nachricht erteilt, vom Umsetzer eingetragen)

## Wortlaut → Verständnis → Ergänzung

| Philip (wörtlich, 19.12.2026) | Was gebaut wird | Was ich ergänze |
|---|---|---|
| „Analyse soll ein Menüpunkt bleiben, den ich an und austoggeln kann.“ | Knopf „Analyse“ in der Toolbar, ohne Pfeil. Er öffnet und schließt das Panel, der Stand bleibt nach Reload. Blau heißt: Panel offen. | Schließen blendet nur das Menü aus, die Zeichnungen bleiben (Auslegung des Mainchats). Der alte Sammel-Schalter (alle Analysen aus, nochmal: voriger Stand) sitzt als Knopf „Alle“ im Panel-Kopf. Beim ersten Laden ist das Panel offen. |
| „alle Unterpunkte vom Menü Analyse sollen nicht mehr als dropdown verfügbar sein, sondern als dauerhaftes Menü“ | Eine schmale Spalte (rund 160 px): Struktur 2.0, dann H4, H1, M5 mit allen Unterpunkten darunter, zuletzt „M5-Ebenen (Bänder)“. Nichts zum Aufklappen. | Unterpunkte bleiben wie heute ausgegraut, solange ihre Analyse aus ist. Kompakte Zeilen, damit bei normaler Charthöhe alles ohne Scrollen passt; sonst scrollt das Panel. |
| „Dargestellt, analog wie DOB Setup Checklist => also rechts vom Chart.“ | Gleicher Rahmen, Kopf, Schließen-Knopf und gleiche Höhe wie die Checklist, aus einer gemeinsamen Komponente. | – |
| „DOB Setup Checklist ganz rechts vom Bildschirm und Analyse rechts vom Chart“ | Reihenfolge: Chart, Analyse, (MMT / DOB-Watcher / Trade Setup Cockpit), DOB Setup Checklist. | Cockpit-Spalte bleibt, wo sie ist, zwischen Analyse und Checklist. Unter 900 px Breite rutscht das Panel unter den Chart, Gruppen nebeneinander. |
| „Analyse > Deprecated: kann meines erachtens ganz weg.“ | Metadaten, 1h-, M5-, M1-Struktur, Perioden und Startmodus verschwinden samt Code, der nur dafür da ist. | Was weiter auf Struktur 1.0 rechnet (Cockpit-Trend, Trade-Setups, LS-Reaktion), rechnet fest mit den Alarm-Werten. Alte Werte im Browser werden nicht mehr gelesen. |
| „Gerne prüfen, was noch auf Struktur 1.0 aufgebaut ist.“ | Liste in einfacher Sprache, nichts davon wird ausgebaut. | – |
| „zum abchecken reicht mir ein screenshot bevor ichs für prod abnicke“ | Zwei Screenshots vor jedem Push auf main. | – |

**Was mit „Deprecated“ sichtbar wegfällt, über die Schalter hinaus:**
1. Der Abschnitt „structure“ in Debug > Metadaten. Er erschien nur bei eingeschaltetem „Deprecated“.
2. Der Hinweis „Struktur weicht vom Alarm ab“. Er kann nicht mehr zutreffen.
3. Im Style-Fenster die Farben, die dann nichts mehr färben (Gruppe „Market Structure“ bis auf CHoCH/Fib/Trend-Töne, die andere Zeichnungen nutzen). Gruppen „M5-Struktur“ und „M1-Struktur“ bleiben: Pseudochart und Debugger färben damit.
4. Fib-Striche von Struktur 1.0 sind nicht mehr zu sehen. Der Klick darauf (Zusatzargument im Cockpit) rechnet unverändert weiter, das Ziel ist dann unsichtbar. Das war bei ausgeschaltetem „Deprecated“ schon immer so. Umstellen auf die Fib-Striche von Struktur 2.0 ist ein eigener Punkt für die Liste.

## Wiederverwendet

- `DobSetupChecklist.vue`: Rahmen, Kopf, Schließen-Knopf werden daraus in die gemeinsame Komponente herausgelöst; Höhe weiter über `renderedChartHeight`.
- `toggleIndicatorGroup` (`indicatorGroupToggle.js`) für „Alle“, `useLocalStorageRef` (ein Ref je Schlüssel, alle Schalter behalten ihre Schlüssel und damit Philips Stand).
- `ToggleButton.vue` (neue Geometrie-Variante `compact`), `Icon.vue`.
- `SETUP1_STRUCTURE_SETTINGS` (`setup1Detection.js`) als einzige Quelle der festen Werte, `DOB_M5_TREND_PERIODS` (`dobM5Trend.js`, 5/2) für M5.
- `useDailyPivotStructureStart` liefert den Strukturstart (1D-Pivot, im Replay der damals bekannte; ohne Pivot rollierend 7 Tage) wie der Alarm.

## Neu gebaut

- `src/components/ChartSidePanel.vue`: gemeinsamer Rahmen für Panels neben dem Chart. Gibt es nur fest in der Checklist.
- `src/components/AnalysePanel.vue`: die Schalter.
- `src/composables/useAnalyseToggles.js`: Schalter-Zustand aus `Chart.vue` herausgezogen, von Chart und Panel gelesen. `analyseSavedState` ist nach Index gespeichert: „Deprecated“ war der letzte Eintrag, er wird abgeschnitten. Bleibt danach nichts Eingeschaltetes übrig, verfällt der Stand, sonst täte „Alle“ beim ersten Klick scheinbar nichts.

**Entfernt:** `StructureAlarmHint.vue`, `structureDeviatesFromAlarm`, `M1StructureStatus.vue`, `usePriceChartM1Structure.js`, `m1Structure.js`, Metadaten-Panel und Lade-Hinweis „Ranges laden…“, Zeichnen und Debug-Punkte der 1h-/M5-Struktur in `usePriceChartMarketStructure.js`, die zugehörigen Props, Watcher und CSS. Statt acht Einstellungs-Props bekommt `PriceChart` nur noch `structureStartTime`.
**Bleibt:** `marketStructureAnalysis.ts`, `marketStructureRendering.ts`, `structureOverlay.js` (Debugger und `h4AnalyseZigzag.js` zeichnen damit), alle Rechnungen im Hintergrund. `src/chartTechnik/**` und `src/tradeSetup*` werden nicht angefasst.

**Planänderung (Farbschlüssel):** Punkt 3 (tote Farben raus) verlangt wegen `test/chartColors.test.js`, dass auch die Schlüssel verschwinden. Deshalb lesen `marketStructureRendering.ts` und `structureOverlay.js` direkt die `m5Range*`-Schlüssel, auf die `structureOverlay.js` bisher übersetzt hat. Nur Schlüsselnamen, gleiche Farben, Zeichnung unverändert; `chartColors.js`/`chartLineWidths.js` verlieren die acht toten `range*`-Schlüssel (Linienstärken auch die zwei Live-Töne).

Freigabe: Mainchat, 19.12.2026, Planänderung Farbschlüssel. Philip dazu wörtlich: „farben im style-fenster natürlich auch raus“. Im Style-Fenster bleibt nur, was noch etwas färbt; je Farbe ist die Zeichenstelle nachzuweisen.

**Korrektur zu Punkt 3:** Einen Pseudochart, der diese Farben liest, gibt es im App-Code nicht. „M5-Struktur“ und „M1-Struktur“ färben nur den Chart-Debugger (DOB-Entry M1 und LS-Reaktion, Schalter „Struktur“), `rangesMarker`/`rangesMarker2` ebenso. Alle Schlüssel beider Gruppen werden dort nachweislich gezeichnet und bleiben.

## Handbuch-Regeln

- Keine Fachregel ändert sich. Berührt: Chart und Alarm erkennen gleich (`CLAUDE.md`, „Two runtimes, one detection“; `test/setup1ParityGuard.test.js`). Danach kann der Chart gar nicht mehr abweichen, die „Übergangslösung“ vom 21.11.2026 entfällt.

## Abnahme

Neue Tests:
- Positiv: alter `analyseSavedState` mit sechs Einträgen stellt die fünf bleibenden Schalter richtig wieder her.
- Negativ: alter Stand, in dem nur „Deprecated“ an war, wird verworfen; „Alle“ schaltet dann Struktur 2.0 ein.
- Panel: alle Unterpunkte sichtbar ohne Klick, ausgegraut bei ausgeschalteter Analyse, kein „Deprecated“.
- Wächter: `Chart.vue` und `PriceChart.vue` lesen keine Struktur-Einstellung aus localStorage, die Werte kommen aus `SETUP1_STRUCTURE_SETTINGS`.

Bestehende Tests, die sich ändern (keiner prüft eine Handelsregel):
- `setup1ParityGuard`: nur der Fall „Chart-Hinweis Struktur weicht vom Alarm ab“ wird durch den Wächter oben ersetzt.
- `debugMetadata`: Fälle zu `showRanges`/`structure` entfallen.
- `usePriceChartMarketStructure`: Prüfungen der Metadaten-Spiegelung entfallen, Pivot-Fenster und Strukturstart bleiben geprüft.
- `structureCloseLevels`: ein Fall las gezeichnete Linien aus dem Chart-Composable; er prüft künftig, dass nur geschlossene Kerzen in die M5-Rechnung gehen. Die Level selbst prüfen die übrigen Fälle weiter.
- `usePriceChartM1Structure`, `m1Structure`: entfallen mit ihrem Code. „Auf M1 nur Periode 5“ gilt weiter in `dobEntryM1Structure.js`.

Im Browser: Panel auf/zu, jeder Schalter, Reload, Checklist zugleich, schmaler Bildschirm, alte localStorage-Werte (Periode 4, Startmodus Tage) ohne Wirkung, keine Konsolenfehler. Tests, Typecheck, Build, CI auf dem Branch grün. Screenshots an den Mainchat, main erst nach Philips Ja.

## Laufzeit

entfällt (kein Lauf, keine Messung)
