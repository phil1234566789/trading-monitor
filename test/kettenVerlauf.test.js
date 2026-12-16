// Fortgeschriebene Kette (kettenVerlauf) = je Stand neu gebaute Kette (analyzeChain mit stand auf den bis dahin geschlossenen Kerzen,
// ganze Historie). Gold jede M5-Kerze um die M5-Wurzelwechsel 07.05. 23:00 und 12.05. 01:00 Berlin.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { analyzeChain, kettenVerlauf, strukturAnalyse, m5Suchrichtung, tradeSetup3, markIgnoredCandles, htfObCandles } from '../src/chartTechnik/index.ts';
import { replayDaten } from './helpers/replay.js';
import { dobStructure2Features } from '../src/dobStructure2Features.js';

const { asOf: ENDE, instrument, ...roh } = JSON.parse(readFileSync(new URL('./fixtures/top-down-wurzel/xau-2026-05-12.json', import.meta.url), 'utf8'));
const sessions = [], offset = () => 60, IE = ['4H', '1H', 'M5'];
const mark = (bar, rows) => (m => (bar === '5m' ? m : htfObCandles(m, sessions, offset)))(markIgnoredCandles(rows, sessions, offset));
// dobStructure2Features: die Etiketten, die der Lauf je Entry schreibt.
const neu = T => analyzeChain({ instrument, ...Object.fromEntries(Object.entries(replayDaten(roh, T)).map(([b, r]) => [b, mark(b, r)])) },
  { stand: T, internEbenen: IE });

const OHNE = new Set(['candles', 'child', 'levels', 'parent']);
const json = x => JSON.stringify(x, (k, v) => (OHNE.has(k) ? undefined : v));
const bild = (ch, T) => json({
  a: ['4H', '1H', 'M5'].map(tf => strukturAnalyse(ch, { tf, asOf: T })),
  f: dobStructure2Features({ chain: ch, asOf: T, direction: 'long' }), such: m5Suchrichtung(ch, { asOf: T }), w: [ch.levels['1H'].wurzel, ch.levels.M5.wurzel],
  ts3: ['long', 'short'].map(direction => tradeSetup3(ch, { asOf: T, direction, entryPrice: roh['5m'].findLast(c => c.time + 300 <= T).close })) });

const U = s => Date.parse(s) / 1000;
const stände = roh['5m'].map(c => c.time + 300)
  .filter(t => (t > U('2026-05-07T18:00Z') && t <= U('2026-05-08T00:00Z')) || (t > U('2026-05-11T20:00Z') && t <= ENDE));

describe('kettenVerlauf: fortgeschrieben wie neu gebaut', () => {
  const v = kettenVerlauf({ instrument, candles: roh, sessions, offset, internEbenen: IE });
  it('jede M5-Kerze gleich, auch über Wurzelwechsel', () => {
    const wurzeln = new Set(), abw = [];
    for (const T of stände) {
      const ref = neu(T);
      wurzeln.add(ref.levels.M5.wurzel);
      if (bild(v.zu(T), T) !== bild(ref, T)) abw.push(new Date(T * 1000).toISOString());
    }
    expect(abw).toEqual([]);
    expect(wurzeln.size).toBeGreaterThan(1);
  }, 120000);

  it('kein Blick nach vorn, auch rückwärts gefragt: früherer Stand nach dem letzten = Verlauf über die bis T geschnittenen Kerzen', () => {
    const T = stände[Math.floor(stände.length / 2)], w = kettenVerlauf({ instrument, candles: roh, sessions, offset, internEbenen: IE });
    bild(w.zu(ENDE), ENDE);
    const kurz = kettenVerlauf({ instrument, candles: replayDaten(roh, T), sessions, offset, internEbenen: IE });
    expect(bild(w.zu(T), T)).toBe(bild(kurz.zu(T), T));
  });
});
