// Detailblick für die Ursachenbelege: Str-2.0-Segmente/Ereignisse und Str-1.0-Zustand zu einem M5-Schluss (Berlin).
// Aufruf: node analysis/m5-str2-vs-str1/zeigen.mjs GBPUSD "2026-01-06 01:30"
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
const root = fileURLToPath(new URL('../..', import.meta.url)).replace(/[\/]$/, '');
const [symbol, zeit] = process.argv.slice(2);
const server = await createServer({ root, server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error' });
const L = p => server.ssrLoadModule(p);
const { analyzeChain } = await L('/src/structure2/chain.js');
const { ownPhaseAt } = await L('/src/structure2/level.js');
const { berlinOffsetMinutes } = await L('/src/berlinTime.js');
const off = s => berlinOffsetMinutes(s * 1000);
const berlin = s => new Date((s + off(s) * 60) * 1000).toISOString().slice(0, 16).replace('T', ' ');
const T0 = Date.parse(zeit.replace(' ', 'T') + ':00Z') / 1000; const T = T0 - off(T0) * 60;
const m5 = JSON.parse(fs.readFileSync(`${root}/.debug/m5-str2-vs-str1/candles-${symbol}-m5.json`)).rows.filter(c => c.time + 300 <= T);
const lv = analyzeChain({ instrument: symbol, '4h': [], '5m': m5 }).levels.M5;
const nah = x => x >= T - 6 * 3600;
console.log('Phase as-of', zeit, JSON.stringify(ownPhaseAt(lv, T - 300, T)));
console.log('Segmente:'); for (const r of lv.segments.filter(r => nah(r.knownAt))) console.log(' von', berlin(r.von), 'bekannt', berlin(r.knownAt), r.phase, r.richtung, r.status, r.protected ? berlin(r.protected.zeit) + ' ' + r.protected.preis : '');
console.log('Ereignisse:'); for (const e of lv.events.filter(e => nah(e.knownAt))) console.log(' ', berlin(e.zeit), e.typ, e.richtung, e.preis);
console.log('Pivots:'); for (const p of lv.pivots.filter(p => nah(p.zeit))) console.log(' ', berlin(p.zeit), p.typ, p.preis, 'bekannt', berlin(p.knownAt));
const z = JSON.parse(fs.readFileSync(`${root}/.debug/m5-str2-vs-str1/roh.json`)).laeufe.find(l => l.symbol === symbol).zeilen.find(r => r.T === T);
console.log('Str1-Zeile', JSON.stringify(z), 'Anker', berlin(z.anchor));
await server.close();
