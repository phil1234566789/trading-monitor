import { onScopeDispose, shallowRef, watch } from 'vue';
import { buildM1Structure, M1_STRUCTURE_PERIOD } from '../m1Structure.js';
import { fetchInitialCandles } from '../forexCandles.js';
import { fetchCandlesCached } from '../candleCache.js';
import { nextCandlePollDelay } from '../candlePolling.js';
import { REPLAY_LOOKAHEAD_SEC } from '../timeframes.js';
import { markIgnored } from '../ignoredCandles.js';
import { renderLowerStructure } from '../structureOverlay.js';
import { closedReplayEvaluationTime, closedChecklistCandles } from '../closedCandleTimeBasis.js';
import { afterBrowserPaint } from '../afterBrowserPaint.js';

// cTrader liefert höchstens 14000 Bars je Request (siehe fetchOneTrendbar); M1 ist teuer, deshalb wählt
// Philip den Zeitraum selbst (m1StructureFrom/-To) und ein zu langer Zeitraum lädt gar nicht erst.
export const M1_STRUCTURE_MAX_BARS = 14000;
const LEAD_IN = M1_STRUCTURE_PERIOD * 2 + 1;

export function m1StructureRequest(from, to, horizon) {
  if (!Number.isFinite(from) || !Number.isFinite(to) || to <= from) return { reason: 'range' };
  const until = Math.min(to, horizon);
  if (until <= from) return { reason: 'future' };
  const count = Math.ceil((until - from) / 60) + LEAD_IN;
  return count > M1_STRUCTURE_MAX_BARS ? { reason: 'too-long' } : { from, until, count };
}

export function usePriceChartM1Structure(props, { fetchCached = fetchCandlesCached, now = () => Date.now() } = {}) {
  let series = null;
  let displayCandles = [];
  let rows = [];
  let request = null;
  let generation = 0;
  let timer;
  let disposed = false;
  let cancelRender = () => {};
  const primitives = [];
  const markers = [];
  const status = shallowRef({ state: 'waiting', from: null, lastClosedAt: null });
  const horizon = () => closedReplayEvaluationTime(props.replayUntil, Math.floor(now() / 1000), displayCandles, props.currentBar);

  function render() {
    cancelRender();
    if (series) cancelRender = afterBrowserPaint(renderNow);
  }
  function renderNow() {
    if (disposed || !series) return;
    const ready = request && status.value.state !== 'loading' && status.value.state !== 'error';
    const marked = ready ? markIgnored(rows, props.symbol) : [];
    const evaluatedAt = ready ? closedChecklistCandles(marked, '1m', request.until).at(-1)?.time + 60 || null : null;
    const result = evaluatedAt ? buildM1Structure(marked, { pivotTime: request.from, recognizedAt: request.from }, evaluatedAt) : null;
    renderLowerStructure(series, result?.status === 'ready' ? result : null, primitives, markers, displayCandles, {
      symbol: props.symbol, replayUntil: evaluatedAt, show: result?.status === 'ready',
      debug: result?.status === 'ready' && props.showLiquidityDebug, barSeconds: 60, timeframe: '1m',
    });
    if (ready) status.value = { state: result ? result.status : 'missing', from: request.from, lastClosedAt: evaluatedAt };
  }

  async function load() {
    if (disposed || !request) return;
    const ticket = generation, source = request;
    if (!rows.length) status.value = { ...status.value, state: 'loading' };
    try {
      rows = await fetchCached(fetchInitialCandles, props.symbol, '1m', source.count, source.until * 1000, REPLAY_LOOKAHEAD_SEC);
      if (disposed || ticket !== generation) return;
      status.value = { ...status.value, state: 'loaded' };
    } catch (error) {
      if (disposed || ticket !== generation) return;
      status.value = { state: 'error', from: source.from, lastClosedAt: null };
      console.error('M1-Struktur konnte nicht geladen werden:', error);
    }
    render();
    // Nur ein Zeitraum, der bis „jetzt“ reicht, bekommt neue Kerzen; ein abgeschlossener Zeitraum bleibt stehen.
    if (!disposed && ticket === generation && props.replayUntil == null && source.until < props.m1StructureTo) {
      clearTimeout(timer);
      timer = setTimeout(update, nextCandlePollDelay('1m', now()));
    }
  }

  function update() {
    const next = props.showM1Structure ? m1StructureRequest(props.m1StructureFrom, props.m1StructureTo, horizon()) : null;
    const valid = next && !next.reason ? { ...next, key: JSON.stringify([props.symbol, props.replayUntil, next.from, props.m1StructureTo]) } : null;
    const sameRange = valid && request && valid.key === request.key;
    const moved = sameRange && valid.until !== request.until;
    if (sameRange && !moved) { render(); return; }
    request = valid;
    // Live rückt nur das Ende weiter: vorhandene Kerzen bleiben stehen, der Cache lädt inkrementell nach.
    if (moved) { clearTimeout(timer); void load(); return; }
    generation++;
    clearTimeout(timer);
    rows = [];
    status.value = { state: next?.reason ?? (valid ? 'loading' : 'waiting'), from: valid?.from ?? null, lastClosedAt: null };
    render();
    if (valid) void load();
  }

  watch(() => [props.showM1Structure, props.m1StructureFrom, props.m1StructureTo, props.symbol, props.replayUntil], update);
  watch(() => props.showLiquidityDebug, render);
  onScopeDispose(() => { disposed = true; generation++; clearTimeout(timer); cancelRender(); series = null; });
  return { status,
    create(value) { series = value; update(); },
    refresh(candles) { displayCandles = candles; update(); },
  };
}
