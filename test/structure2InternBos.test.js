// Spezifikationstest intern-zickzack (M5): interner BOS = Schluss hinter das letzte bestätigte Pivot, unabhängig vom Swing-Trend
// (dob-setup.md › Korrektur bestätigt). Nie aufweichen. Zeiten Berlin (MEZ, +01:00).
// Philip: „ich möchte den internen schenkel (korrektur der aufwärtsbewegung vom 23.11. 17:15 - 24.11. NY) haben / denn in XAU ist es
// besonders auffällig / in XAU replay 17.11. 13:10 * hamma nen swing-downtrend bis low 16.11.55 * seitdem, gibts einen internen schenkel
// vom swing.low bis 16.11. 15:45 * aber danach gibts goa nix mehr / Wunsch wäre: * mir werden die schenkel bis 17.11. 11:50 angezeigt
// * dafür muss halt eben 16.11. 17:35 ein BOS nach unten sein * 16.11. 19:25 BOS nach oben * 20:40 BOS nach unten * usw.“
// Korrektur dazu: „ah sorry 16.11. 06:55“. Und zur Zählung: „kommt nach BOS-1 ein gegnerisches BOS-1, dann fängts von vorne an, BOS-1, BOS-2“.
// Später dazu (structure2InternExtremBruch.test.js): „Sonderregel: bei bruch des internen-schenkel-extrems = auch Trendumkehr“ und
// „XAU-Test darf umgestellt werden“: auch nach einem Extrem-Bruch fängt die Zählung bei 1 an.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { analyzeChain, internBos, internRanges, strukturAnalyse, markIgnoredCandles, htfObCandles } from '../src/chartTechnik/index.ts';
import { berlinOffsetMinutes } from '../src/berlinTime.js';
import { replayDaten } from './helpers/replay.js';

const B = s => Date.parse(`2026-11-${s}+01:00`) / 1000;
const fx = n => JSON.parse(fs.readFileSync(new URL(`./fixtures/structure2/${n}.json`, import.meta.url)));
const bosBei = (liste, richtung, levelZeit) => liste.find(b => b.richtung === richtung && b.level.zeit === B(levelZeit));

describe('XAU M5 Replay 17.11. 13:10: interne Schenkel nach dem Swing-Tief 16.11. 06:55', () => {
  // Kerzen und Sessions wie im Chart markiert (m5GegenKraftBeiLs.test.js).
  const d = fx('xauusd-2026-11-17');
  const S = d.sessions.map(r => ({ fromMinutes: r.from_minutes, toMinutes: r.to_minutes, days: r.days, highLowRelevant: r.high_low_relevant,
    ignoreLiquidity: r.ignore_liquidity ?? false }));
  const off = s => berlinOffsetMinutes(s * 1000), asOf = B('17T13:10'), k = replayDaten(d, asOf);
  const ch = analyzeChain({ instrument: 'XAUUSD', '5m': markIgnoredCandles(k['5m'], S, off),
    ...Object.fromEntries(['4h', '1h', '15m'].map(bar => [bar, htfObCandles(markIgnoredCandles(k[bar], S, off), S, off)])) });
  const bos = internBos(ch, { tf: 'M5', asOf }), ranges = internRanges(ch, { tf: 'M5', asOf });

  it('Swing-Abwärtstrend bis zum Tief 16.11. 06:55, ab dort interner Aufwärtsschenkel', () => {
    expect(strukturAnalyse(ch, { tf: 'M5', asOf }).ranges.at(-1)).toMatchObject({ richtung: 'down', ende: { typ: 'low', zeit: B('16T06:55'), preis: 3832.18 } });
    expect(ranges.find(r => r.richtung === 'up' && r.start.zeit === B('16T06:55'))).toBeDefined();
  });

  it('nach 15:45 geht es weiter: Abwärtsschenkel ab dem Hoch 15:45 bis zum Tief 17:35, mit internem BOS ↓', () => {
    expect(ranges.find(r => r.richtung === 'down' && r.start.zeit === B('16T15:45'))).toBeDefined();
    expect(ranges.find(r => r.richtung === 'up' && r.start.zeit === B('16T17:35'))).toBeDefined();
    expect(bos.some(b => b.richtung === 'down' && b.zeit > B('16T15:45') && b.zeit < B('16T17:35'))).toBe(true);
  });

  it('BOS ↑ am Hoch 19:25, BOS ↓ am Tief 20:40', () => {
    expect(bosBei(bos, 'up', '16T19:25')).toMatchObject({ zeit: B('16T19:45'), nr: 1 });
    expect(bosBei(bos, 'down', '16T20:40')).toMatchObject({ zeit: B('16T21:15'), nr: 1 });
  });

  it('Schenkel bis 17.11. 11:50 sichtbar', () => {
    expect(ranges.at(-1).start.zeit).toBeGreaterThanOrEqual(B('17T11:50'));
  });

  it('Zählung: gleiche Richtung zählt hoch, ein Gegen-BOS oder ein Bruch des Schenkel-Extrems beginnt bei 1', () => {
    // Extrem-Bruch = Drehung der internen Linie zwischen zwei BOS ohne eigenen BOS (Segment in Gegenrichtung).
    const segs = ch.levels.M5.intern.segments;
    const extremBruch = (a, b) => segs.some(s => s.knownAt >= a.knownAt && s.knownAt < b.knownAt && s.richtung !== a.richtung);
    for (let i = 1; i < bos.length; i++) {
      const [a, b] = [bos[i - 1], bos[i]];
      expect(b.nr).toBe(b.richtung === a.richtung && !extremBruch(a, b) ? a.nr + 1 : 1);
    }
  });

  it('nach einem Extrem-Bruch beginnen 13.11. 15:05, 13.11. 21:40 und 16.11. 06:00 wieder bei BOS-1', () => {
    for (const [richtung, t] of [['up', '13T15:05'], ['down', '13T21:40'], ['down', '16T06:00']]) expect(bosBei(bos, richtung, t)).toMatchObject({ nr: 1 });
  });
});

describe('EUR M5 24.11.: interner Abwärtsschenkel als Korrektur des Anstiegs seit 23.11. 17:15', () => {
  const ch = analyzeChain(fx('eurusd-2026-11-24'));
  const asOf = B('24T08:00');
  const bos = internBos(ch, { tf: 'M5', asOf });

  it('Abwärtsschenkel ab dem Hoch 02:30', () => {
    expect(internRanges(ch, { tf: 'M5', asOf }).find(r => r.richtung === 'down' && r.start.zeit === B('24T02:30'))).toBeDefined();
  });

  it('BOS ↓ 03:35, 04:00, 05:10, 05:35, 06:15 (BOS-1 bis BOS-5) und 07:45', () => {
    const ab = bos.filter(b => b.richtung === 'down' && b.zeit >= B('24T02:30'));
    expect(ab.map(b => b.zeit)).toEqual(['03:35', '04:00', '05:10', '05:35', '06:15', '07:45'].map(t => B(`24T${t}`)));
    expect(ab.slice(0, 5).map(b => b.nr)).toEqual([1, 2, 3, 4, 5]);
  });
});
