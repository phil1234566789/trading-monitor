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

const props = defineProps({ candles: { type: Array, required: true }, overlay: { type: Object, default: () => ({}) }, symbol: { type: String, required: true },
  scale: { type: Object, default: () => ({}) },
  // Nur bei rotem Fall: Soll gestrichelt über dem Ist (overlay), das dann durchgezogen gezeichnet wird.
  expectedOverlay: { type: Object, default: null } });
const el = ref(null);
let chart = null;
const overlayPrices = ({ zones = [], levels = [], divergences = [] }) =>
  [...zones.flatMap((z) => [z.top, z.bottom]), ...levels.map((l) => l.price), ...divergences.flatMap((d) => [d.fromPrice, d.toPrice])];
const geometry = caseChartGeometry(props.candles, [...overlayPrices(props.overlay), ...overlayPrices(props.expectedOverlay ?? {})], props.symbol, props.scale);
// Soll-Zonen ohne Füllung mit Richtungsfarbe auch im Zustand touched (OB-Rahmenfarben sind zu blass für einen gestrichelten Rahmen).
const SOLL = {
  zones: (z) => ({ dashed: true, fillColor: 'rgba(0, 0, 0, 0)', borderColor: cssColor(z.dir === 1 ? 'candleUp' : 'candleDown'), borderWidth: 2, label: 'Soll', forceLabel: true }),
  levels: { dashed: true, label: 'Soll', forceLabel: true },
};

onMounted(() => {
  const { candles, overlay, symbol } = props;
  const { chart: created, candleSeries: series } = createPriceChart(el.value, symbol);
  chart = created;
  // Feste Kerzenbreite statt fitContent; passt der Fall nicht in die Seitenbreite, wird horizontal gescrollt.
  chart.applyOptions({ autoSize: true, timeScale: { rightOffset: geometry.rightOffset, barSpacing: geometry.barSpacing }, handleScale: false });
  series.applyOptions({ priceFormat: priceFormatFor(symbol), autoscaleInfoProvider: () => ({ priceRange: geometry.priceRange }) });
  series.priceScale().applyOptions({ scaleMargins: { top: 0, bottom: 0 } });
  series.setData(candles);
  const precision = pricePrecisionForInstrument(symbol), soll = props.expectedOverlay;
  const draw = ({ zones = [], levels = [], divergences = [] }, style) => {
    renderPersistedZones(series, zones.map((z) => ({ timeframe: '5M', ...z })), [], candles, null, null, style?.zones);
    renderLiquidityLevels(series, levels, [], candles, { formatPrice: (p) => fmtPrice(p, precision), nowSec: candles.at(-1).time, style: style?.levels });
    for (const d of divergences) {
      const key = d.type === 'bearish' ? 'divergenceBearish' : 'divergenceBullish';
      // Divergenz ist im Chart gestrichelt; im roten Fall trägt das Soll die Strichelung, das Ist wird durchgezogen.
      series.attachPrimitive(new DivergenceLinePrimitive({ time: d.fromTime, price: d.fromPrice }, { time: d.toTime, price: d.toPrice },
        { color: cssColor(key), lineWidth: lineWidth(key), solid: Boolean(soll) && !style,
          label: `${style ? 'Soll ' : ''}${d.type === 'bearish' ? '▽' : '△'} RSI ${d.fromRsi.toFixed(1)} → ${d.toRsi.toFixed(1)}` }, candles, d));
    }
  };
  draw(overlay);
  if (soll) draw(soll, SOLL);
  // Marker lassen sich nicht stricheln: Soll unter der Kerze (Kreis), Ist darüber (Pfeil).
  const marker = (m, isSoll) => (isSoll
    ? { time: m.time, position: 'belowBar', shape: 'circle', color: cssColor('tradeConfirmation'), text: `Soll ${m.text}` }
    : { time: m.time, position: 'aboveBar', shape: 'arrowDown', color: cssColor('tradeConfirmation'), text: soll ? `Ist ${m.text}` : m.text });
  createSeriesMarkers(series, [...(overlay.markers ?? []).map((m) => marker(m, false)), ...(soll?.markers ?? []).map((m) => marker(m, true))]
    .toSorted((a, b) => a.time - b.time));
});
onBeforeUnmount(() => { chart?.remove(); chart = null; });
</script>

<template>
  <div ref="el" class="lib-case-chart" :style="{ width: `${geometry.width}px`, height: `${geometry.height}px` }"></div>
</template>

<style scoped>
.lib-case-chart { max-width: 100%; }
</style>
