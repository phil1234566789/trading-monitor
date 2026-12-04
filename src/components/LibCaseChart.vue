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

const props = defineProps({ candles: { type: Array, required: true }, overlay: { type: Object, default: () => ({}) }, symbol: { type: String, required: true } });
const el = ref(null);
let chart = null;

onMounted(() => {
  const { candles, overlay, symbol } = props;
  const { chart: created, candleSeries: series } = createPriceChart(el.value, symbol);
  chart = created;
  // Wenige Kerzen je Fall: ganzes Bild statt des Live-Leerraums rechts.
  chart.applyOptions({ autoSize: true, timeScale: { rightOffset: 2 }, handleScroll: false, handleScale: false });
  series.applyOptions({ priceFormat: priceFormatFor(symbol) });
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
  chart.timeScale().fitContent();
});
onBeforeUnmount(() => { chart?.remove(); chart = null; });
</script>

<template>
  <div ref="el" class="lib-case-chart"></div>
</template>

<style scoped>
.lib-case-chart { height: 260px; }
</style>
