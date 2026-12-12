<script setup>
import {PIN_TYPES,pinTypeLabel} from '../pinType.js';
import ChoiceChips from './ui/ChoiceChips.vue';
defineProps({modelValue:String,disabled:Boolean});
const emit=defineEmits(['update:modelValue']);
</script>
<template>
  <ChoiceChips :model-value="modelValue" :options="PIN_TYPES" :label="`Pin-Typ: ${pinTypeLabel(modelValue)}`" aria-label="Pin-Typ" :disabled="disabled" @update:model-value="emit('update:modelValue',$event)" />
</template>
