// Fälle der OB-Erkennung. Format: test/chartTechnikCases.test.js.
import { candleInvalidatesOrderBlock, candleTouchesOrderBlock, detectOrderBlocks, orderBlockLifecycle, orderBlockHinter } from './index.ts';
import { GBPUSD_M5_2026_09_09 } from './caseCandles/gbpusdM5_2026_09_09.js';

// Bullische FVG zwischen c1.high (1,30000) und cur.low, Größe in Pips (vorher nur test/m15OrderBlocks.test.js).
const T0 = Date.parse('2026-01-05T10:00:00Z') / 1000;
function bullFvg(gapPips) {
  const low = 1.3 + gapPips * 0.0001;
  return [
    { time: T0, open: 1.2999, high: 1.29995, low: 1.2998, close: 1.2999 },
    { time: T0 + 900, open: 1.2999, high: 1.3, low: 1.2998, close: 1.29995 },
    { time: T0 + 1800, open: 1.29995, high: low + 0.0004, low: 1.2999, close: low + 0.0003 },
    { time: T0 + 2700, open: low + 0.0003, high: low + 0.0008, low, close: low + 0.0006 },
  ];
}
const FVG_11_ZONES = [{ dir: 1, startTime: T0 + 1800, endTime: T0 + 2700, bottom: 1.2999, top: 1.3, touched: false, invalidated: false }];
const brief = (zones) => zones.map(({ dir, startTime, endTime, bottom, top, touched, invalidated }) => ({ dir, startTime, endTime, bottom, top, touched, invalidated }));
// Overlays aus dem Ergebnis, damit die Seite IST und SOLL zeichnen kann.
const zonesOf = (tf) => (zones) => ({ zones: zones.map((z) => ({ ...z, timeframe: tf.toUpperCase() })) });
const candleMarks = (yes, no) => (r, c) => ({ markers: c.map((x, i) => ({ time: x.time, text: r[i] ? yes : no })) });

const REAL = GBPUSD_M5_2026_09_09.slice(36); // ab 08:00 Berlin
const berlin = (hhmm) => Date.parse(`2026-09-09T${hhmm}:00+02:00`) / 1000;
const ZONE = { dir: 1, bottom: 1.3, top: 1.301, startTime: T0 };
const k = (i, open, high, low, close) => ({ time: T0 + i * 300, open, high, low, close });
// Lebenslauf: frei über der Zone, Retest, Bruch, danach wieder in der Zone (zählt nicht mehr).
const LIFE = [k(0, 1.3015, 1.302, 1.3012, 1.3018), k(1, 1.3018, 1.3019, 1.3008, 1.3015), k(2, 1.3015, 1.3016, 1.2995, 1.2998), k(3, 1.2998, 1.3005, 1.2996, 1.3003)];
const lifeOverlay = (r) => { const l = r.at(-1); return { zones: [{ ...ZONE, endTime: l.brokenAt ?? l.touchedAt ?? T0 + 900 }],
  markers: [l.touchedAt != null && { time: l.touchedAt, text: 'Retest' }, l.brokenAt != null && { time: l.brokenAt, text: 'gebrochen' }].filter(Boolean) }; };
const TOUCH = [k(0, 1.3005, 1.3012, 1.2998, 1.3011), k(1, 1.3014, 1.3016, 1.3011, 1.3013), k(2, 1.3013, 1.3015, 1.3, 1.3004), k(3, 1.3004, 1.3006, 1.29995, 1.3001)];

export default {
  docs: {
    orderBlockHinter: {
      text: 'Bei mehreren OBs zählt der hintere: Short der obere, Long der untere. Hinten liegt der OB mit der ferneren fernen Kante, bei gleicher ferner Kante der mit der ferneren nahen Kante.',
    },
    detectOrderBlocks: {
      text: 'OB = Zone, die eine FVG hinterlässt: bullisch, wenn das Tief der aktuellen Kerze über dem Hoch von c1 liegt. Zone von der '
        + 'c1-Kante bis zur Gegenkante von c2 (M1–M5 über c1, c2 und die Kerze davor). Mindestlücke je Zeitebene (Forex in Pips: '
        + 'FOREX_MIN_FVG_PIPS). Danach je Kerze touched (Kurs in der Zone) und invalidated (Docht jenseits der Gegenkante).',
      link: 'orderblöcke.md#allgemeines-zu-orderblöcken',
    },
    candleTouchesOrderBlock: { text: 'Kerze berührt die Zone, sobald sich ihre Spanne mit der Zone überschneidet (Kante zählt).' },
    candleInvalidatesOrderBlock: { text: 'Bullischer OB ist ungültig, sobald ein Tief die Unterkante erreicht oder unterschreitet; bärisch gespiegelt. Die Kante selbst zählt schon.' },
    orderBlockLifecycle: {
      text: 'Zustand eines OB bis asOf: unberührt, berührt (erste Berührung = Retest) oder invalidiert (erste Kerze jenseits der Gegenkante). '
        + 'Invalidiert gewinnt: die brechende Kerze ist kein Retest, danach zählt keine Kerze mehr. Nur geschlossene Kerzen bis asOf.',
      link: 'orderblöcke.md#allgemeines-zu-orderblöcken',
    },
  },
  cases: [
    {
      fn: 'detectOrderBlocks', name: 'M15: 0,9 Pip FVG ist zu klein', candles: bullFvg(0.9),
      description: 'Synthetisch: 15M-Mindestlücke 1 Pip.', run: (c) => brief(detectOrderBlocks(c, '15M')), expected: [], overlay: zonesOf('15M'),
    },
    {
      fn: 'detectOrderBlocks', name: 'M15: 1,1 Pip FVG bildet einen OB', candles: bullFvg(1.1),
      description: 'Synthetisch: gleiche Kerzen, Lücke knapp über 1 Pip.', run: (c) => brief(detectOrderBlocks(c, '15M')), expected: FVG_11_ZONES, overlay: zonesOf('15M'),
    },
    {
      fn: 'detectOrderBlocks', name: 'GBPUSD-Vormittag 09.09.', source: { asset: 'GBPUSD', tf: 'M5' }, candles: REAL,
      description: 'Sechs M5-OBs zwischen 08:00 und 10:55; die zwei Long-OBs werden später invalidiert, der Short-OB 09:20 nur angelaufen.',
      run: (c) => brief(detectOrderBlocks(c, '5m')),
      expected: [
        { dir: 1, startTime: berlin('08:15'), endTime: berlin('10:00'), bottom: 1.3552199999999999, top: 1.3557, touched: true, invalidated: true },
        { dir: 1, startTime: berlin('09:10'), endTime: berlin('09:30'), bottom: 1.35581, top: 1.3561699999999999, touched: true, invalidated: true },
        { dir: -1, startTime: berlin('09:20'), endTime: berlin('09:45'), bottom: 1.35641, top: 1.35675, touched: true, invalidated: false },
        { dir: -1, startTime: berlin('09:50'), endTime: berlin('10:55'), bottom: 1.3560699999999999, top: 1.35648, touched: false, invalidated: false },
        { dir: -1, startTime: berlin('10:00'), endTime: berlin('10:55'), bottom: 1.35562, top: 1.35619, touched: false, invalidated: false },
        { dir: -1, startTime: berlin('10:05'), endTime: berlin('10:55'), bottom: 1.3551499999999999, top: 1.35594, touched: false, invalidated: false },
      ],
      overlay: zonesOf('5m'),
    },
    {
      fn: 'candleTouchesOrderBlock', name: 'Berührung je Kerze', candles: TOUCH,
      description: 'Synthetisch, Long-Zone 1,30000–1,30100: Kerze 2 bleibt mit Tief 1,30110 über der Zone, die anderen berühren sie.',
      run: (c) => c.map((x) => candleTouchesOrderBlock(x, ZONE)), expected: [true, false, true, true],
      overlay: (r, c) => ({ zones: [{ ...ZONE, endTime: T0 + 900 }], ...candleMarks('berührt', 'frei')(r, c) }),
    },
    {
      fn: 'candleInvalidatesOrderBlock', name: 'Unterkante zählt schon, darunter auch', candles: TOUCH,
      description: 'Synthetisch, Long-Zone 1,30000–1,30100: Kerze 3 berührt die Unterkante exakt (ungültig, Handbuch-Kantenregel), Kerze 4 und Kerze 1 fallen darunter.',
      run: (c) => c.map((x) => candleInvalidatesOrderBlock(x, ZONE)), expected: [true, false, true, true],
      overlay: (r, c) => ({ zones: [{ ...ZONE, endTime: T0 + 900 }], ...candleMarks('ungültig', 'gültig')(r, c) }),
    },
    {
      fn: 'orderBlockLifecycle', name: 'Unberührt, berührt, gebrochen je asOf', candles: LIFE,
      description: 'Synthetisch, Long-Zone 1,30000–1,30100: Kerze 2 läuft in die Zone (Retest), Kerze 3 sticht unter die Unterkante. '
        + 'asOf vor Kerze 2 = unberührt; asOf mitten in Kerze 3 (noch offen) = berührt; Volllauf = invalidiert.',
      run: (c) => [T0 + 300, T0 + 900 - 1, Infinity].map((asOf) => orderBlockLifecycle(ZONE, c, { from: T0, asOf, sec: 300 })),
      expected: [
        { state: 'untouched', touchedAt: null, brokenAt: null },
        { state: 'touched', touchedAt: T0 + 300, brokenAt: null },
        { state: 'invalidated', touchedAt: T0 + 300, brokenAt: T0 + 600 },
      ],
      overlay: lifeOverlay,
    },
    {
      fn: 'orderBlockLifecycle', name: 'Brechende Kerze ist kein Retest', candles: LIFE.slice(2),
      description: 'Synthetisch: die erste Kerze, die die Zone erreicht, sticht gleich durch die Unterkante. Invalidiert gewinnt, touchedAt bleibt leer.',
      run: (c) => orderBlockLifecycle(ZONE, c, { from: T0 }),
      expected: { state: 'invalidated', touchedAt: null, brokenAt: T0 + 600 },
      overlay: (r) => lifeOverlay([r]),
    },
    {
      fn: 'orderBlockHinter', name: 'Short: der obere OB liegt hinten (XAU 14.12., OB 15:25 gegen OB 15:30)',
      run: () => [orderBlockHinter({ top: 3705.91, bottom: 3699.24 }, { top: 3703.83, bottom: 3696.18 }, -1), orderBlockHinter({ top: 3703.83, bottom: 3696.18 }, { top: 3705.91, bottom: 3699.24 }, -1)],
      expected: [true, false],
    },
    {
      fn: 'orderBlockHinter', name: 'Long: der untere OB liegt hinten, bei gleicher ferner Kante entscheidet die nahe',
      run: () => [orderBlockHinter({ top: 105, bottom: 100 }, { top: 108, bottom: 102 }, 1), orderBlockHinter({ top: 104, bottom: 100 }, { top: 106, bottom: 100 }, 1), orderBlockHinter({ top: 106, bottom: 100 }, { top: 106, bottom: 100 }, 1)],
      expected: [true, true, false],
    },
  ],
};
