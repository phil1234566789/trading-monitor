// Spezifikationstest Variante jederBos (M5). Nie aufweichen. Philip: „alles was ich wollte war, dass ein BOS, welcher vorher ein
// fachlich guter BOS war den Trend bestätigt.“ Jede BOS-Linie der Variante ist auf main eine BOS-Linie: gleiches Pivot, gleiche
// Bruchzeit. main = dieselbe Kette ohne Variante (jederBosEbenen: []), alle BOS-Linien as-of: Das Analysefenster hängt an den
// Phasen und ist in der Variante anders lang, eine ältere main-Linie fiele dort nur aus dem Bild. Zeiten Berlin (MEZ, +01:00).
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { analyzeChain, strukturBos } from '../src/chartTechnik/index.ts';

const fixture = name => JSON.parse(fs.readFileSync(new URL(`./fixtures/structure2/${name}.json`, import.meta.url)));
const B = s => Date.parse(`2026-${s}+01:00`) / 1000;
const key = b => `${b.typ}|${b.zeit}|${b.preis}|${b.bis}`;
const ketten = {};
const kette = name => (ketten[name] ??= (d => ({ v: analyzeChain(d), m: analyzeChain(d, { jederBosEbenen: [] }) }))(fixture(name)));
const nurVariante = (name, asOf) => {
  const { v, m } = kette(name), M5 = m.levels.M5;
  const main = new Set([...M5.events.filter(e => e.typ === 'bos' && e.level), ...M5.schenkelBos].filter(e => e.knownAt <= asOf)
    .map(e => key({ typ: e.richtung === 'up' ? 'high' : 'low', zeit: e.level.zeit, preis: e.level.preis, bis: e.zeit })));
  return strukturBos(v, { tf: 'M5', asOf }).filter(b => !main.has(key(b)));
};

describe('jederBos: jede BOS-Linie der Variante ist auch auf main eine', () => {
  for (const [name, t] of [['eurusd-2026-11-17', '11-17T01:40'], ['eurusd-2026-12-03', '11-24T16:10'], ['eurusd-2026-12-03', '11-27T01:20'], ['eurusd-2026-12-03', '12-03T14:40']]) {
    it(`${name} asOf ${t}`, () => expect(nurVariante(name, B(t))).toEqual([]));
  }

  it('alle vier Stunden über EUR 25.11.–03.12.', () => {
    const abw = [];
    for (let t = B('11-25T00:00'); t <= B('12-03T16:00'); t += 4 * 3600) abw.push(...nurVariante('eurusd-2026-12-03', t));
    expect(abw).toEqual([]);
  });
});
