// ZigZag der H4 Analyse: je Trend-Range (analyse.ranges) eine Linie Start → Extrem, darauf Fib 0,5 und 0,382 als Strich.
// Retracement vom Extrem aus gemessen; der Strich sitzt auf der Linie an der Stelle seines Preises.
import { RangeLinePrimitive, FibTickPrimitive } from "./marketStructureRendering";
import { chartPivots } from "./chartTechnik/index.ts";
import { cssColor } from "./chartColors.js";
import { lineWidth } from "./chartLineWidths.js";

export const ZIGZAG_FIBS = [0.5, 0.382];

// Linien mit Fib-Preisen; Zeiten auf die Chartkerze des Extrems (wie die 4H-Pivots).
export function h4ZigzagLinien(ranges, { candles = [], sec = 14400 } = {}) {
  return ranges.filter(r => r.ende).map(({ richtung, start, ende }) => {
    const [a, b] = chartPivots({ sec, pivots: [ende, start].map(p => ({ typ: p.typ, preis: p.preis, zeit: p.zeit, knownAt: -Infinity })) }, { candles })
      .map(p => ({ price: p.price, pivotTime: p.structureStartTime }));
    return { richtung, extrem: a, start: b, fibs: ZIGZAG_FIBS.map(f => ({ f, price: a.price + f * (b.price - a.price) })) };
  });
}

// sec: Kerzenlänge der Ebene (4H oder 1H). intern: intern-zickzack (internRanges) gestrichelt und ohne Fib, damit sie neben der
// swing-zickzack lesbar bleibt.
export function renderH4Zigzag(series, ranges, primitives, candles, sec = 14400, { intern = false } = {}) {
  for (const p of primitives) series.detachPrimitive(p);
  primitives.length = 0;
  if (!ranges || !candles.length) return;
  const fib = { color: cssColor("rangeFib"), lineWidth: lineWidth("rangeFib") };
  for (const l of h4ZigzagLinien(ranges, { candles, sec })) {
    const linie = new RangeLinePrimitive([l.start, l.extrem], { color: cssColor(l.richtung === "up" ? "structurePhaseUp" : "structurePhaseDown"), lineWidth: 1, dashed: intern });
    // at = Anteil vom Extrem aus, damit der Strich auf der Linie liegt.
    const striche = intern ? [] : l.fibs.map(({ f, price }) => new FibTickPrimitive({ a: l.extrem, b: l.start, price }, { ...fib, at: f }));
    for (const p of [linie, ...striche]) { series.attachPrimitive(p); primitives.push(p); }
  }
}
