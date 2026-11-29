<script setup>
import { formatDatedTime } from '../berlinTime.js';
defineProps({ status: Object });
</script>

<template>
  <div class="m1-structure-status" role="status">
    <template v-if="status.state === 'waiting'">M1: Zeitraum wählen</template>
    <template v-else-if="status.state === 'range'">M1: „Bis“ muss nach „Von“ liegen</template>
    <template v-else-if="status.state === 'future'">M1: Zeitraum beginnt nach dem Chartstand</template>
    <template v-else-if="status.state === 'too-long'">M1: Zeitraum zu lang (höchstens rund 9 Tage)</template>
    <template v-else-if="status.state === 'loading'">M1-Struktur lädt…</template>
    <template v-else-if="status.state === 'error'">M1: Kerzen konnten nicht geladen werden</template>
    <template v-else-if="status.state === 'missing'">M1: Kerzenvorlauf fehlt</template>
    <template v-else>M1 · P5<span v-if="status.lastClosedAt"> · Stand {{ formatDatedTime(status.lastClosedAt) }}</span></template>
  </div>
</template>

<style scoped>
.m1-structure-status {
  position: absolute; bottom: 40px; left: 40px; z-index: 2;
  max-width: calc(100% - 95px); font-size: 11px; pointer-events: none;
  color: var(--text-secondary, #aaa); background: var(--bg-panel, #161b22);
  padding: 3px 6px; border-radius: 4px;
}
</style>
