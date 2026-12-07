// Spezifikationstest M5, EUR 16./17.11.2026, asOf 17.11. 01:40 Berlin (MEZ, +01:00). Nie aufweichen.
// Quelle „nur BOS“: Philip auf die Frage, ob auch ein main-CHoCH den Trend wechselt: „Nein, nur BOS“.
// Seit der intern-BOS-Regel (structure2InternBos.test.js) dreht der intern-zickzack an jedem Gegen-BOS; die Swing-Linie bleibt.
// Kerzen aus der forex-candles-Edge-Function (cTrader).
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { analyzeChain, internBos, internRanges, strukturBos } from '../src/chartTechnik/index.ts';

const fixture = name => JSON.parse(fs.readFileSync(new URL(`./fixtures/structure2/${name}.json`, import.meta.url)));
const B = s => Date.parse(`2026-${s}+01:00`) / 1000;
const ch = analyzeChain(fixture('eurusd-2026-11-17'));
const asOf = B('11-17T01:40');
const ranges = internRanges(ch, { tf: 'M5', asOf });
const bos = strukturBos(ch, { tf: 'M5', asOf });
const ibos = internBos(ch, { tf: 'M5', asOf });
const range = (richtung, von) => ranges.find(t => t.richtung === richtung && t.start.zeit === B(von));
const iBosBei = zeit => ibos.find(b => b.zeit === B(zeit));

// Swing: main zeichnet nach 19:10 (Bruch des Tiefs 16:50) keinen BOS mehr. Intern: jeder Wechsel kommt von einem intern-BOS.
describe('EUR M5 17.11. 01:40: nur BOS wechseln den Trend', () => {
  it('19:50: kein Swing-BOS, letzter am Tief 16:50 (Bruch 19:10); intern ↑ ab 19:40 durch BOS am Hoch 19:30', () => {
    expect(bos.at(-1)).toMatchObject({ typ: 'low', zeit: B('11-16T16:50'), bis: B('11-16T19:10') });
    expect(bos.some(b => b.bis === B('11-16T19:50'))).toBe(false);
    expect(range('up', '11-16T19:40')).toBeDefined();
    expect(iBosBei('11-16T19:50')).toMatchObject({ richtung: 'up', level: { zeit: B('11-16T19:30') }, nr: 1 });
  });

  it('21:25: kein Swing-BOS; intern ↓ ab 20:35 durch BOS am Tief 21:00', () => {
    expect(bos.some(b => b.bis === B('11-16T21:25'))).toBe(false);
    expect(range('down', '11-16T20:35')).toBeDefined();
    expect(iBosBei('11-16T21:25')).toMatchObject({ richtung: 'down', level: { zeit: B('11-16T21:00') }, nr: 1 });
  });

  it('01:15: kein Swing-BOS; intern ↓ ab 01:05 durch BOS am Tief 01:00', () => {
    expect(bos.some(b => b.bis === B('11-17T01:15'))).toBe(false);
    expect(range('down', '11-17T01:05')).toBeDefined();
    expect(iBosBei('11-17T01:15')).toMatchObject({ richtung: 'down', level: { zeit: B('11-17T01:00') }, nr: 1 });
  });

  it('00:00: kein Swing-BOS nach 19:10; intern ↑ ab 23:40 durch BOS am Hoch 23:15', () => {
    expect(bos.filter(b => b.bis > B('11-16T19:10'))).toEqual([]);
    expect(range('up', '11-16T23:40')).toBeDefined();
    expect(iBosBei('11-17T00:00')).toMatchObject({ richtung: 'up', level: { zeit: B('11-16T23:15') }, nr: 1 });
  });
});

// Invariante „nur BOS“ für den intern-zickzack: Jeder intern-BOS liegt in einer gleichgerichteten Range, und jede Range
// nach der ersten beginnt mit einem Gegen-BOS. Ist die Bruchkerze selbst das Extrem, an dem die nächste Range beginnt, zählt sie zu beiden.
describe('intern-zickzack: Richtungswechsel nur durch BOS', () => {
  for (const [name, t] of [['eurusd-2026-11-17', '11-17T01:40'], ['eurusd-2026-12-03', '11-24T16:10'], ['eurusd-2026-12-03', '11-27T01:20'], ['eurusd-2026-12-03', '12-03T14:40']]) {
    it(`${name} asOf ${t}`, () => {
      const c = analyzeChain(fixture(name)), a = B(t);
      const rs = internRanges(c, { tf: 'M5', asOf: a });
      const bs = internBos(c, { tf: 'M5', asOf: a }).filter(b => b.zeit >= rs[0].start.zeit);
      expect(bs.length).toBeGreaterThan(0);
      for (const b of bs) expect([rs.findLast(x => x.start.zeit < b.zeit), rs.findLast(x => x.start.zeit <= b.zeit)].map(r => r?.richtung), `BOS ${b.zeit}`).toContain(b.richtung);
      for (const [i, r] of rs.entries()) if (i > 0) expect(bs.some(b => b.richtung === r.richtung && b.nr === 1 && b.zeit >= r.start.zeit)).toBe(true);
    });
  }
});
