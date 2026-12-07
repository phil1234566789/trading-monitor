// Spezifikationstest Variante jederBruch (M5): Gleich-Hoch ohne Fraktal. Nie aufweichen.
// Philip: „wieso wurde das pivot 24.11. 15:20 nach oben gebrochen, aber das zickzack high liegt weiterhin auf dem selben pivot?
// · erwartung wäre eigentlich, dass das high jetzt bei 15:35 liegt“; zu Fix 1 und 2: „Ja, einbauen“.
// Kerzen 15:35 und 15:40 haben beide das Hoch 1,09799, keine wird Fraktal. Zeiten Berlin (MEZ, +01:00).
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { analyzeChain, strukturAnalyse } from '../src/chartTechnik/index.ts';

const d = JSON.parse(fs.readFileSync(new URL('./fixtures/structure2/eurusd-2026-12-03.json', import.meta.url)));
const B = s => Date.parse(`2026-11-24T${s}+01:00`) / 1000;
const ranges = strukturAnalyse(analyzeChain(d), { tf: 'M5', asOf: B('16:10') }).ranges;

describe('EUR M5 24.11.2026, Replay 16:10: Trendwechsel nach dem Gleich-Hoch 15:35', () => {
  it('Downtrend.high liegt auf 15:35 bei 1,09799', () => {
    expect(ranges.at(-1)).toMatchObject({ richtung: 'down', start: { typ: 'high', zeit: B('15:35'), preis: 1.09799 } });
  });

  it('das Uptrend-Ende liegt ebenfalls auf 15:35 bei 1,09799', () => {
    expect(ranges.at(-2)).toMatchObject({ richtung: 'up', ende: { typ: 'high', zeit: B('15:35'), preis: 1.09799 } });
  });
});
