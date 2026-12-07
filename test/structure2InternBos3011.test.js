// Spezifikationstest interne BOS (M5), nummeriert je internem Schenkel. Nie aufweichen.
// Philip: „replay eur 30.11. 15:10 · interner zigzag mit high ab 30.11. 13:05 · dann BOS-1 nach unten des pivots 13:00 ·
// dann BOS-2 nach unten des pivots 13:30 · diese zwei BOS gern als Testfall aufnehmen“.
// Kerzen: EURUSD M5 aus fxcm_candles (dieselbe Fixture wie structure2BosSchenkel.test.js), Zeiten Berlin (MEZ, +01:00).
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { analyzeChain, internBos, internRanges } from '../src/chartTechnik/index.ts';
import { replayDaten } from './helpers/replay.js';

const d = JSON.parse(fs.readFileSync(new URL('./fixtures/structure2/eurusd-2026-12-03.json', import.meta.url)));
const B = s => Date.parse(`2026-11-30T${s}+01:00`) / 1000;
const asOf = B('15:10');
const ch = analyzeChain(replayDaten(d, asOf));

describe('EUR M5 Replay 30.11. 15:10: interner Abwärtsschenkel ab dem Hoch 13:05', () => {
  it('intern-zickzack: Abwärtsschenkel startet am Hoch 13:05', () => {
    expect(internRanges(ch, { tf: 'M5', asOf }).at(-1)).toMatchObject({ richtung: 'down', start: { typ: 'high', zeit: B('13:05'), preis: 1.09101 } });
  });

  it('BOS-1 am Tief 13:00 (Schluss 13:25), BOS-2 am Tief 13:30 (Schluss 13:55)', () => {
    const bos = internBos(ch, { tf: 'M5', asOf }).filter(b => b.richtung === 'down' && b.zeit > B('13:05'));
    expect(bos.slice(0, 2).map(b => ({ level: b.level, zeit: b.zeit, nr: b.nr }))).toEqual([
      { level: { zeit: B('13:00'), preis: 1.09045 }, zeit: B('13:25'), nr: 1 },
      { level: { zeit: B('13:30'), preis: 1.09007 }, zeit: B('13:55'), nr: 2 },
    ]);
  });
});
