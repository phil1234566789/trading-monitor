// Spezifikationstest: BOS im laufenden Gegenschenkel, nummeriert je Schenkel. Nie aufweichen.
// Philip: „genau so brauch ichs zusätzlich für den sich gerade bildenden schenkel … eur replay 03.12. 14:40 · es geht seit
// uptrend.high 03.12. 11:00 bärisch runter · BOS-1 11:50 · BOS-2 13:35 achja und bitte die BOS nummerieren“.
// Kerzen: EURUSD M5 aus fxcm_candles bis 03.12. 16:05 Berlin (MEZ, +01:00).
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { analyzeChain, phaseAt, strukturBos } from '../src/chartTechnik/index.ts';

const d = JSON.parse(fs.readFileSync(new URL('./fixtures/structure2/eurusd-2026-12-03.json', import.meta.url)));
const B = s => Date.parse(`2026-12-03T${s}+01:00`) / 1000;
const ch = analyzeChain(d);
const asOf = B('14:40');

describe('EUR M5 03.12.2026, Replay 14:40: BOS des bärischen Schenkels ab dem Uptrend.high 11:00', () => {
  const bos = strukturBos(ch, { tf: 'M5', asOf }).filter(b => b.zeit > B('11:00'));

  it('BOS-1 am Tief 11:50, BOS-2 am Tief 13:35', () => {
    expect(bos.map(b => ({ typ: b.typ, zeit: b.zeit, nr: b.nr }))).toEqual([
      { typ: 'low', zeit: B('11:50'), nr: 1 },
      { typ: 'low', zeit: B('13:35'), nr: 2 },
    ]);
  });

  it('gebrochen per Schluss: 11:50 um 13:10, 13:35 um 14:15', () => {
    expect(bos.map(b => b.bis)).toEqual([B('13:10'), B('14:15')]);
  });

  it('der Schenkel bleibt Korrektur des Uptrends (nur Anzeige, keine Phasenänderung)', () => {
    expect(phaseAt(ch.levels.M5, B('14:35'), { asOf })).toMatchObject({ phase: 'korrektur', richtung: 'up' });
  });

  it('die Trend-BOS davor sind je Trend ab 1 nummeriert', () => {
    const vor = strukturBos(ch, { tf: 'M5', asOf }).filter(b => b.zeit < B('11:00'));
    expect(vor.length).toBeGreaterThan(0);
    for (const b of vor) expect(b.nr).toBeGreaterThanOrEqual(1);
    expect(vor.some(b => b.nr === 1)).toBe(true);
  });
});
