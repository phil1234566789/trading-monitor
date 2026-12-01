import { watch } from 'vue';
import { TIMEFRAMES } from '../timeframes.js';

// Instrument, Timeframe und Replay aus einem Chart-Link übernehmen. Gemeinsam für DOB-, DR- und reine
// Chart-Links (?instrument=…&bar=…&replay=…); der Link gewinnt gegen den zuletzt gespeicherten Stand.
export function applyChartQuery(q, { currentSymbol, currentBar, replayTime, replayActive }, symbols, bar) {
  if (symbols.includes(q.instrument)) currentSymbol.value = q.instrument;
  if (bar) currentBar.value = bar;
  const time = typeof q.replay === 'string' && q.replay.trim() ? Number(q.replay) : NaN;
  if (Number.isSafeInteger(time) && time > 0) {
    replayTime.value = time;
    replayActive.value = true;
  }
}

// Reiner Chart-Link ohne dob/setup2 (die haben eigene Routen mit fester Ebene).
export function useChartLinkRoute(query, state, symbols) {
  watch(query, q => {
    if (q.dob || q.setup2 || !(q.instrument || q.bar || q.replay)) return;
    applyChartQuery(q, state, symbols, TIMEFRAMES.some(t => t.label === q.bar) ? q.bar : null);
  }, { immediate: true });
}
