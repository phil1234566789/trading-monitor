<script setup>
import {onBeforeUnmount,onMounted} from 'vue';
import Icon from './ui/Icon.vue';
import {formatDatedTime} from '../berlinTime.js';
import {clampTime,jumpTarget as findJump} from '../composables/useDebuggerTime.js';

// Zeitbalken aller Chart-Debugger-Sektionen; der Slot sitzt zwischen den Sprüngen und der evaluatedAt-Anzeige.
const props=defineProps({modelValue:{type:Number,default:0},from:{type:Number,required:true},through:{type:Number,required:true},
 step:{type:Number,default:60},stepLabel:{type:String,default:'M1-Kerze'},changeHint:{type:String,default:'im Knotenplan'},
 // null = Änderungsliste (noch) nicht bekannt, Sprünge deaktiviert.
 changeTimes:{type:Array,default:null},
 // Die Fall-Sektion bleibt per v-show montiert; ohne active fingen ihre Pfeiltasten auch in anderen Sektionen.
 active:{type:Boolean,default:true},
 // Nur diese Zeitpunkte sind Stände (z.B. 4H-Schlüsse ohne Wochenende): Schritte und Regler rasten darauf statt auf step.
 times:{type:Array,default:null},
 // Rot markierte Zeitpunkte auf der Leiste (IST/SOLL-Abweichung).
 marks:{type:Array,default:()=>[]}});
const emit=defineEmits(['update:modelValue']);

const jumpTarget=delta=>findJump(props.changeTimes,props.modelValue,delta);
const jump=delta=>{const target=jumpTarget(delta);if(target!=null)emit('update:modelValue',target);};
const nearest=t=>props.times.reduce((a,b)=>Math.abs(b-t)<Math.abs(a-t)?b:a);
const move=delta=>{
 if(!props.times)return emit('update:modelValue',clampTime(props.modelValue+delta*props.step,props,props.step));
 const target=findJump(props.times,props.modelValue,delta);
 if(target!=null)emit('update:modelValue',target);
};
const slide=t=>emit('update:modelValue',props.times?nearest(t):t);
// Daumenbreite des Reglers abziehen, sonst sitzen Marken am Rand neben der Daumenmitte.
const markLeft=t=>`calc(8px + (100% - 16px) * ${(t-props.from)/Math.max(1,props.through-props.from)})`;
function onKey(e){
 if(!props.active||e.target.tagName==='SELECT'||!['ArrowLeft','ArrowRight'].includes(e.key))return;
 // Sonst bewegt ein fokussierter Slider sich zusätzlich selbst.
 e.preventDefault();
 (e.shiftKey?jump:move)(e.key==='ArrowLeft'?-1:1);
}
onMounted(()=>window.addEventListener('keydown',onKey));
onBeforeUnmount(()=>window.removeEventListener('keydown',onKey));
</script>

<template>
 <button @click="jump(-1)" :disabled="jumpTarget(-1)==null" :title="`Zur vorigen Änderung ${changeHint} (Shift+←)`"><Icon name="jump-prev" /> vorige Änderung</button>
 <button @click="move(-1)" :title="`Eine ${stepLabel} zurück (←)`"><Icon name="prev" /></button>
 <span class="track">
  <input class="time-range" type="range" :min="from" :max="through" :step="step" :value="modelValue" @input="slide(Number($event.target.value))">
  <i v-for="t in marks" :key="t" class="mark" :style="{left:markLeft(t)}"></i>
 </span>
 <button @click="move(1)" :title="`Eine ${stepLabel} vor (→)`"><Icon name="next" /></button>
 <button @click="jump(1)" :disabled="jumpTarget(1)==null" :title="`Zur nächsten Änderung ${changeHint} (Shift+→)`">nächste Änderung <Icon name="jump-next" /></button>
 <slot/>
 <span class="at">evaluatedAt {{ modelValue ? formatDatedTime(modelValue) : '–' }}</span>
</template>

<style scoped>
.track{flex:1;min-width:120px;position:relative;display:flex}
.time-range{flex:1;min-width:0}
.mark{position:absolute;top:0;bottom:0;width:2px;margin-left:-1px;background:#ef5350;pointer-events:none}
.at{font-variant-numeric:tabular-nums;white-space:nowrap}
</style>
