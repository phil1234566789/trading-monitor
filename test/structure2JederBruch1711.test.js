// Spezifikationstest Variante jederBos (M5), EUR 16./17.11.2026, asOf 17.11. 01:40 Berlin (MEZ, +01:00). Nie aufweichen.
// Quelle „nur BOS“: Philip auf die Frage, ob auch ein main-CHoCH den Trend wechselt: „Nein, nur BOS“.
// Kerzen aus der forex-candles-Edge-Function (cTrader).
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { analyzeChain, internRanges, strukturBos } from '../src/chartTechnik/index.ts';

const fixture = name => JSON.parse(fs.readFileSync(new URL(`./fixtures/structure2/${name}.json`, import.meta.url)));
const B = s => Date.parse(`2026-${s}+01:00`) / 1000;
const ch = analyzeChain(fixture('eurusd-2026-11-17'));
const asOf = B('11-17T01:40');
const ranges = internRanges(ch, { tf: 'M5', asOf });
const bos = strukturBos(ch, { tf: 'M5', asOf });
const range = (richtung, von) => ranges.find(t => t.richtung === richtung && t.start.zeit === B(von));
const bosBei = bis => bos.find(b => b.bis === B(bis));

// Nummern der BOS-Linien zählt main je Schenkel (strukturBos), nicht der intern-zickzack.
// main zeichnet nach 19:10 (Bruch des Tiefs 16:50) keinen BOS mehr: Der Downtrend ab dem Hoch 16:15 trägt bis 01:40.
describe('EUR M5 17.11. 01:40: nur BOS wechseln den Trend', () => {
  const nachBos = ranges.filter(t => t.start.zeit > B('11-16T16:15'));

  it('19:50: kein Uptrend, Downtrend ab 16:15, letzter BOS am Tief 16:50 (Bruch 19:10)', () => {
    expect(ranges.at(-1)).toMatchObject({ richtung: 'down', start: { typ: 'high', zeit: B('11-16T16:15') } });
    expect(bos.at(-1)).toMatchObject({ typ: 'low', zeit: B('11-16T16:50'), bis: B('11-16T19:10') });
    expect(bosBei('11-16T19:50')).toBeUndefined();
  });

  it('21:25: kein neuer Downtrend, kein BOS', () => {
    expect(range('down', '11-16T20:35')).toBeUndefined();
    expect(bosBei('11-16T21:25')).toBeUndefined();
  });

  it('01:15: kein neuer Downtrend, kein BOS', () => {
    expect(range('down', '11-17T01:05')).toBeUndefined();
    expect(bosBei('11-17T01:15')).toBeUndefined();
  });

  it('00:00: kein Uptrend, kein BOS nach 19:10', () => {
    expect(nachBos).toEqual([]);
    expect(bos.filter(b => b.bis > B('11-16T19:10'))).toEqual([]);
  });
});

// Invariante: Ein BOS widerspricht nie der Trend-Range, in der seine Bruchkerze liegt. Ist die Bruchkerze selbst das Extrem,
// an dem der nächste Trend beginnt, gehört sie noch zum alten (deshalb start < bis).
describe('jederBos: jedes BOS liegt in einer gleichgerichteten Trend-Range', () => {
  for (const [name, t] of [['eurusd-2026-11-17', '11-17T01:40'], ['eurusd-2026-12-03', '11-24T16:10'], ['eurusd-2026-12-03', '11-27T01:20'], ['eurusd-2026-12-03', '12-03T14:40']]) {
    it(`${name} asOf ${t}`, () => {
      const c = analyzeChain(fixture(name)), a = B(t);
      const rs = internRanges(c, { tf: 'M5', asOf: a });
      const bs = strukturBos(c, { tf: 'M5', asOf: a }).filter(b => b.bis > rs[0].start.zeit);
      expect(bs.length).toBeGreaterThan(0);
      for (const b of bs) {
        const r = rs.findLast(x => x.start.zeit < b.bis);
        expect({ bis: b.bis, richtung: r.richtung }).toEqual({ bis: b.bis, richtung: b.typ === 'high' ? 'up' : 'down' });
      }
    });
  }
});
