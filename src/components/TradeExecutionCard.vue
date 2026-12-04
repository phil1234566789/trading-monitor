<script setup>
import {computed,ref,watch} from 'vue';
import Icon from './ui/Icon.vue';
import {journalExecutionCardKey} from '../composables/useJournalEntryFinder.js';
import {useTradePositionForm} from '../composables/useTradePositionForm.js';
import {deleteTrade} from '../tradeIntake.js';
import {fmtPrice,pricePrecisionForInstrument} from '../format.js';
import {formatDatedTime} from '../berlinTime.js';
import {formatEvidenceLabel} from '../tradeEvidence';
import {accounts} from '../tradingAccounts.js';
import ActionButton from './ui/ActionButton.vue';
import CrudListSection from './CrudListSection.vue';
import M1FvgEntryControls from './M1FvgEntryControls.vue';
import JournalTpControls from './JournalTpControls.vue';
import TradeJournalComments from './TradeJournalComments.vue';

const props=defineProps({trade:{type:Object,required:true},number:Number,draft:Boolean,draftActive:Boolean,draftKey:Number,selected:Boolean,
 currentSymbol:String,currentBar:String,armedAction:String,entryFvgMessage:String,dobChoices:Array,dobChosenKey:String,tpMessage:String,tpChoices:Array,rangeTrade:Object,canDelete:{type:Boolean,default:true}});
const emit=defineEmits(['saved','created','cancel','deleted','request-entry-fvg','choose-entry-dob','request-tp','choose-tp','finder-opened','finder-closed','add-evidence','remove-evidence','hover-evidence']);
const finderOpen=ref(false);
const tpOpen=ref(false);
const cardKey=computed(()=>journalExecutionCardKey(props.trade,props.draft?props.draftKey:null));
const tpUnavailableReason=computed(()=>props.currentBar!=='1m'?'Nur im M1 verfügbar.':props.currentSymbol!==props.trade.instrument?`Erst zu ${props.trade.instrument} wechseln.`:'');
function closeFinder(){if(finderOpen.value||tpOpen.value){finderOpen.value=false;tpOpen.value=false;emit('finder-closed',cardKey.value);}}
function toggleFinder(){if(finderOpen.value)closeFinder();else{closeFinder();finderOpen.value=true;emit('finder-opened',cardKey.value);}}
function toggleTp(){if(tpOpen.value)closeFinder();else{closeFinder();tpOpen.value=true;emit('finder-opened',cardKey.value);emit('request-tp',{cardKey:cardKey.value});}}
const form=useTradePositionForm(()=>props.trade,{saved:()=>{closeFinder();emit('saved');},created:(id,account)=>{closeFinder();emit('created',id,account,props.draftKey);}});
const {entryPrice,entryTimeInput,stopLoss,exitPrice,exitDateInput,exitClockInput,outcome,reasoning,tradingAccountId,
 size,netPl,commission,saving,saveError,createdPositionId,save}=form;
watch(()=>props.draft,active=>{if(active)form.beginPositionDraft();},{immediate:true});
const opened=ref(props.draft||props.selected);
watch(()=>props.selected,selected=>{if(selected)opened.value=true;});
// Die gespeicherten Summaries bleiben neben dem neuen Entwurf sichtbar; ihre Formularstates bleiben erhalten.
watch(()=>props.draftActive,active=>{if(active&&!props.draft)opened.value=false;});
watch(opened,open=>{if(!open)closeFinder();});
watch(saving,value=>{if(value)closeFinder();});
const positionId=computed(()=>createdPositionId.value??(props.draft?null:props.trade.id));
const heading=computed(()=>`Ausführung ${props.number} · ${positionId.value!=null?'Position #'+positionId.value:'neue Position'}`);
const price=value=>value==null?'–':fmtPrice(value,pricePrecisionForInstrument(props.trade.instrument));
const time=value=>value==null?'–':formatDatedTime(value);
const summary=computed(()=>props.draft?'Neuer Entwurf · gespeichert wird erst mit „Position speichern“.':
 `Entry ${price(props.trade.entryPrice)} · ${time(props.trade.entryTime)} | Exit ${price(props.trade.exitPrice)} · ${time(props.trade.exitTime)} | SL ${price(props.trade.stopLoss)}`);
const categories=[{key:'confirmation',title:'Bestätigungen (GO für diesen Entry)',icon:'confirmation'},
 {key:'confluence',title:'Zusatzargumente (Entry)',icon:'confluence'},{key:'anti_confluence',title:'Anti-Confluences (Entry)',icon:'anti-confluence'}];
const armKey=key=>key==='anti_confluence'?'antiConfluence':key;
const evidence=category=>(props.trade.confirmations??[]).filter(item=>item.level==='position'&&item.category===category);
const evidenceLabel=item=>formatEvidenceLabel(item,props.trade.instrument,Math.floor(Date.now()/1000));
function cancel(){if(saving.value)return;closeFinder();if(props.draft)emit('cancel');else form.cancelPositionDraft();}
function entryTarget(){
 return (finderOpen.value||tpOpen.value)&&opened.value&&!saving.value&&createdPositionId.value==null?
  {...props.trade,...(props.rangeTrade?{targets:props.rangeTrade.targets,invalidation:props.rangeTrade.invalidation}:{}),...form.entryValues(),cardKey:cardKey.value}:null;
}
function applyPrefill(prefill){return entryTarget()?(prefill?.exitPrice!=null?form.applyExitPrefill(prefill):form.applyEntryPrefill(prefill)):false;}
async function remove(){
 if(!props.canDelete||!confirm(`Position #${props.trade.id} wirklich löschen?`))return;
 if(await deleteTrade(props.trade.id))emit('deleted',props.trade.id);
}
defineExpose({applyPrefill,entryTarget,closeFinder});
</script>
<template>
 <article class="execution-card" :aria-label="heading" :data-position-id="positionId" :data-draft-key="draft?draftKey:undefined">
  <details :open="opened" @toggle="opened=$event.target.open">
   <summary><strong>{{heading}}</strong><span>{{summary}}</span></summary>
   <div v-if="opened" class="execution-body">
    <div class="execution-finders">
     <ActionButton type="button" :aria-expanded="finderOpen" :disabled="saving||createdPositionId!=null" @click="toggleFinder">Entry finden</ActionButton>
     <ActionButton type="button" :aria-expanded="tpOpen" :disabled="saving||createdPositionId!=null||!!tpUnavailableReason" :aria-describedby="tpUnavailableReason?'tp-hint-'+cardKey:undefined" @click="toggleTp">TP suchen</ActionButton>
     <span v-if="tpUnavailableReason" :id="'tp-hint-'+cardKey" class="execution-timezone" tabindex="0">{{tpUnavailableReason}}</span>
    </div>
    <JournalTpControls v-if="tpOpen" :trade="trade" :number="number" :position-id="positionId" :draft="draft" :message="tpMessage" :choices="tpChoices"
     @choose="key=>emit('choose-tp',key)" @cancel="closeFinder" />
    <M1FvgEntryControls v-if="finderOpen" :range-id="trade.dealingRangeId" :instrument="trade.instrument" :direction="trade.direction" :execution-number="number" :position-id="positionId" :draft="draft"
     :armed-action="armedAction" :message="entryFvgMessage" :disabled="saving||currentSymbol!==trade.instrument||createdPositionId!=null"
     :dob-choices="dobChoices" :dob-chosen-key="dobChosenKey"
     @request="variant=>emit('request-entry-fvg',{variant,cardKey})" @choose-dob="key=>emit('choose-entry-dob',key)" />
    <template v-if="!draft">
     <CrudListSection v-for="category in categories" :key="category.key" :title="category.title" :icon="category.icon"
      add-title="Beleg für diese Ausführung im Chart anklicken" :items="evidence(category.key)" :item-key="item=>item.id"
      :item-label="evidenceLabel" empty-text="Noch keine Belege." :armed="armedAction===armKey(category.key)"
      @add="emit('add-evidence',category.key,trade)" @remove="item=>emit('remove-evidence',item)" @hover="item=>emit('hover-evidence',item)" />
    </template>
    <p class="execution-timezone">Datum und Uhrzeit · Europe/Berlin<span v-if="trade.brokerPrivate"> · Beträge in {{trade.accountCurrency}}</span></p>
    <form class="execution-form" autocomplete="off" @submit.prevent="save">
     <label>Entry-Preis<input v-model="entryPrice" type="number" step="any" :required="draft" :min="draft?0:undefined" placeholder="leer = nicht gefüllt" /></label>
     <label>Entry-Zeit<input v-model="entryTimeInput" type="datetime-local" :required="draft" /></label>
     <label>Stop-Loss<input v-model="stopLoss" type="number" step="any" placeholder="optional" /></label>
     <label>Exit-Preis<input v-model="exitPrice" type="number" step="any" placeholder="optional" /></label>
     <label>Exit-Datum<input v-model="exitDateInput" type="date" /></label>
     <label>Exit-Uhrzeit<input v-model="exitClockInput" type="time" /><small>Ohne Uhrzeit kein Exit-Zeitpunkt.</small></label>
     <label>Size (Lots)<input v-model="size" type="number" step="any" placeholder="optional" /></label>
     <label>Net P/L<input v-model="netPl" type="number" step="any" placeholder="optional" /></label>
     <label>Commission<input v-model="commission" type="number" step="any" placeholder="optional" /></label>
     <label>Trading-Konto<select v-model="tradingAccountId"><option :value="null">— kein Konto —</option><option v-for="account in accounts" :key="account.id" :value="account.id">{{account.name}}</option></select></label>
     <label>Ergebnis<select v-model="outcome"><option value="">— (offen/kein Fill)</option><option value="open">Offen</option><option value="win">Win</option><option value="loss">Loss</option></select></label>
     <label class="execution-wide">Begründung<textarea v-model="reasoning" rows="2" autocomplete="off"></textarea></label>
     <p v-if="saveError" role="alert" class="execution-wide execution-error">{{saveError}}</p>
     <p v-if="createdPositionId!=null" role="status" class="execution-wide">Position #{{createdPositionId}} gespeichert · Liste wird aktualisiert.</p>
     <div class="execution-wide execution-actions">
      <ActionButton type="submit" :disabled="saving||createdPositionId!=null">{{draft?'Position speichern':'Speichern'}}</ActionButton>
      <ActionButton :disabled="saving||createdPositionId!=null" @click="cancel">{{draft?'Karte entfernen':'Änderungen verwerfen'}}</ActionButton>
     </div>
    </form>
    <TradeJournalComments v-if="!draft" :position-id="trade.id" />
    <p v-if="!draft&&trade.brokerPrivate" class="execution-timezone">Private Brokerzuordnung · Original-Deals bleiben erhalten.</p>
    <ActionButton v-if="!draft&&!trade.brokerPrivate" tone="danger" :disabled="!canDelete" :title="canDelete?undefined:'Zuerst neuen Entwurf speichern oder verwerfen.'" @click="remove"><Icon name="trash" /> Diese Ausführung löschen</ActionButton>
   </div>
  </details>
 </article>
</template>
<style scoped>
.execution-card{container-type:inline-size;border:1px solid #414857;border-radius:6px;background:#1a1e28;margin:10px 0;color:#d1d4dc}
summary{padding:10px;cursor:pointer;font-size:13px}summary strong{color:#d5dce8}summary>span{display:block;font-size:11px;color:#a9b0bf;margin-top:5px;line-height:1.5}
.execution-body{padding:0 10px 12px}.execution-form{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,180px),1fr));gap:10px}
label{display:flex;flex-direction:column;gap:4px;font-size:11px;min-width:0}input,select,textarea{box-sizing:border-box;width:100%;min-width:0;padding:7px;background:#131722;border:1px solid #343b4a;border-radius:4px;color:inherit;font:inherit}
.execution-wide{grid-column:1/-1}.execution-actions{display:flex;flex-wrap:wrap;gap:8px}.execution-timezone,small{font-size:11px;color:#929bac}.execution-error{color:#ff8a87}
.execution-finders{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
</style>
