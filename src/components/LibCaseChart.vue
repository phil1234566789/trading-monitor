<script setup>
// Kerzenbild eines Lib-Falls (src/chartTechnik/*.cases.js) mit denselben Primitives und Farben wie der Chart.
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { createSeriesMarkers } from 'lightweight-charts';
import { createPriceChart, priceFormatFor } from '../priceChartSetup.js';
import { renderPersistedZones } from '../orderBlocks.js';
import { renderLiquidityLevels } from '../liquidity.js';
import { DivergenceLinePrimitive } from '../rsiRendering.js';
import { cssColor } from '../chartColors.js';
import { lineWidth } from '../chartLineWidths.js';
import { fmtPrice, pricePrecisionForInstrument } from '../format.js';
import { caseChartGeometry } from '../libCaseChartGeometry.js';
import { renderH4Analyse } from '../h4AnalyseRendering.js';
import { renderH4Zigzag } from '../h4AnalyseZigzag.js';

const props = defineProps({ candles: { type: Array, required: true }, overlay: { type: Object, default: () => ({}) }, symbol: { type: String, required: true },
  scale: { type: Object, default: () => ({}) },
  // Nur bei rotem Fall: IST (erwarteter Fall, main) gestrichelt über dem SOLL (overlay, Lib dieses Stands), das dann durchgezogen gezeichnet wird.
  expectedOverlay: { type: Object, default: null } });
const el = ref(null), frame = ref(null);
let chart = null;
const overlayPrices = ({ zones = [], levels = [], divergences = [] }) =>
  [...zones.flatMap((z) => [z.top, z.bottom]), ...levels.map((l) => l.price), ...divergences.flatMap((d) => [d.fromPrice, d.toPrice])];
// Marker lassen sich nicht stricheln: IST unter der Kerze (Kreis), SOLL darüber (Pfeil).
const marker = (m, isIst) => (isIst
  ? { time: m.time, position: 'belowBar', shape: 'circle', color: cssColor('tradeConfirmation'), text: `IST ${m.text}` }
  : { time: m.time, position: 'aboveBar', shape: 'arrowDown', color: cssColor('tradeConfirmation'), text: props.expectedOverlay ? `SOLL ${m.text}` : m.text });
const markers = [...(props.overlay.markers ?? []).map((m) => marker(m, false)), ...(props.expectedOverlay?.markers ?? []).map((m) => marker(m, true))]
  .toSorted((a, b) => a.time - b.time);
const geometry = caseChartGeometry(props.candles, [...overlayPrices(props.overlay), ...overlayPrices(props.expectedOverlay ?? {})], props.symbol, props.scale, markers);
// IST-Zonen ohne Füllung mit Richtungsfarbe auch im Zustand touched (OB-Rahmenfarben sind zu blass für einen gestrichelten Rahmen).
const IST = {
  zones: (z) => ({ dashed: true, fillColor: 'rgba(0, 0, 0, 0)', borderColor: cssColor(z.dir === 1 ? 'candleUp' : 'candleDown'), borderWidth: 2, label: 'IST', forceLabel: true }),
  levels: { dashed: true, label: 'IST', forceLabel: true },
};

onMounted(() => {
  const { candles, overlay, symbol } = props;
  const { chart: created, candleSeries: series } = createPriceChart(el.value, symbol);
  chart = created;
  // Feste Kerzenbreite statt fitContent; passt der Fall nicht in die Seitenbreite, scrollt der Rahmen horizontal.
  chart.applyOptions({ autoSize: true, timeScale: { rightOffset: geometry.rightOffset, barSpacing: geometry.barSpacing }, handleScale: false, handleScroll: false });
  // Ohne Schlusskurs-Linie und -Label: im Fallbild ist der letzte Kurs kein Thema und verdeckt Achsenwerte.
  series.applyOptions({ priceLineVisible: false, lastValueVisible: false, priceFormat: priceFormatFor(symbol), autoscaleInfoProvider: () => ({ priceRange: geometry.priceRange }) });
  series.priceScale().applyOptions({ scaleMargins: { top: 0, bottom: 0 } });
  series.setData(candles);
  const precision = pricePrecisionForInstrument(symbol), ist = props.expectedOverlay;
  const draw = ({ zones = [], levels = [], divergences = [] }, style) => {
    renderPersistedZones(series, zones.map((z) => ({ timeframe: '5M', ...z })), [], candles, null, null, style?.zones);
    // Level mit Preis-Label (wie der Debug-Modus des Charts), auch bei wenigen Kerzen: im Fallbild ist der Preis die Aussage.
    renderLiquidityLevels(series, levels, [], candles, { debugPrices: true, formatPrice: (p) => fmtPrice(p, precision), nowSec: candles.at(-1).time,
      style: style?.levels ?? { forceLabel: true } });
    for (const d of divergences) {
      const key = d.type === 'bearish' ? 'divergenceBearish' : 'divergenceBullish';
      // Divergenz ist im Chart gestrichelt; im roten Fall trägt das IST die Strichelung, das SOLL wird durchgezogen.
      series.attachPrimitive(new DivergenceLinePrimitive({ time: d.fromTime, price: d.fromPrice }, { time: d.toTime, price: d.toPrice },
        { color: cssColor(key), lineWidth: lineWidth(key), solid: Boolean(ist) && !style,
          label: `${style ? 'IST ' : ''}${d.type === 'bearish' ? '▽' : '△'} RSI ${d.fromRsi.toFixed(1)} → ${d.toRsi.toFixed(1)}` }, candles, d));
    }
  };
  draw(overlay);
  // Struktur-2.0-Sicht wie im Chart (M5 Analyse): Swing- und Intern-Zickzack, Swing- und Intern-BOS-Strecken.
  const st = overlay.struktur;
  if (st) {
    renderH4Analyse(series, { asOf: st.asOf, ls: [], retests: [], targets: [], ranges: [], protected: [], bos: st.bos, internBos: st.internBos },
      { tf: st.tf, primitives: [] }, candles, null);
    renderH4Zigzag(series, st.swing, [], candles, st.sec);
    renderH4Zigzag(series, st.intern, [], candles, st.sec, { intern: true });
  }
  if (ist) draw(ist, IST);
  createSeriesMarkers(series, markers);
  // Breiter als die Seite: ans rechte Ende scrollen, dort liegt das Ergebnis (Retest, Engulfing, Bruch); der Anfang ist per Scroll erreichbar.
  frame.value.scrollLeft = frame.value.scrollWidth;
});
onBeforeUnmount(() => { chart?.remove(); chart = null; });
</script>

<template>
  <div ref="frame" class="lib-case-scroll"><div ref="el" :style="{ width: `${geometry.width}px`, height: `${geometry.height}px` }"></div></div>
</template>

<style scoped>
.lib-case-scroll { max-width: 100%; overflow-x: auto; }
</style>
