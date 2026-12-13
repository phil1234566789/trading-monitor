import { watch } from 'vue';
import { TIMEFRAMES } from '../timeframes.js';

// Instrument, Timeframe und Replay aus einem Chart-Link übernehmen. Gemeinsam für DOB- und reine
// Chart-Links (?instrument=…&bar=…&replay=…[&br=1]); der Link gewinnt gegen den zuletzt gespeicherten Stand.
export function applyChartQuery(q, { currentSymbol, currentBar, replayTime, replayActive, breakRetestRefs = [] }, symbols, bar) {
  // br=1: Break-&-Retest-Indikator an, H1 und M5 (Links der B&R-Beispielgalerie).
  if (q.br === '1') breakRetestRefs.forEach((r) => { r.value = true; });
  if (symbols.includes(q.instrument)) currentSymbol.value = q.instrument;
  if (bar) currentBar.value = bar;
  const time = typeof q.replay === 'string' && q.replay.trim() ? Number(q.replay) : NaN;
  if (Number.isSafeInteger(time) && time > 0) {
    replayTime.value = time;
    replayActive.value = true;
  }
}

// Reiner Chart-Link ohne dob (der hat eine eigene Route mit fester Ebene).
export function useChartLinkRoute(query, state, symbols) {
  watch(query, q => {
    if (q.dob || !(q.instrument || q.bar || q.replay)) return;
    applyChartQuery(q, state, symbols, TIMEFRAMES.some(t => t.label === q.bar) ? q.bar : null);
  }, { immediate: true });
}
