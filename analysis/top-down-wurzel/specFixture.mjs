// Schreibt die Kerzen des Spec-Falls Top-down-Wurzel (Gold, Replay 12.05.2026 15:50 Berlin) nach test/fixtures/top-down-wurzel/:
// markiert wie im Chart (dobStructure2Chain), 4H ab Strukturstart, 1H und M15 ab 01.03., M5 ab 04.05. Nur lesen.
import fs from 'node:fs';
import { ladeTs3, root } from '../ts3-jahressuche/ts3Laden.mjs';
const asOf = Date.parse('2026-05-12T15:50+02:00') / 1000, ctx = await ladeTs3('XAUUSD');
const { PANE_LOAD, BAR_SEC, markIgnoredCandles, htfObCandles } = ctx.lib, TF = { '4h': '4H', '1h': '1H', '15m': 'M15', '5m': 'M5' };
const offset = s => ctx.berlin.berlinOffsetMinutes(s * 1000), ab = { '1h': '2026-03-01', '15m': '2026-03-01', '5m': '2026-05-04' };
const bars = Object.fromEntries(PANE_LOAD.map(([bar, n]) => { const sec = BAR_SEC[TF[bar]];
  const rows = markIgnoredCandles(ctx.candles[bar].filter(c => c.time + sec <= asOf).slice(-n), ctx.sessions, offset).filter(c => !ab[bar] || c.time >= Date.parse(ab[bar]) / 1000);
  return [bar, (bar === '5m' ? rows : htfObCandles(rows, ctx.sessions, offset)).map(({ volume, ...c }) => c)]; }));
fs.writeFileSync(`${root}/test/fixtures/top-down-wurzel/xau-2026-05-12.json`, JSON.stringify({ instrument: 'XAUUSD', asOf, ...bars }));
console.log(Object.entries(bars).map(([k, v]) => `${k} ${v.length} ${JSON.stringify(v[0])}`).join('\n'));
await ctx.server.close();
