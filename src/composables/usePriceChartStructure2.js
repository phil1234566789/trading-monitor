// Phasen-Pane Struktur 2.0 (Task struktur-2-0-bauen…, AK 6): eigene Pane unter dem Chart wie der RSI,
// je Ebene 4H/1H/M5 eine Zeile. Liest dieselbe Kette wie der Lauf (strukturKetteLaden.js im Worker, unabhängig vom angezeigten
// Timeframe), as-of: im Replay nur, was zur Replay-Zeit bekannt war. Der Worker schickt nur die Pane-Sicht (strukturPaneSicht.js).
import { LineSeries } from "lightweight-charts";
import { createChartStructureWorker } from "../chartStructureWorkerClient.js";
import { sessions } from "../sessions.js";
import { BAR_SEC, chartPivots, PANE_ROWS } from "../chartTechnik/index.ts";
import { Structure2PanePrimitive } from "../structure2Rendering.js";
import { renderDailyPivotMarkers } from "../dailyPivotMarkers.js";
import { renderH4Analyse } from "../h4AnalyseRendering.js";
import { renderH4Zigzag } from "../h4AnalyseZigzag.js";
import { createH4PinListen, h4PinQuellen } from "../h4AnalysePins.js";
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
  let sichtKey = null, sicht = null, loading = null, onLoaded = null, nachAntwort = false, aktuellesSymbol = null, dobSicht = null, dobModus = false;
  // Kette im Worker (strukturKette.worker.js): Laden und Bau blockieren den Chart nicht.
  const worker = createChartStructureWorker({ stateful: true, createWorker: () => new Worker(new URL("../strukturKette.worker.js", import.meta.url), { type: "module" }) });

  function create(chartInstance, rerender, candleSeriesInstance) { chart = chartInstance; onLoaded = rerender; candleSeries = candleSeriesInstance; }
  function dispose() { worker.dispose(); chart = null; candleSeries = null; series = null; primitive = null; for (const e of Object.values(ebenen)) { e.pivots.length = 0; e.swingZigzag.length = 0; e.internZigzag.length = 0; e.state.primitives = []; for (const l of Object.values(e.state.pins)) l.length = 0; } }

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

  async function load(symbol, toSec, asOf, from, dob) {
    const eigene = sessions.filter((s) => s.instrument === symbol);
    // Sessions im Schlüssel: geänderte Sessions bauen die Kette neu (Markierung der Kerzen), auch beim selben Stand.
    const key = `${symbol}:${toSec}:${asOf}:${from}:${!!dob}:${JSON.stringify(eigene)}`;
    // Nach einer gescheiterten DOB-Anfrage oder einem Wechsel alle/imTrend fragt der nächste Refresh nur die DOBs neu an; die Pane-Sicht bleibt.
    const nurDobs = key === sichtKey && dob && dobSicht != null && (dobSicht.fehler != null || dobSicht.modus !== dob);
    if ((key === sichtKey && !nurDobs) || loading?.key === `${key}:${dob}`) return;
    const job = { key: `${key}:${dob}` };
    loading = job;
    try {
      if (!nurDobs) {
        // Dieselbe Kette wie der Lauf (strukturKette): Kerzen ab festem Start, Stand = toSec.
        const next = await worker.run({ symbol, toSec, asOf, from, sessions: eigene, dob });
        if (loading !== job || !next) return;
        sicht = next;
        sichtKey = key;
        // Der Refresh nach der Antwort fordert keine neue Sicht an: live hätte er ein neues asOf (jetzt), und Antwort → Refresh → Anfrage
        // liefe endlos. Neue Sichten kommen nur aus den Refreshs des Charts, wie vorher die Rechnung im Hauptthread.
        nachAntwort = true;
        try { onLoaded?.(); } finally { nachAntwort = false; }
      }
      // DOBs als zweite Antwort: die Analyse wartet nicht auf M1-Abruf und DOB-Erkennung (erster Aufbau einige Sekunden).
      if (!dob) return;
      let d;
      try { d = await worker.run({ symbol, toSec, asOf, from, sessions: eigene, dob, nurDobs: true }); } catch (err) {
        if (err.name === "AbortError" || loading !== job) return;
        dobSicht = { symbol, modus: dob, fehler: err.message || "DOB-Auswertung fehlgeschlagen" }; // im DOB-Status sichtbar
        d = null;
      }
      if (loading !== job) return;
      if (d) dobSicht = { symbol, modus: dob, dobs: d.dobs };
      nachAntwort = true;
      try { onLoaded?.(); } finally { nachAntwort = false; }
    } catch (err) {
      if (err.name !== "AbortError") console.error("Struktur 2.0: Kette laden fehlgeschlagen", err);
    } finally {
      if (loading === job) loading = null;
    }
  }

  // candles: angezeigte (clipReplay-gefilterte) Chartkerzen; asOf: Replay-Zeit oder jetzt.
  // show = Phasen-Pane; analysen = { '4H'|'1H'|'M5': { on, pivots, swingZigzag, internZigzag, sicht } } (H4/H1/M5 Analyse mit ihren Unter-Toggles);
  // alle teilen dieselbe geladene Kette. dob: DOBs der M5-Analyse mitladen (dobs()): false, 'alle' (dobStand, DOB-Indikator) oder 'imTrend'
  // (dobStandImTrend, nur Schalter DOBs der M5 Analyse).
  function refresh({ show, analysen = {}, symbol, candles, barSeconds, asOf, dob = false }) {
    if (!chart) return;
    if (show) ensurePane(); else removePane();
    const an = tf => analysen[tf] ?? {}, eine = ANALYSE_TFS.some(tf => an(tf).on);
    const bereit = (show || eine) && candles.length && sicht && sichtKey?.startsWith(`${symbol}:`);
    aktuellesSymbol = symbol;
    dobModus = dob;
    // Kette live je neue M5-Kerze, im Replay bis zur Replay-Zeit; die Sicht auf das genaue asOf (Zeilen enden dort).
    if ((show || eine || dob) && candles.length && !nachAntwort) load(symbol, Math.ceil(asOf / 300) * 300, asOf, candles[0].time, dob);
    const markerJe = bereit ? analysePivots(sicht, { analysen, barSeconds, asOf, candles }) : {};
    for (const tf of ANALYSE_TFS) {
      const e = ebenen[tf], a = an(tf);
      renderDailyPivotMarkers(candleSeries, markerJe[tf] ?? [], e.pivots, candles, PIVOT_STYLE[tf]);
      // swingRanges: Beschriftung, Zickzack und Fib-Striche enden am laufenden Trend-Extrem, wo auch das Target liegt.
      const analyse = bereit && a.on ? { ...sicht.analyse[tf], lsIntern: sicht.lsIntern?.[tf], ranges: sicht.swingRanges[tf], bos: a.sicht.bos === false ? [] : sicht.bos[tf], internBos: a.sicht.internBos ? sicht.internBos[tf] : [] } : null;
      renderH4Analyse(candleSeries, analyse, e.state, candles, barSeconds, a.sicht);
      const zz = barSeconds <= BAR_SEC[tf] && analyse;
      renderH4Zigzag(candleSeries, zz && a.swingZigzag ? analyse.ranges : null, e.swingZigzag, candles, BAR_SEC[tf]);
      renderH4Zigzag(candleSeries, zz && a.internZigzag ? sicht.internRanges[tf] : null, e.internZigzag, candles, BAR_SEC[tf], { intern: true });
    }
    if (!show) return;
    // Suchrichtung der M5 Analyse als Text an der M5-Zeile (Merkmal zum Beobachten, kein Filter).
    const suche = bereit && an("M5").on ? sicht.suche : null, ind = suche?.inducement;
    const m5Label = suche && `M5 · Suche ${suche.richtungen.map(r => (r === "long" ? "Long" : "Short")).join(" + ")}${ind ? ` (${ind.tf} Major Inducement ${formatDatedTime(ind.zeit)})` : ""}`;
    primitive.setData(bereit ? {
      candles, barSeconds,
      rows: sicht.rows.map(row => ({ ...row, ...(row.tf === "M5" && m5Label && { label: m5Label }), live: { zeit: candles.at(-1).time, preis: candles.at(-1).close } })),
    } : null);
  }

  // DOBs der zuletzt geladenen DOB-Antwort ({ asOf, pairs, coverage }) für das Symbol des letzten refresh, sonst null.
  // { fehler } statt der DOBs, wenn die DOB-Anfrage scheiterte.
  // Nach einem Wechsel alle/imTrend gilt die alte Liste nicht mehr (null = lädt), bis die DOBs des neuen Modus da sind.
  const dobs = () => (dobSicht?.symbol === aktuellesSymbol && dobSicht.modus === dobModus ? (dobSicht.fehler ? { fehler: dobSicht.fehler } : dobSicht.dobs) : null);
  return { create, dispose, refresh, dobs, pinSources: ANALYSE_TFS.flatMap(tf => h4PinQuellen(ebenen[tf].state.pins)) };
}
