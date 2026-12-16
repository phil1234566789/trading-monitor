// M5 Analyse, EURUSD 02.11.2026 (Zeiten Berlin, MEZ): M5 zählt die LQ-Sweeps je Seite (h4Poi.js, zaehlen), OB-Retests zählen nicht.
// Philips Urteil zu diesen Ständen war Gleichstand („gibt keine LS oder sonstigen argument“, „wieder gleichstand: kein LS oder sonstiges“).
// Mit M15-OB-Kanten lebte hier ein bärischer LS (Oberkante des M15-OB 10:30, 1,12275, Sweep 14:35, Umkehr-OB 14:55); seit sie ausgesetzt
// sind (Philip, 16.12.: „lass M15 zeug erst mal weg“), gilt wieder sein Urteil.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { analyzeChain, strukturAnalyse } from '../src/chartTechnik/index.ts';
import { replayDaten } from './helpers/replay.js';

const d = JSON.parse(fs.readFileSync(new URL('./fixtures/structure2/eurusd-2026-11-02.json', import.meta.url)));
const B = s => Date.parse(`2026-11-02T${s}+01:00`) / 1000;
const wahrscheinlichkeit = replay => {
  const asOf = B(replay);
  return Object.fromEntries(strukturAnalyse(analyzeChain(replayDaten(d, asOf)), { tf: 'M5', asOf }).targets
    .filter(t => t.art === 'target').map(t => [t.seite, t.wahrscheinlichkeit]));
};

describe('M5 Analyse EUR 02.11.: M15-OB-Kante 10:30 ausgesetzt', () => {
  it('Replay 15:00 bis 15:35: kein LS an der M15-Kante, Gleichstand', () => {
    for (const r of ['15:00', '15:05', '15:10', '15:15', '15:20', '15:25', '15:30', '15:35']) expect(wahrscheinlichkeit(r), r).toEqual({ short: 'neutral', long: 'neutral' });
  });
});
