// Spezifikationstest Kraftquelle 1H-OB-Retest: sie stirbt, sobald das Pivot des internen M5-Schenkels, der in den 1H-OB hineinlief,
// überboten wird. Nie aufweichen. Zeiten Berlin (MEZ, +01:00). Gold, 1H-OB 12.11. 15:00 (Retest 19:00, 3884,87–3947,95):
// „der M5 interne schenkel 12.11. 16:20 - 19:35 geht in die H1 OB rein · dann gehen weitere interne schenkel weiter, aber stets tiefer
// als pivot 19:35 · bis hier hin ALLES OK · sobald das pivot 19:35 aber überboten wird (13.11. 01:00) ist die Kraftquelle gestorben!
// darf nicht (wie in diesem Fall "jahre" später) getradet und als Kraftquelle genutzt werden“.
// Kerzen: XAUUSD M5 aus forex_candles, 10.11. bis 13.11. 18:00.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { analyzeChain, retestPivotTod } from '../src/chartTechnik/index.ts';
import { replayDaten } from './helpers/replay.js';

const d = JSON.parse(fs.readFileSync(new URL('./fixtures/structure2/xauusd-2026-11-13-m5.json', import.meta.url)));
const B = s => Date.parse(`2026-11-${s}+01:00`) / 1000;
const box = { dir: -1, startTime: B('12T15:00'), retestZeit: B('12T19:00'), top: 3947.95, bottom: 3884.87 };
const stand = (replay, bruch) => retestPivotTod(box, analyzeChain(replayDaten(d, B(replay))).levels.M5.intern, B(replay), bruch);

describe('Gold 1H-OB 12.11. 15:00: Pivot 19:35 des M5-Schenkels in die Box', () => {
  it('Replay 12.11. 23:00: Pivot 19:35 steht, spätere Schenkel enden tiefer, die Kraftquelle lebt', () => {
    expect(stand('12T23:00')).toEqual({ pivot: { zeit: B('12T19:35'), preis: 3887.49 }, totAb: null, weitere: 1 });
  });

  it('13.11. 01:00 überbietet ein Docht das Pivot: mit dem Schluss dieser Kerze ist die Kraftquelle tot', () => {
    expect(stand('13T01:00').totAb).toBeNull();
    expect(stand('13T01:05').totAb).toBe(B('13T01:05'));
  });

  it('tot bleibt tot: zum Entry 13.11. 17:11 ist sie keine Kraftquelle mehr', () => {
    expect(stand('13T17:10')).toMatchObject({ pivot: { zeit: B('12T19:35') }, totAb: B('13T01:05') });
  });

  it('Variante Schlusskurs: erst der Schluss 01:05 über dem Pivot tötet', () => {
    expect(stand('13T01:05', 'schluss').totAb).toBeNull();
    expect(stand('13T01:10', 'schluss').totAb).toBe(B('13T01:10'));
  });

  it('unbekannte Bruch-Art wirft', () => {
    expect(() => stand('13T01:10', 'nah')).toThrow(RangeError);
  });
});
