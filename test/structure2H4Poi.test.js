// Spezifikation „H4 Analyse: POI-Kraftquellen, Retest gold, Wahrscheinlichkeit“ an Philips Replay-Fällen GBP 4H (02.12., Zeiten Berlin,
// MEZ +01:00). Replay-Zeit = gezeigte Kerze, gerechnet mit ihrem Schluss. Nie aufweichen.
import { describe, it, expect } from 'vitest';
import { analyse, kette, ladeKerzen, zeitpunkte } from './h4AbnahmeStand.js';
import { POI_RETEST_TOLERANZ_PIPS, poiStand } from '../src/chartTechnik/index.ts';
import { renderH4Analyse } from '../src/h4AnalyseRendering.js';

const B = s => Date.parse(`${s}+01:00`) / 1000;
const kerzen = ladeKerzen();
const spiegel = Object.fromEntries(Object.entries(kerzen).map(([bar, rows]) => [bar, rows.map(c => ({ time: c.time, open: 2 - c.open, high: 2 - c.low, low: 2 - c.high, close: 2 - c.close }))]));
const stand = (replay, k = kerzen) => analyse(kette(k, B(replay) + 14400), B(replay) + 14400).a;
const kurz = a => Object.fromEntries(a.targets.map(t => [`${t.seite}-${t.art}`, t.art === 'poi' ? [t.preis, t.ob.startTime, t.gold, t.retestZeit] : [t.preis, t.wahrscheinlichkeit]]));
const nahe = p => expect.closeTo(p, 6);
const G = 'wahrscheinlich', U = 'unwahrscheinlich', N = 'neutral';

// [Replay, Short-POI, POI-OB, Retest (gold) oder null, Long-Target, Short-Target]
const FAELLE = [
  ['2026-01-30T03:00', 1.37876, '2026-01-29T23:00', null, [1.38142, N], [1.36996, N]],
  ['2026-01-30T11:00', 1.37876, '2026-01-29T23:00', '2026-01-30T11:00', [1.38142, U], [1.36996, G]], // Retest 0,3 Pips vor der Kante
  ['2026-01-30T15:00', 1.37876, '2026-01-29T23:00', '2026-01-30T11:00', [1.38142, N], [1.36425, N]], // Target erreicht
  ['2026-01-30T19:00', 1.37319, '2026-01-30T15:00', null, [1.37873, N], [1.36425, N]], // näherer neuer OB
  ['2026-02-01T19:00', 1.36996, '2026-01-30T19:00', null, [1.37573, N], [1.36425, N]],
  ['2026-02-02T03:00', 1.36996, '2026-01-30T19:00', '2026-02-01T23:00', [1.37573, N], [1.36425, N]], // bleibt nach dem Retest POI; neutral: Retest und LS-Kraft gegeneinander
  ['2026-02-02T15:00', 1.37319, '2026-01-30T15:00', null, [1.37873, G], [1.35363, U]], // Protected erreicht, LS 26.01. 07:00
  ['2026-02-02T19:00', 1.37319, '2026-01-30T15:00', null, [1.37873, G], [1.35363, U]],
  ['2026-02-02T23:00', 1.37319, '2026-01-30T15:00', null, [1.37873, G], [1.36226, U]], // Korrektur-Tief 02.02. 15:00 bestätigt
  // Retest gold, aber neutral: das letzte HL 02.02. 15:00 ist per Schlusskurs nicht überwunden (Kraft gegen den Trend erst danach, 03-htf-bias.md);
  // zudem bremst ein bullisches 4H-Major-Inducement die Bären. Philip: „mein fehler. am 04.02. 07:00 steht auch noch ein bullisches 4h major
  // inducement gegen die bären. dann heben wir das auf, dann war das quatsch von mir“. Fachlich spricht das Major Inducement vom Pivot
  // 01.07.2025 11:00 für Short; es liegt vor dem Start der Struktur-2.0-Daten, deshalb ist neutral das richtige Algo-Ergebnis.
  ['2026-02-04T07:00', 1.37319, '2026-01-30T15:00', '2026-02-04T07:00', [1.37873, N], [1.36226, N]],
];

describe('H4 POI: Philips Replay-Fälle GBP', () => {
  for (const [replay, poi, ob, gold, long, short] of FAELLE) {
    it(`Replay ${replay}`, () => expect(kurz(stand(replay))).toEqual({
      'short-poi': [nahe(poi), B(ob), !!gold, gold && B(gold)], 'long-target': [nahe(long[0]), long[1]], 'short-target': [nahe(short[0]), short[1]],
    }));
    it(`Replay ${replay}, Kurse gespiegelt: Downtrend, Long und Short getauscht`, () => {
      const a = stand(replay, spiegel);
      expect(a.trend).toBe('down');
      expect(kurz(a)).toEqual({
        'long-poi': [nahe(2 - poi), B(ob), !!gold, gold && B(gold)], 'short-target': [nahe(2 - long[0]), long[1]], 'long-target': [nahe(2 - short[0]), short[1]],
      });
    });
  }

  it('POI-Box 30.01. 19:00 reicht von 1,36996 bis zur Chart-Oberkante 1,37573 (Philips Pin)', () => {
    const ob = stand('2026-02-02T03:00').targets.find(t => t.art === 'poi').ob;
    expect([ob.bottom, ob.top]).toEqual([nahe(1.36996), nahe(1.37573)]);
  });

  it('kein Vorgriff: mit späteren Kerzen in der Kette dieselben Targets, POIs und Wahrscheinlichkeiten', () => {
    const alle = kette(kerzen);
    for (const asOf of zeitpunkte(kerzen).filter((_, i) => i % 4 === 0)) expect(analyse(alle, asOf).a.targets).toEqual(analyse(kette(kerzen, asOf), asOf).a.targets);
  }, 60_000);
});

describe('H4 POI: Zeichnung', () => {
  const gezeichnet = replay => {
    const out = [];
    renderH4Analyse({ attachPrimitive: p => out.push(p), detachPrimitive() {} }, stand(replay), { primitives: [] }, kerzen['4h'].filter(c => c.time <= B(replay)), 14400);
    return out;
  };
  const strecken = replay => Object.fromEntries(gezeichnet(replay).filter(p => p._level && p._options.futureBarSeconds).map(p => [p._options.label, [p._options.lineWidth, !!p._options.labelBold]]));

  // Keine POI-Linie mehr („Dann können wir uns die POI Linie sogar ganz sparen“), der POI steht nur als Box.
  it('wahrscheinlich dick und fett, unwahrscheinlich dünn in Klammern, sonst normal', () => {
    expect(strecken('2026-01-30T03:00')).toEqual({ 'Long-Target': [2, false], 'Short-Target': [2, false] });
    expect(strecken('2026-02-02T15:00')).toEqual({ 'Long-Target': [4, true], '(Short-Target)': [1, false] });
  });

  it('POI je Seite als eine Box bis zum Ende der Target-Strecke, Label immer sichtbar, nach dem Retest in anderer Farbe', () => {
    const box = (replay, label) => {
      const b = gezeichnet(replay).filter(p => p._options.labelEdge);
      expect(b.map(p => [p._options.label, p._zone.startTime])).toEqual([[label, B('2026-01-30T19:00')], ['Long-POI', B('2026-01-23T15:00')]]);
      expect(b.every(p => p._options.forceLabel && p._options.futureBarSeconds === 14400)).toBe(true);
      return b[0];
    };
    const vorher = box('2026-02-01T19:00', 'Short-POI'), nachher = box('2026-02-02T03:00', '4H-OB Retest');
    expect([vorher._zone.startTime, vorher._zone.endTime]).toEqual([B('2026-01-30T19:00'), B('2026-02-01T19:00') + 11 * 14400]);
    expect(nachher._zone.startTime).toBe(B('2026-01-30T19:00'));
    expect(nachher._options.borderColor).not.toBe(vorher._options.borderColor);
  });
});

describe('poiStand: Retest, Bruch, Ersatz', () => {
  const pip = 1, sec = 10, tol = POI_RETEST_TOLERANZ_PIPS * pip;
  const ob = (bottom, top, knownAt) => ({ dir: -1, bottom, top, knownAt, startTime: knownAt - 20 });
  const kontext = () => ({ range: { start: { preis: 0 }, ende: { preis: 300 } }, protectedLevel: { preis: 50 }, lqLevel: [] });
  // Kerzen ab Zeit 0 im Abstand sec: [low, high, close]
  const lauf = (rows, zonen, k = kontext) => poiStand({ candles: rows.map(([low, high, close], i) => ({ time: i * sec, low, high, close, open: close })), sec, zonen, ls: [], pip, trendAt: () => 'up', kontext: k });
  const ruhig = [90, 95, 92];
  const zonen = [ob(110, 112, 5), ob(120, 122, 5)];

  it('Berührung in der Toleranz ist ein Retest, knapp daneben nicht', () => {
    expect(lauf([ruhig, ruhig, [90, 110 - tol, 92]], zonen)).toMatchObject({ poi: zonen[0], gold: true, kraft: 'short' });
    expect(lauf([ruhig, ruhig, [90, 110 - tol - 0.01, 92]], zonen)).toMatchObject({ poi: zonen[0], gold: false, kraft: null });
  });
  it('Bruch: Idee tot, der nächste dahinter wird POI und ist nicht gold', () => {
    expect(lauf([ruhig, ruhig, [90, 111, 92], [90, 113, 92]], zonen)).toMatchObject({ poi: zonen[1], gold: false, retestZeit: null, kraft: null });
  });
  it('Target erreicht nach Retest: der nächste dahinter, ohne einen bleibt er stehen', () => {
    const rows = [ruhig, ruhig, [90, 111, 92], [49, 95, 92]];
    expect(lauf(rows, zonen)).toMatchObject({ poi: zonen[1], gold: false, kraft: null });
    expect(lauf(rows, zonen.slice(0, 1))).toMatchObject({ poi: zonen[0], gold: true, kraft: null });
  });
  it('Target erreicht ohne Retest: POI bleibt', () => {
    expect(lauf([ruhig, ruhig, [49, 95, 92]], zonen)).toMatchObject({ poi: zonen[0], gold: false });
  });
  it('näherer neuer OB ersetzt auch einen goldenen', () => {
    const neu = ob(100, 102, 40);
    expect(lauf([ruhig, ruhig, [90, 111, 92], ruhig, ruhig], [...zonen, neu])).toMatchObject({ poi: neu, gold: false });
  });
  it('gültiger LS dreht die Kraft, auch unter Fib 0,382; gleichzeitig mit dem Retest keine Seite', () => {
    const mitLs = (preis, rows) => poiStand({ candles: rows.map(([low, high, close], i) => ({ time: i * sec, low, high, close, open: close })), sec, zonen, pip, trendAt: () => 'up', kontext,
      ls: [{ typ: 'low', preis, sweepZeit: 20 }] }).kraft;
    expect(mitLs(185.4, [ruhig, ruhig, ruhig])).toBe('long'); // (300 − 185,4) / 300 = 0,382
    expect(mitLs(186, [ruhig, ruhig, ruhig])).toBe('long');
    expect(mitLs(100, [ruhig, ruhig, [90, 111, 92]])).toBeNull();
  });
  // Philip, EUR 30.09. 19:00 (H1): „hier wird eine neue bärische verteidigung nach dem LS aufgebaut“, „Alter POI bleibt“; gilt, „bis dieser LS gebrochen ist oder das target erreicht worden ist“ (trading 03-htf-bias.md).
  it('LS in Trendrichtung ist Kraft auch unter Fib 0,382; ab der Sweep-Kerze ist ein flacher OB Trend-POI, solange der LS lebt; der alte bleibt bis dahin', () => {
    const flach = { dir: 1, bottom: 260, top: 270, knownAt: 40, startTime: 30 }; // hintere Kante 260: Fib 0,13
    const tief = { dir: 1, bottom: 150, top: 160, knownAt: 10, startTime: 0 }; // hintere Kante 150: Fib 0,5
    const mitLs = (zonen, sweepZeit, schluss = 285) => poiStand({ candles: [...Array(6)].map((_, i) => ({ time: i * sec, low: 272, high: 290, close: i === 5 ? schluss : 285, open: 285 })),
      sec, zonen, pip, trendAt: () => 'up', kontext, ls: [{ typ: 'low', preis: 275, sweepZeit }] });
    expect(mitLs([], 20).kraft).toBe('long');
    expect(mitLs([flach], 20).trendPoi.poi).toBe(flach);
    expect(mitLs([flach], 40).trendPoi.poi).toBeNull(); // OB vor dem LS: weiter Fib-Pflicht
    expect(mitLs([tief], 20).trendPoi.poi).toBe(tief); // alter POI bleibt nach dem LS
    expect(mitLs([tief, flach], 20).trendPoi.poi).toBe(flach);
    expect(mitLs([flach], 20, 274).trendPoi.poi).toBeNull(); // Schluss unter dem LS: Ausnahme vorbei, wieder Fib-Pflicht
  });
});
