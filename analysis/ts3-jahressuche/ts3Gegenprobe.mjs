// Lookahead-Gegenprobe: je Treffer alle Kerzen hart am Entry abschneiden (nichts danach existiert) und Entry + Bedingungen neu rechnen.
// Kommt derselbe Treffer heraus, hat keine Bedingung in die Zukunft gesehen. Aufruf: node analysis/ts3-jahressuche/ts3Gegenprobe.mjs
import fs from 'node:fs';
import path from 'node:path';
import { ladeTs3, root } from './ts3Laden.mjs';
import { ts3Kern } from './ts3Kern.mjs';

const SYMBOL = 'XAUUSD', SEC = { '1m': 60, '5m': 300, '15m': 900, '1h': 3600, '4h': 14400 };
const ctx = await ladeTs3(SYMBOL);
const rows = fs.readdirSync(path.join(root, '.debug', 'ts3')).filter(f => f.startsWith(`${SYMBOL}-`))
  .flatMap(f => JSON.parse(fs.readFileSync(path.join(root, '.debug', 'ts3', f), 'utf8')).rows).filter(r => Object.values(r.ok).every(Boolean));
let gleich = 0;
for (const r of rows) {
  const E = r.entryTime, candles = Object.fromEntries(Object.entries(ctx.candles).map(([bar, list]) => [bar, list.filter(c => c.time + SEC[bar] <= E)]));
  const k = ts3Kern({ symbol: SYMBOL, ...ctx, candles });
  const e = k.sessionEntries(E).entries.find(x => x.entryTime === E && x.direction === r.direction && x.stopPrice === r.stopPrice && x.entryPrice === r.entryPrice);
  const p = e && k.pruefe(k.kette(E), E, e.direction, e.entryPrice);
  const ok = !!p && Object.values(p.ok).every(Boolean) && p.m5Bos === r.m5Bos && p.h1Extrem === r.h1Extrem && p.h1Protected === r.h1Protected;
  if (ok) gleich++; else console.log('ABWEICHUNG', new Date(E * 1000).toISOString(), r.direction, e ? JSON.stringify(p.ok) : 'kein Entry');
}
console.log(`Gegenprobe: ${gleich}/${rows.length} Treffer identisch mit am Entry abgeschnittenen Daten`);
await ctx.server.close();
