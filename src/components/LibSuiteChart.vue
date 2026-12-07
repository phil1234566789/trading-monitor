<script setup>
// Ein Chart des IST/SOLL-Debuggers der Lib-Doku: Kerzen eines Replay-Stands plus fertige Primitives (wie im Chart gezeichnet).
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { createPriceChart, priceFormatFor } from '../priceChartSetup.js';

const props = defineProps({ candles: { type: Array, required: true }, primitives: { type: Array, required: true }, symbol: { type: String, required: true } });
const el = ref(null);
// Sichtfenster je Stand: die letzten Kerzen plus Platz für die Target-Linien rechts vom Replay-Stand.
const BARS = 90, FUTURE = 14;
let chart = null, series = null, attached = [];

function show() {
  for (const p of attached) series.detachPrimitive(p);
  series.setData(props.candles);
  attached = props.primitives;
  for (const p of attached) series.attachPrimitive(p);
  const n = props.candles.length;
  chart.timeScale().setVisibleLogicalRange({ from: n - BARS, to: n + FUTURE });
}

onMounted(() => {
  ({ chart, candleSeries: series } = createPriceChart(el.value, props.symbol));
  chart.applyOptions({ autoSize: true });
  series.applyOptions({ priceLineVisible: false, lastValueVisible: false, priceFormat: priceFormatFor(props.symbol) });
  show();
});
watch(() => [props.candles, props.primitives], show);
onBeforeUnmount(() => { chart?.remove(); chart = null; });
defineExpose({ timeScale: () => chart?.timeScale() });
</script>

<template>
  <div ref="el" class="lib-suite-chart"></div>
</template>

<style scoped>
.lib-suite-chart { height: 440px; }
</style>
