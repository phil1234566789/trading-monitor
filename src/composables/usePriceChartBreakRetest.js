import { createSeriesMarkers } from "lightweight-charts";
import { LiquidityLinePrimitive } from "../liquidity.js";
import { cssColor } from "../chartColors.js";
import { breakRetests, breakRetestLinie } from "../chartTechnik/index.ts";

const STATUS = { wartet: "B&R wartet", haelt: "B&R hält", target: "B&R Target erreicht", nicht_gehalten: "B&R nicht gehalten" };

// Indikator „Break & Retest“ (Indikatoren-Menü): Level-Linie bis zur Entscheidung, Break-/Retest-/Engulfing-Marker, Target solange offen.
// Erkennung und Status kommen ganz aus der Lib (breakRetests); hier wird nur gezeichnet.
export function usePriceChartBreakRetest() {
  let primitives = [], series = null, markers = null;
  function clear() {
    primitives.forEach((p) => series?.detachPrimitive(p));
    primitives = [];
    markers?.setMarkers([]);
  }
  // anzeige: Sub-Toggles (fehlender Schlüssel = an); nichtGehalten aus blendet solche B&R ganz aus, die übrigen nur ihren Marker.
  function render(target, { candles, barSeconds, instrument, show, anzeige = {} }) {
    if (series !== target) { clear(); markers?.detach(); markers = null; series = target; }
    clear();
    if (!show || !target || !candles?.length || !barSeconds) return;
    markers ??= createSeriesMarkers(target, []);
    const letzte = candles.at(-1).time, list = [];
    const linie = (p, bis, color, label, dashed) => {
      const l = new LiquidityLinePrimitive({ price: p.preis, pivotTime: p.zeit, endTime: bis },
        { color, lineWidth: 1, dashed, label, forceLabel: true, labelSide: p.typ === "high" ? "end-above" : "end-below" }, candles);
      target.attachPrimitive(l);
      primitives.push(l);
    };
    const an = (k) => anzeige[k] !== false;
    for (const b of breakRetests(candles, { sec: barSeconds, instrument })) {
      if (b.status === "nicht_gehalten" && !an("nichtGehalten")) continue;
      const short = b.richtung === "short", color = cssColor(short ? "h4AnalyseShort" : "h4AnalyseLong");
      // Start wie im Lib-Fallbild (breakRetestLinie: Pivot → Retest); die Linie läuft weiter bis zur Entscheidung, Retest-Marker am Linienpunkt.
      const l = breakRetestLinie(b);
      linie({ preis: l.preis, zeit: l.von, typ: b.level.typ }, b.ende ?? letzte, color, STATUS[b.status], false);
      if (b.ende == null) linie({ ...b.target, typ: b.level.typ, zeit: b.retest.zeit }, letzte, color, "B&R-Target", true);
      if (an("break")) list.push({ time: b.break.zeit, position: short ? "aboveBar" : "belowBar", shape: short ? "arrowDown" : "arrowUp", color, text: "Break" });
      if (an("retest")) list.push({ time: b.retest.zeit, position: short ? "aboveBar" : "belowBar", shape: "circle", color, text: "Retest" });
      if (b.engulfing && an("engulfing")) list.push({ time: b.engulfing.zeit, position: short ? "aboveBar" : "belowBar", shape: "square", color, text: "Engulfing" });
    }
    markers.setMarkers(list.sort((a, b) => a.time - b.time));
  }
  return { render, clear };
}
