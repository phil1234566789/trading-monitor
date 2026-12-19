import { describe, expect, it } from 'vitest';
import { instrumentConfig, isArchiveInstrument, obMinimum, pricePrecisionForInstrument, strategyDistance } from '../src/instrumentConfig.js';
import { m1GapCovered } from '../src/chartTechnik/index.ts';
import { toPips } from '../src/pipConfig.js';
import { formatPips } from '../src/chartMeasure.js';
import { priceFormatFor } from '../src/priceChartSetup.js';
import { isGoldWeekendPlaceholder } from '../src/fxcmGoldCalendar.js';
import { goldNativeZones } from '../src/priceChartObZones.js';
import { validateCandles } from '../supabase/functions/fxcm-ingest/validate.js';

const sec = iso => Date.parse(iso) / 1000;
const candle = { instrument: 'US500', bar: '5m', time: '2026-12-10T00:00:00+00:00', open: 7291.12, high: 7292.01, low: 7285.25, close: 7287.62, volume: 1963 };

describe('US500', () => {
  it('rechnet in Punkten mit zwei Nachkommastellen statt in Forex-Pips', () => {
    expect(pricePrecisionForInstrument('US500')).toBe(2);
    expect(priceFormatFor('US500')).toMatchObject({ precision: 2, minMove: 0.01 });
    expect(formatPips(-12.5, 'US500')).toBe('12,50 Punkte');
    expect(toPips(5.3, 'US500')).toBe(5.3);
    expect(strategyDistance(0.0005, 'US500')).toBe(9);
    expect(obMinimum('US500', '5m')).toBe(0.72);
    expect(obMinimum('US500', '1H')).toBe(3.6);
  });
  it('lässt Gold und Forex unverändert', () => {
    expect([isArchiveInstrument('US500'), isArchiveInstrument('XAUUSD'), isArchiveInstrument('GBPUSD'), isArchiveInstrument('EURUSD')]).toEqual([true, true, false, false]);
    expect(formatPips(12.5, 'XAUUSD')).toBe('12,50 USD');
    expect(formatPips(0.00123, 'GBPUSD')).toBe('12,3 Pips');
    expect(instrumentConfig('GBPUSD').strategyScale).toBe(1);
    expect(priceFormatFor('EURUSD')).toMatchObject({ precision: 5, minMove: 0.00001 });
  });
  it('kennt Tagespause und Wochenende, aber keine Lücke im Handel', () => {
    expect(m1GapCovered('US500', sec('2026-12-16T22:00:00Z'), sec('2026-12-16T23:00:00Z'))).toBe(true);
    expect(m1GapCovered('US500', sec('2026-12-11T21:45:00Z'), sec('2026-12-13T23:00:00Z'))).toBe(true);
    expect(m1GapCovered('US500', sec('2026-12-16T15:00:00Z'), sec('2026-12-16T15:10:00Z'))).toBe(false);
    const flat = { time: sec('2026-12-12T12:00:00Z'), open: 7300, high: 7300, low: 7300, close: 7300 };
    expect(isGoldWeekendPlaceholder('US500', flat)).toBe(true);
  });
  it('Ingest nimmt US500 an, FXCM-Namen und fremde Indizes nicht', () => {
    const now = Date.parse('2026-12-10T00:05:00Z');
    expect(validateCandles({ candles: [candle] }, now)[0]).toMatchObject({ instrument: 'US500', source: 'fxcm' });
    for (const instrument of ['SPX500', 'US30']) expect(() => validateCandles({ candles: [{ ...candle, instrument }] }, now)).toThrow();
  });
  it('H1-OB erst ab der skalierten Mindest-FVG und mit US500 als Instrument', () => {
    const t = sec('2026-12-08T08:00:00Z');
    const rows = gap => [[7000, 7002, 6998, 7001], [7001, 7003, 6999, 7002], [7002, 7004, 7000, 7001], [7003, 7020, 7002, 7019], [7019, 7030, 7004 + gap, 7028]]
      .map(([open, high, low, close], i) => ({ time: t + i * 3600, open, high, low, close }));
    expect(goldNativeZones(rows(3.5), '1H', null, 'US500')).toEqual([]);
    expect(goldNativeZones(rows(3.7), '1H', null, 'US500')).toMatchObject([{ instrument: 'US500', timeframe: '1H', dir: 1 }]);
  });
});
