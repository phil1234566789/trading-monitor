<script setup>
// Urteil + Kommentar zu einem Lib-Fall (src/libCaseComments.js); gespeichert per Button oder Ctrl+Enter.
import { ref, watch } from 'vue';
import { VERDICTS, saveLibCaseComment } from '../libCaseComments.js';
import ChoiceChips from './ui/ChoiceChips.vue';
import ActionButton from './ui/ActionButton.vue';

const props = defineProps({ libCase: Object, saved: Object });
const emit = defineEmits(['saved']);
const verdict = ref(null), comment = ref(''), saving = ref(false), status = ref(''), error = ref('');
watch(() => props.saved, (s) => { verdict.value = s?.verdict ?? null; comment.value = s?.comment ?? ''; }, { immediate: true });
// Zweiter Klick auf das aktive Urteil nimmt es zurück.
const pick = (v) => { verdict.value = verdict.value === v ? null : v; };

async function save() {
  saving.value = true; status.value = ''; error.value = '';
  try {
    emit('saved', props.libCase.key, await saveLibCaseComment(props.libCase, { verdict: verdict.value, comment: comment.value }));
    status.value = 'Gespeichert';
  } catch (e) { error.value = e.message; } finally { saving.value = false; }
}
</script>

<template>
  <div class="case-comment">
    <ChoiceChips :model-value="verdict" :options="VERDICTS" label="Urteil:" aria-label="Urteil zum Fall" :disabled="saving" @update:model-value="pick" />
    <textarea v-model="comment" rows="2" :disabled="saving" aria-label="Kommentar zum Fall" placeholder="Kommentar, z. B. „stimmt nicht, weil …“ · Ctrl+Enter speichert"
      @keydown.ctrl.enter.prevent="save"></textarea>
    <div class="actions">
      <ActionButton :disabled="saving" @click="save">Speichern</ActionButton>
      <span v-if="saving" role="status">Speichert …</span>
      <span v-else-if="status" class="ok" role="status">{{ status }}</span>
      <span v-if="saved?.resolved_at" class="muted">Agent hat erledigt markiert</span>
      <span v-if="error" class="err" role="alert">{{ error }}</span>
    </div>
  </div>
</template>

<style scoped>
.case-comment{display:flex;flex-direction:column;gap:6px;margin-top:8px}
textarea{width:100%;box-sizing:border-box;background:#131722;color:#d1d4dc;border:1px solid #626b7f;padding:8px;font:inherit;resize:vertical}
.actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:12px}
.ok{color:#91b8ff}.err{color:#ef5350}.muted{color:#787b86}
</style>
