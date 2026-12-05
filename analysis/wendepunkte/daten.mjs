// Gemeinsames Laden für die Wendepunkt-Messung: Kerzen aus local-data/wendepunkte (zieheKerzen.mjs), Session-Markierung wie im Chart
// (usePriceChartStructure2.js: 4H/1H/15m markHtfObCandles, M5 markIgnored), Berlin-Zeit.
import fs from 'node:fs';
import { analyzeChain, markIgnoredCandles, htfObCandles } from '../../src/chartTechnik/index.ts';
import { berlinOffsetMinutes } from '../../src/berlinTime.js';

// Sessions-Tabelle (Stand 04.12.2026) für GBPUSD/EURUSD, als Minuten Berlin: Asia, MMM, NY, WE, Spread Hour.
const SESSIONS = {
  GBPUSD: [[0, 420, [1, 2, 3, 4, 5]], [630, 780, [1, 2, 3, 4, 5]], [840, 1320, [1, 2, 3, 4, 5]], [1380, 4260, [5]], [1380, 0, [1, 2, 3, 4, 5], true, false]],
  EURUSD: [[0, 420, [1, 2, 3, 4, 5]], [630, 780, [1, 2, 3, 4, 5]], [840, 1320, [1, 2, 3, 4, 5]], [1380, 4260, [5]], [1380, 0, [1, 2, 3, 4, 5], true, true]],
};
const sessions = inst => SESSIONS[inst].map(([fromMinutes, toMinutes, days, ignore = false, hl = !ignore]) =>
  ({ fromMinutes, toMinutes, days, highLowRelevant: hl, ignoreLiquidity: ignore }));
export const offset = sec => berlinOffsetMinutes(sec * 1000);

export const berlin = sec => new Date((sec + offset(sec) * 60) * 1000).toISOString().slice(0, 16).replace('T', ' ');

export function ladeKerzen(inst) {
  const lese = bar => JSON.parse(fs.readFileSync(`local-data/wendepunkte/${inst}-${bar}.json`))
    .map(([time, open, high, low, close]) => ({ time, open, high, low, close }));
  const s = sessions(inst);
  const htf = rows => htfObCandles(markIgnoredCandles(rows, s, offset), s, offset);
  return { '4h': htf(lese('4h')), '1h': htf(lese('1h')), '15m': htf(lese('15m')), '5m': markIgnoredCandles(lese('5m'), s, offset) };
}

// Kette wie im Chart-Pane; m5Von/m5Bis schneiden M5 zu (das Pane lädt ~10 Wochen M5, ein Jahr M5 rechnet die Ebene quadratisch).
export function kette(inst, k, { m5Von = -Infinity, m5Bis = Infinity, chain } = {}) {
  return analyzeChain({ instrument: inst, '4h': k['4h'], '1h': k['1h'], '15m': k['15m'],
    '5m': k['5m'].filter(c => c.time >= m5Von && c.time < m5Bis) }, chain && { chain });
}

// Phase so, wie Philip sie notiert („Korrektur im Downtrend“); Messung und Auswertung lesen dieselbe Schreibweise.
const PHASE = { up: 'Uptrend', down: 'Downtrend', korrektur: 'Korrektur', unbestaetigt: 'unbestätigt', konsolidierung: 'Konsolidierung' };
export const phaseText = p => !p?.phase ? 'keine Phase' : p.phase === 'korrektur' || p.phase === 'unbestaetigt'
  ? `${PHASE[p.phase]} im ${PHASE[p.richtung] ?? '?'}` : PHASE[p.phase];
