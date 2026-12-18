// Spezifikation (Philip, 17.12.2026, Antwort „a“): M5 zeigt nach einem neuen 1H-Anker „kein Trend“, bis ab dem Anker ein eigener Trend
// bestätigt ist, statt den alten Trend weiterzuzeigen. 1H behält seine Regel (liest den am Anker laufenden 4H-Trend ganz). Nie aufweichen.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { analyzeChain, strukturAnalyse, kettenVerlauf } from '../src/chartTechnik/index.ts';

const fixture = name => JSON.parse(readFileSync(new URL(`./fixtures/top-down-wurzel/${name}.json`, import.meta.url), 'utf8'));
const B = s => Date.parse(`2026-${s}`) / 1000;

describe('M5 nach neuem 1H-Anker: EUR 31.03.2026', () => {
  const { asOf, ...bars } = fixture('eur-2026-03-31');
  const verlauf = kettenVerlauf({ instrument: 'EURUSD', candles: bars, sessions: [], offset: () => 120 });
  const anker = B('03-30T17:15+02:00');

  it('14:00: noch kein eigener Trend ab dem Anker 30.03. 17:15 → kein Trend, keine Ranges, keine Targets (der alte Trend down ab 30.03. 06:25 zählt nicht)', () => {
    const t = B('03-31T14:00+02:00'), ch = analyzeChain(bars, { stand: t });
    expect(ch.levels.M5.wurzel).toBe(anker);
    const a = strukturAnalyse(ch, { tf: 'M5', asOf: t });
    expect(a.trend).toBeNull();
    expect(a.targets).toEqual([]);
    expect(a.ranges).toEqual([]);
    expect(a.ls).toEqual([]);
  });

  it('14:30: erster eigener Trend ab dem Anker → Trend up', () => {
    const t = B('03-31T14:30+02:00'), ch = analyzeChain(bars, { stand: t });
    expect(ch.levels.M5.wurzel).toBe(anker);
    expect(strukturAnalyse(ch, { tf: 'M5', asOf: t }).trend).toBe('up');
  });

  it('Pane/Lauf-Kette (kettenVerlauf) liest dasselbe wie analyzeChain mit Stand', () => {
    for (const s of ['03-31T14:00+02:00', '03-31T14:30+02:00']) {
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
