<script setup>
import Icon from "./ui/Icon.vue";

// Rahmen, Kopf und Schließen-Knopf der Panels neben dem Chart (DOB Setup Checklist, Analyse). Breite, Polster und Höhe setzt der Aufrufer.
defineProps({ title: { type: String, required: true } });
defineEmits(["close"]);
</script>

<template>
  <section class="chart-side-panel" :aria-label="title">
    <header class="chart-side-panel-header">
      <h2>{{ title }} <slot name="title-extra" /></h2>
      <slot name="actions" />
      <button type="button" class="chart-side-panel-close" :aria-label="`${title} schließen`" @click="$emit('close')"><Icon name="close" /></button>
    </header>
    <slot />
  </section>
</template>

<style scoped>
.chart-side-panel { flex: none; align-self: flex-start; box-sizing: border-box; max-width: 100%; display: flex; flex-direction: column; min-height: 0; border: 1px solid #2a2e39; border-radius: 8px; background: #131722; color: #d1d4dc; }
.chart-side-panel-header { flex-shrink: 0; display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; }
h2 { margin: 0; font-size: 15px; }
.chart-side-panel-close { flex: none; background: transparent; border: 1px solid #434957; border-radius: 4px; color: #d1d4dc; cursor: pointer; width: 32px; height: 32px; font-size: 20px; }
.chart-side-panel-close:hover { background: #2a2e39; }
.chart-side-panel-close:focus-visible { outline: 2px solid #90b4ff; outline-offset: 2px; }
</style>
