// Spezifikationstest Engulfing und Reaktion vom Level. Philips Beispiel, nie aufweichen. Zeiten Berlin (MEZ).
// Philip: „neue allgemeine funktion: hasReactionFromLevel(input-egal-welches-level-LS-B&R-oder-OB) · prüft ob ab berührung des Levels
// eine ENGULFING Candle entstand. => Also brauch ma auch eine engulfing Lib Funktion. Dafür müssen nur zwei Candles miteinander verglichen werden.“
// Kerzen: GBP 1H wie test/breakRetest.test.js.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { isEngulfing, hasReactionFromLevel } from '../src/chartTechnik/index.ts';
import { replayKerzen } from './helpers/replay.js';

const gbp = JSON.parse(fs.readFileSync(new URL('./fixtures/breakRetest/gbpusd-2026-12-11.json', import.meta.url)));
const B = s => Date.parse(`2026-12-11T${s}+01:00`) / 1000;
const T = B('23:00'), h1 = replayKerzen(gbp['1h'], T, '1h');
const k = s => h1.findIndex(c => c.time === B(s));
const eng = s => isEngulfing(h1[k(s) - 1], h1[k(s)], 'bear');
// Level 09.12. 20:00 (1H-Tief 1,29706, nach unten gebrochen, jetzt Widerstand): bärische Reaktion gesucht.
const LEVEL = { preis: 1.29706, zeit: Date.parse('2026-12-09T20:00+01:00') / 1000 };

describe('isEngulfing, GBP 1H 11.12. (bärisch)', () => {
  it('10:00 nicht: „schließt nicht tiefer als der tiefste Preis der 09:00 candle“', () => expect(eng('10:00')).toBe(false));
  it('11:00 nicht: „selber grund“', () => expect(eng('11:00')).toBe(false));
  it('12:00 nicht: „doji candle … kein guter bärischer starker kerzenkörper“', () => expect(eng('12:00')).toBe(false));
  it('13:00 nicht: „weil sie grün ist“', () => expect(eng('13:00')).toBe(false));
  it('14:00: „schließt unter dem tiefsten Preis der vorigen candle und keine große wick unten“', () => expect(eng('14:00')).toBe(true));
});

describe('hasReactionFromLevel, GBP 1H Level 09.12. 20:00', () => {
  it('„bärische reaction gesucht ab 11.12. 09:00 ODER 10:00“ → Engulfing 14:00', () => {
    const r = hasReactionFromLevel(LEVEL, h1.filter(c => c.time >= B('00:00')), 'bear', { instrument: 'GBPUSD' });
    expect(r?.zeit).toBe(B('14:00'));
    expect([B('09:00'), B('10:00')]).toContain(r.beruehrung);
  });
});
