// H4 Analyse, Unter-Toggle ZigZag: je Trend-Range eine Linie Start → Extrem, Fib 0,5/0,382 vom Extrem aus (GBP 4H, Zeiten Berlin, MEZ).
// Replay T zeigt nur bis T geschlossene Kerzen (helpers/replay.js); Fälle aus dem Replay, der die Kerze T schon zeigte, stehen bei T + 4h.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { analyzeChain, h4Analyse, htfObCandles, markIgnoredCandles } from '../src/chartTechnik/index.ts';
import { h4ZigzagLinien } from '../src/h4AnalyseZigzag.js';
import { FibTickPrimitive } from '../src/marketStructureRendering';
import { berlinOffsetMinutes } from '../src/berlinTime.js';
import { replayKerzen } from './helpers/replay.js';

const g = JSON.parse(fs.readFileSync(new URL('./fixtures/structure2/gbpusd-2026-4h.json', import.meta.url)))['4h'];
const B = s => Date.parse(`${s}+01:00`) / 1000;
const SESSIONS = [[0, 420, [1, 2, 3, 4, 5]], [630, 780, [1, 2, 3, 4, 5]], [840, 1320, [1, 2, 3, 4, 5]], [1380, 4260, [5]]]
  .map(([fromMinutes, toMinutes, days]) => ({ fromMinutes, toMinutes, days, highLowRelevant: true, ignoreLiquidity: false }));
const offset = sec => berlinOffsetMinutes(sec * 1000);
const markiert = rows => htfObCandles(markIgnoredCandles(rows, SESSIONS, offset), SESSIONS, offset);
const nahe = x => expect.closeTo(x, 6);

describe('H4 Analyse: ZigZag', () => {
  it('Replay 10.02. 23:00: drei Trend-Linien, Fib vom Extrem aus', () => {
    const asOf = B('2026-02-10T23:00'), rows = replayKerzen(g, asOf, '4h');
    const a = h4Analyse(analyzeChain({ instrument: 'GBPUSD', '4h': markiert(rows) }, { chain: ['4H'] }), { asOf });
    const l = h4ZigzagLinien(a.ranges, { candles: rows });
    expect(l.map(x => [x.richtung, x.start.pivotTime, x.extrem.pivotTime])).toEqual([
      ['down', B('2026-01-06T07:00'), B('2026-01-18T19:00')],
      ['up', B('2026-01-18T19:00'), B('2026-01-27T19:00')],
      ['down', B('2026-01-27T19:00'), B('2026-02-05T23:00')],
    ]);
    expect(l[2].fibs).toEqual([{ f: 0.5, price: nahe(1.368825) }, { f: 0.382, price: nahe(1.35081 + 0.382 * (1.38684 - 1.35081)) }]);
  });

  it('Fib-Strich sitzt bei at auf der Linie, ohne at in der Mitte', () => {
    const x = opt => {
      const p = new FibTickPrimitive({ a: { price: 1, pivotTime: 100 }, b: { price: 2, pivotTime: 200 }, price: 1.382 }, { color: 'red', ...opt });
      p.attached({ chart: { timeScale: () => ({ timeToCoordinate: t => t }) }, series: { priceToCoordinate: v => v }, requestUpdate() {} });
      p.updateAllViews();
      return p.paneViews()[0]._point.x;
    };
    expect([x({ at: 0.382 }), x({})]).toEqual([nahe(138.2), 150]);
  });
});
