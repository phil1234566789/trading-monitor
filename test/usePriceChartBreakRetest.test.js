// B&R-Ebenen im Chart (Philip: „bei Indikatoren Break & Retest aufteilen in H1 und M5, dann mir die möglichkeit im M5 auch H1 anzuzeigen“).
import { describe, it, expect, vi } from 'vitest';
import fs from 'node:fs';
vi.mock('lightweight-charts', () => ({ createSeriesMarkers: vi.fn() }));
vi.mock('../src/liquidity.js', () => ({ LiquidityLinePrimitive: class {} }));
vi.mock('../src/chartColors.js', () => ({ cssColor: () => '#000' }));
import { breakRetestEbenen, breakRetestLabels } from '../src/composables/usePriceChartBreakRetest.js';
import { breakRetests } from '../src/chartTechnik/index.ts';

const gbp = JSON.parse(fs.readFileSync(new URL('./fixtures/breakRetest/gbpusd-2026-12-11.json', import.meta.url)));
const B = s => Date.parse(`${s}+01:00`) / 1000;
const beide = { h1: true, m5: true };
const ebenen = (bar, replayUntil, show = beide) =>
  breakRetestEbenen({ bar, candles: bar === '1h' ? gbp['1h'] : gbp['5m'], h1Candles: gbp['1h'], m5Candles: gbp['5m'], replayUntil, nowSec: B('2026-12-12T00:00'), show });

describe('breakRetestEbenen', () => {
  it('M5-Chart zeigt H1 und M5, H1-Chart auch M5, 4H keine', () => {
    expect(ebenen('5m', null).map(e => e.tf)).toEqual(['H1', 'M5']);
    expect(ebenen('1h', null).map(e => e.tf)).toEqual(['H1', 'M5']);
    expect(ebenen('15m', null).map(e => e.tf)).toEqual(['H1']);
    expect(ebenen('4h', null)).toEqual([]);
    expect(ebenen('5m', null, { h1: false, m5: true }).map(e => e.tf)).toEqual(['M5']);
  });

  it('H1 im M5-Replay: die laufende 1H-Retest-Kerze 11:00 zählt erst nach ihrem Schluss', () => {
    const h1Retest = replay => {
      const e = ebenen('5m', replay).find(x => x.tf === 'H1');
      return breakRetests(e.candles, { sec: e.sec, instrument: 'GBPUSD', asOf: e.asOf }).find(b => b.level.zeit === B('2026-12-09T20:00'))?.retest?.zeit;
    };
    expect(h1Retest(B('2026-12-11T11:55'))).not.toBe(B('2026-12-11T11:00'));
    expect(h1Retest(B('2026-12-11T12:00'))).toBe(B('2026-12-11T11:00'));
  });
});

it('breakRetestLabels: H1 und M5 am selben Preis teilen sich ein Label', () => {
  expect(breakRetestLabels([{ tf: 'H1', status: 'haelt', preis: 1.3 }, { tf: 'M5', status: 'wartet', preis: 1.3 }, { tf: 'M5', status: 'target', preis: 1.31 }]))
    .toEqual(['H1 B&R hält · M5 B&R wartet', '', 'M5 B&R Target erreicht']);
});
