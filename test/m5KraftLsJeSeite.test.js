// Spezifikation „M5: wahrscheinlich ist die Seite mit mehr LS“ (trading 03-htf-bias.md): Jeder LS, den die M5-Analyse zeigt, zählt für seine
// Seite, auch aus einem früheren Schenkel und gegen den M5-Trend. Gleich viele = neutral. Nie aufweichen.
// Kerzen: GBPUSD bis 01.09.2026 (Fixture des Mustertrades GBP-Short 17:37). Zeiten Berlin (MESZ).
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { poiStand, strukturAnalyse } from '../src/chartTechnik/index.ts';
import { strukturKette } from '../src/strukturKette.js';
import { dobStructure2Features } from '../src/dobStructure2Features.js';

const fix = JSON.parse(fs.readFileSync(new URL('./fixtures/structure2/gbpusd-2026-09-01-lq.json', import.meta.url)));
const B = hhmm => Date.parse(`2026-09-01T${hhmm}:00+02:00`) / 1000;
const sp = p => +(2.7 - p).toFixed(5);
const gespiegelt = c => ({ time: c.time, open: sp(c.open), high: sp(c.low), low: sp(c.high), close: sp(c.close) });

for (const spiegel of [false, true]) {
  describe(`GBP 01.09., ${spiegel ? 'Kurse gespiegelt' : 'Original'}`, () => {
    const seite = s => (spiegel ? { long: 'short', short: 'long' }[s] : s), preis = p => expect.closeTo(spiegel ? sp(p) : p, 6);
    const k = strukturKette({ symbol: 'GBPUSD', sessions: fix.sessions,
      candles: Object.fromEntries(['5m', '15m', '1h', '4h'].map(b => [b, spiegel ? fix[b].map(gespiegelt) : fix[b]])) });
    const stand = t => {
      const chain = k.zu(B(t)), a = strukturAnalyse(chain, { tf: 'M5', asOf: B(t) }), m5 = dobStructure2Features({ chain, asOf: B(t), direction: 'short' }).str2_m5;
      const ls = { long: a.ls.filter(l => l.typ === 'low').length, short: a.ls.filter(l => l.typ === 'high').length };
      expect({ long: m5.ls_long, short: m5.ls_short }).toEqual(ls);
      return { trend: a.trend, long: ls[seite('long')], short: ls[seite('short')],
        targets: Object.fromEntries(a.targets.filter(x => x.art === 'target').map(x => [seite(x.seite), [x.preis, x.wahrscheinlichkeit]])) };
    };

    // Gespiegelt nur die Seite mit mehr LS, nicht die Anzahl: zwei gleich hohe Pivots (28.08. 12:45 und 13:00) ergeben als Hochs einen LS, als Tiefs zwei.
    const anzahl = n => (spiegel ? expect.any(Number) : n);
    it('16:20, M5 im Original aufwärts: 1 LS Long (Tief 10:10, früherer Schenkel) gegen 5 LS Short (28.08.): Short wahrscheinlich', () => {
      expect(stand('16:20')).toEqual({ trend: spiegel ? 'down' : 'up', long: 1, short: anzahl(5),
        targets: { long: [preis(1.35782), 'unwahrscheinlich'], short: [preis(1.35357), 'wahrscheinlich'] } });
    });
    it('17:40, M5 im Original abwärts: 0 LS Long gegen 7 LS Short (dazu 03:45 und 07:45): Short wahrscheinlich', () => {
      expect(stand('17:40')).toEqual({ trend: spiegel ? 'up' : 'down', long: 0, short: anzahl(7),
        targets: { long: [preis(1.35362), 'unwahrscheinlich'], short: [preis(1.35243), 'wahrscheinlich'] } });
    });
  });
}

describe('Zählung je Seite', () => {
  const candles = [0, 1, 2].map(i => ({ time: i * 300, open: 1, high: 1.1, low: 0.9, close: 1 }));
  const kraft = (trend, long, short, gesperrt = false) => poiStand({ candles, sec: 300, zonen: [], ls: [], pip: 1e-4, trendAt: () => trend, kontext: () => ({}),
    zaehlen: [...Array(long).fill({ typ: 'low' }), ...Array(short).fill({ typ: 'high' })], gegenGesperrt: () => gesperrt }).kraft;

  for (const [trend, mit] of [['up', 'long'], ['down', 'short']]) {
    const wider = mit === 'long' ? 'short' : 'long', je = (m, w, gesperrt) => (mit === 'long' ? kraft(trend, m, w, gesperrt) : kraft(trend, w, m, gesperrt));
    it(`Trend ${trend}: mehr LS gewinnt, auch gegen den Trend; gleich viele oder keine = neutral`, () => {
      expect([je(2, 1), je(1, 2), je(0, 1), je(1, 1), je(0, 0)]).toEqual([mit, wider, wider, null, null]);
    });
    it(`Trend ${trend}, Sperre (4H, 1H, M5 gleich): mit lebendem LS in Trendrichtung ist das Gegen-Target nie wahrscheinlich; ohne ihn greift sie nicht`, () => {
      expect([je(1, 2, true), je(2, 1, true), je(0, 1, true)]).toEqual([null, mit, wider]);
    });
  }
});
