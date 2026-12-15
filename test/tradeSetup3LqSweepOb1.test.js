// Spezifikation Trade-Setup 3.0 „LQ-Sweep + DOB“: Ein Sweep-Level liegt nie innerhalb von OB1 des DOB. Nie aufweichen.
// Philip: „richtig. ein sweep-Level ist NICHT innerhalb der DOB-OB-1.“ Gilt für jede Level-Quelle, Short gespiegelt.
// Gold-Long 29.01.2026, Entry 15:25 Berlin: OB1 12:15 (5474,49–5506,74), Retest 14:35. Der einzige „Sweep“ dazu ist die Unterkante 5504,93
// des M15-OB, der mit OB1 beginnt: der OB1-Retest holt sie zwangsläufig. Paar und Entry-OB = Werte der Suche mit Stand am Entry.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { analyzeChain, strukturAnalyse, tradeSetup3LqSweep, detectOrderBlocks, orderBlockRecognitionTimes } from '../src/chartTechnik/index.ts';
import { obMinimum } from '../src/instrumentConfig.js';

const { asOf, ...bars } = JSON.parse(readFileSync(new URL('./fixtures/top-down-wurzel/xau-2026-01-29.json', import.meta.url), 'utf8'));
const B = s => Date.parse(`2026-01-29T${s}+01:00`) / 1000;
const chain = analyzeChain(bars, { internEbenen: ['4H', '1H', 'M5'], stand: asOf });
const erkannt = orderBlockRecognitionTimes(bars['5m'], '5m');
const obs = detectOrderBlocks(bars['5m'], '5m', true, obMinimum('XAUUSD', '5m')).filter(o => o.dir === 1 && erkannt.get(o.startTime) <= asOf)
  .map(o => ({ startTime: o.startTime, top: o.top, bottom: o.bottom, recognizedAt: erkannt.get(o.startTime) }));
const setup = ob1 => tradeSetup3LqSweep(chain, { asOf, direction: 'long', entryPrice: 5526.03, obs, entryOb: { startTime: B('15:05'), istOb2: true },
  pair: { ob1, ob1RetestZeit: B('14:35'), ob2StartTime: B('15:05'), ob2RecognizedAt: B('15:15'), recognizedAt: B('15:25') } });

describe('LQ-Sweep + DOB: Sweep-Level nie innerhalb von OB1 (Gold-Long 29.01. 15:25)', () => {
  it('die M5 Analyse zeigt den LS an der M15-OB-Kante 12:15 (5504,93), geholt 14:35', () => {
    expect(strukturAnalyse(chain, { tf: 'M5', asOf }).ls.find(l => l.preis === 5504.93)).toMatchObject({ typ: 'low', zeit: B('12:15'), sweepZeit: B('14:35'), obTf: 'M15' });
  });

  it('das Level liegt in OB1 (5474,49–5506,74): kein Sweep für diesen DOB, kein Trade', () => {
    const r = setup({ top: 5506.74, bottom: 5474.49 });
    expect(r.ls).toBeNull();
    expect(r.ok).toMatchObject({ ob1Retest: false, lsReaktion: false });
    expect(r.treffer).toBe(false);
  });

  it('Gegenprobe: läge OB1 unter dem Level, trüge derselbe LS den Trade', () => {
    const r = setup({ top: 5504.92, bottom: 5474.49 });
    expect(r.ls).toMatchObject({ preis: 5504.93 });
    expect(r.treffer).toBe(true);
  });
});
