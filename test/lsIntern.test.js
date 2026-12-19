// Interne LQ-Sweeps (lsIntern): Level nicht im Swing-Zickzack, sonst alle LS-Regeln gleich. Anlass: Gold 25.02.2026, Tief 12:40.
// Sie ändern nichts an ls, Kraft, Targets, POI und Suchrichtung; die lesen das Feld nicht.
import { describe, it, expect } from 'vitest';
import { strukturAnalyse, analyzeChain } from '../src/chartTechnik/index.ts';
import { kette, ladeKerzen } from './h4AbnahmeStand.js';
import { LIB_CASES } from '../src/libDocsCases.js';

const B = s => Date.parse(`${s}+01:00`) / 1000;
const kerzen = ladeKerzen();

// Anzahl lsIntern; alles außer dem neuen Feld muss gleich sein.
function pruefe(chain, tf, asOf) {
  const ohne = strukturAnalyse(chain, { tf, asOf }), { lsIntern, ...rest } = strukturAnalyse(chain, { tf, asOf, mitIntern: true });
  expect('lsIntern' in ohne).toBe(false);
  expect(rest).toEqual(ohne);
  expect(ohne.ls.some(l => l.intern)).toBe(false);
  expect(lsIntern.every(l => l.intern)).toBe(true);
  return lsIntern.length;
}

describe('lsIntern', () => {
  it('kommt nur auf Anforderung und lässt alles andere gleich (4H, 1H)', () => {
    let mitIntern = 0;
    for (let t = B('2026-01-21T07:00'); t < B('2026-02-10T00:00'); t += 12 * 3600) {
      const chain = kette(kerzen, t);
      for (const tf of ['4H', '1H']) mitIntern += pruefe(chain, tf, t);
    }
    expect(mitIntern).toBeGreaterThan(0);
  });

  it('ebenso an allen M5-Ständen der Lib-Fälle', () => {
    let mitIntern = 0;
    for (const c of LIB_CASES.filter(x => x.fn === 'strukturAnalyse' && x.source.tf === 'M5')) {
      mitIntern += pruefe(analyzeChain({ instrument: c.source.asset, '5m': c.candles }), 'M5', c.candles.at(-1).time + 300);
    }
    expect(mitIntern).toBeGreaterThan(0);
  });
});
