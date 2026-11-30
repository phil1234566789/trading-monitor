// Phasen-Pane-Daten Struktur 2.0: Intervalle und Zickzack stimmen mit phaseAt überein und sind as-of.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { analyzeChain, phaseAt } from '../src/structure2/structure2.js';
import { phaseIntervals, zigzag } from '../src/structure2/timeline.js';

const d = JSON.parse(fs.readFileSync(new URL('./fixtures/structure2/xauusd-2026-10-16.json', import.meta.url)));
const B = s => Date.parse(s) / 1000;
const ch = analyzeChain(d, { pivots1D: d.pivots1D });

describe('Struktur 2.0 Timeline', () => {
  for (const tf of ['D1', '4H', '1H', 'M5']) {
    it(`${tf}: jedes Intervall trägt die Phase, die phaseAt mitten darin liefert`, () => {
      const asOf = B('2026-10-16T14:38+02:00');
      const iv = phaseIntervals(ch.levels[tf], { asOf, from: B('2026-10-14T00:00+02:00'), to: asOf });
      expect(iv.length).toBeGreaterThan(0);
      for (const x of iv) {
        const mid = Math.floor((x.von + Math.min(x.bis, asOf)) / 2);
        expect(phaseAt(ch.levels[tf], mid, { asOf }).phase).toBe(x.phase);
      }
    });
  }

  it('1H im Replay 11:40: Korrektur ab der Live-Kante, später unbekannte Umfärbung fehlt', () => {
    const asOf = B('2026-10-16T11:40+02:00');
    const iv = phaseIntervals(ch.levels['1H'], { asOf, from: B('2026-10-16T08:00+02:00'), to: asOf });
    expect(iv.at(-1).phase).toBe('korrektur');
    expect(iv.some(x => x.phase === 'unbestaetigt')).toBe(false);
  });

  it('Zickzack wechselt Hoch/Tief und kennt nur bis asOf bestätigte Pivots', () => {
    const asOf = B('2026-10-16T12:00+02:00');
    const z = zigzag(ch.levels['1H'], { asOf });
    for (let i = 1; i < z.length; i++) expect(z[i].typ).not.toBe(z[i - 1].typ);
    // Das H1-Tief 15:00 (4.154,68) steht erst um 18:00 fest.
    expect(z.some(p => p.zeit === B('2026-10-16T15:00+02:00'))).toBe(false);
    expect(zigzag(ch.levels['1H']).some(p => p.zeit === B('2026-10-16T15:00+02:00'))).toBe(true);
  });
});
