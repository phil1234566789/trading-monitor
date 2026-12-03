// Phasen-Pane Struktur 2.0 (Task struktur-2-0-bauen…, AK 6): eigene Pane unter dem Chart wie der RSI,
// je Ebene 4H/1H/M5 eine Zeile. Lädt die Kerzen aller Ebenen selbst (unabhängig vom angezeigten
// Timeframe) und rechnet die Kette as-of: im Replay nur, was zur Replay-Zeit bekannt war.
import { LineSeries } from "lightweight-charts";
import { fetchCandlesCached } from "../candleCache.js";
import { fetchInitialCandles } from "../forexCandles.js";
import { analyzeChain, h4Analyse } from "../structure2/structure2.js";
import { buildPaneRows, chartPivots, PANE_LOAD, PANE_ROWS } from "../structure2/timeline.js";
import { Structure2PanePrimitive } from "../structure2Rendering.js";
import { renderDailyPivotMarkers } from "../dailyPivotMarkers.js";
import { renderH4Analyse } from "../h4AnalyseRendering.js";
import { renderH4Zigzag } from "../h4AnalyseZigzag.js";
import { createH4PinListen, h4PinQuellen } from "../h4AnalysePins.js";
import { markHtfObCandles } from "../ignoredCandles.js";

// 4H-Pivots auf dem Hauptchart: kleiner als die 1D-Kreise und weiter vom Docht, damit beide am selben
// Extrem nebeneinander lesbar bleiben. Nur auf Chart-TF 4H und kleiner.
const PIVOT_4H_STYLE = { radius: 4, gap: 22, high: "structurePivot4hHigh", low: "structurePivot4hLow" };
const PIVOT_4H_MAX_BAR_SEC = 14400;

export function usePriceChartStructure2() {
  let chart = null, candleSeries = null, series = null, primitive = null;
  const pivotPrimitives = [], zigzagPrimitives = [], h4State = { primitives: [], pins: createH4PinListen() };
  let chainKey = null, chain = null, loading = null, onLoaded = null;

  function create(chartInstance, rerender, candleSeriesInstance) { chart = chartInstance; onLoaded = rerender; candleSeries = candleSeriesInstance; }
  function dispose() { chart = null; candleSeries = null; series = null; primitive = null; pivotPrimitives.length = 0; zigzagPrimitives.length = 0; h4State.primitives = []; for (const l of Object.values(h4State.pins)) l.length = 0; }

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
    series.getPane().setStretchFactor(PANE_ROWS.length * 55 * main.getStretchFactor() / Math.max(200, main.getHeight() - PANE_ROWS.length * 55));
    primitive = new Structure2PanePrimitive();
    series.attachPrimitive(primitive);
  }

  async function load(symbol, toSec) {
    const key = `${symbol}:${toSec}`;
    if (key === chainKey || loading?.key === key) return;
    const job = { key };
    loading = job;
    try {
      const bars = await Promise.all(PANE_LOAD.map(([bar, n]) => fetchCandlesCached(fetchInitialCandles, symbol, bar, n, toSec * 1000, 0)));
      if (loading !== job) return;
      const input = { instrument: symbol, 
        // 4H/1H/15m mit Session-Markierung, damit die OB-Zonen der Kette dieselben Kanten haben wie im Chart.
        ...Object.fromEntries(PANE_LOAD.map(([bar], i) => [bar, bar === "5m" ? bars[i] : markHtfObCandles(bars[i], symbol)])) };
      chain = analyzeChain(input);
      chainKey = key;
      onLoaded?.();
    } catch (err) {
      console.error("Struktur 2.0: Kerzen laden fehlgeschlagen", err);
    } finally {
      if (loading === job) loading = null;
    }
  }


  // candles: angezeigte (clipReplay-gefilterte) Chartkerzen; asOf: Replay-Zeit oder jetzt.
  // show = Phasen-Pane + 4H-Pivots, showH4 = H4 Analyse (h4Pivots/h4Zigzag/h4Sicht: ihre Unter-Toggles); alle teilen dieselbe geladene Kette.
  function refresh({ show, showH4, h4Pivots, h4Zigzag, h4Sicht, symbol, candles, barSeconds, asOf }) {
    if (!chart) return;
    if (show) ensurePane(); else removePane();
    const bereit = (show || showH4) && candles.length && chain && chainKey?.startsWith(`${symbol}:`);
    if (show || showH4) load(symbol, Math.ceil(asOf / 300) * 300); // live je neue M5-Kerze, im Replay bis zur Replay-Zeit
    // Struktur 2.0 und H4 Analyse zeigen dieselben 4H-Pivots, einmal gezeichnet; mit H4 Analyse entscheidet ihr Pivots-Toggle, sonst wäre er bei aktiver Struktur 2.0 wirkungslos.
    renderDailyPivotMarkers(candleSeries, bereit && (showH4 ? h4Pivots : show) && barSeconds <= PIVOT_4H_MAX_BAR_SEC
      ? chartPivots(chain.levels["4H"], { asOf, candles }) : [], pivotPrimitives, candles, PIVOT_4H_STYLE);
    const analyse = bereit && showH4 ? h4Analyse(chain, { asOf }) : null;
    renderH4Analyse(candleSeries, analyse, h4State, candles, barSeconds, h4Sicht);
    renderH4Zigzag(candleSeries, h4Zigzag && barSeconds <= PIVOT_4H_MAX_BAR_SEC ? analyse?.ranges : null, zigzagPrimitives, candles);
    if (!show) return;
    primitive.setData(bereit ? {
      candles, barSeconds,
      rows: buildPaneRows(chain, { asOf, from: candles[0].time }).map(row => ({ ...row, live: { zeit: candles.at(-1).time, preis: candles.at(-1).close } })),
    } : null);
  }

  return { create, dispose, refresh, pinSources: h4PinQuellen(h4State.pins) };
}
