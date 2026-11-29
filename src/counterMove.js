// Gegenbewegung vor einem DOB-Entry (Philips Anti-Confluence „impulsiv statt korrektiv“, nur Messung).
// Definition: Extrem gegen die Trade-Richtung zwischen OB2-Start und Entry (Long: höchstes Hoch, Short: tiefstes Tief),
// Strecke von dort bis zum Entry-Preis. So ist es genau der Rücklauf in den Retest, nicht der Weg zum OB davor.
import { detectLiquidityLevels } from './liquidityDetection.js';

// m5: sortierte M5-Kerzen; nur Kerzen, die vor dem Entry geschlossen sind, zählen.
export function counterMoveMetrics({ m5, direction, ob2Start, entryTime, entryPrice, h1Atr }) {
  const long = direction === 'long';
  const bars = m5.filter(c => c.time >= ob2Start && c.time + 300 <= entryTime);
  if (!bars.length || !(h1Atr > 0)) return null;
  let at = 0;
  bars.forEach((c, i) => { if (long ? c.high >= bars[at].high : c.low <= bars[at].low) at = i; });
  const extreme = long ? bars[at].high : bars[at].low, dist = long ? extreme - entryPrice : entryPrice - extreme;
  if (!(dist > 0)) return null;
  const leg = bars.slice(at + 1);
  // Kaufman-ER: Nettoweg / Summe der Close-zu-Close-Wege, mit Extrem als Start- und Entry als Endpunkt.
  const pts = [extreme, ...bars.slice(at).map(c => c.close), entryPrice];
  const path = pts.slice(1).reduce((s, p, i) => s + Math.abs(p - pts[i]), 0);
  const moveDown = c => long ? c.close < c.open : c.close > c.open, against = c => long ? c.close > c.open : c.close < c.open;
  let run = 0, maxRun = 0;
  for (const c of bars.slice(at)) { run = moveDown(c) ? run + 1 : 0; maxRun = Math.max(maxRun, run); }
  const hours = Math.max((entryTime - bars[at].time) / 3600, 1 / 12);
  return {
    extremeTime: bars[at].time, extreme, bars: leg.length + 1,
    distAtr: dist / h1Atr,
    er: path ? dist / path : 1,
    speed: dist / h1Atr / hours,
    pullbackShare: leg.length ? leg.filter(against).length / leg.length : 0,
    maxRun,
  };
}

// Philips Pivot-Sicht: Long gegen eine Bewegung ohne Zwischen-Pivot-Hoch = keine Struktur, impulsiv (Short gespiegelt).
// Kausal: Fraktale nur aus Kerzen, die vor dem Entry geschlossen sind (Bestätigung braucht `period` Kerzen danach).
// lastPivotAtr: Abstand Entry → letztes bestätigtes Gegen-Pivot (Long: Hoch) in H1-ATR; inner: bestätigte Gegen-Pivots nach dem Extrem.
export function counterMovePivots({ m5, direction, entryTime, entryPrice, extremeTime, h1Atr }) {
  const closed = m5.filter(c => c.time + 300 <= entryTime), out = {};
  for (const period of [2, 5]) {
    const { highs, lows } = detectLiquidityLevels(closed, period), side = direction === 'long' ? highs : lows, last = side.at(-1);
    out[`p${period}`] = {
      lastPivotAtr: last ? (direction === 'long' ? last.price - entryPrice : entryPrice - last.price) / h1Atr : null,
      lastPivotTime: last?.pivotTime ?? null,
      inner: side.filter(l => l.pivotTime > extremeTime).length,
    };
  }
  return out;
}
