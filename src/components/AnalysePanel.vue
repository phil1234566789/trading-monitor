<script setup>
import ChartSidePanel from "./ChartSidePanel.vue";
import ToggleButton from "./ui/ToggleButton.vue";
import { useAnalyseToggles } from "../composables/useAnalyseToggles.js";

// Alle Analyse-Schalter dauerhaft sichtbar rechts vom Chart. Schließen blendet nur das Panel aus, nicht die Zeichnungen.
defineEmits(["close"]);
const { showStructure2, analysen, showLsReactionLevels, analyseActive, toggleAnalyse } = useAnalyseToggles();

const unterpunkte = (a) => [
  { key: "pivots", label: "Pivots", ref: a.pivots, title: `${a.tf}-Pivots` },
  { key: "swingZigzag", label: "Swing-ZigZag", ref: a.swingZigzag, title: "swing-zickzack (durchgezogen) mit Fib 0,5/0,382" },
  ...(a.internZigzag ? [{ key: "internZigzag", label: "Intern-ZigZag", ref: a.internZigzag, title: "intern-zickzack (gestrichelt, Trendwechsel ab BOS), ohne Fib" }] : []),
  ...a.labels,
];
const gruppen = analysen.map((a) => ({ ...a, punkte: unterpunkte(a) }));
</script>

<template>
  <ChartSidePanel class="analyse-panel" title="Analyse" @close="$emit('close')">
    <template #actions>
      <ToggleButton variant="compact" :class="{ active: analyseActive }" :aria-pressed="analyseActive" title="Alle Analysen aus, nochmal: voriger Stand. Unterpunkte bleiben, wie sie sind" @click="toggleAnalyse">Alle</ToggleButton>
    </template>
    <div class="analyse-groups">
      <div class="analyse-group">
        <ToggleButton variant="compact" class="analyse-main" :class="{ active: showStructure2 }" :aria-pressed="showStructure2" @click="showStructure2 = !showStructure2">Struktur 2.0</ToggleButton>
      </div>
      <div v-for="a in gruppen" :key="a.tf" class="analyse-group" role="group" :aria-label="a.name">
        <ToggleButton variant="compact" class="analyse-main" :class="{ active: a.on.value }" :aria-pressed="a.on.value" @click="a.on.value = !a.on.value">{{ a.name }}</ToggleButton>
        <ToggleButton
          v-for="p in a.punkte"
          :key="p.key"
          variant="compact"
          class="analyse-sub"
          :class="{ active: p.ref.value }"
          :aria-pressed="p.ref.value"
          :disabled="!a.on.value"
          :title="a.on.value ? p.title : `Braucht ${a.name}`"
          @click="p.ref.value = !p.ref.value"
        >{{ p.label }}</ToggleButton>
      </div>
      <div class="analyse-group">
        <ToggleButton variant="compact" class="analyse-main" :class="{ active: showLsReactionLevels }" :aria-pressed="showLsReactionLevels" title="Struktur-Ebenen ab dem D1-Anker als Zeitbänder: Wurzel, T1, T2, … bis zur aktuellen Ebene" @click="showLsReactionLevels = !showLsReactionLevels">M5-Ebenen (Bänder)</ToggleButton>
      </div>
    </div>
  </ChartSidePanel>
</template>

<style scoped>
.analyse-panel { width: 168px; padding: 8px; }
.analyse-panel :deep(.chart-side-panel-header) { align-items: center; gap: 6px; }
.analyse-panel :deep(h2) { margin-right: auto; font-size: 13px; }
.analyse-panel :deep(.chart-side-panel-close) { width: 24px; height: 24px; font-size: 16px; }
.analyse-groups { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior-y: contain; margin-top: 4px; }
.analyse-group { display: flex; flex-direction: column; gap: 1px; padding: 4px 0; border-top: 1px solid #2a2e39; }
.analyse-main { font-weight: 600; }
.analyse-sub { margin-left: 10px; }
/* Unter dem Chart gilt die Charthöhe (Inline-Style) nicht mehr: so hoch wie der Inhalt, Gruppen nebeneinander. */
@media (max-width: 900px) {
  .analyse-panel { width: 100%; height: auto !important; }
  .analyse-groups { display: flex; flex-wrap: wrap; align-items: flex-start; gap: 4px 16px; }
}
</style>
