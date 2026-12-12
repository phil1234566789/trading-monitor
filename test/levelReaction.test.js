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
  // Philip nannte „bärische reaction gesucht ab 11.12. 09:00 ODER 10:00“; nach seiner Entscheidung „Lass mal mit Toleranz 0 anfangen“
  // („Toleranz ist 0 und der algo soll diesen parameter verwenden“) fehlen 09:00 1,3 und 10:00 0,5 Pip: Berührung erst 11:00 (Hoch 1,29725).
  it('Toleranz 0: Berührung 11:00, Engulfing 14:00', () => {
    const r = hasReactionFromLevel(LEVEL, h1.filter(c => c.time >= B('00:00')), 'bear', { instrument: 'GBPUSD' });
    expect(r).toEqual({ zeit: B('14:00'), beruehrung: B('11:00') });
  });
});

// Philip: „hasReactionFromLevel(input-egal-welches-level-LS-B&R-oder-OB)“. Zone wie beim OB: Berührung = Kerze in der Zone,
// gebrochen = Docht an der fernen Kante (candleInvalidatesOrderBlock).
describe('hasReactionFromLevel mit Zone (OB)', () => {
  const k = (i, open, high, low, close) => ({ time: 1000 + i * 300, open, high, low, close });
  const ZONE = { top: 1.3010, bottom: 1.3000 };
  it('bärische Engulfing nach dem Retest der Zone', () => {
    const c = [k(0, 1.2990, 1.2996, 1.2988, 1.2994), k(1, 1.2994, 1.3004, 1.2992, 1.3002), k(2, 1.3002, 1.3003, 1.2984, 1.2985)];
    expect(hasReactionFromLevel(ZONE, c, 'bear', { instrument: 'GBPUSD' })).toEqual({ zeit: c[2].time, beruehrung: c[1].time });
  });
  it('Docht an der fernen Kante vor der Engulfing: keine Reaktion', () => {
    const c = [k(0, 1.2990, 1.2996, 1.2988, 1.2994), k(1, 1.2994, 1.3010, 1.2992, 1.3002), k(2, 1.3002, 1.3003, 1.2984, 1.2985)];
    expect(hasReactionFromLevel(ZONE, c, 'bear', { instrument: 'GBPUSD' })).toBeNull();
  });
});
