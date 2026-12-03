// Unter-Toggles Protected / CHoCH / Trend-Highs/Lows der H4 Analyse: nur die Beschriftung verschwindet, die Linie bleibt.
import { describe, it, expect } from 'vitest';
import { renderH4Analyse } from '../src/h4AnalyseRendering.js';

const kerzen = Array.from({ length: 20 }, (_, i) => ({ time: i * 14400, open: 1, high: 1.1, low: 0.9, close: 1 }));
const pv = (typ, zeit, preis, bis) => ({ typ, zeit, preis, bis });
const start = pv('low', 0, 0.9, 10 * 14400);
const analyse = {
  asOf: 19 * 14400, ls: [], retests: [], targets: [],
  ranges: [{ richtung: 'up', start, ende: pv('high', 5 * 14400, 1.1, 19 * 14400) }],
  protected: [
    { ...start, ursprung: true, choch: true, bis: 10 * 14400 },
    { ...pv('low', 7 * 14400, 0.95, 12 * 14400), choch: false },
    { ...pv('low', 8 * 14400, 0.96, 13 * 14400), choch: true },
  ],
};
const labels = sicht => {
  const out = [];
  renderH4Analyse({ attachPrimitive: p => out.push(p), detachPrimitive() {} }, analyse, { primitives: [] }, kerzen, 0, sicht);
  return out.map(p => p._options.label).sort();
};

describe('H4 Analyse Sicht-Toggles', () => {
  it('ohne sicht alles beschriftet', () => {
    expect(labels()).toEqual(['CHoCH', 'Protected', 'Uptrend.high', 'Uptrend.low · CHoCH']);
  });
  it('Protected aus', () => expect(labels({ protected: false })).toEqual(['', 'CHoCH', 'Uptrend.high', 'Uptrend.low · CHoCH']));
  it('CHoCH aus: auch der Zusatz am Trend-Start fällt weg', () => expect(labels({ choch: false })).toEqual(['', 'Protected', 'Uptrend.high', 'Uptrend.low']));
  it('Trend aus: der CHoCH am Trend-Start bleibt beschriftet', () => expect(labels({ trend: false })).toEqual(['', 'CHoCH', 'CHoCH', 'Protected']));
  it('alles aus: vier Linien ohne Text', () => expect(labels({ protected: false, choch: false, trend: false })).toEqual(['', '', '', '']));
});
