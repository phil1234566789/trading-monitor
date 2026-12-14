// Lookahead-Gegenprobe: je Treffer alle Kerzen hart am Entry abschneiden (nichts danach existiert) und Entry + Bedingungen neu rechnen.
// Kommt derselbe Treffer heraus, hat keine Bedingung in die Zukunft gesehen. Aufruf: node analysis/ts3-jahressuche/ts3Gegenprobe.mjs [GBPUSD]
import fs from 'node:fs';
import path from 'node:path';
import { ladeTs3, root } from './ts3Laden.mjs';
import { ts3Kern } from './ts3Kern.mjs';

const SYMBOL = process.argv[2] ?? 'XAUUSD', SEC = { '1m': 60, '5m': 300, '15m': 900, '1h': 3600, '4h': 14400 };
const ctx = await ladeTs3(SYMBOL);
const rows = fs.readdirSync(path.join(root, '.debug', 'ts3')).filter(f => f.startsWith(`${SYMBOL}-`))
  .flatMap(f => JSON.parse(fs.readFileSync(path.join(root, '.debug', 'ts3', f), 'utf8')).rows).filter(r => Object.values(r.okOhneTod).every(Boolean));
let gleich = 0;
for (const r of rows) {
  const E = r.entryTime, candles = Object.fromEntries(Object.entries(ctx.candles).map(([bar, list]) => [bar, list.filter(c => c.time + SEC[bar] <= E)]));
  const k = ts3Kern({ symbol: SYMBOL, ...ctx, candles });
  const e = k.sessionEntries(E).entries.find(x => x.entryTime === E && x.direction === r.direction && x.ob2.startTime === r.ob2.startTime && x.stopPrice === r.stopPrice && x.entryPrice === r.entryPrice);
  const chain = e && k.kette(E), p = e && k.pruefe(chain, E, e.direction, e.entryPrice);
  // Auch die OB2-Auswahl (andere offene OB2 je OB1) und das BOS-Merkmal müssen ohne Zukunft gleich bleiben.
  const andere = x => JSON.stringify(x.ob1.map(o => o.andere.map(c => [c.startTime, c.rear])));
  const ok = !!p && Object.values(p.okOhneTod).every(Boolean) && p.m5Bos === r.m5Bos && p.h1Extrem === r.h1Extrem && p.h1Protected === r.h1Protected && (p.quelleMit.docht?.startTime ?? null) === (r.quelleMit?.docht?.startTime ?? null)
    && andere(e) === andere(r) && k.bosDerKerze(chain, e.ob2.startTime, e.direction, E)?.nr === r.ob2Bos?.nr;
  if (ok) gleich++; else console.log('ABWEICHUNG', new Date(E * 1000).toISOString(), r.direction, e ? JSON.stringify({ ok: p.ok, m5Bos: [p.m5Bos, r.m5Bos], ext: [p.h1Extrem, r.h1Extrem], prot: [p.h1Protected, r.h1Protected], andere: [andere(e), andere(r)], bos: [k.bosDerKerze(chain, e.ob2.startTime, e.direction, E)?.nr, r.ob2Bos?.nr] }) : 'kein Entry');
}
console.log(`Gegenprobe: ${gleich}/${rows.length} Treffer identisch mit am Entry abgeschnittenen Daten`);
await ctx.server.close();
