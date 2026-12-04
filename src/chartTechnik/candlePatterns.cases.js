// Fälle der Kerzenmuster aus Philips Beispielen. Format: test/chartTechnikCases.test.js.
import { candleDirection, candleHammer, candlePatternsIn, candleStar } from './index.ts';

// XAUUSD M5, 28.08.2026 15:00–15:40 Berlin (fxcm_candles), vor dem Short-Entry 15:38.
const T0 = Date.parse('2026-08-28T13:00:00Z') / 1000;
const XAU = [
  [4601.72, 4603.63, 4596.1, 4599.24], [4599.24, 4605.34, 4598.77, 4600.28], [4600.28, 4601.09, 4597.59, 4598.98],
  [4598.98, 4599.86, 4593.68, 4598.36], [4598.36, 4601.16, 4596.04, 4601.05], [4601.05, 4604.42, 4599.39, 4603.89],
  [4603.89, 4605.43, 4598.79, 4604.89], [4604.89, 4607.16, 4600.56, 4605.98], [4605.98, 4607.84, 4601.65, 4604.78],
].map(([open, high, low, close], i) => ({ time: T0 + i * 300, open, high, low, close }));
const at = (hhmm) => XAU[(Number(hhmm.slice(0, 2)) - 15) * 12 + Number(hhmm.slice(3)) / 5];
const source = { asset: 'XAUUSD', tf: 'M5' };
// Overlays leiten sich nur aus dem Ergebnis ab: die Seite zeichnet damit Soll (expected) und Ist (Lib) übereinander.
const marks = (times, label) => (results) => ({ markers: times.map((t, i) => ({ time: at(t).time, text: label(results[i]) })) });
const hammerText = (r) => (r ? `Hammer ${r}` : 'kein Hammer');

// Gold-Beispiele aus fxcm_candles mit echter Zeit; Varianten davon sind synthetisch (nur eine Regel verletzt).
const triple = (startIso, rows) => rows.map(([open, high, low, close], i) => ({ time: Date.parse(startIso) / 1000 + i * 300, open, high, low, close }));
const STAR_XAU_1711 = triple('2026-11-17T08:30:00Z', [[3868.6, 3868.72, 3865.89, 3866.33], [3866.33, 3867.82, 3864.51, 3866.12], [3866.12, 3870.17, 3865.56, 3869.87]]);
const NO_STAR_XAU_2411 = triple('2026-11-24T10:55:00Z', [[3623.07, 3629.51, 3621.98, 3629.47], [3629.47, 3629.98, 3626.57, 3628.48], [3628.48, 3628.76, 3623.52, 3624.05]]);
const SYNTH = '2026-01-05T10:00:00Z';
const star = (candles) => candleStar(candles[0], candles[1], candles[2]);
const starText = (r) => ({ bull: 'Morning Star', bear: 'Evening Star' })[r] ?? 'kein Star';
const starMark = (r, candles) => ({ markers: [{ time: candles[0].time, text: starText(r) }] });
const starAt = (hhmm) => (r) => ({ markers: [{ time: at(hhmm).time, text: starText(r) }] });
const flip = (c) => ({ ...c, open: -c.open, close: -c.close, high: -c.low, low: -c.high });
const RED = [3629.4, 3630, 3622.5, 3623], GREEN = [3623, 3628.5, 3622.8, 3628];

const HAMMER = 'Hammer: Körper höchstens 1/3 der Spanne, ein Docht mindestens 60 %, der andere höchstens 25 %. Die Farbe zählt nicht. '
  + 'bull = langer unterer Docht, bear = langer oberer Docht (Philips „bärischer Hammer“).';

export default {
  docs: {
    candleDirection: { text: 'Kerzenfarbe: bull bei Schluss über Eröffnung, bear darunter, null bei Doji.' },
    candleHammer: { text: HAMMER },
    candleStar: {
      text: 'Morning Star (bull): bärische Kerze, kleine Mitte (Körper höchstens halb so groß), bullische Kerze schließt über der Mitte '
        + 'des ersten Körpers. Statt Gap: Körper der Mitte liegt jenseits des Schlusses der ersten, ihr Docht gegen das Muster ist nicht '
        + 'länger als der dafür. Evening Star gespiegelt.',
    },
    candlePatternsIn: { text: 'Alle Hammer und vollständigen Stars in einer Kerzenfolge; ein Star trägt die Zeit seiner ersten Kerze.' },
  },
  cases: [
    {
      fn: 'candleHammer', name: 'Bullischer Hammer 15:15, 15:30, 15:35', source, candles: XAU,
      description: '15:15 zählt trotz roter Kerze, entscheidend ist der lange untere Docht.',
      run: () => ['15:15', '15:30', '15:35'].map((t) => candleHammer(at(t))), expected: ['bull', 'bull', 'bull'],
      overlay: marks(['15:15', '15:30', '15:35'], hammerText),
    },
    {
      fn: 'candleHammer', name: 'Bärischer Hammer 15:05', source, candles: XAU,
      description: 'Grüne Kerze mit langem oberem Docht.',
      run: () => candleHammer(at('15:05')), expected: 'bear',
      overlay: (r) => marks(['15:05'], hammerText)([r]),
    },
    {
      fn: 'candleHammer', name: 'Kein Hammer', source, candles: XAU,
      description: '15:00, 15:10, 15:20, 15:25 haben volle Körper; 15:40 hat einen zu kurzen Docht und einen zu langen Gegendocht.',
      run: () => ['15:00', '15:10', '15:20', '15:25', '15:40'].map((t) => candleHammer(at(t))), expected: [null, null, null, null, null],
      overlay: marks(['15:00', '15:10', '15:20', '15:25', '15:40'], hammerText),
    },
    {
      fn: 'candleDirection', name: 'Farbe 15:15 und 15:05', source, candles: XAU,
      description: 'Die Hammer-Seite folgt nicht der Farbe: 15:15 ist rot (bullischer Hammer), 15:05 grün (bärischer Hammer).',
      run: () => [candleDirection(at('15:15')), candleDirection(at('15:05'))], expected: ['bear', 'bull'],
      overlay: marks(['15:15', '15:05'], (r) => ({ bull: 'grün', bear: 'rot' })[r] ?? 'Doji'),
    },
    {
      fn: 'candleStar', name: 'Morning Star 15:10–15:20', source, candles: XAU,
      run: () => candleStar(at('15:10'), at('15:15'), at('15:20')), expected: 'bull',
      overlay: starAt('15:10'),
    },
    {
      fn: 'candleStar', name: 'Evening Star (15:10–15:20 gespiegelt)', candles: ['15:10', '15:15', '15:20'].map((t) => flip(at(t))),
      description: 'Synthetisch: dieselben drei Kerzen am Nullpunkt gespiegelt (negative Preise).',
      run: star, expected: 'bear', overlay: starMark,
    },
    {
      fn: 'candleStar', name: 'Kein Star: Mitte zu groß (15:05–15:15)', source, candles: XAU,
      run: () => candleStar(at('15:05'), at('15:10'), at('15:15')), expected: null,
      overlay: starAt('15:05'),
    },
    {
      fn: 'candleStar', name: 'Kein Star: dritte schließt nicht über der Mitte (15:15–15:25)', source, candles: XAU,
      run: () => candleStar(at('15:15'), at('15:20'), at('15:25')), expected: null,
      overlay: starAt('15:15'),
    },
    {
      fn: 'candleStar', name: 'Morning Star 17.11. 09:30–09:40', source, candles: STAR_XAU_1711,
      description: 'Doji am Schluss der roten Kerze, Docht unten etwas länger.',
      run: star, expected: 'bull', overlay: starMark,
    },
    {
      fn: 'candleStar', name: 'Kein Evening Star 24.11. 11:55–12:05', source, candles: NO_STAR_XAU_2411,
      description: 'Die Mitte liegt im Körper der grünen Kerze und hat den langen Docht unten (Käufer).',
      run: star, expected: null, overlay: starMark,
    },
    {
      fn: 'candleStar', name: 'Kein Evening Star: Gegendocht länger', candles: triple(SYNTH, [[3623, 3629.5, 3622, 3629.4], [3629.5, 3630.5, 3627.5, 3630], [3630, 3630.2, 3623.5, 3624]]),
      description: 'Synthetisch: Mitte oberhalb des Schlusses, aber Docht unten 2 gegen oben 0,5.',
      run: star, expected: null, overlay: starMark,
    },
    {
      fn: 'candleStar', name: 'Evening Star: gleiche Lage, Docht oben länger', candles: triple(SYNTH, [[3623, 3629.5, 3622, 3629.4], [3629.5, 3631.5, 3629.3, 3630], [3630, 3630.2, 3623.5, 3624]]),
      description: 'Synthetisch: Gegenstück zum Fall davor.',
      run: star, expected: 'bear', overlay: starMark,
    },
    {
      fn: 'candleStar', name: 'Kein Morning Star: Mitte im Körper der roten', candles: triple(SYNTH, [RED, [3624, 3624.2, 3622, 3623.5], GREEN]),
      description: 'Synthetisch: nur die Lage der Mitte ist verletzt.',
      run: star, expected: null, overlay: starMark,
    },
    {
      fn: 'candleStar', name: 'Kein Morning Star: Docht oben länger', candles: triple(SYNTH, [RED, [3622.5, 3624.8, 3622.3, 3622.8], GREEN]),
      description: 'Synthetisch: nur die Docht-Regel ist verletzt.',
      run: star, expected: null, overlay: starMark,
    },
    {
      fn: 'candleStar', name: 'Morning Star: beide Regeln erfüllt', candles: triple(SYNTH, [RED, [3622.8, 3623, 3620.5, 3622.5], GREEN]),
      description: 'Synthetisch: Gegenstück zu den zwei Fällen davor.',
      run: star, expected: 'bull', overlay: starMark,
    },
    {
      fn: 'candlePatternsIn', name: 'Fenster vor dem Entry 15:38', source, candles: XAU.slice(2, 7),
      description: 'Letzte 5 geschlossene M5 bis 15:30: Morning Star und Hammer gegen den Short.',
      run: candlePatternsIn,
      expected: [{ type: 'hammer', side: 'bull', time: at('15:15').time }, { type: 'star', side: 'bull', time: at('15:10').time }, { type: 'hammer', side: 'bull', time: at('15:30').time }],
      overlay: (r) => ({ markers: r.map((p) => ({ time: p.time, text: `${p.type} ${p.side}` })) }),
    },
  ],
};
