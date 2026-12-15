// Schreibt die Kerzen eines Gold-Spec-Falls nach test/fixtures/top-down-wurzel/<name>.json: markiert wie im Chart (dobStructure2Chain),
// 4H ab Strukturstart, 1H/M15 und M5 ab den genannten Tagen. Nur lesen. Ohne Argumente: Top-down-Wurzel, Replay 12.05.2026 15:50 Berlin.
// Aufruf: node …/specFixture.mjs [asOf ISO] [name] [1H/M15 ab] [M5 ab]
import fs from 'node:fs';
import { ladeTs3, root } from '../ts3-jahressuche/ts3Laden.mjs';
const [ISO = '2026-05-12T15:50+02:00', NAME = 'xau-2026-05-12', H1AB = '2026-03-01', M5AB = '2026-05-04'] = process.argv.slice(2);
const asOf = Date.parse(ISO) / 1000, ctx = await ladeTs3('XAUUSD');
const { PANE_LOAD, BAR_SEC, markIgnoredCandles, htfObCandles } = ctx.lib, TF = { '4h': '4H', '1h': '1H', '15m': 'M15', '5m': 'M5' };
const offset = s => ctx.berlin.berlinOffsetMinutes(s * 1000), ab = { '1h': H1AB, '15m': H1AB, '5m': M5AB };
const bars = Object.fromEntries(PANE_LOAD.map(([bar, n]) => { const sec = BAR_SEC[TF[bar]];
  const rows = markIgnoredCandles(ctx.candles[bar].filter(c => c.time + sec <= asOf).slice(-n), ctx.sessions, offset).filter(c => !ab[bar] || c.time >= Date.parse(ab[bar]) / 1000);
  return [bar, (bar === '5m' ? rows : htfObCandles(rows, ctx.sessions, offset)).map(({ volume, ...c }) => c)]; }));
fs.writeFileSync(`${root}/test/fixtures/top-down-wurzel/${NAME}.json`, JSON.stringify({ instrument: 'XAUUSD', asOf, ...bars }));
console.log(Object.entries(bars).map(([k, v]) => `${k} ${v.length} ${JSON.stringify(v[0])}`).join('\n'));
await ctx.server.close();
