// Spezifikationstest gemeinsamer Struktur-Check (Trade-Setup 3.0, alle Setups). Philip, 19.12.2026: „WENN H1 interner schenkel bullisch · dann
// warten wir ab bis der M5 schenkel bärisch bricht · das passiert mit dem M5 internen schenkel vom LS aus bis runter 16.11. 17:35, welcher
// 16.11. 15:20 bricht“; „gilt für alle setups in Trade-setup 3.0“. Zeiten Berlin (MEZ). Kerzen: XAUUSD aus forex_candles.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { analyzeChain, strukturAnalyse, gueltigeM5Bos, h1Fall } from '../src/chartTechnik/index.ts';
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
