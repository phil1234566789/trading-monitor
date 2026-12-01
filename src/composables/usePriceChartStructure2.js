// Phasen-Pane Struktur 2.0 (Task struktur-2-0-bauen…, AK 6): eigene Pane unter dem Chart wie der RSI,
// je Ebene D1/4H/1H/M5 eine Zeile. Lädt die Kerzen aller Ebenen selbst (unabhängig vom angezeigten
// Timeframe) und rechnet die Kette as-of: im Replay nur, was zur Replay-Zeit bekannt war.
import { LineSeries } from "lightweight-charts";
import { fetchCandlesCached } from "../candleCache.js";
import { fetchInitialCandles } from "../forexCandles.js";
import { fetchDailyStructurePivots } from "../dailyPivots.js";
import { analyzeChain } from "../structure2/structure2.js";
import { buildPaneRows, chartPivots, PANE_LOAD } from "../structure2/timeline.js";
import { Structure2PanePrimitive } from "../structure2Rendering.js";
import { renderDailyPivotMarkers } from "../dailyPivotMarkers.js";

// 4H-Pivots auf dem Hauptchart: kleiner als die 1D-Kreise und weiter vom Docht, damit beide am selben
// Extrem nebeneinander lesbar bleiben. Ab 4H abwärts; auf D1 wäre die Ebene unter dem Chart-TF.
const PIVOT_4H_STYLE = { radius: 4, gap: 22, high: "structurePivot4hHigh", low: "structurePivot4hLow" };
const PIVOT_4H_MAX_BAR_SEC = 14400;

export function usePriceChartStructure2() {
  let chart = null, candleSeries = null, series = null, primitive = null;
  const pivotPrimitives = [];
  let chainKey = null, chain = null, loading = null, onLoaded = null;

  function create(chartInstance, rerender, candleSeriesInstance) { chart = chartInstance; onLoaded = rerender; candleSeries = candleSeriesInstance; }
  function dispose() { chart = null; candleSeries = null; series = null; primitive = null; pivotPrimitives.length = 0; }

  function removePane() {
    if (!series) return;
    // Pane-Index über die Serie, nicht fest: RSI und Struktur-Pane können in beliebiger Reihenfolge an sein.
    chart.removePane(series.getPane().paneIndex());
    series = null; primitive = null;
  }

  function ensurePane() {
    if (series) return;
    series = chart.addSeries(LineSeries, {
      lineVisible: false, pointMarkersVisible: false, priceLineVisible: false, lastValueVisible: false,
      crosshairMarkerVisible: false, autoscaleInfoProvider: () => ({ priceRange: { minValue: 0, maxValue: 1 } }),
      // Leere Achsbeschriftung statt ausgeblendeter Skala: ohne rechtes Achsen-Widget in der Pane
      // stürzt lightweight-charts beim Layout ab (ensureNotNull in adjustSizeImpl).
      priceFormat: { type: "custom", formatter: () => "" },
    }, chart.panes().length);
    // ~55 px je Zeile (Beschriftung + Zickzack). Als Stretch-Faktor relativ zum Kerzen-Pane statt setHeight:
    // setHeight nimmt die Höhe dem Nachbar-Pane weg und drückte das RSI-Pane auf wenige Pixel.
    const main = chart.panes()[0];
    series.getPane().setStretchFactor(4 * 55 * main.getStretchFactor() / Math.max(200, main.getHeight() - 4 * 55));
    primitive = new Structure2PanePrimitive();
    series.attachPrimitive(primitive);
  }

  async function load(symbol, toSec) {
    const key = `${symbol}:${toSec}`;
    if (key === chainKey || loading?.key === key) return;
    const job = { key };
    loading = job;
    try {
      const [bars, pivots] = await Promise.all([
        Promise.all(PANE_LOAD.map(([bar, n]) => fetchCandlesCached(fetchInitialCandles, symbol, bar, n, toSec * 1000, 0))),
        fetchDailyStructurePivots(),
      ]);
      if (loading !== job) return;
      const input = { instrument: symbol, ...Object.fromEntries(PANE_LOAD.map(([bar], i) => [bar, bars[i]])) };
      const pivots1D = pivots.filter(p => p.instrument === symbol)
        .map(p => ({ direction: p.dir > 0 ? "high" : "low", price: Number(p.price), time: p.pivotTime }));
      chain = analyzeChain(input, { pivots1D });
      chainKey = key;
      onLoaded?.();
    } catch (err) {
      console.error("Struktur 2.0: Kerzen laden fehlgeschlagen", err);
    } finally {
      if (loading === job) loading = null;
    }
  }

  // candles: angezeigte (clipReplay-gefilterte) Chartkerzen; asOf: Replay-Zeit oder jetzt.
  function refresh({ show, symbol, candles, barSeconds, asOf }) {
    if (!chart) return;
    if (!show) { removePane(); renderDailyPivotMarkers(candleSeries, [], pivotPrimitives, candles); return; }
    ensurePane();
    // Live auf 5 Minuten gerundet nachladen (neue M5-Kerze), im Replay genau bis zur Replay-Zeit.
    const toSec = Math.ceil(asOf / 300) * 300;
    load(symbol, toSec);
    if (!chain || !chainKey?.startsWith(`${symbol}:`) || !candles.length) {
      primitive.setData(null);
      renderDailyPivotMarkers(candleSeries, [], pivotPrimitives, candles);
      return;
    }
    renderDailyPivotMarkers(candleSeries,
      barSeconds <= PIVOT_4H_MAX_BAR_SEC ? chartPivots(chain.levels["4H"], { asOf, candles }) : [],
      pivotPrimitives, candles, PIVOT_4H_STYLE);
    const from = candles[0].time;
    primitive.setData({
      candles, barSeconds,
      rows: buildPaneRows(chain, { asOf, from }).map(row => ({ ...row, live: { zeit: candles.at(-1).time, preis: candles.at(-1).close } })),
    });
  }

  return { create, dispose, refresh };
}
