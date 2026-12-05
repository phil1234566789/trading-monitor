<script setup>
// Chart-Debugger light einer Fall-Reihe (LIB_SUITES): Leiste über alle Replay-Stände, IST (eingefroren: main,
// abgenommen) und SOLL (Lib dieses Stands, Änderung noch nicht auf main) synchron nebeneinander, abweichende Stände rot auf der Leiste. IST gibt es nur als Tupel (Label, Preis/Kanten, von, bis); gezeichnet
// wird es mit Typ und Optionen der gleichnamigen SOLL-Primitive, damit beide Seiten gleich aussehen, solange nichts abweicht.
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import DebuggerTimeBar from './DebuggerTimeBar.vue';
import LibSuiteChart from './LibSuiteChart.vue';
import { libSuiteRun, suiteFertig } from '../composables/useLibSuite.js';
import { OrderBlockPrimitive } from '../orderBlocks.js';
import { LiquidityLinePrimitive } from '../liquidity.js';
import { cssColor } from '../chartColors.js';
import { formatDatedTime } from '../berlinTime.js';

const props = defineProps({ suite: { type: Object, required: true } });
const run = libSuiteRun(props.suite);
const at = ref(0);
// Zeitleiste in Replay-Zeit wie im Chart (Öffnung der letzten geschlossenen Kerze des Stands), die Suite rechnet sie um.
const replayZeit = (asOf) => run.daten?.replayZeit(asOf) ?? asOf;
const times = computed(() => run.daten?.staende.map((s) => replayZeit(s.asOf)) ?? []);
watch(times, (t) => { if (t.length && !at.value) at.value = t[0]; }, { immediate: true });
const marks = computed(() => Object.keys(run.diffs).map((t) => replayZeit(Number(t))).sort((a, b) => a - b));

// Ohne gleichnamige SOLL-Primitive (fehlt im SOLL) Farbe nach Label wie in h4AnalyseRendering.js, Box ungefüllt.
const farbe = (label, sonst) => (/^Long|\(Long/.test(label) ? 'h4AnalyseLong' : /^Short|\(Short/.test(label) ? 'h4AnalyseShort'
  : /Inducement|LS/.test(label) ? 'h4AnalyseSweep' : sonst);
const FALLBACK = {
  zone: (label) => ({ fillColor: 'rgba(0, 0, 0, 0)', borderColor: cssColor(farbe(label, 'h4AnalyseOb')), borderWidth: 1, label, forceLabel: true }),
  level: (label) => ({ color: cssColor(farbe(label, 'h4AnalyseChoch')), lineWidth: 1, dashed: true, label, forceLabel: true }),
};
function istPrimitives(zeichnung, vorlagen, candles) {
  return zeichnung.map(([label, ...rest]) => {
    const zone = rest.length === 4;
    const vorlage = vorlagen.find((p) => Boolean(p._zone) === zone && p._options.label === label);
    const options = vorlage ? { ...vorlage._options, label } : FALLBACK[zone ? 'zone' : 'level'](label);
    if (zone) {
      const [bottom, top, startTime, endTime] = rest;
      return new OrderBlockPrimitive({ bottom, top, startTime, endTime, touched: true }, options, candles);
    }
    const [price, pivotTime, endTime] = rest;
    return new LiquidityLinePrimitive({ price, pivotTime, endTime }, options, candles);
  });
}

const view = computed(() => {
  const ist = run.daten?.staende.find((s) => replayZeit(s.asOf) === at.value);
  if (!ist) return null;
  const soll = run.daten.soll(ist), candles = run.daten.kerzen(ist.asOf);
  return { candles, soll: soll.primitives, ist: istPrimitives(ist.zeichnung, soll.primitives, candles), abweichungen: soll.abweichungen };
});
// Unix-Sekunden in den Abweichungszeilen als Berlin-Zeit lesbar machen.
const lesbar = (line) => line.replace(/\b1[6-9]\d{8}\b/g, (s) => formatDatedTime(Number(s)));

// Beide Charts zeigen dieselben Kerzen: Verschieben/Zoomen auf einer Seite übernimmt die andere.
const istChart = ref(null), sollChart = ref(null);
let syncing = false;
const follow = (to) => (range) => {
  if (syncing || !range) return;
  syncing = true;
  to.value?.timeScale()?.setVisibleLogicalRange(range);
  syncing = false;
};
const handlers = [];
watch([istChart, sollChart], ([s, i]) => {
  if (!s || !i || handlers.length) return;
  for (const [a, b] of [[istChart, sollChart], [sollChart, istChart]]) {
    const h = follow(b);
    a.value.timeScale().subscribeVisibleLogicalRangeChange(h);
    handlers.push([a, h]);
  }
});
onBeforeUnmount(() => handlers.forEach(([a, h]) => a.value?.timeScale()?.unsubscribeVisibleLogicalRangeChange(h)));
</script>

<template>
  <section class="suite">
    <h3>
      <span v-if="suiteFertig(run)" :class="marks.length ? 'bad' : 'ok'">{{ marks.length ? '✗' : '✓' }}</span>
      {{ suite.name }}
    </h3>
    <p class="meta">
      {{ suite.source.asset }} · {{ suite.source.tf }}<template v-if="times.length"> · {{ formatDatedTime(times[0]) }}–{{ formatDatedTime(times.at(-1)) }}</template>
      · <template v-if="run.error"><span class="bad">{{ run.error }}</span></template>
      <template v-else-if="!suiteFertig(run)">SOLL wird gerechnet: {{ run.done }}/{{ times.length || '…' }}</template>
      <template v-else>{{ marks.length ? `${marks.length} von ${times.length} Ständen weichen ab` : `alle ${times.length} Stände wie abgenommen` }}</template>
    </p>
    <p>{{ suite.description }}</p>
    <template v-if="view">
      <div class="bar">
        <DebuggerTimeBar v-model="at" :from="times[0]" :through="times.at(-1)" :step="14400" step-label="4H-Kerze"
          change-hint="zwischen IST und SOLL" :times="times" :marks="marks" :change-times="marks" />
      </div>
      <div class="charts">
        <figure><figcaption>IST (main, abgenommen)</figcaption><LibSuiteChart ref="istChart" :candles="view.candles" :primitives="view.ist" :symbol="suite.source.asset" /></figure>
        <figure><figcaption>SOLL (Änderung, nicht auf main)</figcaption><LibSuiteChart ref="sollChart" :candles="view.candles" :primitives="view.soll" :symbol="suite.source.asset" /></figure>
      </div>
      <ul v-if="view.abweichungen.length" class="result bad diff">
        <li v-for="line in view.abweichungen" :key="line">{{ lesbar(line) }}</li>
      </ul>
    </template>
  </section>
</template>

<style scoped>
.suite { margin: 16px 0 24px; }
h3 { font-size: 14px; margin: 0 0 4px; }
.meta { color: #787b86; font-size: 12px; }
.bar { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin: 8px 0; }
.charts { display: flex; gap: 8px; }
figure { flex: 1; min-width: 0; margin: 0; }
figcaption { font-size: 12px; color: #787b86; margin-bottom: 2px; }
.result { font-size: 12px; word-break: break-all; }
.diff { margin: 4px 0; padding-left: 18px; max-height: 240px; overflow: auto; }
.ok { color: #26a69a; }
.bad { color: #ef5350; }
</style>
