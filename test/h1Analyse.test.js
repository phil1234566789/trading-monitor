// H1 Analyse: dieselbe Analyse wie H4 eine Ebene tiefer, mit eigenen Labels, Pin-Typen und Unter-Toggles (GBP, Kerzen der H4-Abnahme, Zeiten Berlin, MEZ).
import { describe, it, expect } from 'vitest';
import { kette, ladeKerzen } from './h4AbnahmeStand.js';
import { replayKerzen } from './helpers/replay.js';
import { h4Analyse, strukturAnalyse } from '../src/chartTechnik/index.ts';
import { renderH4Analyse } from '../src/h4AnalyseRendering.js';
import { createH4PinListen, h4PinQuellen } from '../src/h4AnalysePins.js';
import { chartObjectPinCandidates } from '../src/chartObjectRegistry.js';
import { analysePivots } from '../src/composables/usePriceChartStructure2.js';

const kerzen = ladeKerzen();
const B = s => Date.parse(`${s}+01:00`) / 1000;
const REPLAYS = ['2026-01-21T07:00', '2026-01-30T11:00', '2026-02-04T15:00', '2026-02-09T15:00'];
const zeichne = (a, chartKerzen, sec, sicht, tf = '1H') => {
  const state = { tf, primitives: [], pins: createH4PinListen(tf) };
  renderH4Analyse({ attachPrimitive() {}, detachPrimitive() {} }, a, state, chartKerzen, sec, sicht);
  return state;
};
const h1 = replay => {
  const asOf = B(replay), chain = kette(kerzen, asOf);
  return { asOf, chain, a: strukturAnalyse(chain, { tf: '1H', asOf }), c1: replayKerzen(kerzen['1h'], asOf, '1h') };
};
const staende = REPLAYS.map(h1);

describe('H1 Analyse', () => {
  it('H4 über strukturAnalyse ist die abgenommene h4Analyse, nur mit neutralen Feldnamen', () => {
    const { asOf, chain } = staende[0];
    const { obRetest, obKind, ...rest } = strukturAnalyse(chain, { tf: '4H', asOf });
    expect({ ...rest, ob4H: obRetest, ob1H: obKind }).toEqual(h4Analyse(chain, { asOf }));
  });

  it('rechnet auf der 1H-Ebene: Sweeps auf 1H-Kerzen, eigene Ranges', () => {
    for (const { a, chain, asOf } of staende) {
      expect(a.trend).toMatch(/up|down/);
      const zeiten1H = new Set(chain.levels['1H'].candles.map(c => c.time));
      for (const l of a.ls) expect(zeiten1H.has(l.sweepZeit)).toBe(true);
      expect(a.ranges.length).toBeGreaterThan(0);
      expect(a.ranges).not.toEqual(strukturAnalyse(chain, { tf: '4H', asOf }).ranges);
    }
  });

  it('Labels mit TF: 1H … Inducement, 1H-OB Retest; keine 4H-Beschriftung', () => {
    const labels = new Set(staende.flatMap(({ a, c1 }) => zeichne(a, c1, 3600).primitives.map(p => p.h4Pin.label)));
    expect([...labels].some(l => /^1H (Minor|Medium|Major) Inducement$/.test(l))).toBe(true);
    for (const l of ['1H-OB Retest', 'Uptrend.low', 'Downtrend.high', 'Protected', 'CHoCH', 'Long-Target', 'Short-Target']) expect(labels).toContain(l);
    expect([...labels].filter(l => l.startsWith('4H'))).toEqual([]);
  });

  it('Kind-Retest heißt nach dem Kind-TF (M15)', () => {
    const { a, c1 } = staende[0];
    const ob = { dir: 1, startTime: c1.at(-20).time, top: 1.3, bottom: 1.29, retestZeit: c1.at(-5).time };
    expect(zeichne({ ...a, obKind: ob }, c1, 3600).primitives.map(p => p.h4Pin.label)).toContain('M15-OB Retest');
  });

  it('eigene Pin-Typen h1_analyse_*, Version h1-analyse-v1, Schlüssel eindeutig', () => {
    const state = zeichne(staende[2].a, staende[2].c1, 3600);
    const quellen = h4PinQuellen(state.pins);
    expect(quellen.every(q => q.type.startsWith('h1_analyse_'))).toBe(true);
    const objekte = quellen.flatMap(q => q.primitives.map(p => ({ type: q.type, obj: q.objectOf(p) })));
    expect(objekte.length).toBe(state.primitives.length);
    expect(new Set(objekte.map(o => `${o.type}:${o.obj.key}`)).size).toBe(objekte.length);
    const ctx = { symbol: 'GBPUSD', currentBar: '1h' };
    const snap = chartObjectPinCandidates(0, 0, [{ type: objekte[0].type, primitives: [{ distanceTo: () => 0 }], objectOf: () => objekte[0].obj }], ctx, 1)[0].snapshot;
    expect(snap.algoVersion).toBe('h1-analyse-v1');
    expect(Object.keys(createH4PinListen()).every(t => t.startsWith('h4_analyse_'))).toBe(true);
  });

  it('Sicht-Toggles blenden nur Beschriftungen aus, Linien bleiben', () => {
    const { a, c1 } = staende[1];
    const texte = sicht => zeichne(a, c1, 3600, sicht).primitives.map(p => p._options.label);
    const alle = texte();
    for (const [key, weg] of [['protected', 'Protected'], ['choch', 'CHoCH'], ['trend', 'Uptrend.low']]) {
      const ohne = texte({ [key]: false });
      expect(ohne.length).toBe(alle.length);
      expect(alle).toContain(weg);
      expect(ohne).not.toContain(weg);
    }
  });

  it('Pivots-Toggle: 1H-Pivots nur mit H1 Analyse + Pivots, nur bis Chart-TF 1H, ohne die schon gezeigten 4H-Pivots', () => {
    const { chain, asOf, c1 } = staende[3];
    const p = (analysen, barSeconds = 3600) => analysePivots(chain, { analysen, barSeconds, asOf, candles: c1 });
    expect(p({ '1H': { on: true, pivots: false } })['1H']).toEqual([]);
    expect(p({ '1H': { on: false, pivots: true } })['1H']).toEqual([]);
    const nur1H = p({ '1H': { on: true, pivots: true } })['1H'];
    expect(nur1H.length).toBeGreaterThan(0);
    expect(nur1H.every(m => m.structureStartTime >= c1[0].time)).toBe(true);
    expect(p({ '1H': { on: true, pivots: true } }, 14400)['1H']).toEqual([]);
    const beide = p({ '4H': { on: true, pivots: true }, '1H': { on: true, pivots: true } });
    const id = m => `${m.dir}|${m.price}|${m.structureStartTime}`, vier = new Set(beide['4H'].map(id));
    expect(beide['4H'].length).toBeGreaterThan(0);
    expect(beide['1H'].some(m => vier.has(id(m)))).toBe(false);
    expect(beide['1H'].length).toBeLessThan(nur1H.length);
  });

  it('Struktur 2.0 zeichnet keine Pivots, nur H4/H1/M5 Analyse (Philip: „bitte pivots vom STruktur 2.0 entfernen, da die pivots jetzt in H4, H1, M5 Analyse stecken“)', () => {
    const { chain, asOf, c1 } = staende[3];
    const mitStruktur = analysePivots(chain, { show: true, analysen: { '1H': { on: true, pivots: false } }, barSeconds: 3600, asOf, candles: c1 });
    expect(mitStruktur['4H']).toEqual([]);
    expect(mitStruktur['1H']).toEqual([]);
  });
});
