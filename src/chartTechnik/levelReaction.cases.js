// Fälle Engulfing und Reaktion vom Level. Format: test/chartTechnikCases.test.js. Spezifikation: test/levelReaction.test.js.
import { candleBodyBeatsCounterWick, isEngulfing, hasReactionFromLevel } from './index.ts';
import { GBPUSD_H1_2026_12_11 } from './caseCandles/gbpusdH1_2026_12_11.js';

const berlin = (hhmm) => Date.parse(`2026-12-11T${hhmm}:00+01:00`) / 1000;
const ZEITEN = ['10:00', '11:00', '12:00', '13:00', '14:00'];
const at = (c, hhmm) => c.findIndex((k) => k.time === berlin(hhmm));
const source = { asset: 'GBPUSD', tf: '1H' };

export default {
  docs: {
    candleBodyBeatsCounterWick: { text: 'Starke Kerze (M-OB-Stärke-Regel): Körper größer als der Docht der Gegenseite, bärisch der untere, bullisch der obere.',
      link: 'orderblöcke.md#stärke-regel-gültigkeit' },
    isEngulfing: { text: 'Engulfing aus zwei Kerzen: die zweite hat die Farbe der Richtung, schließt jenseits des Extrems der ersten (bärisch unter deren Tief) '
      + 'und ist stark (Körper größer als der Gegen-Docht).' },
    hasReactionFromLevel: { text: 'Reaktion vom Level (LS, B&R, OB): ab der ersten Berührung (Docht bis 0,5 Pip davor) die erste Engulfing-Kerze in Reaktionsrichtung. '
      + 'Kommt vorher ein Schluss jenseits des Levels, gibt es keine Reaktion.' },
  },
  cases: [
    {
      fn: 'isEngulfing', name: 'GBP 1H 11.12.: nur 14:00 ist bärisch engulfing', source, candles: GBPUSD_H1_2026_12_11,
      description: '10:00 und 11:00 schließen nicht unter dem Tief davor, 12:00 ist ein Doji, 13:00 ist grün, 14:00 schließt unter 13:00 ohne großen unteren Docht.',
      run: (c) => ZEITEN.map((t) => isEngulfing(c[at(c, t) - 1], c[at(c, t)], 'bear')), expected: [false, false, false, false, true],
      overlay: (r) => ({ markers: ZEITEN.filter((_, i) => r[i]).map((t) => ({ time: berlin(t), text: 'Engulfing' })) }),
    },
    {
      fn: 'candleBodyBeatsCounterWick', name: 'GBP 1H 11.12.: Doji 12:00 schwach, 14:00 stark', source, candles: GBPUSD_H1_2026_12_11,
      description: '12:00: Körper 0,6 Pip, unterer Docht 6 Pip. 14:00: Körper 20 Pip, unterer Docht 0,8 Pip.',
      run: (c) => ['12:00', '14:00'].map((t) => candleBodyBeatsCounterWick(c[at(c, t)], 'bear')), expected: [false, true],
    },
    {
      fn: 'hasReactionFromLevel', name: 'GBP 1H Level 1,29706 (09.12. 20:00): Berührung 10:00, Reaktion 14:00', source, candles: GBPUSD_H1_2026_12_11,
      description: '09:00 fehlt 1,3 Pip, 10:00 nur 0,5 Pip und zählt als Berührung. Die erste bärische Engulfing danach ist 14:00.',
      run: (c) => hasReactionFromLevel({ preis: 1.29706 }, c, 'bear', { instrument: 'GBPUSD' }),
      expected: { zeit: berlin('14:00'), beruehrung: berlin('10:00') },
      overlay: (r) => ({ levels: [{ dir: 1, price: 1.29706, pivotTime: berlin('00:00'), endTime: berlin('16:00'), touched: !!r }],
        markers: r ? [{ time: r.beruehrung, text: 'Berührung' }, { time: r.zeit, text: 'Engulfing' }] : [] }),
    },
  ],
};
