// Zeichnung „H4 Analyse“ (src/structure2/h4Analyse.js): retestete 4H-/1H-OBs als Box bis zum Retest,
// gesweepte Pivots als LS-Strecke vom Pivot bis zur Sweep-Kerze, die zwei Ziele als Preislinien. Ersetzt bei jedem Aufruf die vorige Zeichnung.
import { LineStyle } from "lightweight-charts";
import { OrderBlockPrimitive } from "./orderBlocks.js";
import { LiquidityLinePrimitive } from "./liquidity.js";
import { cssColor, cssColorScaled } from "./chartColors.js";
import { TRADE_SETUP_OB_FILL_RATIO, TRADE_SETUP_OB_BORDER_RATIO } from "./priceChartConstants.js";

export function renderH4Analyse(series, analyse, state, candles) {
  for (const p of state.primitives) series.detachPrimitive(p);
  for (const l of state.lines) series.removePriceLine(l);
  state.primitives = [];
  state.lines = [];
  if (!analyse || !candles.length) return;
  for (const [ob, label] of [[analyse.ob4H, "4H-OB Retest"], [analyse.ob1H, "1H-OB Retest"]]) {
    if (!ob) continue;
    const primitive = new OrderBlockPrimitive(
      { top: ob.top, bottom: ob.bottom, startTime: ob.startTime, endTime: ob.retestZeit, touched: true },
      { fillColor: cssColorScaled("h4AnalyseOb", TRADE_SETUP_OB_FILL_RATIO), borderColor: cssColorScaled("h4AnalyseOb", TRADE_SETUP_OB_BORDER_RATIO),
        borderWidth: 1, textColor: "rgba(255, 255, 255, 0.9)", label },
      candles,
    );
    series.attachPrimitive(primitive);
    state.primitives.push(primitive);
  }
  const line = (price, color, title) => state.lines.push(series.createPriceLine({
    price, color, lineWidth: 1, lineStyle: LineStyle.Dashed, axisLabelVisible: true, title }));
  for (const p of analyse.sweep?.pivots ?? []) {
    const ls = new LiquidityLinePrimitive({ price: p.preis, pivotTime: p.zeit, endTime: analyse.sweep.zeit },
      { color: cssColor("h4AnalyseSweep"), lineWidth: 1, dashed: true, label: "4H-LS", forceLabel: true,
        labelSide: p.typ === "high" ? "end-above" : "end-below" }, candles);
    series.attachPrimitive(ls);
    state.primitives.push(ls);
  }
  analyse.ziele.forEach((p, i) => line(p.preis, cssColor("h4AnalyseZiel"), `H4-Ziel ${i + 1}`));
}
