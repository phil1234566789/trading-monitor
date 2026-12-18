// Spezifikation „M5: ein LS aus einem früheren Schenkel ist Kraft“ (trading 03-htf-bias.md, „M5: wahrscheinlich ist die Seite mit mehr LS“):
// Jeder LS in Trendrichtung, den die M5-Analyse zeigt, zählt, egal aus welchem Schenkel. Nie aufweichen.
// Offen ist, ob LS gegen den Trend mitzählen; hier zählen sie nicht, darum steht 16:20 trotz fünf Short-LS auf Long.
// Kerzen: GBPUSD bis 01.09.2026 (Fixture des Mustertrades GBP-Short 17:37, MESZ), XAUUSD 14.12.2026 (MEZ). Zeiten Berlin.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { strukturAnalyse } from '../src/chartTechnik/index.ts';
import { strukturKette } from '../src/strukturKette.js';
import { dobStructure2Features } from '../src/dobStructure2Features.js';

const fixture = name => JSON.parse(fs.readFileSync(new URL(`./fixtures/structure2/${name}`, import.meta.url)));
const sp = p => +(2.7 - p).toFixed(5);
const gespiegelt = c => ({ time: c.time, open: sp(c.open), high: sp(c.low), low: sp(c.high), close: sp(c.close) });

for (const spiegel of [false, true]) {
  describe(`GBP 01.09., ${spiegel ? 'Kurse gespiegelt' : 'Original'}`, () => {
    const fix = fixture('gbpusd-2026-09-01-lq.json');
    const seite = s => (spiegel ? { long: 'short', short: 'long' }[s] : s), preis = p => expect.closeTo(spiegel ? sp(p) : p, 6);
    const kette = strukturKette({ symbol: 'GBPUSD', sessions: fix.sessions,
      candles: Object.fromEntries(['5m', '15m', '1h', '4h'].map(b => [b, spiegel ? fix[b].map(gespiegelt) : fix[b]])) });
    const stand = hhmm => {
      const asOf = Date.parse(`2026-09-01T${hhmm}:00+02:00`) / 1000, chain = kette.zu(asOf), a = strukturAnalyse(chain, { tf: 'M5', asOf });
      const m5 = dobStructure2Features({ chain, asOf, direction: 'short' }).str2_m5;
      // ls_long/ls_short zählen genau, was die Analyse zeigt.
      expect({ long: m5.ls_long, short: m5.ls_short }).toEqual({ long: a.ls.filter(l => l.typ === 'low').length, short: a.ls.filter(l => l.typ === 'high').length });
      return { trend: a.trend, frueher: a.ls.filter(l => l.frueherSchenkel).map(l => l.preis),
        targets: Object.fromEntries(a.targets.filter(t => t.art === 'target').map(t => [seite(t.seite), [t.preis, t.wahrscheinlichkeit]])) };
    };

    it('16:20, M5 im Original aufwärts: das Tief 10:10 aus dem früheren Schenkel ist Kraft in Trendrichtung', () => {
      expect(stand('16:20')).toEqual({ trend: spiegel ? 'down' : 'up', frueher: [preis(1.35285)],
        targets: { long: [preis(1.35782), 'wahrscheinlich'], short: [preis(1.35357), 'unwahrscheinlich'] } });
    });
    it('17:40, M5 im Original abwärts: die Hochs 03:45 und 07:45 aus dem früheren Schenkel zählen für Short', () => {
      expect(stand('17:40')).toEqual({ trend: spiegel ? 'up' : 'down', frueher: [preis(1.35493), preis(1.35492)],
        targets: { long: [preis(1.35362), 'unwahrscheinlich'], short: [preis(1.35243), 'wahrscheinlich'] } });
    });
  });
}

it('Gold 14.12. 12:00: kein gezeigter LS, beide Targets neutral', () => {
  const { tage, sessions } = fixture('xauusd-2026-lq-dob-first.json'), htf = fixture('xauusd-2026-12-14-lq.json');
  const asOf = Date.parse('2026-12-14T12:00:00+01:00') / 1000;
  const chain = strukturKette({ symbol: 'XAUUSD', candles: { ...tage['2026-12-14'], '1h': htf['1h'], '4h': htf['4h'] }, sessions }).zu(asOf);
  const a = strukturAnalyse(chain, { tf: 'M5', asOf });
  expect(a.ls).toEqual([]);
  expect(a.targets.filter(t => t.art === 'target').map(t => t.wahrscheinlichkeit)).toEqual(['neutral', 'neutral']);
});
