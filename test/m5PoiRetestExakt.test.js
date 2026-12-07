// M5 Analyse, EURUSD 02.11.2026 (Zeiten Berlin, MEZ): M5 zählt die LS je Seite (h4Poi.js, zaehlen), OB-Retests zählen
// nicht; gleich viele = Gleichstand, beide neutral. Ersetzt die Erwartungen „Short-POI 14:55 unberührt“ / „ab 15:30 M5-OB Retest“.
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

describe('M5 Analyse EUR 02.11.: Gleichstand', () => {
  // Philip: „jo test kann weg. gibt keine LS oder sonstigen argument, daher gleichstand, nix wahrscheinlicher als des andere“.
  it('Replay 15:10 bis 15:30: Gleichstand, beide neutral', () => {
    for (const r of ['15:10', '15:15', '15:20', '15:25', '15:30']) expect(wahrscheinlichkeit(r), r).toEqual({ short: 'neutral', long: 'neutral' });
  });

  // Philip: „wieder gleichstand: kein LS oder sonstiges. gleichstand“.
  it('Replay 15:35: Gleichstand, beide neutral', () => {
    expect(wahrscheinlichkeit('15:35')).toEqual({ short: 'neutral', long: 'neutral' });
  });
});
