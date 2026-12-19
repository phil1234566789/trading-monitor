// Fälle HL/LH ab 0,382 (gueltigesHl, laufenderSchenkel), Format: test/chartTechnikCases.test.js. Kerzen wie bei den M5-LS-Beispielen.
import { analyzeChain, candlesKnownAt, gueltigesHl, laufenderSchenkel } from './index.ts';
import { M5_LS_KERZEN } from './caseCandles/m5LsBeispiele.js';

const reihe = Object.fromEntries(Object.entries(M5_LS_KERZEN).map(([s, rows]) => [s, rows.map(([time, open, high, low, close]) => ({ time, open, high, low, close }))]));
const um = (t) => new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(t * 1000);

// [Asset, Stand, Schenkel (1 aufwärts, -1 abwärts), sein Start, gültiges HL/LH (null = keins), Preis, zu flaches Pivot (null = Positivfall), Preis].
// Am Stand schließt der Kurs jeweils gerade hinter dem Extrem vor dem Pivot: ab jetzt wäre es ein HL bzw. LH.
const BEISPIELE = [
  ['XAUUSD', 1796383200, 1, 1796371200, 1796376300, 3633.91, null, null],
  ['XAUUSD', 1796806800, 1, 1796799600, 1796805000, 3756.94, null, null],
  ['XAUUSD', 1796810700, 1, 1796784000, 1796805000, 3756.94, null, null],
  ['XAUUSD', 1796822100, 1, 1796819100, 1796821200, 3770.17, null, null],
  ['XAUUSD', 1796971500, 1, 1796961900, 1796967600, 3646.85, null, null],
  ['XAUUSD', 1796334000, -1, 1796303400, 1796327400, 3766.21, null, null],
  ['XAUUSD', 1796350800, -1, 1796303400, 1796346300, 3754.44, null, null],
  ['XAUUSD', 1796664600, -1, 1796633400, 1796655300, 3788.99, null, null],
  ['XAUUSD', 1796736600, -1, 1796685900, 1796728200, 3787.43, null, null],
  ['XAUUSD', 1796780400, -1, 1796685900, 1796777400, 3772.28, null, null],
  ['XAUUSD', 1796915100, -1, 1796850000, 1796909400, 3831.61, null, null],
  ['GBPUSD', 1796632800, 1, 1796378700, 1796610900, 1.2975999999999999, null, null],
  ['GBPUSD', 1796817300, 1, 1796378700, 1796814900, 1.3016299999999998, null, null],
  ['GBPUSD', 1796850000, 1, 1796843700, 1796844900, 1.29835, null, null],
  ['GBPUSD', 1796946000, 1, 1796936400, 1796940600, 1.29022, null, null],
  ['GBPUSD', 1796345100, -1, 1796297400, 1796338800, 1.2972599999999999, null, null],
  ['GBPUSD', 1796358900, -1, 1796297400, 1796351700, 1.29671, null, null],
  ['GBPUSD', 1796374800, -1, 1796297400, 1796372700, 1.29534, null, null],
  ['GBPUSD', 1796647200, -1, 1796634000, 1796642700, 1.30084, null, null],
  ['GBPUSD', 1796913300, -1, 1796826600, 1796898300, 1.30443, null, null],
  ['XAUUSD', 1796787900, 1, 1796784000, null, null, 1796787000, 3760.67],
  ['XAUUSD', 1797012300, 1, 1797002100, null, null, 1797010800, 3709.61],
  ['XAUUSD', 1796633400, 1, 1796622600, null, null, 1796632500, 3785.27],
  ['XAUUSD', 1796607900, -1, 1796603400, null, null, 1796606700, 3781.84],
  ['XAUUSD', 1796915100, -1, 1796850000, 1796909400, 3831.61, 1796914200, 3782.57],
  ['GBPUSD', 1797024000, 1, 1797010200, null, null, 1797022500, 1.2911599999999999],
  ['GBPUSD', 1796824200, 1, 1796378700, 1796814900, 1.3016299999999998, 1796822700, 1.30423],
  ['GBPUSD', 1797006600, -1, 1796983500, 1796993700, 1.29654, 1797003000, 1.2934999999999999],
  ['GBPUSD', 1796999700, -1, 1796979600, 1796993700, 1.29654, 1796998500, 1.2947499999999998],
  ['GBPUSD', 1796997600, -1, 1796979600, 1796993700, 1.29654, 1796996700, 1.29503],
];

const fall = ([s, stand, d, start, zeit, preis, flach, flachPreis]) => {
  const name = d > 0 ? 'HL' : 'LH', seite = d > 0 ? 'Tief' : 'Hoch', L = (c) => analyzeChain({ instrument: s, '5m': c }).levels.M5;
  return { fn: 'gueltigesHl', source: { asset: s, tf: 'M5' }, candles: candlesKnownAt(reihe[s], stand, 300, Infinity), chart: { barSpacing: 3 },
    expected: zeit == null ? null : { zeit, preis },
    name: flach ? `kein ${name} · ${s.slice(0, 3)} ${seite} ${um(flach)}, Replay ${um(stand)}` : `${name} · ${s.slice(0, 3)} ${seite} ${um(zeit)}, Replay ${um(stand)}`,
    description: flach ? `Der Rücklauf bis ${um(flach)} bleibt unter 0,382, ${zeit == null ? `der Schenkel ab ${um(start)} hat noch kein ${name}` : `es gilt weiter ${um(zeit)}`}.`
      : `Rücklauf ab 0,382, dann Schluss hinter dem Extrem davor. Schenkel ab ${um(start)}.`,
    run: (c) => { const h = gueltigesHl(L(c), { asOf: stand }); return h && { zeit: h.zeit, preis: h.preis }; },
    overlay: (r, c) => ({ levels: r ? [{ dir: -d, price: r.preis, pivotTime: r.zeit, endTime: c.at(-1).time, touched: false }] : [],
      markers: [{ time: start, text: 'Start' }, ...(r ? [{ time: r.zeit, text: name }] : []), ...(flach ? [{ time: flach, text: `zu flach (${flachPreis})` }] : [])] }) };
};

const startFall = ([s, stand, d, start]) => ({ fn: 'laufenderSchenkel', source: { asset: s, tf: 'M5' }, candles: candlesKnownAt(reihe[s], stand, 300, Infinity), chart: { barSpacing: 3 },
  expected: { d, zeit: start }, name: `${s.slice(0, 3)} ${d > 0 ? 'aufwärts' : 'abwärts'} ab ${um(start)}, Replay ${um(stand)}`,
  run: (c) => { const a = laufenderSchenkel(analyzeChain({ instrument: s, '5m': c }).levels.M5, { asOf: stand }); return a && { d: a.d, zeit: a.zeit }; },
  overlay: (r) => ({ markers: r ? [{ time: r.zeit, text: 'Start' }] : [] }) });

export default {
  docs: {
    gueltigesHl: {
      text: 'Gültiges HL (Short: LH) des laufenden Schenkels auf 1H und M5: der jüngste Start eines internen Schenkels, dessen Rücklauf mindestens 0,382 des letzten Anstiegs erreicht (voriges HL bis Hoch davor, Gleichstand zählt) und nach dem ein Schluss über dem Hoch davor liegt. Ein flacheres Tief ist kein HL, dann gilt das ältere weiter. Das Protected Low/High ändert die Regel nicht.',
      link: 'marktstruktur.md#konsolidierung-vs-korrektur',
    },
    laufenderSchenkel: {
      text: 'Richtung und Beginn des laufenden Schenkels: in einer Korrektur ihr Trend-Extrem, nach einem unbestätigten CHoCH das Extrem davor, sonst der Trendbeginn. Er liegt nie vor der Wurzel der Ebene.',
      link: 'marktstruktur.md#konsolidierung-vs-korrektur',
    },
  },
  cases: [...BEISPIELE.map(fall), startFall(BEISPIELE[0]), startFall(BEISPIELE[5])],
};
