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
  scale: { type: Object, default: () => ({}) } });
const el = ref(null);
let chart = null;
const overlayPrices = ({ zones = [], levels = [], divergences = [] }) =>
  [...zones.flatMap((z) => [z.top, z.bottom]), ...levels.map((l) => l.price), ...divergences.flatMap((d) => [d.fromPrice, d.toPrice])];
const geometry = caseChartGeometry(props.candles, overlayPrices(props.overlay), props.symbol, props.scale);

onMounted(() => {
  const { candles, overlay, symbol } = props;
  const { chart: created, candleSeries: series } = createPriceChart(el.value, symbol);
  chart = created;
  // Feste Kerzenbreite statt fitContent; passt der Fall nicht in die Seitenbreite, wird horizontal gescrollt.
  chart.applyOptions({ autoSize: true, timeScale: { rightOffset: geometry.rightOffset, barSpacing: geometry.barSpacing }, handleScale: false });
  series.applyOptions({ priceFormat: priceFormatFor(symbol), autoscaleInfoProvider: () => ({ priceRange: geometry.priceRange }) });
  series.priceScale().applyOptions({ scaleMargins: { top: 0, bottom: 0 } });
  series.setData(candles);
  const precision = pricePrecisionForInstrument(symbol);
  renderPersistedZones(series, (overlay.zones ?? []).map((z) => ({ timeframe: '5M', ...z })), [], candles);
  renderLiquidityLevels(series, overlay.levels ?? [], [], candles, { formatPrice: (p) => fmtPrice(p, precision), nowSec: candles.at(-1).time });
  for (const d of overlay.divergences ?? []) {
    const key = d.type === 'bearish' ? 'divergenceBearish' : 'divergenceBullish';
    series.attachPrimitive(new DivergenceLinePrimitive({ time: d.fromTime, price: d.fromPrice }, { time: d.toTime, price: d.toPrice },
      { color: cssColor(key), lineWidth: lineWidth(key), label: `${d.type === 'bearish' ? '▽' : '△'} RSI ${d.fromRsi.toFixed(1)} → ${d.toRsi.toFixed(1)}` }, candles, d));
  }
  createSeriesMarkers(series, (overlay.markers ?? []).toSorted((a, b) => a.time - b.time)
    .map((m) => ({ time: m.time, position: 'aboveBar', shape: 'arrowDown', color: cssColor('tradeConfirmation'), text: m.text })));
});
onBeforeUnmount(() => { chart?.remove(); chart = null; });
</script>

<template>
  <div ref="el" class="lib-case-chart" :style="{ width: `${geometry.width}px`, height: `${geometry.height}px` }"></div>
</template>

<style scoped>
.lib-case-chart { max-width: 100%; }
</style>
