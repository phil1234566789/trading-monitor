// Kerzen für Trade-Setup 3.0 (Jahressuche und Lauf dob-setup-v4): Struktur-Ebenen ab dem Kettenstart (KETTEN_VON, derselbe wie im Chart-Pane).
// Gleicher lokaler Cache wie die DOB-Skripte (.debug/dob-setup).
import path from 'node:path';
import { dobCandleCache } from './dobCandleCache.mjs';
import { KETTEN_VON } from '../src/strukturKette.js';

const K = KETTEN_VON;
const VORLAUF = { '1m': ['2026-01-01', 60, 1500], '5m': [K['5m'], 300, 300], '15m': [K['15m'], 900, 100], '1h': [K['1h'], 3600, 200], '4h': [K['4h'], 14400, 100] };

export async function tradeSetup3Candles({ root, symbol, fetchInitialCandles, supabase, berlinDayRangeUtcMs }) {
  const candles = {};
  let sessions;
  for (const [bar, [day, sec, window]] of Object.entries(VORLAUF)) {
    const startSec = berlinDayRangeUtcMs(day).startUtcMs / 1000;
    const cache = dobCandleCache({ outDir: path.join(root, '.debug', 'dob-setup'), symbol, refresh: false, defaultStartSec: startSec, startSec, fetchInitialCandles, supabase });
    candles[bar] = await cache.candles(bar, sec, window);
    sessions ??= await cache.sessions();
  }
  return { candles, sessions };
}
