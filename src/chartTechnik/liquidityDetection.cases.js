// Fälle der Liquiditäts-Level (Williams-Fraktal). Format: test/chartTechnikCases.test.js.
import { detectLiquidityLevels, LIQUIDITY_FRACTAL_PERIOD, liquidityTouch, lsInducementTier } from './index.ts';
import { GBPUSD_M5_2026_09_09 } from './caseCandles/gbpusdM5_2026_09_09.js';

// Synthetisch: je Kerze [high, low], Körper dazwischen.
const T0 = Date.parse('2026-01-05T10:00:00Z') / 1000;
const synth = (rows) => rows.map(([high, low], i) => ({ time: T0 + i * 300, open: low + (high - low) / 3, close: high - (high - low) / 3, high, low }));
const t = (i) => T0 + i * 300;
const RISE_FALL = synth([[10, 7], [11, 8], [12, 9], [13, 10], [14, 11], [15, 12], [16, 13], [20, 17], [17, 14], [16, 13], [15, 12], [21, 18]]);
const EQUAL_BEFORE = synth([[10, 7], [11, 8], [12, 9], [13, 10], [14, 11], [15, 12], [20, 17], [20, 17], [17, 14], [16, 13], [15, 12]]);
// Overlay aus dem Ergebnis (brief), damit die Seite Soll und Ist zeichnen kann.
const levelsOverlay = (levels, candles) => ({ levels: levels.map((l) => ({ ...l, touched: l.touchedTime != null, endTime: l.touchedTime ?? candles.at(-1).time })) });
const brief = ({ highs, lows }) => [...highs, ...lows].map(({ dir, price, pivotTime, touchedTime }) => ({ dir, price, pivotTime, touchedTime }));

// Touch-Fälle: die geprüften Level sind Eingaben und gehören ins Bild, über alle drei Kerzen; 20 und 20,01 brauchen einen feinen Maßstab.
const TOUCH_CHART = { symbol: 'XAUUSD', pricePerPx: 0.0003 };
const touchLevels = (levels) => (r, c) => ({ levels: levels.map(([dir, price], i) => ({ dir, price, pivotTime: c[0].time, endTime: c.at(-1).time, touched: r[i] })) });

const REAL = GBPUSD_M5_2026_09_09.slice(36); // ab 08:00 Berlin
const berlin = (hhmm) => Date.parse(`2026-09-09T${hhmm}:00+02:00`) / 1000;
// Inducement-Fälle: Berlin-Zeit mit Offset.
const B = (s) => Date.parse(s) / 1000;

export default {
  docs: {
    lsInducementTier: {
      text: 'Inducement-Stufe eines 4h-/1h-LS nach dem Alter des gesweepten Levels beim Sweep, in Handelstagen ohne Wochenende: '
        + 'unter 1 Tag Minor, 1 bis unter 5 Medium, ab 5 Major.',
      link: 'liquidität.md#inducement--klassifizierung-nach-alter',
    },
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
      overlay: levelsOverlay,
    },
    {
      fn: 'detectLiquidityLevels', name: 'Gleichstand vor dem Pivot zählt', candles: EQUAL_BEFORE,
      description: 'Synthetisch, Periode 2: zwei gleich hohe Hochs 20. Das Level sitzt am zweiten; das erste ist keins, weil danach nicht strikt niedriger kommt.',
      run: (c) => brief(detectLiquidityLevels(c, 2)), expected: [{ dir: 1, price: 20, pivotTime: t(7), touchedTime: null }],
      overlay: levelsOverlay,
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
      overlay: levelsOverlay,
    },
    {
      fn: 'liquidityTouch', name: 'Docht genau am Hoch-Level', candles: synth([[19.97, 19.93], [20, 19.95], [19.98, 19.94]]), chart: TOUCH_CHART,
      description: 'Synthetisch: geprüft wird die mittlere Kerze. Hoch-Level 20 wird von high = 20 berührt, Level 20,01 nicht.',
      run: (c) => [liquidityTouch(c[1], 20, 1), liquidityTouch(c[1], 20.01, 1)], expected: [true, false],
      overlay: touchLevels([[1, 20], [1, 20.01]]),
    },
    {
      fn: 'liquidityTouch', name: 'Docht genau am Tief-Level', candles: synth([[17.06, 17.02], [17.05, 17], [17.07, 17.03]]), chart: TOUCH_CHART,
      description: 'Synthetisch: geprüft wird die mittlere Kerze. Tief-Level 17 wird von low = 17 berührt.',
      run: (c) => [liquidityTouch(c[1], 17, -1)], expected: [true],
      overlay: touchLevels([[-1, 17]]),
    },
    { fn: 'lsInducementTier', name: 'Minor: am selben Tag gesweept', description: 'Hoch Di 10:00, Sweep Di 18:00 Berlin, 8 h.',
      run: () => lsInducementTier(B('2026-09-29T10:00+02:00'), B('2026-09-29T18:00+02:00')), expected: 'minor' },
    { fn: 'lsInducementTier', name: 'Medium: EURUSD-Hoch 1,1374', description: 'Hoch Di 29.09. 00:00, Sweep Mi 30.09. 14:00 Berlin, rund 1,6 Handelstage.',
      run: () => lsInducementTier(B('2026-09-29T00:00+02:00'), B('2026-09-30T14:00+02:00')), expected: 'medium' },
    { fn: 'lsInducementTier', name: 'Major: Montagmittag bis Mittwoch der Folgewoche', description: 'Kalendarisch 9 Tage, ohne Wochenende 7 Handelstage.',
      run: () => lsInducementTier(B('2026-09-28T12:00+02:00'), B('2026-10-07T12:00+02:00')), expected: 'major' },
    { fn: 'lsInducementTier', name: 'Wochenende zählt nicht', description: 'Fr 22:00 bis Mo 10:00 Berlin: kalendarisch 2,5 Tage, gezählt 12 h, Minor. Fr 12:00 bis Mo 12:00: gezählt 1 Tag, Medium.',
      run: () => [lsInducementTier(B('2026-10-02T22:00+02:00'), B('2026-10-05T10:00+02:00')), lsInducementTier(B('2026-10-02T12:00+02:00'), B('2026-10-05T12:00+02:00'))], expected: ['minor', 'medium'] },
  ],
};
