// Gemeinsamer Kerzen-/Session-Cache der DOB-Messskripte (dobWinrate, dobSetupWinrate): Kerzen einmal laden, lokal halten.
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { SESSION_ROW_COLUMNS, sessionFromRow } from '../src/chartTechnik/index.ts';

export function dobCandleCache({ outDir, symbol, refresh, defaultStartSec, startSec, fetchInitialCandles, supabase }) {
  const write = async (file, data) => {
    await fs.mkdir(outDir, { recursive: true });
    await fs.writeFile(file, JSON.stringify(data));
  };
  // Kalenderbars bis Start plus Fenster: Wochenenden machen das zur sicheren Obergrenze für den Vorlauf.
  // coveredFrom = frühester Start, dessen Fenster der Cache trägt; ein früheres --from lädt nur das Ältere nach.
  const candles = async (bar, seconds, window) => {
    const file = path.join(outDir, `candles-${symbol}-${{ '1m': 'm1', '5m': 'm5' }[bar] ?? bar}.json`);
    let cache = !refresh && existsSync(file) ? JSON.parse(await fs.readFile(file, 'utf8')) : null;
    if (Array.isArray(cache)) cache = { coveredFrom: defaultStartSec, rows: cache };
    // Ein leerer oder unvollständiger Cache wird neu geholt statt an rows[0] zu scheitern.
    if (!Number.isFinite(cache?.coveredFrom) || !Array.isArray(cache?.rows) || !cache.rows.length) cache = null;
    if (cache && cache.coveredFrom <= startSec) return cache.rows;
    const toSec = cache ? cache.rows[0].time : Math.floor(Date.now() / 1000);
    // Die Kerzen reichen wegen der Kalender-Obergrenze oft weiter zurück als coveredFrom: dann fehlt höchstens der Vorlauf (Abstand nie negativ).
    const rows = await fetchInitialCandles(symbol, bar, Math.ceil(Math.max(0, toSec - startSec) / seconds) + window, toSec * 1000 - 1);
    cache = { coveredFrom: startSec, rows: [...rows.filter(c => c.time < toSec), ...(cache?.rows ?? [])] };
    await write(file, cache);
    return cache.rows;
  };
  // Gleiche Ignore-Fenster wie markIgnored() auf der Chart-Seite.
  const sessions = async () => {
    // v2: ältere Cache-Dateien haben kein highLowRelevant und würden die Session-Kante weiter still abschalten.
    const file = path.join(outDir, `sessions-v2-${symbol}.json`);
    if (!refresh && existsSync(file)) return JSON.parse(await fs.readFile(file, 'utf8'));
    const { data, error } = await supabase.from('sessions').select(SESSION_ROW_COLUMNS).eq('instrument', symbol).limit(200);
    if (error) throw error;
    const rows = data.map(sessionFromRow);
    await write(file, rows);
    return rows;
  };
  return { candles, sessions };
}
