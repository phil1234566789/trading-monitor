// Struktur 2.0 liest die OB-Kanten aus der einen globalen Erkennung (Philip 02.12.: „Ja, überall“): dieselben Zonen und Kanten wie
// detectOrderBlocks im Chart, auf 4H und 1H, mit Gültigkeitsbeginn statt Vorgriff.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { analyzeChain } from '../src/structure2/structure2.js';
import { zoneZu } from '../src/structure2/zoneEdge.js';
import { detectOrderBlocks, detectOrderBlocksWithEdge } from '../src/orderBlockDetection.js';
import { obMinimum } from '../src/instrumentConfig.js';
import { htfObCandles, markIgnoredCandles } from '../src/sessionOccurrences.js';
import { berlinOffsetMinutes } from '../src/berlinTime.js';

const offset = sec => berlinOffsetMinutes(sec * 1000);
const SESSIONS = [[0, 420, [1, 2, 3, 4, 5]], [630, 780, [1, 2, 3, 4, 5]], [840, 1320, [1, 2, 3, 4, 5]], [1380, 4260, [5]], [1380, 0, [1, 2, 3, 4, 5], true]]
  .map(([fromMinutes, toMinutes, days, ignore = false]) => ({ fromMinutes, toMinutes, days, highLowRelevant: !ignore, ignoreLiquidity: ignore }));
const markiert = rows => htfObCandles(markIgnoredCandles(rows, SESSIONS, offset), SESSIONS, offset);
const fx = name => JSON.parse(fs.readFileSync(new URL(`./fixtures/structure2/${name}.json`, import.meta.url)));
const key = z => `${z.dir}|${z.startTime}`;

for (const [instrument, name, bars] of [['XAUUSD', 'xauusd-2026', ['4h', '1h']], ['GBPUSD', 'gbpusd-2026-4h', ['4h']]]) {
  describe(`${instrument}: Zonen der Kette = Chart-Erkennung`, () => {
    const d = fx(name), m = Object.fromEntries(bars.map(b => [b, markiert(d[b])]));
    const chain = analyzeChain({ instrument, ...m }, { chain: bars.map(b => (b === '4h' ? '4H' : '1H')) });
    for (const bar of bars) {
      const tf = bar === '4h' ? '4H' : '1H';
      it(`${tf}: gleiche Zonen, gleiche Kanten, solange der OB lebt`, () => {
        const chart = new Map(detectOrderBlocks(m[bar], tf, false, obMinimum(instrument, tf)).map(z => [key(z), z]));
        const zonen = chain.zones.filter(z => z.tf === tf), letzte = m[bar].at(-1).time;
        expect(zonen.map(key).sort()).toEqual([...chart.keys()].sort());
        expect(zonen.some(z => z.kante)).toBe(true);
        for (const z of zonen) {
          const c = chart.get(key(z));
          if (!c.invalidated) expect([zoneZu(z, letzte).bottom, zoneZu(z, letzte).top]).toEqual([c.bottom, c.top]);
        }
      });
    }
  });
}

describe('Gültigkeitsbeginn der Kante', () => {
  it('ohne Markierung nur Star-Kanten (sofort), mit Markierung Session-Kanten ab Session-Ende', () => {
    const rows = fx('gbpusd-2026-4h')['4h'], args = ['4H', false, obMinimum('GBPUSD', '4H')];
    const roh = detectOrderBlocksWithEdge(rows, ...args).filter(z => z.edge), mit = detectOrderBlocksWithEdge(markiert(rows), ...args).filter(z => z.edge);
    expect(roh.every(z => z.edge.knownAt === -Infinity)).toBe(true);
    expect(mit.length).toBeGreaterThan(roh.length);
    for (const z of mit.filter(x => x.edge.knownAt !== -Infinity)) {
      const kante = { ...z, kante: z.edge };
      expect([zoneZu(kante, z.edge.knownAt - 1).bottom, zoneZu(kante, z.edge.knownAt - 1).top]).toEqual([z.bottom, z.top]);
      expect(z.dir > 0 ? zoneZu(kante, z.edge.knownAt).bottom : zoneZu(kante, z.edge.knownAt).top).toBe(z.edge.price);
    }
  });

  it('Drehung am POI zeigt die zum Zeitpunkt gültige Kante, GBP 06.11. 07:00: 1,35011–1,35194 statt 1,35060', () => {
    const chain = analyzeChain({ instrument: 'GBPUSD', '4h': markiert(fx('gbpusd-2026-4h')['4h']) }, { chain: ['4H'] });
    const poi = chain.levels['4H'].drehungen.find(x => x.zeit === Date.parse('2026-11-06T07:00+01:00') / 1000).poi;
    expect(poi).toEqual({ art: 'zone', tf: '4H', bottom: expect.closeTo(1.35011, 6), top: expect.closeTo(1.35194, 6) });
  });
});
