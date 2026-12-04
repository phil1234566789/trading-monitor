// M5 Analyse: dieselbe Analyse wie H4/H1 auf der M5-Ebene, ohne Kind-Retest, ohne Konsolidierung, mit eigenen Labels, Pin-Typen
// und Pivots (XAU-Fixture 22.10.2026, Zeiten Berlin, MESZ).
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { analyzeChain, strukturAnalyse } from '../src/structure2/structure2.js';
import { FENSTER_SEC } from '../src/structure2/h4Analyse.js';
import { renderH4Analyse } from '../src/h4AnalyseRendering.js';
import { createH4PinListen, h4PinQuellen } from '../src/h4AnalysePins.js';
import { chartObjectPinCandidates } from '../src/chartObjectRegistry.js';
import { analysePivots } from '../src/composables/usePriceChartStructure2.js';
import { m5Zonen } from '../src/structure2/chain.js';
import { h4Targets } from '../src/structure2/h4Targets.js';
import { markIgnoredCandles } from '../src/chartTechnik/index.ts';
import { berlinOffsetMinutes } from '../src/berlinTime.js';

const d = JSON.parse(fs.readFileSync(new URL('./fixtures/structure2/xauusd-2026-10-22.json', import.meta.url)));
const B = s => Date.parse(`${s}+02:00`) / 1000;
const stand = (replay, markiere = x => x) => {
  const asOf = B(replay);
  const chain = analyzeChain(markiere(Object.fromEntries(Object.entries(d).map(([k, r]) => [k, Array.isArray(r) ? r.filter(c => c.time === undefined || c.time < asOf) : r]))));
  return { asOf, chain, a: strukturAnalyse(chain, { tf: 'M5', asOf }), c5: chain.levels.M5.candles };
};
const zeichne = ({ a, c5 }, sicht) => {
  const state = { tf: 'M5', primitives: [], pins: createH4PinListen('M5') };
  renderH4Analyse({ attachPrimitive() {}, detachPrimitive() {} }, a, state, c5, 300, sicht);
  return state;
};
const staende = ['2026-10-20T15:00', '2026-10-21T16:00', '2026-10-22T05:03', '2026-10-22T10:52'].map(r => stand(r));

describe('M5 Analyse', () => {
  it('rechnet auf der M5-Ebene: Sweeps auf M5-Kerzen, eigene Ranges, kein Kind-Retest', () => {
    for (const { a, chain, asOf } of staende) {
      expect(a.trend).toMatch(/up|down/);
      const zeiten = new Set(chain.levels.M5.candles.map(c => c.time));
      expect(a.ls.length).toBeGreaterThan(0);
      for (const l of a.ls) expect(zeiten.has(l.sweepZeit)).toBe(true);
      expect(a.ranges).not.toEqual(strukturAnalyse(chain, { tf: '1H', asOf }).ranges);
      expect(a.obKind).toBeNull();
      expect(a.targets.some(t => t.art === 'target')).toBe(true);
    }
  });

  it('M5-OB-Retests aus M5-Zonen, die die Kette (und damit die Drehungen der Ebenen) nicht kennt', () => {
    const { a, chain } = staende[3];
    expect(a.retests.length).toBeGreaterThan(0);
    expect(chain.zones.some(z => z.tf === 'M5')).toBe(false);
  });

  it('keine Konsolidierung auf M5 (Philip)', () => {
    expect(staende[3].chain.levels.M5.segments.some(s => s.phase === 'konsolidierung')).toBe(false);
  });

  it('Rückblick: 5-Tage-Fenster, ältere Ranges fehlen', () => {
    expect(FENSTER_SEC.M5).toBe(5 * 86400);
    const { a, asOf } = staende[3];
    const ersterTrend = a.ranges[0].start.zeit;
    expect(ersterTrend).toBeLessThanOrEqual(asOf - FENSTER_SEC.M5);
    expect(ersterTrend).toBeGreaterThan(d['5m'][0].time);
  });

  it('Labels mit TF: M5-LS, M5-OB Retest; keine 4H/1H/M15-Beschriftung', () => {
    const labels = new Set(staende.flatMap(s => zeichne(s).primitives.map(p => p.h4Pin.label)));
    for (const l of ['M5-LS', 'M5-OB Retest', 'Uptrend.low', 'Downtrend.high', 'Protected', 'CHoCH', 'Long-Target', 'Short-Target']) expect(labels).toContain(l);
    expect([...labels].filter(l => /^(4H|1H|M15)/.test(l))).toEqual([]);
  });

  it('eigene Pin-Typen m5_analyse_*, Version m5-analyse-v1, Schlüssel eindeutig', () => {
    const state = zeichne(staende[3]);
    const quellen = h4PinQuellen(state.pins);
    expect(quellen.every(q => q.type.startsWith('m5_analyse_'))).toBe(true);
    const objekte = quellen.flatMap(q => q.primitives.map(p => ({ type: q.type, obj: q.objectOf(p) })));
    expect(objekte.length).toBe(state.primitives.length);
    expect(new Set(objekte.map(o => `${o.type}:${o.obj.key}`)).size).toBe(objekte.length);
    const snap = chartObjectPinCandidates(0, 0, [{ type: objekte[0].type, primitives: [{ distanceTo: () => 0 }], objectOf: () => objekte[0].obj }],
      { symbol: 'XAUUSD', currentBar: '5m' }, 1)[0].snapshot;
    expect(snap.algoVersion).toBe('m5-analyse-v1');
  });

  it('Pivots-Toggle: M5-Pivots nur mit M5 Analyse + Pivots, nur bis Chart-TF M5, ohne die schon gezeigten 1H- und 4H-Pivots', () => {
    const { chain, asOf, c5 } = staende[3];
    const p = (analysen, barSeconds = 300) => analysePivots(chain, { show: false, analysen, barSeconds, asOf, candles: c5 });
    expect(p({ M5: { on: true, pivots: false } }).M5).toEqual([]);
    expect(p({ M5: { on: false, pivots: true } }).M5).toEqual([]);
    const nurM5 = p({ M5: { on: true, pivots: true } }).M5;
    expect(nurM5.length).toBeGreaterThan(0);
    expect(p({ M5: { on: true, pivots: true } }, 900).M5).toEqual([]);
    const alle = p({ '4H': { on: true, pivots: true }, '1H': { on: true, pivots: true }, M5: { on: true, pivots: true } });
    const id = m => `${m.dir}|${m.price}|${m.structureStartTime}`, hoeher = new Set([...alle['4H'], ...alle['1H']].map(id));
    expect(hoeher.size).toBeGreaterThan(0);
    expect(alle.M5.some(m => hoeher.has(id(m)))).toBe(false);
    expect(alle.M5.length).toBeLessThan(nurM5.length);
  });

  describe('Spread Hour (Philip): Kerzen bleiben in der Struktur, aber keine M5-OBs, -LS und -Targets daraus', () => {
    const SPREAD_HOUR = [{ fromMinutes: 1380, toMinutes: 0, days: [0, 1, 2, 3, 4, 5], ignoreLiquidity: true }];
    const flag = (bars, bar) => ({ ...bars, [bar]: markIgnoredCandles(bars[bar], SPREAD_HOUR, s => berlinOffsetMinutes(s * 1000)) });
    const flagZeiten = zeiten => bars => ({ ...bars, '5m': bars['5m'].map(c => (zeiten.has(c.time) ? { ...c, ignored: true } : c)) });

    it('kein M5-LS von einem Pivot an einer Spread-Hour-Kerze; Struktur und Pivots bleiben gleich', () => {
      const { a, chain } = staende[3], ls = a.ls[0];
      const m = stand('2026-10-22T10:52', flagZeiten(new Set([ls.zeit])));
      expect(m.a.ls.some(l => l.zeit === ls.zeit)).toBe(false);
      expect(m.a.ls.length).toBe(a.ls.length - 1);
      expect(m.chain.levels.M5.pivots).toEqual(chain.levels.M5.pivots);
      expect(m.a.ranges).toEqual(a.ranges);
    });

    it('keine M5-OBs aus Fenstern mit Spread-Hour-Kerze', () => {
      const roh = staende[3].chain, m = stand('2026-10-22T10:52', bars => flag(bars, '5m')).chain;
      const ign = m.levels.M5.candles.filter(c => c.ignored).map(c => c.time);
      expect(ign.length).toBeGreaterThan(0);
      expect(m5Zonen(m).length).toBeLessThan(m5Zonen(roh).length);
      // Nur Zonen fallen weg (FVG-Fenster mit Spread-Hour-Kerze), es kommt keine dazu.
      const key = z => `${z.dir}|${z.startTime}`, alle = new Set(m5Zonen(roh).map(key));
      expect(m5Zonen(m).every(z => alle.has(key(z)))).toBe(true);
    });

    it('4H und 1H (HTF): ein LS an einer markierten Kerze bleibt', () => {
      const { chain, asOf } = staende[3], ls1H = strukturAnalyse(chain, { tf: '1H', asOf }).ls;
      const zeiten = new Set(ls1H.map(l => l.zeit));
      expect(zeiten.size).toBeGreaterThan(0);
      const m = stand('2026-10-22T10:52', bars => ({ ...bars, '1h': bars['1h'].map(c => (zeiten.has(c.time) ? { ...c, ignored: true } : c)) }));
      expect(m.chain.levels['1H'].candles.filter(c => c.ignored).length).toBe(zeiten.size);
      expect(strukturAnalyse(m.chain, { tf: '1H', asOf }).ls.map(l => l.zeit)).toEqual(ls1H.map(l => l.zeit));
    });

    it('Spread-Hour-Pivot ist kein Target, das nächste dahinter zählt (target-findung.md)', () => {
      const sh = { zeit: 1, preis: 1.1 }, dahinter = { zeit: 2, preis: 1.09 };
      const range = { start: { preis: 1.0 }, ende: { zeit: 3, preis: 1.2 } };
      const ctx = { trend: 'up', kurs: 1.15, range, protectedLevel: sh, lqLevel: [dahinter], zonen: [] };
      expect(h4Targets(ctx).find(t => t.seite === 'short').preis).toBe(1.1);
      expect(h4Targets({ ...ctx, keinTarget: p => p === sh }).find(t => t.seite === 'short').preis).toBe(1.09);
      // Korrektur-Tief in der Spread Hour: wie ohne bestätigtes Tief, ersatzweise die nächste bullische OB-Kante.
      const ob = { dir: 1, top: 1.08, bottom: 1.07 };
      expect(h4Targets({ ...ctx, zonen: [ob], protectedErreicht: true, korrekturTief: sh, keinTarget: p => p === sh }).find(t => t.seite === 'short'))
        .toMatchObject({ preis: 1.08, ersatz: true });
    });
  });
});
