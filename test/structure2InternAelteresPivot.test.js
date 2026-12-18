// Spezifikationstest interner BOS am älteren, tieferen Pivot (dob-setup.md › Korrektur bestätigt). Nie aufweichen.
// Philip auf die Frage „Soll der Schluss unter so einem älteren, tieferen Tief (hier 14:10) auch als interner BOS zählen, also hier
// als BOS-2?“: „ja“. Bestätigt ist nur der erste Fall; die Grenzfälle darunter sind die engste Auslegung davon.
// Kerzen: XAUUSD M5, Zeiten Berlin (MEZ, +01:00).
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { analyzeChain, internBos } from '../src/chartTechnik/index.ts';
import { replayDaten } from './helpers/replay.js';

const d = JSON.parse(fs.readFileSync(new URL('./fixtures/structure2/xauusd-2026-12-14-lq.json', import.meta.url)));
const B = s => Date.parse(`2026-12-14T${s}+01:00`) / 1000;

describe('XAU M5 14.12.: Schluss unter dem älteren Tief 14:10', () => {
  const asOf = B('15:40'), ch = analyzeChain(replayDaten(d, asOf), { internEbenen: ['4H', '1H', 'M5'] });
  const bos = internBos(ch, { tf: 'M5', asOf }).filter(b => b.zeit > B('13:50'));
  it('BOS-1 am Tief 14:45 (Schluss 15:15), BOS-2 am Tief 14:10 (Schluss 15:35), der Docht 15:30 zählt nicht', () => {
    expect(bos.map(b => ({ richtung: b.richtung, zeit: b.zeit, level: b.level, nr: b.nr }))).toEqual([
      { richtung: 'down', zeit: B('15:15'), level: { zeit: B('14:45'), preis: 3703.11 }, nr: 1 },
      { richtung: 'down', zeit: B('15:35'), level: { zeit: B('14:10'), preis: 3693.96 }, nr: 2 },
    ]);
  });
});

// Kleine M5-Reihe aus Kerzen [high, low, close], Pivots erkennt die Lib selbst. spiegel = Long.
const T0 = Date.parse('2026-12-14T10:00:00+01:00') / 1000;
const ebene = (kerzen, spiegel) => {
  const s = p => (spiegel ? 200 - p : p), zeit = i => T0 + i * 300, kerze = t => (t - T0) / 300;
  const ch = analyzeChain({ instrument: 'XAUUSD', '5m': kerzen.map(([h, l, c], i) => ({ time: zeit(i), open: s(c), high: Math.max(s(h), s(l)), low: Math.min(s(h), s(l)), close: s(c), volume: 1 })) },
    { internEbenen: ['M5'] });
  return ch.levels.M5.intern.bos.slice(1).map(b => [b.richtung, kerze(b.zeit), kerze(b.level.zeit), b.nr]);
};
// Schluss 104 über dem Hoch 101 (Kerze 2) dreht aufwärts, Hoch 110 (7) startet den Abwärtsschenkel. Davor Tief 90 (3), darin Tief 95 (9)
// und das flachere Tief 98 (13).
const basis = [[98, 95, 97], [99, 96, 98], [101, 97, 99], [98, 90, 96], [99, 95, 98], [100, 96, 99], [105, 98, 104], [110, 103, 105], [104, 99, 100], [101, 95, 99], [103, 98, 102], [104, 100, 103],
  [103, 99.5, 100], [101, 98, 99], [102, 99, 101], [102, 99, 100], [101, 98.5, 99]];
for (const [name, spiegel, r] of [['Short', false, 'down'], ['Long', true, 'up']]) {
  describe(`Grenzfälle ${name}`, () => {
    it('älteres Pivot des laufenden Schenkels ergibt BOS-2, ein Docht nicht', () => {
      expect(ebene([...basis, [99, 96, 97], [98, 94, 96], [97, 93, 94]], spiegel)).toEqual([[r, 17, 13, 1], [r, 19, 9, 2]]);
    });
    it('eine Kerze durch beide Pivots ist ein BOS am jüngsten, und beide sind verbraucht', () => {
      expect(ebene([...basis, [99, 93, 94], [95, 92, 93]], spiegel)).toEqual([[r, 17, 13, 1]]);
    });
    it('ein älteres Pivot vor dem Schenkel-Start zählt nicht', () => {
      expect(ebene([...basis, [99, 96, 97], [97, 93, 94], [94, 88, 89]], spiegel)).toEqual([[r, 17, 13, 1], [r, 18, 9, 2]]);
    });
  });
}

it('jedes Pivot wird höchstens einmal gebrochen, auch eines vor dem Schenkel-Start', () => {
  const x = JSON.parse(fs.readFileSync(new URL('./fixtures/structure2/xauusd-2026-11-17.json', import.meta.url)));
  const bos = analyzeChain(x, { internEbenen: ['M5'] }).levels.M5.intern.bos, level = bos.map(b => `${b.richtung}:${b.level.zeit}`);
  expect(bos.length).toBeGreaterThan(50);
  expect(new Set(level).size).toBe(level.length);
});
