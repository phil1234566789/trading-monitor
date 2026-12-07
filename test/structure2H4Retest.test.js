// Spezifikation „4H-Retest: je OB eigener Lebenslauf“ (GBP 4H, Zeiten Berlin, MEZ). „retest ob wird angezeigt, bis sie tot ist oder das nächste
// target angelaufen wurde. mit einer zweiten OB hat das nix zu tun“. Replay T zeigt nur bis T geschlossene Kerzen (helpers/replay.js);
// Fälle aus dem Replay, der die Kerze T schon zeigte, stehen bei T + 4h.
import { describe, it, expect } from 'vitest';
import { analyse, kette, ladeKerzen } from './h4AbnahmeStand.js';
import { poiStand } from '../src/chartTechnik/index.ts';
import { renderH4Analyse } from '../src/h4AnalyseRendering.js';
import { replayKerzen } from './helpers/replay.js';

const B = s => Date.parse(`${s}+01:00`) / 1000;
const kerzen = ladeKerzen(), nahe = x => expect.closeTo(x, 6);
const stand = replay => analyse(kette(kerzen, B(replay)), B(replay)).a;
const boxen = (a, replay) => {
  const out = [];
  renderH4Analyse({ attachPrimitive: p => out.push(p), detachPrimitive() {} }, a, { primitives: [] }, replayKerzen(kerzen['4h'], B(replay), '4h'), 14400);
  return out.filter(p => p._zone).map(p => [p._options.label, p._zone.startTime]);
};

describe('4H-Retest: GBP-Fälle', () => {
  for (const replay of ['2026-02-10T11:00', '2026-02-11T11:00']) {
    it(`Replay ${replay}: nur der OB 04.02. 15:00 (Retest 09.02. 19:00), 30.01. 19:00 ist seit dem Target 1,36425 verbraucht`, () => {
      const a = stand(replay), start = B('2026-02-04T15:00');
      expect(a.retests.map(r => [r.startTime, r.retestZeit])).toEqual([[start, B('2026-02-09T19:00')]]);
      expect(a.ob4H).toMatchObject({ startTime: start, bottom: nahe(1.36943), top: nahe(1.37287) });
      expect(a.trendPoi).toMatchObject({ gold: true, ob: { startTime: start } });
      const b = boxen(a, replay);
      expect(b.some(([, s]) => s === B('2026-01-30T19:00'))).toBe(false);
      expect(b.filter(([, s]) => s === start).length).toBe(1);
    });
  }
  for (const replay of ['2026-02-04T11:00', '2026-02-04T19:00']) {
    it(`Replay ${replay}: Uptrend, der goldene Short-POI 30.01. 15:00 ist POI der Gegenseite und kein 4H-Retest in Trendrichtung`, () => {
      const a = stand(replay);
      expect([a.trend, a.ob4H, a.retests]).toEqual(['up', null, []]);
      expect(a.targets.find(t => t.art === 'poi')).toMatchObject({ gold: true, ob: { startTime: B('2026-01-30T15:00') } });
    });
  }
});

describe('4H-Retest: Lebenslauf', () => {
  const sec = 10, kontext = () => ({ range: { start: { preis: 0 }, ende: { preis: 300 } }, protectedLevel: { preis: 50 }, lqLevel: [] });
  const ob = (bottom, top, startTime) => ({ dir: 1, bottom, top, knownAt: 5, startTime });
  const lauf = (rows, zonen) => poiStand({ candles: rows.map(([low, high, close], i) => ({ time: i * sec, low, high, close, open: close })), sec, zonen, ls: [], pip: 1,
    trendAt: () => 'up', kontext, retestZonen: zonen }).retests.map(r => [r.startTime, r.retestZeit]);
  const ruhig = [200, 205, 203], a = ob(170, 185, 1), b = ob(150, 160, 2);
  it('erste Berührung beginnt, Bruch beendet', () => {
    expect(lauf([ruhig, ruhig], [a])).toEqual([]);
    expect(lauf([ruhig, ruhig, [184, 205, 203]], [a])).toEqual([[1, 20]]);
    expect(lauf([ruhig, ruhig, [184, 205, 203], [169, 205, 203]], [a])).toEqual([]);
  });
  it('Target beim Retest erreicht: verbraucht, eine spätere Berührung macht ihn nicht wieder zum Retest', () => {
    expect(lauf([ruhig, ruhig, [184, 205, 203], [200, 301, 250]], [a])).toEqual([]);
    expect(lauf([ruhig, ruhig, [184, 205, 203], [200, 301, 250], ruhig, [184, 205, 203]], [a])).toEqual([]);
  });
  it('eine zweite Berührung vor dem Ende ändert die Retest-Zeit nicht', () => {
    expect(lauf([ruhig, ruhig, [184, 205, 203], ruhig, [184, 205, 203]], [a])).toEqual([[1, 20]]);
  });
  it('mehrere OBs leben unabhängig, der mit der jüngsten ersten Berührung steht vorn', () => {
    expect(lauf([ruhig, ruhig, [184, 205, 203], [172, 205, 203], ruhig], [a])).toEqual([[1, 20]]);
    expect(lauf([ruhig, ruhig, [171, 205, 203], ruhig], [a, b])).toEqual([[1, 20]]);
    expect(lauf([ruhig, ruhig, [171, 205, 203], [155, 205, 203]], [ob(140, 185, 1), b])).toEqual([[2, 30], [1, 20]]);
  });
});
