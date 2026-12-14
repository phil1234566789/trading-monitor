// Kerzen und Lib-Module für die Trade-Setup-3.0-Jahressuche: über Vite geladen wie scripts/dobRuns.mjs, Kerzen im selben
// lokalen Cache (.debug/dob-setup). Vorlauf je Ebene so, dass das Struktur-2.0-Fenster (PANE_LOAD) am 01.01. schon voll ist.
import path from 'node:path';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { dobCandleCache } from '../../scripts/dobCandleCache.mjs';

export const root = fileURLToPath(new URL('../..', import.meta.url)).replace(/[\\/]$/, '');
const VORLAUF = { '1m': ['2026-01-01', 60, 1500], '5m': ['2025-10-01', 300, 300], '15m': ['2025-12-10', 900, 100], '1h': ['2025-03-01', 3600, 200], '4h': ['2025-03-01', 14400, 100] };

export async function ladeTs3(symbol) {
  let envDir = root;
  while (!existsSync(path.join(envDir, '.env')) && path.dirname(envDir) !== envDir) envDir = path.dirname(envDir);
  const server = await createServer({ root, envDir, server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error' });
  const load = p => server.ssrLoadModule(p);
  const [forex, { supabase }, lib, berlin, dob, outcome, gap] = await Promise.all(['/src/forexCandles.js', '/src/supabaseClient.js',
    '/src/chartTechnik/index.ts', '/src/berlinTime.js', '/src/doubleOrderBlocks.js', '/src/doubleOrderBlockOutcome.js', '/src/goldWeekendGap.js'].map(load));
  const { dobLiveWindowInput } = await load('/src/dobTradeSetup.js');
  const candles = {};
  let sessions;
  for (const [bar, [day, sec, window]] of Object.entries(VORLAUF)) {
    const startSec = berlin.berlinDayRangeUtcMs(day).startUtcMs / 1000;
    const cache = dobCandleCache({ outDir: path.join(root, '.debug', 'dob-setup'), symbol, refresh: false, defaultStartSec: startSec, startSec,
      fetchInitialCandles: forex.fetchInitialCandles, supabase });
    candles[bar] = await cache.candles(bar, sec, window);
    sessions ??= await cache.sessions();
    console.error(`${symbol} ${bar}: ${candles[bar].length} Kerzen, ${new Date(candles[bar][0].time * 1000).toISOString()} → ${new Date(candles[bar].at(-1).time * 1000).toISOString()}`);
  }
  return { server, candles, sessions, lib, berlin, dob, outcome, gap, dobLiveWindowInput };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { server } = await ladeTs3(process.argv[2] ?? 'XAUUSD');
  await server.close();
}
