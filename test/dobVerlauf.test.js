// DOB als Ereignis der fortgeschriebenen M5-Analyse (kettenVerlauf mit M1): dob(asOf) ist die DOB-Erkennung am M5-Schluss asOf auf dem
// Live-Fenster, genau wie das frühere Raster des Füllskripts; dobEreignisse(bis) nennt jedes DOB mit dem M5-Schluss, an dem es zuerst da war.
// Kerzen: XAUUSD-Tag 14.12.2026 (Musterbeispiel LQ-Sweep + DOB, DOB entsteht 14:33).
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { kettenVerlauf, markIgnoredCandles, detectDoubleOrderBlocks, dobLiveWindowInput, dobGridInputAt, untouchedOlderOrderBlocks } from '../src/chartTechnik/index.ts';
import { berlinOffsetMinutes } from '../src/berlinTime.js';

const htf = JSON.parse(fs.readFileSync(new URL('./fixtures/structure2/xauusd-2026-12-14-lq.json', import.meta.url)));
const fix = JSON.parse(fs.readFileSync(new URL('./fixtures/structure2/xauusd-2026-lq-dob-first.json', import.meta.url)));
const offset = sec => berlinOffsetMinutes(sec * 1000);
const candles = { ...fix.tage['2026-12-14'], '1h': htf['1h'], '4h': htf['4h'] };
const mark = rows => markIgnoredCandles(rows, fix.sessions, offset);
const grid = { symbol: 'XAUUSD', m5Marked: mark(candles['5m']), m1Marked: mark(candles['1m']) };
const schluesse = grid.m5Marked.map(c => c.time + 300).filter(at => at <= grid.m1Marked.at(-1).time + 60);
const aeltere = untouchedOlderOrderBlocks({ instrument: 'XAUUSD', m5Candles: grid.m5Marked, m1Candles: grid.m1Marked });
const raster = (at, olderOrderBlocks) => {
  const live = dobLiveWindowInput(dobGridInputAt(grid, at, 2 * 86400));
  const res = detectDoubleOrderBlocks({ ...live, olderOrderBlocks: olderOrderBlocks ?? aeltere.zu(live.liveFrom), options: { engulfingRoute: true } });
  return { ...res, pairs: res.pairs.filter(p => p.recognizedAt >= live.liveFrom) };
};
const uhr = t => new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(t * 1000);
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

  it('OB1 aus einer früheren Session („Nur unberührte“): drei DOBs kommen dazu, kein bisheriges verschwindet oder ändert sich', () => {
    const key = p => `${p.id}:${p.firstRetest.candleTime}`, bisher = new Map();
    // Der Ausschnitt beginnt Sonntagabend; die vorige Session ist der Freitag, deshalb kommen dessen M1 dazu.
    const freitag = JSON.parse(fs.readFileSync(new URL('./fixtures/structure2/xauusd-2026-12-11-m1.json', import.meta.url))).map(([time, open, high, low, close]) => ({ time, open, high, low, close }));
    const v = kettenVerlauf({ instrument: 'XAUUSD', candles: { ...candles, '1m': [...freitag, ...candles['1m']] }, sessions: fix.sessions, offset });
    const montag = schluesse.filter(at => at > B('00:00'));
    for (const at of montag) {
      const mit = new Map(v.dob(at).pairs.map(p => [key(p), p]));
      for (const p of raster(at, []).pairs) { expect(mit.get(key(p))).toEqual(p); bisher.set(key(p), p); }
    }
    expect(bisher.size).toBe(6);
    const neu = v.dobEreignisse(schluesse.at(-1)).filter(e => e.erkanntBei >= montag[0] && !bisher.has(key(e.pair))).map(({ pair: p }) => ({ direction: p.direction,
      ob1: uhr(p.firstOrderBlock.startTime), ob2: uhr(p.secondOrderBlock.startTime), retest: uhr(p.firstRetest.candleTime) }));
    expect(neu).toEqual([
      { direction: 'long', ob1: '11.12., 17:15', ob2: '14.12., 03:15', retest: '14.12., 03:03' },
      { direction: 'long', ob1: '11.12., 17:15', ob2: '14.12., 03:10', retest: '14.12., 03:03' },
      { direction: 'long', ob1: '11.12., 07:40', ob2: '14.12., 18:30', retest: '14.12., 18:16' },
    ]);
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
