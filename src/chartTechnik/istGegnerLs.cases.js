// Fälle Gegner-LS (istGegnerLs), Format: test/chartTechnikCases.test.js. Kerzen wie bei den M5-LS-Beispielen; Trend und LS kommen aus
// strukturAnalyse mit demselben Stand, wie in der M5 Analyse im Chart.
import { istGegnerLs, strukturAnalyse, analyzeChain, candlesKnownAt } from './index.ts';
import { M5_LS_KERZEN } from './caseCandles/m5LsBeispiele.js';

const B = (s) => Date.parse(`2026-12-${s}+01:00`) / 1000;
const kerzen = (s, stand) => candlesKnownAt(M5_LS_KERZEN[s].map(([time, open, high, low, close]) => ({ time, open, high, low, close })), stand, 300, Infinity);
const uhr = (s) => `${s.slice(0, 2)}.12. ${s.slice(3)}`;

// [Asset, Replay, M5-Trend, LS-Seite, Level-Zeit, Level, Sweep, Gegner]
const BEISPIELE = [
  ['XAUUSD', '04T18:50', 'up', 'high', '03T16:10', 3772.01, '04T18:20', true],
  ['XAUUSD', '07T03:15', 'down', 'low', '04T19:20', 3754.99, '07T02:50', true],
  ['GBPUSD', '04T06:55', 'down', 'low', '03T10:05', 1.29522, '04T06:35', true],
  ['GBPUSD', '04T15:55', 'up', 'high', '03T02:30', 1.3, '04T14:30', true],
  ['GBPUSD', '09T08:00', 'down', 'low', '08T09:40', 1.29812, '08T13:15', true],
  // Dieselben LS nach der Trendwende: kein Gegner mehr.
  ['XAUUSD', '04T19:05', 'down', 'high', '03T16:10', 3772.01, '04T18:20', false],
  ['GBPUSD', '09T12:00', 'up', 'low', '08T09:40', 1.29812, '08T13:15', false],
  ['XAUUSD', '07T07:00', 'down', 'high', '07T03:10', 3777.22, '07T04:00', false],
  ['XAUUSD', '10T15:00', 'up', 'low', '10T10:20', 3759.43, '10T10:55', false],
];

const fall = ([s, replay, trend, typ, zeit, preis, sweep, gegner]) => {
  const stand = B(replay), hoch = typ === 'high';
  return { fn: 'istGegnerLs', source: { asset: s, tf: 'M5' }, candles: kerzen(s, stand), chart: { barSpacing: 3 }, expected: { trend, gegner },
    name: `${gegner ? 'Gegner' : 'kein Gegner'} · ${s.slice(0, 3)} geholtes ${hoch ? 'Hoch' : 'Tief'} ${uhr(zeit)}, Replay ${uhr(replay)}`,
    description: `Sweep ${uhr(sweep)}, M5 im ${trend === 'up' ? 'Uptrend' : 'Downtrend'}. Das geholte ${hoch ? 'Hoch spricht für Short' : 'Tief spricht für Long'}, also ${gegner ? 'gegen' : 'für'} den Trend.`,
    run: (c) => {
      const a = strukturAnalyse(analyzeChain({ instrument: s, '5m': c }), { tf: 'M5', asOf: c.at(-1).time + 300 });
      const ls = a.ls.find((l) => l.typ === typ && l.zeit === B(zeit) && l.preis === preis && l.sweepZeit === B(sweep));
      return { trend: a.trend, gegner: ls ? istGegnerLs(ls, a.trend) : null };
    },
    overlay: (r) => ({ levels: [{ dir: hoch ? 1 : -1, price: preis, pivotTime: B(zeit), endTime: B(sweep), touched: true }],
      markers: [{ time: B(sweep), text: r.gegner ? 'Gegner-LS' : 'LS' }] }) };
};

export default {
  docs: {
    istGegnerLs: {
      text: 'Gegner-LS: ein LS gegen den Trend (in der M5 Analyse der M5-Trend). Im Downtrend ist es ein geholtes Tief, im Uptrend ein geholtes Hoch. Ohne Trend gibt es keinen Gegner. Ob der LS überhaupt gilt, entscheidet vorher die Analyse. Die M5 Analyse zeichnet ihn in eigener Farbe und dicker.',
    },
  },
  cases: BEISPIELE.map(fall),
};
