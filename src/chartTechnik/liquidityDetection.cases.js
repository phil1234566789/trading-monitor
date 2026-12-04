// Fälle der Liquiditäts-Level (Williams-Fraktal). Format: test/chartTechnikCases.test.js.
import { detectLiquidityLevels, LIQUIDITY_FRACTAL_PERIOD, liquidityTouch } from './index.ts';
import { GBPUSD_M5_2026_09_09 } from './caseCandles/gbpusdM5_2026_09_09.js';

// Synthetisch: je Kerze [high, low], Körper dazwischen.
const T0 = Date.parse('2026-01-05T10:00:00Z') / 1000;
const synth = (rows) => rows.map(([high, low], i) => ({ time: T0 + i * 300, open: low + (high - low) / 3, close: high - (high - low) / 3, high, low }));
const t = (i) => T0 + i * 300;
const RISE_FALL = synth([[10, 7], [11, 8], [12, 9], [13, 10], [14, 11], [15, 12], [16, 13], [20, 17], [17, 14], [16, 13], [15, 12], [21, 18]]);
const EQUAL_BEFORE = synth([[10, 7], [11, 8], [12, 9], [13, 10], [14, 11], [15, 12], [20, 17], [20, 17], [17, 14], [16, 13], [15, 12]]);
const levelsOverlay = ({ highs, lows }) => ({ levels: [...highs, ...lows] });
const brief = ({ highs, lows }) => [...highs, ...lows].map(({ dir, price, pivotTime, touchedTime }) => ({ dir, price, pivotTime, touchedTime }));

const REAL = GBPUSD_M5_2026_09_09.slice(36); // ab 08:00 Berlin
const berlin = (hhmm) => Date.parse(`2026-09-09T${hhmm}:00+02:00`) / 1000;

export default {
  docs: {
    detectLiquidityLevels: {
      text: 'Hoch/Tief als Liquiditäts-Level, wenn es ein Williams-Fraktal ist: die n Kerzen danach strikt niedriger (Tief: höher), '
        + 'die n davor ebenfalls, wobei bis zu 4 direkt vorangehende Kerzen gleich hoch sein dürfen. Das Level gilt als berührt, '
        + 'sobald eine Kerze ab der Bestätigung (n Kerzen nach dem Pivot) den Preis erreicht. Spread-Hour-Kerzen (ignored) fallen vorher weg.',
      link: 'liquidität.md#wo-liegt-liquidität',
    },
    liquidityTouch: { text: 'Kerze berührt ein Level: Hoch-Level bei high ≥ Preis, Tief-Level bei low ≤ Preis. Gleichstand zählt als Berührung.' },
  },
  cases: [
    {
      fn: 'detectLiquidityLevels', name: 'Einzelnes Hoch, später berührt', candles: RISE_FALL,
      description: 'Synthetisch, Periode 2: Hoch 20 mit je zwei niedrigeren Kerzen davor und danach; die letzte Kerze (21) sweept es.',
      run: (c) => brief(detectLiquidityLevels(c, 2)), expected: [{ dir: 1, price: 20, pivotTime: t(7), touchedTime: t(11) }],
      overlay: (_, c) => levelsOverlay(detectLiquidityLevels(c, 2)),
    },
    {
      fn: 'detectLiquidityLevels', name: 'Gleichstand vor dem Pivot zählt', candles: EQUAL_BEFORE,
      description: 'Synthetisch, Periode 2: zwei gleich hohe Hochs 20. Das Level sitzt am zweiten; das erste ist keins, weil danach nicht strikt niedriger kommt.',
      run: (c) => brief(detectLiquidityLevels(c, 2)), expected: [{ dir: 1, price: 20, pivotTime: t(7), touchedTime: null }],
      overlay: (_, c) => levelsOverlay(detectLiquidityLevels(c, 2)),
    },
    {
      fn: 'detectLiquidityLevels', name: 'GBPUSD-Vormittag 09.09.', source: { asset: 'GBPUSD', tf: 'M5' }, candles: REAL,
      description: `Periode ${LIQUIDITY_FRACTAL_PERIOD} wie im Chart. Zwei offene Hochs (09:15, 09:45), das Tief 08:45 wird um 10:00 gesweept.`,
      run: (c) => brief(detectLiquidityLevels(c, LIQUIDITY_FRACTAL_PERIOD)),
      expected: [
        { dir: 1, price: 1.35675, pivotTime: berlin('09:15'), touchedTime: null },
        { dir: 1, price: 1.35648, pivotTime: berlin('09:45'), touchedTime: null },
        { dir: -1, price: 1.35554, pivotTime: berlin('08:45'), touchedTime: berlin('10:00') },
      ],
      overlay: (_, c) => levelsOverlay(detectLiquidityLevels(c, LIQUIDITY_FRACTAL_PERIOD)),
    },
    {
      fn: 'liquidityTouch', name: 'Docht genau am Level', candles: synth([[20, 17]]),
      description: 'Synthetisch: Hoch-Level 20 wird von high = 20 berührt, Level 20,01 nicht; Tief-Level 17 von low = 17.',
      run: (c) => [liquidityTouch(c[0], 20, 1), liquidityTouch(c[0], 20.01, 1), liquidityTouch(c[0], 17, -1)], expected: [true, false, true],
      overlay: (_, c) => ({ levels: [{ dir: 1, price: 20, pivotTime: c[0].time, endTime: c[0].time, touched: true }, { dir: 1, price: 20.01, pivotTime: c[0].time, endTime: c[0].time, touched: false }] }),
    },
  ],
};
