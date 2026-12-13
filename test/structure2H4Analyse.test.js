// Spezifikation „H4 Analyse“ an Philips XAU-Fall März 2026 (Zeiten Berlin, MEZ +01:00). Nie aufweichen.
// 4H ↓ ab dem HH 02.03.; 10.03. 14:00 Retest des bärischen 4H-OB 03.03. 11:00 und Sweep des 4H-Hochs
// 04.03. 11:00; 10.03. 16:00 Retest des bärischen 1H-OB 03.03. 12:00.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { analyzeChain, h4Analyse, phaseAt, lsGueltig, trendLiefWeiter, htfObCandles, markIgnoredCandles, buildPaneRows } from '../src/chartTechnik/index.ts';
import { replayKerzen } from './helpers/replay.js';
import { renderH4Analyse } from '../src/h4AnalyseRendering.js';
import { analyse, kette, ladeKerzen } from './h4AbnahmeStand.js';
import { berlinOffsetMinutes } from '../src/berlinTime.js';

const d = JSON.parse(fs.readFileSync(new URL('./fixtures/structure2/xauusd-2026.json', import.meta.url)));
const B = s => Date.parse(s) / 1000;
const SEC = { '4h': 14400, '1h': 3600 };
// XAU-Sessions (Asia, MMM, NY, WE, Spread Hour) wie im Chart, damit die OB-Zonen dieselben Kanten haben.
const SESSIONS = [[0, 420, [1, 2, 3, 4, 5]], [630, 780, [1, 2, 3, 4, 5]], [840, 1320, [1, 2, 3, 4, 5]], [1380, 4260, [5]], [1380, 0, [1, 2, 3, 4, 5], true]]
  .map(([fromMinutes, toMinutes, days, ignore = false]) => ({ fromMinutes, toMinutes, days, highLowRelevant: !ignore, ignoreLiquidity: ignore }));
const offset = sec => berlinOffsetMinutes(sec * 1000);
const markiert = rows => htfObCandles(markIgnoredCandles(rows, SESSIONS, offset), SESSIONS, offset);
const chainAt = asOf => analyzeChain({ instrument: 'XAUUSD',
  ...Object.fromEntries(Object.entries(SEC).map(([bar, sec]) => [bar, markiert(d[bar].filter(c => c.time + sec <= asOf))])) });

const phasen = (asOf, from) => buildPaneRows(chainAt(asOf), { asOf, from, rows: ['4H'] })[0].intervals
  .map(v => [v.phase, v.von, v.bis]);

describe('XAU 4H März 2026: Phasen as-of', () => {
  // Philips Skizzen 01.12.: Korrektur nur vom Range-Low aus; solange das Range-High 28.01. 23:00 hält, ist ein
  // Rücksetzer von einem höheren Tief (03.03. 15:00) Teil des Abwärtstrends.

  it('Replay 29.03. 12:00: Hoch 25.03. 02:00 ohne BOS danach, 4H bleibt seit dem LL 23.03. 06:00 Korrektur', () => {
    const asOf = B('2026-03-29T12:00+02:00');
    expect(phasen(asOf, B('2026-03-20T00:00+01:00')).slice(-1)).toEqual([['korrektur', B('2026-03-23T06:00+01:00'), asOf]]);
  });

  // 4H schützt den Ursprung des Bruchschenkels (Hoch 02.03. 07:00), nicht das letzte LH vor dem BOS 22.03.
  for (const replay of ['2026-04-09T12:00+02:00', '2026-04-14T12:00+02:00']) {
    it(`Replay ${replay.slice(8, 10)}.04.: Protected High 02.03. hält, 4H bleibt seit dem LL 23.03. Korrektur`, () => {
      const asOf = B(replay);
      expect(phasen(asOf, B('2026-03-20T00:00+01:00')).slice(-1)).toEqual([['korrektur', B('2026-03-23T06:00+01:00'), asOf]]);
    });
  }

  it('Replay 10.05. 12:00: nach der Korrektur bis zum LH 17.04. Abwärts, 1H aufwärts ab 04.05. ändert 4H nicht', () => {
    const asOf = B('2026-05-10T12:00+02:00');
    expect(phasen(asOf, B('2026-04-01T00:00+02:00'))).toEqual([['korrektur', B('2026-04-01T00:00+02:00'), B('2026-04-17T15:00+02:00')], ['down', B('2026-04-17T15:00+02:00'), asOf]]);
  });

  // 0,382-Regel (Philip 02.12.): Abwärts seit dem CHoCH 14.09.; der Anstieg 07.–12.10. bricht kein Level, ist also Korrektur.
  for (const replay of ['2026-10-29T12:00+01:00', '2026-11-02T12:00+01:00']) {
    it(`Replay ${replay.slice(8, 10)}.${replay.slice(5, 7)}.: 07.–12.10. Korrektur, ab 12.10. 03:00 Abwärts`, () => {
      const asOf = B(replay);
      const r = phasen(asOf, B('2026-10-07T11:00+02:00'));
      expect(r.slice(0, 2)).toEqual([
        ['korrektur', B('2026-10-07T11:00+02:00'), B('2026-10-12T03:00+02:00')],
        ['down', B('2026-10-12T03:00+02:00'), B('2026-10-23T03:00+02:00')],
      ]);
      expect(r.map(v => v[0])).not.toContain('unbestaetigt');
    });
  }

  // Das Gegen-Extrem einer Korrektur zählt ab dem Extrem, nicht erst ab der Bestätigung des Pivots (2 Kerzen später).
  it('Replay 21.11.: Rücklauf vom Tief 19.11. 03:00 endet am Hoch 07:00, nicht 11:00', () => {
    const asOf = B('2026-11-21T12:00+01:00');
    const r = phasen(asOf, B('2026-11-19T00:00+01:00'));
    expect(r.find(v => v[0] === 'korrektur')).toEqual(['korrektur', B('2026-11-19T03:00+01:00'), B('2026-11-19T07:00+01:00')]);
  });

  it('Strukturstart XAU 28.01. 23:00: davor bleibt die 4H-Zeile leer', () => {
    const asOf = B('2026-02-05T23:00+01:00');
    expect(phasen(asOf, B('2026-01-15T00:00+01:00'))[0]).toEqual(['down', B('2026-01-28T23:00+01:00'), B('2026-02-02T07:00+01:00')]);
  });

  it('Replay 05.02. 23:00: Abwärts ab 28.01. 23:00, Korrektur 02.02. 07:00 – 04.02. 07:00, danach Abwärts', () => {
    const asOf = B('2026-02-05T23:00+01:00');
    expect(phasen(asOf, B('2026-01-28T23:00+01:00'))).toEqual([
      ['down', B('2026-01-28T23:00+01:00'), B('2026-02-02T07:00+01:00')],
      ['korrektur', B('2026-02-02T07:00+01:00'), B('2026-02-04T07:00+01:00')],
      ['down', B('2026-02-04T07:00+01:00'), asOf],
    ]);
  });

  // Philip 01.12.: Erst ein Schluss über das Gegen-Pivot 04.02. 07:00 (5.091,71) zeigt, dass die Korrektur weiterläuft.
  // Der Docht 11.02. 11:00 (5.118,80) ist ein LS: sichtbares Ende der Korrektur, danach Abwärts; Bruch erst 20.02. 19:00.
  it('Replay 18.02. 12:00: Korrektur bis zum LS 11.02. 11:00, danach Abwärts', () => {
    const asOf = B('2026-02-18T12:00+01:00');
    expect(phasen(asOf, B('2026-02-02T07:00+01:00'))).toEqual([
      ['korrektur', B('2026-02-02T07:00+01:00'), B('2026-02-11T11:00+01:00')],
      ['down', B('2026-02-11T11:00+01:00'), asOf],
    ]);
  });

  it('Replay 20.02. 23:00: Schluss 19:00 über 04.02. 07:00, die Korrektur läuft ab 02.02. 07:00 weiter', () => {
    const asOf = B('2026-02-20T23:00+01:00');
    expect(phasen(asOf, B('2026-02-02T07:00+01:00'))).toEqual([['korrektur', B('2026-02-02T07:00+01:00'), asOf]]);
  });

  it('Replay 04.03. 12:00: Februar-Korrektur bis zum HH 02.03., danach Abwärts ohne Korrektur ab 03.03. 15:00', () => {
    const asOf = B('2026-03-04T12:00+01:00');
    const r = phasen(asOf, B('2026-02-02T07:00+01:00'));
    expect(r.map(v => v[0])).toEqual(['korrektur', 'down']);
    expect(r[1][1]).toBeGreaterThanOrEqual(B('2026-03-02T07:00+01:00'));
    expect(r[1][1]).toBeLessThan(B('2026-03-02T11:00+01:00'));
    expect(r[1][2]).toBe(asOf);
  });

  it('Replay 11.03. 12:00: 4H bleibt seit dem HH 02.03. Abwärts, auch über den Sweep 10.03. 14:00', () => {
    const asOf = B('2026-03-11T12:00+01:00');
    expect(phasen(asOf, B('2026-03-02T12:00+01:00')).map(v => v[0])).toEqual(['down']);
  });

  // Schenkel-Wende: Der Schluss 10.03. 14:00 hinter den Start des internen Abwärtsschenkels (Hoch 08.03. 23:00) dreht 1H
  // rückwirkend ab dem LL 03.03. 16:00 nach oben, statt weiter zu korrigieren (von Philip abgenommen).
  it('Replay 12.03. 12:00: 1H aufwärts vom LL 03.03. 16:00 bis zum Hoch 10.03. 16:00, danach abwärts, Korrektur, CHoCH', () => {
    const asOf = B('2026-03-12T12:00+01:00');
    const r = buildPaneRows(chainAt(asOf), { asOf, from: B('2026-03-03T16:00+01:00'), rows: ['1H'] })[0];
    expect(r.intervals.map(v => [v.phase, v.von, v.bis])).toEqual([
      ['up', B('2026-03-03T16:00+01:00'), B('2026-03-10T16:00+01:00')],
      ['down', B('2026-03-10T16:00+01:00'), B('2026-03-12T01:00+01:00')],
      ['korrektur', B('2026-03-12T01:00+01:00'), B('2026-03-12T10:00+01:00')],
      ['unbestaetigt', B('2026-03-12T10:00+01:00'), asOf]]);
  });

  it('Replay 06.03. 17:44: Februar ist ein einziger Korrektur-Schenkel vom LL 02.02. 07:00 bis zum HH 02.03.', () => {
    const asOf = B('2026-03-06T17:44+01:00');
    const r = buildPaneRows(chainAt(asOf), { asOf, from: B('2026-01-30T00:00+01:00'), rows: ['4H'] })[0];
    const feb = r.intervals.find(v => v.von <= B('2026-02-20T12:00+01:00') && B('2026-02-20T12:00+01:00') < v.bis);
    expect(feb.phase).toBe('korrektur');
    expect(feb.von).toBe(B('2026-02-02T07:00+01:00'));
    expect(feb.bis).toBeGreaterThanOrEqual(B('2026-03-02T07:00+01:00'));
    expect(feb.bis).toBeLessThan(B('2026-03-02T11:00+01:00'));
  });
});

describe('H4 Analyse XAU 10.03.2026', () => {
  const OB4 = { tf: '4H', dir: -1, startTime: B('2026-03-03T11:00+01:00'), bottom: 5225.07, top: 5287.65 };
  // Oberkante 5.263,76 → 5.287,65 mit Philips „Ja, 5.287,65“ (02.12., R7): Chart-Kante (Session-Hoch), Kanten überall.
  const OB1 = { tf: '1H', dir: -1, startTime: B('2026-03-03T12:00+01:00'), bottom: 5237.58, top: 5287.65 };

  it('vor dem Schluss der Retest-Kerze (10.03. 17:59) ist der 4H-Retest noch unbekannt', () => {
    const asOf = B('2026-03-10T17:59+01:00');
    const a = h4Analyse(chainAt(asOf), { asOf });
    expect(a.trend).toBe('down');
    expect(a.ob4H?.startTime).not.toBe(OB4.startTime);
  });

  it('10.03. 18:00: 4H-OB-Retest 14:00, Sweep des Hochs 04.03. 11:00, 1H-OB-Retest 16:00', () => {
    const asOf = B('2026-03-10T18:00+01:00');
    const a = h4Analyse(chainAt(asOf), { asOf });
    expect(a.trend).toBe('down');
    expect(a.ob4H).toMatchObject({ ...OB4, retestZeit: B('2026-03-10T14:00+01:00') });
    expect(a.sweep).toMatchObject({ tf: '4H', zeit: B('2026-03-10T14:00+01:00'),
      pivots: [{ typ: 'high', zeit: B('2026-03-04T11:00+01:00'), preis: 5206.14 }] });
    // Schluss 5.227,74 noch über dem Hoch: die Rückkehr darunter steht zur Zeit noch aus.
    expect(a.sweep.zurueck).toBeNull();
    expect(a.ls).toContainEqual({ typ: 'high', zeit: B('2026-03-04T11:00+01:00'), preis: 5206.14, sweepZeit: B('2026-03-10T14:00+01:00') });
    expect(a.ob1H).toMatchObject({ ...OB1, retestZeit: B('2026-03-10T16:00+01:00') });
  });

  // Werte seit dem Retest-Lebenslauf je OB (Philip „Ja, ausliefern“, weitergereicht): die erste Berührung des 4H-OB war 25.02. 03:00, die vom
  // 26.02. 03:00 zählt nicht mehr als Beginn.
  it('Replay 26.02. 03:00: 4H-Retest 25.02. 03:00 (OB 23.02. 23:00), 1H-Retest 24.02. 02:00 (5.217,37–5.223,70)', () => {
    const asOf = B('2026-02-26T07:00+01:00'), a = h4Analyse(chainAt(asOf), { asOf });
    expect(a.ob4H).toMatchObject({ startTime: B('2026-02-23T23:00+01:00'), bottom: 5200.86, top: 5249.29, retestZeit: B('2026-02-25T03:00+01:00') });
    expect(a.ob1H).toMatchObject({ startTime: B('2026-02-24T02:00+01:00'), bottom: 5217.37, top: 5223.7, retestZeit: B('2026-02-25T18:00+01:00') });
  });

  // R9 gilt weiter: eine vor dem 4H-Retest begonnene, bei ihm noch laufende Berührung zählt ab dem 4H-Retest als 1H-Retest.
  it('Replay 10.03. 02:00: 1H-Retest des OB 03.03. 15:00 ab dem 4H-Retest 02:00, obwohl der Preis schon seit 01:00 im OB steckt', () => {
    const asOf = B('2026-03-10T06:00+01:00'), a = h4Analyse(chainAt(asOf), { asOf });
    expect(a.ob4H.retestZeit).toBe(B('2026-03-10T02:00+01:00'));
    expect(a.ob1H).toMatchObject({ startTime: B('2026-03-03T15:00+01:00'), bottom: 5127.1, top: 5224.69, retestZeit: B('2026-03-10T02:00+01:00') });
    const davor = d['1h'].find(c => c.time === B('2026-03-10T01:00+01:00'));
    expect(davor.high >= a.ob1H.bottom && davor.low <= a.ob1H.top).toBe(true);
  });

  it('10.03. 22:00: Rückkehr unter das gesweepte Hoch mit der 4H-Kerze 18:00 (Schluss 5.190,59)', () => {
    const asOf = B('2026-03-10T22:00+01:00');
    const a = h4Analyse(chainAt(asOf), { asOf });
    expect(a.sweep.zurueck).toBe(B('2026-03-10T18:00+01:00'));
  });
});

// Philip 02.12.: XAU-Hoch 04.03. 11:00 bleibt LS, weil der Trend danach weiterlief (Tiefs 5.108,77 → 5.050,59 → 5.014,70).
describe('4H-LS: Trend lief nach dem Pivot weiter', () => {
  const tief = preise => [{ typ: 'high', zeit: 1, preis: 100 }, ...preise.flatMap((preis, i) => [{ typ: 'low', zeit: 2 + 2 * i, preis }, { typ: 'high', zeit: 3 + 2 * i, preis: 95 }])];
  const spiegel = piv => piv.map(p => ({ typ: p.typ === 'high' ? 'low' : 'high', zeit: p.zeit, preis: -p.preis }));
  for (const [name, preise, sweep, soll] of [
    ['tieferes Tief zählt', [90, 89], 20, true],
    ['gleich tiefes Tief zählt nicht', [90, 90], 20, false],
    ['höheres Tief zählt nicht', [90, 91], 20, false],
    ['ein einziges Tief reicht nicht', [90], 20, false],
    ['tieferes Tief erst auf der Sweep-Kerze zählt nicht', [90, 89], 4, false],
  ]) {
    it(`Short: ${name}`, () => expect(trendLiefWeiter(tief(preise), tief(preise)[0], -1, sweep)).toBe(soll));
    it(`Long gespiegelt: ${name}`, () => { const p = spiegel(tief(preise)); expect(trendLiefWeiter(p, p[0], 1, sweep)).toBe(soll); });
  }
});

describe('H4 Analyse: Protected-Verlauf', () => {
  // 0,382-Regel (Philip 02.12.): Beim BOS rückt das CHoCH-Level (Protected) auf das extremste Gegen-Pivot seit dem
  // gebrochenen Extrem, wenn es mindestens 0,382 des Trends (Trendstart → Extrem) erreicht, sonst auf das jüngere davor,
  // das es erreicht, sonst bleibt es. 17.06. (4.382) reicht nicht.
  // Das Fib läuft mit dem Trend-Extrem mit: mit dem Tief 24.06. 19:00 (nach dem BOS) erreicht auch 29.05. 0,382.
  it('Replay 01.08.: CHoCH-Level 28.01. → 02.03. → 17.04. → 14.05. → 29.05.', () => {
    const asOf = B('2026-08-01T00:00+02:00');
    const a = h4Analyse(chainAt(asOf), { asOf });
    expect(a.protected.map(p => [p.typ, p.zeit, p.preis])).toEqual([
      ['high', B('2026-01-28T23:00+01:00'), 5597.04],
      ['high', B('2026-03-02T07:00+01:00'), 5419],
      ['high', B('2026-04-17T15:00+02:00'), 4890.67],
      ['high', B('2026-05-14T07:00+02:00'), 4718.65],
      ['high', B('2026-05-29T15:00+02:00'), 4595.32],
    ]);
    expect(a.protected.at(-1).bis).toBe(asOf);
    expect(a.protected.map(p => p.ursprung)).toEqual([true, false, false, false, false]);
  });

  // Nach einem Wechsel zählen die Gegen-Pivots des neuen Trends sofort (Philip 02.12.): HL 19.08. 03:00 statt Uptrend.low.
  it('Replay 29.08.: CHoCH-Level ist das HL 19.08. 03:00, nicht das Uptrend.low 30.06.', () => {
    const asOf = B('2026-08-29T00:00+02:00');
    expect(h4Analyse(chainAt(asOf), { asOf }).protected.at(-1)).toMatchObject({ typ: 'low', zeit: B('2026-08-19T03:00+02:00'), preis: 4324.41 });
  });

  // Philip 02.12.: „nur choch, wenn ein choch passiert ist. wenn untouched, dann ist es ein protected“.
  const labels = (a, asOf) => {
    const out = [];
    renderH4Analyse({ attachPrimitive: p => out.push(p), detachPrimitive() {} }, a, { primitives: [] }, [{ time: asOf }]);
    return out.filter(p => p._level).map(p => [p._options.label, p._level.pivotTime, p._level.endTime]);
  };
  const HL = B('2026-08-19T03:00+02:00');

  it('Replay 29.08.: HL 19.08. 03:00 ist Protected', () => {
    const asOf = B('2026-08-29T00:00+02:00');
    const a = h4Analyse(chainAt(asOf), { asOf });
    expect(a.protected.at(-1)).toMatchObject({ zeit: HL, choch: null, bis: asOf });
    expect(labels(a, asOf)).toContainEqual(['Protected', HL, asOf]);
  });

  it('Replay 03.09. 12:00: dasselbe Level ist CHoCH, Linie endet an der Bruchkerze (Schluss 02.09. 03:00)', () => {
    const asOf = B('2026-09-03T12:00+02:00'), bruch = B('2026-09-01T23:00+02:00');
    const a = h4Analyse(chainAt(asOf), { asOf });
    expect(a.protected.find(p => p.zeit === HL)).toMatchObject({ bis: bruch, choch: { zeit: bruch, knownAt: B('2026-09-02T03:00+02:00') } });
    expect(labels(a, asOf)).toContainEqual(['CHoCH', HL, bruch]);
  });

  it('Replay 01.08.: nachgerückte, nie gebrochene Level (17.04. u. a.) bleiben Protected', () => {
    const asOf = B('2026-08-01T00:00+02:00');
    const a = h4Analyse(chainAt(asOf), { asOf });
    expect(a.protected.every(p => p.choch === null)).toBe(true);
    expect(labels(a, asOf).filter(l => l[1] === B('2026-04-17T15:00+02:00')).map(l => l[0])).toEqual(['Protected']);
    expect(labels(a, asOf).some(l => l[0].includes('CHoCH'))).toBe(false);
  });

  it('Replay 02.11.: Trend-Start 4.282,48 am 14.09. gebrochen, „Uptrend.low · CHoCH“ auf einer Linie', () => {
    const asOf = B('2026-11-02T12:00+01:00'), bruch = B('2026-09-14T11:00+02:00');
    const a = h4Analyse(chainAt(asOf), { asOf });
    expect(labels(a, asOf).filter(l => l[1] === B('2026-09-02T03:00+02:00') && l[0].startsWith('Uptrend.low'))).toEqual([['Uptrend.low · CHoCH', B('2026-09-02T03:00+02:00'), bruch]]);
    expect(a.protected.filter(p => p.choch).map(p => p.choch.knownAt)).toEqual([
      B('2026-08-21T19:00+02:00'), B('2026-09-02T03:00+02:00'), B('2026-09-03T15:00+02:00'), B('2026-09-14T15:00+02:00'),
    ]);
  });

  it('CHoCHs XAU Sommer/Herbst: hoch 21.08., runter 02.09. 03:00, hoch 03.09., runter 14.09.', () => {
    const asOf = B('2026-11-02T12:00+01:00');
    const ev = chainAt(asOf).levels['4H'].events.filter(x => x.typ === 'choch').map(x => [x.richtung, x.knownAt]);
    expect(ev).toEqual([
      ['up', B('2026-08-21T19:00+02:00')], ['down', B('2026-09-02T03:00+02:00')],
      ['up', B('2026-09-03T15:00+02:00')], ['down', B('2026-09-14T15:00+02:00')],
    ]);
  });

  it('Replay 02.11.: Trend-Ranges je Trend', () => {
    const asOf = B('2026-11-02T12:00+01:00');
    const r = h4Analyse(chainAt(asOf), { asOf }).ranges.map(t => [t.richtung, t.start.zeit, t.start.preis, t.ende?.zeit, t.ende?.preis]);
    expect(r).toEqual([
      ['down', B('2026-01-28T23:00+01:00'), 5597.04, B('2026-06-30T03:00+02:00'), 3941.75],
      ['up', B('2026-06-30T03:00+02:00'), 3941.75, B('2026-08-24T23:00+02:00'), 4696.87],
      ['down', B('2026-08-24T23:00+02:00'), 4696.87, B('2026-09-02T03:00+02:00'), 4282.48],
      ['up', B('2026-09-02T03:00+02:00'), 4282.48, B('2026-09-03T15:00+02:00'), 4510.84],
      ['down', B('2026-09-03T15:00+02:00'), 4510.84, B('2026-10-30T18:00+01:00'), 3870.03],
    ]);
  });
});

// 4H: Der Bruch des CHoCH-Levels ist der Trendwechsel, ohne BOS danach (Philip 01.12.). GBP 4H, Start 05.01. 23:00.
describe('GBP 4H 2026: CHoCH ist der Trendwechsel', () => {
  const g = JSON.parse(fs.readFileSync(new URL('./fixtures/structure2/gbpusd-2026-4h.json', import.meta.url)));
  it('Replay 08.02.: CHoCH-Level 26.01. 07:00 (1,36425) bricht am 04.02., Abwärts ab dem Hoch 27.01. 19:00', () => {
    const asOf = B('2026-02-08T19:00+01:00');
    const ch = analyzeChain({ instrument: 'GBPUSD', '4h': replayKerzen(g['4h'], asOf, '4h') }, { chain: ['4H'] });
    const lv = h4Analyse(ch, { asOf }).protected;
    expect(lv.some(p => p.zeit === B('2026-01-26T07:00+01:00') && p.preis === 1.36425)).toBe(true);
    const e = ch.levels['4H'].events.filter(x => x.typ === 'choch').at(-1);
    expect([e.richtung, e.knownAt, e.preis]).toEqual(['down', B('2026-02-04T23:00+01:00'), 1.36425]);
    expect(phaseAt(ch.levels['4H'], B('2026-01-30T12:00+01:00'), { asOf }).richtung).toBe('down');
  });

  // Philip 02.12.: Hoch 31.08. 15:00 (1,35649) liegt auf dem Schenkel Downtrend.high 21.08. → Downtrend.low 02.09., also gültiger LS,
  // obwohl danach nur höhere Tiefs kommen; Sweep 09.09. 07:00. Der Trendstart selbst zählt nicht (R6).
  it('Short 09.09. 07:00: Hoch 31.08. 15:00 vor dem Downtrend.low ist ein gültiger LS', () => {
    const sweep = B('2026-09-09T07:00+02:00'), asOf = sweep + 14400;
    const ch = analyzeChain({ instrument: 'GBPUSD', '4h': replayKerzen(g['4h'], asOf, '4h') }, { chain: ['4H'] });
    const L = ch.levels['4H'], hoch = t => L.pivots.find(p => p.typ === 'high' && p.zeit === t);
    const ls = hoch(B('2026-08-31T15:00+02:00'));
    expect(ls.preis).toBe(1.35649);
    expect(h4Analyse(ch, { asOf }).ranges.at(-1)).toMatchObject({ richtung: 'down',
      start: { zeit: B('2026-08-21T11:00+02:00'), preis: 1.36753 }, ende: { zeit: B('2026-09-02T11:00+02:00') } });
    expect(lsGueltig(L, ls, 'down', sweep)).toBe(true);
    expect(lsGueltig(L, { typ: 'high', zeit: B('2026-08-21T11:00+02:00'), preis: 1.36753 }, 'down', sweep)).toBe(false);
    expect(lsGueltig(L, ls, 'down', B('2026-09-02T11:00+02:00'))).toBe(false); // das Extrem selbst zählt vor seiner Kerze nicht
  });

  // Philip 02.12.: zweiter Short-LS. Das Downtrend.low 16.11. 23:00 ist seit 17.11. 11:00 als Pivot bekannt (Kerzen 03:00 und 07:00 geschlossen);
  // die Sweep-Kerze schließt noch über dem Hoch, ein Rückkehr-Schluss ist keine Bedingung.
  it('Short 17.11. 15:00: Hoch 16.11. 07:00 vor dem Downtrend.low ist ein gültiger LS', () => {
    const sweep = B('2026-11-17T15:00+01:00'), asOf = sweep + 14400;
    const ch = analyzeChain({ instrument: 'GBPUSD', '4h': replayKerzen(g['4h'], asOf, '4h') }, { chain: ['4H'] });
    const L = ch.levels['4H'], ls = L.pivots.find(p => p.typ === 'high' && p.zeit === B('2026-11-16T07:00+01:00'));
    expect(ls.preis).toBeCloseTo(1.32241, 6);
    expect(L.pivots.find(p => p.typ === 'low' && p.zeit === B('2026-11-16T23:00+01:00'))).toMatchObject({ preis: 1.31683, knownAt: B('2026-11-17T11:00+01:00') });
    expect(h4Analyse(ch, { asOf }).ranges.at(-1)).toMatchObject({ richtung: 'down', start: { zeit: B('2026-11-04T11:00+01:00'), preis: expect.closeTo(1.35027, 6) }, ende: { zeit: B('2026-11-16T23:00+01:00') } });
    expect(lsGueltig(L, ls, 'down', sweep)).toBe(true);
  });

  // Philip 02.12.: ein 4H-LS wird auch ohne OB-Retest gezeigt („ein LS allein kann auch schon ne weitere Trendfortführung auslösen“),
  // erst ab Schluss der Sweep-Kerze, danach bleibt er.
  for (const [pivot, preis, sweep] of [
    ['2026-08-31T15:00+02:00', 1.35649, '2026-09-09T07:00+02:00'],
    ['2026-11-16T07:00+01:00', 1.32241, '2026-11-17T15:00+01:00'],
  ]) {
    it(`Analyse zeigt den Short-LS ${pivot.slice(0, 16)} (Sweep ${sweep.slice(0, 16)}) ohne OB-Retest`, () => {
      const at = asOf => h4Analyse(analyzeChain({ instrument: 'GBPUSD', '4h': replayKerzen(g['4h'], asOf, '4h') }, { chain: ['4H'] }), { asOf })
        .ls.filter(l => l.zeit === B(pivot));
      const soll = [{ typ: 'high', zeit: B(pivot), preis: expect.closeTo(preis, 6), sweepZeit: B(sweep) }];
      expect(at(B(sweep) + 14399)).toEqual([]);
      expect(at(B(sweep) + 14400)).toEqual(soll);
      expect(at(B('2026-11-20T23:00+01:00'))).toEqual(soll);
    });
  }

  // 4H-LS gültig vor dem Trend-Extrem oder wenn der Trend danach weiterlief (Philip 02.12.): hier nach dem Extrem, und nach dem Tief
  // 28.01. 15:00 nur das Hoch 29.01. 07:00, kein höheres.
  it('Replay 29.01. 19:00: Retest 15:00 holt ein Tief nach dem Uptrend.high, kein 4H-LS', () => {
    const asOf = B('2026-01-29T19:00+01:00');
    const ch = analyzeChain({ instrument: 'GBPUSD', '4h': replayKerzen(g['4h'], asOf, '4h') }, { chain: ['4H'] });
    const a = h4Analyse(ch, { asOf });
    expect(a.ob4H.retestZeit).toBe(B('2026-01-29T15:00+01:00'));
    expect(a.ranges.at(-1)).toMatchObject({ richtung: 'up', start: { zeit: B('2026-01-18T19:00+01:00'), preis: 1.33199 }, ende: { zeit: B('2026-01-27T19:00+01:00') } });
    expect(a.sweep).toBeNull();
    expect(a.ls.some(l => l.zeit === B('2026-01-28T15:00+01:00'))).toBe(false);
  });

  it('Replay 23.04.: CHoCH 13.04. 23:00 über 23.03. 14:00 (1,34788), Aufwärts ab dem Tief 30.03. 23:00', () => {
    const asOf = B('2026-04-23T12:00+02:00');
    const ch = analyzeChain({ instrument: 'GBPUSD', '4h': replayKerzen(g['4h'], asOf, '4h') }, { chain: ['4H'] });
    const r = buildPaneRows(ch, { asOf, from: B('2026-03-25T00:00+01:00'), rows: ['4H'] })[0].intervals.map(v => v.phase);
    expect(r).not.toContain('unbestaetigt');
    expect(phaseAt(ch.levels['4H'], B('2026-04-20T12:00+02:00'), { asOf }).richtung).toBe('up');
  });
});

// Philip 02.12.: „replay 29.01. 15:00 … dieser komische OB, der von ganz links kommt“ = 1H-OB Retest 1,37317–1,37499 vom 01.07.2025.
describe('Retest-OB nur aus dem laufenden Trend', () => {
  it('GBP Replay 29.01. 15:00: keine Box vom 01.07.2025, 4H-Retest des OB 27.01. 15:00 bleibt', () => {
    const asOf = B('2026-01-29T19:00+01:00'), { a } = analyse(kette(ladeKerzen(), asOf), asOf);
    expect(a.ob1H).toBeNull();
    expect(a.ob4H).toMatchObject({ startTime: B('2026-01-27T15:00+01:00'), retestZeit: B('2026-01-29T15:00+01:00') });
    const start = a.ranges.at(-1).start.zeit;
    const out = [];
    renderH4Analyse({ attachPrimitive: p => out.push(p), detachPrimitive() {} }, a, { primitives: [] }, [{ time: asOf }]);
    for (const box of out.filter(p => p._zone)) expect(box._zone.startTime).toBeGreaterThanOrEqual(start);
  });
});
