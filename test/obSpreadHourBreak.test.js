// Touch und Bruch bestehender Zonen laufen in den Kerzen nach der Spread Hour weiter. Auf 1H zählt die Spread-Hour-Kerze selbst auch
// (test/obSpreadHourHtf: Spread Hour nur bis M5); M5-Gegenprobe unten. Philip, 04.12.2026: „h4 / h1: das ist HTF, da ignorieren wir die
// spread hour“ — die 1H-Fälle nicht ohne ihn ändern.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { detectOrderBlocks as frontend } from '../src/chartTechnik/index.ts';
import { detectOrderBlocks as backend } from '../supabase/functions/_shared/orderBlocks.ts';
import { detectOrderBlocks as mcp } from '../src/chartTechnik/index.ts';
import { obMinimum } from '../src/instrumentConfig.js';
import { htfObCandles, markIgnoredCandles } from '../src/chartTechnik/index.ts';
import { berlinOffsetMinutes } from '../src/berlinTime.js';

const B = s => Date.parse(`${s}+01:00`) / 1000;
const offset = sec => berlinOffsetMinutes(sec * 1000);
// EUR-Sessions wie in der Tabelle sessions: Asia, MMM, NY, Weekend Gap, Spread Hour.
const SESSIONS = [[0, 420, [1, 2, 3, 4, 5]], [630, 780, [1, 2, 3, 4, 5]], [840, 1320, [1, 2, 3, 4, 5]], [1380, 4260, [5]], [1380, 0, [1, 2, 3, 4, 5], true]]
  .map(([fromMinutes, toMinutes, days, ignore = false]) => ({ fromMinutes, toMinutes, days, highLowRelevant: true, ignoreLiquidity: ignore }));
const markiert = rows => htfObCandles(markIgnoredCandles(rows, SESSIONS, offset), SESSIONS, offset);
const eur = JSON.parse(fs.readFileSync(new URL('./fixtures/structure2/eurusd-2026-11-20.json', import.meta.url)))['1h'];

for (const [name, detect] of [['Frontend', frontend], ['Edge Functions', backend], ['MCP', mcp]]) {
  describe(`Spread Hour: Bruch und Touch bestehender OBs (${name})`, () => {
    it('EUR 1H-OB 26.10. 11:00 (1,12039–1,12055) bricht am 30.10. 02:00 (Hoch 1,12144), drei Kerzen nach der Spread Hour', () => {
      const z = detect(markiert(eur), '1H', false, obMinimum('EURUSD', '1H')).find(x => x.startTime === B('2026-10-26T11:00') && x.dir === -1);
      expect([z.bottom, z.top]).toEqual([expect.closeTo(1.12039, 6), expect.closeTo(1.12055, 6)]);
      expect(z).toMatchObject({ invalidated: true, endTime: B('2026-10-30T02:00') });
    });

    // Bullischer OB bei 10–11 (Kerze 2); Kerze 5 ist ignoriert, danach beliebig.
    const k = (i, low, high, ignored = false) => ({ time: i * 3600, open: low, close: high, low, high, ...(ignored ? { ignored } : {}) });
    const basis = [k(0, 9.5, 10.5), k(1, 10, 11), k(2, 10.2, 12), k(3, 12, 14), k(4, 13, 14)];
    const lauf = rest => detect([...basis, ...rest], '1H', false, 0.5);

    for (const abstand of [1, 2, 3]) {
      const ruhig = [k(5, 13, 14, true), ...[1, 2, 3].map(n => k(5 + n, 13, 14))];
      it(`Kerze ${abstand} nach der Spread Hour: Bruch und Touch zählen`, () => {
        const bruch = ruhig.map((c, n) => (n === abstand ? k(5 + n, 9, 14) : c)), touch = ruhig.map((c, n) => (n === abstand ? k(5 + n, 10.8, 14) : c));
        expect(lauf(bruch)[0]).toMatchObject({ startTime: 2 * 3600, invalidated: true, endTime: (5 + abstand) * 3600 });
        expect(lauf(touch)[0]).toMatchObject({ invalidated: false, touched: true, touchedTime: (5 + abstand) * 3600 });
      });
    }
    it('1H: die Spread-Hour-Kerze selbst bricht', () => {
      expect(lauf([k(5, 9, 14, true), k(6, 13, 14)])[0]).toMatchObject({ invalidated: true, endTime: 5 * 3600 });
    });
    it('1H: über das Fenster mit der Spread-Hour-Kerze entsteht ein OB wie ohne Markierung', () => {
      const rest = [k(6, 16, 17), k(7, 19, 20), k(8, 22, 23)];
      expect(lauf([k(5, 13, 14, true), ...rest])).toEqual(lauf([k(5, 13, 14), ...rest]));
    });
    // M5: gleiche Kerzen im 5-Minuten-Takt, Spread Hour zählt nicht.
    const m5 = rows => rows.map(c => ({ ...c, time: c.time / 12 }));
    const laufM5 = rest => detect(m5([...basis, ...rest]), '5m', false, 0.5);
    it('M5: die Spread-Hour-Kerze selbst bricht und berührt nichts', () => {
      expect(laufM5([k(5, 9, 14, true), k(6, 13, 14)])[0]).toMatchObject({ invalidated: false, touched: false });
    });
    it('M5: über das Fenster mit der Spread-Hour-Kerze entsteht weiter kein OB', () => {
      expect(laufM5([k(5, 13, 14, true), k(6, 16, 17), k(7, 19, 20), k(8, 22, 23)]).length).toBe(laufM5([]).length);
    });
  });
}
