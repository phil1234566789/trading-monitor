// Domain-Types für Pivots und die Range

export type PivotUntouched = false;
export type PivotTouched = {
  price: number;
  touchedAt: string;
  // unix sekunden, optional (siehe pivotTime unten) — nur intern für zeitbewusste Algo-Checks
  // (z.B. tryConfirmUptrend: "war dieser Pullback zum BESTÄTIGUNGSzeitpunkt schon getoucht?", Bug-
  // Report Philip 2026-07-20). touchedAt bleibt die einzige Darstellung in den Metadaten-Panels
  // (siehe pivotForDisplay in PriceChart.vue, das touchedTime dort genau wie pivotTime rausfiltert).
  touchedTime?: number;
};

export type PivotBase<T extends string> = {
  price: number;
  touched: PivotUntouched | PivotTouched;
  pivotAt: string;
  pivotTime?: number; // unix sekunden
  type: T;
};

export type PivotTypeAll =
  | "high"
  | "low"
  | "swing-high"
  | "swing-low"
  | "weak-high"
  | "weak-low"
  | "protected-high"
  | "protected-low"
  // Preis wurde nur mit dem Docht durchbrochen, aber (noch) keine Kerze DARÜBER/-UNTER
  // geschlossen — Zwischenzustand vor einem echten Bruch (siehe Chat 2026-07-19: eingebettete
  // Periode-2-Erkennung, rangeState1_3/1_4 in gbp_h1_uptrend_LQ_sweep_long_setup.ts).
  | "sweeped-high"
  | "sweeped-low"
  // Ein LOW-structurePivot, der per Docht angetestet (touched) wurde, aber seitdem NIE eine Kerze
  // drunter geschlossen hat — Liquidity-Grab statt echtem Bruch, potenzielles bullisches Long-Setup
  // (siehe Chat 2026-07-19, gbp_h1_uptrend_mit_LQ_sweep_LONG_SETUP.ts: rangeState1_1). Lebt nur in
  // structurePivots, nie in currRange (anders als sweeped-high/-low) — deshalb reicht die
  // Zugehörigkeit zu Pivot/PivotTypeAll, keine eigene engere Type-Variante nötig.
  | "LQ-sweep"
  // Ein 'protected-low', seit dessen eigener Kerze tatsächlich eine Kerze DRUNTER geschlossen hat
  // (Chat 2026-07-24: "pivot 1.336 fällt unter 1.33806 ohne Chance auf LS" — trend bleibt
  // 'uptrend', KEIN voller Reset wie bei der Trendumkehr, siehe applyInnerMarketStructurePivot: der
  // Bruch der eigentlichen currRange.low-Grenze). Strukturell schwerwiegender als ein gewöhnlicher
  // Pullback, der bricht (der wird nur 'low', siehe markLqSweeps) — ein PROTECTED-low sollte per
  // Definition halten, sein Bruch ist ein eigenständiges Warnsignal ("Break of Structure").
  | "break-of-structure";

export type Pivot = PivotBase<PivotTypeAll>;

// Eigene, engere Typen für currRange.high/low im "1h-Range"-Algorithmus (siehe unten) — ein roher
// 'low'-Pivot oder ähnliches soll in currRange.high gar nicht erst kompilieren (siehe Chat: genau
// das ist uns mal passiert). 'sweeped-high'/'sweeped-low' seit Chat 2026-07-19 mit aufgenommen:
// der Docht-Zwischenzustand gehört fachlich zu "was gerade range.high/low ist", nicht zu
// structurePivots/innerStructurePivots (die sind für Pullbacks INNERHALB der Range gedacht).
export type PivotHigh = PivotBase<"high" | "sweeped-high">;
export type PivotLow = PivotBase<"low" | "sweeped-low">;

export type RangeTrend = "unknown" | "uptrend" | "downtrend";

// Zustand des "1h-Range"-Marktstruktur-Trendalgorithmus (siehe test/tdd_mit_claude.ts,
// rangeState1..7, und src/chartTechnik/marketStructureAnalysis.ts, vormals rangeAnalysis.ts/RangeState — seit
// Chat 2026-07-20 umbenannt, um Verwechslung mit dem gleichzeitig existierenden, aber komplett
// anderen "Ranges"-Feature (H1-Fraktal-Pivot-Erkennung, siehe PriceChart.vue: rangesPeriod/
// showRanges/...) zu vermeiden). currRange ist die aktuell gültige, ungeklassifizierte Grenze;
// structurePivots sammelt Pivots innerhalb der Range (Pullbacks), von denen bei Trendbestätigung
// einer zu 'protected-high'/'protected-low' reklassifiziert wird — der Rest bleibt unverändert
// (siehe applyMarketStructurePivot).
// innerStructurePivots seit Chat 2026-07-19: die eingebettete Periode-2-Erkennung (schnellere
// Uptrend-Bestätigung, siehe gbp_h1_uptrend_LQ_sweep_long_setup.ts) sammelt ihre eigenen Pullback-
// Pivots getrennt von structurePivots (Periode 5) — beide Ebenen sollen unterscheidbar bleiben,
// nicht in einer Liste vermischt werden.
// Ein per Promotion (siehe nestedTrend unten) abgeschlossener Range — nur noch für die Darstellung,
// keine Zustandslogik hängt mehr daran. Zuerst als reine Linie low->high gebaut, seit Chat
// 2026-07-25 (zweite Runde: "ich hätte gerne die ZickZack Linie ... noch im Chart drin") ein
// 3-Punkte-ZigZag low->middle->high — `middle` ist der zuletzt bestätigte protected-low/
// protected-high der abgeschlossenen Range (nicht die volle HH/HL-Historie, die wird nirgends
// mitprotokolliert), `null` falls keiner bestätigt war.
export type ClosedRange = {
  low: Pivot;
  middle: Pivot | null;
  high: Pivot;
  trend: RangeTrend;
};

export type MarketStructureState = {
  trend: RangeTrend;
  currRange: {
    high: PivotHigh;
    low: PivotLow;
  };
  structurePivots: Pivot[];
  innerStructurePivots: Pivot[];
  appliedPivots: Pivot[];
  // Gegenläufiger Trend-Tracker, der parallel zum bestätigten Haupttrend mitläuft (CHoCH-Erkennung,
  // Chat 2026-07-25) — dieselbe Form wie der Haupttrend selbst (applyMarketStructurePivot mit
  // direction="down" statt "up"), ECHT rekursiv: nestedTrend.nestedTrend kann seit Chat 2026-08-09
  // ("wie viele Ebenen wie möglich") selbst wieder gesetzt sein (ein Gegentrend-Kandidat INNERHALB
  // des Gegentrend-Kandidaten, usw.) — beliebig tief, begrenzt nur durch die tatsächlich in den
  // Pivot-Daten bestätigten Trendwechsel, nicht durch ein Hardcap. Bewusst NICHT "innerTrend"
  // genannt, um keine Namenskollision mit dem bestehenden innerStructurePivots/Periode-2-Konzept zu
  // erzeugen — das hier ist eine ganz andere Achse (Gegenrichtung, nicht Periode). null, solange
  // kein bestätigter Haupttrend läuft oder noch kein Gegentrend-Kandidat gesehen wurde (siehe
  // advanceNestedTrend).
  nestedTrend: MarketStructureState | null;
  // Archiv abgeschlossener Ranges für die Darstellung (siehe ClosedRange oben) — wächst nur bei
  // einer Promotion (siehe applyInnerMarketStructurePivot: Invalidierung mit bereits bestätigtem
  // nestedTrend), bleibt sonst unverändert durchgereicht.
  closedRanges: ClosedRange[];
  // Der Pivot, der die ALLERERSTE Bestätigung dieser Range ausgelöst hat (gesetzt in
  // tryConfirmTrend, EINMALIG — bleibt danach eingefroren, auch wenn currRange.high/low bei
  // weiteren Bestätigungen immer weiterwandert). null, solange noch nicht bestätigt.
  // Existiert speziell für die CHoCH-Darstellung des Nested-Trackers (Chat 2026-07-25, Bug-Report
  // Philip: "CHOCH linie geht noch zu weit" — currRange.low ist dafür der FALSCHE Anker, weil er
  // bei jedem weiteren Bruch, solange der Nested-Trend noch nicht promoted ist, weiterwandert;
  // firstConfirmedAt bleibt exakt am ursprünglichen Bestätigungsmoment stehen).
  firstConfirmedAt: Pivot | null;
};

