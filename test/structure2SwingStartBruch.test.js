// Spezifikation (Philip, 18.12.2026, GBPUSD M5, Replay 20.04.2026 02:00): „dann wird doch erst mal eine perfekte bullische struktur
// gebildet mit HH, HL, HH […] das HH 11:25 wird ja sehr ordentlich gebrochen => wie du sagst mit schlusskurs. […] also müsste es bis
// 17.04. 15:05 ja ein M5 bullischer swing schenkel sein“. „ok“ auf „sobald der Kurs hinter seinem Start schließt, auf M5 und 1H“.
// Handbuch: marktstruktur.md, Trendwechsel Schritt für Schritt. Nie aufweichen.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { analyzeChain, analyzeLevel, strukturAnalyse, phaseAt } from '../src/chartTechnik/index.ts';

const fixture = name => JSON.parse(readFileSync(new URL(`./fixtures/top-down-wurzel/${name}.json`, import.meta.url), 'utf8'));
const B = s => Date.parse(`2026-${s}+02:00`) / 1000;
const { asOf, instrument, ...gbp } = fixture('gbp-2026-04-20');
// An 1,50 gespiegelt: derselbe Fall als Short.
const spiegel = Object.fromEntries(Object.entries(gbp).map(([tf, rows]) => [tf, rows.map(k => ({ time: k.time, open: 3 - k.open, high: 3 - k.low, low: 3 - k.high, close: 3 - k.close }))]));
const schenkel = (bars, tf, t) => {
  const a = strukturAnalyse(analyzeChain(bars, { stand: t }), { tf, asOf: t });
  return { trend: a.trend, ranges: a.ranges.map(r => [r.richtung, r.start.zeit, r.ende?.zeit]) };
};

describe('M5-Swing-Schenkel endet am Schluss hinter seinem Start: GBP 17.04.2026', () => {
  const HOCH_1 = B('04-17T11:25'), HOCH_2 = B('04-17T15:10'), START = B('04-17T08:55');

  it('14:25: noch kein Schluss über 1,35391, der Abwärts-Schenkel ab 11:25 steht', () => {
    expect(schenkel(gbp, 'M5', B('04-17T14:25')).ranges.at(-1)).toEqual(['down', HOCH_1, B('04-17T13:05')]);
  });

  for (const [name, bars, auf] of [['Long', gbp, 'up'], ['gespiegelt als Short', spiegel, 'down']]) {
    it(`${name}: ab dem Schluss 14:25 ein Schenkel ab 08:55, das Tief 13:05 ist kein Schenkel-Start mehr`, () => {
      for (const [stand, ende] of [['04-17T14:30', HOCH_1], ['04-17T15:15', HOCH_1], ['04-17T15:50', HOCH_2], ['04-17T18:00', HOCH_2]]) {
        const s = schenkel(bars, 'M5', B(stand));
        expect(s.trend).toBe(auf);
        expect(s.ranges.at(-1)).toEqual([auf, START, ende]);
      }
    });

    it(`${name}: Replay 20.04. 02:00 zeigt 08:55 → 15:10 als einen Schenkel`, () => {
      const { ranges } = schenkel(bars, 'M5', asOf);
      expect(ranges.filter(r => r[1] < HOCH_2 && (r[2] ?? Infinity) > START)).toEqual([[auf, START, HOCH_2]]);
    });
  }

  it('As-of: ein früherer Stand bleibt stehen (14:25 in der Kette von 18:00 ist weiter unbestätigt, Richtung down)', () => {
    const c = analyzeChain(gbp, { stand: B('04-17T18:00') }), t = B('04-17T14:25');
    expect(phaseAt(c.levels.M5, t, { asOf: t }).richtung).not.toBe('up');
  });

  it('Docht zählt nicht: schließt die Kerze 14:25 unter 1,35391, bleibt der Abwärts-Schenkel ab 11:25', () => {
    const docht = { ...gbp, '5m': gbp['5m'].map(k => (k.time === B('04-17T14:25') ? { ...k, close: 1.35385 } : k)) };
    const s = schenkel(docht, 'M5', B('04-17T14:30'));
    expect(s.ranges.at(-1)[0]).toBe('down');
    expect(s.ranges.at(-1)[1]).toBe(HOCH_1);
  });
});

describe('Regel 2 und 3 auf einer Ebene', () => {
  it('1H, Regel 2: GBP 19.04. 21:00 schließt unter dem Start 17.04. 08:00 (1,3504); der Abwärts-Trend ab 16.04. 05:00 läuft weiter', () => {
    const L = analyzeLevel(gbp['1h'], { tf: '1H', konsolidierung: false, internerSchenkel: true });
    const r = L.segments.filter(x => x.knownAt <= B('04-19T22:00')).at(-1);
    expect([r.richtung, r.trendVon]).toEqual(['down', B('04-16T05:00')]);
  });

  it('M5, Regel 3: Gold 26.01. 20:00 schließt unter dem Start 06:15 (5052,10). Der Ursprung davor (03:30, 5093,19) war schon gebrochen, also neuer Trend ab dem Hoch', () => {
    const rows = fixture('xau-2026-01-29')['5m'], zu = Date.parse('2026-01-26T20:05+01:00') / 1000, von = Date.parse('2026-01-26T06:15+01:00') / 1000;
    const r = analyzeLevel(rows, { tf: 'M5', konsolidierung: false }).segments.filter(x => x.knownAt <= zu).at(-1);
    const hoch = rows.filter(k => k.time >= von && k.time < zu).reduce((a, k) => (k.high > a.high ? k : a));
    expect([r.richtung, r.trendVon]).toEqual(['down', hoch.time]);
  });

  it.each([['1H', '1h'], ['M5', '5m']])('%s: kein laufender Trend überlebt einen Schluss hinter seinem Start', (tf, key) => {
    for (const rows of [gbp[key], fixture('xau-2026-06-11')[key], fixture('xau-2026-01-29')[key]]) {
      const L = analyzeLevel(rows, { tf, konsolidierung: false, internerSchenkel: tf === '1H' });
      const start = new Map(rows.map(k => [k.time, k]));
      const erster = L.segments.find(r => r.trendVon != null).trendVon;
      for (const k of rows) {
        const r = L.segments.findLast(x => x.knownAt <= k.time + L.sec);
        if (!r?.trendVon || r.trendVon === erster) continue; // erster Trend: Start vor den Daten
        const s = start.get(r.trendVon);
        expect(r.richtung === 'up' ? k.close >= s.low : k.close <= s.high, `${tf} ${new Date(k.time * 1000).toISOString()}`).toBe(true);
      }
    }
  });
});
