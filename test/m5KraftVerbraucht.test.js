// Spezifikation „verbrauchte Kraft“ (trading 03-htf-bias.md, M5: wahrscheinlich ist die Seite mit mehr LS): Schließt nach dem Sweep eine M5-Kerze
// jenseits des Swing-Extrems, das beim Sweep in LS-Richtung schon stand, zählt der LS nicht mehr. Philip zu EUR 02.11. 15:10 und den vier Tiefs vom
// 28.10.: „diese LS haben dafür gesorgt, dass der swing.high 30.10. 02:15 nach oben weiter bullisch fortgeführt wird. also ist die Kraft schon
// verbraucht“. Nie aufweichen. GBP 01.09. (Docht, Extrem nach dem Sweep, gespiegelt) steht in m5KraftLsJeSeite.test.js.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { analyzeChain, lsVerbraucht, strukturAnalyse } from '../src/chartTechnik/index.ts';
import { strukturKette } from '../src/strukturKette.js';
import { replayDaten } from './helpers/replay.js';

const lies = n => JSON.parse(fs.readFileSync(new URL(`./fixtures/structure2/${n}.json`, import.meta.url)));
const zeit = s => Date.parse(`2026-${s}:00+01:00`) / 1000;
const targets = a => Object.fromEntries(a.targets.filter(t => t.art === 'target').map(t => [t.seite, t.wahrscheinlichkeit]));

describe('Philips Stände', () => {
  const eur = lies('eurusd-2026-11-02');
  for (const s of ['15:00', '15:10', '15:35']) it(`EUR 02.11. ${s}: vier LS Long vom 28.10. und einer vom 29.10. gezeigt, alle verbraucht, Gleichstand`, () => {
    const asOf = zeit(`11-02T${s}`), a = strukturAnalyse(analyzeChain(replayDaten(eur, asOf)), { tf: 'M5', asOf });
    // Der fünfte (1,11415) wurde nur überschlossen, sein Sweep-Extrem 1,11361 hält: er lebt, zählt aber ebenso wenig.
    expect(a.ls.map(l => [l.typ, l.zeit, l.verbraucht])).toEqual(['10-28T08:50', '10-28T09:50', '10-28T12:00', '10-28T19:30', '10-29T15:35'].map(t => ['low', zeit(t), true]));
    expect(targets(a)).toEqual({ long: 'neutral', short: 'neutral' });
  });

  const xau = lies('xauusd-2026-11-17');
  const sessions = xau.sessions.map(r => ({ fromMinutes: r.from_minutes, toMinutes: r.to_minutes, days: r.days, highLowRelevant: r.high_low_relevant, ignoreLiquidity: r.ignore_liquidity ?? false }));
  for (const [s, offen] of [['13:15', ['11-16T03:40']], ['13:20', ['11-16T03:40', '11-17T10:45']], ['14:30', ['11-16T03:40', '11-17T10:45']]]) {
    it(`Gold 17.11. ${s}: unverbraucht sind ${offen.join(' und ')}, Short wahrscheinlich`, () => {
      const asOf = zeit(`11-17T${s}`), a = strukturAnalyse(strukturKette({ symbol: 'XAUUSD', sessions, candles: replayDaten(xau, asOf) }).zu(asOf), { tf: 'M5', asOf });
      expect(a.ls.filter(l => !l.verbraucht).map(l => [l.typ, l.zeit])).toEqual(offen.map(t => ['high', zeit(t)]));
      expect(targets(a)).toEqual({ short: 'wahrscheinlich', long: 'unwahrscheinlich' });
    });
  }
});

// Gebaute M5-Ebene: Uptrend ab Kerze 0, swing.high 110 (Kerze 2, bekannt ab 4), Sweep des Tiefs 100 an Kerze 6.
for (const d of [1, -1]) describe(`lsVerbraucht, LS ${d > 0 ? 'Long' : 'Short (gespiegelt)'}`, () => {
  const p = x => (d > 0 ? x : 200 - x), hoch = d > 0 ? 'high' : 'low', tief = d > 0 ? 'low' : 'high';
  const kerze = (i, l, h, c) => ({ time: i * 300, open: p(c), high: Math.max(p(l), p(h)), low: Math.min(p(l), p(h)), close: p(c) });
  const basis = [[99, 101, 100], [100, 106, 105], [104, 110, 108], [103, 108, 104], [101, 105, 102], [101, 104, 102], [98, 103, 102]];
  const ls = { typ: tief, zeit: 300, preis: p(100), sweepZeit: 1800 };
  const pivot = (typ, i, preis, knownAt) => ({ typ, zeit: i * 300, preis: p(preis), knownAt });
  const verbraucht = (danach, { richtung = d > 0 ? 'up' : 'down', pivots = [] } = {}) => {
    const candles = [...basis, ...danach].map((k, i) => kerze(i, ...k));
    return lsVerbraucht({ sec: 300, candles, segments: [{ richtung, von: 0, trendVon: 0, knownAt: 0 }], pivots: [pivot(hoch, 2, 110, 1200), ...pivots] }, ls, candles.length * 300);
  };

  it('Schluss jenseits des Extrems verbraucht, auch wenn der Kurs danach zurückkommt', () => {
    expect(verbraucht([[102, 112, 111]])).toBe(true);
    expect(verbraucht([[102, 112, 111], [104, 111, 105]])).toBe(true);
  });
  it('Docht jenseits des Extrems verbraucht nicht, Schluss genau darauf auch nicht', () => {
    expect(verbraucht([[102, 112, 109]])).toBe(false);
    expect(verbraucht([[102, 112, 110]])).toBe(false);
  });
  it('ein erst nach dem Sweep bekanntes Extrem zählt nicht: weder als tieferes Ziel danach noch als höheres davor', () => {
    expect(verbraucht([[102, 107, 106], [103, 106, 104], [104, 109, 108]], { pivots: [pivot(hoch, 7, 107, 2700)] })).toBe(false);
    expect(verbraucht([[102, 112, 111]], { pivots: [pivot(hoch, 5, 115, 2100)] })).toBe(true);
  });
  it('ohne Range in LS-Richtung beim Sweep gibt es nichts zu überschreiten', () => {
    expect(verbraucht([[102, 130, 129]], { richtung: d > 0 ? 'down' : 'up' })).toBe(false);
  });
});
