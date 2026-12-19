import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { INSTRUMENTS, instrumentConfig, isArchiveInstrument, obMinimum, pricePrecisionForInstrument, strategyDistance } from '../src/instrumentConfig.js';
import { analyzeChain, m1GapCovered } from '../src/chartTechnik/index.ts';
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
  it('Strukturstart „21.01.“: erstes 4H-Pivot ist das Tief 6.781,72, davor keins', () => {
    // Native FXCM-H4 ab 19.01.2026, 23:00 Berlin, lückenlos alle 4 Stunden: [open, high, low, close].
    const h4 = [[6878.64, 6882.24, 6861.85, 6876.35], [6876.35, 6879.37, 6867.36, 6870.62], [6870.62, 6871.12, 6812.62, 6818.12], [6818.12, 6852.87, 6813.1, 6833.12],
      [6833.12, 6870.53, 6826.91, 6833.16], [6833.16, 6837.41, 6788.15, 6803.12], [6803.12, 6818.49, 6796.72, 6816.22], [6816.22, 6821.74, 6809.97, 6819.97],
      [6819.97, 6824.74, 6803.72, 6803.97], [6803.97, 6816.49, 6781.72, 6791.99], [6791.99, 6875.79, 6788.97, 6829.78], [6829.78, 6912.29, 6809.77, 6882.84],
      [6882.84, 6902.63, 6882.84, 6901.63], [6901.63, 6903.37, 6888.12, 6889.12]]
      .map(([open, high, low, close], i) => ({ time: sec('2026-01-19T22:00:00Z') + i * 14400, open, high, low, close }));
    const pivots = instrument => analyzeChain({ '4h': h4 }, { chain: ['4H'], instrument, zones: [] }).levels['4H'].pivots.map(p => [p.zeit, p.preis]);
    const start = sec('2026-01-21T11:00:00+01:00');
    expect(pivots('US500')[0]).toEqual([start, 6781.72]);
    expect(pivots(undefined)[0][0]).toBeLessThan(start); // ohne Eintrag zählen frühere Pivots
  });
  it('Statistikseite bietet jedes Instrument an, der DOB-Watcher kennt US500 nicht (keine Alarme)', () => {
    const source = path => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8');
    expect(INSTRUMENTS).toContain('US500');
    expect(source('views/DobStatistik.vue')).toMatch(/import\s*\{\s*INSTRUMENTS\s*\}\s*from '\.\.\/instrumentConfig\.js'/);
    expect(source('views/DobStatistik.vue')).not.toMatch(/const INSTRUMENTS\s*=/);
    // Die Watcher-Seite behält eigene Listen: mit der gemeinsamen Liste bekäme US500 still Alarme.
    for (const path of ['composables/useDobWatcher.js', '../supabase/functions/dob-watcher/index.ts']) {
      expect(source(path).match(/const INSTRUMENTS\s*=\s*(\[[^\]]*\])/)?.[1].replace(/[\s"]/g, m => (m === '"' ? "'" : ''))).toBe("['XAUUSD','GBPUSD','EURUSD']");
    }
    for (const path of ['dobWatcherStatus.js', 'components/DobWatcherPanel.vue']) expect(source(path)).not.toContain('US500');
  });
});
