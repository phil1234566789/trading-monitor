// Spezifikation „H4 Analyse: LS aus früheren Schenkeln, Major Inducement“ an GBP 4H. Nie aufweichen.
// Ein ungeholtes Pivot aus einem früheren Schenkel bleibt LS-Kandidat, auch wenn der laufende Schenkel gegenläuft; Regel des
// Schenkels: vor dessen Extrem. Ab 5 Handelstagen Alter heißt der LS „4H Major Inducement“ (trading/liquidität.md).
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { analyzeChain, h4Analyse } from '../src/chartTechnik/index.ts';
import { renderH4Analyse } from '../src/h4AnalyseRendering.js';
import { replayKerzen } from './helpers/replay.js';

const g = JSON.parse(fs.readFileSync(new URL('./fixtures/structure2/gbpusd-2026-4h.json', import.meta.url)))['4h'];
const gespiegelt = g.map(c => ({ time: c.time, open: 2 - c.open, high: 2 - c.low, low: 2 - c.high, close: 2 - c.close }));
const berlin = (s, off) => Date.parse(`${s}${off}`) / 1000;
// Replay 05.11. 19:00 (MEZ). Replay T zeigt nur bis T geschlossene Kerzen (helpers/replay.js); Fälle aus dem Replay, der die Kerze T schon zeigte, stehen bei T + 4h.
const ASOF = berlin('2026-11-05T19:00', '+01:00');
const PIVOT = berlin('2026-09-16T07:00', '+02:00'), SWEEP = berlin('2026-11-04T11:00', '+01:00');

for (const [seite, rows, typ, preis] of [['Short', g, 'high', 1.3498], ['Long (gespiegelt)', gespiegelt, 'low', 2 - 1.3498]]) {
  describe(`H4 Analyse GBP 05.11. · ${seite}`, () => {
    const a = h4Analyse(analyzeChain({ instrument: 'GBPUSD', '4h': replayKerzen(rows, ASOF, '4h') }, { chain: ['4H'] }), { asOf: ASOF });

    it('Protected 16.09. 07:00 aus dem Schenkel ab 21.08., gesweept am 04.11. 11:00 gegen den laufenden Trend, ist ein Major Inducement', () => {
      expect(a.trend).toBe(typ === 'high' ? 'up' : 'down');
      const ls = a.ls.find(l => l.zeit === PIVOT);
      expect(ls).toMatchObject({ typ, sweepZeit: SWEEP, frueherSchenkel: true });
      expect(ls.preis).toBeCloseTo(preis, 6);
    });

    it('gezeichnet als „4H Major Inducement“ vom Pivot bis zur Sweep-Kerze', () => {
      const out = [];
      renderH4Analyse({ attachPrimitive: p => out.push(p), detachPrimitive() {} }, a, { primitives: [] }, replayKerzen(rows, ASOF, '4h'), 14400);
      const linie = out.find(p => p._level?.pivotTime === PIVOT && p._options.label === '4H Major Inducement');
      expect(linie?._level.endTime).toBe(SWEEP);
    });
  });
}

// Replay 24.07. 11:00 (MESZ): das Low 08.07. 11:00 (1,33218) wird am 23.07. 15:00 unterlaufen, danach schließt der Kurs darunter. Das Level hält
// nicht, nur angelaufen: kein LS, kein Major Inducement. Gleich im laufenden Schenkel: Low 15.07. 11:00. Das High 13.05. 07:00 (gesweept 15.07. 19:00, danach Umkehr) bleibt.
describe('H4 Analyse GBP Replay 24.07. 11:00 · angelaufen statt gesweept', () => {
  const asOf = berlin('2026-07-24T11:00', '+02:00');
  const a = h4Analyse(analyzeChain({ instrument: 'GBPUSD', '4h': replayKerzen(g, asOf, '4h') }, { chain: ['4H'] }), { asOf });
  it('kein LS am Low 08.07. 11:00 und am Low 15.07. 11:00 (unterlaufen 21.07. 15:00, danach Schlüsse darunter), LS am High 13.05. 07:00', () => {
    for (const t of ['2026-07-08T11:00', '2026-07-15T11:00']) expect(a.ls.some(l => l.zeit === berlin(t, '+02:00'))).toBe(false);
    expect(a.ls.find(l => l.zeit === berlin('2026-05-13T07:00', '+02:00'))).toMatchObject({ typ: 'high', sweepZeit: berlin('2026-07-15T19:00', '+02:00') });
  });
});
