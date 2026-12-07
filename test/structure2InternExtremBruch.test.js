// Spezifikationstest intern-zickzack: bricht der Kurs das Ursprungs-Extrem des laufenden internen Schenkels (Docht reicht),
// dreht die interne Struktur wie bei einem Gegen-BOS. Nie aufweichen. Zeiten Berlin (MEZ, +01:00).
// Philip: „replay eur 30.11. 10:00 … der pivot 07:50 wird UNTERBOTEN (es sind nur M5 Wicks, aber ZÄHLT!!!) · das heißt um 09:00 hat
// der interne bullische Schenkel LOW ein tieferes LOW gemacht => … interner bullischer Schenkel von 07:50 bis 08:15 und dann bärischer
// interner Schenkel von 08:15 bis zum aktuell tiefsten punkt 09:00 · Sonderregel: bei bruch des internen-schenkel-extrems = auch
// Trendumkehr · das BOS-2 vom 30.11. 08:50 ist NACH Änderung ein BOS-1, weil es von schenkel.low 09:00 bis schenkel.high 09:15 geht“.
// Kerzen: EURUSD M5 aus fxcm_candles (dieselbe Fixture wie structure2BosSchenkel.test.js).
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { analyzeChain, internBos, internRanges } from '../src/chartTechnik/index.ts';
import { replayDaten } from './helpers/replay.js';

const d = JSON.parse(fs.readFileSync(new URL('./fixtures/structure2/eurusd-2026-12-03.json', import.meta.url)));
const B = s => Date.parse(`2026-11-30T${s}+01:00`) / 1000;
const asOf = B('10:00');
const ch = analyzeChain(replayDaten(d, asOf));
const pkt = p => p && { zeit: p.zeit, preis: p.preis };

describe('EUR M5 Replay 30.11. 10:00: Docht unter das Schenkel-Low 07:50 dreht die interne Struktur', () => {
  const ranges = internRanges(ch, { tf: 'M5', asOf }).filter(r => r.start.zeit >= B('07:50'));

  it('bullisch 07:50 → 08:15, bärisch 08:15 → 09:00, bullisch ab 09:00', () => {
    expect(ranges.slice(0, 3).map(r => ({ richtung: r.richtung, start: pkt(r.start), ende: pkt(r.ende) }))).toEqual([
      { richtung: 'up', start: { zeit: B('07:50'), preis: 1.09116 }, ende: { zeit: B('08:15'), preis: 1.09205 } },
      { richtung: 'down', start: { zeit: B('08:15'), preis: 1.09205 }, ende: { zeit: B('09:00'), preis: 1.09098 } },
      { richtung: 'up', start: { zeit: B('09:00'), preis: 1.09098 }, ende: expect.anything() },
    ]);
  });

  it('der Bruch des Pivot-Hochs 08:50 (Schluss 09:10) ist BOS-1, nicht mehr BOS-2', () => {
    expect(internBos(ch, { tf: 'M5', asOf }).find(b => b.level.zeit === B('08:50'))).toMatchObject({ richtung: 'up', zeit: B('09:10'), nr: 1 });
  });
});
