// Spezifikation „H4 Analyse“ an Philips XAU-Fall März 2026 (Zeiten Berlin, MEZ +01:00). Nie aufweichen.
// 4H ↓ ab dem HH 02.03.; 10.03. 14:00 Retest des bärischen 4H-OB 03.03. 11:00 und Sweep des 4H-Hochs
// 04.03. 11:00; 10.03. 16:00 Retest des bärischen 1H-OB 03.03. 12:00; Ziele die 4H-Tiefs 09.03. 02:00 und 03.03. 15:00.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { analyzeChain, h4Analyse } from '../src/structure2/structure2.js';
import { buildPaneRows } from '../src/structure2/timeline.js';

const d = JSON.parse(fs.readFileSync(new URL('./fixtures/structure2/xauusd-2026.json', import.meta.url)));
const B = s => Date.parse(s) / 1000;
const SEC = { '4h': 14400, '1h': 3600 };
const chainAt = asOf => analyzeChain({ instrument: 'XAUUSD',
  ...Object.fromEntries(Object.entries(SEC).map(([bar, sec]) => [bar, d[bar].filter(c => c.time + sec <= asOf)])) });

describe('XAU 4H März 2026: Phasen as-of', () => {
  it('Replay 06.03. 17:44: Abwärts ab dem HH 02.03., Korrektur 03.03. 15:00 – 04.03. 11:00, danach Abwärts bis zur Replay-Zeit', () => {
    const asOf = B('2026-03-06T17:44+01:00');
    const ch = chainAt(asOf);
    const r = buildPaneRows(ch, { asOf, from: B('2026-03-02T12:00+01:00'), rows: ['4H'] })[0];
    expect(r.intervals.map(v => v.phase)).toEqual(['down', 'korrektur', 'down']);
    expect([r.intervals[1].von, r.intervals[1].bis]).toEqual([B('2026-03-03T15:00+01:00'), B('2026-03-04T11:00+01:00')]);
    expect(r.intervals[2].bis).toBeGreaterThanOrEqual(asOf);
    const vorher = buildPaneRows(ch, { asOf, from: B('2026-02-27T00:00+01:00'), rows: ['4H'] })[0];
    const ab = vorher.intervals.find(v => v.phase === 'down');
    // Beginn = 1H-Extremkerze 08:00 in der 4H-Kerze des HH 02.03. 07:00 (5.419).
    expect(ab.von).toBeGreaterThanOrEqual(B('2026-03-02T07:00+01:00'));
    expect(ab.von).toBeLessThan(B('2026-03-02T11:00+01:00'));
    // Korrektur-Regel 01.12.: das erste Abwärts-Stück endet am LL 03.03. 15:00 (alt: bis zur Replay-Zeit).
    expect(ab.bis).toBe(B('2026-03-03T15:00+01:00'));
  });

  it('Replay 11.03. 12:00: der Sweep 10.03. 14:00 über das LH 04.03. 11:00 verlängert die Korrektur nicht', () => {
    const asOf = B('2026-03-11T12:00+01:00');
    const r = buildPaneRows(chainAt(asOf), { asOf, from: B('2026-03-02T12:00+01:00'), rows: ['4H'] })[0];
    expect(r.intervals.map(v => v.phase)).toEqual(['down', 'korrektur', 'down']);
    expect([r.intervals[1].von, r.intervals[1].bis]).toEqual([B('2026-03-03T15:00+01:00'), B('2026-03-04T11:00+01:00')]);
    expect(r.intervals[2].bis).toBeGreaterThanOrEqual(asOf);
  });

  it('Replay 10.03. 22:00: 1H korrigiert vom LL 03.03. 16:00 bis zum Hoch 10.03. 16:00, danach abwärts', () => {
    const asOf = B('2026-03-10T22:00+01:00');
    const r = buildPaneRows(chainAt(asOf), { asOf, from: B('2026-03-03T16:00+01:00'), rows: ['1H'] })[0];
    expect(r.intervals.map(v => v.phase)).toEqual(['korrektur', 'down']);
    expect([r.intervals[0].von, r.intervals[0].bis]).toEqual([B('2026-03-03T16:00+01:00'), B('2026-03-10T16:00+01:00')]);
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
  const OB1 = { tf: '1H', dir: -1, startTime: B('2026-03-03T12:00+01:00'), bottom: 5237.58, top: 5263.76 };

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
    expect(a.ob1H).toMatchObject({ ...OB1, retestZeit: B('2026-03-10T16:00+01:00') });
  });

  it('10.03. 22:00: Rückkehr unter das gesweepte Hoch mit der 4H-Kerze 18:00 (Schluss 5.190,59)', () => {
    const asOf = B('2026-03-10T22:00+01:00');
    const a = h4Analyse(chainAt(asOf), { asOf });
    expect(a.sweep.zurueck).toBe(B('2026-03-10T18:00+01:00'));
  });

  it('Ziele: die nächsten zwei ungetroffenen 4H-Tiefs 09.03. 02:00 (5.014,70) und 03.03. 15:00 (4.995,96)', () => {
    const asOf = B('2026-03-10T22:00+01:00');
    const a = h4Analyse(chainAt(asOf), { asOf });
    expect(a.ziele).toEqual([
      { typ: 'low', zeit: B('2026-03-09T02:00+01:00'), preis: 5014.7 },
      { typ: 'low', zeit: B('2026-03-03T15:00+01:00'), preis: 4995.96 },
    ]);
  });
});
