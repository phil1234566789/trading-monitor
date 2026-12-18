// Spezifikation (Philip, 18.12.2026, GBPUSD M5, Replay 20.04.2026 02:00): „dann wird doch erst mal eine perfekte bullische struktur
// gebildet mit HH, HL, HH […] das HH 11:25 wird ja sehr ordentlich gebrochen => wie du sagst mit schlusskurs. […] also müsste es bis
// 17.04. 15:05 ja ein M5 bullischer swing schenkel sein“. „ok“ auf „sobald der Kurs hinter seinem Start schließt, auf M5 und 1H“.
// Handbuch: marktstruktur.md, Trendwechsel Schritt für Schritt. Nie aufweichen.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { analyzeChain, analyzeLevel, strukturAnalyse, swingRanges, internRanges, phaseAt } from '../src/chartTechnik/index.ts';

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

  it('Läuft ein Schenkel weiter, endet der Schenkel davor weiter dort, wo sein Folger bekannt wurde', () => {
    const c = analyzeChain(gbp, { stand: asOf });
    const davor = t => swingRanges(c, { tf: 'M5', asOf: t }).find(r => r.start.zeit === B('04-16T05:05')).start.bis;
    expect(davor(B('04-17T18:00'))).toBe(B('04-17T10:45'));
    expect(davor(B('04-17T12:00'))).toBe(B('04-17T10:45'));
  });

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

// Philip, 18.12.2026, zu Gold M5 14.05. 16:20: „Abwärts“ und „was ich erwarte: * LS des pivots 13.05. 08:15 * dann ab 14.05. 09:35 wird
// eine abwärtsbewegung erkannt“. Der Abwärts-Schenkel ab 02:15 hatte den Ursprung davor (13.05. 20:45, 4677,36) um 05:40 per Schluss
// gebrochen: Er ist keine Korrektur, der Schluss 06:30 über seinem Start (4705,31) dreht ihn nicht.
// Vorbehalt: In der Abnahme nennt Philip das Bild von 16:20 „komisch“ und will es später ändern. Der Swing-Teil ist der heutige Stand.
describe('Ursprung davor schon gebrochen: Gold 14.05.2026 bleibt abwärts', () => {
  const { asOf: _, ...gold } = fixture('xau-2026-05-14');
  it.each(['05-14T11:00', '05-14T16:20'])('Stand %s: LS 13.05. 08:15 gezeigt, interner Schenkel abwärts ab 09:35, Swing abwärts ab 02:15', stand => {
    const t = B(stand), c = analyzeChain(gold, { stand: t }), a = strukturAnalyse(c, { tf: 'M5', asOf: t });
    expect(a.ls.find(l => l.zeit === B('05-13T08:15'))).toMatchObject({ typ: 'high', preis: 4715.3, sweepZeit: B('05-14T09:35'), reaktion: { status: 'in' } });
    expect(internRanges(c, { tf: 'M5', asOf: t }).some(r => r.richtung === 'down' && r.start.zeit === B('05-14T09:35') && r.start.preis === 4718.65)).toBe(true);
    const swing = swingRanges(c, { tf: 'M5', asOf: t }).at(-1);
    expect([a.trend, swing.richtung, swing.start.zeit]).toEqual(['down', 'down', B('05-14T02:15')]);
  });
});

describe('Die Regel auf einer Ebene', () => {
  const ebene = (rows, tf) => analyzeLevel(rows, { tf, konsolidierung: false, internerSchenkel: tf === '1H' });

  it('1H: GBP 19.04. 21:00 schließt unter dem Start 17.04. 08:00 (1,3504); der Abwärts-Trend ab 16.04. 05:00 läuft weiter', () => {
    const r = ebene(gbp['1h'], '1H').segments.filter(x => x.knownAt <= B('04-19T22:00')).at(-1);
    expect([r.richtung, r.trendVon]).toEqual(['down', B('04-16T05:00')]);
  });

  it.each([['1H', '1h'], ['M5', '5m']])('%s: ein Schenkel mit Schluss hinter seinem Start läuft nur weiter, wenn der Ursprung des Schenkels davor schon gebrochen ist', (tf, key) => {
    for (const rows of [gbp[key], fixture('xau-2026-06-11')[key], fixture('xau-2026-01-29')[key]]) {
      const L = ebene(rows, tf), kerze = new Map(rows.map(k => [k.time, k]));
      const start = r => (r.richtung === 'up' ? kerze.get(r.trendVon).low : kerze.get(r.trendVon).high);
      const hinter = (k, r) => (r.richtung === 'up' ? k.close < start(r) : k.close > start(r));
      for (const k of rows) {
        const bekannt = L.segments.filter(x => x.knownAt <= k.time + L.sec && x.trendVon != null), r = bekannt.at(-1);
        if (!r || !hinter(k, r)) continue;
        const davor = bekannt.findLast(x => x.trendVon < r.trendVon && x.richtung !== r.richtung);
        const gebrochen = !davor || rows.some(q => q.time > davor.trendVon && q.time <= k.time && hinter(q, davor));
        expect(gebrochen, `${tf} ${new Date(k.time * 1000).toISOString()}`).toBe(true);
      }
    }
  });
});
