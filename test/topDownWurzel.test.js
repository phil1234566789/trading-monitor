// Spezifikation Top-down-Wurzel (chain.js, analyzeChain mit stand): Philips Ablesung Gold, Replay 12.05.2026 15:50 Berlin. Nie aufweichen.
// 4H → 1H ab dem Start des 4H-Trends → M5 ab dem ersten M5-Pivot des neuesten 1H-Swing-Schenkels.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { analyzeChain, strukturAnalyse, swingRanges, lsInducementTier, m5Suchrichtung } from '../src/chartTechnik/index.ts';

const { asOf, ...bars } = JSON.parse(readFileSync(new URL('./fixtures/top-down-wurzel/xau-2026-05-12.json', import.meta.url), 'utf8'));
const B = s => Date.parse(`2026-${s}+02:00`) / 1000;
const chain = analyzeChain(bars, { stand: asOf });
const schenkel = tf => swingRanges(chain, { tf, asOf }).map(r => [r.richtung, r.start.zeit, r.ende?.zeit ?? null]);
const major = (tf, zeit, preis) => strukturAnalyse(chain, { tf, asOf }).ls.find(l => l.typ === 'high' && l.zeit === zeit && l.preis === preis);

describe('Top-down-Wurzel: Gold, Replay 12.05.2026 15:50', () => {
  it('4H: Abwärtstrend, der jüngste Trend-Abschnitt beginnt 17.04. 15:00; Major Inducement Hoch 22.04. 07:00', () => {
    expect(strukturAnalyse(chain, { tf: '4H', asOf }).trend).toBe('down');
    const l = major('4H', B('04-22T07:00'), 4772.3);
    expect(lsInducementTier(l.zeit, l.sweepZeit)).toBe('major');
  });

  it('1H liest ab dem 4H-Trendstart 17.04. 15:00: runter bis 04.05. 18:00, dann bullisch, neuester Schenkel ab 11.05. 07:00; Major Inducement Hoch 22.04. 09:00', () => {
    expect(chain.levels['1H'].wurzel).toBe(B('04-17T15:00'));
    const s = schenkel('1H');
    expect(s.slice(0, 2)).toEqual([['down', B('04-17T15:00'), B('05-04T18:00')], ['up', B('05-04T18:00'), B('05-07T17:00')]]);
    expect(s.at(-1)).toEqual(['up', B('05-11T07:00'), B('05-12T02:00')]);
    const l = major('1H', B('04-22T09:00'), 4772.3);
    expect(lsInducementTier(l.zeit, l.sweepZeit)).toBe('major');
  });

  it('M5 liest ab dem ersten M5-Pivot des 1H-Schenkels (11.05. 07:55, nicht 07:00): hoch bis 12.05. 02:15, seitdem runter', () => {
    expect(chain.levels.M5.wurzel).toBe(B('05-11T07:55'));
    expect(schenkel('M5')).toEqual([['up', B('05-11T07:55'), B('05-12T02:15')], ['down', B('05-12T02:15'), B('05-12T15:15')]]);
    expect(strukturAnalyse(chain, { tf: 'M5', asOf }).trend).toBe('down');
  });

  it('Suchrichtung: 1H bullisch, das 4H Major Inducement 22.04. 07:00 erlaubt zusätzlich Shorts', () => {
    expect(m5Suchrichtung(chain, { asOf })).toEqual({ trend1H: 'up', richtungen: ['long', 'short'],
      inducement: { tf: '4H', typ: 'high', zeit: B('04-22T07:00'), preis: 4772.3, sweepZeit: B('05-11T23:00') } });
  });
});
