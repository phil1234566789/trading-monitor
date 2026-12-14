// Kerzen für Trade-Setup 3.0 (Jahressuche und Lauf dob-setup-v4): Vorlauf je Ebene so, dass das Struktur-2.0-Fenster (PANE_LOAD) am
// 01.01.2026 schon voll ist. Gleicher lokaler Cache wie die DOB-Skripte (.debug/dob-setup).
import path from 'node:path';
import { dobCandleCache } from './dobCandleCache.mjs';

const VORLAUF = { '1m': ['2026-01-01', 60, 1500], '5m': ['2025-10-01', 300, 300], '15m': ['2025-12-10', 900, 100], '1h': ['2025-03-01', 3600, 200], '4h': ['2025-03-01', 14400, 100] };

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
