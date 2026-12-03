// Gegenprüfung: Nachbau von Str 1.0 in messen.mjs (Kerzen ab Anker-30) gegen den Chart-Rechner (createChartStructureCalculator, alle Kerzen) an 20 Stichproben je Lauf.
import fs from 'node:fs';
import { createServer } from 'vite';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../..', import.meta.url)).replace(/[\/]$/, '');
const server = await createServer({ root, server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error' });
const L = p => server.ssrLoadModule(p);
const { createChartStructureCalculator } = await L('/src/chartStructureCalculation.js');
const { collectNestedChain } = await L('/src/marketStructureAnalysis.ts');
const { markIgnoredCandles } = await L('/src/sessionOccurrences.js');
const { berlinOffsetMinutes } = await L('/src/berlinTime.js');
const roh = JSON.parse(fs.readFileSync(root + '/.debug/m5-str2-vs-str1/roh.json'));
const TR = { uptrend: 'up', downtrend: 'down' };
for (const L0 of roh.laeufe) {
  const m5 = JSON.parse(fs.readFileSync(root + `/.debug/m5-str2-vs-str1/candles-${L0.symbol}-m5.json`)).rows;
  const ses = JSON.parse(fs.readFileSync(root + `/.debug/m5-str2-vs-str1/sessions-v2-${L0.symbol}.json`));
  const clean = markIgnoredCandles(m5, ses, s => berlinOffsetMinutes(s * 1000)).filter(c => !c.ignored);
  let bad = 0; const anchors = new Set(L0.zeilen.map(z => z.anchor));
  for (let i = 0; i < 20; i++) {
    const z = L0.zeilen[Math.floor((i + 0.5) * L0.zeilen.length / 20)];
    const calc = createChartStructureCalculator();
    const r = calc({ kind: 'm5', symbol: L0.symbol, anchor: z.anchor, periodOuter: 5, periodInner: 2, candles: clean.filter(c => c.time + 300 <= z.T) });
    const ch = collectNestedChain(r.state);
    if (TR[r.state.trend] !== (z.s1.outer ?? undefined) && !(r.state.trend==='unknown'&&z.s1.outer===null) || ch.length - 1 !== z.s1.tiefe) bad++;
  }
  const unk = L0.zeilen.filter(z => z.s1.outer == null).length;
  console.log(L0.symbol, 'Chart-Rechner vs Nachbau Abweichungen', bad, '/20; Str1 unknown', unk, '/', L0.zeilen.length, '; Anker verschieden', anchors.size);
}
await server.close();
