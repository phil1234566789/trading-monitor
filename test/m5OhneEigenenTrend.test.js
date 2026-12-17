// Spezifikation (Philip, 17.12.2026, Antwort „a“): M5 zeigt nach einem neuen 1H-Anker „kein Trend“, bis ab dem Anker ein eigener Trend
// bestätigt ist, statt den alten Trend weiterzuzeigen. 1H behält seine Regel (liest den am Anker laufenden 4H-Trend ganz). Nie aufweichen.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { analyzeChain, strukturAnalyse, kettenVerlauf } from '../src/chartTechnik/index.ts';

const fixture = name => JSON.parse(readFileSync(new URL(`./fixtures/top-down-wurzel/${name}.json`, import.meta.url), 'utf8'));
const B = s => Date.parse(`2026-${s}`) / 1000;

describe('M5 nach neuem 1H-Anker: Gold 20.01.2026', () => {
  const { asOf, ...bars } = fixture('xau-2026-01-21');
  const verlauf = kettenVerlauf({ instrument: 'XAUUSD', candles: bars, sessions: [], offset: () => 60 });
  const anker = B('01-16T16:30+01:00');

  it('06:15: noch kein eigener Trend ab dem Anker 16.01. 16:30 → kein Trend, keine Ranges, keine Targets (vorher: Trend down ab 15.01. 12:35)', () => {
    const t = B('01-20T06:15+01:00'), ch = analyzeChain(bars, { stand: t });
    expect(ch.levels.M5.wurzel).toBe(anker);
    const a = strukturAnalyse(ch, { tf: 'M5', asOf: t });
    expect(a.trend).toBeNull();
    expect(a.targets).toEqual([]);
    expect(a.ranges).toEqual([]);
    expect(a.ls).toEqual([]);
  });

  it('06:35: erster eigener Trend ab dem Anker → Trend up', () => {
    const t = B('01-20T06:35+01:00'), ch = analyzeChain(bars, { stand: t });
    expect(ch.levels.M5.wurzel).toBe(anker);
    expect(strukturAnalyse(ch, { tf: 'M5', asOf: t }).trend).toBe('up');
  });

  it('Pane/Lauf-Kette (kettenVerlauf) liest dasselbe wie analyzeChain mit Stand', () => {
    for (const s of ['01-20T06:15+01:00', '01-20T06:35+01:00']) {
      const t = B(s), ref = analyzeChain(bars, { stand: t }), ch = verlauf.zu(t);
      expect(ch.levels.M5.wurzel).toBe(ref.levels.M5.wurzel);
      expect(strukturAnalyse(ch, { tf: 'M5', asOf: t }).trend).toBe(strukturAnalyse(ref, { tf: 'M5', asOf: t }).trend);
    }
  });
});

describe('1H bleibt: Gold 11.06.2026 00:00', () => {
  it('4H-Anker 10.06. 19:00, 1H liest weiter ab dem Start des laufenden Trends 29.05. 17:00 und zeigt Trend down', () => {
    const { asOf, ...bars } = fixture('xau-2026-06-11');
    const t = B('06-11T00:00+02:00'), ch = analyzeChain(bars, { stand: t });
    expect(ch.levels['1H'].wurzel).toBe(B('05-29T17:00+02:00'));
    expect(strukturAnalyse(ch, { tf: '1H', asOf: t }).trend).toBe('down');
  });
});
