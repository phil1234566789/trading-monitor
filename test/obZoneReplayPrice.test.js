// Regression (Philip, 01.12.): XAU 4H-OB 03.03. 11:00 (5.225,07–5.287,65) fehlte im Replay auf dem 4H-Chart.
// Die Pip-Eingrenzung nahm den Schlusskurs der Lookahead-Kerzen hinter der Replay-Zeit (4.649 statt ~5.180).
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { goldNativeZones, filterDbObZones, currentPriceEstimate } from '../src/priceChartObZones.js';
import { REPLAY_LOOKAHEAD_SEC } from '../src/timeframes.js';

const d = JSON.parse(fs.readFileSync(new URL('./fixtures/structure2/xauusd-2026.json', import.meta.url)));
const B = s => Date.parse(s) / 1000;
const OB = { startTime: B('2026-03-03T11:00+01:00'), bottom: 5225.07, top: 5287.65 };

describe('4H-OB im Replay: Pip-Eingrenzung mit dem Kurs zur Replay-Zeit', () => {
  for (const replay of ['2026-03-06T17:44+01:00', '2026-03-10T13:00+01:00']) {
    it(`Replay ${replay.slice(8, 10)}.03. ${replay.slice(11, 16)}: der OB 03.03. 11:00 bleibt sichtbar`, () => {
      const asOf = B(replay);
      const zones = goldNativeZones(d['4h'], '4H', asOf);
      const ob = zones.find(z => z.startTime === OB.startTime);
      expect(ob).toMatchObject({ dir: -1, bottom: OB.bottom, top: OB.top, touched: false });
      // Chart-Kerzen bis zur Replay-Zeit (clipReplay) gegen die geladene Liste mit Lookahead.
      const geladen = d['4h'].filter(c => c.time <= asOf + REPLAY_LOOKAHEAD_SEC);
      const geclippt = geladen.filter(c => c.time <= asOf);
      expect(filterDbObZones(zones, 'XAUUSD', asOf, '4H', currentPriceEstimate(geclippt))).toContainEqual(ob);
    });
  }

  it('Gegenprobe: mit dem Lookahead-Kurs fällt der OB am 10.03. aus der Eingrenzung', () => {
    const asOf = B('2026-03-10T13:00+01:00');
    const zones = goldNativeZones(d['4h'], '4H', asOf);
    const mitLookahead = currentPriceEstimate(d['4h'].filter(c => c.time <= asOf + REPLAY_LOOKAHEAD_SEC));
    expect(filterDbObZones(zones, 'XAUUSD', asOf, '4H', mitLookahead).some(z => z.startTime === OB.startTime)).toBe(false);
  });

  it('Aufrufer übergeben nie die ungeclippte Kerzenliste', () => {
    for (const f of ['../src/components/PriceChart.vue', '../src/composables/usePriceChartLiquidity.js']) {
      const code = fs.readFileSync(new URL(f, import.meta.url), 'utf8').split('\n').filter(l => !l.trim().startsWith('//')).join('\n');
      expect(code).not.toMatch(/currentPriceEstimate\(allCandles\)/);
    }
  });
});
