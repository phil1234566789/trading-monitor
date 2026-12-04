<script setup>
import { ICONS } from "./icons.js";

defineProps({
  name: { type: String, required: true },
  size: { type: Number, default: 16 },
});
</script>

<template>
  <!-- Weitere Attribute (fill, class, title) fallen auf das SVG durch. -->
  <component :is="ICONS[name]" :size="size" :stroke-width="1.75" class="ui-icon" aria-hidden="true" />
</template>

<style scoped>
.ui-icon {
  flex: none;
  vertical-align: -0.15em;
}
</style>
