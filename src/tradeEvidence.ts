// Gemeinsame Darstellung für Trade-Evidenz — Confirmations (Sweep/OB/RSI-Divergenz, geben
// tatsächlich das GO) UND Confluences (Fib, gibt nur zusätzliche Sicherheit, kein GO), siehe
// trading-Repo trade-from-poi.md#confirmation-confluence-und-anti-confluence--wie-eine-dealing-
// range-go-bekommt für die Begriffsdefinition und PLAN-trade-confluences.md #1 für die
// Entstehungsgeschichte. Bis 2026-08-28 hieß diese Datei tradeConfirmations.ts und die Tabelle
// trade_confirmations — umbenannt, weil beide inzwischen BEIDE Kategorien tragen, nicht mehr nur
// GO-Signale (siehe Migration 20260828120000). Gegenstück zu tradeTargets.ts: ein Target ist eine
// zukünftige Preis-Erwartung, Evidenz ist bereits Passiertes, das den Trade begründet. Teilt sich
// die Klick-Infrastruktur (PriceChart.vue: findClickedTarget) und die Alters-Einstufung
// (ageTier.ts) mit Targets, hat aber eine eigene Tabelle (trade_evidence) und eigene Beschriftung
// ("Sweep" statt "Pivot").
import { businessSecondsBetween, formatAge } from "./chartTimeUtils.js";
import { classifyAge, type AgeTier } from "./chartTechnik/index.ts";
import { fmtPrice, pricePrecisionForInstrument } from "./format.js";
import { chartObjectDisplayLabel } from "./chartObjectRegistry.js";

export type TradeEvidenceKind = "pivot" | "ob" | "fib" | "rsi_divergence" | "chart_object";
export type TradeEvidenceCategory = "confirmation" | "confluence" | "anti_confluence";

export interface TradeEvidence {
  // Optional, weil die Invalidierung einer Dealing Range dieselbe Item-Form nutzt (trades.js:
  // toInvalidationItem), aber keine eigene trade_evidence-Zeile ist — sie steht als Preis + FK auf
  // dealing_ranges selbst. Jede echte Evidenz-Zeile trägt weiterhin eine Id.
  id?: number;
  price: number;
  kind: TradeEvidenceKind;
  // Bis Migration 20260828130000 eine generierte Spalte (1:1 aus kind abgeleitet) — seit
  // Anti-Confluences (derselbe kind-Satz, aber je nach Klick-Button eine andere category, z.B. ein
  // gegenläufiger OB als Confirmation ODER Anti-Confluence) eine normale Spalte, vom Arm-Zustand in
  // Dashboard.vue explizit gesetzt (siehe tradeIntake.js: insertConfirmation).
  category: TradeEvidenceCategory;
  historicalOnly?: boolean;
  sourceContext?: {role: 'orderBlockEdgeSweep'; level: Record<string, unknown>; timeframe: string};
  sourceTime: number | null;
  touchedTime: number | null;
  // Nur bei kind='fib' gesetzt (siehe marketStructureAnalysis.ts: computeFibLevels) — die zwei
  // Ankerpreise, aus denen `price` (der 0,5-Wert) abgeleitet wurde. Ohne diese wäre ein
  // gespeichertes Fib später nicht mehr nachvollziehbar, sobald die live berechnete Range
  // weitergewandert ist (der ganze Grund, wieso Philip das als Trade-Evidenz festhalten will).
  rangeLow: number | null;
  rangeHigh: number | null;
  // Nur bei kind='rsi_divergence' gesetzt (siehe src/chartTechnik/rsi.js: detectRsiDivergence/-History) —
  // sourceTime/touchedTime tragen bereits fromTime/toTime, price bereits toPrice (wie 'ob' den
  // nahen Zonen-Rand als price führt); diese drei zusätzlichen Felder machen die Divergenz später
  // wieder als vollständigen Zwei-Bein-Konnektor zeichenbar (DivergenceLinePrimitive), nicht nur
  // als einzelne Linie.
  fromPrice: number | null;
  fromRsi: number | null;
  toRsi: number | null;
  divergenceType: "bearish" | "bullish" | null;
  // Nur bei kind='pivot' gesetzt (siehe sessionOccurrences.js: bonusLabelForPivot) — Session-
  // Kontext wie "Asia-Mid", Snapshot beim Klick (Migration 20260829120000: Bug-Report Philip, ging
  // vorher komplett verloren, das Label zeigte nur noch generisch "Sweep ...").
  bonus: string | null;
  // Nur bei kind='chart_object': Registry-Objekt (chartObjectRegistry.js), Label und Geometrie kommen aus seinem Typ.
  chartObject?: { type: string; key: string; instrument: string; timeframe: string; snapshot: Record<string, unknown> } | null;
}

// Historisch verknüpfte, bereits invalidierte OBs dokumentieren den Verlauf und geben kein GO.
export function isGoConfirmation(evidence: TradeEvidence): boolean {
  return evidence.category === "confirmation" && !evidence.historicalOnly;
}

export function historicalEvidenceHint(evidence: Pick<TradeEvidence, "historicalOnly">): string {
  return evidence.historicalOnly ? " · historisch · ungültig · kein GO" : "";
}

// "Sweep" statt "Pivot" (anders als tradeTargets.ts: kindLabel) — eine Bestätigung/ein
// Zusatzargument ist per Definition schon geschehen, "Pivot" allein würde das nicht ausdrücken.
const KIND_LABEL: Record<TradeEvidenceKind, string> = { pivot: "Sweep", ob: "OB", fib: "Fib", rsi_divergence: "Div", chart_object: "Objekt" };

export function kindLabel(kind: TradeEvidenceKind): string {
  return KIND_LABEL[kind] ?? kind;
}
export function isOrderBlockEdgeSweep(evidence: Pick<TradeEvidence,'sourceContext'>): boolean {
  return evidence.sourceContext?.role==='orderBlockEdgeSweep';
}
export function evidenceKindLabel(evidence: Pick<TradeEvidence,'kind'|'sourceContext'>): string {
  return isOrderBlockEdgeSweep(evidence)?'OB-Kanten-Sweep':kindLabel(evidence.kind);
}

function evidenceAgeSeconds(evidence: TradeEvidence, nowSec: number): number | null {
  if (evidence.sourceTime == null) return null;
  const reference = evidence.touchedTime ?? nowSec;
  return businessSecondsBetween(evidence.sourceTime, reference);
}

export function evidenceAgeTier(evidence: TradeEvidence, nowSec: number): AgeTier | null {
  const seconds = evidenceAgeSeconds(evidence, nowSec);
  return seconds == null ? null : classifyAge(seconds);
}

// "Sweep 1,33195 · medium (3d) #18" — ohne sourceTime (sollte praktisch nicht vorkommen, ein
// Eintrag wird ja gerade WEIL er schon passiert ist gewählt) nur "Sweep 1,33195 #18". Bei
// kind='fib' zusätzlich die zwei Ankerpreise ("Fib 1,33195 (1,3273–1,3387) · ..."), sonst wäre der
// 0,5-Preis allein später nicht mehr nachvollziehbar (siehe rangeLow/rangeHigh-Kommentar oben).
// #<id> am Ende (Bug-Report Philip 2026-07-31: Chart-Box zeigte "#18", Modal-Zeile für denselben
// Eintrag gar keine Id) matcht 1:1 das Chart-Label (PriceChart.vue:
// refreshTradeConfirmationLinksInternal), damit sich Modal-Zeile und Chart-Box eindeutig zuordnen
// lassen — wie schon bei formatTargetLabel.
export function formatEvidenceLabel(evidence: TradeEvidence, instrument: string, nowSec: number): string {
  const historyHint = historicalEvidenceHint(evidence);
  const precision = pricePrecisionForInstrument(instrument);
  const price = fmtPrice(evidence.price, precision);
  const kind = evidence.chartObject ? chartObjectDisplayLabel(evidence.chartObject) : evidenceKindLabel(evidence);
  // Nur bei kind='pivot' gesetzt — "Sweep Asia-Mid 1,33195 ..." statt des generischen "Sweep
  // 1,33195 ...", das den Session-Kontext eines Levels sonst komplett verschluckt (Bug-Report
  // Philip 2026-08-29).
  const bonusHint = evidence.bonus ? ` ${evidence.bonus}` : "";
  const rangeHint =
    evidence.kind === "fib" && evidence.rangeLow != null && evidence.rangeHigh != null
      ? ` (${fmtPrice(evidence.rangeLow, precision)}–${fmtPrice(evidence.rangeHigh, precision)})`
      : evidence.kind === "rsi_divergence" && evidence.fromPrice != null
        ? ` (${evidence.divergenceType === "bearish" ? "▽" : "△"} ${fmtPrice(evidence.fromPrice, precision)}→${price})`
        : "";
  // Die Invalidierung einer Range läuft durch dieselbe Formatierung, hat aber keine
  // trade_evidence-Id (sie steht auf der dealing_ranges-Zeile) — ohne den Guard stünde
  // "#undefined" in der Zeile. Gleicher Guard wie im Chart-Label (PriceChart.vue:
  // refreshTradeConfirmationLinksInternal), damit beide weiterhin 1:1 zueinander passen.
  const idHint = evidence.id != null ? ` #${evidence.id}` : "";
  const seconds = evidenceAgeSeconds(evidence, nowSec);
  // Registry-Label trägt den Preis schon selbst.
  const priceHint = evidence.chartObject ? "" : ` ${price}`;
  if (seconds == null) return `${kind}${bonusHint}${priceHint}${rangeHint}${idHint}${historyHint}`;
  const tier = classifyAge(seconds);
  const age = formatAge(seconds);
  return `${kind}${bonusHint}${priceHint}${rangeHint} · ${tier}${age ? ` (${age})` : ""}${idHint}${historyHint}`;
}
