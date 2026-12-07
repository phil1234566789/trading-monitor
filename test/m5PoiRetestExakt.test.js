// M5 Analyse, EURUSD 02.11.2026 (Zeiten Berlin, MEZ): der Short-POI (M5-OB 14:55, 1,12188–1,12236) wird erst mit der 15:30-Kerze
// (Hoch 1,12198) „M5-OB Retest“. Die 15:05-Kerze (1,12179) und die 15:25-Kerze (1,12183) bleiben unter der Box; die 1-Pip-Toleranz
// des 4H-POI-Retests ließ sie auf M5 schon zählen. Die Fälle stammen aus dem Replay, der die Kerze T schon zeigte; dieselben Kerzen zeigt
// heute Replay T + 5 min (nur geschlossene Kerzen).
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { analyzeChain, strukturAnalyse } from '../src/chartTechnik/index.ts';
import { replayDaten } from './helpers/replay.js';

const d = JSON.parse(fs.readFileSync(new URL('./fixtures/structure2/eurusd-2026-11-02.json', import.meta.url)));
const B = s => Date.parse(`2026-11-02T${s}+01:00`) / 1000;
const shortPoi = replay => {
  const asOf = B(replay);
  const chain = analyzeChain(replayDaten(d, asOf));
  return strukturAnalyse(chain, { tf: 'M5', asOf }).targets.find(t => t.art === 'poi' && t.seite === 'short');
};

describe('M5 Analyse: POI-Retest exakt, ohne Pip-Toleranz', () => {
  it('Replay 15:10 bis 15:30: Short-POI 14:55 noch unberührt (Kerzen bis 15:25)', () => {
    for (const r of ['15:10', '15:15', '15:30']) {
      const poi = shortPoi(r);
      expect(poi.ob.startTime).toBe(B('14:55'));
      expect(poi.gold, r).toBe(false);
    }
  });

  it('Replay 15:35: die 15:30-Kerze berührt, ab jetzt M5-OB Retest', () => {
    const poi = shortPoi('15:35');
    expect(poi.ob.startTime).toBe(B('14:55'));
    expect(poi.gold).toBe(true);
    expect(poi.retestZeit).toBe(B('15:30'));
  });
});
