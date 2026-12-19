// Struktur 1.0 im Hintergrund, ohne Zeichnung: H1-Fraktale (Periode 5+2) + der darauf aufbauende
// "1h-Range"-Trendalgorithmus (marketStructureAnalysis.ts: Trend, "1h LQ-Sweep", Fib-Level) und der M5-Trend.
// Trade-Setups, Cockpit und Fib-Klick lesen das Ergebnis; gerechnet wird fest mit den Alarm-Werten
// (setup1Detection.js), damit Chart und Alarm nicht auseinanderlaufen.
//
// Die Refresh-Kaskaden nach jedem Schritt (Fetch -> Pivots -> Structure -> Trade-Setups/TSC, siehe
// PriceChart.vue: loadRangesCandles/refreshRangesInternal/refreshMarketStructureInternal) bleiben
// bewusst in PriceChart.vue — die angestoßenen Refreshs (computeTradeSetupsInternal/
// refreshCockpitInternal/buildActiveMetadataSnapshotInternal) gehören zu anderen, bereits
// eigenständigen Features; eine Vermischung hier würde zirkuläre Abhängigkeiten zwischen den
// Composables erzeugen (siehe usePriceChartTradeSetups.js-Kopfkommentar für dasselbe Prinzip).
// rangesNeedsData/scheduleNextRangesPoll/startRangesPolling/stopRangesPolling bleiben aus
// demselben Grund ebenfalls in PriceChart.vue (hängen an withPollRetries + mehreren fremden Props).
import { ref } from "vue";
import { computeRangesPivots as computeRangesPivotsPure, deriveTrendReaction, innermostStructureStart } from "../chartTechnik/index.ts";
import { collectFibLevels } from "../marketStructureRendering";
import { createChartStructureWorker } from '../chartStructureWorkerClient.js';
import { fmtDateTime } from "../format.js";

import { withoutIgnored } from "../ignoredCandles.js";
import { fetchInitialCandles as fetchInitialForexCandles } from "../forexCandles.js";
import { fetchCandlesCached } from "../candleCache.js";
import { SETUP1_STRUCTURE_SETTINGS, setup1StructureWindow } from "../setup1Detection.js";
import { DOB_M5_TREND_PERIODS } from "../dobM5Trend.js";
import { REPLAY_LOOKAHEAD_SEC, barSecondsFor } from "../timeframes.js";

import { checklistEvaluationTime, closedChecklistCandles } from "../chartTechnik/index.ts";

export function usePriceChartMarketStructure() {
  let active = false; // zwischen Mount und Unmount; späte Worker-Antworten danach verwerfen
  let rangesH1Candles = [];
  let rangesPivots = null; // roh (mit pivotTime), Periode 5
  let rangesPivots2 = null; // roh (mit pivotTime), eingebettete Periode 2 (siehe Chat 2026-07-19)
  let currentFibLevels = []; // für den Bestätigungs-Klick-Hittest, siehe findClickedFibLevel (PriceChart.vue)
  let fetchSeq = 0;
  let outerCutoff = null; // Start des 1h-Outer-Trends = M5-Anker-Fallback ohne Nested, siehe refreshM5Structure
  const h1Worker = createChartStructureWorker();
  const m5Worker = createChartStructureWorker();
  let h1Revision = 0, h1AppliedRevision = 0, m5Revision = 0, h1Pending = null;
  // Ältere M5-Historie, falls der Anker vor der ältesten geladenen M5-Kerze liegt (Trade-Setups laden
  // fix TRADE_SETUP_M5_CANDLE_COUNT = ~8,7 Handelstage; ohne 1h-Nested fällt der Anker auf den
  // Outer-Start, der auch 12+ Tage zurückliegen kann). Einmal je Symbol/Anker nachgeladen.
  let m5Older = { symbol: null, candles: [] };
  let m5OlderRequested = null;
  let m5OlderPending = null;

  const marketStructureState = ref(null);
  // { trend, reaction } der M5-Struktur fürs TSC, siehe deriveTrendReaction (marketStructureAnalysis.ts).
  const m5Trend = ref(null);

  function getRangesH1Candles() {
    return rangesH1Candles;
  }
  function getCurrentFibLevels() {
    return currentFibLevels;
  }

  function create() {
    active = true;
  }
  function dispose() {
    invalidatePending(); fetchSeq++;
    h1Worker.dispose(); m5Worker.dispose();
    active = false;
  }
  function invalidatePending() {
    h1Revision++; m5Revision++; h1Pending = null;
  }
  function cancelCalculation() {
    invalidatePending();
    h1Worker.cancel(); m5Worker.cancel();
    clearCalculationState(true);
  }
  function clearCalculationState(clearPivots = false) {
    marketStructureState.value = null; m5Trend.value = null; currentFibLevels = [];
    if (clearPivots) { rangesPivots = null; rangesPivots2 = null; }
  }

  // H1-Fraktale ab dem Strukturstart (1D-Pivot, sonst rollierend), reine Pivot-Listen ohne weak/protected/sweep.
  // Fenster wie im Alarm (setup1StructureWindow): die Pufferkerzen davor laden mit, ihre Fraktale zählen nicht.
  // candles = clipReplay-gefiltertes rangesH1Candles (PriceChart.vue: refreshRangesInternal). Im Replay zählt replayUntil als jetzt.
  function computeH1Pivots(rohKerzen, { symbol, replayUntil, structureStartTime }) {
    // Spread-Hour-Kerzen ganz weg statt nur markiert (Philip 2026-09-24: "ja"): der Struktur-Algo
    // kennt keine FVG, ein Fraktal und ein Kerzenschluss-Check sind reine High/Low-Vergleiche —
    // die Zeitluecke stoert sie nicht, und so braucht marketStructureAnalysis.ts keine Aenderung.
    const candles = withoutIgnored(rohKerzen, symbol);
    const { cutoff } = setup1StructureWindow(replayUntil ?? Math.floor(Date.now() / 1000), structureStartTime);
    const pivots = period => (candles.length > 0 ? computeRangesPivotsPure(candles, period, cutoff, fmtDateTime) : null);
    rangesPivots = pivots(SETUP1_STRUCTURE_SETTINGS.rangesPeriod);
    rangesPivots2 = pivots(SETUP1_STRUCTURE_SETTINGS.ranges2Period);
    outerCutoff = candles.length > 0 ? cutoff : null;
  }

  // buildMarketStructureState (marketStructureAnalysis.ts) trägt die Merge-/Apply-Logik, NICHT hier, damit Tests
  // exakt denselben Code aufrufen wie die App. h1CandlesClipped = clipReplay-gefiltertes rangesH1Candles.
  function refreshMarketStructure({ h1CandlesClipped, symbol }) {
    const revision = ++h1Revision;
    // Dieselbe Filterung wie bei den Pivots (computeH1Pivots) — die Close-Checks in
    // buildMarketStructureState duerfen die Spread Hour sonst doch noch als Bruch werten.
    const pending = h1Worker.run({ kind: 'h1', symbol, pivotsOuter: rangesPivots, pivotsInner: rangesPivots2,
      periodOuter: SETUP1_STRUCTURE_SETTINGS.rangesPeriod, periodInner: SETUP1_STRUCTURE_SETTINGS.ranges2Period,
      candles: withoutIgnored(h1CandlesClipped, symbol) }).then(state => {
      if (!active || revision !== h1Revision) return false;
      marketStructureState.value = state;
      h1AppliedRevision = revision;
      currentFibLevels = collectFibLevels(state);
      return true;
    }).catch(error => {
      if (error.name !== 'AbortError' && revision === h1Revision) {
        clearCalculationState();
        console.error('H1-Struktur fehlgeschlagen:', error);
      }
      return false;
    }).finally(() => { if (h1Pending === pending) h1Pending = null; });
    h1Pending = pending;
    return pending;
  }

  // M5-Struktur (PLAN-m5-trend.md): derselbe Algo auf M5-Kerzen, verankert am Start der innersten
  // 1h-Ebene (innermostStructureStart, ohne Nested der 1h-Outer-Start outerCutoff). Reichen die
  // geladenen M5-Kerzen nicht bis zum Anker, lädt loadOlderM5 den Rest einmalig nach (Philip
  // 27.09.2026: "muss sichergestellt werden, dass genug Candles da sind").
  async function refreshM5Structure(args) {
    const revision = ++m5Revision;
    // M5 darf bei parallelem H1/M5-Laden nicht mit dem vorherigen H1-Anker rechnen.
    while (h1Pending) {
      const pending = h1Pending;
      const applied = await pending;
      if (!applied && !h1Pending && h1AppliedRevision !== h1Revision) return false;
    }
    if (!active || revision !== m5Revision) return false;
    const { symbol, replayUntil } = args;
    const anchor = innermostStructureStart(marketStructureState.value, outerCutoff);
    if (m5Older.symbol !== symbol) m5Older = { symbol, candles: [] };
    const loaded = args.m5CandlesClipped;
    const evaluatedAt = checklistEvaluationTime(replayUntil, Math.floor(Date.now() / 1000), loaded);
    if (anchor != null && loaded.length > 0 && anchor < (m5Older.candles[0]?.time ?? loaded[0].time))
      await loadOlderM5(symbol, anchor, loaded[0].time);
    if (!active || revision !== m5Revision) return false;
    const merged = loaded.length > 0 ? [...m5Older.candles.filter((c) => c.time < loaded[0].time), ...loaded] : loaded;
    // Das rollierende Ladefenster darf beim nächsten Schritt keinen Spalt zum Ankerbestand öffnen.
    m5Older = { symbol, candles: merged };
    const m5CandlesClipped = withoutIgnored(closedChecklistCandles(merged, '5m', evaluatedAt), symbol);
    try {
      const result = await m5Worker.run({ kind: 'm5', symbol, anchor, periodOuter: DOB_M5_TREND_PERIODS.outer,
        periodInner: DOB_M5_TREND_PERIODS.inner, candles: m5CandlesClipped });
      if (!active || revision !== m5Revision) return false;
      m5Trend.value = deriveTrendReaction(result.state);
    } catch (error) {
      if (error.name !== 'AbortError' && revision === m5Revision) {
        clearCalculationState();
        console.error('M5-Struktur fehlgeschlagen:', error);
      }
      return false;
    }
    return true;
  }

  // Lädt die M5-Kerzen zwischen Anker und ältester geladener Kerze nach.
  // count über die Kalenderzeit ist eine Obergrenze (Wochenenden zählen mit), +20 für die
  // Fraktal-Vorlaufkerzen; gedeckelt auf das cTrader-Limit von 14000 Bars/Request.
  function loadOlderM5(symbol, anchor, oldestTime) {
    const key = `${symbol}:${anchor}:${oldestTime}`;
    if (m5OlderRequested === key) return m5OlderPending;
    m5OlderRequested = key;
    m5OlderPending = (async () => { try {
      const count = Math.min(14000, Math.ceil((oldestTime - anchor) / barSecondsFor("5m")) + 20);
      const older = await fetchCandlesCached(fetchInitialForexCandles, symbol, "5m", count, oldestTime * 1000);
      if (m5Older.symbol !== symbol || older.length === 0) return;
      m5Older = { symbol, candles: [...older.filter((c) => c.time < oldestTime), ...m5Older.candles.filter((c) => c.time >= oldestTime)] };
    } catch (err) {
      console.error("Ältere M5-Kerzen für die M5-Struktur fehlgeschlagen:", err);
    } })();
    return m5OlderPending;
  }

  // Eigener H1-Fetch für die Struktur (H1-Level der Trade-Setups, Cockpit-Trend): Historie ab dem Strukturstart plus
  // Erkennungspuffer, EIN Fetch für beide Perioden. Rückgabe {ok, applied} statt eines einzelnen Booleans, aus demselben Grund
  // wie usePriceChartTradeSetups.js: ok:true+applied:false bei einem durch einen neueren Fetch überholten Aufruf.
  async function fetchRangesCandles({ symbol, toMs, replayUntil, structureStartTime }) {
    const seq = ++fetchSeq;
    try {
      const { count } = setup1StructureWindow(replayUntil ?? Math.floor(Date.now() / 1000), structureStartTime);
      // Teilt sich den H1-Cache-Eintrag mit loadInitial (falls currentBar "1h" ist) — statt
      // unabhängig komplett neu zu fetchen, nur der fehlende/neue Teil.
      const candles = await fetchCandlesCached(fetchInitialForexCandles, symbol, "1h", count, toMs, REPLAY_LOOKAHEAD_SEC);
      if (seq !== fetchSeq) return { ok: true, applied: false }; // inzwischen überholt — kein Fehler
      rangesH1Candles = candles;
      return { ok: true, applied: true };
    } catch (err) {
      console.error("Ranges-Kerzen fehlgeschlagen:", err);
      return { ok: false, applied: false };
    }
  }

  return {
    marketStructureState,
    m5Trend,
    getRangesH1Candles,
    getCurrentFibLevels,
    create,
    dispose,
    cancelCalculation,
    invalidatePending,
    computeH1Pivots,
    refreshMarketStructure,
    refreshM5Structure,
    fetchRangesCandles,
  };
}
