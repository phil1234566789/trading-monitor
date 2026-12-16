// Gemeinsames Raster der DOB-Setup-Skripte (dobSetupWinrate = Messung, dobTradeSetupsFill = Statistikseite), damit beide dieselben Trades zählen.
// src-Module laden die Skripte über Vite und reichen sie herein; nur der reine Entry-Schlüssel (src/dobEntryKey.js) ist direkt importiert.
import { dobEntryKey, dobBackOb2 } from '../src/dobEntryKey.js';

const lowerBound = (rows, t) => { let lo = 0, hi = rows.length; while (lo < hi) { const m = (lo + hi) >> 1; if (rows[m].time < t) lo = m + 1; else hi = m; } return lo; };
const slice = (rows, from, to) => rows.slice(lowerBound(rows, from), lowerBound(rows, to));
export const dobGridInputAt = ({ symbol, m5Marked, m1Marked }, at, lookbackSec) => ({ instrument: symbol, evaluatedAt: at,
  m5Candles: slice(m5Marked, at - lookbackSec, at), m1Candles: slice(m1Marked, at - lookbackSec, at) });

// Raster wie der spätere Watcher: jeder M5-Schluss, Live-Fenster. Letzte Sichtung je ID gewinnt (Entry kommt nach dem Warten).
// keep (optional): Rasterzeitpunkt → bool, z. B. nur ausgewählte Tage eines Probelaufs.
// progress (optional): (erledigt, gesamt, at) nach jedem Rasterschritt; der Aufrufer entscheidet, wie oft er schreibt.
export function collectDobSetups(data, { startSec, dataEnd, checkDobTradeSetup, dobLiveWindowInput, keep, progress }) {
  const durations = [], bars = [], setups = new Map(), waitedFirst = new Set();
  const schritte = data.m5All.map(c => c.time + 300).filter(at => at > startSec && at <= dataEnd && (!keep || keep(at)));
  for (const [i, at] of schritte.entries()) {
    progress?.(i + 1, schritte.length, at);
    const live = dobLiveWindowInput(dobGridInputAt(data, at, 2 * 86400));
    if (!live.m1Candles.length) continue;
    const t0 = performance.now();
    const result = checkDobTradeSetup(live);
    durations.push(performance.now() - t0);
    bars.push([live.m5Candles.length, live.m1Candles.length]);
    for (const s of result.setups) if (s.recognizedAt >= startSec) {
      if (!setups.has(s.id) && s.phase === 'ob2Recognized') waitedFirst.add(s.id);
      setups.set(s.id, s);
    }
  }
  return { setups, durations, bars, waitedFirst };
}

// Ausgang aller Entries bis Datenende neu (Trades laufen über Nacht weiter), wie dobWinrate.
export const dobGridTrades = (setups, { symbol, m1Marked }, dataEnd, evaluateDoubleOrderBlockOutcome) =>
  [...setups.values()].filter(s => s.entryTime != null).map(s => ({ ...s,
    outcome: evaluateDoubleOrderBlockOutcome({ direction: s.direction, entryTime: s.entryTime, entryPrice: s.entryPrice,
      stopPrice: s.stopPrice, candles: m1Marked, evaluatedAt: dataEnd, instrument: symbol }) }));

// Trade-Identität inkl. SL (Ausgang hängt am SL; Lab-Skripte cachen Ausgänge darüber).
export const dobTradeKey = t => `${t.direction}:${t.entryTime}:${t.entryPrice}:${t.stopPrice}`;
// Einmal gezählt = ein Entry (dobEntryKey, ohne SL); bei mehreren Trägern bleibt der hintere OB2, bei gleichem SL der letzte Träger.
export { dobEntryKey };
export const uniqueDobTrades = trades => {
  const kept = new Map();
  for (const t of trades) { const k = dobEntryKey(t), o = kept.get(k); kept.set(k, o && dobBackOb2(o, t) === o && o.stopPrice !== t.stopPrice ? o : t); }
  return [...kept.values()];
};
