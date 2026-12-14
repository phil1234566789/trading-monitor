// Kerzen und Lib-Module für die Trade-Setup-3.0-Jahressuche: über Vite geladen wie scripts/dobRuns.mjs, Kerzen aus
// scripts/tradeSetup3Candles.mjs.
import path from 'node:path';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { tradeSetup3Candles } from '../../scripts/tradeSetup3Candles.mjs';

export const root = fileURLToPath(new URL('../..', import.meta.url)).replace(/[\\/]$/, '');
export async function ladeTs3(symbol) {
  let envDir = root;
  while (!existsSync(path.join(envDir, '.env')) && path.dirname(envDir) !== envDir) envDir = path.dirname(envDir);
  const server = await createServer({ root, envDir, server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error' });
  const load = p => server.ssrLoadModule(p);
  const [forex, { supabase }, lib, berlin, dob, outcome, gap] = await Promise.all(['/src/forexCandles.js', '/src/supabaseClient.js',
    '/src/chartTechnik/index.ts', '/src/berlinTime.js', '/src/doubleOrderBlocks.js', '/src/doubleOrderBlockOutcome.js', '/src/goldWeekendGap.js'].map(load));
  const ts3 = await load('/src/tradeSetup3.js');
  const { candles, sessions } = await tradeSetup3Candles({ root, symbol, fetchInitialCandles: forex.fetchInitialCandles, supabase, berlinDayRangeUtcMs: berlin.berlinDayRangeUtcMs });
  for (const [bar, rows] of Object.entries(candles)) console.error(`${symbol} ${bar}: ${rows.length} Kerzen, ${new Date(rows[0].time * 1000).toISOString()} → ${new Date(rows.at(-1).time * 1000).toISOString()}`);
  return { server, candles, sessions, lib, berlin, dob, outcome, gap, ts3, dobLiveWindowInput: (await load('/src/dobTradeSetup.js')).dobLiveWindowInput };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { server } = await ladeTs3(process.argv[2] ?? 'XAUUSD');
  await server.close();
}
