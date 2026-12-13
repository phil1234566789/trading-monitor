<script setup>
// Lib-Dokumentation: jede öffentliche Funktion der Chart-Technik-Lib mit Fachbeschreibung und allen Fällen als Kerzenbild.
// Die Fälle und Fall-Reihen sind dieselben Daten, die Vitest prüft (src/libDocsCases.js); ✓/✗ rechnet die Seite hier im Browser neu.
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import * as lib from '../chartTechnik/index.ts';
import { LIB_CASES, LIB_DOCS, LIB_SUITES, TRADING_DOC_BASE, runCase } from '../libDocsCases.js';
import { libSuiteRun, suiteFertig } from '../composables/useLibSuite.js';
import { fmtDate } from '../format.js';
import { formatBerlinTime } from '../berlinTime.js';
import { caseDiff } from '../libCaseDiff.js';
import ToggleButton from '../components/ui/ToggleButton.vue';
import ChoiceChips from '../components/ui/ChoiceChips.vue';
import LibCaseChart from '../components/LibCaseChart.vue';
import LibSuiteDebugger from '../components/LibSuiteDebugger.vue';
import LibCaseComment from '../components/LibCaseComment.vue';
import { fetchLibCaseComments } from '../libCaseComments.js';

const route = useRoute(), router = useRouter();
const evaluated = LIB_CASES.map((c) => {
  let result, error = null;
  try { result = runCase(c); } catch (e) { error = e.message; }
  const passed = !error && JSON.stringify(result) === JSON.stringify(c.expected);
  const draw = (value) => (c.overlay && c.candles ? c.overlay(value, c.candles) : {});
  // Roter Fall: IST (expected, main) gestrichelt über SOLL (Lib dieses Stands) zeichnen; grün nur das Ergebnis wie gehabt.
  return { ...c, result, error, passed, overlay: error ? {} : draw(result), expectedOverlay: passed ? null : draw(c.expected) };
});
// Mit Fällen zuerst, darunter die übrigen öffentlichen Funktionen (Allowlist in test/chartTechnikCases.test.js).
// Fall-Reihen rechnen ab Seitenaufruf im Hintergrund; bis sie fertig sind, steht die Funktion auf „…“.
const runs = Object.fromEntries(LIB_SUITES.map((s) => [s.id, libSuiteRun(s)]));
const functions = computed(() => Object.keys(lib).filter((name) => typeof lib[name] === 'function').map((name) => {
  const cases = evaluated.filter((c) => c.fn === name), suites = LIB_SUITES.filter((s) => s.fns.includes(name));
  const failed = cases.filter((c) => !c.passed).length + suites.filter((s) => Object.keys(runs[s.id].diffs).length).length;
  return { name, cases, suites, count: cases.length + suites.length, failed, pending: suites.some((s) => !suiteFertig(runs[s.id])) };
}).sort((a, b) => Number(!a.count) - Number(!b.count)));

// Philips Kommentare je Fall (Supabase lib_case_comments), Filter über alle Fälle der gewählten Funktion.
// Ladefehler zeigt das globale Supabase-Banner; die Seite bleibt ohne Kommentare benutzbar.
const comments = ref({});
onMounted(async () => { try { comments.value = await fetchLibCaseComments(); } catch { /* Banner */ } });
// Direktlink auf einen Fall: ?fn=<Funktion>&fall=<Fallname>.
watch(() => route.query.fall, async (fall) => { await nextTick(); if (fall) document.querySelector(`[data-fall="${CSS.escape(fall)}"]`)?.scrollIntoView(); }, { immediate: true });
const onSaved = (key, row) => { const next = { ...comments.value }; if (row) next[key] = row; else delete next[key]; comments.value = next; };
// Wackelkandidat (Fall-Feld wackel: Grund): Negativfall unter Beobachtung, die Entscheidung fällt später per Statistik-Lauf.
const FILTER = { alle: 'alle Fälle', kommentiert: 'nur kommentierte', passt_nicht: 'nur „passt nicht“', wackel: 'nur Wackelkandidaten' };
const filter = ref('alle');
const zeigt = (c) => ({ alle: true, kommentiert: !!comments.value[c.key], passt_nicht: comments.value[c.key]?.verdict === 'passt_nicht', wackel: !!c.wackel })[filter.value];
const wackelCount = (f) => f.cases.filter((c) => c.wackel).length;
const commentCount = (f) => f.cases.filter((c) => comments.value[c.key]).length;
const visibleCases = computed(() => selected.value.cases.filter(zeigt));

const selected = computed(() => functions.value.find((f) => f.name === route.query.fn) ?? functions.value[0]);
const select = (name) => router.replace({ query: { fn: name } });
const doc = computed(() => LIB_DOCS[selected.value.name]);

// Zeitfelder (…Time) als Berlin-Uhrzeit; das Datum steht in der Quellzeile darüber.
const json = (value) => JSON.stringify(value, (key, v) => (/time$/i.test(key) && typeof v === 'number' ? formatBerlinTime(v) : v));
// Synthetische Fälle haben kein Asset: Forex-Maßstab nur bei Pip-großer Spanne, sonst Gold (sonst landen Stufen 1–5 auf 0,1 Pip/px).
const spanOf = (candles) => Math.max(...candles.map((c) => c.high)) - Math.min(...candles.map((c) => c.low));
const symbolOf = (c) => c.source?.asset ?? c.chart?.symbol ?? (spanOf(c.candles) < 0.1 ? 'GBPUSD' : 'XAUUSD');
function sourceText({ source, candles }) {
  const from = candles[0].time, to = candles.at(-1).time;
  return `${source.asset} · ${source.tf} · ${fmtDate(from)} ${formatBerlinTime(from)}–${fmtDate(to) === fmtDate(from) ? '' : `${fmtDate(to)} `}${formatBerlinTime(to)}`;
}
</script>

<template>
  <div class="lib-doku">
    <nav class="fn-list" aria-label="Lib-Funktionen">
      <ToggleButton v-for="f in functions" :key="f.name" variant="menu" :class="{ active: f.name === selected.name, empty: !f.count }"
        :title="f.count ? '' : 'noch kein Fall'" @click="select(f.name)">
        {{ f.name }}
        <span v-if="commentCount(f)" class="note" :title="`${commentCount(f)} kommentiert`">💬 {{ commentCount(f) }}</span>
        <span v-if="wackelCount(f)" class="wackel-text" :title="`${wackelCount(f)} Wackelkandidat(en)`">⚠ {{ wackelCount(f) }}</span>
        <span v-if="f.count" :class="f.failed ? 'bad' : f.pending ? 'muted' : 'ok'">{{ f.failed ? `✗ ${f.failed}` : f.pending ? '…' : '✓' }} {{ f.count }}</span>
      </ToggleButton>
    </nav>
    <main class="detail">
      <h2>{{ selected.name }}</h2>
      <p v-if="doc">{{ doc.text }} <a v-if="doc.link" :href="TRADING_DOC_BASE + doc.link" target="_blank" rel="noopener">Fachdoku im trading-Repo</a></p>
      <p v-else class="muted">{{ selected.count ? 'Noch keine Fachbeschreibung.' : 'Noch kein Fall und keine Fachbeschreibung.' }}</p>
      <LibSuiteDebugger v-for="s in selected.suites" :key="s.id" :suite="s" />
      <div v-if="selected.cases.length" class="filter">
        <ChoiceChips v-model="filter" :options="FILTER" aria-label="Fälle filtern" />
        <span class="muted">{{ visibleCases.length }} von {{ selected.cases.length }}</span>
      </div>
      <section v-for="c in visibleCases" :key="c.id" class="case" :class="{ wackel: c.wackel }" :data-fall="c.name">
        <h3><span :class="c.passed ? 'ok' : 'bad'">{{ c.passed ? '✓' : '✗' }}</span> {{ c.name }}
          <span v-if="comments[c.key]" class="note" :class="{ bad: comments[c.key].verdict === 'passt_nicht' }">💬 {{ comments[c.key].verdict === 'passt_nicht' ? 'passt nicht' : comments[c.key].verdict ?? 'Kommentar' }}</span></h3>
        <div class="case-main">
        <p v-if="c.wackel" class="wackel-label"><strong>Wackelkandidat</strong> · {{ c.wackel }}</p>
        <p v-if="c.offen" class="wackel-label"><strong>Offen</strong> · {{ c.offen }}</p>
        <p class="meta">{{ c.source ? sourceText(c) : (c.candles ? 'synthetische Kerzen' : 'ohne Kerzen') }}</p>
        <p v-if="c.description">{{ c.description }}</p>
        <LibCaseChart v-if="c.candles" :candles="c.candles" :overlay="c.overlay" :expected-overlay="c.expectedOverlay" :symbol="symbolOf(c)" :scale="c.chart" />
        <p class="result"><span class="muted">erwartet</span> <code>{{ json(c.expected) }}</code></p>
        <template v-if="!c.passed">
          <p class="result bad"><span>Lib liefert</span> <code>{{ c.error ?? json(c.result) }}</code></p>
          <ul v-if="!c.error" class="result bad diff"><li v-for="line in caseDiff(c.expected, c.result, json)" :key="line">{{ line }}</li></ul>
        </template>
        </div>
        <LibCaseComment class="case-side" :lib-case="c" :saved="comments[c.key]" @saved="onSaved" />
      </section>
    </main>
  </div>
</template>

<style scoped>
.lib-doku { display: flex; height: calc(100vh - 60px); }
.fn-list { width: 280px; flex: none; overflow: auto; display: flex; flex-direction: column; padding: 8px; border-right: 1px solid #2a2e39; }
.fn-list .empty { opacity: .5; }
.fn-list span { float: right; font-size: 11px; }
.detail { flex: 1; min-width: 0; overflow: auto; overflow-wrap: anywhere; padding: 8px 16px; }
/* Volle Breite, Urteil rechts neben dem Chart: beim Trading wird jeder Platz genutzt (Philip: „niemals so ein schmaleres layout“). */
.case { margin: 16px 0 24px; display: grid; grid-template-columns: minmax(0, 1fr) minmax(280px, 380px); column-gap: 24px; align-items: start; }
.case > h3 { grid-column: 1 / -1; }
.case-side { position: sticky; top: 0; }
@media (max-width: 1100px) { .case { grid-template-columns: minmax(0, 1fr); } .case-side { position: static; } }
.case.wackel { border-left: 3px solid var(--orange); padding-left: 12px; }
.wackel-label { display: inline-block; margin: 4px 0; padding: 2px 8px; border-radius: 4px; background: var(--orange-bg); color: var(--orange); font-size: 12px; }
.wackel-text { font-size: 11px; color: var(--orange); margin-left: 6px; }
h3 { font-size: 14px; margin: 0 0 4px; }
.meta, .muted { color: #787b86; font-size: 12px; }
.result { font-size: 12px; word-break: break-all; }
.diff { margin: 2px 0; padding-left: 18px; }
.filter { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin: 8px 0; }
.note { font-size: 11px; color: #91b8ff; margin-left: 6px; }
.ok { color: #26a69a; }
.bad { color: #ef5350; }
a { color: #2962ff; }
</style>
