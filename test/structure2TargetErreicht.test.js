// Spezifikation: Läuft eine geschlossene Kerze über das Trend-Extrem hinaus, ist ihr Extrem sofort das Target, ohne auf den Pivot zu warten
// (target-findung.md › Was als Target-Kandidat zählt). Fall XAU 1H 12.11.2026, Berlin (MEZ): Tief 11.11. 21:00 (3982,53),
// tiefer um 00:00 (3978,11) und 01:00 (3968,70, bestätigt um 04:00). Retest des Short-OB 11.11. 18:00 um 02:00. Nie aufweichen.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { analyzeChain, strukturAnalyse, tradeSetup3 } from '../src/chartTechnik/index.ts';
import { replayDaten } from './helpers/replay.js';

const f = n => JSON.parse(fs.readFileSync(new URL(`./fixtures/structure2/${n}.json`, import.meta.url)));
const d = f('xauusd-2026-11-12-h1');
const B = s => Date.parse(`2026-11-${s}+01:00`) / 1000;
const M = 8000; // Spiegelachse × 2
const gespiegelt = rows => rows.map(c => ({ ...c, open: M - c.open, high: M - c.low, low: M - c.high, close: M - c.close }));
const spiegel = { ...d, '4h': gespiegelt(d['4h']), '1h': gespiegelt(d['1h']) };
// stand: 1H liest wie im Chart und im Lauf erst ab dem 4H-Trendstart; ohne ihn trägt ein älterer OB das Target und der Fall zeigt sich nicht.
const h1 = (t, daten = d) => strukturAnalyse(analyzeChain(replayDaten(daten, B(t)), { stand: B(t) }), { tf: '1H', asOf: B(t) });

for (const [name, daten, seite, dir, preis] of [['Short', d, 'short', -1, x => x], ['Kurse gespiegelt: Long', spiegel, 'long', 1, x => M - x]]) {
  const target = (t, k = daten) => h1(t, k).targets.find(x => x.seite === seite && x.art === 'target')?.preis;
  const lebt = t => h1(t, daten).retests.some(r => r.startTime === B('11T18:00') && r.dir === dir);

  describe(`Überschrittenes Trend-Extrem als Target, ${name}`, () => {
    it('00:00, noch nicht überschritten: das Extrem 3982,53 ist Target', () => expect(target('12T00:00')).toBeCloseTo(preis(3982.53), 6));
    it('01:00, die Kerze 00:00 lief weiter: 3978,11 ist sofort Target', () => expect(target('12T01:00')).toBeCloseTo(preis(3978.11), 6));
    for (const t of ['12T02:00', '12T03:00', '12T04:00', '12T07:00']) it(`${t.slice(3)}: 3968,70 ist Target, vor und nach der Pivot-Bestätigung um 04:00`, () =>
      expect(target(t)).toBeCloseTo(preis(3968.7), 6));

    for (const t of ['12T03:00', '12T04:00', '12T07:00']) it(`${t.slice(3)}: der Retest des OB 11.11. 18:00 lebt`, () => expect(lebt(t)).toBe(true));
    it('08:00: die Kerze 07:00 erreicht 3968,70, der Retest endet', () => expect(lebt('12T08:00')).toBe(false));

    it('schließt die Kerze genau auf ihrem neuen Extrem, ist es trotzdem sofort Target', () => {
      const x = preis(3978.11), amExtrem = { ...daten, '1h': daten['1h'].map(c => (c.time === B('12T00:00') ? { ...c, close: x } : c)) };
      expect(target('12T01:00', amExtrem)).toBeCloseTo(x, 6);
    });

    it('Gleichstand zählt nicht als überschritten: 3982,53 bleibt Target', () => {
      // Die Kerzen 00:00 und 01:00 kommen genau bis ans Extrem zurück.
      const x = preis(3982.53), innen = preis(3990), gleich = { ...daten, '1h': daten['1h'].map(c => (![B('12T00:00'), B('12T01:00')].includes(c.time) ? c
        : { ...c, open: innen, close: innen, low: Math.min(x, preis(3995)), high: Math.max(x, preis(3995)) })) };
      expect(target('12T02:00', gleich)).toBeCloseTo(x, 6);
    });
  });
}

describe('Trade-Setup 3.0 mit 1H ab dem 4H-Trendstart', () => {
  const alle = { ...d, '5m': f('xauusd-2026-11-13-m5')['5m'] };
  for (const [t, entryPrice] of [['12T06:08', 3976.63], ['12T14:09', 3938]]) it(`Mustertrade Gold-Short 12.11. ${t.slice(3)} ist Treffer`, () => {
    const chain = analyzeChain(replayDaten(alle, B(t)), { internEbenen: ['4H', '1H', 'M5'], stand: B(t) });
    expect(tradeSetup3(chain, { asOf: B(t), direction: 'short', entryPrice }).treffer).toBe(true);
  });

  // Bedingung 6 liest dasselbe Extrem wie die Target-Linie: Entry 3975 liegt schon unter dem alten Tief 3982,53, das neue 3968,70 trägt.
  it('03:00, Entry 3975: das H1-Extrem ist das laufende Tief 3968,70; unter ihm (3968) gibt es keins', () => {
    const t = B('12T03:00'), chain = analyzeChain(replayDaten(alle, t), { internEbenen: ['4H', '1H', 'M5'], stand: t });
    const extrem = entryPrice => tradeSetup3(chain, { asOf: t, direction: 'short', entryPrice }).h1Extrem;
    expect([extrem(3975), extrem(3968)]).toEqual([3968.7, null]);
  });
});
