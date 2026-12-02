// Zeichnung „H4 Analyse“ (src/structure2/h4Analyse.js): retestete 4H-/1H-OBs als Box bis zum Retest,
// jeder gültige 4H-LS als Strecke vom Pivot bis zur Sweep-Kerze, die zwei (ungetroffenen) Ziele vom Pivot bis jetzt, jedes Protected Pivot bis es nachrückt („Protected“) oder bricht („CHoCH“). Targets und POIs rechts der letzten Kerze. Ersetzt bei jedem Aufruf die vorige Zeichnung.
import { OrderBlockPrimitive } from "./orderBlocks.js";
import { LiquidityLinePrimitive } from "./liquidity.js";
import { cssColor, cssColorScaled } from "./chartColors.js";
import { TRADE_SETUP_OB_FILL_RATIO, TRADE_SETUP_OB_BORDER_RATIO } from "./priceChartConstants.js";

// Länge der Target-/POI-Strecke in Chart-Kerzen, beginnend eine Kerze rechts der letzten.
const TARGET_BARS = 10;

export function renderH4Analyse(series, analyse, state, candles, barSeconds) {
  for (const p of state.primitives) series.detachPrimitive(p);
  state.primitives = [];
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
  const strecke = (p, bis, color, label, options = {}) => {
    const ls = new LiquidityLinePrimitive({ price: p.preis, pivotTime: p.zeit, endTime: bis },
      { color, lineWidth: 1, dashed: true, label, forceLabel: true, labelSide: p.typ === "high" ? "end-above" : "end-below", ...options }, candles);
    series.attachPrimitive(ls);
    state.primitives.push(ls);
  };
  for (const p of analyse.ls) strecke(p, p.sweepZeit, cssColor("h4AnalyseSweep"), "4H-LS");
  // Start und Extrem je Trend; ein Protected auf dem Trend-Start steckt schon in der Range, sein Bruch steht an deren Label.
  for (const t of analyse.ranges ?? []) {
    const name = t.richtung === "up" ? "Uptrend" : "Downtrend";
    const bruch = (analyse.protected ?? []).find(p => p.ursprung && p.choch && p.typ === t.start.typ && p.zeit === t.start.zeit);
    strecke(t.start, bruch?.bis ?? t.start.bis, cssColor("h4AnalyseChoch"), `${name}.${t.start.typ}${bruch ? " · CHoCH" : ""}`);
    if (t.ende) strecke(t.ende, t.ende.bis, cssColor("h4AnalyseChoch"), `${name}.${t.ende.typ}`);
  }
  for (const p of analyse.protected ?? []) if (!p.ursprung) strecke(p, p.bis, cssColor("h4AnalyseChoch"), p.choch ? "CHoCH" : "Protected");
  // Long oben, Short unten beschriftet: Target und POI sind die zwei Kanten desselben OB, die Labels lägen sonst aufeinander.
  const letzte = candles.at(-1).time;
  for (const t of barSeconds ? analyse.targets : []) {
    const lang = t.seite === "long";
    strecke({ typ: lang ? "high" : "low", zeit: letzte + barSeconds, preis: t.preis }, letzte + (1 + TARGET_BARS) * barSeconds,
      cssColor(lang ? "h4AnalyseLong" : "h4AnalyseShort"), `${lang ? "Long" : "Short"}-${t.art === "poi" ? "POI" : "Target"}`,
      { dashed: false, lineWidth: 2, futureBarSeconds: barSeconds });
  }
  analyse.ziele.forEach((p, i) => strecke(p, candles.at(-1).time, cssColor("h4AnalyseZiel"), `H4-Ziel ${i + 1}`));
}
