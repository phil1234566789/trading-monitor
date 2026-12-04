// Box- und Target-Label liegen nie aufeinander: gezeichnet mit echtem Renderer, Textflächen am rechten Ende verglichen (Box-Label rechtsbündig
// am Box-Ende, Target-Label rechtsbündig am Ende derselben Strecke). Auch bei flacher Box (weiter Zoom).
import { describe, it, expect } from 'vitest';
import { OrderBlockPrimitive } from '../src/orderBlocks.js';
import { LiquidityLinePrimitive } from '../src/liquidity.js';

const candles = [{ time: 0 }, { time: 3600 }, { time: 7200 }];
// Preis 1 = 1 px nach oben; Text wird als [oben, unten] seiner Zeile aufgezeichnet.
function zeichne(primitive, preisPx) {
  const texte = [], ctx = { font: '', textBaseline: 'alphabetic', textAlign: 'left', measureText: t => ({ width: t.length * 6 }) };
  for (const f of ['fillRect', 'strokeRect', 'save', 'restore', 'setLineDash', 'beginPath', 'moveTo', 'lineTo', 'stroke']) ctx[f] = () => {};
  ctx.fillText = (t, x, y) => { const h = Number(/(\d+)px/.exec(ctx.font)[1]); texte.push([t, ctx.textBaseline === 'bottom' ? y - h : y, ctx.textBaseline === 'bottom' ? y : y + h]); };
  const timeScale = () => ({ timeToCoordinate: t => t / 36, options: () => ({ barSpacing: 3 }), width: () => 800 });
  primitive.attached({ chart: { timeScale }, series: { priceToCoordinate: p => preisPx(p) }, requestUpdate() {} });
  primitive.updateAllViews();
  primitive.paneViews()[0].renderer().draw({ useBitmapCoordinateSpace: f => f({ context: ctx, horizontalPixelRatio: 1, verticalPixelRatio: 1, bitmapSize: { width: 800, height: 600 } }) });
  return texte;
}
const box = (hoehe, labelEdge, label) => zeichne(new OrderBlockPrimitive({ top: 100 + hoehe, bottom: 100, startTime: 0, endTime: 9000, touched: true },
  { fillColor: 'x', borderColor: 'x', textColor: 'x', label, forceLabel: true, labelEdge, futureBarSeconds: 3600 }, candles), p => 300 - p);
const target = (preis, labelSide) => zeichne(new LiquidityLinePrimitive({ price: preis, pivotTime: 10800, endTime: 46800 },
  { color: 'x', lineWidth: 2, label: 'Target', forceLabel: true, labelSide, futureBarSeconds: 3600 }, candles), p => 300 - p);
const getrennt = ([, o1, u1], [, o2, u2]) => u1 <= o2 || u2 <= o1;

describe('H4 Analyse: Label-Lage an der POI-Box', () => {
  for (const hoehe of [1, 4, 12, 20, 27, 28, 40, 120]) {
    // Short-POI-Box: Long-Target (Label über der Linie) auf der Vorderkante (unten) oder auf der Hinterkante (oben).
    it(`Short-POI, Höhe ${hoehe} px`, () => {
      const [l] = box(hoehe, 'top', 'Short-POI');
      for (const kante of [100, 100 + hoehe]) expect(getrennt(l, target(kante, 'end-above')[0]), `Kante ${kante}`).toBe(true);
    });
    // Long-POI-Box gespiegelt: Short-Target (Label unter der Linie).
    it(`Long-POI, Höhe ${hoehe} px`, () => {
      const [l] = box(hoehe, 'bottom', 'Long-POI');
      for (const kante of [100, 100 + hoehe]) expect(getrennt(l, target(kante, 'end-below')[0]), `Kante ${kante}`).toBe(true);
    });
  }

  it('ohne labelEdge unverändert: oben innen', () => expect(box(40, undefined, 'x')[0].slice(1)).toEqual([162, 173]));
});
