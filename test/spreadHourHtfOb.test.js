// Spread Hour (23:00–00:00, Liquidität ignorieren) darf nur Kerzen ausblenden, die ganz darin liegen:
// XAU 4H 29.01. 23:00 (bis 03:00) ist C1 der FVG des bärischen 4H-OB 30.01. 03:00 (5.278,86–5.312,30).
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { markIgnoredCandles, htfObCandles } from '../src/sessionOccurrences.js';
import { detectOrderBlocks } from '../src/orderBlockDetection.js';
import { obMinimum } from '../src/instrumentConfig.js';
import { berlinOffsetMinutes } from '../src/berlinTime.js';

const d = JSON.parse(fs.readFileSync(new URL('./fixtures/structure2/xauusd-2026.json', import.meta.url)));
const B = s => Date.parse(s) / 1000;
const off = sec => berlinOffsetMinutes(sec * 1000);
const SESSIONS = [
  { label: 'Spread Hour', fromMinutes: 1380, toMinutes: 0, days: [1, 2, 3, 4, 5], ignoreLiquidity: true, highLowRelevant: true },
  { label: 'Asia', fromMinutes: 0, toMinutes: 420, days: [1, 2, 3, 4, 5], ignoreLiquidity: false, highLowRelevant: true },
];

describe('Spread Hour und HTF-Kerzen', () => {
  it('4H-Kerze ab 23:00 bleibt, der 4H-OB 30.01. 03:00 wird erkannt', () => {
    const candles = d['4h'].filter(c => c.time <= B('2026-02-05T23:00+01:00'));
    const marked = markIgnoredCandles(candles, SESSIONS, off);
    expect(marked.find(c => c.time === B('2026-01-29T23:00+01:00')).ignored).toBeUndefined();
    const zones = detectOrderBlocks(htfObCandles(marked, SESSIONS, off), '4H', false, obMinimum('XAUUSD', '4H'));
    expect(zones.some(z => z.startTime === B('2026-01-30T03:00+01:00') && z.dir === -1)).toBe(true);
  });

  it('1H-Kerze 23:00 liegt ganz in der Spread Hour und bleibt ignoriert', () => {
    const candles = ['2026-01-28T22:00', '2026-01-28T23:00', '2026-01-29T00:00']
      .map(t => ({ time: B(`${t}+01:00`), open: 1, high: 2, low: 0, close: 1 }));
    const marked = markIgnoredCandles(candles, SESSIONS, off);
    expect(marked.map(c => c.ignored === true)).toEqual([false, true, false]);
  });
});
