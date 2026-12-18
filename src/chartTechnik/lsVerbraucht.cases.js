// Fälle verbrauchte Kraft eines M5-LS (lsVerbraucht), Format: test/chartTechnikCases.test.js. Kerzen wie bei den M5-LS-Beispielen.
import { lsVerbraucht, analyzeChain, candlesKnownAt } from './index.ts';
import { M5_LS_KERZEN } from './caseCandles/m5LsBeispiele.js';

const reihe = Object.fromEntries(Object.entries(M5_LS_KERZEN).map(([s, rows]) => [s, rows.map(([time, open, high, low, close]) => ({ time, open, high, low, close }))]));
const um = (t) => new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(t * 1000);

// [Asset, LS-Seite, Level-Zeit, Level, Sweep, Extrem-Zeit, Extrem, Kerze jenseits des Extrems (Schluss bzw. nur Docht, null = keine), Stand, verbraucht].
// Das Extrem stammt aus einer Kette, die nur die Kerzen bis zum Sweep kennt.
const BEISPIELE = [
  ['XAUUSD', 'high', 1796638500, 3784.71, 1796655300, 1796650200, 3750.52, 1796664300, 1796664600, true],
  ['XAUUSD', 'low', 1796401800, 3748.6, 1796664300, 1796655300, 3788.99, 1796685000, 1796685300, true],
  ['XAUUSD', 'high', 1796701800, 3790.38, 1796713200, 1796691300, 3761.48, 1796736300, 1796736600, true],
  ['XAUUSD', 'high', 1796633400, 3797.79, 1796740500, 1796736600, 3757.01, 1796764800, 1796765100, true],
  ['XAUUSD', 'high', 1796758500, 3770.96, 1796777100, 1796771400, 3751.01, 1796780100, 1796780400, true],
  ['XAUUSD', 'high', 1796740500, 3801.28, 1796828700, 1796799600, 3749.74, 1796843100, 1796843400, true],
  ['XAUUSD', 'low', 1796784000, 3736.53, 1796843100, 1796829000, 3816.76, 1796848800, 1796849100, true],
  ['XAUUSD', 'high', 1796955600, 3657.57, 1796960100, 1796958000, 3642.35, 1796961600, 1796961900, true],
  ['XAUUSD', 'low', 1796981700, 3719.95, 1796984400, 1796983500, 3733.9, 1796987700, 1796988000, true],
  ['XAUUSD', 'low', 1796986500, 3728.03, 1796988000, 1796987100, 3735.18, 1796989200, 1796989500, true],
  ['GBPUSD', 'high', 1796366700, 1.29496, 1796372400, 1796369400, 1.29328, 1796374500, 1796374800, true],
  ['GBPUSD', 'low', 1796719200, 1.29812, 1796732100, 1796634000, 1.30178, 1796781000, 1796781300, true],
  ['GBPUSD', 'low', 1796745900, 1.30022, 1796769900, 1796762100, 1.3019, 1796781300, 1796781600, true],
  ['GBPUSD', 'low', 1796782200, 1.30173, 1796783700, 1796782500, 1.30218, 1796785200, 1796785500, true],
  ['GBPUSD', 'low', 1796769900, 1.30007, 1796799300, 1796785500, 1.3024, 1796802600, 1796802900, true],
  ['GBPUSD', 'high', 1796840700, 1.30398, 1796842500, 1796841600, 1.30334, 1796842800, 1796843100, true],
  ['GBPUSD', 'high', 1796885100, 1.30414, 1796897700, 1796843700, 1.29706, 1796913000, 1796913300, true],
  ['GBPUSD', 'high', 1796901000, 1.30349, 1796909400, 1796843700, 1.29706, 1796913000, 1796913300, true],
  ['GBPUSD', 'high', 1796914200, 1.29649, 1796915400, 1796913300, 1.29533, 1796916600, 1796916900, true],
  ['GBPUSD', 'low', 1796966700, 1.2905, 1796970000, 1796968500, 1.29118, 1796971800, 1796972100, true],
  ['XAUUSD', 'high', 1796609400, 3777.22, 1796612400, 1796608200, 3754.34, 1796622000, 1796630100, false],
  ['XAUUSD', 'low', 1796669700, 3757.4, 1796736600, 1796685900, 3795.32, 1796740500, 1796764800, false],
  ['XAUUSD', 'low', 1796671200, 3760.21, 1796736300, 1796685900, 3795.32, 1796740500, 1796763000, false],
  ['XAUUSD', 'high', 1796758500, 3770.96, 1796777100, 1796771400, 3751.01, 1796778300, 1796779800, false],
  ['GBPUSD', 'low', 1796719200, 1.29812, 1796732100, 1796634000, 1.30178, 1796762100, 1796780400, false],
  ['GBPUSD', 'low', 1796745900, 1.30022, 1796769900, 1796762100, 1.3019, 1796778000, 1796781300, false],
  ['GBPUSD', 'low', 1796825700, 1.30482, 1796828100, 1796826600, 1.3059, 1796829000, 1796830800, false],
  ['GBPUSD', 'low', 1796978700, 1.29551, 1796981700, 1796979600, 1.29701, 1796983200, 1796986500, false],
  ['XAUUSD', 'high', 1796366100, 3653.42, 1796383200, 1796371200, 3630.54, null, 1796391000, false],
  ['XAUUSD', 'low', 1796875200, 3774.84, 1796882700, 1796850000, 3854.22, null, 1796888400, false],
];

const fall = ([s, typ, zeit, preis, sweepZeit, eZeit, extrem, kerze, stand, verbraucht]) => {
  const long = typ === 'low', extremName = long ? 'swing.high' : 'swing.low';
  return { fn: 'lsVerbraucht', source: { asset: s, tf: 'M5' }, candles: candlesKnownAt(reihe[s], stand, 300, Infinity), chart: { barSpacing: 3 }, expected: verbraucht,
    name: `${verbraucht ? 'verbraucht' : 'zählt noch'} · ${s.slice(0, 3)} LS ${long ? 'Long, Tief' : 'Short, Hoch'} ${um(zeit)}, Replay ${um(stand)}`,
    description: `Sweep ${um(sweepZeit)}, ${extremName} ${extrem} vom ${um(eZeit)} stand da schon. ${verbraucht ? `Die Kerze ${um(kerze)} schließt jenseits davon.`
      : kerze ? `Die Kerze ${um(kerze)} läuft nur mit dem Docht darüber hinaus.` : 'Der Kurs war seitdem nicht jenseits davon.'}`,
    run: (c) => lsVerbraucht(analyzeChain({ instrument: s, '5m': c }).levels.M5, { typ, zeit, preis, sweepZeit }, stand),
    overlay: (r, c) => ({ levels: [{ dir: long ? -1 : 1, price: preis, pivotTime: zeit, endTime: sweepZeit, touched: true },
      { dir: long ? 1 : -1, price: extrem, pivotTime: eZeit, endTime: c.at(-1).time, touched: r }],
      markers: [{ time: sweepZeit, text: 'LS' }, ...(kerze ? [{ time: kerze, text: r ? 'verbraucht' : 'Docht' }] : [])] }) };
};

export default {
  docs: {
    lsVerbraucht: {
      text: 'Ein M5-LS ist als Kraft verbraucht, sobald nach dem Sweep eine M5-Kerze jenseits des Swing-Extrems schließt, das beim Sweep in LS-Richtung schon stand (Long: swing.high des jüngsten Uptrends, Short: swing.low des jüngsten Downtrends). Ein Docht reicht nicht, ein erst nach dem Sweep entstandenes Extrem zählt nicht. Der LS bleibt im Chart, zählt aber nicht mehr für die Seite mit mehr LS.',
      link: '00-trading-steps/03-htf-bias/03-htf-bias.md#m5-wahrscheinlich-ist-die-seite-mit-mehr-ls',
    },
  },
  cases: BEISPIELE.map(fall),
};
