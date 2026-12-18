// Spezifikation „H4 Analyse: POI auch auf der Trend-Seite“ an GBP 4H (Zeiten Berlin, MEZ +01:00). Nie aufweichen.
// Bärischer OB = Short-POI, bullischer = Long-POI, unabhängig vom Trend. Replay T zeigt nur bis T geschlossene Kerzen (helpers/replay.js);
// Fälle aus dem Replay, der die Kerze T schon zeigte, stehen deshalb bei T + 4h.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { analyzeChain, h4Analyse, poiStand, htfObCandles, markIgnoredCandles } from '../src/chartTechnik/index.ts';
import { renderH4Analyse } from '../src/h4AnalyseRendering.js';
import { berlinOffsetMinutes } from '../src/berlinTime.js';
import { replayKerzen } from './helpers/replay.js';

const g = JSON.parse(fs.readFileSync(new URL('./fixtures/structure2/gbpusd-2026-4h.json', import.meta.url)))['4h'];
const B = s => Date.parse(`${s}+01:00`) / 1000;
const SESSIONS = [[0, 420, [1, 2, 3, 4, 5]], [630, 780, [1, 2, 3, 4, 5]], [840, 1320, [1, 2, 3, 4, 5]], [1380, 4260, [5]]]
  .map(([fromMinutes, toMinutes, days]) => ({ fromMinutes, toMinutes, days, highLowRelevant: true, ignoreLiquidity: false }));
const offset = sec => berlinOffsetMinutes(sec * 1000);
const markiert = rows => htfObCandles(markIgnoredCandles(rows, SESSIONS, offset), SESSIONS, offset);
const gespiegelt = g.map(c => ({ time: c.time, open: 2 - c.open, high: 2 - c.low, low: 2 - c.high, close: 2 - c.close }));
// 10.03. 05:00 steht mitten in einer 4H-Kerze und kennt nur die davor geschlossenen.
const analyse = (asOf, rows = g, alle = false) => h4Analyse(analyzeChain({ instrument: 'GBPUSD',
  '4h': markiert(alle ? rows : replayKerzen(rows, asOf, '4h')) }, { chain: ['4H'] }), { asOf });
const zeichne = (a, asOf, rows = g) => {
  const out = [];
  renderH4Analyse({ attachPrimitive: p => out.push(p), detachPrimitive() {} }, a, { primitives: [] }, replayKerzen(rows, asOf, '4h'), 14400);
  return out;
};
const nahe = x => expect.closeTo(x, 6);
const boxen = (out, label) => out.filter(p => p._zone && p._options.label === label);
const linien = out => out.filter(p => p._level && p._options.futureBarSeconds).map(p => [p._options.label, p._level.price]);

// [Name, asOf, OB-Start, unten, oben, Retest-Kerze oder null]
const FAELLE = [
  ['10.03. 05:00', B('2026-03-10T05:00'), '2026-03-01T19:00', 1.34593, 1.34902, null],
  ['06.03. 19:00', B('2026-03-06T19:00'), '2026-03-01T19:00', 1.34593, 1.34902, null],
  ['04.03. 03:00, erster Stand mit diesem OB', B('2026-03-04T03:00'), '2026-03-01T19:00', 1.34593, 1.34902, null],
  ['09.02. 19:00, vor dem Retest', B('2026-02-09T19:00'), '2026-02-04T15:00', 1.36943, 1.37287, null],
  ['09.02. 23:00, Retest: gold', B('2026-02-09T23:00'), '2026-02-04T15:00', 1.36943, 1.37287, '2026-02-09T19:00'],
  ['10.02. 19:00, gold, zweite Berührung', B('2026-02-10T19:00'), '2026-02-04T15:00', 1.36943, 1.37287, '2026-02-10T15:00'],
  ['11.02. 15:00, OB gebrochen: der nächste dahinter', B('2026-02-11T15:00'), '2026-01-29T23:00', 1.37876, 1.38142, null],
  ['06.02. 11:00, näherer OB', B('2026-02-06T11:00'), '2026-02-05T03:00', 1.36392, 1.36473, null],
];

describe('H4 Analyse: Short-POI im Downtrend, gespiegelt Long-POI im Uptrend', () => {
  for (const [name, asOf, ob, unten, oben, retest] of FAELLE) {
    const soll = { gold: !!retest, retestZeit: retest && B(retest) };
    it(`Replay ${name}`, () => {
      const a = analyse(asOf);
      expect(a.trend).toBe('down');
      expect(a.trendPoi).toEqual({ seite: 'short', preis: nahe(unten), ...soll, ob: { dir: -1, startTime: B(ob), bottom: nahe(unten), top: nahe(oben) } });
    });
    it(`Replay ${name}, Kurse gespiegelt`, () => {
      const a = analyse(asOf, gespiegelt);
      expect(a.trend).toBe('up');
      expect(a.trendPoi).toEqual({ seite: 'long', preis: nahe(2 - unten), ...soll, ob: { dir: 1, startTime: B(ob), bottom: nahe(2 - oben), top: nahe(2 - unten) } });
    });
    it(`Replay ${name}: spätere Kerzen in der Kette ändern nichts`, () => expect(analyse(asOf, g, true).trendPoi).toEqual(analyse(asOf).trendPoi));
  }
});

describe('H4 Analyse: Zeichnung des POI auf der Trend-Seite', () => {
  for (const [name, asOf] of FAELLE.slice(0, 2)) {
    it(`Replay ${name}: Box 1,34593–1,34902 nach rechts verlängert mit Label, Long-Target-Linie mit eigenem Label`, () => {
      const out = zeichne(analyse(asOf), asOf), [box] = boxen(out, 'Short-POI');
      expect([box._zone.startTime, box._zone.endTime]).toEqual([B('2026-03-01T19:00'), replayKerzen(g, asOf, '4h').at(-1).time + 11 * 14400]);
      expect([box._zone.bottom, box._zone.top]).toEqual([nahe(1.34593), nahe(1.34902)]);
      expect(linien(out).filter(([, preis]) => Math.abs(preis - 1.34593) < 1e-6)).toEqual([['Long-Target', nahe(1.34593)]]);
    });
    it(`Replay ${name}, Kurse gespiegelt: Short-Target-Linie und Long-POI-Box`, () => {
      const out = zeichne(analyse(asOf, gespiegelt), asOf, gespiegelt);
      expect(linien(out).map(([l]) => l)).toContain('Short-Target');
      expect(boxen(out, 'Long-POI').length).toBe(1);
    });
  }

  // Der OB 03.03. 03:00 ist hier verbraucht (Retest 04.03. 11:00). Der OB 03.03. 07:00 lebt: sein Retest 03.03. 19:00 lief, als das Tief
  // 02.03. 07:00 (1,33138) schon unterschritten war; Target ist das neue Tief 1,32524, bis hier nicht erreicht.
  it('Replay 06.03. 19:00: Retest-Box des OB 03.03. 07:00, die POI-Box 01.03. 19:00 bleibt', () => {
    const asOf = B('2026-03-06T19:00'), out = zeichne(analyse(asOf), asOf);
    expect(boxen(out, '4H-OB Retest').map(p => p._zone.startTime)).toEqual([B('2026-03-03T07:00')]);
    expect(boxen(out, 'Short-POI').map(p => p._zone.startTime)).toEqual([B('2026-03-01T19:00')]);
  });

  it('Replay 10.02. 19:00: derselbe OB wie der 4H-Retest, nur eine goldene Box „4H-OB Retest“ nach rechts; Retest-Zeit und Kanten im Ergebnis gleich', () => {
    const asOf = B('2026-02-10T19:00'), out = zeichne(analyse(asOf), asOf), start = B('2026-02-04T15:00');
    expect(linien(out).some(([l]) => l.includes('POI'))).toBe(false);
    expect(out.filter(p => p._zone?.startTime === start).map(p => p._options.label)).toEqual(['4H-OB Retest']);
    expect(out.find(p => p._zone?.startTime === start)._zone.endTime).toBe(B('2026-02-10T15:00') + 11 * 14400);
    expect(analyse(asOf).ob4H).toMatchObject({ startTime: start, retestZeit: B('2026-02-09T19:00'), bottom: nahe(1.36943), top: nahe(1.37287) }); // erste Berührung (Retest-Lebenslauf)
  });
});

// „long-target und short-poi liegen auf einer linie … die POI-OB länger nach rechts ziehen, damit man das Label lesen kann“
describe('H4 Analyse: Zeichnung 04.02.', () => {
  it('Replay 19:00: Retest am 4H-OB 30.01. 15:00 ist gold, Short-Target fett', () => {
    const asOf = B('2026-02-04T19:00'), a = analyse(asOf), out = zeichne(a, asOf), [box] = boxen(out, '4H-OB Retest');
    expect(a.targets.find(t => t.art === 'poi')).toMatchObject({ gold: true, ob: { startTime: B('2026-01-30T15:00') } });
    expect(box._zone.startTime).toBe(B('2026-01-30T15:00'));
    const t = out.find(p => p._level && p._options.label === 'Short-Target');
    expect([t._options.lineWidth, t._options.labelBold]).toEqual([4, true]);
  });

  it('Replay 23:00: keine POI-Linie; Short-POI-Box nach rechts mit Label, Long-Target mit eigener Linie auf derselben Kante', () => {
    const asOf = B('2026-02-04T23:00'), a = analyse(asOf), out = zeichne(a, asOf), [box] = boxen(out, 'Short-POI');
    expect(a.trendPoi.preis).toBe(a.targets.find(t => t.seite === 'long' && t.art === 'target').preis);
    expect(linien(out).some(([l]) => /POI/.test(l))).toBe(false);
    expect(linien(out).filter(([, p]) => p === a.trendPoi.preis).map(([l]) => l.replace(/[()]/g, ''))).toEqual(['Long-Target']);
    expect([box._zone.startTime, box._zone.endTime]).toEqual([B('2026-02-04T15:00'), B('2026-02-04T19:00') + 11 * 14400]);
    expect([box._options.forceLabel, box._options.labelEdge]).toEqual([true, 'top']);
  });
});

// Ein Trend-OB zählt nur, wenn seine hintere Kante Fib 0,382 des Trends erreicht („weil die käufer ja nur kaufen, wenns günstig ist“).
describe('H4 Analyse: flache OBs der Trend-Seite sind weder POI noch Verteidigung', () => {
  // Uptrend 1,33199–1,38684: Long-OB 27.01. 11:00 (Hinterkante Fib 0,339) und 27.01. 15:00 (0,251).
  const flach = [B('2026-01-27T11:00'), B('2026-01-27T15:00')];
  for (const replay of ['2026-01-29T11:00', '2026-01-29T19:00', '2026-01-30T07:00', '2026-01-30T11:00', '2026-01-30T19:00', '2026-01-30T23:00']) {
    it(`Replay ${replay}: kein POI und keine POI-Box, der nächste tiefe OB ist 23.01. 15:00`, () => {
      const asOf = B(replay), a = analyse(asOf);
      expect(a.trend).toBe('up');
      expect(a.trendPoi.ob.startTime).toBe(B('2026-01-23T15:00'));
      expect(zeichne(a, asOf).filter(p => p._zone && /-POI/.test(p._options.label)).some(p => flach.includes(p._zone.startTime))).toBe(false);
      expect(analyse(asOf, gespiegelt).trendPoi.ob.startTime).toBe(B('2026-01-23T15:00'));
    });
  }

  it('die flachen OBs bleiben Target: Replay 29.01. 11:00 Short-Target 1,37481', () => {
    expect(analyse(B('2026-01-29T11:00')).targets.find(t => t.seite === 'short' && t.art === 'target').preis).toBeCloseTo(1.37481, 6);
  });

  // Das Fib läuft sofort mit dem neuen Extrem mit (trading fibonacci.md › Fibonacci zeichnen): mit 1,33199 statt 1,33622 erreicht auch der
  // nähere OB 15.01. 11:00 (Oberkante 1,34382) die 0,382.
  for (const [name, rows, seite, preis] of [['Short-POI', g, 'short', x => x], ['gespiegelt Long-POI', gespiegelt, 'long', x => 2 - x]])
    it(`Replay 18.01. 19:00, neues Tief vor seinem Pivot: ${name} ist der OB 15.01. 11:00`, () => {
      const p = analyse(B('2026-01-18T23:00'), rows).trendPoi;
      expect([p.seite, p.ob.startTime, p.preis]).toEqual([seite, B('2026-01-15T11:00'), nahe(preis(1.34231))]);
    });

  it('genau 0,382 an der hinteren Kante zählt, knapp darüber nicht; nach erreichtem Target rückt der nächste dahinter nach', () => {
    const sec = 10, kontext = () => ({ range: { start: { preis: 0 }, ende: { preis: 300 } }, protectedLevel: { preis: 50 }, lqLevel: [] });
    const ob = (bottom, top) => ({ dir: 1, bottom, top, knownAt: 5, startTime: 1 });
    const lauf = (rows, zonen) => poiStand({ candles: rows.map(([low, high, close], i) => ({ time: i * sec, low, high, close, open: close })), sec, zonen, ls: [], pip: 1, trendAt: () => 'up', kontext }).trendPoi;
    const ruhig = [200, 205, 203], a = ob(185.4, 195), b = ob(170, 180);
    expect(lauf([ruhig, ruhig], [a, b])).toMatchObject({ poi: a, gold: false });
    expect(lauf([ruhig, ruhig], [ob(185.5, 195), b])).toMatchObject({ poi: b });
    expect(lauf([ruhig, ruhig, [194, 205, 203]], [a, b])).toMatchObject({ poi: a, gold: true });
    expect(lauf([ruhig, ruhig, [194, 205, 203], [200, 300, 250]], [a, b])).toMatchObject({ poi: b, gold: false });
  });
});

// Ein Retest der Trend-Verteidigung ist Kraft in Trendrichtung („Ja, zählt“).
describe('H4 Analyse: Kraft durch den Retest auf der Trend-Seite', () => {
  const kraft = a => Object.fromEntries(a.targets.filter(t => t.art === 'target').map(t => [t.seite, t.wahrscheinlichkeit]));
  for (const [replay, short, long] of [['2026-02-09T19:00', 'neutral', 'neutral'], ['2026-02-09T23:00', 'wahrscheinlich', 'unwahrscheinlich']]) {
    it(`Replay ${replay} (Retest 09.02. 19:00)`, () => expect(kraft(analyse(B(replay)))).toEqual({ short, long }));
    it(`Replay ${replay}, Kurse gespiegelt`, () => expect(kraft(analyse(B(replay), gespiegelt))).toEqual({ long: short, short: long }));
  }
  it('10.03.: vor dem Retest neutral, nach der Kerze 06:00 ist das Short-Target wahrscheinlich', () => {
    expect(kraft(analyse(B('2026-03-10T05:00')))).toEqual({ short: 'neutral', long: 'neutral' });
    expect(kraft(analyse(B('2026-03-10T10:00')))).toEqual({ short: 'wahrscheinlich', long: 'unwahrscheinlich' });
  });

  // „daraus folgt, dass die Short-Target Linie dick und fett sein soll, da jetzt wahrscheinlicher“ (Korrektur im Downtrend, 4H-OB-Retest).
  it('Replay 10.02. 23:00: Short-Target 1,35713 wahrscheinlich, dick und fett; Long-Target 1,37328 unwahrscheinlich; Short-POI gold', () => {
    const asOf = B('2026-02-10T23:00'), a = analyse(asOf), out = zeichne(a, asOf);
    expect(a.trend).toBe('down');
    expect(Object.fromEntries(a.targets.filter(t => t.art === 'target').map(t => [t.seite, [t.preis, t.wahrscheinlichkeit]])))
      .toEqual({ short: [nahe(1.35713), 'wahrscheinlich'], long: [nahe(1.37328), 'unwahrscheinlich'] });
    expect(a.trendPoi).toMatchObject({ seite: 'short', gold: true, retestZeit: B('2026-02-10T15:00'), ob: { bottom: nahe(1.36943), top: nahe(1.37287) } });
    const stil = label => { const p = out.find(x => x._options.futureBarSeconds && x._options.label === label); return [p._options.lineWidth, !!p._options.labelBold]; };
    expect(stil('Short-Target')).toEqual([4, true]);
    expect(stil('(Long-Target)')).toEqual([1, false]);
  });

  const sec = 10, kontext = () => ({ range: { start: { preis: 0 }, ende: { preis: 300 } }, protectedLevel: { preis: 50 }, lqLevel: [] });
  const ob = (dir, bottom, top) => ({ dir, bottom, top, knownAt: 5, startTime: 1 });
  const lauf = (rows, zonen, ls = []) => poiStand({ candles: rows.map(([low, high, close], i) => ({ time: i * sec, low, high, close, open: close })), sec, zonen, ls, pip: 1, trendAt: () => 'up', kontext }).kraft;
  const ruhig = [200, 205, 203], long = ob(1, 170, 185), short = ob(-1, 220, 225), retest = [184, 205, 203];
  it('Retest gibt Kraft, Bruch des OB und erreichtes Ziel beenden sie', () => {
    expect(lauf([ruhig, ruhig, retest], [long])).toBe('long');
    expect(lauf([ruhig, ruhig, retest, [169, 205, 203]], [long])).toBeNull();
    expect(lauf([ruhig, ruhig, retest, [200, 300, 250]], [long])).toBeNull();
  });
  it('die letzte Kraft gewinnt; entgegengesetzte Kräfte in derselben Kerze ergeben keine, LS und Trend-Retest zeigen in dieselbe Richtung', () => {
    expect(lauf([ruhig, ruhig, retest, ruhig, [200, 221, 203]], [long, short])).toBe('short');
    expect(lauf([ruhig, ruhig, [184, 221, 203]], [long, short])).toBeNull();
    expect(lauf([ruhig, ruhig, retest], [long], [{ typ: 'low', preis: 185, sweepZeit: 20 }])).toBe('long');
    expect(lauf([ruhig, ruhig, [200, 221, 203]], [short], [{ typ: 'low', preis: 185, sweepZeit: 20 }])).toBeNull();
  });
  it('ein OB-Bruch beendet keine Kraft, die aus einem LS kommt', () => {
    expect(lauf([ruhig, ruhig, ruhig, [169, 205, 203]], [long], [{ typ: 'low', preis: 180, sweepZeit: 20 }])).toBe('long');
  });
});
