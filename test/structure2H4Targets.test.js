// Spezifikation „H4 Analyse: Targets und POIs“ an Philips drei GBP-Fällen (Philip 02.12., Zeiten Berlin, MEZ +01:00). Nie aufweichen.
// Vorläufig: die Chart-Oberkante 1,37873 in Fall 3.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { analyzeChain, h4Analyse } from '../src/structure2/structure2.js';
import { lsGueltig } from '../src/structure2/h4Analyse.js';
import { h4Targets } from '../src/structure2/h4Targets.js';
import { renderH4Analyse } from '../src/h4AnalyseRendering.js';
import { detectOrderBlocks } from '../src/orderBlockDetection.js';
import { obMinimum } from '../src/instrumentConfig.js';
import { htfObCandles, markIgnoredCandles } from '../src/sessionOccurrences.js';
import { berlinOffsetMinutes } from '../src/berlinTime.js';
import { closedReplayEvaluationTime } from '../src/tradeSetupChecklistTimeBasis.js';

const g = JSON.parse(fs.readFileSync(new URL('./fixtures/structure2/gbpusd-2026-4h.json', import.meta.url)))['4h'];
const B = s => Date.parse(s) / 1000;
// GBP-Sessions mit relevantem High/Low (Asia, MMM, NY, WE).
const SESSIONS = [[0, 420, [1, 2, 3, 4, 5]], [630, 780, [1, 2, 3, 4, 5]], [840, 1320, [1, 2, 3, 4, 5]], [1380, 4260, [5]]]
  .map(([fromMinutes, toMinutes, days]) => ({ fromMinutes, toMinutes, days, highLowRelevant: true, ignoreLiquidity: false }));
const offset = sec => berlinOffsetMinutes(sec * 1000);
const chainOf = rows => analyzeChain({ instrument: 'GBPUSD', '4h': rows }, { chain: ['4H'] });
// alle: mit Kerzen nach asOf in der Kette (Vorgriff-Probe), sonst nur geschlossene wie im Replay.
const analyse = (asOf, alle = false) => {
  const zu = g.filter(c => c.time + 14400 <= asOf);
  const chartObs = detectOrderBlocks(htfObCandles(markIgnoredCandles(zu, SESSIONS, offset), SESSIONS, offset), '4H', false, obMinimum('GBPUSD', '4H'));
  return h4Analyse(chainOf(alle ? g : zu), { asOf, chartObs });
};
const werte = a => Object.fromEntries(a.targets.map(t => [`${t.seite}-${t.art}`, t.preis]));
const nahe = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, expect.closeTo(v, 6)]));

describe('H4 Analyse: Targets und POIs, GBP', () => {
  for (const [replay, soll] of [
    ['2026-01-29T09:00+01:00', { 'long-target': 1.38684, 'short-target': 1.37481 }],
    ['2026-01-30T07:00+01:00', { 'long-target': 1.38142, 'short-poi': 1.37876, 'short-target': 1.36996 }],
    ['2026-02-01T19:00+01:00', { 'long-target': 1.37873, 'short-poi': 1.37319, 'short-target': 1.36425 }],
  ]) {
    it(`Replay ${replay.slice(0, 16)}`, () => expect(werte(analyse(B(replay)))).toEqual(nahe(soll)));
    it(`Replay ${replay.slice(0, 16)}: spätere Kerzen in der Kette ändern nichts`, () => expect(werte(analyse(B(replay), true))).toEqual(nahe(soll)));
  }

  // Philip 02.12.: „POI an die kante dieses OBs pls“ (OB 30.01. 19:00). Der Replay zeigt die letzte Kerze komplett, asOf ist ihr Schluss.
  const jetzt = B('2026-11-20T00:00+01:00');
  for (const [replay, soll] of [
    ['2026-01-29T09:00+01:00', { 'long-target': 1.38684, 'short-target': 1.37481 }],
    ['2026-01-30T07:00+01:00', { 'long-target': 1.38142, 'short-poi': 1.37876, 'short-target': 1.36996 }],
    ['2026-02-01T19:00+01:00', { 'long-target': 1.37573, 'short-poi': 1.36996, 'short-target': 1.36425 }],
  ]) {
    it(`4H-Chart, Replay ${replay.slice(0, 16)}: bis zum Schluss der letzten gezeigten Kerze`, () =>
      expect(werte(analyse(closedReplayEvaluationTime(B(replay), jetzt, g, '4h')))).toEqual(nahe(soll)));
  }

  it('M5- und 1H-Chart, Replay 01.02. 19:00: offene 4H-Kerze zählt nicht', () => {
    const r = B('2026-02-01T19:00+01:00');
    for (const [bar, sec] of [['5m', 300], ['1h', 3600]]) {
      const asOf = closedReplayEvaluationTime(r, jetzt, [{ time: r - sec }, { time: r }, { time: r + sec }], bar);
      expect(asOf).toBe(r + sec);
      expect(werte(analyse(asOf))).toEqual(nahe({ 'long-target': 1.37873, 'short-poi': 1.37319, 'short-target': 1.36425 }));
    }
  });

  it('PriceChart rechnet Struktur 2.0 mit dem Schluss der letzten gezeigten Kerze, nicht mit replayUntil', () => {
    const src = fs.readFileSync(new URL('../src/components/PriceChart.vue', import.meta.url), 'utf8');
    const fn = src.slice(src.indexOf('function refreshStructure2Internal()'), src.indexOf('function refreshRsiDivergenceInternal()'));
    expect(fn).toMatch(/asOf = closedReplayEvaluationTime\(props\.replayUntil, now, allCandles, props\.currentBar\) \?\? props\.replayUntil/);
    expect(fn).toMatch(/barSecondsFor\(props\.currentBar\), asOf,/);
  });

  // Philip 02.12. zur Fib-Grenze 0,382: „wenn das 4h LS vom 19.01. 23:00 dabei ist, dann ja ok“. Fib mit dem Uptrend.high zum Stand asOf.
  it('Replay 21.01. 07:00, vor dem Sweep: LQ-Level 19.01. 23:00 (Fib 0,477) ist Kandidat und Short-Target, danach LS', () => {
    const asOf = B('2026-01-21T07:00+01:00'), a = analyse(asOf), zeit = B('2026-01-19T23:00+01:00');
    const range = a.ranges.at(-1);
    expect(range).toMatchObject({ richtung: 'up', start: { preis: 1.33199 }, ende: { zeit: B('2026-01-20T07:00+01:00'), preis: 1.34914 } });
    expect((range.ende.preis - 1.34096) / (range.ende.preis - range.start.preis)).toBeCloseTo(0.477, 3);
    expect(werte(a)).toEqual(nahe({ 'long-target': 1.34914, 'short-target': 1.34096 }));
    // Das Level ist hier zugleich das Protected; ohne Protected und OBs muss es allein als LQ-Level tragen.
    const L = chainOf(g.filter(c => c.time + 14400 <= asOf)).levels['4H'], p = L.pivots.find(x => x.typ === 'low' && x.zeit === zeit);
    expect(lsGueltig(L, p, 'up', asOf, asOf)).toBe(true);
    const nurLq = h4Targets({ trend: 'up', kurs: L.candles.at(-1).close, range, protectedLevel: undefined, lqLevel: [p], zonen: [] });
    expect(nurLq.find(t => t.seite === 'short').preis).toBeCloseTo(1.34096, 6);
    expect(analyse(asOf + 14400).ls).toContainEqual({ typ: 'low', zeit, preis: expect.closeTo(1.34096, 6), sweepZeit: asOf });
  });

  it('Die Fib-Grenze betrifft nur Targets: LS 16.01. 11:00 (Fib 0,375) bleibt', () => {
    expect(analyse(B('2026-01-21T11:00+01:00')).ls.some(l => l.typ === 'high' && l.zeit === B('2026-01-16T11:00+01:00'))).toBe(true);
  });

  it('Replay 30.01. 07:00: Strecken rechts der letzten Kerze, Labels und Farben', () => {
    const a = analyse(B('2026-01-30T07:00+01:00')), letzte = B('2026-01-30T03:00+01:00'), out = [];
    renderH4Analyse({ attachPrimitive: p => out.push(p), detachPrimitive() {} }, a, { primitives: [] }, g.filter(c => c.time <= letzte), 14400);
    const t = out.filter(p => p._options.futureBarSeconds);
    expect(t.map(p => p._options.label)).toEqual(['Long-Target', 'Short-POI', 'Short-Target']);
    for (const p of t) expect([p._level.pivotTime, p._level.endTime]).toEqual([letzte + 14400, letzte + 11 * 14400]);
    expect(t[0]._options.color).not.toBe(t[1]._options.color);
    expect(t[1]._options.color).toBe(t[2]._options.color);
  });

  it('Wochenende: OB 30.01. 19:00 ist erst mit Schluss der Kerze 01.02. 19:00 bekannt (01.02. 23:00)', () => {
    const z = chainOf(g).zones.find(x => x.tf === '4H' && x.startTime === B('2026-01-30T19:00+01:00'));
    expect(z.knownAt).toBe(B('2026-02-01T23:00+01:00'));
  });
});

describe('h4Targets: Regel, Long und gespiegelt', () => {
  const ob = (dir, bottom, top, startTime = 1) => ({ dir, bottom, top, startTime });
  const basis = { trend: 'up', kurs: 100, range: { start: { preis: 60 }, ende: { preis: 120 } }, protectedLevel: { preis: 85 }, lqLevel: [], zonen: [] };
  // Preise an 100 spiegeln, Richtungen tauschen.
  const s = x => 200 - x;
  const spiegelOb = z => ob(-z.dir, s(z.top), s(z.bottom), z.startTime);
  const spiegel = i => ({ ...i, trend: 'down', range: { start: { preis: s(i.range.start.preis) }, ende: { preis: s(i.range.ende.preis) } },
    protectedLevel: { preis: s(i.protectedLevel.preis) }, lqLevel: i.lqLevel.map(p => ({ preis: s(p.preis) })),
    zonen: i.zonen.map(spiegelOb), chartObs: i.chartObs?.map(spiegelOb) });
  const key = ts => ts.map(t => [t.seite, t.art, t.preis]);
  for (const [name, input, soll] of [
    ['ohne Verteidigung: Trend-Extrem und Protected', {}, [['long', 'target', 120], ['short', 'target', 85]]],
    ['die nähere von zwei Verteidigungen zählt, beidseitig', { zonen: [ob(-1, 110, 112), ob(-1, 104, 106, 2), ob(1, 88, 90), ob(1, 94, 96, 2)] },
      [['long', 'target', 106], ['short', 'poi', 104], ['short', 'target', 96]]],
    ['Chart-Außenkante nur fürs Target', { zonen: [ob(-1, 104, 106)], chartObs: [ob(-1, 103, 109)] },
      [['long', 'target', 109], ['short', 'poi', 104], ['short', 'target', 85]]],
    ['LQ-Level ab Fib 0,382 (97,08) ist näher als das Protected', { lqLevel: [{ preis: 97 }] }, [['long', 'target', 120], ['short', 'target', 97]]],
    ['LQ-Level unter Fib 0,382 zählt nicht', { lqLevel: [{ preis: 97.2 }] }, [['long', 'target', 120], ['short', 'target', 85]]],
    ['schwache Verteidigung (Fib unter 0,382) bleibt Target', { zonen: [ob(1, 97.5, 98.5)] }, [['long', 'target', 120], ['short', 'target', 98.5]]],
  ]) {
    const lang = { ...basis, ...input };
    it(`Uptrend: ${name}`, () => expect(key(h4Targets(lang))).toEqual(soll));
    it(`Downtrend: ${name}`, () => expect(key(h4Targets(spiegel(lang))))
      .toEqual(soll.map(([seite, art, p]) => [seite === 'long' ? 'short' : 'long', art, expect.closeTo(s(p), 9)])));
  }
});
