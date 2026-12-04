<script setup>
import { computed, toRef } from "vue";
import Icon from "./ui/Icon.vue";
import ChecklistStatusIcon from "./ChecklistStatusIcon.vue";
import ChecklistOrderBlock from "./ChecklistOrderBlock.vue";
import { usePreservedScroll } from "../composables/usePreservedScroll.js";
import { useDobTradePair } from "../composables/useDobTradePair.js";
import { dobSetupChecklistSections } from "../dobSetupChecklist.js";
import { formatDatedTime } from "../berlinTime.js";

// DOB Setup Checklist: erklärt den gewählten DOB-Trade (?dob=, Zeile aus dob_trade_setups) Abschnitt für Abschnitt
// (src/dobSetupChecklist.js). Das Paar rechnet useDobTradePair nach, weil die Lauf-Zeile keine OB-Grenzen speichert.
const props = defineProps({
  instrument: { type: String, required: true },
  dobTrade: { type: Object, default: null },
});
defineEmits(["close"]);
const { element: scrollElement, rememberScroll } = usePreservedScroll();
const { pair, m5, config, blockStats, status } = useDobTradePair(toRef(props, "dobTrade"));

const statuses = {
  found: { label: "Gegenargument gefunden", symbol: "×" },
  clear: { label: "Kein Showstopper", symbol: "✓" },
  passed: { label: "Erfüllt", symbol: "✓" },
  unknown: { label: "Unbekannt", symbol: "?" },
};
const pairStates = {
  loading: { label: "DOB-Paar wird nachgerechnet", symbol: "↻" },
  ready: { label: "DOB-Paar nachgerechnet", symbol: "✓" },
  missing: { label: "DOB-Paar am Entry nicht gefunden", symbol: "?" },
  error: { label: "Nachrechnen fehlgeschlagen", symbol: "!" },
};
const checks = computed(() => props.dobTrade
  ? dobSetupChecklistSections({ row: props.dobTrade, pair: pair.value, m5: m5.value, config: config.value, blockStats: blockStats.value })
    .map(check => ({ ...check, ...statuses[check.status] }))
  : []);
const heading = computed(() => props.dobTrade
  ? `${props.dobTrade.direction === "short" ? "Short" : "Long"} · Entry ${formatDatedTime(props.dobTrade.entry_time)} Uhr` : null);
const json = computed(() => JSON.stringify({ trade: props.dobTrade, pair: pair.value }, null, 2));
</script>

<template>
  <section class="dob-setup-checklist" aria-labelledby="dob-checklist-title" :aria-busy="status === 'loading'">
    <header class="checklist-header">
      <h2 id="dob-checklist-title">DOB Setup Checklist <span>{{ instrument }}</span></h2>
      <button type="button" class="checklist-close" aria-label="DOB Setup Checklist schließen" @click="$emit('close')"><Icon name="close" /></button>
    </header>
    <p v-if="!dobTrade" class="checklist-notice">Kein DOB-Trade gewählt. Öffne einen Trade aus /dob-statistik oder dem DOB-Watcher.</p>
    <template v-else>
      <div class="checklist-evaluation" role="status">
        <strong>{{ heading }}</strong>
        <ChecklistStatusIcon v-if="pairStates[status]" v-bind="pairStates[status]" />
      </div>
      <ol ref="scrollElement" class="checklist-checks" tabindex="0" aria-label="Checklist-Prüfungen" @scroll="rememberScroll">
        <li v-for="check in checks" :key="check.key" :data-status="check.status">
          <div class="checklist-check-heading">
            <h3><span class="checklist-letter">{{ check.letter }}</span>{{ check.title }}</h3>
            <ChecklistStatusIcon class="checklist-status" :symbol="check.symbol" :label="check.label" />
          </div>
          <ChecklistOrderBlock v-for="f in check.frames" :key="f.label" :preview="f" :instrument="instrument" :label="f.label" />
          <div v-if="check.grid?.length" class="checklist-grid">
            <template v-for="(cells, r) in check.grid" :key="r"><span v-for="(cell, c) in cells" :key="c">{{ cell }}</span></template>
          </div>
          <ul v-if="check.lines.length" class="checklist-details">
            <li v-for="(line, index) in check.lines" :key="index">{{ line }}</li>
          </ul>
        </li>
        <li class="checklist-json">
          <details>
            <summary>DOB-Trade als JSON</summary>
            <pre>{{ json }}</pre>
          </details>
        </li>
      </ol>
    </template>
  </section>
</template>

<style scoped>
.dob-setup-checklist { width: 420px; flex: none; align-self: flex-start; box-sizing: border-box; display: flex; flex-direction: column; min-height: 0; padding: 16px; border: 1px solid #2a2e39; border-radius: 8px; background: #131722; color: #d1d4dc; }
.dob-setup-checklist > :not(.checklist-checks) { flex-shrink: 0; }
.checklist-header, .checklist-check-heading { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; }
h2, h3, p { margin: 0; }
h2 { font-size: 15px; }
h2 span { margin-left: 8px; color: #a5aab5; font-weight: 400; }
.checklist-notice { margin-top: 12px; font-size: 13px; color: #a5aab5; line-height: 1.5; }
.checklist-close { flex: none; background: transparent; border: 1px solid #434957; border-radius: 4px; color: #d1d4dc; cursor: pointer; width: 32px; height: 32px; font-size: 20px; }
.checklist-close:hover { background: #2a2e39; }
.checklist-close:focus-visible { outline: 2px solid #90b4ff; outline-offset: 2px; }
.checklist-evaluation { display: flex; justify-content: space-between; align-items: center; gap: 8px; min-height: 26px; margin: 12px 0 8px; font-size: 13px; }
/* Nur die Prüfungen scrollen; Charthöhe und Kopf bleiben unabhängig vom Inhalt. */
.checklist-checks { display: grid; align-content: start; gap: 12px; flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior-y: contain; scrollbar-gutter: stable; list-style: none; padding: 0; margin: 8px 0 0; }
.checklist-checks:focus-visible { outline: 2px solid #90b4ff; outline-offset: 2px; }
.checklist-checks > li { min-width: 0; border-top: 1px solid #2a2e39; padding-top: 12px; overflow-wrap: anywhere; }
h3 { font-size: 13px; line-height: 1.5; }
.checklist-letter { display: inline-block; margin-right: 8px; color: #a5aab5; }
.checklist-status { color: #a5aab5; }
[data-status="passed"] .checklist-status { color: #131722; background: #71c8b3; border-color: #71c8b3; font-weight: 700; }
[data-status="found"] .checklist-status { color: #ff8a87; }
[data-status="clear"] .checklist-status { color: #71c8b3; }
.checklist-details { padding-left: 16px; margin: 4px 0 0; font-size: 13px; line-height: 1.5; }
/* Tabelle ohne Kopf (POI-Level): Spalten bündig, Preise rechtsbündig mit Ziffern gleicher Breite. */
.checklist-grid { display: grid; grid-template-columns: repeat(5, auto); justify-content: start; gap: 2px 10px; margin-top: 4px; font-size: 13px; line-height: 1.5; font-variant-numeric: tabular-nums; }
.checklist-grid > span { white-space: nowrap; }
.checklist-grid > span:nth-child(5n+2) { text-align: right; }
.checklist-json summary { cursor: pointer; font-size: 13px; color: #a5aab5; }
.checklist-json summary:focus-visible { outline: 2px solid #90b4ff; outline-offset: 2px; }
.checklist-json pre { margin: 8px 0 0; max-height: 320px; overflow: auto; font-size: 11px; line-height: 1.4; background: #1e222d; padding: 8px; border-radius: 4px; }
@media (max-width: 480px) {
  .dob-setup-checklist { padding: 12px; }
  .checklist-check-heading { flex-wrap: wrap; gap: 4px; }
}
</style>
