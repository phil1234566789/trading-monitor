// Spezifikationstest Variante jederBruch (M5), EUR 16./17.11.2026, asOf 17.11. 01:40 Berlin (MEZ, +01:00). Nie aufweichen.
// Philip zu a (Bruch gegen das jüngste Hoch/Tief) und b (Ursprung nie vor dem zuletzt gebrochenen Pivot): „Ja, a + b“.
// Kerzen aus der forex-candles-Edge-Function (cTrader).
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { analyzeChain, strukturAnalyse, strukturBos } from '../src/chartTechnik/index.ts';

const fixture = name => JSON.parse(fs.readFileSync(new URL(`./fixtures/structure2/${name}.json`, import.meta.url)));
const B = s => Date.parse(`2026-${s}+01:00`) / 1000;
const ch = analyzeChain(fixture('eurusd-2026-11-17'));
const asOf = B('11-17T01:40');
const ranges = strukturAnalyse(ch, { tf: 'M5', asOf }).ranges;
const bos = strukturBos(ch, { tf: 'M5', asOf });
const range = (richtung, von) => ranges.find(t => t.richtung === richtung && t.start.zeit === B(von));
const bosBei = bis => bos.find(b => b.bis === B(bis));

describe('EUR M5 17.11. 01:40: Trend wechselt bei jedem Bruch', () => {
  it('19:50: Uptrend ab 19:40, BOS-1 am Hoch 19:30', () => {
    expect(range('up', '11-16T19:40')).toBeTruthy();
    expect(bosBei('11-16T19:50')).toMatchObject({ typ: 'high', zeit: B('11-16T19:30'), nr: 1 });
  });

  it('21:25: Downtrend ab 20:35', () => {
    expect(range('down', '11-16T20:35')).toBeTruthy();
    expect(bosBei('11-16T21:25')).toMatchObject({ typ: 'low', nr: 1 });
  });

  it('01:15: Downtrend ab 01:05', () => {
    expect(range('down', '11-17T01:05')).toBeTruthy();
    expect(bosBei('11-17T01:15')).toMatchObject({ typ: 'low', nr: 1 });
  });

  // Nur Charakterisierung: weicht von der Vorhersage „Uptrend ab 23:00, BOS 23:15 und 00:00“ ab, Philip entscheidet.
  // Regel b: 23:00 liegt vor dem zuletzt gebrochenen Tief 23:15 (Bruch 23:35). Regel a: um 01:00 ist 00:15 das jüngste Hoch.
  it('00:00: Uptrend ab 23:40, BOS-1 am Hoch 23:15, BOS-2 am Hoch 00:15 (Charakterisierung)', () => {
    expect(range('up', '11-16T23:40')).toBeTruthy();
    expect(bosBei('11-17T00:00')).toMatchObject({ typ: 'high', zeit: B('11-16T23:15'), nr: 1 });
    expect(bosBei('11-17T01:00')).toMatchObject({ typ: 'high', zeit: B('11-17T00:15'), nr: 2 });
  });
});

// Invariante: Ein BOS widerspricht nie der Trend-Range, in der seine Bruchkerze liegt. Ist die Bruchkerze selbst das Extrem,
// an dem der nächste Trend beginnt, gehört sie noch zum alten (deshalb start < bis).
describe('jederBruch: jedes BOS liegt in einer gleichgerichteten Trend-Range', () => {
  for (const [name, t] of [['eurusd-2026-11-17', '11-17T01:40'], ['eurusd-2026-12-03', '11-24T16:10'], ['eurusd-2026-12-03', '11-27T01:20'], ['eurusd-2026-12-03', '12-03T14:40']]) {
    it(`${name} asOf ${t}`, () => {
      const c = analyzeChain(fixture(name)), a = B(t);
      const rs = strukturAnalyse(c, { tf: 'M5', asOf: a }).ranges;
      const bs = strukturBos(c, { tf: 'M5', asOf: a }).filter(b => b.bis >= rs[0].start.zeit);
      expect(bs.length).toBeGreaterThan(0);
      for (const b of bs) {
        const r = rs.findLast(x => x.start.zeit < b.bis);
        expect({ bis: b.bis, richtung: r.richtung }).toEqual({ bis: b.bis, richtung: b.typ === 'high' ? 'up' : 'down' });
      }
    });
  }
});
