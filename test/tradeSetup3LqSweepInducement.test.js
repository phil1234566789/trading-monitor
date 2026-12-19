// Spezifikationstest Trade-Setup 3.0 „LQ-Sweep + DOB“, Bedingung h1Richtung. Philip, 18.12.2026, GBPUSD 1H 19.10.2026 15:00: „1H swing trend ist
// down / 1h interne schenkel: runter und dann hoch ab 19.10. 09:00 / aber 1H Minor Inducement des pivots 19.10. 02:00 (asia.high) um 13:00
// => legitimiert den Short“. Zeiten Berlin (MESZ). Kerzen: GBPUSD aus forex_candles, 4H/1H ab 01.06., M5 ab 27.09.
// DOB-Paare und Entrys sind die Werte der DOB-Erkennung mit Stand am Entry.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { analyzeChain, strukturAnalyse, tradeSetup3LqSweep, dobM5OrderBlocks, TRADE_SETUP_3_LQ_BEDINGUNGEN } from '../src/chartTechnik/index.ts';
import { replayDaten } from './helpers/replay.js';
import { lqSweepFall } from './helpers/lqSweepFall.js';

const fx = JSON.parse(fs.readFileSync(new URL('./fixtures/structure2/gbpusd-2026-10-19-lq-inducement.json', import.meta.url)));
const BARS = ['4h', '1h', '5m'], B = s => Date.parse(`2026-10-${s}+02:00`) / 1000;
const daten = { instrument: fx.instrument, ...Object.fromEntries(BARS.map(b => [b, fx[b].map(([time, open, high, low, close, i]) => ({ time, open, high, low, close, ...(i ? { ignored: true } : {}) }))])) };
// Spiegel um 1,35: aus Short wird Long, Abstände bleiben.
// Die 1H-Kerze 19.10. 09:00 ist Hoch- und Tief-Pivot zugleich, und dort steht das Hoch immer zuerst; das spiegelt nicht. Darum bekommt sie hier kein
// eigenes Hoch (1,33341 statt 1,33361).
const preis = p => +(2.7 - p).toFixed(6), ohneDoppelPivot = c => (c.time === B('19T09:00') ? { ...c, high: 1.33341 } : c);
const spiegel = { ...daten, ...Object.fromEntries(BARS.map(b => [b, (b === '1h' ? daten[b].map(ohneDoppelPivot) : daten[b]).map(c => ({ ...c, open: preis(c.open), high: preis(c.low), low: preis(c.high), close: preis(c.close) }))])) };
const ANLASS = { uhr: '19T15:14', entryPrice: 1.33273, entryOb: { startTime: B('19T14:10'), istOb2: true }, pair: { ob1: { top: 1.33421, bottom: 1.33389 },
  ob1RetestZeit: B('19T13:21'), ob2StartTime: B('19T14:10'), ob2RecognizedAt: B('19T14:20'), recognizedAt: B('19T15:14') } };
const ANDERER_PIVOT = { uhr: '08T18:14', entryPrice: 1.32098, entryOb: { startTime: B('08T17:45'), istOb2: true }, pair: { ob1: { top: 1.32518, bottom: 1.32478 },
  ob1RetestZeit: B('08T16:34'), ob2StartTime: B('08T17:45'), ob2RecognizedAt: B('08T17:55'), recognizedAt: B('08T18:14') } };
const pruefe = (fall, { d = daten, direction = 'short', ...extra } = {}) => {
  const asOf = B(fall.uhr), r = replayDaten(d, asOf), chain = analyzeChain(r, { internEbenen: ['4H', '1H', 'M5'] }), dir = direction === 'short' ? -1 : 1;
  return { chain, asOf, r: tradeSetup3LqSweep(chain, { asOf, direction, entryPrice: fall.entryPrice, pair: fall.pair, entryOb: fall.entryOb,
    obs: dobM5OrderBlocks(r['5m'], 'GBPUSD').filter(o => o.dir === dir && o.recognizedAt <= asOf), ...extra }) };
};
const fehlend = r => TRADE_SETUP_3_LQ_BEDINGUNGEN.filter(b => !r.ok[b]);

describe('h1Richtung: 1H Inducement in Trendrichtung erlaubt die Richtung', () => {
  it('GBPUSD Short 19.10. 15:14: 1H intern steht dagegen, das Minor Inducement des Hochs 02:00 erlaubt die Richtung, M5 sperrt', () => {
    const { r } = pruefe(ANLASS);
    expect(fehlend(r)).toEqual(['m5Struktur']);
    expect(r).toMatchObject({ treffer: false, h1Fall: 'inducement', h1Trend: 'down', h1Intern: 'up',
      h1Inducement: { typ: 'high', zeit: B('19T02:00'), preis: 1.33382, sweepZeit: B('19T13:00'), stufe: 'minor' } });
    expect(r.ok.h1Intern).toBe(false);
  });

  // Philip, 19.12.2026: „WENN H1 interner schenkel bullisch · dann warten wir ab bis der M5 schenkel bärisch bricht“; „das ist eine erweiterung
  // für den STruktur-Check für einen validen trade-setup. gilt für alle setups in Trade-setup 3.0“.
  it('GBPUSD Short 08.10. 18:14 trägt über den Warte-Fall, nicht über das Inducement: die lebenden 1H Inducements sind andere Pivots als der Sweep', () => {
    const { r, chain, asOf } = pruefe(ANDERER_PIVOT);
    expect(r).toMatchObject({ treffer: true, h1Fall: 'warten', h1Trend: 'down', h1Intern: 'up', h1Inducement: null, ls: { typ: 'high', zeit: B('07T11:00') } });
    expect(fehlend(r)).toEqual([]);
    expect(strukturAnalyse(chain, { tf: '1H', asOf }).ls.some(l => l.typ === 'high' && l.zeit === B('08T04:00'))).toBe(true);
  });

  it('derselbe Short vor dem M5-Bruch (17:45) bleibt gesperrt: 1H intern steht dagegen, M5 hat noch nicht abwärts gebrochen', () => {
    const { ls, extrem } = pruefe(ANDERER_PIVOT).r, kraftquelle = { s: { ls, extrem, rk: {} }, ok: {} };
    expect(pruefe({ ...ANDERER_PIVOT, uhr: '08T17:50' }, { kraftquelle }).r).toMatchObject({ h1Fall: 'warten', ok: { m5Bos: true, h1Richtung: true } });
    const { r } = pruefe({ ...ANDERER_PIVOT, uhr: '08T17:49' }, { kraftquelle });
    expect(r).toMatchObject({ treffer: false, h1Trend: 'down', h1Intern: 'up', h1Inducement: null, h1Fall: null, ok: { m5Bos: false, h1Richtung: false } });
  });

  // Philip, 19.12.2026, auf „Muss M5 auch bei einem 1H Inducement zuerst brechen: ja, immer, oder nein, so lassen?“: „Ja, immer Bruch“.
  it('das Inducement hebt die M5-Gegenstruktur nicht auf: das HL 09:55 hält, der Short 15:14 ist mit und ohne Inducement gesperrt', () => {
    const { r } = pruefe(ANLASS);
    expect(r).toMatchObject({ treffer: false, h1Fall: 'inducement', gegenstruktur: { hl: { zeit: B('19T09:55'), gebrochen: null }, gebrochen: false }, ok: { m5Struktur: false } });
    const ohne = pruefe(ANLASS, { kraftquelle: { s: { ls: { ...r.ls, zeit: B('18T23:00') }, extrem: r.extrem, rk: {} }, ok: {} } }).r;
    expect(ohne).toMatchObject({ h1Inducement: null, ok: { m5Struktur: false } });
  });

  it('sobald ein M5-Schluss unter dem HL 1,33068 liegt, trägt der Inducement-Short: am oberen OB 14:00, am unteren 14:10 sperrt die offene FVG', () => {
    const d = { ...daten, '5m': daten['5m'].map(c => (c.time === B('19T15:05') ? { ...c, low: 1.33065, close: 1.33066 } : c)) };
    const { r } = pruefe({ ...ANLASS, entryOb: { startTime: B('19T14:00'), istOb2: false } }, { d });
    expect(fehlend(r)).toEqual([]);
    expect(r).toMatchObject({ treffer: true, h1Fall: 'inducement', entryObArt: 'oberer', gegenstruktur: { hl: { zeit: B('19T09:55'), gebrochen: B('19T15:10') }, gebrochen: true } });
    expect(fehlend(pruefe(ANLASS, { d }).r)).toEqual(['fvg']);
  });

  // Philips Pin: „seeeehr bärische interne M5 Struktur. kein long, solang nicht mal ein bärischer interner schenkel gebrochen ist“.
  it('Gold Long 11.03.2026 15:45 ist gesperrt: der Sweep 5153,93 ist 1H Inducement, aber das LH 13:30 (5196,50) hält', () => {
    const G = t => Date.parse(`2026-03-${t}+01:00`) / 1000;
    const r = lqSweepFall('xau-2026-03-11', G('11T15:45'), 'long', 5183.29, { startTime: G('11T15:00'), istOb2: true }, { ob1: { top: 5151.2, bottom: 5139.03 },
      ob1RetestZeit: G('11T14:51'), ob2StartTime: G('11T15:00'), ob2RecognizedAt: G('11T15:10'), recognizedAt: G('11T15:45') });
    expect(fehlend(r)).toEqual(['m5Struktur']);
    expect(r).toMatchObject({ treffer: false, h1Fall: 'inducement', ls: { preis: 5153.93 }, h1Inducement: { typ: 'low', preis: 5153.93 },
      gegenstruktur: { hl: { zeit: G('11T13:30'), preis: 5196.5, gebrochen: null }, gebrochen: false } });
  });

  it('durch einen 1H-Schluss über dem Hoch gebrochen: der 1H-Trend dreht, das Inducement ist tot, kein Short', () => {
    const d = { ...daten, '1h': daten['1h'].map(c => (c.time === B('19T14:00') ? { ...c, high: 1.3342, close: 1.334 } : c)) };
    const { r } = pruefe(ANLASS, { d });
    expect(r).toMatchObject({ h1Trend: 'up', h1Intern: 'up', h1Inducement: null, treffer: false });
    expect(r.ok.h1Richtung).toBe(false);
  });

  it('ein Inducement zählt erst mit dem Schluss der 1H-Kerze, die das Level holt', () => {
    const s = { ls: pruefe(ANLASS).r.ls, rk: {}, extrem: null }, vor = { ...ANLASS, uhr: '19T13:55' };
    expect(pruefe(vor, { kraftquelle: { s, ok: {} } }).r.h1Inducement).toBeNull();
    expect(pruefe({ ...vor, uhr: '19T14:00' }, { kraftquelle: { s, ok: {} } }).r.h1Inducement).toMatchObject({ zeit: B('19T02:00') });
  });

  it('gespiegelt: Long mit geholtem Tief im 1H-Uptrend, das Inducement erlaubt die Richtung, M5 sperrt', () => {
    const ob = { top: preis(1.33389), bottom: preis(1.33421) };
    const { r } = pruefe({ ...ANLASS, entryPrice: preis(1.33273), pair: { ...ANLASS.pair, ob1: ob } }, { d: spiegel, direction: 'long' });
    expect(fehlend(r)).toEqual(['m5Struktur']);
    expect(r).toMatchObject({ h1Trend: 'up', h1Intern: 'down', h1Inducement: { typ: 'low', preis: preis(1.33382), stufe: 'minor' } });
  });

  it('gegen den 1H-Trend hilft kein Inducement', () => {
    // Sweep des Anlass-Trades vorgegeben: als Short gibt es das Inducement, gegen den 1H-Abwärtstrend (Long) nicht.
    const kraftquelle = { s: { ls: pruefe(ANLASS).r.ls, rk: {}, extrem: null }, ok: {} };
    expect(pruefe(ANLASS, { kraftquelle }).r.h1Inducement).not.toBeNull();
    expect(pruefe(ANLASS, { direction: 'long', kraftquelle }).r.h1Inducement).toBeNull();
  });
});
