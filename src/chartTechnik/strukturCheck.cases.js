// Fälle des gemeinsamen Struktur-Checks (Trade-Setup 3.0): m5Gegenstruktur, gueltigeM5Bos, h1Fall. Format: test/chartTechnikCases.test.js.
import { analyzeChain, candlesKnownAt, gueltigeM5Bos, h1Fall, m5Gegenstruktur } from './index.ts';
import { M5_LS_KERZEN } from './caseCandles/m5LsBeispiele.js';

const reihe = Object.fromEntries(Object.entries(M5_LS_KERZEN).map(([s, rows]) => [s, rows.map(([time, open, high, low, close]) => ({ time, open, high, low, close }))]));
const um = (t) => new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(t * 1000);
const kette = (s, c) => analyzeChain({ instrument: s, '5m': c });
const seite = (r) => (r === 'down' ? 'Short' : 'Long');
const basis = ([s, , stand]) => ({ source: { asset: s, tf: 'M5' }, candles: candlesKnownAt(reihe[s], stand, 300, Infinity), chart: { barSpacing: 3 } });

// [Asset, Trade-Richtung, Stand, letztes HL/LH der Gegenstruktur (null = es gibt keine), gebrochen, unberührte OBs des Bruch-Schenkels, oberer OB].
const GEGENSTRUKTUR = [
  ['XAUUSD', 'up', 1796334000, 1796327400, false, [], null],
  ['XAUUSD', 'up', 1796350800, 1796346300, false, [], null],
  ['XAUUSD', 'down', 1796383200, 1796376300, false, [], null],
  ['XAUUSD', 'down', 1796390100, 1796376300, true, [1796385900, 1796386200, 1796389200, 1796389500], 1796385900],
  ['XAUUSD', 'down', 1796390400, 1796376300, true, [1796385900, 1796386200, 1796389200], 1796385900],
  ['XAUUSD', 'down', 1796391300, 1796376300, true, [], 1796385900],
  ['XAUUSD', 'down', 1796806800, 1796805000, false, [], null],
  ['XAUUSD', 'down', 1796822100, 1796821200, false, [], null],
  ['XAUUSD', 'up', 1796915100, 1796909400, false, [], null],
  ['XAUUSD', 'down', 1796971500, 1796967600, false, [], null],
  ['GBPUSD', 'up', 1796583600, 1796415600, false, [], null],
  ['GBPUSD', 'up', 1796630700, 1796415600, true, [], null],
  ['GBPUSD', 'up', 1796631000, 1796415600, true, [1796630400], 1796630400],
  ['GBPUSD', 'up', 1796631300, 1796415600, true, [1796630400, 1796630700], 1796630400],
  ['GBPUSD', 'up', 1796647200, 1796642700, false, [], null],
  ['GBPUSD', 'up', 1796728200, 1796642700, true, [1796724000, 1796727300], 1796724000],
  ['GBPUSD', 'up', 1796729100, 1796642700, true, [1796724000], 1796724000],
  ['GBPUSD', 'up', 1796730300, 1796642700, true, [], 1796724000],
  ['GBPUSD', 'down', 1796850000, 1796844900, false, [], null],
  ['GBPUSD', 'down', 1796911500, 1796844900, true, [1796898300, 1796909400], 1796898300],
  ['GBPUSD', 'down', 1796911800, 1796844900, true, [1796898300, 1796909400, 1796911200], 1796898300],
  ['XAUUSD', 'up', 1796316300, null, true, [], null],
  ['XAUUSD', 'down', 1796354400, null, true, [], null],
  ['XAUUSD', 'up', 1796399700, null, true, [], null],
  ['XAUUSD', 'down', 1796407500, null, true, [], null],
  ['XAUUSD', 'down', 1796818500, null, true, [], null],
  ['XAUUSD', 'down', 1796839800, null, true, [], null],
  ['XAUUSD', 'up', 1796973300, null, true, [], null],
  ['XAUUSD', 'down', 1797000600, null, true, [], null],
  ['GBPUSD', 'down', 1796316300, null, true, [], null],
  ['GBPUSD', 'up', 1796389200, null, true, [], null],
  ['GBPUSD', 'up', 1796634900, null, true, [], null],
  ['GBPUSD', 'up', 1796763000, null, true, [], null],
];
// [Asset, Trade-Richtung, Stand, gültige BOS [Kerze, Nummer]]; leer = keiner (noch nicht geschlossen oder vom Gegen-BOS-2 aufgehoben).
const BOS = [
  ['XAUUSD', 'up', 1796323200, [[1796319000, 1], [1796322900, 1]]],
  ['XAUUSD', 'up', 1796379900, [[1796372400, 1], [1796379600, 1]]],
  ['XAUUSD', 'up', 1796420400, [[1796409900, 1], [1796420100, 1]]],
  ['XAUUSD', 'down', 1796636400, [[1796636100, 1]]],
  ['XAUUSD', 'down', 1796679000, [[1796678700, 1]]],
  ['XAUUSD', 'up', 1796721600, [[1796721300, 1]]],
  ['XAUUSD', 'up', 1796775300, [[1796775000, 1]]],
  ['XAUUSD', 'up', 1796805600, [[1796801700, 1], [1796805300, 1]]],
  ['XAUUSD', 'down', 1796839800, [[1796832900, 1], [1796839500, 1]]],
  ['XAUUSD', 'down', 1796883000, [[1796880600, 1], [1796882700, 2]]],
  ['XAUUSD', 'up', 1796905200, [[1796904900, 1]]],
  ['XAUUSD', 'down', 1796997600, [[1796991300, 1], [1796997300, 2]]],
  ['GBPUSD', 'up', 1796324700, [[1796324400, 1]]],
  ['GBPUSD', 'down', 1796374500, [[1796374200, 1]]],
  ['GBPUSD', 'up', 1796598300, [[1796598000, 1]]],
  ['GBPUSD', 'down', 1796629800, [[1796629500, 1]]],
  ['GBPUSD', 'down', 1796678400, [[1796671200, 1], [1796678100, 2]]],
  ['GBPUSD', 'down', 1796730300, [[1796730000, 1]]],
  ['GBPUSD', 'down', 1796760000, [[1796753100, 1], [1796759700, 1]]],
  ['GBPUSD', 'up', 1796819700, [[1796817000, 1], [1796819400, 2]]],
  ['XAUUSD', 'down', 1796349000, []],
  ['XAUUSD', 'down', 1796405700, []],
  ['XAUUSD', 'up', 1796612400, []],
  ['XAUUSD', 'up', 1796651100, []],
  ['XAUUSD', 'down', 1796792400, []],
  ['XAUUSD', 'up', 1796821800, []],
  ['XAUUSD', 'up', 1796869800, []],
  ['XAUUSD', 'down', 1797010500, []],
  ['GBPUSD', 'up', 1796347200, []],
  ['GBPUSD', 'up', 1796654700, []],
];

const gegenFall = (b) => {
  const [s, r, stand, hl, gebrochen, offen, oberer] = b, name = r === 'down' ? 'HL' : 'LH';
  const text = hl == null ? 'keine Gegenstruktur' : !gebrochen ? `gesperrt, ${name} ${um(hl)} hält`
    : offen.length ? `${name} gebrochen, FVG offen` : `${name} gebrochen, keine FVG offen`;
  return { fn: 'm5Gegenstruktur', ...basis(b), name: `${s.slice(0, 3)} ${seite(r)} ${um(stand)}: ${text}`, expected: { hl, gebrochen, offen, oberer },
    run: (c) => { const g = m5Gegenstruktur(kette(s, c), { r, asOf: stand }); return { hl: g.hl?.zeit ?? null, gebrochen: g.gebrochen, offen: g.offen.map((o) => o.startTime), oberer: g.oberer?.startTime ?? null }; },
    overlay: (g) => ({ markers: [...(g.hl ? [{ time: g.hl, text: g.gebrochen ? `${name} gebrochen` : `${name} hält` }] : []),
      ...g.offen.map((t) => ({ time: t, text: t === g.oberer ? (r === 'down' ? 'oberer OB' : 'unterer OB') : 'OB offen' }))] }) };
};
const bosFall = (b) => {
  const [s, r, stand, liste] = b;
  return { fn: 'gueltigeM5Bos', ...basis(b), name: `${liste.length ? 'BOS' : 'kein BOS'} · ${s.slice(0, 3)} ${seite(r)} ${um(stand)}`, expected: liste,
    run: (c) => gueltigeM5Bos(kette(s, c), { r, asOf: stand }).map((x) => [x.zeit, x.nr]),
    overlay: (l) => ({ markers: l.map(([time, nr]) => ({ time, text: `BOS-${nr}` })) }) };
};
const bos = { zeit: 1 }, inducement = { typ: 'high' };
const H1 = [
  ['Short, 1H intern abwärts', { r: 'down', trend: 'down', intern: 'down' }, 'mit'],
  ['Long, 1H intern aufwärts, Swing dagegen', { r: 'up', trend: 'down', intern: 'up' }, 'mit'],
  ['Short, 1H intern aufwärts, M5 hat abwärts gebrochen', { r: 'down', trend: 'down', intern: 'up', bos }, 'warten'],
  ['Long, 1H intern abwärts, M5 hat aufwärts gebrochen', { r: 'up', trend: 'up', intern: 'down', bos }, 'warten'],
  ['Short, 1H intern aufwärts, lebendes 1H Inducement', { r: 'down', trend: 'down', intern: 'up', inducement }, 'inducement'],
  ['Short, 1H intern aufwärts, M5 noch nicht gebrochen', { r: 'down', trend: 'down', intern: 'up', bos: null }, null],
  ['Short, 1H Swing und intern aufwärts', { r: 'down', trend: 'up', intern: 'up', bos }, null],
  ['Long, 1H ohne Trend, intern abwärts', { r: 'up', trend: null, intern: 'down', bos }, null],
];

const link = 'dob-setup.md#korrektur-bestätigt';
export default {
  docs: {
    m5Gegenstruktur: { link, text: 'Interne M5-Struktur gegen den Trade (Short: bullisch). Solange ihr letztes gültiges HL hält, gibt es keinen Entry. Nach dem Bruch gibt es keinen Entry, solange hinter dem Entry-OB ein unberührter OB des Bruch-Schenkels liegt (seine FVG ist offen); es gilt der obere. Ein neuer Gegen-Schenkel beendet die FVG-Regel.' },
    gueltigeM5Bos: { link, text: 'Interne M5-BOS in Trade-Richtung, die gerade gelten: ab Kerzenschluss, bis ein Gegen-BOS-2 kommt. Ein Docht-Bruch des Ursprungs und der Rücklauf zum OB heben sie nicht auf.' },
    h1Fall: { link, text: 'Warum 1H den Trade trägt: mit (intern in Trade-Richtung), inducement (der Sweep ist ein lebendes 1H Inducement im 1H-Trend), warten (intern dagegen, Swing mit, M5 hat gebrochen) oder gesperrt (null).' },
  },
  cases: [...GEGENSTRUKTUR.map(gegenFall), ...BOS.map(bosFall), ...H1.map(([name, ein, expected]) => ({ fn: 'h1Fall', name, expected, run: () => h1Fall(ein) }))],
};
