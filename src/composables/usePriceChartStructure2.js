// Phasen-Pane Struktur 2.0 (Task struktur-2-0-bauen…, AK 6): eigene Pane unter dem Chart wie der RSI,
// je Ebene 4H/1H/M5 eine Zeile. Lädt die Kerzen aller Ebenen selbst (unabhängig vom angezeigten
// Timeframe) und rechnet die Kette as-of: im Replay nur, was zur Replay-Zeit bekannt war.
import { LineSeries } from "lightweight-charts";
import { fetchCandlesCached } from "../candleCache.js";
import { fetchInitialCandles } from "../forexCandles.js";
import { analyzeChain, m5Suchrichtung, strukturAnalyse, strukturBos, internBos, internRanges, BAR_SEC, buildPaneRows, chartPivots, PANE_LOAD, PANE_ROWS } from "../chartTechnik/index.ts";
import { Structure2PanePrimitive } from "../structure2Rendering.js";
import { renderDailyPivotMarkers } from "../dailyPivotMarkers.js";
import { renderH4Analyse } from "../h4AnalyseRendering.js";
import { renderH4Zigzag } from "../h4AnalyseZigzag.js";
import { createH4PinListen, h4PinQuellen } from "../h4AnalysePins.js";
import { markHtfObCandles, markIgnored } from "../ignoredCandles.js";
import { formatDatedTime } from "../berlinTime.js";

// Pivots der Ebene auf dem Hauptchart: 4H kleiner als die 1D-Kreise und weiter vom Docht, 1H und M5 je noch kleiner und näher, damit alle am
// selben Extrem nebeneinander lesbar bleiben. Pivots und swing-/intern-zickzack nur auf Chart-TF der Ebene und kleiner (BAR_SEC).
const PIVOT_STYLE = {
  "4H": { radius: 4, gap: 22, high: "structurePivot4hHigh", low: "structurePivot4hLow" },
  "1H": { radius: 3, gap: 12, high: "structurePivot1hHigh", low: "structurePivot1hLow" },
  M5: { radius: 2, gap: 6, high: "structurePivotM5High", low: "structurePivotM5Low" },
};
const ANALYSE_TFS = ["4H", "1H", "M5"];

// Pivot-Marker je Ebene, nur über den Pivots-Toggle der H4/H1/M5 Analyse. Struktur 2.0 zeichnet keine eigenen Pivots: ihre 4H-Pivots
// blieben sonst bei ausgeschalteten Analyse-Pivots stehen und verschluckten am selben Extrem die 1H-Pivots.
// Ein Pivot auf demselben Extrem wie ein gezeigtes der höheren Ebene fällt weg.
export function analysePivots(chain, { analysen = {}, barSeconds, asOf, candles }) {
  const an = tf => analysen[tf] ?? {};
  const pivotsAn = Object.fromEntries(ANALYSE_TFS.map(tf => [tf, an(tf).on && an(tf).pivots]));
  const marker = tf => (pivotsAn[tf] && barSeconds <= BAR_SEC[tf] ? chartPivots(chain.levels[tf], { asOf, candles }) : []);
  const id = m => `${m.dir}|${m.price}|${m.structureStartTime}`;
  const out = {}, schon = new Set();
  for (const tf of ANALYSE_TFS) {
    // Pivots vor der ersten Chartkerze stapelte snapToBarTime am linken Rand (das Jahr 1H passt in kein Chartfenster).
    out[tf] = marker(tf).filter(m => !schon.has(id(m)) && (tf === "4H" || m.structureStartTime >= candles[0].time));
    for (const m of out[tf]) schon.add(id(m));
  }
  return out;
}

export function usePriceChartStructure2() {
  let chart = null, candleSeries = null, series = null, primitive = null;
  // Je Ebene eigene Zeichnung, Pivots, beide Zickzacks und Pin-Listen.
  const ebenen = Object.fromEntries(ANALYSE_TFS.map(tf => [tf, { pivots: [], swingZigzag: [], internZigzag: [], state: { tf, primitives: [], pins: createH4PinListen(tf) } }]));
  let chainKey = null, chain = null, loading = null, onLoaded = null;

  function create(chartInstance, rerender, candleSeriesInstance) { chart = chartInstance; onLoaded = rerender; candleSeries = candleSeriesInstance; }
  function dispose() { chart = null; candleSeries = null; series = null; primitive = null; for (const e of Object.values(ebenen)) { e.pivots.length = 0; e.swingZigzag.length = 0; e.internZigzag.length = 0; e.state.primitives = []; for (const l of Object.values(e.state.pins)) l.length = 0; } }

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
        // 4H/1H/15m mit Session-Markierung, damit die OB-Zonen der Kette dieselben Kanten haben wie im Chart. M5 nur mit Spread-Hour-Flag
        // (ignored) für M5-OBs und -LS der M5 Analyse; die Struktur liest das Flag nicht.
        ...Object.fromEntries(PANE_LOAD.map(([bar], i) => [bar, bar === "5m" ? markIgnored(bars[i], symbol) : markHtfObCandles(bars[i], symbol)])) };
      chain = analyzeChain(input, { stand: toSec });
      chainKey = key;
      onLoaded?.();
    } catch (err) {
      console.error("Struktur 2.0: Kerzen laden fehlgeschlagen", err);
    } finally {
      if (loading === job) loading = null;
    }
  }


  // candles: angezeigte (clipReplay-gefilterte) Chartkerzen; asOf: Replay-Zeit oder jetzt.
  // show = Phasen-Pane; analysen = { '4H'|'1H'|'M5': { on, pivots, swingZigzag, internZigzag, sicht } } (H4/H1/M5 Analyse mit ihren Unter-Toggles);
  // alle teilen dieselbe geladene Kette.
  function refresh({ show, analysen = {}, symbol, candles, barSeconds, asOf }) {
    if (!chart) return;
    if (show) ensurePane(); else removePane();
    const an = tf => analysen[tf] ?? {}, eine = ANALYSE_TFS.some(tf => an(tf).on);
    const bereit = (show || eine) && candles.length && chain && chainKey?.startsWith(`${symbol}:`);
    if (show || eine) load(symbol, Math.ceil(asOf / 300) * 300); // live je neue M5-Kerze, im Replay bis zur Replay-Zeit
    const markerJe = bereit ? analysePivots(chain, { analysen, barSeconds, asOf, candles }) : {};
    for (const tf of ANALYSE_TFS) {
      const e = ebenen[tf], a = an(tf);
      renderDailyPivotMarkers(candleSeries, markerJe[tf] ?? [], e.pivots, candles, PIVOT_STYLE[tf]);
      const analyse = bereit && a.on ? { ...strukturAnalyse(chain, { tf, asOf }), bos: a.sicht.bos === false ? [] : strukturBos(chain, { tf, asOf }),
        internBos: a.sicht.internBos ? internBos(chain, { tf, asOf }) : [] } : null;
      renderH4Analyse(candleSeries, analyse, e.state, candles, barSeconds, a.sicht);
      const zz = barSeconds <= BAR_SEC[tf] && analyse;
      renderH4Zigzag(candleSeries, zz && a.swingZigzag ? analyse.ranges : null, e.swingZigzag, candles, BAR_SEC[tf]);
      renderH4Zigzag(candleSeries, zz && a.internZigzag ? internRanges(chain, { tf, asOf }) : null, e.internZigzag, candles, BAR_SEC[tf], { intern: true });
    }
    if (!show) return;
    // Suchrichtung der M5 Analyse als Text an der M5-Zeile (Merkmal zum Beobachten, kein Filter).
    const suche = bereit && an("M5").on ? m5Suchrichtung(chain, { asOf }) : null, ind = suche?.inducement;
    const m5Label = suche && `M5 · Suche ${suche.richtungen.map(r => (r === "long" ? "Long" : "Short")).join(" + ")}${ind ? ` (${ind.tf} Major Inducement ${formatDatedTime(ind.zeit)})` : ""}`;
    primitive.setData(bereit ? {
      candles, barSeconds,
      rows: buildPaneRows(chain, { asOf, from: candles[0].time }).map(row => ({ ...row, ...(row.tf === "M5" && m5Label && { label: m5Label }), live: { zeit: candles.at(-1).time, preis: candles.at(-1).close } })),
    } : null);
  }

  return { create, dispose, refresh, pinSources: ANALYSE_TFS.flatMap(tf => h4PinQuellen(ebenen[tf].state.pins)) };
}
