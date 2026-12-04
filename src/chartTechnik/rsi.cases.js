// Fälle der RSI-Divergenz. Format: test/chartTechnikCases.test.js.
import { detectRsiDivergence, isSwingHigh, isSwingLow } from './index.ts';
import { GBPUSD_M5_2026_09_09 } from './caseCandles/gbpusdM5_2026_09_09.js';

const berlin = (hhmm) => Date.parse(`2026-09-09T${hhmm}:00+02:00`) / 1000;
const T0 = Date.parse('2026-01-05T10:00:00Z') / 1000;
const closes = (list) => list.map((close, i) => ({ time: T0 + i * 300, open: close, high: close + 0.2, low: close - 0.2, close }));
const rounded = (divs) => divs.map((d) => ({ ...d, fromRsi: Math.round(d.fromRsi * 10) / 10, toRsi: Math.round(d.toRsi * 10) / 10 }));

export default {
  docs: {
    detectRsiDivergence: {
      text: 'Klassische Divergenz auf dem Schlusskurs: ein Swing-Hoch (3 niedrigere Schlüsse je Seite) mit höherem Preis, aber tieferem RSI(14) '
        + 'als die härteste Referenz der letzten 100 Kerzen (bärisch), Tief gespiegelt (bullisch). Mindestens ein Punkt im Extrembereich '
        + '(≥ 70 bzw. ≤ 30), dazwischen kein Ausflug in den Gegen-Extrembereich. Je Richtung nur die neueste.',
      link: 'rsi.md#divergenzen',
    },
    isSwingHigh: { text: 'Swing-Hoch auf dem Schlusskurs: n Kerzen davor und danach schließen strikt tiefer. Gleichstand bricht den Swing.' },
    isSwingLow: { text: 'Swing-Tief auf dem Schlusskurs: n Kerzen davor und danach schließen strikt höher.' },
  },
  cases: [
    {
      fn: 'detectRsiDivergence', name: 'Bärische Divergenz 07:25 → 09:10', source: { asset: 'GBPUSD', tf: 'M5' }, candles: GBPUSD_M5_2026_09_09,
      description: 'RSI auf dem Ausschnitt ab 05:00 gerechnet: Preis höher (1,35531 → 1,35651), RSI tiefer (75,3 → 69,8).',
      run: (c) => rounded(detectRsiDivergence(c)),
      expected: [{ type: 'bearish', fromTime: berlin('07:25'), toTime: berlin('09:10'), fromPrice: 1.35531, toPrice: 1.3565099999999999, fromRsi: 75.3, toRsi: 69.8 }],
      overlay: (_, c) => ({ divergences: detectRsiDivergence(c) }),
    },
    {
      fn: 'isSwingHigh', name: 'Swing-Hoch braucht strikt tiefere Nachbarn', candles: closes([1, 2, 3, 5, 3, 2, 1, 3, 5, 5, 3, 2, 1, 0]),
      description: 'Synthetisch, Periode 3: Schluss 5 an Kerze 3 ist ein Swing; die zwei gleichen Schlüsse 5 an Kerze 8 und 9 sind keiner.',
      run: (c) => [isSwingHigh(c, 3, 3), isSwingHigh(c, 8, 3), isSwingHigh(c, 9, 3)], expected: [true, false, false],
      overlay: (_, c) => ({ markers: [{ time: c[3].time, text: 'Swing' }, { time: c[8].time, text: 'kein Swing' }] }),
    },
    {
      fn: 'isSwingLow', name: 'Swing-Tief am Rand braucht volle Nachbarn', candles: closes([5, 4, 3, 1, 3, 4, 5, 4, 2]),
      description: 'Synthetisch, Periode 3: Kerze 3 ist ein Swing-Tief; Kerze 8 nicht, weil danach keine Kerzen mehr kommen.',
      run: (c) => [isSwingLow(c, 3, 3), isSwingLow(c, 8, 3)], expected: [true, false],
      overlay: (_, c) => ({ markers: [{ time: c[3].time, text: 'Swing' }, { time: c[8].time, text: 'offen' }] }),
    },
  ],
};
