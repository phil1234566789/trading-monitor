// DOB als Ereignis der fortgeschriebenen M5-Analyse (kettenVerlauf mit M1): dob(asOf) ist die DOB-Erkennung am M5-Schluss asOf auf dem
// Live-Fenster, genau wie das frühere Raster des Füllskripts; dobEreignisse(bis) nennt jedes DOB mit dem M5-Schluss, an dem es zuerst da war.
// Kerzen: XAUUSD-Tag 14.12.2026 (Musterbeispiel LQ-Sweep + DOB, DOB entsteht 14:33).
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { kettenVerlauf, markIgnoredCandles, detectDoubleOrderBlocks, dobLiveWindowInput, dobGridInputAt } from '../src/chartTechnik/index.ts';
import { berlinOffsetMinutes } from '../src/berlinTime.js';

const htf = JSON.parse(fs.readFileSync(new URL('./fixtures/structure2/xauusd-2026-12-14-lq.json', import.meta.url)));
const fix = JSON.parse(fs.readFileSync(new URL('./fixtures/structure2/xauusd-2026-lq-dob-first.json', import.meta.url)));
const offset = sec => berlinOffsetMinutes(sec * 1000);
const candles = { ...fix.tage['2026-12-14'], '1h': htf['1h'], '4h': htf['4h'] };
const mark = rows => markIgnoredCandles(rows, fix.sessions, offset);
const grid = { symbol: 'XAUUSD', m5Marked: mark(candles['5m']), m1Marked: mark(candles['1m']) };
const schluesse = grid.m5Marked.map(c => c.time + 300).filter(at => at <= grid.m1Marked.at(-1).time + 60);
const raster = at => {
  const live = dobLiveWindowInput(dobGridInputAt(grid, at, 2 * 86400)), res = detectDoubleOrderBlocks({ ...live, options: { engulfingRoute: true } });
  return { ...res, pairs: res.pairs.filter(p => p.recognizedAt >= live.liveFrom) };
};
const B = hhmm => Date.parse(`2026-12-14T${hhmm}:00+01:00`) / 1000;

describe('DOB als Ereignis der M5-Analyse (kettenVerlauf)', () => {
  const v = kettenVerlauf({ instrument: 'XAUUSD', candles, sessions: fix.sessions, offset });

  it('dob(asOf) ist an jedem M5-Schluss die Erkennung des Rasters (Live-Fenster, Route d, nur Paare der laufenden Session)', () => {
    for (const at of schluesse) expect(v.dob(at)).toEqual(raster(at));
  });

  it('dobEreignisse: jedes DOB einmal, mit dem ersten M5-Schluss, an dem es im Live-Fenster auftaucht', () => {
    const erwartet = new Map();
    for (const at of schluesse) {
      for (const p of raster(at).pairs) if (!erwartet.has(`${p.id}:${p.firstRetest.candleTime}`)) erwartet.set(`${p.id}:${p.firstRetest.candleTime}`, at);
    }
    const ereignisse = v.dobEreignisse(schluesse.at(-1));
    expect(new Map(ereignisse.map(e => [`${e.pair.id}:${e.pair.firstRetest.candleTime}`, e.erkanntBei]))).toEqual(erwartet);
    expect(ereignisse.some(e => e.pair.direction === 'short' && e.erkanntBei === B('14:35'))).toBe(true);
  });

  it('kein Blick in die Zukunft: nichts mit recognizedAt nach dem Stand', () => {
    const at = B('14:35');
    expect(v.dob(at).pairs.every(p => p.recognizedAt <= at)).toBe(true);
    expect(v.dobEreignisse(at).every(e => e.erkanntBei <= at && e.pair.recognizedAt <= e.erkanntBei)).toBe(true);
  });

  it('ein früherer Stand nach einem späteren liefert dasselbe wie vorher (nur vorwärts gerechnet, Ausschnitt)', () => {
    const spaet = v.dobEreignisse(schluesse.at(-1)), frueh = v.dobEreignisse(B('14:35'));
    expect(frueh).toEqual(spaet.filter(e => e.erkanntBei <= B('14:35')));
  });

  it('ohne M1 gibt es kein DOB-Ereignis', () => {
    const ohne = kettenVerlauf({ instrument: 'XAUUSD', candles: { ...candles, '1m': undefined }, sessions: fix.sessions, offset });
    expect(ohne.dob).toBeUndefined();
  });
});
