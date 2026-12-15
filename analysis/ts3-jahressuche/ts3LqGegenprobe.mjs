// Lookahead-Gegenprobe „LQ-Sweep + DOB“: je Treffer alle Kerzen hart am Entry abschneiden und Entry + Bedingungen neu suchen. Kommt
// derselbe Treffer heraus, hat keine Bedingung in die Zukunft gesehen. Aufruf: node analysis/ts3-jahressuche/ts3LqGegenprobe.mjs [XAUUSD]
import fs from 'node:fs';
import path from 'node:path';
import { ladeTs3, root } from './ts3Laden.mjs';
import { ts3Kern } from './ts3Kern.mjs';

const SYMBOL = process.argv[2] ?? 'XAUUSD', SEC = { '1m': 60, '5m': 300, '15m': 900, '1h': 3600, '4h': 14400 };
const ctx = await ladeTs3(SYMBOL);
const { tradeSetup3LqSweepEntries, tradeSetup3LqSweepTrades } = await ctx.server.ssrLoadModule('/src/tradeSetup3LqSweep.js');
const dir = path.join(root, '.debug', 'ts3-lq-v6');
const rows = tradeSetup3LqSweepTrades(fs.readdirSync(dir).filter(f => f.startsWith(`${SYMBOL}-`)).flatMap(f => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')).rows));
const kern = r => JSON.stringify([r.direction, r.entryTime, r.entryPrice, r.stopPrice, r.ob1.startTime, r.ob2.startTime, r.entryOb.startTime, r.ok, r.ls, r.extrem, r.bos, r.bosVorDob, r.m5Protected]);
let gleich = 0;
for (const r of rows) {
  const E = r.entryTime, candles = Object.fromEntries(Object.entries(ctx.candles).map(([bar, list]) => [bar, list.filter(c => c.time + SEC[bar] <= E)]));
  const k = ts3Kern({ symbol: SYMBOL, ...ctx, candles });
  const neu = tradeSetup3LqSweepEntries(k, SYMBOL, E).rows.find(x => kern(x) === kern(r));
  if (neu) gleich++; else console.log('ABWEICHUNG', new Date(E * 1000).toISOString(), r.direction);
}
console.log(`Gegenprobe: ${gleich}/${rows.length} Treffer identisch mit am Entry abgeschnittenen Daten`);
await ctx.server.close();
process.exit(0);
