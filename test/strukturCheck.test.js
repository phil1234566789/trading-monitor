// Spezifikationstest gemeinsamer Struktur-Check (Trade-Setup 3.0, alle Setups). Philip, 19.12.2026: „WENN H1 interner schenkel bullisch · dann
// warten wir ab bis der M5 schenkel bärisch bricht · das passiert mit dem M5 internen schenkel vom LS aus bis runter 16.11. 17:35, welcher
// 16.11. 15:20 bricht“; „gilt für alle setups in Trade-setup 3.0“. Zeiten Berlin (MEZ). Kerzen: XAUUSD aus forex_candles.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { analyzeChain, strukturAnalyse, gueltigeM5Bos, h1Fall, m5Gegenstruktur, tradeSetup3 } from '../src/chartTechnik/index.ts';
import { tradeSetup3Trades } from '../src/tradeSetup3Auswahl.js';
import { lqSweepFall } from './helpers/lqSweepFall.js';
import { replayDaten } from './helpers/replay.js';

const fx = JSON.parse(fs.readFileSync(new URL('./fixtures/structure2/xauusd-2026-11-16-struktur-check.json', import.meta.url)));
const BARS = ['4h', '1h', '5m'], B = s => Date.parse(`2026-11-${s}+01:00`) / 1000;
const daten = { instrument: fx.instrument, ...Object.fromEntries(BARS.map(b => [b, fx[b].map(([time, open, high, low, close, i]) => ({ time, open, high, low, close, ...(i ? { ignored: true } : {}) }))])) };
const preis = p => +(8000 - p).toFixed(2);
const spiegel = { ...daten, ...Object.fromEntries(BARS.map(b => [b, daten[b].map(c => ({ ...c, open: preis(c.open), high: preis(c.low), low: preis(c.high), close: preis(c.close) }))])) };
const kette = (t, d = daten) => analyzeChain(replayDaten(d, B(t)), { internEbenen: ['4H', '1H', 'M5'] });
const bos = (t, r, d) => gueltigeM5Bos(kette(t, d), { r, asOf: B(t) });

describe('Gültiger interner M5-BOS', () => {
  it('Gold 16.11. 18:08: der BOS 16:55 gilt weiter, obwohl der Rücklauf M5 intern um 18:00 aufwärts gedreht hat', () => {
    const c = kette('16T18:08'), g = gueltigeM5Bos(c, { r: 'down', asOf: B('16T18:08') });
    expect(g.at(-1)).toMatchObject({ zeit: B('16T16:55'), nr: 1, start: { zeit: B('16T15:45'), preis: 3888.89 } });
    expect(c.levels.M5.intern.segments.filter(s => s.knownAt <= B('16T18:08')).at(-1).richtung).toBe('up');
    expect(strukturAnalyse(c, { tf: '1H', asOf: B('16T18:08') }).trend).toBe('down');
  });

  it('kausal: erst mit dem Schluss der Kerze 16:55 bekannt', () => {
    expect(bos('16T16:59', 'down').some(b => b.zeit === B('16T16:55'))).toBe(false);
    expect(bos('16T17:00', 'down').some(b => b.zeit === B('16T16:55'))).toBe(true);
  });

  it('ein Gegen-BOS-2 hebt ihn auf: nach BOS-2 aufwärts um 12:10 ist der BOS 10:25 weg', () => {
    expect(bos('16T12:10', 'down').some(b => b.zeit === B('16T10:25'))).toBe(true);
    expect(bos('16T12:15', 'down')).toEqual([]);
  });

  it('gespiegelt: Long', () => {
    expect(bos('16T18:08', 'up', spiegel).at(-1)).toMatchObject({ zeit: B('16T16:55'), nr: 1, start: { zeit: B('16T15:45'), preis: preis(3888.89) } });
  });
});

describe('1H intern gegen den Trade', () => {
  const short = { r: 'down', trend: 'down', intern: 'up' }, b = { zeit: 1 };
  it('1H-Swing mit dem Trade: warten, bis die interne M5-Struktur bricht', () => {
    expect(h1Fall({ ...short, bos: null })).toBeNull();
    expect(h1Fall({ ...short, bos: b })).toBe('warten');
    expect(h1Fall({ r: 'up', trend: 'up', intern: 'down', bos: b })).toBe('warten');
  });
  it('Swing und intern beide dagegen sperren auch mit BOS', () => expect(h1Fall({ r: 'down', trend: 'up', intern: 'up', bos: b })).toBeNull());
  it('intern mit dem Trade trägt ohne 1H-Swing (Mustertrade Gold-Short 14.12.)', () => expect(h1Fall({ r: 'down', trend: 'up', intern: 'down' })).toBe('mit'));
  it('das 1H Inducement braucht kein Warten', () => expect(h1Fall({ ...short, inducement: {}, bos: null })).toBe('inducement'));
});

// „sowas sollte den short 16.11. 13:30 sperren, weil wir noch keinen bruch der internen bullischen M5 Struktur haben (HL 16.11. 10:50 noch nicht
// gebrochen)“; „bei so einer bullischen internne M5 STruktur nehmen wir keinen Entry, solange eine FVG offen ist (… bei mehreren entry-OBs einfach
// den oberen nehmen.)“ Grenze der FVG-Regel (nur der Schenkel, der die Struktur gebrochen hat, bis zum Gegen-Schenkel): Annahme, Philip zu zeigen.
describe.each([['Short', 'down', daten, p => p], ['gespiegelt Long', 'up', spiegel, preis]])('Interne M5-Gegenstruktur, Gold 16.11., %s', (_, r, d, p) => {
  const stand = (t, entryOb) => m5Gegenstruktur(kette(t, d), { r, asOf: B(t), entryObStart: entryOb && B(entryOb) });
  it('13:30: HL 10:50 hält, kein Entry', () => expect(stand('16T13:30')).toMatchObject({ hl: { zeit: B('16T10:50'), preis: p(3851.06), gebrochen: null }, gebrochen: false, oberer: null }));
  it('kausal: gebrochen erst mit dem Schluss der Kerze 16:55', () => {
    expect(stand('16T16:59').gebrochen).toBe(false);
    expect(stand('16T17:00')).toMatchObject({ gebrochen: true, hl: { zeit: B('16T15:20'), gebrochen: B('16T17:00') } });
  });
  it('17:11 am unteren OB 16:55: über ihm ist der OB 16:20 mit seiner FVG offen, kein Entry', () =>
    expect(stand('16T17:11', '16T16:55')).toMatchObject({ gebrochen: true, offen: [{ startTime: B('16T16:20') }], oberer: { startTime: B('16T16:20') } }));
  it('„ein hinteres (oberen) weiteren entry-ob“: nur OBs hinter dem Entry-OB sperren. Am oberen OB 16:20 sperrt um 17:11 kein vorderer', () => {
    expect(stand('16T17:11').offen.length).toBeGreaterThan(0);
    expect(stand('16T17:11', '16T16:20').offen).toEqual([]);
  });
  it('18:08 am oberen OB 16:20 trägt: FVG gefüllt, der Schenkel ab 17:35 ist kein neues HL', () =>
    expect(stand('16T18:08', '16T16:20')).toMatchObject({ gebrochen: true, hl: { zeit: B('16T15:20') }, offen: [], oberer: { startTime: B('16T16:20') } }));
});

describe('Struktur-Check in den Setups', () => {
  // Philip zu Gold 12.05.: „wenn wir schon ne bullische M5 Struktur haben, dann warten wir doch einen bruch eines internen M5 Schenkels ab, dann
  // haben wir keine Loss entries oder?“ 15:47 bleibt (test/tradeSetup3LqSweepDobFirst.test.js).
  it('LQ-Sweep, Gold Short 12.05. 15:25: HL 14:30 ist gebrochen, aber der OB 15:00 darüber ist mit seiner FVG offen, kein Entry', () => {
    const M = s => Date.parse(`2026-05-12T${s}+02:00`) / 1000;
    const r = lqSweepFall('xau-2026-05-12', M('15:25'), 'short', 4690.77, { startTime: M('15:10'), istOb2: true },
      { ob1: { top: 4720.08, bottom: 4709.69 }, ob1RetestZeit: 1778589960, ob2StartTime: M('15:10'), ob2RecognizedAt: M('15:20'), recognizedAt: M('15:25') });
    expect(r.gegenstruktur).toMatchObject({ hl: { zeit: M('14:30'), gebrochen: M('15:15') }, offen: [{ startTime: M('15:00') }] });
    expect(r).toMatchObject({ treffer: false, ok: { m5Struktur: true, fvg: false } });
  });

  it('HTF-OB, Gold 16.11.: 13:30 gesperrt; ein OB nach OB2 gilt nur als oberer OB nach dem Bruch', () => {
    const ok = (t, ob, nachOb2 = true) => tradeSetup3(kette(t), { asOf: B(t), direction: 'short', entryPrice: 3870, entryOb: { startTime: B(ob), nachOb2 } }).ok;
    expect(ok('16T13:30', '16T13:10', false)).toMatchObject({ m5Struktur: false, entryOb: true });
    expect(ok('16T13:30', '16T13:10')).toMatchObject({ m5Struktur: false, entryOb: false });
    expect(ok('16T17:11', '16T16:55')).toMatchObject({ m5Struktur: true, fvg: false, entryOb: false });
    expect(ok('16T18:08', '16T16:20')).toMatchObject({ m5Struktur: true, fvg: true, entryOb: true });
  });

  it('ein DOB trägt einen Entry, den ersten: der OB nach OB2 nur ohne früheren Trade am selben Paar', () => {
    const t = (entryTime, o = {}) => ({ direction: 'short', entryTime, entryPrice: entryTime, stopPrice: 500, treffer: true, ob1: [{ startTime: 1, andere: [] }], ob2: { startTime: 2 }, ...o });
    const ob2 = t(100), danach = t(200, { entryOb: { startTime: 3 } }), anderes = t(300, { entryOb: { startTime: 3 }, ob2: { startTime: 4 } });
    expect(tradeSetup3Trades([danach, ob2, anderes])).toEqual([ob2, anderes]);
    expect(tradeSetup3Trades([{ ...ob2, treffer: false }, danach])).toEqual([danach]);
    const zuerst = t(50, { entryOb: { startTime: 3 } });
    expect(tradeSetup3Trades([ob2, zuerst])).toEqual([zuerst]);
  });

  it('eine Zeile, die nicht trägt, verdrängt den Trade mit derselben Engulfing nicht, auch bei weiterem SL', () => {
    const t = o => ({ direction: 'short', entryTime: 100, entryPrice: 10, treffer: true, ob1: [{ startTime: 1, andere: [] }], ob2: { startTime: 2 }, ...o });
    const gut = t({ stopPrice: 12 });
    expect(tradeSetup3Trades([gut, t({ stopPrice: 15, treffer: false, entryOb: { startTime: 3 } })])).toEqual([gut]);
  });
});
