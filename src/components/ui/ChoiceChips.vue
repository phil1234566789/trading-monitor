<script setup>
// Auswahl-Chips (eine Option aktiv): Pin-Typ, Urteil zum Lib-Fall. options: { wert: Label }.
defineProps({ modelValue: String, options: Object, label: String, ariaLabel: String, disabled: Boolean });
const emit = defineEmits(['update:modelValue']);
</script>
<template>
  <div class="chips" role="group" :aria-label="ariaLabel">
    <span v-if="label">{{ label }}</span>
    <button v-for="(text, value) in options" :key="value" type="button" :aria-pressed="modelValue === value" :disabled="disabled" @click="emit('update:modelValue', value)">{{ text }}</button>
  </div>
</template>
<style scoped>
.chips{display:flex;flex-wrap:wrap;gap:6px;align-items:center;font-size:12px}.chips button{width:auto;margin:0;padding:6px 10px;border:1px solid #626b7f;border-radius:16px;background:#171c28;color:#d1d4dc;cursor:pointer}.chips button[aria-pressed=true]{background:#304b74;border-color:#91b8ff}.chips button:focus-visible{outline:2px solid #91b8ff;outline-offset:2px}.chips button:disabled{opacity:.5}
</style>
