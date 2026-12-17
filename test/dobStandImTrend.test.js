// dobStandImTrend(bis): der Chart zeigt nur DOBs in Richtung des M5-Swing-Trends bei ihrer Erkennung (Philip, 17.12.: „ich will nur DOBs,
// die zum Trend gehören … der M5 swing schenkel Trend“). Trend = derselbe Wert wie m5Swing der Setups (strukturAnalyse(...).trend).
// Kerzen: XAUUSD 14.12.2026 wie dobStand.test.js; M5 ist dort den ganzen Tag im Abwärtstrend.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { kettenVerlauf, strukturAnalyse } from '../src/chartTechnik/index.ts';
import { berlinOffsetMinutes } from '../src/berlinTime.js';

const htf = JSON.parse(fs.readFileSync(new URL('./fixtures/structure2/xauusd-2026-12-14-lq.json', import.meta.url)));
const fix = JSON.parse(fs.readFileSync(new URL('./fixtures/structure2/xauusd-2026-lq-dob-first.json', import.meta.url)));
const offset = sec => berlinOffsetMinutes(sec * 1000);
const candles = { ...fix.tage['2026-12-14'], '1h': htf['1h'], '4h': htf['4h'] };
const neu = () => kettenVerlauf({ instrument: 'XAUUSD', candles, sessions: fix.sessions, offset });
const B = hhmm => Date.parse(`2026-12-14T${hhmm}:00+01:00`) / 1000;
const bis = candles['1m'].at(-1).time + 60;
const key = e => `${e.pair.id}:${e.pair.firstRetest.candleTime}`;
const trendBei = (v, at) => strukturAnalyse(v.zu(at), { tf: 'M5', asOf: at }).trend;
const erkannt = (liste, direction, at) => liste.some(e => e.pair.direction === direction && e.erkanntBei === at);

describe('dobStandImTrend: nur DOBs in M5-Swing-Trendrichtung bei erkanntBei', () => {
  it('Gold Short DOB 14:33 (erkannt 14:35, M5 down) bleibt, Long erkannt 10:50 (gegen den Trend) fällt weg', () => {
    const v = neu();
    expect(trendBei(v, B('14:35'))).toBe('down');
    expect(trendBei(v, B('10:50'))).toBe('down');
    expect(erkannt(v.dobStand(bis), 'long', B('10:50'))).toBe(true);
    const imTrend = v.dobStandImTrend(bis);
    expect(erkannt(imTrend, 'short', B('14:35'))).toBe(true);
    expect(erkannt(imTrend, 'long', B('10:50'))).toBe(false);
    expect(imTrend.some(e => e.pair.direction === 'long')).toBe(false);
  });

  it('genau die DOBs aus dobStand, deren Richtung zum M5-Trend (m5Swing) beim Erkennen passt; kein Trend fällt weg', () => {
    const v = neu(), alle = v.dobStand(bis);
    const passt = e => trendBei(v, e.erkanntBei) === (e.pair.direction === 'long' ? 'up' : 'down');
    expect(v.dobStandImTrend(bis).map(key)).toEqual(alle.filter(passt).map(key));
    // Stand bis: ein früherer Abruf zeigt nichts, was erst danach erkannt wurde.
    expect(v.dobStandImTrend(B('14:35')).every(e => e.erkanntBei <= B('14:35'))).toBe(true);
  });

  it('dobStand bleibt ungefiltert (Läufe schalten m5Swing selbst)', () => {
    const v = neu();
    expect(v.dobStand(bis).length).toBeGreaterThan(v.dobStandImTrend(bis).length);
    expect(v.dobStand(bis)).toEqual(neu().dobStand(bis));
  });
});
