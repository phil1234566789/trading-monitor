// Spezifikationstest swing-zickzack (M5): Protected nur durch BOS, ältere Protected bleiben stehen. EUR, Zeiten Berlin (MEZ, +01:00).
// Nie aufweichen. Kerzen aus der forex-candles-Edge-Function (cTrader), ab 12.11., damit die Kette den Chart-Stand vom 23.11. trägt.
// Quellen: Philip zum 23./24.11.: „deswegen ist das 22:05 kein CHOCH“. Zum 19.11. 14:30: „BOS-5 10:15 => protected bildet sich
// bei 10:55, aber wird um 13:00 nach unten gebrochen und wird zu CHOCH: passt! * das protected bei 09:40 steht immernoch / das
// passt so und soll auch so bleiben.“
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { analyzeChain, phaseAt } from '../src/chartTechnik/index.ts';

const B = s => Date.parse(`2026-${s}+01:00`) / 1000;
const M5 = analyzeChain(JSON.parse(fs.readFileSync(new URL('./fixtures/structure2/eurusd-2026-11-24.json', import.meta.url)))).levels.M5;
const chochs = (von, bis) => M5.events.filter(e => e.typ === 'choch' && e.zeit >= B(von) && e.zeit <= B(bis)).map(e => e.zeit);
const lage = t => phaseAt(M5, B(t), { asOf: B(t) });

describe('EUR M5 23./24.11.: das Extrem eines gescheiterten CHoCH-Schenkels wird kein Protected', () => {
  it('CHoCH 20:55 über das Protected High 17:05 bleibt', () => {
    expect(chochs('11-23T20:55', '11-23T20:55')).toEqual([B('11-23T20:55')]);
    expect(lage('11-23T21:00').protected.zeit).toBe(B('11-23T17:05'));
  });

  it('22:05 ist kein Protected: kein CHoCH um 00:00 und 01:55', () => {
    expect(chochs('11-23T21:00', '11-24T02:00')).toEqual([]);
    expect(lage('11-24T00:30').protected.zeit).not.toBe(B('11-23T22:05'));
  });

  it('der Abwärtstrend läuft weiter, Protected ist ein älteres Hoch aus einem BOS', () => {
    expect(lage('11-24T00:30')).toMatchObject({ richtung: 'down', protected: { zeit: B('11-23T16:40') } });
    expect(lage('11-24T07:10').richtung).toBe('down');
  });
});

describe('EUR M5 19.11.: nach dem CHoCH 13:00 steht das Protected Low 09:40 weiter', () => {
  it('14:30: CHoCH 13:00 bricht das Protected Low 10:55 (BOS 10:15)', () => {
    expect(chochs('11-19T13:00', '11-19T13:00')).toEqual([B('11-19T13:00')]);
    expect(lage('11-19T14:30')).toMatchObject({ phase: 'unbestaetigt', protected: { zeit: B('11-19T10:55') } });
  });

  it('CHoCH gescheitert: wieder Protected Low 09:40 statt des Schenkel-Hochs', () => {
    expect(lage('11-19T16:00')).toMatchObject({ richtung: 'up', protected: { zeit: B('11-19T09:40') } });
  });
});
